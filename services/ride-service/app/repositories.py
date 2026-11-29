"""Ride Repository Implementation inheriting from Generic SqlAlchemyRepository."""

from typing import List, Optional
from sqlalchemy import select, update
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
        """List available rides currently in 'searching' state awaiting a driver."""
        stmt = select(Ride).where(Ride.status == RideStatus.SEARCHING.value)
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
        """Atomically assign driver and transition ride from 'searching' to 'accepted' in SQL."""
        if not driver_id or not driver_id.strip():
            raise BusinessRuleViolationException("Driver ID is required to accept a ride.")
        clean_driver_id = driver_id.strip()
        ride = await self.get_by_id_or_raise(ride_id)
        values: dict = {
            "status": RideStatus.ACCEPTED.value,
            "driver_id": clean_driver_id,
        }
        if driver_lat is not None and driver_lng is not None:
            values["current_lat"] = float(driver_lat)
            values["current_lng"] = float(driver_lng)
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
