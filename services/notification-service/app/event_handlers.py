"""Kafka Event Handlers for Notification Service (Observer Pattern & Polymorphism)."""

import logging
from typing import Dict, List, Tuple
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from services.common.messaging.interfaces import DomainEvent, IEventHandler
from app.channels import CompositeNotificationDispatcher
from app.repositories import NotificationRepository
from app.schemas import SendNotificationRequest
from app.service import NotificationApplicationService

logger = logging.getLogger(__name__)

SUBSCRIBED_NOTIFICATION_TOPICS: List[str] = [
    "ride.created",
    "ride.accepted",
    "ride.handover_requested",
    "ride.completed",
    "ride.cancelled",
    "order.created",
    "order.confirmed",
    "order.driver_assigned",
    "order.completed",
    "order.cancelled",
    "payment.held",
    "payment.success",
    "payment.settled",
    "payment.refunded",
    "driver.approved",
    "driver.rejected",
]


class KafkaTopicNotificationHandler(IEventHandler):
    """Concrete IEventHandler translating domain events on a specific Kafka topic into user notifications."""

    _TEMPLATES: Dict[str, Tuple[str, str]] = {
        "ride.created": (
            "Đặt chuyến xe thành công",
            "Hệ thống đang tìm tài xế gần nhất cho chuyến đi #{ref} của bạn.",
        ),
        "ride.accepted": (
            "Tài xế đã nhận chuyến",
            "Tài xế đang di chuyển đến điểm đón cho chuyến xe #{ref}.",
        ),
        "ride.handover_requested": (
            "Yêu cầu bàn giao chuyến xe",
            "Chuyến đi #{ref} đang được điều phối sang tài xế thay thế.",
        ),
        "ride.completed": (
            "Chuyến đi hoàn tất",
            "Cảm ơn bạn đã hoàn thành chuyến đi #{ref} cùng RideEat!",
        ),
        "ride.cancelled": (
            "Chuyến đi đã hủy",
            "Chuyến xe #{ref} đã được hủy theo yêu cầu.",
        ),
        "order.created": (
            "Đơn đồ ăn đã được tạo",
            "Đơn hàng #{ref} đã được gửi tới nhà hàng.",
        ),
        "order.confirmed": (
            "Nhà hàng đã xác nhận đơn",
            "Nhà hàng đang chuẩn bị món ăn cho đơn hàng #{ref}.",
        ),
        "order.driver_assigned": (
            "Tài xế đã nhận giao đơn",
            "Tài xế đang tới quán lấy đơn hàng #{ref} của bạn.",
        ),
        "order.completed": (
            "Giao đồ ăn thành công",
            "Đơn hàng #{ref} đã được giao thành công. Chúc bạn ngon miệng!",
        ),
        "order.cancelled": (
            "Đơn đồ ăn đã hủy",
            "Đơn hàng #{ref} đã bị hủy.",
        ),
        "payment.held": (
            "Đang tạm giữ thanh toán",
            "Khoản thanh toán cho #{ref} đang được tạm giữ an toàn đến khi hoàn tất.",
        ),
        "payment.success": (
            "Thanh toán thành công",
            "Giao dịch thanh toán cho #{ref} đã được xử lý thành công.",
        ),
        "payment.settled": (
            "Đã giải ngân thanh toán",
            "Giao dịch cho #{ref} đã được giải ngân hoàn tất cho đối tác.",
        ),
        "payment.refunded": (
            "Hoàn tiền thành công",
            "Giao dịch hoàn tiền cho #{ref} đã được xử lý.",
        ),
        "driver.approved": (
            "Hồ sơ tài xế được duyệt",
            "Chúc mừng! Tài khoản đối tác tài xế #{ref} đã được kích hoạt.",
        ),
        "driver.rejected": (
            "Hồ sơ tài xế bị từ chối",
            "Hồ sơ đối tác tài xế #{ref} chưa đạt yêu cầu duyệt.",
        ),
    }

    def __init__(
        self,
        topic: str,
        session_factory: async_sessionmaker[AsyncSession],
        dispatcher: CompositeNotificationDispatcher,
    ) -> None:
        self._topic = topic
        self._session_factory = session_factory
        self._dispatcher = dispatcher
        self._processed_event_ids: set[str] = set()

    @property
    def subscribed_topic(self) -> str:
        return self._topic

    async def handle(self, event: DomainEvent) -> None:
        if event.event_id and event.event_id != "unknown":
            if event.event_id in self._processed_event_ids:
                logger.info(
                    f"[KafkaTopicNotificationHandler] Duplicate event_id={event.event_id} on {self._topic}; skipping."
                )
                return
            self._processed_event_ids.add(event.event_id)
            if len(self._processed_event_ids) > 2000:
                self._processed_event_ids.pop()
        payload = event.payload or {}
        recipient_id = str(
            payload.get("user_id")
            or payload.get("customer_id")
            or payload.get("driver_id")
            or payload.get("recipient_id")
            or "customer-001"
        )
        ref = str(
            payload.get("ride_id")
            or payload.get("order_id")
            or payload.get("reference_id")
            or payload.get("transaction_id")
            or payload.get("id")
            or event.event_id[:8]
        )

        title_tpl, body_tpl = self._TEMPLATES.get(
            self._topic,
            (f"Thông báo hệ thống ({self._topic})", "Sự kiện #{ref} vừa được cập nhật."),
        )
        title = title_tpl.format(ref=ref)
        body = body_tpl.format(ref=ref)
        if self._topic == "payment.refunded" and payload.get("amount"):
            try:
                amount_vnd = int(round(float(payload["amount"])))
                body = f"Đã hoàn {amount_vnd:,} VND về ví RideEatPay cho đơn #{ref}."
            except (TypeError, ValueError):
                pass

        async with self._session_factory() as session:
            repo = NotificationRepository(session)
            service = NotificationApplicationService(
                repository=repo,
                dispatcher=self._dispatcher,
            )
            await service.send_notification(
                SendNotificationRequest(
                    recipient_id=recipient_id,
                    title=title,
                    body=body,
                    channel="all",
                    event_topic=self._topic,
                    metadata=payload,
                )
            )
