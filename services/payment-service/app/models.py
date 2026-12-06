"""Domain Entities and Aggregate Roots for Payment & Wallet Service (OOP Encapsulation & Inheritance)."""

from enum import Enum
from typing import Optional
from sqlalchemy import Float, String
from sqlalchemy.orm import Mapped, mapped_column

from services.common.db.base import BaseORMModel, TimestampMixin, utc_now
from services.common.exceptions import (
    BusinessRuleViolationException,
    InsufficientBalanceException,
    InvalidStateTransitionException,
)


class ReferenceType(str, Enum):
    RIDE = "ride"
    FOOD_ORDER = "food_order"
    WALLET = "wallet"


class TransactionType(str, Enum):
    PAYMENT = "payment"
    HOLD = "hold"
    RELEASE = "release"
    PAYOUT = "payout"
    REFUND = "refund"
    TOPUP = "topup"
    WITHDRAW = "withdraw"


class PaymentMethod(str, Enum):
    CASH = "cash"
    WALLET = "wallet"
    MOCK_GATEWAY = "mock_gateway"
    VNPAY = "vnpay"
    MOMO = "momo"
    CREDIT_CARD = "credit_card"


class TransactionStatus(str, Enum):
    PENDING = "pending"
    HELD = "held"
    SUCCESS = "success"
    SETTLED = "settled"
    FAILED = "failed"
    REFUNDED = "refunded"


class Wallet(BaseORMModel, TimestampMixin):
    """Domain entity representing a user's digital wallet with encapsulated balance invariants."""

    __tablename__ = "wallets"

    user_id: Mapped[str] = mapped_column(String(64), unique=True, index=True, nullable=False)
    balance: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    holding_balance: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    currency: Mapped[str] = mapped_column(String(16), default="VND", nullable=False)

    def deposit(self, amount: float) -> float:
        """Encapsulated domain behavior: credit funds to wallet after validating amount."""
        if amount <= 0:
            raise BusinessRuleViolationException(
                "Deposit amount must be strictly positive.",
                details={"amount": amount},
            )
        self.balance = round(self.balance + amount, 2)
        self.updated_at = utc_now()
        return self.balance

    def debit(self, amount: float) -> float:
        """Encapsulated domain behavior: debit funds from wallet if sufficient balance exists."""
        if amount <= 0:
            raise BusinessRuleViolationException(
                "Debit amount must be strictly positive.",
                details={"amount": amount},
            )
        if self.balance < amount:
            raise InsufficientBalanceException(
                current_balance=self.balance,
                required_amount=amount,
            )
        self.balance = round(self.balance - amount, 2)
        self.updated_at = utc_now()
        return self.balance

    def hold(self, amount: float) -> float:
        """Move funds from available balance into holding_balance during active order/ride."""
        if amount <= 0:
            raise BusinessRuleViolationException(
                "Hold amount must be strictly positive.",
                details={"amount": amount},
            )
        if self.balance < amount:
            raise InsufficientBalanceException(
                current_balance=self.balance,
                required_amount=amount,
            )
        self.balance = round(self.balance - amount, 2)
        self.holding_balance = round((self.holding_balance or 0.0) + amount, 2)
        self.updated_at = utc_now()
        return self.holding_balance

    def refund_hold(self, amount: float) -> float:
        """Return funds from holding_balance back into available balance upon cancellation."""
        if amount <= 0:
            raise BusinessRuleViolationException(
                "Refund hold amount must be strictly positive.",
                details={"amount": amount},
            )
        self.holding_balance = max(0.0, round((self.holding_balance or 0.0) - amount, 2))
        self.balance = round(self.balance + amount, 2)
        self.updated_at = utc_now()
        return self.balance

    def release_hold(self, amount: float) -> float:
        """Release held escrow balance when the trip/order is completed and disbursed."""
        if amount <= 0:
            raise BusinessRuleViolationException(
                "Release hold amount must be strictly positive.",
                details={"amount": amount},
            )
        self.holding_balance = max(0.0, round((self.holding_balance or 0.0) - amount, 2))
        self.updated_at = utc_now()
        return self.holding_balance


class PaymentTransaction(BaseORMModel, TimestampMixin):
    """Domain entity representing an immutable financial ledger record and its state lifecycle."""

    __tablename__ = "payment_transactions"

    user_id: Mapped[str] = mapped_column(String(64), index=True, nullable=False)
    reference_id: Mapped[str] = mapped_column(String(64), index=True, nullable=False)
    reference_type: Mapped[str] = mapped_column(
        String(32), default=ReferenceType.RIDE.value, nullable=False
    )
    transaction_type: Mapped[str] = mapped_column(
        String(32), default=TransactionType.PAYMENT.value, nullable=False
    )
    payment_method: Mapped[str] = mapped_column(
        String(32), default=PaymentMethod.WALLET.value, nullable=False
    )
    amount: Mapped[float] = mapped_column(Float, nullable=False)
    status: Mapped[str] = mapped_column(
        String(32), default=TransactionStatus.PENDING.value, index=True, nullable=False
    )
    description: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    restaurant_id: Mapped[Optional[str]] = mapped_column(String(64), index=True, nullable=True)
    restaurant_name: Mapped[Optional[str]] = mapped_column(String(180), nullable=True)
    restaurant_owner_id: Mapped[Optional[str]] = mapped_column(String(64), index=True, nullable=True)
    driver_id: Mapped[Optional[str]] = mapped_column(String(64), index=True, nullable=True)
    merchant_amount: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    driver_amount: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    platform_fee: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)

    def mark_held(self) -> None:
        """Transition transaction state from PENDING to HELD."""
        if self.status not in (TransactionStatus.PENDING.value, TransactionStatus.HELD.value):
            raise InvalidStateTransitionException(
                "PaymentTransaction", self.status, TransactionStatus.HELD.value
            )
        self.status = TransactionStatus.HELD.value
        self.updated_at = utc_now()

    def mark_success(self) -> None:
        """Transition transaction state to SUCCESS."""
        if self.status not in (TransactionStatus.PENDING.value, TransactionStatus.SUCCESS.value):
            raise InvalidStateTransitionException(
                "PaymentTransaction", self.status, TransactionStatus.SUCCESS.value
            )
        self.status = TransactionStatus.SUCCESS.value
        self.updated_at = utc_now()

    def mark_settled(self) -> None:
        """Transition transaction state from HELD or SUCCESS to SETTLED."""
        if self.status not in (
            TransactionStatus.HELD.value,
            TransactionStatus.SUCCESS.value,
            TransactionStatus.SETTLED.value,
        ):
            raise InvalidStateTransitionException(
                "PaymentTransaction", self.status, TransactionStatus.SETTLED.value
            )
        self.status = TransactionStatus.SETTLED.value
        self.updated_at = utc_now()

    def mark_failed(self) -> None:
        """Transition transaction state to FAILED."""
        if self.status not in (TransactionStatus.PENDING.value, TransactionStatus.FAILED.value):
            raise InvalidStateTransitionException(
                "PaymentTransaction", self.status, TransactionStatus.FAILED.value
            )
        self.status = TransactionStatus.FAILED.value
        self.updated_at = utc_now()

    def mark_refunded(self) -> None:
        """Transition transaction state from HELD or SUCCESS to REFUNDED."""
        if self.status not in (TransactionStatus.HELD.value, TransactionStatus.SUCCESS.value):
            raise InvalidStateTransitionException(
                "PaymentTransaction", self.status, TransactionStatus.REFUNDED.value
            )
        self.status = TransactionStatus.REFUNDED.value
        self.updated_at = utc_now()

    def to_payment_completed_payload(self, invoice_number: Optional[str] = None):
        """Serialize transaction record into strongly-typed Kafka event contract."""
        from services.common.contracts.events import PaymentCompletedEventPayload
        from services.common.contracts.enums import PaymentStatus as ContractPaymentStatus
        from services.common.contracts.enums import PaymentMethod as ContractPaymentMethod

        try:
            pm = ContractPaymentMethod(self.payment_method.lower())
        except ValueError:
            pm = ContractPaymentMethod.WALLET

        try:
            ps = ContractPaymentStatus(self.status.lower())
        except ValueError:
            ps = ContractPaymentStatus.SUCCESS

        return PaymentCompletedEventPayload(
            transaction_id=self.id,
            invoice_number=invoice_number or f"INV-{self.id[:8].upper()}",
            user_id=self.user_id,
            order_or_ride_id=self.reference_id,
            amount=self.amount,
            payment_method=pm,
            status=ps,
            timestamp=self.updated_at.isoformat() if self.updated_at else utc_now().isoformat(),
        )
