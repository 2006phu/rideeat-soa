"""Pydantic Request & Response Schemas for Payment & Wallet Service."""

from datetime import datetime
from typing import Optional
from pydantic import BaseModel, Field


class WalletTopupRequest(BaseModel):
    user_id: str = Field(..., description="Target user ID")
    amount: float = Field(..., gt=0, description="Amount in VND to deposit")
    description: Optional[str] = Field(default="Wallet top-up")


class WalletWithdrawRequest(BaseModel):
    user_id: str = Field(..., description="Target user ID")
    amount: float = Field(..., gt=0, description="Amount in VND to withdraw")
    description: Optional[str] = Field(default="Wallet withdrawal")


class ProcessPaymentRequest(BaseModel):
    user_id: Optional[str] = Field(default=None, description="Payer user ID")
    reference_id: str = Field(..., description="Ride ID or Food Order ID")
    reference_type: str = Field(default="ride", description="ride | food_order | wallet")
    payment_method: str = Field(default="wallet", description="cash | wallet | mock_gateway | vnpay | momo | credit_card")
    method: Optional[str] = Field(default=None, description="Optional alias for payment_method from frontend")
    amount: float = Field(..., gt=0, description="Payment amount in VND")
    description: Optional[str] = Field(default=None)

    @property
    def resolved_payment_method(self) -> str:
        return (self.method or self.payment_method or "wallet").lower().strip()


class RefundPaymentRequest(BaseModel):
    reason: Optional[str] = Field(default="Customer requested refund")


class RollbackPaymentRequest(BaseModel):
    reference_id: str = Field(..., min_length=1, description="Ride ID or Food Order ID")
    reference_type: str = Field(default="ride", description="ride | food_order")
    user_id: Optional[str] = Field(default=None, description="Optional customer user ID")
    reason: Optional[str] = Field(default="Automatic rollback refund on cancellation")


class RollbackPaymentResponse(BaseModel):
    refunded: bool
    already_refunded: bool = False
    status: str
    reference_id: str
    reference_type: str
    original_transaction_id: Optional[str] = None
    refund_transaction_id: Optional[str] = None
    payment_method: Optional[str] = None
    refunded_amount: float = 0.0
    wallet_balance: Optional[float] = None
    message: str


class CreateVnpayUrlRequest(BaseModel):
    amount: float = Field(..., ge=10000, description="Amount in VND (>= 10,000 VND)")
    purpose: str = Field(default="wallet_topup", description="wallet_topup | ride | food_order")
    reference_id: Optional[str] = Field(default=None)
    description: Optional[str] = Field(default=None)


class CreateVnpayUrlResponse(BaseModel):
    payment_url: str
    txn_ref: str
    amount: float
    status: str = "pending"


class WalletResponse(BaseModel):
    id: str
    user_id: str
    balance: float
    currency: str
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class PaymentTransactionResponse(BaseModel):
    id: str
    user_id: str
    reference_id: str
    reference_type: str
    transaction_type: str
    payment_method: str
    amount: float
    status: str
    description: Optional[str] = None
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}
