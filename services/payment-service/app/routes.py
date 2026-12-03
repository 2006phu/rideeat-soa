"""FastAPI REST Routes for Payment & Wallet Service."""

import os
from typing import Any, Dict, List
from fastapi import APIRouter, Depends, Query, Request
from fastapi.responses import RedirectResponse
from sqlalchemy.ext.asyncio import AsyncSession

from services.common.exceptions import ForbiddenAccessException
from services.common.security.firebase_auth import CurrentUser, RequireRole, UserRole, get_current_user
from app.repositories import PaymentTransactionRepository, WalletRepository
from app.schemas import (
    CreateVnpayUrlRequest,
    CreateVnpayUrlResponse,
    PaymentTransactionResponse,
    ProcessPaymentRequest,
    RefundPaymentRequest,
    RollbackPaymentRequest,
    RollbackPaymentResponse,
    WalletResponse,
    WalletTopupRequest,
    WalletWithdrawRequest,
)
from app.service import PaymentApplicationService

router = APIRouter(prefix="/api/payments", tags=["Payments & Wallet"])


async def get_db_session(request: Request):
    db_manager = request.app.state.db_manager
    async for session in db_manager.get_session():
        yield session


def get_payment_service(
    request: Request,
    session: AsyncSession = Depends(get_db_session),
) -> PaymentApplicationService:
    tx_repo = PaymentTransactionRepository(session)
    wallet_repo = WalletRepository(session)
    kafka_bus = getattr(request.app.state, "kafka_bus", None)
    return PaymentApplicationService(
        tx_repository=tx_repo,
        wallet_repository=wallet_repo,
        event_publisher=kafka_bus,
    )


@router.get("/wallet/{user_id}", response_model=WalletResponse)
@router.get("/wallets/{user_id}", response_model=WalletResponse)
async def get_user_wallet(
    user_id: str,
    current_user: CurrentUser = Depends(get_current_user),
    service: PaymentApplicationService = Depends(get_payment_service),
) -> WalletResponse:
    """Get wallet balance and metadata for a user (auto-creates with 500,000 VND if new)."""
    if current_user.role != UserRole.ADMIN and user_id != current_user.uid:
        raise ForbiddenAccessException("You can only view your own wallet.")
    wallet = await service.get_wallet(user_id)
    return WalletResponse.model_validate(wallet)


@router.post("/wallet/topup", response_model=WalletResponse)
async def topup_wallet(
    payload: WalletTopupRequest,
    current_user: CurrentUser = Depends(get_current_user),
    service: PaymentApplicationService = Depends(get_payment_service),
) -> WalletResponse:
    """Deposit funds into a user's wallet (requires authentication and ownership or admin role)."""
    if current_user.role != UserRole.ADMIN and payload.user_id != current_user.uid:
        raise ForbiddenAccessException("You can only top up your own wallet.")
    wallet = await service.topup_wallet(payload)
    return WalletResponse.model_validate(wallet)


@router.post("/wallet/withdraw", response_model=WalletResponse)
async def withdraw_wallet(
    payload: WalletWithdrawRequest,
    current_user: CurrentUser = Depends(get_current_user),
    service: PaymentApplicationService = Depends(get_payment_service),
) -> WalletResponse:
    """Withdraw funds from a user's wallet (requires authentication and ownership or admin role)."""
    if current_user.role != UserRole.ADMIN and payload.user_id != current_user.uid:
        raise ForbiddenAccessException("You can only withdraw from your own wallet.")
    wallet = await service.withdraw_wallet(payload)
    return WalletResponse.model_validate(wallet)


@router.post("/process", response_model=PaymentTransactionResponse)
@router.post("/charge", response_model=PaymentTransactionResponse)
async def process_payment(
    payload: ProcessPaymentRequest,
    current_user: CurrentUser = Depends(get_current_user),
    service: PaymentApplicationService = Depends(get_payment_service),
) -> PaymentTransactionResponse:
    """Process a ride or food order payment using the selected strategy (cash, wallet, vnpay, momo)."""
    if not payload.user_id:
        payload.user_id = current_user.uid
    elif current_user.role != UserRole.ADMIN and payload.user_id != current_user.uid:
        raise ForbiddenAccessException("Cannot charge another user's wallet.")
    tx = await service.process_payment(payload)
    return PaymentTransactionResponse.model_validate(tx)


@router.post("/rollback", response_model=RollbackPaymentResponse)
@router.post("/refund-by-reference", response_model=RollbackPaymentResponse)
async def rollback_payment_by_reference(
    payload: RollbackPaymentRequest,
    current_user: CurrentUser = Depends(get_current_user),
    service: PaymentApplicationService = Depends(get_payment_service),
) -> RollbackPaymentResponse:
    """Idempotently rollback a settled payment by ride_id/order_id and refund the customer's wallet."""
    expected_uid = None if current_user.role == UserRole.ADMIN else current_user.uid
    result = await service.rollback_payment_by_reference(
        reference_id=payload.reference_id,
        reference_type=payload.reference_type,
        reason=payload.reason,
        expected_user_id=expected_uid,
    )
    return RollbackPaymentResponse.model_validate(result)


@router.post("/{tx_id}/refund", response_model=PaymentTransactionResponse)
async def refund_payment(
    tx_id: str,
    payload: RefundPaymentRequest = RefundPaymentRequest(),
    current_user: CurrentUser = Depends(RequireRole(UserRole.ADMIN, UserRole.CUSTOMER)),
    service: PaymentApplicationService = Depends(get_payment_service),
) -> PaymentTransactionResponse:
    """Refund a settled payment transaction back to the customer's wallet."""
    tx = await service.repository.get_by_id_or_raise(tx_id)
    if current_user.role != UserRole.ADMIN and tx.user_id != current_user.uid:
        raise ForbiddenAccessException("Cannot refund another user's transaction.")
    refunded = await service.refund_payment(tx_id, payload)
    return PaymentTransactionResponse.model_validate(refunded)


@router.get("/transactions/{user_id}", response_model=List[PaymentTransactionResponse])
async def list_user_transactions(
    user_id: str,
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=50, ge=1, le=200),
    current_user: CurrentUser = Depends(get_current_user),
    service: PaymentApplicationService = Depends(get_payment_service),
) -> List[PaymentTransactionResponse]:
    """List transaction history for a specific user."""
    if current_user.role != UserRole.ADMIN and user_id != current_user.uid:
        raise ForbiddenAccessException("You can only view your own transaction history.")
    txs = await service.list_user_transactions(user_id=user_id, skip=skip, limit=limit)
    return [PaymentTransactionResponse.model_validate(t) for t in txs]


@router.get("/{tx_id}/invoice")
async def get_transaction_invoice(
    tx_id: str,
    service: PaymentApplicationService = Depends(get_payment_service),
) -> Dict[str, Any]:
    """Generate and retrieve a structured electronic invoice with HTML receipt."""
    return await service.get_transaction_invoice(tx_id)


@router.post("/vnpay/create-url", response_model=CreateVnpayUrlResponse)
async def create_vnpay_checkout_url(
    payload: CreateVnpayUrlRequest,
    request: Request,
    current_user: CurrentUser = Depends(get_current_user),
    service: PaymentApplicationService = Depends(get_payment_service),
) -> CreateVnpayUrlResponse:
    """Create a pending transaction and signed VNPay Sandbox checkout URL (HMAC-SHA512)."""
    forwarded_ip = request.headers.get("x-forwarded-for") or request.headers.get("x-real-ip")
    client_ip = forwarded_ip or (request.client.host if request.client else "127.0.0.1")
    return await service.create_vnpay_payment_url(
        user_id=current_user.uid,
        payload=payload,
        client_ip=client_ip,
    )


@router.get("/vnpay-ipn")
async def vnpay_ipn_callback(
    request: Request,
    service: PaymentApplicationService = Depends(get_payment_service),
) -> Dict[str, str]:
    """Server-to-Server IPN callback invoked by VNPay Sandbox to confirm & settle transactions."""
    params = dict(request.query_params)
    res = await service.process_vnpay_callback(params)
    return {"RspCode": str(res["RspCode"]), "Message": str(res["Message"])}


@router.get("/vnpay-return")
async def vnpay_return_redirect(
    request: Request,
    service: PaymentApplicationService = Depends(get_payment_service),
) -> RedirectResponse:
    """Browser Return URL from VNPay Sandbox; ensures idempotent settlement and redirects back to SPA."""
    params = dict(request.query_params)
    res = await service.process_vnpay_callback(params)
    frontend_url = os.getenv("FRONTEND_URL", "https://rideeat.lephuu.id.vn").strip().rstrip("/")
    tx = res.get("tx")
    status_str = "success" if res.get("ok") else "failed"
    txn_ref = params.get("vnp_TxnRef", "")
    amount = int(round(tx.amount)) if tx is not None else int(int(params.get("vnp_Amount", "0") or 0) // 100)
    code = params.get("vnp_ResponseCode", res.get("RspCode", "99"))
    redirect_url = f"{frontend_url}/?vnpay_status={status_str}&txn_ref={txn_ref}&amount={amount}&code={code}"
    return RedirectResponse(url=redirect_url, status_code=302)
