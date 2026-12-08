"""FastAPI REST Routes for Promo, Voucher & Loyalty Service."""

from typing import Any, Dict, List
from fastapi import APIRouter, Depends, Request, status
from sqlalchemy.ext.asyncio import AsyncSession

from services.common.exceptions import ForbiddenAccessException
from services.common.security.firebase_auth import CurrentUser, RequireRole, UserRole, get_current_user
from app.repositories import FlashSaleConfigRepository, LoyaltyAccountRepository, VoucherRepository
from app.schemas import (
    ApplyVoucherRequest,
    ApplyVoucherResponse,
    CreateVoucherRequest,
    FlashSaleConfigRequest,
    LoyaltyAccountResponse,
    LoyaltyEarnRequest,
    LoyaltyRedeemRequest,
    UpdateVoucherRequest,
    VoucherResponse,
)
from app.service import PromoApplicationService

router = APIRouter(prefix="/api/promos", tags=["Promotions, Vouchers & Loyalty"])


async def get_db_session(request: Request):
    db_manager = request.app.state.db_manager
    async for session in db_manager.get_session():
        yield session


def get_promo_service(
    request: Request,
    session: AsyncSession = Depends(get_db_session),
) -> PromoApplicationService:
    voucher_repo = VoucherRepository(session)
    loyalty_repo = LoyaltyAccountRepository(session)
    flash_sale_repo = FlashSaleConfigRepository(session)
    redis_manager = getattr(request.app.state, "redis_manager", None)
    kafka_bus = getattr(request.app.state, "kafka_bus", None)
    return PromoApplicationService(
        voucher_repository=voucher_repo,
        loyalty_repository=loyalty_repo,
        cache_provider=redis_manager,
        event_publisher=kafka_bus,
        flash_sale_repository=flash_sale_repo,
    )


@router.get("/vouchers", response_model=List[VoucherResponse])
async def list_vouchers(
    service: PromoApplicationService = Depends(get_promo_service),
) -> List[VoucherResponse]:
    """List all active promotional vouchers."""
    vouchers = await service.list_vouchers()
    return [VoucherResponse.model_validate(v) for v in vouchers]


@router.get("/admin/vouchers", response_model=List[VoucherResponse])
async def list_all_vouchers_admin(
    _admin: CurrentUser = Depends(RequireRole(UserRole.ADMIN)),
    service: PromoApplicationService = Depends(get_promo_service),
) -> List[VoucherResponse]:
    """List all promotional vouchers including inactive/expired ones (Admin RBAC)."""
    vouchers = await service.list_all_vouchers()
    return [VoucherResponse.model_validate(v) for v in vouchers]


@router.post("/vouchers", response_model=VoucherResponse, status_code=status.HTTP_201_CREATED)
async def create_voucher(
    payload: CreateVoucherRequest,
    _admin: CurrentUser = Depends(RequireRole(UserRole.ADMIN)),
    service: PromoApplicationService = Depends(get_promo_service),
) -> VoucherResponse:
    """Create a new promotional voucher (Admin RBAC)."""
    voucher = await service.create_voucher(payload)
    return VoucherResponse.model_validate(voucher)


@router.patch("/vouchers/{code}", response_model=VoucherResponse)
async def update_voucher(
    code: str,
    payload: UpdateVoucherRequest,
    _admin: CurrentUser = Depends(RequireRole(UserRole.ADMIN)),
    service: PromoApplicationService = Depends(get_promo_service),
) -> VoucherResponse:
    """Enable/disable or update an existing promotional voucher (Admin RBAC)."""
    voucher = await service.update_voucher(code, payload)
    return VoucherResponse.model_validate(voucher)


@router.post("/apply", response_model=ApplyVoucherResponse)
async def apply_voucher(
    payload: ApplyVoucherRequest,
    service: PromoApplicationService = Depends(get_promo_service),
) -> ApplyVoucherResponse:
    """Validate and apply a voucher code to an order/ride amount using polymorphic discount strategies."""
    return await service.apply_voucher(payload)


@router.post("/validate", response_model=ApplyVoucherResponse)
async def validate_voucher(
    payload: ApplyVoucherRequest,
    service: PromoApplicationService = Depends(get_promo_service),
) -> ApplyVoucherResponse:
    """Inter-service & client endpoint to validate a voucher code and return discount breakdown."""
    return await service.apply_voucher(payload)


@router.get("/flash-sale")
async def get_flash_sale(
    service: PromoApplicationService = Depends(get_promo_service),
) -> Dict[str, Any]:
    """Retrieve active Redis-cached Flash Sale campaign."""
    return await service.get_active_flash_sale()


@router.post("/flash-sale")
async def configure_flash_sale(
    payload: FlashSaleConfigRequest = FlashSaleConfigRequest(),
    _admin: CurrentUser = Depends(RequireRole(UserRole.ADMIN)),
    service: PromoApplicationService = Depends(get_promo_service),
) -> Dict[str, Any]:
    """Start or update a Redis TTL-backed Flash Sale campaign (Admin RBAC)."""
    return await service.activate_flash_sale(payload)


@router.get("/loyalty/{user_id}", response_model=LoyaltyAccountResponse)
async def get_loyalty_account(
    user_id: str,
    service: PromoApplicationService = Depends(get_promo_service),
) -> LoyaltyAccountResponse:
    """Get loyalty points and membership tier (bronze, silver, gold, platinum) for a user."""
    account = await service.get_loyalty_account(user_id)
    return LoyaltyAccountResponse.model_validate(account)


@router.post("/loyalty/earn")
async def earn_loyalty_points(
    payload: LoyaltyEarnRequest,
    current_user: CurrentUser = Depends(get_current_user),
    service: PromoApplicationService = Depends(get_promo_service),
) -> Dict[str, Any]:
    """Award loyalty points (+1 point per 10,000 VND spent) and upgrade tier automatically."""
    if current_user.role != UserRole.ADMIN and payload.user_id != current_user.uid:
        raise ForbiddenAccessException("Cannot award loyalty points to another user account.")
    return await service.earn_loyalty_points(payload)


@router.post("/loyalty/redeem", response_model=LoyaltyAccountResponse)
async def redeem_loyalty_points(
    payload: LoyaltyRedeemRequest,
    current_user: CurrentUser = Depends(get_current_user),
    service: PromoApplicationService = Depends(get_promo_service),
) -> LoyaltyAccountResponse:
    """Redeem loyalty points from a customer's loyalty balance."""
    if current_user.role != UserRole.ADMIN and payload.user_id != current_user.uid:
        raise ForbiddenAccessException("Cannot redeem loyalty points from another user account.")
    account = await service.redeem_loyalty_points(payload)
    return LoyaltyAccountResponse.model_validate(account)
