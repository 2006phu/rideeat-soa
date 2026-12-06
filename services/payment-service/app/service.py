"""Application Service for Wallet & Payment Orchestration (Inheritance & Strategy Pattern)."""

import hashlib
import hmac
import os
import urllib.parse
import uuid
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List, Optional, Tuple

from services.common.domain.base_service import BaseApplicationService
from services.common.exceptions import BusinessRuleViolationException, ForbiddenAccessException
from services.common.messaging.interfaces import IEventPublisher
from app.invoice_generator import InvoiceGenerator
from app.models import (
    PaymentMethod,
    PaymentTransaction,
    ReferenceType,
    TransactionStatus,
    TransactionType,
    Wallet,
)
from app.payment_strategy import PaymentStrategyFactory
from app.repositories import PaymentTransactionRepository, WalletRepository
from app.schemas import (
    CreateVnpayUrlRequest,
    CreateVnpayUrlResponse,
    ProcessPaymentRequest,
    RefundPaymentRequest,
    ReleasePaymentRequest,
    WalletTopupRequest,
    WalletWithdrawRequest,
)


class PaymentApplicationService(BaseApplicationService[PaymentTransactionRepository]):
    """Encapsulates payment processing, wallet operations, refunds, and invoice generation."""

    def __init__(
        self,
        tx_repository: PaymentTransactionRepository,
        wallet_repository: WalletRepository,
        event_publisher: Optional[IEventPublisher] = None,
        invoice_generator: Optional[InvoiceGenerator] = None,
    ) -> None:
        super().__init__(repository=tx_repository, event_publisher=event_publisher)
        self._wallet_repo = wallet_repository
        self._invoice_generator = invoice_generator or InvoiceGenerator()

    @property
    def wallet_repository(self) -> WalletRepository:
        return self._wallet_repo

    async def get_wallet(self, user_id: str) -> Wallet:
        """Retrieve a user's wallet, auto-initializing a demo wallet with 500,000 VND if absent."""
        return await self._wallet_repo.get_or_create_wallet(user_id, initial_balance=500_000.0)

    async def topup_wallet(self, payload: WalletTopupRequest) -> Wallet:
        """Deposit funds into user's wallet atomically and record a TOPUP ledger transaction."""
        if hasattr(self._wallet_repo, "atomic_deposit"):
            wallet = await self._wallet_repo.atomic_deposit(payload.user_id, payload.amount)
        else:
            wallet = await self._wallet_repo.get_or_create_wallet(payload.user_id)
            wallet.deposit(payload.amount)
            wallet = await self._wallet_repo.save(wallet)

        tx = PaymentTransaction(
            user_id=payload.user_id,
            reference_id=wallet.id,
            reference_type=ReferenceType.WALLET.value,
            transaction_type=TransactionType.TOPUP.value,
            payment_method=PaymentMethod.MOCK_GATEWAY.value,
            amount=payload.amount,
            status=TransactionStatus.SUCCESS.value,
            description=payload.description or "Wallet top-up",
        )
        await self.repository.save(tx)

        try:
            await self.publish_domain_event(
                topic="payment.wallet_topup",
                payload={
                    "user_id": payload.user_id,
                    "wallet_id": wallet.id,
                    "amount": payload.amount,
                    "new_balance": wallet.balance,
                    "transaction_id": tx.id,
                },
                source_service="payment-service",
            )
        except Exception as exc:
            self.logger.warning(f"Non-fatal Kafka publish error on payment.wallet_topup: {exc}")
        return wallet

    async def withdraw_wallet(self, payload: WalletWithdrawRequest) -> Wallet:
        """Debit funds from user's wallet atomically and record a WITHDRAW ledger transaction."""
        if hasattr(self._wallet_repo, "atomic_debit"):
            wallet = await self._wallet_repo.atomic_debit(payload.user_id, payload.amount)
        else:
            wallet = await self._wallet_repo.get_or_create_wallet(payload.user_id)
            wallet.debit(payload.amount)
            wallet = await self._wallet_repo.save(wallet)

        tx = PaymentTransaction(
            user_id=payload.user_id,
            reference_id=wallet.id,
            reference_type=ReferenceType.WALLET.value,
            transaction_type=TransactionType.WITHDRAW.value,
            payment_method=PaymentMethod.WALLET.value,
            amount=payload.amount,
            status=TransactionStatus.SUCCESS.value,
            description=payload.description or "Wallet withdrawal",
        )
        await self.repository.save(tx)
        return wallet

    @staticmethod
    def _normalize_reference_type(reference_type: Optional[str]) -> str:
        val = (reference_type or ReferenceType.RIDE.value).strip().lower()
        if val in ("food", "food_order", "order"):
            return ReferenceType.FOOD_ORDER.value
        if val == "ride":
            return ReferenceType.RIDE.value
        if val == "wallet":
            return ReferenceType.WALLET.value
        return val

    def _db_session(self):
        return getattr(self.repository, "_session", None) or getattr(
            self._wallet_repo, "_session", None
        )

    async def _commit_if_session(self) -> None:
        session = self._db_session()
        if session is not None and hasattr(session, "commit"):
            await session.commit()

    async def _rollback_if_session(self) -> None:
        session = self._db_session()
        if session is not None and hasattr(session, "rollback"):
            await session.rollback()

    async def _save_tx(self, entity: PaymentTransaction, commit: bool = True) -> PaymentTransaction:
        if hasattr(self.repository, "_session"):
            return await self.repository.save(entity, commit=commit)
        return await self.repository.save(entity)

    async def _save_wallet(self, entity: Wallet, commit: bool = True) -> Wallet:
        if hasattr(self._wallet_repo, "_session"):
            return await self._wallet_repo.save(entity, commit=commit)
        return await self._wallet_repo.save(entity)

    async def process_payment(self, payload: ProcessPaymentRequest) -> PaymentTransaction:
        """Execute a payment polymorphically (holding funds in escrow when applicable) and emit Kafka event."""
        if not payload.user_id or not str(payload.user_id).strip():
            raise BusinessRuleViolationException("user_id is required to process payment.")
        payer_id = str(payload.user_id).strip()
        method_str = payload.resolved_payment_method
        strategy = PaymentStrategyFactory.get_strategy(method_str)
        normalized_ref_type = self._normalize_reference_type(payload.reference_type)
        should_hold = (
            normalized_ref_type in (ReferenceType.RIDE.value, ReferenceType.FOOD_ORDER.value)
            and bool(getattr(payload, "hold_funds", True))
            and method_str != PaymentMethod.CASH.value
        )
        tx_type = TransactionType.HOLD.value if should_hold else TransactionType.PAYMENT.value

        tx = PaymentTransaction(
            user_id=payer_id,
            reference_id=payload.reference_id,
            reference_type=normalized_ref_type,
            transaction_type=tx_type,
            payment_method=method_str,
            amount=payload.amount,
            status=TransactionStatus.PENDING.value,
            description=payload.description
            or (
                f"Tạm giữ thanh toán {normalized_ref_type} #{payload.reference_id}"
                if should_hold
                else f"Payment for {normalized_ref_type} #{payload.reference_id}"
            ),
            restaurant_id=getattr(payload, "restaurant_id", None),
            restaurant_name=getattr(payload, "restaurant_name", None),
            restaurant_owner_id=getattr(payload, "restaurant_owner_id", None),
            driver_id=getattr(payload, "driver_id", None),
        )
        tx = await self._save_tx(tx, commit=False)

        try:
            settled = await strategy.execute_payment(tx, self._wallet_repo)
            tx = await self._save_tx(tx, commit=True)
        except Exception:
            await self._rollback_if_session()
            tx.mark_failed()
            await self._save_tx(tx, commit=True)
            raise

        try:
            if settled and tx.status == TransactionStatus.HELD.value:
                await self.publish_domain_event(
                    topic="payment.held",
                    payload={
                        "transaction_id": tx.id,
                        "user_id": tx.user_id,
                        "reference_id": tx.reference_id,
                        "reference_type": tx.reference_type,
                        "payment_method": tx.payment_method,
                        "amount": tx.amount,
                        "status": tx.status,
                        "restaurant_id": tx.restaurant_id,
                        "restaurant_name": tx.restaurant_name,
                    },
                    source_service="payment-service",
                )
            elif settled and tx.status == TransactionStatus.SUCCESS.value:
                await self.publish_domain_event(
                    topic="payment.success",
                    payload={
                        "transaction_id": tx.id,
                        "user_id": tx.user_id,
                        "reference_id": tx.reference_id,
                        "reference_type": tx.reference_type,
                        "payment_method": tx.payment_method,
                        "amount": tx.amount,
                        "status": tx.status,
                    },
                    source_service="payment-service",
                )
            else:
                await self.publish_domain_event(
                    topic="payment.failed",
                    payload={
                        "transaction_id": tx.id,
                        "user_id": tx.user_id,
                        "reference_id": tx.reference_id,
                        "amount": tx.amount,
                        "status": tx.status,
                    },
                    source_service="payment-service",
                )
        except Exception as exc:
            self.logger.warning(f"Non-fatal Kafka publish error after payment settlement: {exc}")
        return tx

    async def _find_payment_tx(
        self, reference_id: str, normalized_ref_type: str
    ) -> Optional[PaymentTransaction]:
        """Find original HOLD or PAYMENT transaction for reference_id (with legacy 'food' alias fallback)."""
        async def _lookup(ref_type: str) -> Optional[PaymentTransaction]:
            if hasattr(self.repository, "get_payment_by_reference"):
                return await self.repository.get_payment_by_reference(reference_id, ref_type)
            candidate = await self.repository.get_by_reference(reference_id, ref_type)
            if candidate is not None and getattr(candidate, "transaction_type", None) in (
                TransactionType.HOLD.value,
                TransactionType.PAYMENT.value,
            ):
                return candidate
            return None

        tx = await _lookup(normalized_ref_type)
        if tx is None and normalized_ref_type == ReferenceType.FOOD_ORDER.value:
            tx = await _lookup("food")
        return tx

    async def _credit_wallet_and_record_refund(
        self,
        tx: PaymentTransaction,
        refund_reason: str,
        was_held_wallet: bool = False,
        commit: bool = True,
    ) -> Tuple[Wallet, PaymentTransaction]:
        """Atomically refund wallet (or gateway refund record without minting Wallet balance), record REFUND, and emit Kafka."""
        method_norm = (tx.payment_method or "").strip().lower()
        is_wallet_method = method_norm == PaymentMethod.WALLET.value
        has_session = self._db_session() is not None
        if was_held_wallet:
            if hasattr(self._wallet_repo, "atomic_refund_hold"):
                if has_session:
                    wallet = await self._wallet_repo.atomic_refund_hold(tx.user_id, tx.amount, commit=False)
                else:
                    wallet = await self._wallet_repo.atomic_refund_hold(tx.user_id, tx.amount)
            else:
                wallet = await self._wallet_repo.get_or_create_wallet(tx.user_id)
                wallet.refund_hold(tx.amount)
                wallet = await self._save_wallet(wallet, commit=False)
        elif is_wallet_method:
            if hasattr(self._wallet_repo, "atomic_deposit"):
                if has_session:
                    wallet = await self._wallet_repo.atomic_deposit(tx.user_id, tx.amount, commit=False)
                else:
                    wallet = await self._wallet_repo.atomic_deposit(tx.user_id, tx.amount)
            else:
                wallet = await self._wallet_repo.get_or_create_wallet(tx.user_id)
                wallet.deposit(tx.amount)
                wallet = await self._save_wallet(wallet, commit=False)
        else:
            # Security Guard: external gateway holds (VNPay/MoMo/CreditCard) were never debited from Wallet.balance;
            # refund back to the gateway without crediting free cash into RideEatPay Wallet.balance.
            wallet = await self._wallet_repo.get_or_create_wallet(tx.user_id)

        refund_record = PaymentTransaction(
            user_id=tx.user_id,
            reference_id=tx.reference_id,
            reference_type=tx.reference_type,
            transaction_type=TransactionType.REFUND.value,
            payment_method=PaymentMethod.WALLET.value if is_wallet_method else method_norm,
            amount=tx.amount,
            status=TransactionStatus.SUCCESS.value,
            description=refund_reason,
            restaurant_id=getattr(tx, "restaurant_id", None),
            restaurant_name=getattr(tx, "restaurant_name", None),
            restaurant_owner_id=getattr(tx, "restaurant_owner_id", None),
            driver_id=getattr(tx, "driver_id", None),
        )
        saved_refund = await self._save_tx(refund_record, commit=commit)

        try:
            await self.publish_domain_event(
                topic="payment.refunded",
                payload={
                    "original_transaction_id": tx.id,
                    "refund_transaction_id": saved_refund.id,
                    "user_id": tx.user_id,
                    "reference_id": tx.reference_id,
                    "reference_type": tx.reference_type,
                    "amount": tx.amount,
                    "wallet_balance": wallet.balance,
                    "holding_balance": getattr(wallet, "holding_balance", 0.0),
                    "reason": refund_reason,
                },
                source_service="payment-service",
            )
        except Exception as exc:
            self.logger.warning(f"Non-fatal Kafka publish error on payment.refunded: {exc}")
        return wallet, saved_refund

    async def refund_payment(
        self, tx_id: str, payload: Optional[RefundPaymentRequest] = None
    ) -> PaymentTransaction:
        """Refund a held or settled payment transaction atomically."""
        tx = await self.repository.get_by_id_or_raise(tx_id)
        if tx.transaction_type not in (TransactionType.PAYMENT.value, TransactionType.HOLD.value):
            raise BusinessRuleViolationException(
                f"Only '{TransactionType.PAYMENT.value}' or '{TransactionType.HOLD.value}' transactions can be refunded.",
                details={"transaction_id": tx.id, "transaction_type": tx.transaction_type},
            )
        if (tx.payment_method or "").strip().lower() == PaymentMethod.CASH.value:
            raise BusinessRuleViolationException(
                "Cash transactions were not debited from wallet and cannot be refunded to wallet.",
                details={"transaction_id": tx.id, "payment_method": tx.payment_method},
            )

        was_held_wallet = (
            tx.status == TransactionStatus.HELD.value
            and (tx.payment_method or "").strip().lower() == PaymentMethod.WALLET.value
        )
        refund_reason = (
            payload.reason if payload and payload.reason else f"Refund for tx {tx.id}"
        )
        has_session = self._db_session() is not None
        try:
            if hasattr(self.repository, "atomic_mark_refunded"):
                if has_session:
                    claimed = await self.repository.atomic_mark_refunded(tx.id, commit=False)
                else:
                    claimed = await self.repository.atomic_mark_refunded(tx.id)
                if not claimed:
                    raise BusinessRuleViolationException(
                        "Transaction is already refunded or already settled.",
                        details={"transaction_id": tx.id, "status": tx.status},
                    )
                tx.status = TransactionStatus.REFUNDED.value
            else:
                tx.mark_refunded()
                tx = await self._save_tx(tx, commit=False)

            await self._credit_wallet_and_record_refund(
                tx, refund_reason, was_held_wallet=was_held_wallet, commit=False
            )
            await self._commit_if_session()
        except Exception:
            await self._rollback_if_session()
            raise
        return tx

    async def rollback_payment_by_reference(
        self,
        reference_id: str,
        reference_type: str = "ride",
        reason: Optional[str] = None,
        expected_user_id: Optional[str] = None,
    ) -> Dict[str, Any]:
        """Idempotently rollback a held/settled payment by ride_id/order_id and refund wallet."""
        normalized_ref_type = self._normalize_reference_type(reference_type)
        tx = await self._find_payment_tx(reference_id, normalized_ref_type)

        if tx is None:
            return {
                "refunded": False,
                "already_refunded": False,
                "status": "no_payment_found",
                "reference_id": reference_id,
                "reference_type": normalized_ref_type,
                "original_transaction_id": None,
                "refund_transaction_id": None,
                "payment_method": None,
                "refunded_amount": 0.0,
                "wallet_balance": None,
                "holding_balance": None,
                "message": "Không tìm thấy giao dịch thanh toán cần hoàn tiền cho mã tham chiếu này.",
            }

        if expected_user_id and tx.user_id != expected_user_id:
            raise ForbiddenAccessException("Cannot rollback another user's payment transaction.")

        async def _already_refunded_response() -> Dict[str, Any]:
            wallet = await self.get_wallet(tx.user_id)
            existing_refund = (
                await self.repository.get_refund_by_reference(tx.reference_id, tx.reference_type)
                if hasattr(self.repository, "get_refund_by_reference")
                else None
            )
            return {
                "refunded": False,
                "already_refunded": True,
                "status": "already_refunded",
                "reference_id": tx.reference_id,
                "reference_type": tx.reference_type,
                "original_transaction_id": tx.id,
                "refund_transaction_id": existing_refund.id if existing_refund else None,
                "payment_method": tx.payment_method,
                "refunded_amount": 0.0,
                "wallet_balance": wallet.balance,
                "holding_balance": getattr(wallet, "holding_balance", 0.0),
                "message": "Giao dịch này đã được hoàn tiền trước đó.",
            }

        if tx.status == TransactionStatus.REFUNDED.value:
            return await _already_refunded_response()

        if tx.status not in (TransactionStatus.HELD.value, TransactionStatus.SUCCESS.value):
            return {
                "refunded": False,
                "already_refunded": False,
                "status": "not_applicable",
                "reference_id": tx.reference_id,
                "reference_type": tx.reference_type,
                "original_transaction_id": tx.id,
                "refund_transaction_id": None,
                "payment_method": tx.payment_method,
                "refunded_amount": 0.0,
                "wallet_balance": None,
                "holding_balance": None,
                "message": f"Giao dịch đang ở trạng thái '{tx.status}', không thể hoàn tiền.",
            }

        # Cash Guard: cash orders were never held/debited from wallet and must NOT credit wallet on cancel
        if (tx.payment_method or "").strip().lower() == PaymentMethod.CASH.value:
            return {
                "refunded": False,
                "already_refunded": False,
                "status": "not_applicable",
                "reference_id": tx.reference_id,
                "reference_type": tx.reference_type,
                "original_transaction_id": tx.id,
                "refund_transaction_id": None,
                "payment_method": tx.payment_method,
                "refunded_amount": 0.0,
                "wallet_balance": None,
                "holding_balance": None,
                "message": "Đơn thanh toán tiền mặt chưa thu phí, không phát sinh hoàn tiền vào ví.",
            }

        was_held_wallet = (
            tx.status == TransactionStatus.HELD.value
            and (tx.payment_method or "").strip().lower() == PaymentMethod.WALLET.value
        )
        refund_reason = (
            reason.strip()
            if reason and reason.strip()
            else f"Hoàn tiền hủy {normalized_ref_type} #{tx.reference_id[:8].upper()}"
        )
        has_session = self._db_session() is not None
        try:
            if hasattr(self.repository, "atomic_mark_refunded"):
                if has_session:
                    claimed = await self.repository.atomic_mark_refunded(tx.id, commit=False)
                else:
                    claimed = await self.repository.atomic_mark_refunded(tx.id)
                if not claimed:
                    return await _already_refunded_response()
                tx.status = TransactionStatus.REFUNDED.value
            else:
                tx.mark_refunded()
                tx = await self._save_tx(tx, commit=False)

            wallet, refund_record = await self._credit_wallet_and_record_refund(
                tx, refund_reason, was_held_wallet=was_held_wallet, commit=False
            )
            await self._commit_if_session()
        except Exception:
            await self._rollback_if_session()
            raise
        method_label = (
            "từ tạm giữ về ví RideEatPay"
            if (tx.payment_method or "").strip().lower() == PaymentMethod.WALLET.value
            else f"qua cổng {(tx.payment_method or '').upper()}"
        )
        return {
            "refunded": True,
            "already_refunded": False,
            "status": "refunded",
            "reference_id": tx.reference_id,
            "reference_type": tx.reference_type,
            "original_transaction_id": tx.id,
            "refund_transaction_id": refund_record.id,
            "payment_method": tx.payment_method,
            "refunded_amount": tx.amount,
            "wallet_balance": wallet.balance,
            "holding_balance": getattr(wallet, "holding_balance", 0.0),
            "message": f"Đã hoàn {int(round(tx.amount)):,} VND {method_label}.",
        }

    async def release_and_settle_payment(
        self, payload: ReleasePaymentRequest
    ) -> Dict[str, Any]:
        """Release held escrow funds atomically on completion and split payouts (90/90/10 food, 80/20 ride)."""
        normalized_ref_type = self._normalize_reference_type(payload.reference_type)
        tx = await self._find_payment_tx(payload.reference_id, normalized_ref_type)

        if tx is None:
            return {
                "settled": False,
                "already_settled": False,
                "status": "no_payment_found",
                "reference_id": payload.reference_id,
                "reference_type": normalized_ref_type,
                "original_transaction_id": None,
                "total_amount": 0.0,
                "merchant_amount": 0.0,
                "driver_amount": 0.0,
                "platform_fee": 0.0,
                "customer_holding_balance": None,
                "message": "Không tìm thấy giao dịch cần giải ngân.",
            }

        if tx.status == TransactionStatus.SETTLED.value:
            return {
                "settled": False,
                "already_settled": True,
                "status": "already_settled",
                "reference_id": tx.reference_id,
                "reference_type": tx.reference_type,
                "original_transaction_id": tx.id,
                "total_amount": tx.amount,
                "merchant_amount": getattr(tx, "merchant_amount", 0.0) or 0.0,
                "driver_amount": getattr(tx, "driver_amount", 0.0) or 0.0,
                "platform_fee": getattr(tx, "platform_fee", 0.0) or 0.0,
                "customer_holding_balance": None,
                "message": "Đơn này đã được giải ngân trước đó.",
            }

        if tx.status == TransactionStatus.REFUNDED.value:
            return {
                "settled": False,
                "already_settled": False,
                "status": "already_refunded",
                "reference_id": tx.reference_id,
                "reference_type": tx.reference_type,
                "original_transaction_id": tx.id,
                "total_amount": tx.amount,
                "merchant_amount": 0.0,
                "driver_amount": 0.0,
                "platform_fee": 0.0,
                "customer_holding_balance": None,
                "message": "Giao dịch đã hoàn tiền, không thể giải ngân.",
            }

        was_held_wallet = (
            tx.status == TransactionStatus.HELD.value
            and (tx.payment_method or "").strip().lower() == PaymentMethod.WALLET.value
        )
        settled_total = float(tx.amount or payload.total_amount or 0.0)
        treasury_subsidy = 0.0
        if normalized_ref_type == ReferenceType.RIDE.value:
            driver_amount = round(settled_total * 0.80, 0)
            merchant_amount = 0.0
            platform_fee = max(0.0, round(settled_total - driver_amount, 0))
        else:
            delivery_val = float(payload.delivery_fee) if payload.delivery_fee is not None else 0.0
            subtotal_val = (
                float(payload.subtotal)
                if payload.subtotal is not None
                else max(0.0, settled_total - delivery_val)
            )
            raw_merchant = round(subtotal_val * 0.90, 0)
            raw_driver = round(delivery_val * 0.90, 0)
            partner_total = raw_merchant + raw_driver
            if partner_total <= settled_total:
                merchant_amount = raw_merchant
                driver_amount = raw_driver
                platform_fee = round(settled_total - merchant_amount - driver_amount, 0)
            else:
                shortfall = round(partner_total - settled_total, 0)
                treasury = await self._wallet_repo.get_or_create_wallet(
                    "platform-treasury", initial_balance=0.0
                )
                if getattr(treasury, "balance", 0.0) >= shortfall and (
                    hasattr(self._wallet_repo, "atomic_debit") or hasattr(treasury, "debit")
                ):
                    treasury_subsidy = shortfall
                    merchant_amount = raw_merchant
                    driver_amount = raw_driver
                elif partner_total > 0:
                    scale = settled_total / partner_total
                    merchant_amount = round(raw_merchant * scale, 0)
                    driver_amount = max(0.0, round(settled_total - merchant_amount, 0))
                else:
                    merchant_amount = 0.0
                    driver_amount = 0.0
                platform_fee = 0.0

        has_session = self._db_session() is not None
        rest_id = payload.restaurant_id or getattr(tx, "restaurant_id", None)
        rest_name = payload.restaurant_name or getattr(tx, "restaurant_name", None)
        rest_owner_id = payload.restaurant_owner_id or getattr(tx, "restaurant_owner_id", None)
        driver_id = payload.driver_id or getattr(tx, "driver_id", None)
        customer_holding_balance: Optional[float] = None

        try:
            if hasattr(self.repository, "atomic_mark_settled"):
                if has_session:
                    claimed = await self.repository.atomic_mark_settled(tx.id, commit=False)
                else:
                    claimed = await self.repository.atomic_mark_settled(tx.id)
                if not claimed:
                    return {
                        "settled": False,
                        "already_settled": True,
                        "status": "already_settled",
                        "reference_id": tx.reference_id,
                        "reference_type": tx.reference_type,
                        "original_transaction_id": tx.id,
                        "total_amount": settled_total,
                        "merchant_amount": getattr(tx, "merchant_amount", 0.0) or 0.0,
                        "driver_amount": getattr(tx, "driver_amount", 0.0) or 0.0,
                        "platform_fee": getattr(tx, "platform_fee", 0.0) or 0.0,
                        "customer_holding_balance": None,
                        "message": "Đơn này đã được giải ngân trước đó.",
                    }
                tx.status = TransactionStatus.SETTLED.value
            else:
                tx.mark_settled()

            tx.restaurant_id = rest_id
            tx.restaurant_name = rest_name
            tx.restaurant_owner_id = rest_owner_id
            tx.driver_id = driver_id
            tx.merchant_amount = merchant_amount
            tx.driver_amount = driver_amount
            tx.platform_fee = platform_fee
            await self._save_tx(tx, commit=False)

            if was_held_wallet:
                if hasattr(self._wallet_repo, "atomic_release_hold"):
                    if has_session:
                        cust_wallet = await self._wallet_repo.atomic_release_hold(
                            tx.user_id, tx.amount, commit=False
                        )
                    else:
                        cust_wallet = await self._wallet_repo.atomic_release_hold(
                            tx.user_id, tx.amount
                        )
                else:
                    cust_wallet = await self._wallet_repo.get_or_create_wallet(tx.user_id)
                    cust_wallet.release_hold(tx.amount)
                    cust_wallet = await self._save_wallet(cust_wallet, commit=False)
                customer_holding_balance = getattr(cust_wallet, "holding_balance", 0.0)

            is_cash = (tx.payment_method or "").strip().lower() == PaymentMethod.CASH.value
            ref_short = tx.reference_id[:8].upper()
            if not is_cash:
                if treasury_subsidy > 0:
                    if hasattr(self._wallet_repo, "atomic_debit"):
                        if has_session:
                            await self._wallet_repo.atomic_debit(
                                "platform-treasury", treasury_subsidy, commit=False
                            )
                        else:
                            await self._wallet_repo.atomic_debit("platform-treasury", treasury_subsidy)
                    else:
                        tw = await self._wallet_repo.get_or_create_wallet(
                            "platform-treasury", initial_balance=0.0
                        )
                        tw.debit(treasury_subsidy)
                        await self._save_wallet(tw, commit=False)

                async def _disburse(
                    target_user_id: str,
                    payout_val: float,
                    desc: str,
                    m_amt: float = 0.0,
                    d_amt: float = 0.0,
                    p_amt: float = 0.0,
                ) -> None:
                    if hasattr(self._wallet_repo, "atomic_deposit"):
                        if has_session:
                            await self._wallet_repo.atomic_deposit(
                                target_user_id, payout_val, default_balance=0.0, commit=False
                            )
                        else:
                            await self._wallet_repo.atomic_deposit(
                                target_user_id, payout_val, default_balance=0.0
                            )
                    else:
                        w = await self._wallet_repo.get_or_create_wallet(
                            target_user_id, initial_balance=0.0
                        )
                        w.deposit(payout_val)
                        await self._save_wallet(w, commit=False)
                    payout_tx = PaymentTransaction(
                        user_id=target_user_id,
                        reference_id=tx.reference_id,
                        reference_type=tx.reference_type,
                        transaction_type=TransactionType.PAYOUT.value,
                        payment_method=PaymentMethod.WALLET.value,
                        amount=payout_val,
                        status=TransactionStatus.SUCCESS.value,
                        description=desc,
                        restaurant_id=rest_id,
                        restaurant_name=rest_name,
                        restaurant_owner_id=rest_owner_id,
                        driver_id=driver_id,
                        merchant_amount=m_amt,
                        driver_amount=d_amt,
                        platform_fee=p_amt,
                    )
                    await self._save_tx(payout_tx, commit=False)

                if merchant_amount > 0 and rest_owner_id:
                    label = f" ({rest_name})" if rest_name else ""
                    await _disburse(
                        rest_owner_id,
                        merchant_amount,
                        f"Giải ngân 90% tiền món đơn #{ref_short}{label}",
                        m_amt=merchant_amount,
                    )
                if driver_amount > 0 and driver_id:
                    pct_label = (
                        "80% cước chuyến"
                        if normalized_ref_type == ReferenceType.RIDE.value
                        else "90% phí giao đơn"
                    )
                    await _disburse(
                        driver_id,
                        driver_amount,
                        f"Giải ngân {pct_label} #{ref_short}",
                        d_amt=driver_amount,
                    )
                if platform_fee > 0:
                    await _disburse(
                        "platform-treasury",
                        platform_fee,
                        f"Phí nền tảng {normalized_ref_type} #{ref_short}",
                        p_amt=platform_fee,
                    )

            await self._commit_if_session()
        except Exception:
            await self._rollback_if_session()
            raise

        try:
            await self.publish_domain_event(
                topic="payment.settled",
                payload={
                    "original_transaction_id": tx.id,
                    "user_id": tx.user_id,
                    "reference_id": tx.reference_id,
                    "reference_type": tx.reference_type,
                    "total_amount": settled_total,
                    "merchant_amount": merchant_amount,
                    "driver_amount": driver_amount,
                    "platform_fee": platform_fee,
                    "restaurant_id": rest_id,
                    "restaurant_name": rest_name,
                    "restaurant_owner_id": rest_owner_id,
                    "driver_id": driver_id,
                    "customer_holding_balance": customer_holding_balance,
                },
                source_service="payment-service",
            )
        except Exception as exc:
            self.logger.warning(f"Non-fatal Kafka publish error on payment.settled: {exc}")

        return {
            "settled": True,
            "already_settled": False,
            "status": "settled",
            "reference_id": tx.reference_id,
            "reference_type": tx.reference_type,
            "original_transaction_id": tx.id,
            "total_amount": settled_total,
            "merchant_amount": merchant_amount,
            "driver_amount": driver_amount,
            "platform_fee": platform_fee,
            "customer_holding_balance": customer_holding_balance,
            "message": (
                "Đơn tiền mặt đã đối soát hoàn tất."
                if is_cash
                else f"Đã giải ngân {int(round(settled_total)):,} VND từ ví tạm giữ."
            ),
        }

    async def list_user_transactions(
        self, user_id: str, skip: int = 0, limit: int = 50
    ) -> List[PaymentTransaction]:
        """Retrieve paginated transaction ledger for a specific user."""
        return await self.repository.list_by_user(user_id=user_id, skip=skip, limit=limit)

    async def get_transaction_invoice(self, tx_id: str) -> Dict[str, Any]:
        """Generate structured invoice & HTML receipt for a transaction."""
        tx = await self.repository.get_by_id_or_raise(tx_id)
        return self._invoice_generator.generate_structured_invoice(tx)

    # --- VNPay Sandbox Integration (v2.1.0 HMAC-SHA512 + IPN + Return) ---

    @staticmethod
    def _vnpay_hash_data(params: Dict[str, Any]) -> str:
        filtered = [
            (k, str(v))
            for k, v in sorted(params.items())
            if k.startswith("vnp_") and k not in ("vnp_SecureHash", "vnp_SecureHashType") and v is not None and str(v) != ""
        ]
        return "&".join(f"{k}={urllib.parse.quote_plus(v)}" for k, v in filtered)

    @classmethod
    def _vnpay_sign(cls, params: Dict[str, Any], secret: str) -> str:
        hash_data = cls._vnpay_hash_data(params)
        return hmac.new(
            secret.encode("utf-8"),
            hash_data.encode("utf-8"),
            hashlib.sha512,
        ).hexdigest()

    @classmethod
    def verify_vnpay_signature(cls, query_params: Dict[str, str]) -> bool:
        secret = os.getenv("VNPAY_HASH_SECRET", "").strip()
        received = str(query_params.get("vnp_SecureHash", "")).strip()
        if not secret or not received:
            return False
        expected = cls._vnpay_sign(query_params, secret)
        return hmac.compare_digest(expected.lower(), received.lower())

    async def create_vnpay_payment_url(
        self,
        user_id: str,
        payload: CreateVnpayUrlRequest,
        client_ip: str = "127.0.0.1",
    ) -> CreateVnpayUrlResponse:
        """Create a pending PaymentTransaction and return signed VNPay Sandbox checkout URL."""
        tmn_code = os.getenv("VNPAY_TMN_CODE", "").strip()
        hash_secret = os.getenv("VNPAY_HASH_SECRET", "").strip()
        vnp_url = os.getenv(
            "VNPAY_URL",
            "https://sandbox.vnpaytest.vn/paymentv2/vpcpay.html",
        ).strip()
        return_url = os.getenv(
            "VNPAY_RETURN_URL",
            "https://rideeat.lephuu.id.vn/api/payments/vnpay-return",
        ).strip()

        if not tmn_code or not hash_secret:
            raise BusinessRuleViolationException(
                "VNPay Sandbox chưa được cấu hình VNPAY_TMN_CODE / VNPAY_HASH_SECRET trên server."
            )

        purpose = (payload.purpose or "wallet_topup").strip().lower()
        is_topup = purpose == "wallet_topup"
        tx_id = "VNP" + uuid.uuid4().hex[:17].upper()

        tx = PaymentTransaction(
            id=tx_id,
            user_id=user_id,
            reference_id=payload.reference_id or tx_id,
            reference_type=ReferenceType.WALLET.value if is_topup else purpose,
            transaction_type=TransactionType.TOPUP.value if is_topup else TransactionType.PAYMENT.value,
            payment_method=PaymentMethod.VNPAY.value,
            amount=float(round(payload.amount, 0)),
            status=TransactionStatus.PENDING.value,
            description=payload.description
            or (f"Nap vi RideEatPay qua VNPay Sandbox ({int(payload.amount):,} VND)" if is_topup else f"Thanh toan {purpose} #{payload.reference_id or tx_id}"),
        )
        await self.repository.save(tx)

        vn_tz = timezone(timedelta(hours=7))
        now_vn = datetime.now(vn_tz)
        expire_vn = now_vn + timedelta(minutes=15)

        safe_ip = client_ip.split(",")[0].strip() if client_ip else "127.0.0.1"
        if ":" in safe_ip or not safe_ip:
            safe_ip = "127.0.0.1"

        vnp_params: Dict[str, Any] = {
            "vnp_Version": "2.1.0",
            "vnp_Command": "pay",
            "vnp_TmnCode": tmn_code,
            "vnp_Amount": str(int(round(tx.amount * 100))),
            "vnp_CurrCode": "VND",
            "vnp_TxnRef": tx_id,
            "vnp_OrderInfo": f"Nap vi RideEatPay {tx_id}" if is_topup else f"Thanh toan RideEat {tx_id}",
            "vnp_OrderType": "other",
            "vnp_Locale": "vn",
            "vnp_ReturnUrl": return_url,
            "vnp_IpAddr": safe_ip,
            "vnp_CreateDate": now_vn.strftime("%Y%m%d%H%M%S"),
            "vnp_ExpireDate": expire_vn.strftime("%Y%m%d%H%M%S"),
        }
        secure_hash = self._vnpay_sign(vnp_params, hash_secret)
        query_string = self._vnpay_hash_data(vnp_params)
        checkout_url = f"{vnp_url}?{query_string}&vnp_SecureHash={secure_hash}"

        return CreateVnpayUrlResponse(
            payment_url=checkout_url,
            txn_ref=tx_id,
            amount=tx.amount,
            status=tx.status,
        )

    async def process_vnpay_callback(self, query_params: Dict[str, str]) -> Dict[str, Any]:
        """Verify VNPay IPN/Return HMAC-SHA512 signature and atomically settle transaction + wallet."""
        if not self.verify_vnpay_signature(query_params):
            return {"RspCode": "97", "Message": "Invalid Signature", "ok": False}

        txn_ref = str(query_params.get("vnp_TxnRef", "")).strip()
        if not txn_ref:
            return {"RspCode": "01", "Message": "Order not found", "ok": False}

        tx = await self.repository.get_by_id(txn_ref)
        if tx is None:
            return {"RspCode": "01", "Message": "Order not found", "ok": False}

        try:
            vnp_amount = int(query_params.get("vnp_Amount", "0"))
        except ValueError:
            return {"RspCode": "04", "Message": "Invalid Amount", "ok": False}

        if int(round(tx.amount * 100)) != vnp_amount:
            return {"RspCode": "04", "Message": "Invalid Amount", "ok": False}

        resp_code = str(query_params.get("vnp_ResponseCode", "")).strip()
        tx_status = str(query_params.get("vnp_TransactionStatus", resp_code)).strip()
        is_paid = resp_code == "00" and tx_status == "00"

        if tx.status != TransactionStatus.PENDING.value:
            return {
                "RspCode": "02",
                "Message": "Order already confirmed",
                "ok": tx.status == TransactionStatus.SUCCESS.value,
                "tx": tx,
                "code": resp_code,
            }

        if is_paid:
            tx.mark_success()
            tx = await self.repository.save(tx)
            if tx.transaction_type == TransactionType.TOPUP.value:
                if hasattr(self._wallet_repo, "atomic_deposit"):
                    wallet = await self._wallet_repo.atomic_deposit(tx.user_id, tx.amount)
                else:
                    wallet = await self._wallet_repo.get_or_create_wallet(tx.user_id)
                    wallet.deposit(tx.amount)
                    wallet = await self._wallet_repo.save(wallet)
                try:
                    await self.publish_domain_event(
                        topic="payment.wallet_topup",
                        payload={
                            "user_id": tx.user_id,
                            "wallet_id": wallet.id,
                            "amount": tx.amount,
                            "new_balance": wallet.balance,
                            "transaction_id": tx.id,
                            "provider": "vnpay_sandbox",
                        },
                        source_service="payment-service",
                    )
                except Exception as exc:
                    self.logger.warning(f"Non-fatal Kafka publish error on vnpay topup: {exc}")
            else:
                try:
                    await self.publish_domain_event(
                        topic="payment.success",
                        payload={
                            "transaction_id": tx.id,
                            "user_id": tx.user_id,
                            "reference_id": tx.reference_id,
                            "reference_type": tx.reference_type,
                            "payment_method": "vnpay",
                            "amount": tx.amount,
                            "status": tx.status,
                        },
                        source_service="payment-service",
                    )
                except Exception as exc:
                    self.logger.warning(f"Non-fatal Kafka publish error on vnpay payment: {exc}")
        else:
            tx.mark_failed()
            tx = await self.repository.save(tx)

        return {
            "RspCode": "00",
            "Message": "Confirm Success",
            "ok": is_paid,
            "tx": tx,
            "code": resp_code,
        }
