"""WeatherAPI.com Integration with Wide-Area Grid Caching (30-minute TTL) for Dynamic Ride Pricing."""

import logging
from datetime import datetime, timezone
from typing import Any, Dict, Optional

import httpx

from services.common.cache.redis_client import ICacheProvider

logger = logging.getLogger(__name__)

# WeatherAPI.com condition codes indicating rain, drizzle, showers, or thunderstorms
RAIN_CONDITION_CODES = {
    1063, 1072, 1087, 1150, 1153, 1168, 1171,
    1180, 1183, 1186, 1189, 1192, 1195, 1198,
    1201, 1240, 1243, 1246, 1273, 1276,
}


class WeatherAdvisoryService:
    """Queries WeatherAPI current weather with wide (~11 km) spatial cell caching for 30 minutes."""

    RAIN_SURGE_MULTIPLIER = 1.25

    def __init__(
        self,
        api_key: Optional[str] = None,
        cache_provider: Optional[ICacheProvider] = None,
        cache_ttl_seconds: int = 1800,
        grid_precision: int = 1,
    ) -> None:
        self._api_key = (api_key or "").strip() or None
        self._cache = cache_provider
        self._ttl_seconds = max(60, int(cache_ttl_seconds or 1800))
        self._grid_precision = max(0, int(grid_precision))

    @staticmethod
    def _is_rain_condition(precip_mm: float, code: Optional[int], condition_text: str) -> bool:
        if precip_mm >= 0.2:
            return True
        if code in RAIN_CONDITION_CODES:
            return True
        lowered = (condition_text or "").lower()
        return any(kw in lowered for kw in ("mưa", "giông", "rain", "drizzle", "shower", "storm"))

    def _cell_coords(self, lat: float, lng: float) -> tuple[float, float]:
        # Rounding to 1 decimal place maps coordinates onto an ~11 km wide urban sector
        return (round(float(lat), self._grid_precision), round(float(lng), self._grid_precision))

    def _cache_key(self, cell_lat: float, cell_lng: float) -> str:
        return f"rideeat:weather:wide:{cell_lat:.{self._grid_precision}f}:{cell_lng:.{self._grid_precision}f}"

    def _fallback_snapshot(self, cell_lat: float, cell_lng: float, reason: str = "fallback") -> Dict[str, Any]:
        return {
            "is_raining": False,
            "weather_label": "CLEAR",
            "weather_multiplier": 1.0,
            "temp_c": None,
            "precip_mm": 0.0,
            "humidity": None,
            "condition_text": "Trời quang / mặc định",
            "condition_code": None,
            "location_name": "TP. Hồ Chí Minh",
            "zone_cell": f"{cell_lat:.{self._grid_precision}f},{cell_lng:.{self._grid_precision}f} (~11 km)",
            "cache_ttl_seconds": self._ttl_seconds,
            "cached": False,
            "fetched_at": datetime.now(timezone.utc).isoformat(),
            "source": reason,
        }

    async def get_area_weather(
        self,
        lat: float = 10.7726,
        lng: float = 106.6980,
        force_refresh: bool = False,
    ) -> Dict[str, Any]:
        """Return current weather for the wide sector (~11 km) around (lat, lng), cached 30 min."""
        cell_lat, cell_lng = self._cell_coords(lat, lng)
        cache_key = self._cache_key(cell_lat, cell_lng)

        if not force_refresh and self._cache is not None:
            cached = await self._cache.get_json(cache_key)
            if isinstance(cached, dict) and "is_raining" in cached:
                return {**cached, "cached": True, "source": "weatherapi-redis-cache"}

        if not self._api_key:
            return self._fallback_snapshot(cell_lat, cell_lng, reason="no-api-key")

        url = "https://api.weatherapi.com/v1/current.json"
        params = {"key": self._api_key, "q": f"{cell_lat},{cell_lng}", "lang": "vi"}

        try:
            async with httpx.AsyncClient(timeout=6.0) as client:
                resp = await client.get(url, params=params)
                resp.raise_for_status()
                payload = resp.json()

            current = payload.get("current") or {}
            location = payload.get("location") or {}
            cond = current.get("condition") or {}

            precip_mm = float(current.get("precip_mm") or 0.0)
            code = cond.get("code")
            cond_text = str(cond.get("text") or "Không rõ")
            is_raining = self._is_rain_condition(precip_mm, code, cond_text)

            snapshot: Dict[str, Any] = {
                "is_raining": is_raining,
                "weather_label": "RAIN" if is_raining else "CLEAR",
                "weather_multiplier": self.RAIN_SURGE_MULTIPLIER if is_raining else 1.0,
                "temp_c": current.get("temp_c"),
                "precip_mm": precip_mm,
                "humidity": current.get("humidity"),
                "condition_text": cond_text,
                "condition_code": code,
                "location_name": location.get("name") or f"{cell_lat},{cell_lng}",
                "zone_cell": f"{cell_lat:.{self._grid_precision}f},{cell_lng:.{self._grid_precision}f} (~11 km)",
                "cache_ttl_seconds": self._ttl_seconds,
                "cached": False,
                "fetched_at": datetime.now(timezone.utc).isoformat(),
                "source": "weatherapi-live",
            }
            if self._cache is not None:
                await self._cache.set_json(cache_key, snapshot, ttl_seconds=self._ttl_seconds)
            return snapshot
        except Exception as exc:
            logger.warning(f"WeatherAPI lookup failed for ({cell_lat}, {cell_lng}): {exc}")
            return self._fallback_snapshot(cell_lat, cell_lng, reason="weatherapi-error-fallback")
