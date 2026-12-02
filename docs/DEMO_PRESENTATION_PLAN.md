# Tài Liệu Báo Cáo Face-to-Face Với Giảng Viên — RideEat SOA Super-App

- **Hình thức:** Báo cáo trực tiếp (Face-to-Face) bên máy tính cùng Giảng viên (~10–15 phút trao đổi trực tiếp, không trình chiếu slide theo kịch bản đọc thuộc lòng).
- **Trọng tâm báo cáo:**
  1. **Trình bày thẳng các điểm mạnh cốt lõi trước** (dẫn chứng trực tiếp bằng bản đồ mã nguồn `graphify-out`, code thực tế, Grafana và demo live).
  2. **Phân tích các lỗi thực tế khi đưa hệ thống ra thị trường & quy trình xử lý nâng cao** (tách rõ phần **đã phòng thủ sẵn trong đồ án** và **phương án nâng cấp Production**).
- **Môi trường chạy thật (AWS EC2 Singapore `ap-southeast-1`, `13.212.222.232`, `m7i-flex.large`, 17 containers):**
  - Ứng dụng chính: `https://rideeat.lephuu.id.vn`
  - API Gateway Health: `https://rideeat.lephuu.id.vn/health`
  - Giám sát Grafana: `https://grafana.lephuu.id.vn`
  - Bản đồ tri thức Graphify: `graphify-out/graph.html` và báo cáo kiểm toán `graphify-out/GRAPH_REPORT.md`

---

## 1. Chuẩn Bị Nhanh Trước Khi Ngồi Báo Cáo Với Thầy (10 Phút)

1. **Chạy kiểm thử Newman xác nhận cả 9 microservices trên AWS đều xanh:**
   ```powershell
   cd "d:\University\SOA\Dự án cuối kỳ SOA\rideeat-soa"
   npx --yes newman run postman/rideeat-collection.json -e postman/environment.domain.json
   ```
   *(Mốc kiểm chứng mới nhất: **37/37 requests PASS · 39/39 assertions PASS · 0 failed**).*
2. **Kiểm tra unit test & 17 container trên EC2:**
   ```powershell
   python -m unittest discover -s tests -p "test_*.py" -v
   ssh -i "$env:USERPROFILE\Downloads\rideeat-key.pem" ubuntu@13.212.222.232 "cd ~/rideeat-soa && docker compose -f docker-compose.yml -f docker-compose.domain.yml ps --format '{{.Name}}: {{.Status}}'"
   ```
   *(Mốc kiểm chứng: **49/49 Python tests PASS** và **17/17 containers Up**).*
3. **Mở sẵn 4 tab làm việc trên trình duyệt & VS Code:**
   - **Tab 1 — Khách hàng:** `https://rideeat.lephuu.id.vn` (`customer@rideeat.vn` / `Password123!`).
   - **Tab 2 — Chủ quán ăn:** `https://rideeat.lephuu.id.vn` (`restaurant@rideeat.vn` / `Password123!`).
   - **Tab 3 — Tài xế (hoặc 2 tab: `driver@rideeat.vn` & `driver2@rideeat.vn`):** bật sẵn trạng thái **ĐANG TRỰC TUYẾN** để chứng minh thuật toán tự động điều phối & tự động chuyển tài xế khi từ chối.
   - **Tab 4 — Trực quan hệ thống:** `graphify-out/graph.html` (mở sẵn trên trình duyệt) và `https://grafana.lephuu.id.vn`.
   - **VS Code:** Mở sẵn `services/common/domain/auto_dispatcher.py`, `services/ride-service/app/weather_service.py`, `services/food-service/app/models.py`, `services/payment-service/app/repositories.py`, `nginx/nginx.conf`.

---

## 2. Bản Đồ Hệ Thống Từ Graphify (`graphify-out`) Dùng Để Mở Đầu Với Thầy

Thay vì kể dàn trải từng màn hình, mở đầu bằng việc cho thầy nhìn bức tranh tổng thể trích xuất trực tiếp từ toàn bộ mã nguồn + tài liệu qua **Graphify**:
- **Quy mô đồ thị:** **2,927 nodes · 5,885 edges · 170 communities** (`91% EXTRACTED` / `9% INFERRED`, **0 Import Cycles**).
- **God Nodes (trụ cột kiến trúc phản ánh đúng thiết kế):**

| Node trung tâm | Số liên kết | File nguồn | Ý nghĩa khi giải thích với thầy |
|---|---:|---|---|
| `BusinessRuleViolationException` | 105 edges | `services/common/exceptions.py` | Mọi luật nghiệp vụ (hết món, chưa tới giờ hẹn đón, trùng đơn, thiếu số dư) đều chặn tập trung ở Domain Entity và chuẩn hóa lỗi HTTP 4xx. |
| `CurrentUser` & `UserRole` | 90 & 65 edges | `services/common/security/firebase_auth.py` | Hợp đồng bảo mật JWT + RBAC thống nhất xuyên suốt toàn bộ route của các service. |
| `FoodApplicationService` & `RideApplicationService` | 63 & 56 edges | `services/food-service/app/service.py`, `services/ride-service/app/service.py` | Hai service điều phối nghiệp vụ lõi, nối trực tiếp REST routes, Redis, Kafka, Weather và Auto-Dispatcher. |
| `RedisManager` & `IEventPublisher` | 43 & 43 edges | `services/common/cache/redis_client.py`, `services/common/messaging/interfaces.py` | Hai trụ cột hạ tầng tách rời đồng bộ/bất đồng bộ: Redis lo cache/Geo/lock, Kafka lo event-driven. |
| `InvalidStateTransitionException` | 43 edges | `services/common/exceptions.py` | Domain State Machine của `Ride` và `FoodOrder` cấm nhảy cóc hoặc đảo ngược trạng thái trái luật. |
| `DriverAutoDispatcher` & `WeatherAdvisoryService` | 27 & 15 links | `services/common/domain/auto_dispatcher.py`, `services/ride-service/app/weather_service.py` | Hai module thuật toán thực tế mới bổ sung: chấm điểm chọn tài xế tối ưu và cước theo thời tiết diện rộng. |

> **Câu mở đầu gọn 20 giây với thầy:**
> *"Thưa thầy, đây là bản đồ phụ thuộc sinh từ toàn bộ mã nguồn của RideEat qua Graphify gồm gần 3,000 node và không có một vòng lặp import nào. Nhìn vào các God Nodes ở đây có thể thấy ngay hệ thống bám sát mô hình SOA: 9 microservice cô lập schema riêng, dùng chung tầng lõi Contract/Security/Exception, giao tiếp qua Nginx Gateway ở tầng đồng bộ và Kafka/Redis/WebSocket ở tầng bất đồng bộ."*

---

## 3. Các Điểm Mạnh Cốt Lõi (Trình Bày Trước Khi Nói Phần Khác)

### Điểm Mạnh 1 — Kiến trúc SOA 9 Microservices, Cô lập Schema & Gateway Chống 502
- **9 Bounded Contexts độc lập** (`:8001` đến `:8009`): `auth-service`, `user-service`, `ride-service`, `food-service`, `map-service`, `payment-service`, `rating-service`, `promo-service`, `notification-service`.
- **Database Schema-per-Service:** Dù chạy chung cụm PostgreSQL 15 để vừa RAM 8 GB trên EC2, hệ thống tách thành **8 schema độc lập** (`auth_schema`, `user_schema`, `ride_schema`, `food_schema`, `payment_schema`, `rating_schema`, `promo_schema`, `notification_schema` trong `services/common/db/base.py` và `monitoring/init-db.sql`). Tuyệt đối không `JOIN` chéo bảng; dữ liệu liên service chỉ đi qua REST (`InterServiceHttpClient`) hoặc sự kiện Kafka. `map-service` chạy thuần In-Memory/Redis Geo.
- **Nginx API Gateway (`nginx/nginx.conf`, `:8080`):**
  - Gom toàn bộ `/api/*`, WebSocket (`/ws/rides`, `/ws/orders`, `/ws/notifications`) và React SPA (`/`) về cùng 1 origin `https://rideeat.lephuu.id.vn` -> triệt tiêu lỗi CORS và Mixed Content.
  - Bật **Rate Limiting** (`auth_limit`: 10 req/s burst 20; `api_limit`: 50 req/s burst 30–60).
  - Cấu hình `resolver 127.0.0.11 valid=5s ipv6=off` kèm biến `$*_upstream`: khi rebuild riêng 1 container (ví dụ `ride-service` hoặc `food-service`), Nginx tự phân giải lại IP Docker mới sau tối đa 5 giây, không bị chết `502 Bad Gateway` do giữ IP cũ.

### Điểm Mạnh 2 — Thuật Toán Tự Động Điều Phối (`DriverAutoDispatcher`), Auto-Confirm & Ride Later
- **Loại bỏ bấm nhận đơn thủ công — Điều phối đa tiêu chí (`services/common/domain/auto_dispatcher.py`):**
  - **Lọc cứng (Hard Filters):** Quét mở rộng bán kính qua `map-service` theo 4 nấc `3 → 5 → 10 → 25 km`; đối chiếu `user-service` để chỉ giữ tài xế `status == "approved"`, `is_online == True`, **khớp chính xác loại xe** (`motorbike`, `car_4`, `car_7`, `luxury`; đơn đồ ăn bắt buộc `motorbike`) và đang không vướng chuyến active.
  - **Chấm điểm có trọng số (`compute_candidate_score`):**
    $$\text{Score} = 0.50 \times \text{Distance/ETA} + 0.25 \times \text{Rating (rating-service)} + 0.15 \times \text{Idle Status} + 0.10 \times \text{Fairness}$$
    Hệ thống lưu và trả về `assignment_score` cùng `assignment_reason` trong API/DB để kiểm toán và đối soát.
  - **Khóa nguyên tử chống gán trùng (`RedisManager.acquire_lock`):** Dùng lệnh Redis `SET key value NX EX 5` khi vừa chọn ứng viên thắng cuộc để 2 khách đặt đồng thời không thể bị gán vào cùng 1 tài xế.
- **Tài xế từ chối không làm mất đơn khách (`reject_and_reassign_driver`):**
  - Khi tài xế từ chối cuốc xe thường (`ride-service`) hoặc đơn đồ ăn trước khi lấy món (`food-service`), domain giải phóng tài xế (`release_driver_for_reassign`), ghi tài xế vừa từ chối vào Redis `record_rejection` (`TTL 900s`) + nhả lock (`release_driver_lock`), và **tự động gán ngay cho tài xế tối ưu kế tiếp** — khách hàng không bị hủy đơn, bếp không mất đơn.
  - Nếu chưa có tài xế trống khác tại thời điểm đó, cuốc/đơn giữ trạng thái chờ (`searching` / `confirmed`) và tự điều phối lại khi `GET` được poll (`retry_auto_dispatch=True`).
- **Quán mở tự nhận đơn & đồng bộ hết món tức thì bằng WebSocket Push (`food-service` + `App.jsx`):**
  - Phục vụ 4 nhà hàng thật với lọc theo bán kính km từ vị trí khách; `get_restaurant_menu` đọc **Redis Cache-First** (0 query DB khi trúng cache).
  - Bỏ hoàn toàn polling 4 giây lãng phí: khách hàng mở tab đặt món giữ kết nối WebSocket `/ws/orders/menu-stock`; ngay khi quán bấm **"Hết món / Mở bán"** (`PATCH /menu/{id}`), backend xóa cache Redis và đẩy `menu.stock_changed` tức thì xuống toàn bộ khách đang xem (0 request thừa lúc bình thường).
  - Khi quán đang mở (`is_open == True`) và tất cả món đều bật (`is_available == True` — kiểm tra cả giỏ Redis lẫn payload trực tiếp), `POST /api/food/orders` tự động xác nhận đơn (`status = "confirmed"`, phát `order.confirmed`) và điều phối shipper luôn. Khi món hết hàng, backend chặn HTTP `422` và Frontend (`strict: true`) báo lỗi thật thay vì tạo đơn ảo.
- **Đặt hẹn giờ (`Ride Later`) chặt chẽ:**
  - Cho phép điều phối tài xế trước ngay khi đặt, nhưng `Ride._ensure_scheduled_time_reached()` khóa thao tác **"Đã tới điểm đón"** và **"Bắt đầu chuyến"** cho tới đúng `scheduled_at`. Khi muốn hủy chuyến đã hẹn, tài xế phải xin nhượng cuốc (`handover_requested`), tự chuyển hoặc giữ trách nhiệm chờ tài xế khác nhận thay.
- **Giá cước tự động theo thời tiết thật & giờ cao điểm (`WeatherAdvisoryService` + `RideApplicationService`):**
  - Tích hợp WeatherAPI theo ô lưới rộng ~11 km (`grid_precision=1`, `round(lat, 1)`), cache trên Redis 30 phút (`1800s`) để tránh hết quota API và tự động tăng hệ số `RAIN_SURGE_MULTIPLIER = 1.25` khi phát hiện mưa thật (đã bỏ hoàn toàn các nút giả lập). Đồng thời tự động áp dụng hệ số giờ cao điểm `PEAK_HOUR_SURGE_MULTIPLIER = 1.2` theo khung giờ Việt Nam `07:00–09:00` và `17:00–19:30`.

### Điểm Mạnh 3 — OOP Sạch, Event-Driven Kafka & Bảo Mật Đa Lớp
- **OOP & Design Patterns nhất quán trong code:**
  - `Strategy + Decorator + Factory`: `pricing_strategy.py` (`SurgePricingDecorator`), `payment_strategy.py` (`WalletPaymentStrategy`, `VNPayPaymentAdapter`, `MoMoPaymentAdapter`), `discount_strategy.py`.
  - `State Machine`: Toàn bộ chuyển trạng thái `Ride` và `FoodOrder` nằm trong Entity; sai quy trình ném `InvalidStateTransitionException` (`HTTP 409`).
  - `Repository[T]`: 9 service kế thừa `SqlAlchemyRepository` tại `services/common/domain/base_repository.py`.
  - `Composite Pattern + Kafka`: `KafkaEventBus` phát sự kiện bất đồng bộ qua 9 topic; `notification-service` dùng `CompositeNotificationDispatcher` đẩy đồng thời WebSocket/FCM/Email.
- **Bảo mật & phân tách phiên đa vai trò:**
  - Google/Firebase OAuth bị khóa chỉ dành cho `CUSTOMER` ở cả UI và Backend (`403` nếu Tài xế/Quán/Admin dùng Google Login).
  - JWT giữ riêng theo từng tab trình duyệt bằng `sessionStorage` (`ApiClient.js`), đồng thời sửa triệt để các event `BroadcastChannel` (`soaEventBus`) để chỉ khớp đúng `rideId` — mở song song nhiều tab Tài xế, Quán, Khách không bao giờ đụng quyền hoặc nhảy nhầm trạng thái chéo tab.

### Điểm Mạnh 4 — Cloud Production Thật Trên AWS + Giám Sát + Kiểm Thử Tự Động
- **Hạ tầng thực tế 24/7 trên AWS EC2 (`ap-southeast-1`):** 17 container Docker sau **Cloudflare Tunnel (`rideeat-cloudflared`)**, không cần mở public port ứng dụng/DB/Kafka trên AWS Security Group mà vẫn có HTTPS chuẩn xanh cho GPS trình duyệt và Google Login.
- **Giám sát Prometheus + Grafana (`https://grafana.lephuu.id.vn`):** Tích hợp `ObservabilityManager` thu `/metrics` mỗi 10s của cả 9 service (RPS, p95 latency, error rate, Kafka events) và gắn `X-Correlation-ID` cho mỗi request.
- **Kiểm thử & CI/CD thực chứng:** `76/76` Python unit/domain tests, `37/37` Newman API tests (`39/39` assertions), headless Puppeteer kiểm tra build React, và GitHub Actions (`.github/workflows/main.yml`) tự lint/test mỗi khi push.

---

## 4. Demo Nhanh Tại Chỗ Với Thầy (5–7 Phút Khi Thầy Muốn Xem Chạy Thật)

| Bước | Thao tác trực tiếp | Điều cần chỉ cho thầy thấy |
|---|---|---|
| **1. Đặt xe máy + Tài xế từ chối** | Tab Khách chọn **Đặt xe (RideBike)** có áp mã **`GIAM20`** (giảm thẳng `20,000đ`) — hệ thống tự đọc thời tiết thực & kiểm tra giờ cao điểm → bấm **Đặt xe**. | Hệ thống tự gán `driver@rideeat.vn` (bỏ qua xe ô tô ở gần). Sang Tab Tài xế 1 bấm **"Từ chối / Chuyển tài xế khác"**: cuốc **không bị hủy** mà nhảy ngay sang Tab Tài xế 2 (`driver2@rideeat.vn`). |
| **2. Đặt món + Chặn hết món + Auto-Confirm** | Tab Quán bấm **"Hết món"** ở 1 món bất kỳ → Tab Khách thử bấm thêm/đặt → bị chặn (và backend trả `422` nếu gọi thẳng). Sau đó đặt món còn hàng tại quán đang mở. | Đơn tự chuyển `confirmed` (**"⚡ Quán mở: Tự nhận đơn"**), hệ thống tự gán shipper `motorbike`, Tab Quán hiện tên/biển số shipper ngay và mở nút **"🍳 Bắt đầu làm món"** → Tài xế lấy món → Giao xong. |
| **3. Sức khỏe hạ tầng & Test** | Mở `https://grafana.lephuu.id.vn` + chạy 1 lệnh `newman` trong terminal. | Biểu đồ request/latency nhảy theo traffic vừa demo; Newman báo xanh **37/37 requests** trên domain thật `rideeat.lephuu.id.vn`. |

---

## 5. Các Lỗi Thực Tế Khi Đưa Vào Vận Hành & Bước Xử Lý Nâng Cao

*(Đây là phần trả lời trọng tâm khi thầy hỏi: **"Nếu đưa hệ thống này ra chạy thực tế ngoài thị trường có nhiều người dùng thật thì dễ chết ở đâu và các bạn nâng cấp xử lý như thế nào?"**)*

### Tổng hợp 6 nhóm lỗi thực tế & chiến lược xử lý 2 tầng

| # | Lỗi / Rủi ro thực tế khi chạy thật | Đã phòng thủ sẵn trong đồ án | Bước xử lý nâng cao khi đưa vào Production |
|---|---|---|---|
| **1** | **Tranh chấp đồng thời (Race Condition):** Hai khách đặt cùng lúc tranh 1 tài xế; 2 request trừ tiền ví / trừ lượt voucher song song gây âm ví hoặc vượt hạn mức. | • `DriverAutoDispatcher` dùng **Redis `SET NX EX` TTL `5s`** khóa tài xế khi điều phối.<br>• `WalletRepository.atomic_debit()` kiểm tra `WHERE balance >= amount` nguyên tử ngay trong SQL.<br>• `VoucherRepository.atomic_consume()` kiểm tra `WHERE used_count < usage_limit` nguyên tử trong SQL. | • Nâng Redis lock thành **Redlock đa node** (hoặc Fencing Token) tránh mất lock khi Redis failover.<br>• Thêm **`Idempotency-Key`** (header từ client lưu Redis TTL 24h) cho API thanh toán và đặt đơn để mạng lag bấm đúp không tạo 2 đơn / trừ tiền 2 lần.<br>• Bổ sung **Optimistic Locking** (cột `version`) cho các bản ghi tài chính quan trọng. |
| **2** | **Tài xế từ chối liên tiếp, rớt mạng lúc đang chờ nhận, hoặc khu vực không có tài xế online:** Khách bị treo ở trạng thái `searching` mãi. | • Hàm `reject_and_reassign_driver` ghi tài xế từ chối vào Redis (`TTL 900s`) để không gán lặp, nhả lock và gán ngay cho ứng viên tối ưu kế tiếp.<br>• Khi chưa có ai trống, đơn giữ trạng thái `searching`/`confirmed` và tự thử điều phối lại mỗi lần poll `GET` (`retry_auto_dispatch=True`). | • Chuyển cơ chế thử lại từ passive-poll sang **Worker chủ động + Kafka Delayed Retry Topic** (thử lại theo chu kỳ 5s → 10s → 20s, mở rộng bán kính dần + đẩy **FCM Wakeup** đánh thức app tài xế đang chạy nền).<br>• Đặt timeout tối đa (ví dụ 3–5 phút tìm xe, thông báo khách trước khi hủy an toàn & hoàn tiền tự động). |
| **3** | **Giao dịch phân tán bị lệch giữa các service (Distributed Transaction / Dual-Write):** Đặt món/xe đã trừ ví hoặc cộng điểm Loyalty ở service này nhưng Kafka gửi event lỗi hoặc service kia sập giữa chừng. | • Hiện đã tách schema cô lập và xử lý exception khi gọi `InterServiceHttpClient` / `KafkaEventBus` để tránh lỗi lan truyền làm sập luồng chính. | • Áp dụng **Transactional Outbox Pattern + Debezium (CDC):** Ghi trạng thái nghiệp vụ và bản ghi `outbox_events` trong **cùng 1 ACID transaction của PostgreSQL**, rồi relay đẩy lên Kafka → bảo đảm *"At-least-once delivery"*, không bao giờ lệch DB và Kafka.<br>• Cài **Saga Pattern (Orchestration hoặc Choreography):** Nếu bước tạo đơn/tìm bếp fail sau khi đã trừ ví, tự phát event bù (**Compensating Transaction**) để `payment-service` hoàn tiền ví và `promo-service` trả lượt voucher. |
| **4** | **Dịch vụ bên thứ 3 chập chờn hoặc quá tải (OSRM routing, WeatherAPI, Nominatim, Gmail SMTP) & Frontend nuốt lỗi nghiệp vụ:** API ngoài treo làm tắc luôn worker backend, hoặc UI hiện sai trạng thái giả. | • `map-service` có fallback Haversine/landmark nội bộ khi OSRM/Nominatim lỗi.<br>• `WeatherAdvisoryService` cache Redis 30 phút theo ô lưới ~11 km giảm >95% lượt gọi WeatherAPI.<br>• Đã bật `strict: true` trên các lệnh đặt đơn/sửa menu (`ApiClient.js`) để HTTP 4xx không bị biến thành đơn giả. | • Đặt **Circuit Breaker chuẩn 3 trạng thái (`CLOSED → OPEN → HALF_OPEN`)** (ví dụ `pybreaker`) kèm **Timeout chặt** và **Bulkhead Isolation** tách thread/connection pool cho mỗi dịch vụ ngoài, tránh làm treo cả event loop FastAPI.<br>• Cấu hình **Kafka Dead-Letter Queue (DLQ)** cho các event gửi email/push lỗi nhiều lần để xử lý lại sau mà không chặn hàng đợi chính. |
| **5** | **Nút thắt cổ chai ở quy mô 10,000+ CCU & Đứt WebSocket khi scale ngang:** 1 node EC2 8 GB cạn connection Postgres, Kafka 1 partition nghẽn cổ chai, WebSocket mất đồng bộ khi nhiều container `ride-service` chạy song song. | • Giao diện đã có WebSocket kết hợp polling dự phòng 2.5s; 9 service thiết kế hoàn toàn **Stateless** (không lưu session phiên trong RAM FastAPI). | • **Compute & WebSocket:** Chuyển Docker Compose sang **Amazon ECS / EKS Auto Scaling** sau Application Load Balancer (ALB); gắn **Redis Pub/Sub** đồng bộ room WebSocket giữa các container (`khách ở Pod A ↔ tài xế ở Pod B`).<br>• **Database:** Tách PostgreSQL sang **Amazon RDS** (mỗi service/nhóm lớn 1 DB riêng) + **Read Replica** cho các query đọc thực đơn/lịch sử + **PgBouncer / RDS Proxy** gom connection.<br>• **Broker & Cache:** Nâng Kafka lên **Amazon MSK nhiều Broker & tăng Partition** (ví dụ 6–12 partition/topic cho consumer group đọc song song), nâng Redis lên **Amazon ElastiCache Cluster**. |
| **6** | **Truy vết lỗi chéo 9 service & Độ tin cậy quan sát (Observability / Alerting):** Khi khách báo lỗi không biết request bị nghẽn ở Gateway, `food-service`, `promo-service` hay Kafka. | • `services/common/observability/telemetry.py` đã tạo sẵn `X-Correlation-ID`, `ELKJsonLogFormatter` (log JSON chuẩn), và `/metrics` cho Prometheus + Grafana. | • Triển khai **OpenTelemetry Distributed Tracing** (gửi trace sang **Jaeger / Grafana Tempo**) để vẽ biểu đồ waterfall nhìn ngay từng mili-giây request đi qua service nào.<br>• Tách cụm **ELK / Grafana Loki** riêng để gom log tập trung theo `X-Correlation-ID`.<br>• Thêm **Prometheus Alertmanager** gửi cảnh báo tức thời về Slack/Telegram khi tỷ lệ 5xx > 1%, p95 latency > 1s, hoặc Kafka consumer lag tăng cao. |

### Lộ trình nâng cấp thực tế theo 3 giai đoạn (nếu triển khai doanh nghiệp)
1. **Giai đoạn 1 — Siết an toàn dữ liệu & lỗi mạng (Zero Data Loss):** Bổ sung `Idempotency-Key`, **Transactional Outbox + Saga hoàn tiền/hoàn voucher**, **Circuit Breaker + Kafka DLQ**.
2. **Giai đoạn 2 — Tách hạ tầng Managed Cloud:** Đưa DB ra **Amazon RDS (Read Replica + RDS Proxy)**, Redis lên **ElastiCache**, Kafka lên **Amazon MSK (multi-partition)**, chạy app trên **Amazon ECS + Redis Pub/Sub cho WebSocket**.
3. **Giai đoạn 3 — Quan sát toàn diện & Tích hợp đối tác thật:** Bật **OpenTelemetry + Loki/ELK + Alertmanager**, thay cổng mô phỏng bằng **VNPay/MoMo Sandbox thật** có webhook xác thực chữ ký HMAC, đồng thời hợp nhất thống kê doanh thu/ví từ sổ cái DB.

---

## 6. Bộ Câu Hỏi Phản Biện Face-to-Face Dự Kiến & Cách Trả Lời Ngắn Gọn

1. **"Vì sao dùng chung 1 container PostgreSQL cho 9 service? Vậy có phải SOA/Microservices giả không?"**
   - *Trả lời:* Trong code tách **8 schema hoàn toàn độc lập** (`DB_SCHEMA` riêng từng service) và tuyệt đối không `JOIN` chéo bảng — `map-service` chạy Redis Geo riêng. Đặt chung 1 engine Postgres để tối ưu RAM 8 GB trên EC2 demo; khi tách sang 8 instance **Amazon RDS** chỉ cần đổi chuỗi `DATABASE_URL` từng container mà không sửa dòng code nghiệp vụ nào.
2. **"Vì sao bỏ nút tài xế bấm nhận tay mà chuyển sang tự động điều phối, và nếu 2 khách cùng đặt 1 giây thì sao?"**
   - *Trả lời:* Thực tế bấm tay dễ tạo tình trạng kén cuốc (chỉ nhận cuốc xa/tiền cao) và cạnh tranh phản hồi chậm. `DriverAutoDispatcher` chấm điểm 4 yếu tố (`50%` khoảng cách, `25%` sao, `15%` rảnh, `10%` công bằng) và dùng khóa nguyên tử Redis `SET NX EX 5s` trên `driver_id`, nên request thứ 2 sẽ bỏ qua tài xế vừa bị khóa và tự nhảy xuống ứng viên xếp hạng kế tiếp.
3. **"Nếu tài xế bận không chạy được sau khi đã được hệ thống gán thì khách có bị hủy mất chuyến không?"**
   - *Trả lời:* Không. Với cuốc thường và đơn đồ ăn chưa lấy món, bấm từ chối sẽ kích hoạt `reject_and_reassign_driver`: đưa tài xế đó vào danh sách loại trừ tạm trên Redis (`TTL 900s`), nhả lock và chuyển ngay sang tài xế tối ưu thứ hai. Riêng chuyến đặt lịch `Ride Later`, tài xế phải xin nhượng (`handover_requested`) và chờ hệ thống/tài xế khác nhận thay.
4. **"Làm sao các bạn biết thay đổi ở `food-service` hay `App.jsx` không phá vỡ toàn bộ 9 service?"**
   - *Trả lời:* Nhờ 3 lớp kiểm chứng: `49` unit/domain test Python (chạy `pytest` / `unittest` kiểm tra state machine, pricing, weather cache, WebSocket menu-stock push, auto-dispatch, rejection reassign, admin RBAC & idempotency), script kiểm tra render `verify-build.js` (Headless browser 0 lỗi runtime), và **Newman chạy `37/37` request E2E** quét đủ 9 service qua domain thật `https://rideeat.lephuu.id.vn` chỉ mất ~`8.4` giây.
5. **"Trong hệ thống hiện tại, phần nào vẫn đang mô phỏng mà các bạn chưa làm thật?"**
   - *Trả lời trung thực:* Thanh toán **VNPay đã tích hợp Sandbox HMAC-SHA512 thật** (`create_vnpay_payment_url`, `vnpay-ipn`, `vnpay-return`), còn MoMo hiện đang mô phỏng qua `MoMoPaymentAdapter` trên ví nội bộ do chưa có merchant key sandbox doanh nghiệp; log JSON chuẩn ELK và `X-Correlation-ID` đã gắn sẵn ở `telemetry.py` nhưng chưa bật thêm cụm Elasticsearch/Jaeger lên EC2 8 GB để giữ ổn định cho 17 container; và một số thẻ KPI đầu ngày trên Dashboard khởi tạo giá trị mẫu ban đầu trước khi cộng dồn đơn mới.

---

## 7. Giải Thích Chi Tiết Toàn Bộ Công Nghệ Trong Hệ Thống

*(Phần tra cứu nhanh khi Giảng viên hỏi sâu: **"Công nghệ X này các bạn dùng để làm gì trong đồ án, cấu hình ở file nào và vì sao chọn nó?"**)*

### 7.1. Tầng Frontend & Thời Gian Thực Trình Duyệt (`web-admin/`)

| Công nghệ | Phiên bản / Thành phần | Vai trò cụ thể trong dự án & File chứng minh |
|---|---|---|
| **React 18** | `react@^18.2.0`, `react-dom@^18.2.0` | Xây dựng toàn bộ giao diện Super-App đa vai trò (**Khách hàng, Tài xế, Chủ quán, Admin Control Center**) dạng SPA (`web-admin/src/App.jsx`, `AdminControlCenter.jsx`, `CustomerHome3D.jsx`). Dùng **`sessionStorage`** lưu JWT riêng từng tab để mở song song 4 vai trò trên cùng trình duyệt mà không đè phiên đăng nhập (`ApiClient.js`). |
| **Vite** | `vite@^5.1.4`, `@vitejs/plugin-react` | Bundler phát triển siêu nhanh và đóng gói production bundle (`dist/`). Ở bản production (`Dockerfile.prod`), build tĩnh bằng `node:20-alpine` rồi phục vụ qua `nginx:1.25-alpine`, đặt `VITE_API_BASE_URL=""` để dùng **relative path** cùng origin qua Gateway. |
| **Styled Components & Motion** | `styled-components@^6.6.0`, `motion@^14.9.0`, `lucide-react@^1.61.0` | Thiết kế UI hiện đại, chuyển cảnh mượt 60fps (`MotionSwitch`, `ClickSpark`, `DynamicThemeBackground`, Dark/Light theme) và bộ icon chuẩn hóa. |
| **WebGL Custom Shader** | GLSL Canvas (`web-admin/src/components/Radar.jsx`) | Vẽ radar tìm tài xế và hiệu ứng trực quan GPU mượt mà không ngốn CPU khi đang tìm chuyến. |
| **Leaflet + OpenStreetMap** | `leaflet@1.9.4` (`web-admin/index.html`) | Hiển thị bản đồ tương tác, marker Khách/Tài xế/Quán ăn, vẽ tuyến đường polyline, định vị GPS thật (`navigator.geolocation`) và chấm chọn điểm trực tiếp trên bản đồ. |
| **WebSocket API & BroadcastChannel** | `wss://.../ws/rides/{id}`, `wss://.../ws/orders/menu-stock`, `BroadcastChannel` | Nhận vị trí tài xế, trạng thái chuyến/đơn hàng, và **đồng bộ Hết món / Mở bán tức thì** qua WebSocket Push (`0` polling thừa khi không đổi món). `ClientEventBus` (`BroadcastChannel`) đồng bộ tức thì giữa các tab cùng trình duyệt. |

### 7.2. Tầng Backend Microservices (`services/`)

| Công nghệ | Phiên bản / Thành phần | Vai trò cụ thể trong dự án & File chứng minh |
|---|---|---|
| **Python 3.11 + FastAPI** | `python:3.11-slim`, `fastapi>=0.110.0` | Framework chính cho toàn bộ **9 microservices** (`:8001`–`:8009`). Hỗ trợ lập trình bất đồng bộ `async/await` cho I/O-bound (DB, Redis, Kafka, HTTP ngoài), tự sinh tài liệu **OpenAPI / Swagger UI** (`/docs`) và tích hợp sẵn WebSocket endpoint. |
| **Uvicorn** | `uvicorn[standard]>=0.28.0` | ASGI Server chạy FastAPI hiệu năng cao trong từng container (`uvloop` + `httptools` + WebSocket support). |
| **Pydantic v2** | `pydantic>=2.6.0`, `pydantic-settings>=2.2.0` | Validate chặt chẽ mọi Request/Response Schema (`schemas.py`), đọc biến môi trường cấu hình (`services/common/config.py`), và chuẩn hóa **Shared Contracts & Event Envelopes** (`services/common/contracts/`). |
| **SQLAlchemy 2.0 Async** | `sqlalchemy>=2.0.28`, `asyncpg>=0.29.0`, `aiosqlite>=0.20.0` | ORM bất đồng bộ theo **Repository Pattern (`SqlAlchemyRepository`)** tại `services/common/domain/base_repository.py`. Dùng `asyncpg` kết nối PostgreSQL trong production, tự chuyển sang `aiosqlite` (SQLite in-memory) khi chạy unit test; hỗ trợ `atomic_debit()` / `atomic_consume()` cấp SQL chống âm ví/vượt voucher. |
| **HTTPX** | `httpx>=0.27.0` | Async HTTP Client bọc trong `InterServiceHttpClient` (`services/common/http_client.py`) cho giao tiếp REST đồng bộ nội bộ giữa các service (kèm tự truyền `X-Correlation-ID`) và gọi API ngoài (OSRM, Nominatim, WeatherAPI, Gemini). |

### 7.3. Tầng Dữ Liệu, Cache & Hàng Đợi Sự Kiện (`docker-compose.yml`)

| Công nghệ | Image / Thư viện | Vai trò cụ thể trong dự án & File chứng minh |
|---|---|---|
| **PostgreSQL 15** | `postgres:15-alpine` (`monitoring/init-db.sql`) | CSDL quan hệ chính, áp dụng mô hình **Schema-per-Service** tách thành **8 schema độc lập** (`auth_schema`, `user_schema`, `ride_schema`, `food_schema`, `payment_schema`, `rating_schema`, `promo_schema`, `notification_schema`). Không `JOIN` chéo schema để đảm bảo ranh giới SOA. |
| **Redis 7** | `redis:7-alpine` (`--appendonly yes`), `redis>=5.0.0` | Đảm nhiệm **5 vai trò cốt lõi** (`services/common/cache/redis_client.py`):<br>1. **Redis Geo (`GEOADD`/`GEORADIUS`):** Lập chỉ mục tọa độ tài xế thời gian thực (`map-service`) và tìm kiếm theo 4 nấc bán kính `3 → 5 → 10 → 25 km`.<br>2. **Distributed Lock (`SET NX EX 5`):** Khóa nguyên tử `driver_id` khi điều phối (`DriverAutoDispatcher`), ngăn 2 khách đặt trùng 1 tài xế.<br>3. **Rejection Exclusion Cache (`TTL 900s`):** Loại trừ tạm tài xế vừa từ chối để tự động chuyển sang tài xế tối ưu kế tiếp.<br>4. **Data & Menu Cache:** Cache thực đơn **Cache-First** (`food:menu:{id}`, TTL `600s` — 0 query DB khi cache hit), giỏ hàng (`TTL 30m`), và thời tiết diện rộng (`rideeat:weather:v2:wide:...`, TTL `1800s`).<br>5. **In-Memory Fallback:** Tự động fallback vào bộ nhớ tiến trình khi chạy test cục bộ không có Redis server. |
| **Apache Kafka 3.6 (KRaft)** | `bitnamilegacy/kafka:3.6`, `aiokafka>=0.10.0` | Event Bus bất đồng bộ chạy chế độ **KRaft** (không cần ZooKeeper, giảm RAM trên EC2). Phát & tiêu thụ sự kiện qua 9 topic domain (`ride.events`, `food.events`, `payment.events`, v.v.) để tách rời nghiệp vụ đặt đơn với gửi thông báo, cập nhật điểm Loyalty và log thống kê (`services/common/messaging/`). |

### 7.4. Tầng Gateway, Cloud Hạ Tầng & Bảo Mật (`nginx/`, `docker-compose.domain.yml`)

| Công nghệ | Thành phần / File | Vai trò cụ thể trong dự án & File chứng minh |
|---|---|---|
| **Nginx 1.25 (API Gateway)** | `nginx:1.25-alpine` (`nginx/nginx.conf`) | Cổng vào duy nhất `:8080`: điều hướng `/api/*` tới 9 microservice, proxy WebSocket `/ws/rides`, `/ws/orders` (bao gồm `/ws/orders/menu-stock`), `/ws/notifications`; bật **Rate Limiting** (`auth_limit: 10r/s`, `api_limit: 50r/s`); và cấu hình `resolver 127.0.0.11 valid=5s` để tự phân giải lại IP Docker khi rebuild từng container, triệt tiêu `502 Bad Gateway`. |
| **Docker & Docker Compose** | `docker-compose.yml`, `docker-compose.domain.yml` | Đóng gói và điều phối **17 container** (9 microservices, PostgreSQL, Redis, Kafka, Nginx Gateway, Web Admin, Prometheus, Grafana, Cloudflared) trên cùng mạng nội bộ `rideeat-net` có `healthcheck` khởi động theo thứ tự phụ thuộc. |
| **AWS EC2 (`ap-southeast-1`)** | `m7i-flex.large` (`13.212.222.232`, Singapore) | Máy chủ Cloud chạy thật 24/7 cho toàn bộ cụm 17 container, đặt tại Singapore để độ trễ về Việt Nam thấp (`~48–150 ms`). |
| **Cloudflare Tunnel** | `cloudflare/cloudflared:latest` (`rideeat-cloudflared`) | Tạo đường hầm mã hóa outbound từ EC2 ra Cloudflare Edge, cấp HTTPS chuẩn xanh cho `https://rideeat.lephuu.id.vn` và `https://grafana.lephuu.id.vn` mà **không cần mở port công khai** của DB, Kafka hay các microservice nội bộ trên AWS Security Group. |
| **JWT + PBKDF2 + RBAC** | `services/common/security/firebase_auth.py`, `auth-service` | Phát hành Access/Refresh Token ký **`HMAC-SHA256`**, băm mật khẩu bằng **PBKDF2-HMAC-SHA256**, và ép kiểm tra vai trò **`RequireRole`** (`CUSTOMER`, `DRIVER`, `RESTAURANT`, `ADMIN`) trên mọi endpoint bảo vệ. |
| **Firebase Authentication** | `firebase@^13.1.0`, `firebase-admin>=6.5.0` | Hỗ trợ **Google OAuth** ở tab Khách hàng; backend verify Google/Firebase ID Token qua Firebase Admin SDK (`config/firebase/serviceAccountKey.json`) và khóa chặt `HTTP 403` không cho Tài xế/Quán/Admin đăng nhập bằng Google. |

### 7.5. Tích Hợp Dịch Vụ Bên Thứ Ba & AI

| Dịch vụ / API | Vị trí sử dụng | Vai trò & Cơ chế bảo vệ |
|---|---|---|
| **OSRM** (`router.project-osrm.org`) | `services/map-service/app/adapters.py`, `ApiClient.js` | Tính khoảng cách đường bộ thực tế, thời gian dự kiến (ETA) và vẽ polyline tọa độ đường đi; tự động fallback về công thức **Haversine + hệ số đường đô thị** nếu API ngoài chậm/lỗi. |
| **Nominatim OpenStreetMap** | `services/map-service/app/adapters.py`, `ApiClient.js` | Tìm kiếm địa danh Việt Nam (autocomplete địa chỉ) và chuyển ngược tọa độ GPS thành tên đường (*Reverse Geocoding*). |
| **WeatherAPI.com** | `services/ride-service/app/weather_service.py` | Lấy dữ liệu thời tiết thực tại điểm đón theo ô lưới `~11 km`, cache Redis `30 phút`, chỉ áp hệ số mưa (`x1.25`) khi **lượng mưa đo được `>= 0.3 mm`** hoặc mã mưa thực (loại bỏ các cảnh báo phỏng đoán *"gần đây / lác đác"*). |
| **Google Gemini API** | `food-service/app/ai_recommender.py`, `ride-service/app/ai_assistant.py`, `App.jsx` | Gợi ý món ăn thông minh theo tâm trạng/thời tiết/ngân sách, hỗ trợ chatbot AI tư vấn đặt xe & giải đáp nhanh (có fallback thông minh khi chưa cấu hình API key). |
| **Cloudinary** | `web-admin/src/services/cloudStorage.js` | Upload và lưu trữ CDN ảnh đại diện người dùng, ảnh món ăn mới do Chủ quán tải lên. |
| **Gmail SMTP & VNPay Adapter** | `auth-service`, `notification-service`, `payment-service` | Gửi email OTP khôi phục mật khẩu/thông báo đơn qua `smtp.gmail.com:587`; đóng gói cổng thanh toán qua **Adapter Pattern** (`VNPayPaymentAdapter`, `MoMoPaymentAdapter`) và sinh chuỗi QR cho chuyến xe. |

### 7.6. Giám Sát, Kiểm Thử & Tự Động Hóa (`monitoring/`, `tests/`, `postman/`)

| Công nghệ | Thành phần / File | Vai trò cụ thể trong dự án & File chứng minh |
|---|---|---|
| **Prometheus + Grafana** | `prom/prometheus:v2.48.0`, `grafana/grafana:10.2.2`, `telemetry.py` | `ObservabilityManager` (`services/common/observability/telemetry.py`) phơi `/metrics` trên cả 9 service; Prometheus scrape mỗi `10s`; Grafana vẽ dashboard RPS, p95 latency, tỷ lệ lỗi HTTP và sự kiện Kafka tại `https://grafana.lephuu.id.vn`. Hỗ trợ sẵn `X-Correlation-ID` và `ELKJsonLogFormatter`. |
| **Python `unittest` & `flake8`** | `tests/test_*.py` (`76` tests) | Kiểm thử tự động toàn bộ Domain Invariants, OOP Patterns, State Machine, RBAC, Driver Auto-Dispatcher, Weather Cache, Automatic Peak Hour và WebSocket Menu-Stock Push. |
| **Postman + Newman CLI** | `postman/rideeat-collection.json`, `environment.domain.json` | Chạy bộ kiểm thử tích hợp E2E **`37` requests / `39` assertions** xuyên suốt cả 9 microservice trên domain thật AWS chỉ trong `~8–9` giây. |
| **Puppeteer** | `puppeteer@^25.16.0` (`web-admin/verify-build.js`) | Khởi động Chromium headless kiểm tra production bundle (`dist/`), xác nhận trang render đầy đủ DOM và `0` lỗi runtime JS sau mỗi lần `npm run build`. |
| **GitHub Actions** | `.github/workflows/main.yml` | Pipeline CI/CD tự động chạy `flake8`, kiểm tra OOP core tests, validate `docker compose config` và build React mỗi khi push lên `main`. |
| **Graphify** | `graphify-out/graph.html`, `GRAPH_REPORT.md` | Sinh đồ thị tri thức từ toàn bộ mã nguồn & tài liệu (`2,927 nodes · 5,885 edges · 0 import cycles`) để kiểm toán phụ thuộc kiến trúc và trình bày trực quan với Giảng viên. |

---

## 8. Giải Thích Chuyên Sâu Phục Vụ Phản Biện: AWS Managed (ECS/RDS/MSK), Rate Limit & Grafana

### 8.1. Amazon ECS, Amazon RDS và Amazon MSK (Lộ trình mở rộng Cloud Production)

Hiện tại đồ án đang chạy toàn bộ **17 container trên 1 node AWS EC2 (`docker-compose.yml`)** để tối ưu chi phí và RAM demo. Khi mở rộng tải lớn (ví dụ 10.000+ CCU), hệ thống chuyển từ self-hosted trên 1 EC2 sang bộ **AWS Managed Services**:

| Thành phần hiện tại (1 EC2 Node) | Dịch vụ AWS Managed tương ứng | Vai trò & Lý do chuyển đổi khi scale | Mức độ sẵn sàng trong code RideEat |
|---|---|---|---|
| Docker Compose chạy 9 container FastAPI | **Amazon ECS** *(Elastic Container Service — kèm Fargate & ALB)* | Tự động điều phối và **Auto Scaling ngang** số lượng container/task theo CPU/RAM/request (ví dụ nhân đôi riêng `ride-service` hoặc `map-service` giờ cao điểm) mà không cần tự quản trị server từng node. | 9 service đã thiết kế **Stateless** (không giữ session trong RAM FastAPI). Khi scale nhiều container cho `ride-service`/`food-service`, chỉ cần thêm **Redis Pub/Sub** để đồng bộ room WebSocket giữa các container. |
| 1 engine PostgreSQL 15 chứa 8 schema logic | **Amazon RDS** *(Relational Database Service for PostgreSQL)* | AWS tự quản trị backup, Multi-AZ failover, vá lỗi, tạo **Read Replica** (tách tải đọc menu/lịch sử) và gắn **RDS Proxy / PgBouncer** để không bị cạn connection khi nhiều container kết nối. | Code đã tách sẵn **8 schema độc lập (`DB_SCHEMA`)** và không `JOIN` chéo bảng. Khi tách sang 8 instance RDS riêng theo chuẩn Database-per-Service, chỉ cần đổi biến môi trường `DATABASE_URL` từng service. |
| 1 container Apache Kafka KRaft (:9092) | **Amazon MSK** *(Managed Streaming for Apache Kafka)* | Cụm Kafka nhiều Broker đa AZ có HA, **tăng số Partition** cho các topic nóng (`ride.created`, `ride.completed`, `order.*`) để nhiều consumer chạy song song mà không bị nghẽn cổ chai. | Đã dùng chuẩn Kafka producer/consumer + `event_id` idempotent guard trong `payment-service` và `notification-service`, chuyển endpoint broker sang MSK không phải viết lại logic nghiệp vụ. |

*(Ngoài ra còn có **Amazon ElastiCache** tương ứng với việc nâng cấp container Redis 7 lên Redis Cluster quản trị tự động.)*

### 8.2. Rate Limiting & Dynamic DNS Resolver trong Nginx API Gateway (`nginx/nginx.conf`)

1. **Định nghĩa vùng giới hạn (Token Bucket / Leaky Bucket theo IP):**
   - `limit_req_zone $binary_remote_addr zone=auth_limit:10m rate=10r/s;`
     - Định danh theo **IP client** (`$binary_remote_addr`), cấp **10 MB RAM** lưu trạng thái (~160.000 địa chỉ IP).
     - Tốc độ trung bình cho phép: **10 req/s** áp dụng cho `/api/auth` — chống brute-force mật khẩu, spam OTP/đăng ký.
   - `limit_req_zone $binary_remote_addr zone=api_limit:20m rate=50r/s;`
     - Cấp **20 MB RAM**, tốc độ **50 req/s** cho các API nghiệp vụ còn lại (`/api/users`, `/api/rides`, `/api/food`, `/api/map`, `/api/payments`, `/api/ratings`, `/api/promos`, `/api/notifications`).
2. **Ý nghĩa `burst=... nodelay`:**
   - `/api/auth`: `burst=20 nodelay` | `/api/payments`, `/api/ratings`, `/api/promos`: `burst=30 nodelay` | `/api/users`, `/api/rides`, `/api/food`, `/api/notifications`: `burst=40 nodelay` | `/api/map`: `burst=60 nodelay`.
   - `burst=N` là **hàng đợi đệm** cho phép client tải trang hoặc gửi cụm request đồng thời vượt ngưỡng `rate` tức thời (tối đa `N` request).
   - `nodelay` giúp các request trong `burst` được **xử lý ngay lập tức** không bị làm trễ nhân tạo; nếu vượt quá `rate + burst` (spam tool/DDoS), Nginx **chặn ngay ở tầng Gateway** (trả `HTTP 503` mặc định) trước khi chạm tới FastAPI hoặc PostgreSQL.
   - Các route WebSocket (`/ws/*`) và Frontend SPA (`/`) không đặt `limit_req` để tránh ngắt kết nối realtime hoặc tải tĩnh bundle React.
3. **Cơ chế `resolver 127.0.0.11 valid=5s ipv6=off` + biến `$*_upstream`:**
   - Mặc định Nginx chỉ phân giải DNS tên container (`ride-service`) **1 lần lúc khởi động** và giữ IP đó mãi. Khi rebuild/restart riêng 1 container, Docker cấp IP nội bộ mới → Nginx gửi nhầm vào IP cũ và chết `502 Bad Gateway`.
   - Nhờ dùng biến `set $ride_upstream http://ride-service:8003; proxy_pass $ride_upstream;` kết hợp `resolver 127.0.0.11 valid=5s` (DNS nội bộ của Docker), Nginx tự hỏi lại IP mới sau tối đa **5 giây**, tránh chết `502`.

### 8.3. Giải Thích 5 Biểu Đồ Trên Grafana (`grafana.lephuu.id.vn`)

Dashboard đọc cấu hình từ `monitoring/grafana-dashboard.json`, truy vấn Prometheus (`monitoring/prometheus.yml` scrape `/metrics` của cả **9 service mỗi 10 giây**, do `ObservabilityManager` trong `services/common/observability/telemetry.py` cung cấp):

1. **Microservice Availability (9 Bounded Contexts)** — *`stat` panel*
   - **PromQL:** `up{job=~"auth-service|user-service|...|notification-service"}`
   - **Ý nghĩa:** Hiển thị trạng thái sống/chết của từng service (`1 = HEALTHY` xanh, `0 = DOWN` đỏ). Nếu bất kỳ container nào sập hoặc treo không trả `/metrics`, ô tương ứng chuyển đỏ ngay lập tức.
2. **HTTP Request Rate per Microservice (`req/s`)** — *`timeseries` panel*
   - **PromQL:** `sum(rate(http_requests_total[1m])) by (service)`
   - **Ý nghĩa:** Đo lưu lượng HTTP request mỗi giây đi vào từng service (cửa sổ trượt 1 phút). Lúc hệ thống rảnh vẫn giữ mức nền ~`0.1 req/s` do Docker healthcheck gọi định kỳ (~1 request/10s) đi qua `telemetry_middleware`; khi demo đặt xe/đặt món, đường tương ứng sẽ tăng vọt.
3. **P95 Latency Across SOA Services (`ms`)** — *`timeseries` panel*
   - **PromQL:** `histogram_quantile(0.95, sum(rate(http_request_duration_seconds_bucket[5m])) by (le, service)) * 1000`
   - **Ý nghĩa:** Đo **độ trễ bách phân vị thứ 95 (P95)** — 95% request phản hồi nhanh hơn mức này (tính bằng ms), chuẩn xác hơn trung bình cộng để phát hiện điểm nghẽn. Vì bucket nhỏ nhất trong `telemetry.py` là `0.01s` (`10 ms`), khi mọi request xử lý `< 10 ms`, Prometheus nội suy ra ~`9.5 ms`.
4. **Active Ride & Food Orders by State** — *`barchart` panel*
   - **PromQL trên Grafana:** `sum(rideeat_active_orders_total) by (domain, state)`
   - **Ý nghĩa & cách triển khai:** Trong `services/common/observability/telemetry.py`, metric `rideeat_active_orders_total` được xuất dưới dạng Prometheus Gauge gắn đầy đủ label `service`, `domain` (`ride` / `food`) và `state` (`searching`, `accepted`, `in_progress`, `pending`, `confirmed`, `preparing`, `delivering`, `completed`, `cancelled`), cập nhật trực tiếp qua `record_order_state_transition(...)` trong `ride-service` và `food-service` mỗi khi tạo đơn hoặc chuyển trạng thái FSM. Ở môi trường scale nhiều instance có thể bổ sung job đồng bộ định kỳ từ DB (`COUNT(*) GROUP BY status`) để giữ số tuyệt đối khi khởi động lại pod.
5. **Kafka Domain Events Published / Consumed** — *`timeseries` panel*
   - **PromQL:** `sum(rate(kafka_events_published_total[1m])) by (topic)`
   - **Ý nghĩa:** Theo dõi tốc độ phát sự kiện bất đồng bộ (`events/s`) lên Apache Kafka theo từng `topic` (`ride.created`, `ride.completed`, `order.created`, `payment.success` thông qua `record_kafka_event_published(topic)`). Khi không có giao dịch mới trong 1 phút gần nhất, giá trị giữ ở mức `0`.

