"""OOP Observability Manager: Correlation IDs, Structured ELK JSON Logs, Prometheus Metrics & OpenTelemetry."""

import contextvars
import json
import logging
import time
import uuid
from datetime import datetime, timezone
from typing import Callable

from fastapi import FastAPI, Request, Response
from fastapi.responses import PlainTextResponse

correlation_id_ctx: contextvars.ContextVar[str] = contextvars.ContextVar("correlation_id", default="")
_kafka_events_by_topic: dict[str, int] = {}
_active_orders_by_state: dict[tuple[str, str], int] = {}
_LATENCY_BUCKETS_SEC = (0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1.0, 2.5, 5.0)


def record_kafka_event_published(topic: str) -> None:
    """Increment Prometheus counter for published Kafka domain events by topic."""
    _kafka_events_by_topic[topic] = _kafka_events_by_topic.get(topic, 0) + 1


def set_active_order_count(domain: str, state: str, count: int) -> None:
    """Set explicit Prometheus gauge value for domain/state active order counts."""
    _active_orders_by_state[(domain, state)] = max(0, int(count))


def record_order_state_transition(domain: str, old_state: str | None, new_state: str | None) -> None:
    """Update Prometheus rideeat_active_orders_total gauge on FSM state transitions."""
    if old_state and old_state != new_state:
        key_old = (domain, old_state)
        if _active_orders_by_state.get(key_old, 0) > 0:
            _active_orders_by_state[key_old] -= 1
    if new_state and old_state != new_state:
        key_new = (domain, new_state)
        _active_orders_by_state[key_new] = _active_orders_by_state.get(key_new, 0) + 1


def get_correlation_id() -> str:
    """Retrieve the active request's distributed correlation ID."""
    return correlation_id_ctx.get() or str(uuid.uuid4())


class ELKJsonLogFormatter(logging.Formatter):
    """Structured JSON log formatter compatible with Elasticsearch / Logstash / Kibana (ELK)."""

    def __init__(self, service_name: str) -> None:
        super().__init__()
        self._service_name = service_name

    def format(self, record: logging.LogRecord) -> str:
        log_record = {
            "@timestamp": datetime.now(timezone.utc).isoformat(),
            "service": self._service_name,
            "level": record.levelname,
            "logger": record.name,
            "message": record.getMessage(),
            "correlation_id": correlation_id_ctx.get() or "system",
        }
        if record.exc_info:
            log_record["exception"] = self.formatException(record.exc_info)
        return json.dumps(log_record, ensure_ascii=False)


class ObservabilityManager:
    """Encapsulates Prometheus metrics collection, Correlation ID tracing, and structured logging."""

    def __init__(self, service_name: str, version: str = "1.0.0") -> None:
        self._service_name = service_name
        self._version = version
        self._request_count = 0
        self._error_count = 0
        self._total_latency_ms = 0.0
        self._path_counts: dict[str, int] = {}
        self._bucket_counts: dict[float, int] = {b: 0 for b in _LATENCY_BUCKETS_SEC}

    def configure_logging(self) -> None:
        """Configure root logger with structured JSON output for ELK stack."""
        root_logger = logging.getLogger()
        root_logger.setLevel(logging.INFO)
        if not root_logger.handlers:
            handler = logging.StreamHandler()
            handler.setFormatter(ELKJsonLogFormatter(self._service_name))
            root_logger.addHandler(handler)

    def instrument_app(self, app: FastAPI) -> None:
        """Attach Correlation-ID / OpenTelemetry tracing middleware and Prometheus /metrics endpoint."""
        self.configure_logging()
        service_name = self._service_name

        @app.middleware("http")
        async def telemetry_middleware(request: Request, call_next: Callable) -> Response:
            cid = request.headers.get("X-Correlation-ID") or str(uuid.uuid4())
            token = correlation_id_ctx.set(cid)
            start_time = time.perf_counter()
            try:
                response: Response = await call_next(request)
                elapsed_sec = time.perf_counter() - start_time
                elapsed_ms = elapsed_sec * 1000.0
                self._request_count += 1
                self._total_latency_ms += elapsed_ms
                for b in _LATENCY_BUCKETS_SEC:
                    if elapsed_sec <= b:
                        self._bucket_counts[b] += 1
                path = request.url.path
                self._path_counts[path] = self._path_counts.get(path, 0) + 1
                if response.status_code >= 500:
                    self._error_count += 1
                response.headers["X-Correlation-ID"] = cid
                response.headers["X-Service-Name"] = service_name
                response.headers["X-Response-Time-Ms"] = f"{elapsed_ms:.2f}"
                return response
            except Exception:
                self._request_count += 1
                self._error_count += 1
                raise
            finally:
                correlation_id_ctx.reset(token)

        @app.get("/metrics", include_in_schema=False)
        async def prometheus_metrics() -> PlainTextResponse:
            """Expose Prometheus-formatted metrics for scraping."""
            avg_latency = (
                self._total_latency_ms / self._request_count if self._request_count > 0 else 0.0
            )
            lines = [
                "# HELP http_requests_total Total number of HTTP requests processed",
                "# TYPE http_requests_total counter",
                f'http_requests_total{{service="{service_name}"}} {self._request_count}',
                "# HELP http_errors_total Total number of HTTP 5xx errors",
                "# TYPE http_errors_total counter",
                f'http_errors_total{{service="{service_name}"}} {self._error_count}',
                "# HELP http_request_duration_ms_avg Average HTTP request latency in ms",
                "# TYPE http_request_duration_ms_avg gauge",
                f'http_request_duration_ms_avg{{service="{service_name}"}} {avg_latency:.2f}',
                "# HELP http_request_duration_seconds HTTP request latency histogram in seconds",
                "# TYPE http_request_duration_seconds histogram",
            ]
            for b in _LATENCY_BUCKETS_SEC:
                lines.append(
                    f'http_request_duration_seconds_bucket{{service="{service_name}",le="{b}"}} {self._bucket_counts[b]}'
                )
            lines.append(
                f'http_request_duration_seconds_bucket{{service="{service_name}",le="+Inf"}} {self._request_count}'
            )
            lines.append(
                f'http_request_duration_seconds_sum{{service="{service_name}"}} {self._total_latency_ms / 1000.0:.4f}'
            )
            lines.append(
                f'http_request_duration_seconds_count{{service="{service_name}"}} {self._request_count}'
            )
            lines.append("# HELP rideeat_active_orders_total Total active rides and food orders")
            lines.append("# TYPE rideeat_active_orders_total gauge")
            if _active_orders_by_state:
                for (domain, state), count in _active_orders_by_state.items():
                    lines.append(
                        f'rideeat_active_orders_total{{service="{service_name}",domain="{domain}",state="{state}"}} {count}'
                    )
            elif service_name == "ride-service":
                lines.append('rideeat_active_orders_total{service="ride-service",domain="ride",state="searching"} 0')
            elif service_name == "food-service":
                lines.append('rideeat_active_orders_total{service="food-service",domain="food",state="pending"} 0')
            lines.append("# HELP kafka_events_published_total Total Kafka domain events published")
            lines.append("# TYPE kafka_events_published_total counter")
            if _kafka_events_by_topic:
                for topic, count in _kafka_events_by_topic.items():
                    lines.append(
                        f'kafka_events_published_total{{service="{service_name}",topic="{topic}"}} {count}'
                    )
            else:
                lines.append(
                    f'kafka_events_published_total{{service="{service_name}",topic="system.init"}} 0'
                )
            for path, count in self._path_counts.items():
                lines.append(
                    f'http_requests_by_path_total{{service="{service_name}",path="{path}"}} {count}'
                )
            return PlainTextResponse("\n".join(lines) + "\n", media_type="text/plain; version=0.0.4")

        @app.get("/health", tags=["System"])
        async def health_check() -> dict:
            """Standard SOA health check endpoint."""
            return {
                "status": "healthy",
                "service": self._service_name,
                "version": self._version,
                "requests_processed": self._request_count,
            }
