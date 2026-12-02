"""Ride Repository Implementation inheriting from Generic SqlAlchemyRepository."""

from typing import Dict, List, Optional, Set
from sqlalchemy import and_, func, or_, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.models import Ride, RideMessage, RideStatus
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
