"""Repositories for Voucher and LoyaltyAccount Persistence (Repository Pattern)."""

import json
from datetime import datetime
from typing import List, Optional
from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import AsyncSession

from services.common.domain.base_repository import SqlAlchemyRepository
from app.models import FlashSaleConfig, LoyaltyAccount, LoyaltyTier, Voucher


class VoucherRepository(SqlAlchemyRepository[Voucher]):
    """Concrete repository managing Voucher entities."""

    def __init__(self, session: AsyncSession) -> None:
        super().__init__(session, Voucher)

    async def get_by_code(self, code: str) -> Optional[Voucher]:
        normalized = code.upper().strip()
        stmt = select(Voucher).where(Voucher.code == normalized)
        result = await self._session.execute(stmt)
        return result.scalar_one_or_none()

    async def list_active_vouchers(self) -> List[Voucher]:
        stmt = select(Voucher).where(Voucher.is_active.is_(True)).order_by(Voucher.created_at)
        result = await self._session.execute(stmt)
        return list(result.scalars().all())

    async def list_all_vouchers(self) -> List[Voucher]:
        """List every voucher (including inactive/expired) for Admin management."""
        stmt = select(Voucher).order_by(Voucher.created_at.desc())
        result = await self._session.execute(stmt)
        return list(result.scalars().all())

    async def atomic_consume(self, voucher_id: str) -> bool:
        """Atomically increment used_count only if voucher is active and under usage_limit."""
        stmt = (
            update(Voucher)
            .where(
                Voucher.id == voucher_id,
                Voucher.is_active.is_(True),
                Voucher.used_count < Voucher.usage_limit,
            )
            .values(used_count=Voucher.used_count + 1)
        )
        result = await self._session.execute(stmt)
        await self._session.commit()
        return (result.rowcount or 0) > 0


class LoyaltyAccountRepository(SqlAlchemyRepository[LoyaltyAccount]):
    """Concrete repository managing customer LoyaltyAccount entities."""

    def __init__(self, session: AsyncSession) -> None:
        super().__init__(session, LoyaltyAccount)

    async def get_by_user_id(self, user_id: str) -> Optional[LoyaltyAccount]:
        stmt = select(LoyaltyAccount).where(LoyaltyAccount.user_id == user_id)
        result = await self._session.execute(stmt)
        return result.scalar_one_or_none()

    async def get_or_create(self, user_id: str, initial_points: int = 25) -> LoyaltyAccount:
        account = await self.get_by_user_id(user_id)
        if account is None:
            account = LoyaltyAccount(
                user_id=user_id,
                points=initial_points,
                tier=LoyaltyTier.BRONZE.value,
            )
            account = await self.save(account)
        return account


class FlashSaleConfigRepository(SqlAlchemyRepository[FlashSaleConfig]):
    """Repository persisting active Flash Sale campaign config in PostgreSQL."""

    def __init__(self, session: AsyncSession) -> None:
        super().__init__(session, FlashSaleConfig)

    async def get_active_config(self) -> Optional[FlashSaleConfig]:
        stmt = select(FlashSaleConfig).where(FlashSaleConfig.config_key == "default")
        result = await self._session.execute(stmt)
        return result.scalar_one_or_none()

    async def upsert_config(
        self,
        campaign_name: str,
        voucher_code: str,
        bonus_discount_percent: float,
        featured_vouchers: List[str],
        ends_at: datetime,
        active: bool = True,
    ) -> FlashSaleConfig:
        row = await self.get_active_config()
        featured_str = json.dumps(featured_vouchers, ensure_ascii=False)
        if row is None:
            row = FlashSaleConfig(
                id="flash-sale-default",
                config_key="default",
                active=active,
                campaign_name=campaign_name,
                voucher_code=voucher_code,
                bonus_discount_percent=bonus_discount_percent,
                featured_vouchers_json=featured_str,
                ends_at=ends_at,
            )
            return await self.save(row)

        row.active = active
        row.campaign_name = campaign_name
        row.voucher_code = voucher_code
        row.bonus_discount_percent = bonus_discount_percent
        row.featured_vouchers_json = featured_str
        row.ends_at = ends_at
        return await self.save(row)
