"""Shared OOP Driver Auto-Dispatcher with Multi-Criteria Weighted Scoring & Redis Atomic Locks."""

import asyncio
import logging
from typing import Any, Dict, List, Optional, Sequence, Set, Tuple

from pydantic import BaseModel

from services.common.cache.redis_client import ICacheProvider
from services.common.http_client import InterServiceHttpClient

logger = logging.getLogger(__name__)


def normalize_exact_vehicle(vehicle_type: Optional[str]) -> str:
    """Normalize vehicle aliases (car4 -> car_4, bike -> motorbike) for strict capability matching."""
    vt = (vehicle_type or "motorbike").strip().lower()
    if vt in ("bike", "motorbike", "xe_may", "delivery"):
        return "motorbike"
    if vt in ("car4", "car_4", "car", "sedan"):
        return "car_4"
    if vt in ("car7", "car_7", "suv", "mpv"):
        return "car_7"
    if vt in ("luxury", "vip"):
        return "luxury"
    return vt


class DispatchSelection(BaseModel):
    """Result returned by DriverAutoDispatcher when an optimal driver is selected."""

    driver_id: str
    vehicle_type: str
    license_plate: Optional[str] = None
    distance_km: float
    eta_minutes: float
    rating: float
    active_load: int = 0
    recent_trips: int = 0
    score: float
    candidates_evaluated: int = 1
    driver_lat: Optional[float] = None
    driver_lng: Optional[float] = None
    reason: str


class DriverAutoDispatcher:
    """Selects the optimal available driver using multi-criteria scoring and distributed locking."""

    DEFAULT_RATING = 4.8
    WEIGHT_DISTANCE = 0.50
    WEIGHT_RATING = 0.25
    WEIGHT_IDLE = 0.15
    WEIGHT_FAIRNESS = 0.10

    def __init__(
        self,
        map_client: Optional[InterServiceHttpClient] = None,
        user_client: Optional[InterServiceHttpClient] = None,
        rating_client: Optional[InterServiceHttpClient] = None,
        cache_provider: Optional[ICacheProvider] = None,
    ) -> None:
        self._map_client = map_client
        self._user_client = user_client
        self._rating_client = rating_client
        self._cache = cache_provider

    @classmethod
    def compute_candidate_score(
        cls,
        distance_km: float,
        max_radius_km: float,
        avg_rating: float = DEFAULT_RATING,
        active_load: int = 0,
        recent_trips: int = 0,
    ) -> float:
        """Compute weighted score in [0, 1] balancing distance, rating, availability, and fairness."""
        radius = max(float(max_radius_km or 5.0), 0.5)
        dist_score = max(0.0, min(1.0, 1.0 - (max(0.0, float(distance_km)) / radius)))
        rating_score = max(0.0, min(1.0, float(avg_rating or cls.DEFAULT_RATING) / 5.0))
        idle_score = 1.0 if int(active_load) <= 0 else max(0.1, 0.4 / int(active_load))
        fairness_score = 1.0 / (1.0 + max(0, int(recent_trips)))

        total = (
            cls.WEIGHT_DISTANCE * dist_score
            + cls.WEIGHT_RATING * rating_score
            + cls.WEIGHT_IDLE * idle_score
            + cls.WEIGHT_FAIRNESS * fairness_score
        )
        return round(total, 4)

    async def release_driver_lock(self, driver_id: Optional[str]) -> None:
        """Clear any short-lived dispatch lock for a driver after cancellation or completion."""
        clean_id = (driver_id or "").strip()
        if clean_id and self._cache is not None and hasattr(self._cache, "delete"):
            await self._cache.delete(f"rideeat:dispatch:lock:{clean_id}")

    async def record_rejection(
        self,
        entity_key: str,
        driver_id: str,
        ttl_seconds: int = 900,
    ) -> Set[str]:
        """Record a driver who rejected/released an assignment so consecutive re-dispatch skips them."""
        clean_id = (driver_id or "").strip()
        rejected: Set[str] = {clean_id} if clean_id else set()
        if self._cache is None or not entity_key:
            return rejected
        cache_key = f"rideeat:dispatch:rejected:{entity_key}"
        existing = await self._cache.get_json(cache_key)
        if isinstance(existing, list):
            rejected.update(str(item) for item in existing if item)
        await self._cache.set_json(cache_key, sorted(rejected), ttl_seconds=ttl_seconds)
        await self.release_driver_lock(clean_id)
        return rejected

    async def get_rejected_drivers(self, entity_key: str) -> Set[str]:
        """Return driver IDs that previously rejected this ride or food order."""
        if self._cache is None or not entity_key:
            return set()
        existing = await self._cache.get_json(f"rideeat:dispatch:rejected:{entity_key}")
        if isinstance(existing, list):
            return {str(item) for item in existing if item}
        return set()

    async def _fetch_driver_rating(self, driver_id: str) -> float:
        cache_key = f"rideeat:dispatch:rating:{driver_id}"
        if self._cache is not None:
            cached = await self._cache.get_json(cache_key)
            if isinstance(cached, dict) and "average_stars" in cached:
                return float(cached["average_stars"])

        if self._rating_client is None:
            return self.DEFAULT_RATING

        resp = await self._rating_client.request(
            "GET",
            f"/api/ratings/summary/driver/{driver_id}",
            raise_on_error=False,
        )
        rating = self.DEFAULT_RATING
        if isinstance(resp, dict) and resp.get("total_reviews", 0) > 0 and resp.get("average_stars"):
            rating = float(resp["average_stars"])

        if self._cache is not None:
            await self._cache.set_json(cache_key, {"average_stars": rating}, ttl_seconds=60)
        return rating

    async def _fetch_approved_online_drivers(self) -> Optional[Dict[str, Dict[str, Any]]]:
        if self._user_client is None:
            return None
        resp = await self._user_client.request(
            "GET",
            "/api/users/drivers",
            params={"status": "approved", "is_online": "true", "limit": 100},
            raise_on_error=False,
        )
        if not isinstance(resp, list):
            return None
        profiles: Dict[str, Dict[str, Any]] = {}
        for row in resp:
            if isinstance(row, dict) and row.get("user_id"):
                profiles[str(row["user_id"])] = row
        return profiles

    async def _fetch_nearby_map_drivers(
        self,
        lat: float,
        lng: float,
        radius_km: float,
    ) -> List[Dict[str, Any]]:
        if self._map_client is None:
            return []
        resp = await self._map_client.request(
            "GET",
            "/api/map/drivers/nearby",
            params={
                "lat": lat,
                "lng": lng,
                "radius_km": radius_km,
                "limit": 30,
            },
            raise_on_error=False,
        )
        if isinstance(resp, dict) and isinstance(resp.get("drivers"), list):
            return resp["drivers"]
        return []

    async def select_best_driver(
        self,
        origin_lat: float,
        origin_lng: float,
        required_vehicle_types: Sequence[str],
        busy_driver_ids: Optional[Set[str]] = None,
        excluded_driver_ids: Optional[Set[str]] = None,
        driver_trip_counts: Optional[Dict[str, int]] = None,
        radius_tiers_km: Tuple[float, ...] = (3.0, 5.0, 10.0, 25.0),
    ) -> Optional[DispatchSelection]:
        """Filter eligible drivers across expanding radii, score them, and lock the best winner."""
        target_vehicles = {normalize_exact_vehicle(v) for v in required_vehicle_types if v}
        busy = set(busy_driver_ids or set())
        excluded = set(excluded_driver_ids or set())
        trip_counts = dict(driver_trip_counts or {})

        profiles = await self._fetch_approved_online_drivers()

        matched_geo: List[Dict[str, Any]] = []
        used_radius = radius_tiers_km[-1]

        for tier_km in radius_tiers_km:
            nearby = await self._fetch_nearby_map_drivers(origin_lat, origin_lng, tier_km)
            tier_matches: List[Dict[str, Any]] = []
            for item in nearby:
                drv_id = str(item.get("driver_id") or "")
                if not drv_id or drv_id in busy or drv_id in excluded:
                    continue

                if profiles is not None:
                    prof = profiles.get(drv_id)
                    if not prof or prof.get("status") != "approved" or not prof.get("is_online"):
                        continue
                    v_norm = normalize_exact_vehicle(prof.get("vehicle_type"))
                    license_plate = prof.get("license_plate")
                else:
                    v_norm = normalize_exact_vehicle(item.get("vehicle_type"))
                    license_plate = None

                if target_vehicles and v_norm not in target_vehicles:
                    continue

                tier_matches.append(
                    {
                        "driver_id": drv_id,
                        "vehicle_type": v_norm,
                        "license_plate": license_plate,
                        "distance_km": float(item.get("distance_km") or 0.0),
                        "eta_minutes": float(item.get("eta_minutes") or 2.0),
                        "driver_lat": item.get("latitude"),
                        "driver_lng": item.get("longitude"),
                    }
                )

            if tier_matches:
                matched_geo = tier_matches
                used_radius = tier_km
                break

        # Graceful fallback if online approved matching drivers exist in user-service without recent Geo entry
        if not matched_geo and profiles:
            for drv_id, prof in profiles.items():
                if drv_id in busy or drv_id in excluded:
                    continue
                if prof.get("status") != "approved" or not prof.get("is_online"):
                    continue
                v_norm = normalize_exact_vehicle(prof.get("vehicle_type"))
                if target_vehicles and v_norm not in target_vehicles:
                    continue
                matched_geo.append(
                    {
                        "driver_id": drv_id,
                        "vehicle_type": v_norm,
                        "license_plate": prof.get("license_plate"),
                        "distance_km": 2.5,
                        "eta_minutes": 6.0,
                        "driver_lat": None,
                        "driver_lng": None,
                    }
                )
            used_radius = 10.0

        if not matched_geo:
            return None

        top_pool = matched_geo[:10]
        ratings = await asyncio.gather(*(self._fetch_driver_rating(c["driver_id"]) for c in top_pool))

        scored: List[Tuple[float, float, float, DispatchSelection]] = []
        pool_count = len(top_pool)
        for cand, avg_rating in zip(top_pool, ratings):
            drv_id = cand["driver_id"]
            recent_cnt = int(trip_counts.get(drv_id, 0))
            dist_km = round(cand["distance_km"], 2)
            score = self.compute_candidate_score(
                distance_km=dist_km,
                max_radius_km=used_radius,
                avg_rating=avg_rating,
                active_load=0,
                recent_trips=recent_cnt,
            )
            reason = (
                f"Tự động chọn tối ưu (Score {score:.2f} • Cách {dist_km:.1f} km • "
                f"{avg_rating:.1f}★ • {pool_count} ứng viên)"
            )
            selection = DispatchSelection(
                driver_id=drv_id,
                vehicle_type=cand["vehicle_type"],
                license_plate=cand["license_plate"],
                distance_km=dist_km,
                eta_minutes=round(cand["eta_minutes"], 1),
                rating=round(avg_rating, 2),
                active_load=0,
                recent_trips=recent_cnt,
                score=score,
                candidates_evaluated=pool_count,
                driver_lat=cand["driver_lat"],
                driver_lng=cand["driver_lng"],
                reason=reason,
            )
            scored.append((score, -dist_km, avg_rating, selection))

        scored.sort(key=lambda row: (row[0], row[1], row[2]), reverse=True)

        for _, _, _, winner in scored:
            if self._cache is not None and hasattr(self._cache, "acquire_lock"):
                lock_key = f"rideeat:dispatch:lock:{winner.driver_id}"
                acquired = await self._cache.acquire_lock(lock_key, value="assigned", ttl_seconds=5)
                if not acquired:
                    continue
            return winner

        return None
