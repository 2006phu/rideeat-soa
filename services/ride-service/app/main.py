"""Main Entrypoint for Ride Service (Port 8003)."""

import sys
from contextlib import asynccontextmanager
from pathlib import Path

# Ensure both rideeat-soa root and ride-service directory are on sys.path
_SERVICE_DIR = Path(__file__).resolve().parents[1]
_PROJECT_ROOT = Path(__file__).resolve().parents[3]
for _p in (str(_PROJECT_ROOT), str(_SERVICE_DIR)):
    if _p not in sys.path:
        sys.path.insert(0, _p)

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from sqlalchemy import text
from app.ai_assistant import RideAIAssistant
from app.models import Ride, RideMessage, VehiclePricingConfig  # noqa: F401 - register ORM metadata
from app.pricing_strategy import RidePricingFactory
from app.repositories import VehiclePricingRepository
from app.routes import router as ride_router
from app.weather_service import WeatherAdvisoryService
from app.websocket_manager import RideTrackingWebSocketManager
from services.common.cache.redis_client import RedisManager
from services.common.config import BaseServiceSettings
from services.common.db.base import DatabaseManager
from services.common.domain.auto_dispatcher import DriverAutoDispatcher
from services.common.exceptions import register_exception_handlers
from services.common.http_client import InterServiceHttpClient
from services.common.messaging.kafka_bus import KafkaEventBus
from services.common.observability.telemetry import ObservabilityManager


class RideServiceSettings(BaseServiceSettings):
    """Configuration specific to Ride Service (Port 8003)."""

    SERVICE_NAME: str = "ride-service"
    PORT: int = 8003
    DATABASE_URL: str = "sqlite+aiosqlite:///./ride_service.db"


settings = RideServiceSettings()


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Initialize and tear down DB, Kafka Event Bus, HTTP Clients, WebSocket Manager, and AI Assistant."""
    db_manager = DatabaseManager(database_url=settings.DATABASE_URL, echo=False)
    await db_manager.create_tables()
    async with db_manager.engine.begin() as conn:
        for col_sql in (
            "ALTER TABLE rides ADD COLUMN IF NOT EXISTS customer_lat DOUBLE PRECISION",
            "ALTER TABLE rides ADD COLUMN IF NOT EXISTS customer_lng DOUBLE PRECISION",
            "ALTER TABLE rides ADD COLUMN IF NOT EXISTS arrived_at TIMESTAMPTZ",
            "ALTER TABLE rides ADD COLUMN IF NOT EXISTS handover_requested BOOLEAN NOT NULL DEFAULT FALSE",
            "ALTER TABLE rides ADD COLUMN IF NOT EXISTS handover_reason VARCHAR(255)",
            "ALTER TABLE rides ADD COLUMN IF NOT EXISTS assignment_score DOUBLE PRECISION",
            "ALTER TABLE rides ADD COLUMN IF NOT EXISTS assignment_reason VARCHAR(255)",
            "ALTER TABLE vehicle_pricing_configs ADD COLUMN IF NOT EXISTS min_fare DOUBLE PRECISION NOT NULL DEFAULT 12000.0",
            "ALTER TABLE vehicle_pricing_configs ADD COLUMN IF NOT EXISTS max_surge_multiplier DOUBLE PRECISION NOT NULL DEFAULT 2.5",
            "UPDATE vehicle_pricing_configs SET min_fare = GREATEST(min_fare, base_fare) WHERE min_fare < base_fare",
        ):
            try:
                await conn.execute(text(col_sql))
            except Exception:
                pass

    event_bus = KafkaEventBus(
        bootstrap_servers=settings.KAFKA_BOOTSTRAP_SERVERS,
        service_name=settings.SERVICE_NAME,
        enabled=settings.KAFKA_ENABLED,
    )
    await event_bus.start()

    map_client = InterServiceHttpClient(
        service_name="map-service",
        base_url=settings.MAP_SERVICE_URL,
    )
    promo_client = InterServiceHttpClient(
        service_name="promo-service",
        base_url=settings.PROMO_SERVICE_URL,
    )
    user_client = InterServiceHttpClient(
        service_name="user-service",
        base_url=settings.USER_SERVICE_URL,
    )
    rating_client = InterServiceHttpClient(
        service_name="rating-service",
        base_url=settings.RATING_SERVICE_URL,
    )
    payment_client = InterServiceHttpClient(
        service_name="payment-service",
        base_url=settings.PAYMENT_SERVICE_URL,
    )
    ws_manager = RideTrackingWebSocketManager()
    ai_assistant = RideAIAssistant(gemini_api_key=settings.GEMINI_API_KEY)
    redis_manager = RedisManager(settings.REDIS_URL)
    await redis_manager.connect()
    try:
        async for session in db_manager.get_session():
            pricing_repo = VehiclePricingRepository(session=session)
            rows = await pricing_repo.seed_defaults()
            overrides = {
                r.vehicle_type: {
                    "base_fare": r.base_fare,
                    "per_km_rate": r.per_km_rate,
                    "per_minute_rate": r.per_minute_rate,
                    "min_fare": getattr(r, "min_fare", r.base_fare),
                    "max_surge_multiplier": getattr(r, "max_surge_multiplier", 2.5),
                }
                for r in rows
            }
            RidePricingFactory.load_overrides(overrides)
            await redis_manager.set_json("ride:pricing:config", overrides, ttl_seconds=0)
            break
    except Exception:
        try:
            saved_pricing = await redis_manager.get_json("ride:pricing:config")
            if saved_pricing:
                RidePricingFactory.load_overrides(saved_pricing)
        except Exception:
            pass
    weather_service = WeatherAdvisoryService(
        api_key=settings.WEATHER_API_KEY,
        cache_provider=redis_manager,
        cache_ttl_seconds=settings.WEATHER_CACHE_TTL_SECONDS,
        grid_precision=1,
    )
    auto_dispatcher = DriverAutoDispatcher(
        map_client=map_client,
        user_client=user_client,
        rating_client=rating_client,
        cache_provider=redis_manager,
    )

    app.state.settings = settings
    app.state.db_manager = db_manager
    app.state.event_bus = event_bus
    app.state.map_client = map_client
    app.state.promo_client = promo_client
    app.state.payment_client = payment_client
    app.state.ws_manager = ws_manager
    app.state.ai_assistant = ai_assistant
    app.state.redis_manager = redis_manager
    app.state.weather_service = weather_service
    app.state.auto_dispatcher = auto_dispatcher

    yield

    await redis_manager.close()
    await event_bus.stop()
    await db_manager.dispose()


def create_app() -> FastAPI:
    """Application Factory for Ride Service."""
    app = FastAPI(
        title="RideEat Ride Service",
        description="Core Ride-Hailing Microservice with Polymorphic Pricing Strategies, State Machine & Live WebSockets",
        version=settings.SERVICE_VERSION,
        lifespan=lifespan,
    )
    app.add_middleware(
        CORSMiddleware,
        allow_origins=["*"],
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    observability = ObservabilityManager(
        service_name=settings.SERVICE_NAME,
        version=settings.SERVICE_VERSION,
    )
    observability.instrument_app(app)
    register_exception_handlers(app)
    app.include_router(ride_router)
    return app


app = create_app()


if __name__ == "__main__":
    import uvicorn

    uvicorn.run("app.main:app", host=settings.HOST, port=settings.PORT, reload=False)
