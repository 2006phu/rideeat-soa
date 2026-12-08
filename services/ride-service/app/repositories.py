"""Ride Repository Implementation inheriting from Generic SqlAlchemyRepository."""

from typing import Dict, List, Optional, Set
from sqlalchemy import and_, func, or_, select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.models import Ride, RideMessage, RideStatus, VehiclePricingConfig
from services.common.domain.base_repository import SqlAlchemyRepository
from services.common.exceptions import BusinessRuleViolationException, InvalidStateTransitionException


class RideRepository(SqlAlchemyRepository[Ride]):
    """Concrete Repository encapsulating Ride persistence and specialized queries."""

    def __init__(self, session: AsyncSession) -> None:
        super().__init__(session=session, model_cls=Ride)

    async def list_by_customer(self, customer_id: str, skip: int = 0, limit: int = 50) -> List[Ride]:
        """List rides booked by a specific customer ordered by newest first."""
        stmt = (
            select(Ride)
            .where(Ride.customer_id == customer_id)
            .order_by(Ride.created_at.desc())
            .offset(skip)
            .limit(limit)
        )
        result = await self._session.execute(stmt)
        return list(result.scalars().all())

    async def list_by_driver(self, driver_id: str, skip: int = 0, limit: int = 50) -> List[Ride]:
        """List rides assigned to a specific driver ordered by newest first."""
        stmt = (
            select(Ride)
            .where(Ride.driver_id == driver_id)
            .order_by(Ride.created_at.desc())
            .offset(skip)
            .limit(limit)
        )
        result = await self._session.execute(stmt)
        return list(result.scalars().all())

    async def list_searching_rides(
        self,
        vehicle_type: Optional[str] = None,
        vehicle_types: Optional[List[str]] = None,
        limit: int = 50,
    ) -> List[Ride]:
        """List available rides awaiting a driver (searching OR scheduled ride awaiting replacement driver)."""
        stmt = select(Ride).where(
            or_(
                Ride.status == RideStatus.SEARCHING.value,
                and_(
                    Ride.status == RideStatus.ACCEPTED.value,
                    Ride.scheduled_at.is_not(None),
                    Ride.handover_requested.is_(True),
                ),
            )
        )
        if vehicle_types:
            normalized = [vt.strip().lower() for vt in vehicle_types if vt and vt.strip()]
            if normalized:
                stmt = stmt.where(Ride.vehicle_type.in_(normalized))
        elif vehicle_type:
            stmt = stmt.where(Ride.vehicle_type == vehicle_type.strip().lower())
        stmt = stmt.order_by(Ride.created_at.desc()).limit(limit)
        result = await self._session.execute(stmt)
        return list(result.scalars().all())

    async def get_by_share_token(self, share_token: str) -> Optional[Ride]:
        """Retrieve a ride by its public safety share token."""
        stmt = select(Ride).where(Ride.share_token == share_token)
        result = await self._session.execute(stmt)
        return result.scalar_one_or_none()

    async def atomic_accept(
        self,
        ride_id: str,
        driver_id: str,
        driver_lat: Optional[float] = None,
        driver_lng: Optional[float] = None,
    ) -> Ride:
        """Atomically assign driver ('searching' -> 'accepted') or take over a handover-requested scheduled ride."""
        if not driver_id or not driver_id.strip():
            raise BusinessRuleViolationException("Driver ID is required to accept a ride.")
        clean_driver_id = driver_id.strip()
        ride = await self.get_by_id_or_raise(ride_id)
        is_handover_takeover = (
            ride.status == RideStatus.ACCEPTED.value
            and ride.scheduled_at is not None
            and bool(ride.handover_requested)
        )
        if is_handover_takeover and ride.driver_id == clean_driver_id:
            raise BusinessRuleViolationException(
                "Bạn đã xin nhượng chuyến đặt lịch này và đang chờ tài xế khác nhận thay."
            )

        values: dict = {
            "status": RideStatus.ACCEPTED.value,
            "driver_id": clean_driver_id,
            "handover_requested": False,
            "handover_reason": None,
        }
        if driver_lat is not None and driver_lng is not None:
            values["current_lat"] = float(driver_lat)
            values["current_lng"] = float(driver_lng)

        if is_handover_takeover:
            stmt = (
                update(Ride)
                .where(
                    Ride.id == ride_id,
                    Ride.status == RideStatus.ACCEPTED.value,
                    Ride.scheduled_at.is_not(None),
                    Ride.handover_requested.is_(True),
                    Ride.driver_id != clean_driver_id,
                )
                .values(**values)
            )
        else:
            stmt = (
                update(Ride)
                .where(Ride.id == ride_id, Ride.status == RideStatus.SEARCHING.value)
                .values(**values)
            )
        result = await self._session.execute(stmt)
        if (result.rowcount or 0) == 0:
            await self._session.refresh(ride)
            raise InvalidStateTransitionException("Ride", ride.status, RideStatus.ACCEPTED.value)
        await self._session.commit()
        await self._session.refresh(ride)
        return ride

    async def list_busy_driver_ids(self) -> Set[str]:
        """Return driver IDs currently executing an active ('accepted' or 'in_progress') ride."""
        stmt = select(Ride.driver_id).where(
            Ride.driver_id.is_not(None),
            Ride.status.in_([RideStatus.ACCEPTED.value, RideStatus.IN_PROGRESS.value]),
        )
        result = await self._session.execute(stmt)
        return {str(d) for d in result.scalars().all() if d}

    async def count_recent_trips_by_driver(self) -> Dict[str, int]:
        """Count non-cancelled rides per driver to support fairness dispatch scoring."""
        stmt = (
            select(Ride.driver_id, func.count(Ride.id))
            .where(
                Ride.driver_id.is_not(None),
                Ride.status != RideStatus.CANCELLED.value,
            )
            .group_by(Ride.driver_id)
        )
        result = await self._session.execute(stmt)
        return {str(drv): int(cnt) for drv, cnt in result.all() if drv}

    async def list_all_by_driver(self, driver_id: str, limit: int = 2000) -> List[Ride]:
        """List all rides assigned to a driver for accurate today & all-time earnings stats."""
        stmt = (
            select(Ride)
            .where(Ride.driver_id == driver_id)
            .order_by(Ride.created_at.desc())
            .limit(limit)
        )
        result = await self._session.execute(stmt)
        return list(result.scalars().all())

    async def list_messages(self, ride_id: str, limit: int = 100) -> List[RideMessage]:
        """List chat messages for a ride in chronological order."""
        stmt = (
            select(RideMessage)
            .where(RideMessage.ride_id == ride_id)
            .order_by(RideMessage.created_at.asc())
            .limit(limit)
        )
        result = await self._session.execute(stmt)
        return list(result.scalars().all())

    async def add_message(self, message: RideMessage) -> RideMessage:
        """Persist a new ride chat message."""
        self._session.add(message)
        await self._session.commit()
        await self._session.refresh(message)
        return message


class VehiclePricingRepository(SqlAlchemyRepository[VehiclePricingConfig]):
    """Repository persisting dynamic vehicle base pricing configurations in PostgreSQL."""

    DEFAULT_CONFIGS = [
        ("motorbike", "Xe máy (Bike)", 12000.0, 4500.0, 300.0, 12000.0, 2.5),
        ("car_4", "Ô tô 4 chỗ", 25000.0, 11000.0, 500.0, 25000.0, 2.5),
        ("car_7", "Ô tô 7 chỗ", 30000.0, 14000.0, 600.0, 30000.0, 2.5),
        ("luxury", "Luxury VIP", 65000.0, 21000.0, 1800.0, 65000.0, 2.5),
    ]
    _ORDER_INDEX = {"motorbike": 0, "car_4": 1, "car_7": 2, "luxury": 3}

    def __init__(self, session: AsyncSession) -> None:
        super().__init__(session=session, model_cls=VehiclePricingConfig)

    async def get_by_vehicle_type(self, vehicle_type: str) -> Optional[VehiclePricingConfig]:
        canonical = (vehicle_type or "").strip().lower()
        stmt = select(VehiclePricingConfig).where(VehiclePricingConfig.vehicle_type == canonical)
        result = await self._session.execute(stmt)
        return result.scalar_one_or_none()

    async def list_all_ordered(self) -> List[VehiclePricingConfig]:
        stmt = select(VehiclePricingConfig)
        result = await self._session.execute(stmt)
        rows = list(result.scalars().all())
        rows.sort(key=lambda r: self._ORDER_INDEX.get(r.vehicle_type, 99))
        return rows

    async def seed_defaults(self) -> List[VehiclePricingConfig]:
        """Idempotently seed default pricing rows if absent."""
        existing = await self.list_all_ordered()
        existing_types = {r.vehicle_type for r in existing}
        created_any = False
        for v_type, display_name, base_fare, per_km, per_min, min_fare, max_surge in self.DEFAULT_CONFIGS:
            if v_type not in existing_types:
                self._session.add(
                    VehiclePricingConfig(
                        id=f"pricing-{v_type}",
                        vehicle_type=v_type,
                        display_name=display_name,
                        base_fare=base_fare,
                        per_km_rate=per_km,
                        per_minute_rate=per_min,
                        min_fare=min_fare,
                        max_surge_multiplier=max_surge,
                    )
                )
                created_any = True
        if created_any:
            try:
                await self._session.commit()
            except IntegrityError:
                if hasattr(self._session, "rollback"):
                    await self._session.rollback()
        return await self.list_all_ordered()

    async def upsert_pricing(
        self,
        vehicle_type: str,
        base_fare: float,
        per_km_rate: float,
        per_minute_rate: float,
        min_fare: Optional[float] = None,
        max_surge_multiplier: Optional[float] = None,
        display_name: Optional[str] = None,
        updated_by: Optional[str] = None,
    ) -> VehiclePricingConfig:
        """Create or update a vehicle pricing configuration in PostgreSQL."""
        canonical = (vehicle_type or "").strip().lower()
        defaults_map = {c[0]: c for c in self.DEFAULT_CONFIGS}
        default_tuple = defaults_map.get(canonical)
        default_name = default_tuple[1] if default_tuple else canonical
        default_min_fare = max(default_tuple[5] if default_tuple else round(float(base_fare), 0), round(float(base_fare), 0))
        default_max_surge = default_tuple[6] if default_tuple else 2.5

        row = await self.get_by_vehicle_type(canonical)
        if row is None:
            row = VehiclePricingConfig(
                id=f"pricing-{canonical}",
                vehicle_type=canonical,
                display_name=display_name or default_name,
                base_fare=round(float(base_fare), 0),
                per_km_rate=round(float(per_km_rate), 0),
                per_minute_rate=round(float(per_minute_rate), 0),
                min_fare=round(float(min_fare), 0) if min_fare is not None else default_min_fare,
                max_surge_multiplier=round(float(max_surge_multiplier), 2)
                if max_surge_multiplier is not None
                else default_max_surge,
                updated_by=updated_by,
            )
            return await self.save(row)

        if display_name:
            row.display_name = display_name
        row.base_fare = round(float(base_fare), 0)
        row.per_km_rate = round(float(per_km_rate), 0)
        row.per_minute_rate = round(float(per_minute_rate), 0)
        if min_fare is not None:
            row.min_fare = round(float(min_fare), 0)
        elif (row.min_fare or 0.0) < row.base_fare:
            row.min_fare = row.base_fare
        if max_surge_multiplier is not None:
            row.max_surge_multiplier = round(float(max_surge_multiplier), 2)
        if updated_by:
            row.updated_by = updated_by
        return await self.save(row)

    async def reset_defaults(self, updated_by: Optional[str] = None) -> List[VehiclePricingConfig]:
        """Restore all 4 canonical vehicle pricing rows to Vietnam market defaults."""
        for v_type, display_name, base_fare, per_km, per_min, min_fare, max_surge in self.DEFAULT_CONFIGS:
            await self.upsert_pricing(
                vehicle_type=v_type,
                display_name=display_name,
                base_fare=base_fare,
                per_km_rate=per_km,
                per_minute_rate=per_min,
                min_fare=min_fare,
                max_surge_multiplier=max_surge,
                updated_by=updated_by,
            )
        return await self.list_all_ordered()
