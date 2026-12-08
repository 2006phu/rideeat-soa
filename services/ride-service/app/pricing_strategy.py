"""Polymorphic Ride Pricing Strategies, Surge Decorator, and Strategy Factory."""

from abc import ABC, abstractmethod
from typing import Any, Dict, List, Optional, Type

from services.common.exceptions import BusinessRuleViolationException


class IRidePricingStrategy(ABC):
    """Abstract Strategy interface for calculating ride fares (Abstraction & Polymorphism)."""

    @property
    @abstractmethod
    def vehicle_type(self) -> str:
        """Return canonical vehicle type identifier."""
        raise NotImplementedError

    @property
    @abstractmethod
    def base_fare(self) -> float:
        """Return base flag-fall fare in VND."""
        raise NotImplementedError

    @property
    @abstractmethod
    def per_km_rate(self) -> float:
        """Return rate per kilometer in VND."""
        raise NotImplementedError

    @property
    @abstractmethod
    def per_minute_rate(self) -> float:
        """Return rate per minute in VND."""
        raise NotImplementedError

    @abstractmethod
    def calculate_fare(self, distance_km: float, duration_minutes: float) -> float:
        """Calculate total fare in VND given distance (km) and duration (minutes)."""
        raise NotImplementedError


class BaseVehiclePricingStrategy(IRidePricingStrategy):
    """Template base class encapsulating common distance + duration linear fare computation."""

    def __init__(
        self,
        vehicle_type: str,
        base_fare: float,
        per_km_rate: float,
        per_minute_rate: float,
        min_fare: float = 0.0,
    ) -> None:
        self._vehicle_type = vehicle_type
        self._base_fare = base_fare
        self._per_km_rate = per_km_rate
        self._per_minute_rate = per_minute_rate
        self._min_fare = min_fare

    @property
    def vehicle_type(self) -> str:
        return self._vehicle_type

    @property
    def base_fare(self) -> float:
        return self._base_fare

    @property
    def per_km_rate(self) -> float:
        return self._per_km_rate

    @property
    def per_minute_rate(self) -> float:
        return self._per_minute_rate

    @property
    def min_fare(self) -> float:
        return self._min_fare

    def calculate_fare(self, distance_km: float, duration_minutes: float) -> float:
        safe_dist = max(0.0, float(distance_km))
        safe_dur = max(0.0, float(duration_minutes))
        raw_total = (
            self._base_fare
            + (safe_dist * self._per_km_rate)
            + (safe_dur * self._per_minute_rate)
        )
        if self._min_fare > 0:
            raw_total = max(raw_total, self._min_fare)
        return round(raw_total, 0)


class MotorbikePricingStrategy(BaseVehiclePricingStrategy):
    """Concrete Strategy for Motorbike (Xe máy): base 12,000 VND + 4,500/km + 300/min."""

    def __init__(self) -> None:
        super().__init__(
            vehicle_type="motorbike",
            base_fare=12000.0,
            per_km_rate=4500.0,
            per_minute_rate=300.0,
        )


class Car4PricingStrategy(BaseVehiclePricingStrategy):
    """Concrete Strategy for 4-seat Car (Ô tô 4 chỗ): base 25,000 VND + 11,000/km + 500/min."""

    def __init__(self) -> None:
        super().__init__(
            vehicle_type="car_4",
            base_fare=25000.0,
            per_km_rate=11000.0,
            per_minute_rate=500.0,
        )


class Car7PricingStrategy(BaseVehiclePricingStrategy):
    """Concrete Strategy for 7-seat SUV/MPV (Ô tô 7 chỗ): base 30,000 VND + 14,000/km + 600/min."""

    def __init__(self) -> None:
        super().__init__(
            vehicle_type="car_7",
            base_fare=30000.0,
            per_km_rate=14000.0,
            per_minute_rate=600.0,
        )


class LuxuryPricingStrategy(BaseVehiclePricingStrategy):
    """Concrete Strategy for Luxury VIP (Xe sang): base 65,000 VND + 21,000/km + 1,800/min (*1.15 + 15,000)."""

    def __init__(self) -> None:
        super().__init__(
            vehicle_type="luxury",
            base_fare=65000.0,
            per_km_rate=21000.0,
            per_minute_rate=1800.0,
        )

    def calculate_fare(self, distance_km: float, duration_minutes: float) -> float:
        safe_dist = max(0.0, float(distance_km))
        safe_dur = max(0.0, float(duration_minutes))
        linear = (
            self._base_fare
            + (safe_dist * self._per_km_rate)
            + (safe_dur * self._per_minute_rate)
        )
        vip_total = linear * 1.15 + 15000.0
        if self._min_fare > 0:
            vip_total = max(vip_total, self._min_fare)
        return round(vip_total, 0)


class SurgePricingDecorator(IRidePricingStrategy):
    """Decorator Pattern wrapping any IRidePricingStrategy to apply peak/rain surge multipliers."""

    def __init__(self, wrapped_strategy: IRidePricingStrategy, surge_multiplier: float = 1.0) -> None:
        if surge_multiplier < 1.0 or surge_multiplier > 5.0:
            raise BusinessRuleViolationException(
                "Surge multiplier must be between 1.0 and 5.0.",
                details={"surge_multiplier": surge_multiplier},
            )
        self._wrapped = wrapped_strategy
        self._surge_multiplier = float(surge_multiplier)

    @property
    def surge_multiplier(self) -> float:
        return self._surge_multiplier

    @property
    def vehicle_type(self) -> str:
        return self._wrapped.vehicle_type

    @property
    def base_fare(self) -> float:
        return self._wrapped.base_fare

    @property
    def per_km_rate(self) -> float:
        return self._wrapped.per_km_rate

    @property
    def per_minute_rate(self) -> float:
        return self._wrapped.per_minute_rate

    def calculate_fare(self, distance_km: float, duration_minutes: float) -> float:
        base_calculated = self._wrapped.calculate_fare(distance_km, duration_minutes)
        return round(base_calculated * self._surge_multiplier, 0)


class RidePricingFactory:
    """Factory Pattern instantiating the appropriate IRidePricingStrategy and optional SurgePricingDecorator."""

    _STRATEGY_REGISTRY: Dict[str, Type[IRidePricingStrategy]] = {
        "motorbike": MotorbikePricingStrategy,
        "bike": MotorbikePricingStrategy,
        "car_4": Car4PricingStrategy,
        "car4": Car4PricingStrategy,
        "car": Car4PricingStrategy,
        "car_7": Car7PricingStrategy,
        "car7": Car7PricingStrategy,
        "suv": Car7PricingStrategy,
        "luxury": LuxuryPricingStrategy,
        "luxury_vip": LuxuryPricingStrategy,
        "vip": LuxuryPricingStrategy,
        "limousine": LuxuryPricingStrategy,
    }

    _CANONICAL_TYPES: List[str] = ["motorbike", "car_4", "car_7", "luxury"]
    _OVERRIDES: Dict[str, Dict[str, float]] = {}

    # Vietnam ride-hailing market Min-Max guardrails (Grab / Be / Xanh SM 2025-2026)
    PRICING_BOUNDS: Dict[str, Dict[str, Any]] = {
        "motorbike": {
            "base_fare": (10000.0, 25000.0),
            "per_km_rate": (3000.0, 8000.0),
            "per_minute_rate": (0.0, 1000.0),
            "min_fare": (10000.0, 30000.0),
            "max_surge_multiplier": (1.0, 3.0),
            "market_reference": "GrabBike / beBike / Xanh SM Bike (12.000–15.000đ mở cửa • 4.000–5.500đ/km)",
        },
        "car_4": {
            "base_fare": (20000.0, 50000.0),
            "per_km_rate": (8000.0, 20000.0),
            "per_minute_rate": (0.0, 2000.0),
            "min_fare": (20000.0, 60000.0),
            "max_surge_multiplier": (1.0, 3.0),
            "market_reference": "GrabCar 4 / beCar / Xanh SM Car (25.000–35.000đ mở cửa • 10.000–15.000đ/km)",
        },
        "car_7": {
            "base_fare": (25000.0, 65000.0),
            "per_km_rate": (11000.0, 25000.0),
            "per_minute_rate": (0.0, 2500.0),
            "min_fare": (25000.0, 75000.0),
            "max_surge_multiplier": (1.0, 3.0),
            "market_reference": "GrabCar 7 / Xanh SM 7 chỗ (35.000–50.000đ mở cửa • 14.000–18.000đ/km)",
        },
        "luxury": {
            "base_fare": (45000.0, 120000.0),
            "per_km_rate": (16000.0, 40000.0),
            "per_minute_rate": (0.0, 5000.0),
            "min_fare": (50000.0, 150000.0),
            "max_surge_multiplier": (1.0, 3.0),
            "market_reference": "GrabCar Plus / Xanh SM Luxury (50.000–75.000đ mở cửa • 18.000–25.000đ/km)",
        },
    }

    @classmethod
    def canonicalize_vehicle_type(cls, vehicle_type: str) -> str:
        normalized = (vehicle_type or "").strip().lower()
        strategy_cls = cls._STRATEGY_REGISTRY.get(normalized)
        if strategy_cls is None:
            raise BusinessRuleViolationException(
                f"Unsupported vehicle_type '{vehicle_type}'. Supported types: motorbike, car_4, car_7, luxury.",
                details={"vehicle_type": vehicle_type},
            )
        return strategy_cls().vehicle_type

    @classmethod
    def get_bounds_for(cls, vehicle_type: str) -> Dict[str, Any]:
        canonical = cls.canonicalize_vehicle_type(vehicle_type)
        spec = cls.PRICING_BOUNDS[canonical]
        return {
            "base_fare": {"min": spec["base_fare"][0], "max": spec["base_fare"][1]},
            "per_km_rate": {"min": spec["per_km_rate"][0], "max": spec["per_km_rate"][1]},
            "per_minute_rate": {"min": spec["per_minute_rate"][0], "max": spec["per_minute_rate"][1]},
            "min_fare": {"min": spec["min_fare"][0], "max": spec["min_fare"][1]},
            "max_surge_multiplier": {
                "min": spec["max_surge_multiplier"][0],
                "max": spec["max_surge_multiplier"][1],
            },
            "market_reference": spec["market_reference"],
        }

    @classmethod
    def validate_pricing_bounds(
        cls,
        vehicle_type: str,
        base_fare: Optional[float] = None,
        per_km_rate: Optional[float] = None,
        per_minute_rate: Optional[float] = None,
        min_fare: Optional[float] = None,
        max_surge_multiplier: Optional[float] = None,
    ) -> str:
        """Enforce Vietnam market Min-Max guardrails so Admin cannot set absurd or predatory rates."""
        canonical = cls.canonicalize_vehicle_type(vehicle_type)
        spec = cls.PRICING_BOUNDS[canonical]
        field_labels = {
            "base_fare": "Giá mở cửa",
            "per_km_rate": "Giá mỗi km",
            "per_minute_rate": "Giá mỗi phút",
            "min_fare": "Giá cước tối thiểu",
            "max_surge_multiplier": "Trần hệ số cao điểm",
        }
        checks = {
            "base_fare": base_fare,
            "per_km_rate": per_km_rate,
            "per_minute_rate": per_minute_rate,
            "min_fare": min_fare,
            "max_surge_multiplier": max_surge_multiplier,
        }
        for key, raw_val in checks.items():
            if raw_val is None:
                continue
            val = float(raw_val)
            low, high = spec[key]
            if val < low or val > high:
                unit = "x" if key == "max_surge_multiplier" else "đ"
                fmt_low = f"{low:g}" if unit == "x" else f"{int(low):,}"
                fmt_high = f"{high:g}" if unit == "x" else f"{int(high):,}"
                raise BusinessRuleViolationException(
                    f"{field_labels[key]} cho hạng '{canonical}' phải nằm trong khoảng {fmt_low}{unit} – {fmt_high}{unit}.",
                    details={"vehicle_type": canonical, "field": key, "value": val, "min": low, "max": high},
                )
        if base_fare is not None and min_fare is not None and float(min_fare) < float(base_fare):
            raise BusinessRuleViolationException(
                f"Giá cước tối thiểu cho hạng '{canonical}' không được thấp hơn Giá mở cửa ({int(float(base_fare)):,}đ).",
                details={
                    "vehicle_type": canonical,
                    "field": "min_fare",
                    "min_fare": float(min_fare),
                    "base_fare": float(base_fare),
                },
            )
        return canonical

    @classmethod
    def get_all_pricing_configs(cls) -> List[Dict[str, Any]]:
        """Return active base_fare, per_km_rate, per_minute_rate, min_fare, max_surge_multiplier and bounds."""
        configs: List[Dict[str, Any]] = []
        for v_type in cls._CANONICAL_TYPES:
            strat = cls.create_strategy(v_type, surge_multiplier=1.0)
            override = cls._OVERRIDES.get(strat.vehicle_type, {})
            bounds = cls.get_bounds_for(strat.vehicle_type)
            configs.append(
                {
                    "vehicle_type": strat.vehicle_type,
                    "base_fare": strat.base_fare,
                    "per_km_rate": strat.per_km_rate,
                    "per_minute_rate": strat.per_minute_rate,
                    "min_fare": float(override.get("min_fare", strat.base_fare)),
                    "max_surge_multiplier": float(override.get("max_surge_multiplier", 2.5)),
                    "bounds": bounds,
                    "market_reference": bounds["market_reference"],
                }
            )
        return configs

    @classmethod
    def update_pricing_config(
        cls,
        vehicle_type: str,
        base_fare: Optional[float] = None,
        per_km_rate: Optional[float] = None,
        per_minute_rate: Optional[float] = None,
        min_fare: Optional[float] = None,
        max_surge_multiplier: Optional[float] = None,
    ) -> Dict[str, Any]:
        """Validate Vietnam market bounds and update dynamic base pricing overrides."""
        canonical = cls.canonicalize_vehicle_type(vehicle_type)
        spec = cls.PRICING_BOUNDS[canonical]
        default_strat = cls._STRATEGY_REGISTRY[canonical]()
        current = dict(
            cls._OVERRIDES.get(
                canonical,
                {
                    "base_fare": default_strat.base_fare,
                    "per_km_rate": default_strat.per_km_rate,
                    "per_minute_rate": default_strat.per_minute_rate,
                    "min_fare": max(default_strat.base_fare, spec["min_fare"][0]),
                    "max_surge_multiplier": 2.5,
                },
            )
        )
        resolved_base = round(float(base_fare), 0) if base_fare is not None else float(current["base_fare"])
        resolved_km = round(float(per_km_rate), 0) if per_km_rate is not None else float(current["per_km_rate"])
        resolved_min_rate = (
            round(float(per_minute_rate), 0)
            if per_minute_rate is not None
            else float(current["per_minute_rate"])
        )
        if min_fare is not None:
            resolved_min_fare = round(float(min_fare), 0)
        else:
            resolved_min_fare = max(float(current["min_fare"]), resolved_base, float(spec["min_fare"][0]))
        resolved_max_surge = (
            round(float(max_surge_multiplier), 2)
            if max_surge_multiplier is not None
            else float(current["max_surge_multiplier"])
        )

        cls.validate_pricing_bounds(
            vehicle_type=canonical,
            base_fare=resolved_base,
            per_km_rate=resolved_km,
            per_minute_rate=resolved_min_rate,
            min_fare=resolved_min_fare,
            max_surge_multiplier=resolved_max_surge,
        )

        current["base_fare"] = resolved_base
        current["per_km_rate"] = resolved_km
        current["per_minute_rate"] = resolved_min_rate
        current["min_fare"] = resolved_min_fare
        current["max_surge_multiplier"] = resolved_max_surge

        cls._OVERRIDES[canonical] = current
        return {"vehicle_type": canonical, **current}

    @classmethod
    def load_overrides(cls, overrides: Optional[Dict[str, Dict[str, float]]]) -> None:
        """Bulk-load persisted pricing overrides (e.g., from PostgreSQL/Redis on startup)."""
        if not overrides or not isinstance(overrides, dict):
            return
        for v_type, cfg in overrides.items():
            if isinstance(cfg, dict):
                try:
                    cls.update_pricing_config(
                        v_type,
                        base_fare=cfg.get("base_fare"),
                        per_km_rate=cfg.get("per_km_rate"),
                        per_minute_rate=cfg.get("per_minute_rate"),
                        min_fare=cfg.get("min_fare"),
                        max_surge_multiplier=cfg.get("max_surge_multiplier"),
                    )
                except BusinessRuleViolationException:
                    pass

    @classmethod
    def get_max_surge_for(cls, vehicle_type: str) -> float:
        canonical = cls.canonicalize_vehicle_type(vehicle_type)
        return float(cls._OVERRIDES.get(canonical, {}).get("max_surge_multiplier", 2.5))

    @classmethod
    def create_strategy(
        cls,
        vehicle_type: str,
        surge_multiplier: float = 1.0,
    ) -> IRidePricingStrategy:
        normalized = (vehicle_type or "motorbike").strip().lower()
        strategy_cls = cls._STRATEGY_REGISTRY.get(normalized)
        if strategy_cls is None:
            raise BusinessRuleViolationException(
                f"Unsupported vehicle_type '{vehicle_type}'. Supported types: motorbike, car_4, car_7, luxury.",
                details={"vehicle_type": vehicle_type},
            )
        base_strategy = strategy_cls()
        override = cls._OVERRIDES.get(base_strategy.vehicle_type)
        if override and isinstance(base_strategy, BaseVehiclePricingStrategy):
            base_strategy._base_fare = float(override.get("base_fare", base_strategy._base_fare))
            base_strategy._per_km_rate = float(override.get("per_km_rate", base_strategy._per_km_rate))
            base_strategy._per_minute_rate = float(override.get("per_minute_rate", base_strategy._per_minute_rate))
            base_strategy._min_fare = float(override.get("min_fare", base_strategy._min_fare))
        return SurgePricingDecorator(base_strategy, surge_multiplier=surge_multiplier)
