"""Food Service Repositories inheriting from Generic SqlAlchemyRepository."""

from datetime import datetime
from typing import Dict, List, Optional, Set
from sqlalchemy import exists, func, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.models import (
    FOOD_DELIVERY_DEFAULTS,
    FoodDeliveryPricingConfig,
    FoodOrder,
    MenuItem,
    Restaurant,
    validate_food_delivery_pricing,
)
from services.common.domain.base_repository import SqlAlchemyRepository


class RestaurantRepository(SqlAlchemyRepository[Restaurant]):
    """Concrete Repository encapsulating Restaurant persistence and filtering."""

    def __init__(self, session: AsyncSession) -> None:
        super().__init__(session=session, model_cls=Restaurant)

    async def list_restaurants(
        self,
        category: Optional[str] = None,
        only_open: bool = False,
        search: Optional[str] = None,
        skip: int = 0,
        limit: int = 50,
    ) -> List[Restaurant]:
        stmt = select(Restaurant)
        if category:
            stmt = stmt.where(Restaurant.category.ilike(f"%{category.strip()}%"))
        if only_open:
            stmt = stmt.where(Restaurant.is_open.is_(True))
        if search and search.strip():
            term = f"%{search.strip()}%"
            dish_match = exists(
                select(MenuItem.id).where(
                    MenuItem.restaurant_id == Restaurant.id,
                    or_(MenuItem.name.ilike(term), MenuItem.description.ilike(term)),
                )
            )
            stmt = stmt.where(
                or_(
                    Restaurant.name.ilike(term),
                    Restaurant.category.ilike(term),
                    Restaurant.address.ilike(term),
                    dish_match,
                )
            )
        stmt = stmt.order_by(Restaurant.rating.desc()).offset(skip).limit(limit)
        result = await self._session.execute(stmt)
        return list(result.scalars().all())

    async def list_ids_by_owner(self, owner_id: str) -> List[str]:
        stmt = select(Restaurant.id).where(Restaurant.owner_id == owner_id)
        result = await self._session.execute(stmt)
        return list(result.scalars().all())


class MenuItemRepository(SqlAlchemyRepository[MenuItem]):
    """Concrete Repository encapsulating MenuItem persistence and restaurant menu queries."""

    def __init__(self, session: AsyncSession) -> None:
        super().__init__(session=session, model_cls=MenuItem)

    async def list_by_restaurant(
        self,
        restaurant_id: str,
        only_available: bool = False,
    ) -> List[MenuItem]:
        stmt = select(MenuItem).where(MenuItem.restaurant_id == restaurant_id)
        if only_available:
            stmt = stmt.where(MenuItem.is_available.is_(True))
        stmt = stmt.order_by(MenuItem.category.asc(), MenuItem.price.asc())
        result = await self._session.execute(stmt)
        return list(result.scalars().all())


class FoodOrderRepository(SqlAlchemyRepository[FoodOrder]):
    """Concrete Repository encapsulating FoodOrder persistence and role-based queries."""

    def __init__(self, session: AsyncSession) -> None:
        super().__init__(session=session, model_cls=FoodOrder)

    async def list_by_customer(self, customer_id: str, skip: int = 0, limit: int = 50) -> List[FoodOrder]:
        stmt = (
            select(FoodOrder)
            .where(FoodOrder.customer_id == customer_id)
            .order_by(FoodOrder.created_at.desc())
            .offset(skip)
            .limit(limit)
        )
        result = await self._session.execute(stmt)
        return list(result.scalars().all())

    async def list_by_restaurant(self, restaurant_id: str, skip: int = 0, limit: int = 50) -> List[FoodOrder]:
        stmt = (
            select(FoodOrder)
            .where(FoodOrder.restaurant_id == restaurant_id)
            .order_by(FoodOrder.created_at.desc())
            .offset(skip)
            .limit(limit)
        )
        result = await self._session.execute(stmt)
        return list(result.scalars().all())

    async def list_by_restaurants(self, restaurant_ids: List[str], skip: int = 0, limit: int = 50) -> List[FoodOrder]:
        if not restaurant_ids:
            return []
        stmt = (
            select(FoodOrder)
            .where(FoodOrder.restaurant_id.in_(restaurant_ids))
            .order_by(FoodOrder.created_at.desc())
            .offset(skip)
            .limit(limit)
        )
        result = await self._session.execute(stmt)
        return list(result.scalars().all())

    async def list_by_driver(self, driver_id: str, skip: int = 0, limit: int = 50) -> List[FoodOrder]:
        stmt = (
            select(FoodOrder)
            .where(FoodOrder.driver_id == driver_id)
            .order_by(FoodOrder.created_at.desc())
            .offset(skip)
            .limit(limit)
        )
        result = await self._session.execute(stmt)
        return list(result.scalars().all())

    async def list_all_by_restaurants(self, restaurant_ids: List[str], limit: int = 2000) -> List[FoodOrder]:
        if not restaurant_ids:
            return []
        stmt = (
            select(FoodOrder)
            .where(FoodOrder.restaurant_id.in_(restaurant_ids))
            .order_by(FoodOrder.created_at.desc())
            .limit(limit)
        )
        result = await self._session.execute(stmt)
        return list(result.scalars().all())

    async def list_all_by_driver(self, driver_id: str, limit: int = 2000) -> List[FoodOrder]:
        stmt = (
            select(FoodOrder)
            .where(FoodOrder.driver_id == driver_id)
            .order_by(FoodOrder.created_at.desc())
            .limit(limit)
        )
        result = await self._session.execute(stmt)
        return list(result.scalars().all())

    async def list_available_for_driver(self, skip: int = 0, limit: int = 50) -> List[FoodOrder]:
        """List food orders available for driver acceptance (pending, confirmed, or preparing)."""
        stmt = (
            select(FoodOrder)
            .where(
                FoodOrder.driver_id.is_(None),
                FoodOrder.status.in_(["pending", "confirmed", "preparing"]),
            )
            .order_by(FoodOrder.created_at.desc())
            .offset(skip)
            .limit(limit)
        )
        result = await self._session.execute(stmt)
        return list(result.scalars().all())

    async def list_expired_active_orders(self, cutoff: datetime) -> List[FoodOrder]:
        """List uncompleted food orders (pending/confirmed/preparing) created before cutoff."""
        stmt = (
            select(FoodOrder)
            .where(
                FoodOrder.status.in_(["pending", "confirmed", "preparing"]),
                FoodOrder.created_at <= cutoff,
            )
            .order_by(FoodOrder.created_at.asc())
        )
        result = await self._session.execute(stmt)
        return list(result.scalars().all())

    async def list_busy_driver_ids(self) -> Set[str]:
        """Return driver IDs currently assigned to an active uncompleted food order."""
        stmt = select(FoodOrder.driver_id).where(
            FoodOrder.driver_id.is_not(None),
            FoodOrder.status.in_(["pending", "confirmed", "preparing", "delivering"]),
        )
        result = await self._session.execute(stmt)
        return {str(d) for d in result.scalars().all() if d}

    async def count_recent_deliveries_by_driver(self) -> Dict[str, int]:
        """Count non-cancelled food deliveries per driver for fairness scoring."""
        stmt = (
            select(FoodOrder.driver_id, func.count(FoodOrder.id))
            .where(
                FoodOrder.driver_id.is_not(None),
                FoodOrder.status != "cancelled",
            )
            .group_by(FoodOrder.driver_id)
        )
        result = await self._session.execute(stmt)
        return {str(drv): int(cnt) for drv, cnt in result.all() if drv}


class FoodDeliveryPricingRepository(SqlAlchemyRepository[FoodDeliveryPricingConfig]):
    """Repository persisting food delivery fee configuration in PostgreSQL."""

    def __init__(self, session: AsyncSession) -> None:
        super().__init__(session=session, model_cls=FoodDeliveryPricingConfig)

    async def get_default_config(self) -> Optional[FoodDeliveryPricingConfig]:
        stmt = select(FoodDeliveryPricingConfig).where(
            FoodDeliveryPricingConfig.config_key == "default"
        )
        result = await self._session.execute(stmt)
        return result.scalar_one_or_none()

    async def get_or_seed_default(self) -> FoodDeliveryPricingConfig:
        row = await self.get_default_config()
        if row is not None:
            return row
        row = FoodDeliveryPricingConfig(
            id="food-delivery-default",
            **FOOD_DELIVERY_DEFAULTS,
        )
        try:
            return await self.save(row)
        except IntegrityError:
            if hasattr(self._session, "rollback"):
                await self._session.rollback()
            existing = await self.get_default_config()
            if existing is not None:
                return existing
            raise

    async def update_config(
        self,
        updates: Dict[str, float],
        updated_by: Optional[str] = None,
    ) -> FoodDeliveryPricingConfig:
        row = await self.get_or_seed_default()
        merged = {
            "base_delivery_fee": float(updates.get("base_delivery_fee", row.base_delivery_fee) if updates.get("base_delivery_fee") is not None else row.base_delivery_fee),
            "base_distance_km": float(updates.get("base_distance_km", row.base_distance_km) if updates.get("base_distance_km") is not None else row.base_distance_km),
            "per_km_rate": float(updates.get("per_km_rate", row.per_km_rate) if updates.get("per_km_rate") is not None else row.per_km_rate),
            "min_delivery_fee": float(updates.get("min_delivery_fee", row.min_delivery_fee) if updates.get("min_delivery_fee") is not None else row.min_delivery_fee),
            "max_delivery_fee": float(updates.get("max_delivery_fee", row.max_delivery_fee) if updates.get("max_delivery_fee") is not None else row.max_delivery_fee),
            "small_order_threshold": float(updates.get("small_order_threshold", row.small_order_threshold) if updates.get("small_order_threshold") is not None else row.small_order_threshold),
            "small_order_fee": float(updates.get("small_order_fee", row.small_order_fee) if updates.get("small_order_fee") is not None else row.small_order_fee),
            "peak_weather_surcharge": float(updates.get("peak_weather_surcharge", row.peak_weather_surcharge) if updates.get("peak_weather_surcharge") is not None else row.peak_weather_surcharge),
        }
        validate_food_delivery_pricing(merged)
        row.base_delivery_fee = round(merged["base_delivery_fee"], 0)
        row.base_distance_km = round(merged["base_distance_km"], 1)
        row.per_km_rate = round(merged["per_km_rate"], 0)
        row.min_delivery_fee = round(merged["min_delivery_fee"], 0)
        row.max_delivery_fee = round(merged["max_delivery_fee"], 0)
        row.small_order_threshold = round(merged["small_order_threshold"], 0)
        row.small_order_fee = round(merged["small_order_fee"], 0)
        row.peak_weather_surcharge = round(merged["peak_weather_surcharge"], 0)
        if updated_by:
            row.updated_by = updated_by
        return await self.save(row)

    async def reset_default(self, updated_by: Optional[str] = None) -> FoodDeliveryPricingConfig:
        row = await self.get_or_seed_default()
        for k, v in FOOD_DELIVERY_DEFAULTS.items():
            setattr(row, k, v)
        if updated_by:
            row.updated_by = updated_by
        return await self.save(row)
