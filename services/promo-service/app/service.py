"""Application Service for Promotions, Vouchers, Flash Sales & Loyalty Points."""

from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List, Optional

from services.common.cache.redis_client import ICacheProvider
from services.common.domain.base_service import BaseApplicationService
from services.common.exceptions import BusinessRuleViolationException, EntityNotFoundException
from services.common.messaging.interfaces import IEventPublisher
from app.discount_strategy import DiscountStrategyFactory
from app.models import LoyaltyAccount, Voucher
from app.repositories import LoyaltyAccountRepository, VoucherRepository
from app.schemas import (
    ApplyVoucherRequest,
    ApplyVoucherResponse,
    CreateVoucherRequest,
    FlashSaleConfigRequest,
    LoyaltyEarnRequest,
    LoyaltyRedeemRequest,
    UpdateVoucherRequest,
)


class PromoApplicationService(BaseApplicationService[VoucherRepository]):
    """Encapsulates voucher validation, polymorphic discount computation, flash-sale cache, and loyalty tiers."""

    FLASH_SALE_CACHE_KEY = "promo:flash_sale:active"

    def __init__(
        self,
        voucher_repository: VoucherRepository,
        loyalty_repository: LoyaltyAccountRepository,
        cache_provider: Optional[ICacheProvider] = None,
        event_publisher: Optional[IEventPublisher] = None,
        flash_sale_repository: Optional[Any] = None,
    ) -> None:
        super().__init__(repository=voucher_repository, event_publisher=event_publisher)
        self._loyalty_repo = loyalty_repository
        self._cache = cache_provider
        self._flash_sale_repo = flash_sale_repository

    async def list_vouchers(self) -> List[Voucher]:
        """Return all active promotional vouchers."""
        return await self.repository.list_active_vouchers()

    async def list_all_vouchers(self) -> List[Voucher]:
        """Return all vouchers including inactive/expired for Admin dashboard."""
        return await self.repository.list_all_vouchers()

    @staticmethod
    def _validate_discount_rule(discount_type: str, discount_value: float) -> str:
        normalized_type = discount_type.lower().strip()
        DiscountStrategyFactory.get_strategy(normalized_type)
        if normalized_type == "percentage" and discount_value > 100:
            raise BusinessRuleViolationException(
                "Phần trăm giảm giá phải nằm trong khoảng 1% - 100%.",
                details={"discount_value": discount_value},
            )
        return normalized_type

    async def create_voucher(self, payload: CreateVoucherRequest) -> Voucher:
        """Create a new promotional voucher."""
        code = payload.code.upper().strip().replace(" ", "")
        if not code:
            raise BusinessRuleViolationException("Mã giảm giá không hợp lệ.")
        existing = await self.repository.get_by_code(code)
        if existing is not None:
            raise BusinessRuleViolationException(
                f"Voucher code '{code}' already exists.",
                details={"code": code},
            )
        normalized_type = self._validate_discount_rule(payload.discount_type, payload.discount_value)

        voucher = Voucher(
            code=code,
            title=payload.title.strip(),
            discount_type=normalized_type,
            discount_value=payload.discount_value,
            min_order_value=payload.min_order_value,
            max_discount=payload.max_discount,
            usage_limit=payload.usage_limit,
            used_count=0,
            is_active=True,
            expires_at=payload.expires_at
            or (datetime.now(timezone.utc) + timedelta(days=30)),
        )
        return await self.repository.save(voucher)

    async def update_voucher(self, code: str, payload: UpdateVoucherRequest) -> Voucher:
        """Update voucher fields or toggle active status (Admin)."""
        normalized_code = code.upper().strip()
        voucher = await self.repository.get_by_code(normalized_code)
        if voucher is None:
            raise EntityNotFoundException("Voucher", normalized_code)

        next_type = payload.discount_type if payload.discount_type is not None else voucher.discount_type
        next_val = payload.discount_value if payload.discount_value is not None else voucher.discount_value
        voucher.discount_type = self._validate_discount_rule(next_type, next_val)
        voucher.discount_value = next_val

        if payload.title is not None:
            voucher.title = payload.title.strip()
        if payload.min_order_value is not None:
            voucher.min_order_value = payload.min_order_value
        if payload.max_discount is not None:
            voucher.max_discount = payload.max_discount
        if payload.usage_limit is not None:
            voucher.usage_limit = payload.usage_limit
        if payload.is_active is not None:
            voucher.is_active = bool(payload.is_active)
        if payload.expires_at is not None:
            voucher.expires_at = payload.expires_at

        return await self.repository.save(voucher)

    async def apply_voucher(self, payload: ApplyVoucherRequest) -> ApplyVoucherResponse:
        """Validate voucher eligibility, compute discount via Strategy Pattern, and optionally consume usage."""
        code = payload.code.upper().strip()
        voucher = await self.repository.get_by_code(code)
        if voucher is None:
            raise EntityNotFoundException("Voucher", code)

        voucher.validate_applicable(payload.order_amount)
        strategy = DiscountStrategyFactory.get_strategy(voucher.discount_type)
        discount_amount = strategy.compute_discount(
            order_amount=payload.order_amount,
            discount_value=voucher.discount_value,
            max_discount=voucher.max_discount,
        )
        final_amount = round(max(0.0, payload.order_amount - discount_amount), 2)

        if payload.consume_voucher:
            if hasattr(self.repository, "atomic_consume"):
                consumed = await self.repository.atomic_consume(voucher.id)
                if not consumed:
                    raise BusinessRuleViolationException(
                        f"Voucher '{voucher.code}' usage quota has been exhausted."
                    )
                voucher = await self.repository.get_by_code(code) or voucher
            else:
                voucher.consume(payload.order_amount)
                voucher = await self.repository.save(voucher)

        await self.publish_domain_event(
            topic="promo.voucher_applied",
            payload={
                "code": voucher.code,
                "user_id": payload.user_id,
                "order_amount": payload.order_amount,
                "discount_amount": discount_amount,
                "final_amount": final_amount,
            },
            source_service="promo-service",
        )

        return ApplyVoucherResponse(
            code=voucher.code,
            title=voucher.title,
            discount_type=voucher.discount_type,
            order_amount=payload.order_amount,
            discount_amount=discount_amount,
            final_amount=final_amount,
            remaining_uses=max(0, voucher.usage_limit - voucher.used_count),
        )

    async def get_active_flash_sale(self) -> Dict[str, Any]:
        """Get active flash-sale campaign from Redis cache or PostgreSQL persistence."""
        if self._cache is not None:
            cached = await self._cache.get_json(self.FLASH_SALE_CACHE_KEY)
            if cached is not None:
                return cached

        now = datetime.now(timezone.utc)
        if self._flash_sale_repo is not None and hasattr(self._flash_sale_repo, "get_active_config"):
            db_cfg = await self._flash_sale_repo.get_active_config()
            if db_cfg is not None:
                exp = (
                    db_cfg.ends_at
                    if db_cfg.ends_at.tzinfo is not None
                    else db_cfg.ends_at.replace(tzinfo=timezone.utc)
                )
                remaining_sec = int((exp - now).total_seconds())
                if db_cfg.active and remaining_sec > 0:
                    campaign_dict = db_cfg.to_campaign_dict()
                    if self._cache is not None:
                        await self._cache.set_json(
                            self.FLASH_SALE_CACHE_KEY,
                            campaign_dict,
                            ttl_seconds=max(1, remaining_sec),
                        )
                    return campaign_dict
                return db_cfg.to_campaign_dict(force_inactive=True)

        ends_at_dt = now + timedelta(minutes=30)
        default_campaign = {
            "active": True,
            "campaign_name": "Siêu Sale Giờ Vàng RideEat",
            "voucher_code": "GRAB50",
            "bonus_discount_percent": 50.0,
            "featured_vouchers": ["GIAM20", "FREESHIP15K", "GRAB50"],
            "ends_at": ends_at_dt.isoformat(),
        }
        if self._flash_sale_repo is not None and hasattr(self._flash_sale_repo, "upsert_config"):
            await self._flash_sale_repo.upsert_config(
                campaign_name=default_campaign["campaign_name"],
                voucher_code=default_campaign["voucher_code"],
                bonus_discount_percent=default_campaign["bonus_discount_percent"],
                featured_vouchers=default_campaign["featured_vouchers"],
                ends_at=ends_at_dt,
                active=True,
            )
        if self._cache is not None:
            await self._cache.set_json(
                self.FLASH_SALE_CACHE_KEY, default_campaign, ttl_seconds=1800
            )
        return default_campaign

    async def activate_flash_sale(self, payload: FlashSaleConfigRequest) -> Dict[str, Any]:
        """Persist flash-sale campaign in PostgreSQL and cache it in Redis with TTL."""
        code = payload.voucher_code.upper().strip()
        featured = ["GIAM20", "FREESHIP15K", code]
        ends_at_dt = datetime.now(timezone.utc) + timedelta(seconds=payload.ttl_seconds)
        campaign = {
            "active": True,
            "campaign_name": payload.campaign_name,
            "voucher_code": code,
            "bonus_discount_percent": payload.bonus_discount_percent,
            "featured_vouchers": featured,
            "ends_at": ends_at_dt.isoformat(),
        }
        if self._flash_sale_repo is not None and hasattr(self._flash_sale_repo, "upsert_config"):
            await self._flash_sale_repo.upsert_config(
                campaign_name=payload.campaign_name,
                voucher_code=code,
                bonus_discount_percent=payload.bonus_discount_percent,
                featured_vouchers=featured,
                ends_at=ends_at_dt,
                active=True,
            )
        if self._cache is not None:
            await self._cache.set_json(
                self.FLASH_SALE_CACHE_KEY, campaign, ttl_seconds=payload.ttl_seconds
            )
        return campaign

    async def get_loyalty_account(self, user_id: str) -> LoyaltyAccount:
        """Retrieve or initialize a user's loyalty account."""
        return await self._loyalty_repo.get_or_create(user_id)

    async def earn_loyalty_points(self, payload: LoyaltyEarnRequest) -> Dict[str, Any]:
        """Credit loyalty points (+1 pt per 10,000 VND) and recalculate tier."""
        account = await self._loyalty_repo.get_or_create(payload.user_id)
        earned = account.earn_points(payload.spend_amount)
        account = await self._loyalty_repo.save(account)

        await self.publish_domain_event(
            topic="promo.loyalty_earned",
            payload={
                "user_id": account.user_id,
                "points_earned": earned,
                "total_points": account.points,
                "tier": account.tier,
                "reference_id": payload.reference_id,
            },
            source_service="promo-service",
        )
        return {
            "user_id": account.user_id,
            "points_earned": earned,
            "total_points": account.points,
            "tier": account.tier,
        }

    async def redeem_loyalty_points(self, payload: LoyaltyRedeemRequest) -> LoyaltyAccount:
        """Redeem loyalty points from a customer's account."""
        account = await self._loyalty_repo.get_or_create(payload.user_id)
        account.redeem_points(payload.points)
        return await self._loyalty_repo.save(account)
