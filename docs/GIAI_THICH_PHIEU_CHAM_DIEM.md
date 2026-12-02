# Giải Thích Chi Tiết Phiếu Chấm Điểm Cuối Kỳ — Môn Kiến Trúc Hướng Dịch Vụ (504070)

Tài liệu này giải thích rõ ý nghĩa từng mục trong **Phiếu Chấm Điểm Cuối Kỳ (HK1/2026-2027)** của Khoa CNTT – ĐH Tôn Đức Thắng, đồng thời **đối chiếu trực tiếp với các bằng chứng thực tế trong dự án RideEat SOA** để nhóm sử dụng khi hoàn thiện hồ sơ và bảo vệ trước hội đồng.

---

## 1. Giải thích Mục II: 9 Tiêu chí đánh giá (Tổng 10.0 điểm)

### Tiêu chí 1: Phân tích và thiết kế hệ thống (1.5 điểm)
> **Yêu cầu gốc:** *"Xác định yêu cầu và xây dựng Use Case phù hợp; thiết kế cơ sở dữ liệu (ERD, bảng, quan hệ) hợp lý, nhất quán với nghiệp vụ và kiến trúc hệ thống."*

- **Giảng viên chấm gì?**
  1. Xác định đúng bài toán, các tác nhân (Actor: Khách hàng, Tài xế, Quán ăn, Quản trị viên) và phạm vi nghiệp vụ (Đặt xe công nghệ + Giao đồ ăn + Ví điện tử + Khuyến mãi + Đánh giá + Thông báo).
  2. Có **Use Case tổng quát** và **Use Case chi tiết** cho từng nhóm nghiệp vụ, không bị thiếu luồng chính hoặc sai vai trò.
  3. **Thiết kế CSDL (ERD)** thể hiện đúng các thực thể, khóa chính/ngoại, kiểu quan hệ (1-1, 1-n, n-n) và đặc biệt phải **nhất quán với kiến trúc Microservices** (phân tách schema/CSDL theo từng miền nghiệp vụ thay vì gộp chung một cục không ranh giới).
- **Minh chứng của RideEat SOA:**
  - Use Case tổng quát & chi tiết: `docs/diagrams/usecase-overview.png` (`.html`), `docs/diagrams/usecase-detail.png` (`.html`).
  - Thiết kế ERD truyền thống & ERD tách theo SOA (Database-per-Service — 15 bảng SQL + Redis 7): `docs/diagrams/erd-regular.png`, `docs/diagrams/erd-soa.png`, mã nguồn sơ đồ tại `docs/diagrams/source-plantuml-mermaid-dbml.md`.
  - Bộ sơ đồ Kiến trúc, Giao tiếp 9 Microservices, Sequence (3 luồng), State Machine (4 FSM), Class Diagram Backend OOP & Workflow: `docs/diagrams/rideeat-architecture.png`, `service-communication.png`, `sequence-*.png`, `state-machines.png`, `class-diagram-backend.png`, `rideeat-workflow.png`.
  - Tài liệu giải thích chi tiết từng lược đồ & đối chiếu mã nguồn: `docs/GIAI_THICH_CHI_TIET_SO_DO.md`.

---

### Tiêu chí 2: Kiến trúc Microservices (1.5 điểm)
> **Yêu cầu gốc:** *"Phân chia các service hợp lý; xác định rõ trách nhiệm, kiến trúc tổng thể và cách giao tiếp giữa các service."*

- **Giảng viên chấm gì?**
  1. Chia service theo **Bounded Context (Domain-Driven Design)** hợp lý — mỗi service chỉ làm 1 trách nhiệm rõ ràng, không phải 1 app Monolith gắn thêm 1-2 service phụ cho có.
  2. Có **API Gateway** làm điểm vào duy nhất thay vì frontend gọi thẳng lộn xộn vào 9 port.
  3. Giải thích được **tại sao** tách như vậy và các service **giao tiếp bằng cách nào** (đồng bộ vs bất đồng bộ).
- **Minh chứng của RideEat SOA (9 Microservices + 1 API Gateway):**
  1. `auth-service` (`:8001`): Đăng ký, đăng nhập, cấp/refresh JWT, xác thực Firebase/Google OAuth.
  2. `user-service` (`:8002`): Quản lý hồ sơ người dùng, hồ sơ & trạng thái trực tuyến/loại xe tài xế (`motorbike`, `car4`, `car7`).
  3. `ride-service` (`:8003`): Ước tính giá cước (Strategy Pattern + Surge Pricing), đặt xe, điều phối nhận/bắt đầu/hoàn thành/hủy cuốc, chat & chia sẻ hành trình.
  4. `food-service` (`:8004`): Danh mục quán ăn, thực đơn 30+ món, tìm quán theo khoảng cách Haversine (`max_distance_km`), luồng đơn hàng 3 bên (Khách – Tài xế – Quán), gợi ý món AI (`ai_recommender.py`).
  5. `map-service` (`:8005`): Geocoding, định tuyến/khoảng cách/ETA, lưu & tìm tài xế xung quanh theo bán kính bằng Redis + Haversine.
  6. `payment-service` (`:8006`): Quản lý ví điện tử nội bộ, nạp/trừ tiền và tích hợp cổng thanh toán VNPay.
  7. `rating-service` (`:8007`): Đánh giá sao, bình luận và thống kê điểm uy tín tài xế/quán ăn.
  8. `promo-service` (`:8008`): Quản lý mã giảm giá, kiểm tra điều kiện & tính chiết khấu, tích điểm thành viên.
  9. `notification-service` (`:8009`): Nhận sự kiện nghiệp vụ và đẩy thông báo đa kênh + WebSocket real-time.
  - Tài liệu kiến trúc chi tiết: `docs/OOP_SOA_ARCHITECTURE.md` và `nginx/nginx.conf`.

---

### Tiêu chí 3: Chức năng và nghiệp vụ (1.5 điểm)
> **Yêu cầu gốc:** *"Hiện thực đầy đủ các chức năng theo yêu cầu; xử lý nghiệp vụ chính xác; các service hoạt động và phối hợp đúng."*

- **Giảng viên chấm gì?**
  1. Chức năng chạy thật (end-to-end), không phải giao diện tĩnh hay mock dữ liệu giả.
  2. Ràng buộc nghiệp vụ chặt chẽ (**State Machine** và **Business Invariants**):
     - Đơn/cuốc phải đi đúng vòng đời trạng thái (`pending -> accepted -> confirmed/preparing -> delivering -> completed`), không thể nhảy cóc hoặc hủy sai thời điểm.
     - Số dư ví không âm, mã giảm giá có điều kiện tối thiểu, phân quyền đúng loại xe.
  3. Các service phối hợp ăn khớp khi chạy 1 luồng đầy đủ.
- **Minh chứng của RideEat SOA:**
  - **Luồng Đặt xe (`ride-service` + `map-service` + `promo-service` + `payment-service` + `notification-service`)**: Ước tính giá đa loại xe -> Đặt cuốc -> Tài xế phù hợp loại xe nhận cuốc (tài xế xe máy bị chặn `403` nhận cuốc ô tô và ngược lại) -> Nhập OTP/QR bắt đầu -> Hoàn thành -> Thanh toán & Đánh giá.
  - **Luồng Đặt đồ ăn 3 vai trò (`food-service` + `payment-service` + `promo-service` + `notification-service`)**: Tìm quán theo bán kính km Haversine -> Tạo đơn -> Tài xế xe máy nhận giao (tài xế ô tô bị chặn `403` nhận đơn đồ ăn) -> Quán xác nhận & chế biến -> Giao hàng -> Hoàn tất.
  - Khách chỉ được hủy đơn đồ ăn khi đang ở trạng thái chưa có người nhận/chế biến; State Machine kiểm soát lỗi qua `InvalidStateTransitionException` (`409 Conflict`).

---

### Tiêu chí 4: Giao tiếp và tích hợp dịch vụ (1.0 điểm)
> **Yêu cầu gốc:** *"Triển khai REST API; giao tiếp giữa các service; tích hợp dịch vụ bên ngoài (nếu có); xử lý lỗi phù hợp."*

- **Giảng viên chấm gì?**
  1. Thiết kế **REST API** chuẩn mực (HTTP method đúng ngữ nghĩa, status code rõ ràng, Pydantic validation, Swagger `/docs`).
  2. Giao tiếp liên service thực sự cả **Đồng bộ** lẫn **Bất đồng bộ**.
  3. Tích hợp dịch vụ bên ngoài (External APIs) có lớp bọc/fallback khi API ngoài chậm hoặc lỗi.
  4. Cơ chế **xử lý lỗi thống nhất** (không để sập 500 Internal Server Error bừa bãi).
- **Minh chứng của RideEat SOA:**
  - **REST API Gateway**: `nginx/nginx.conf` định tuyến `/api/auth`, `/api/users`, `/api/rides`, `/api/food`, `/api/map`, `/api/payments`, `/api/ratings`, `/api/promos`, `/api/notifications` + WebSocket (`/ws/rides`, `/ws/orders`, `/ws/notifications`).
  - **Giao tiếp đồng bộ (HTTP/REST nội bộ)**: `services/common/http_client.py` (`InterServiceHttpClient`) tự động lan truyền header `X-Correlation-ID` để truy vết xuyên suốt nhiều service.
  - **Giao tiếp bất đồng bộ (Event-Driven / Kafka)**: `services/common/messaging/kafka_bus.py` (`KafkaEventBus`) và schema sự kiện chuẩn hóa trong `services/common/contracts/events.py` (`RideRequestedEventPayload`, `RideMatchedEventPayload`, `RideStatusChangedEventPayload`, `FoodOrderPlacedEventPayload`, `PaymentCompletedEventPayload`, `DriverLocationUpdateEventPayload`).
  - **Cache / Geo-Spatial tốc độ cao (Redis)**: `services/common/cache/redis_client.py` (`RedisManager` + `haversine_km`).
  - **Tích hợp dịch vụ bên ngoài (Adapter / Strategy Pattern + Fallback)**:
    - Bản đồ & định tuyến: **Nominatim** & **OSRM** trong `services/map-service/app/adapters.py` (kèm fallback Haversine/landmark nếu API công cộng lỗi).
    - Thanh toán: **VNPay Sandbox** trong `services/payment-service/app/payment_strategy.py` (`VNPayPaymentAdapter`) và `services/payment-service/app/service.py` (HMAC-SHA512 IPN).
    - Xác thực & Media & AI: **Firebase Auth** (`services/common/security/firebase_auth.py`), **Cloudinary** (upload ảnh phía frontend `web-admin`), và **AI Recommender** (`services/food-service/app/ai_recommender.py`).
  - **Xử lý lỗi chuẩn hóa (OOP Exception Hierarchy)**: `services/common/exceptions.py` với lớp gốc `DomainException` và các lớp con `EntityNotFoundException` (404), `InvalidStateTransitionException` (409), `BusinessRuleViolationException` (422), `InsufficientBalanceException` (422), `ForbiddenAccessException` (403), `UnauthorizedAccessException` (401), `ExternalServiceException`.

---

### Tiêu chí 5: Quản lý dữ liệu và bảo mật (1.0 điểm)
> **Yêu cầu gốc:** *"Quản lý dữ liệu phù hợp với kiến trúc Microservices; có cơ chế xác thực, phân quyền và bảo vệ API theo yêu cầu."*

- **Giảng viên chấm gì?**
  1. **Quản lý dữ liệu theo nguyên tắc Database-per-Service**: Không để service này chọc `JOIN` trực tiếp vào bảng dữ liệu nội bộ của service khác.
  2. **Xác thực (Authentication)**: Có cơ chế token (JWT / OAuth / Firebase), mật khẩu được hash an toàn (không lưu plaintext), có refresh token & kiểm tra chữ ký/hạn token.
  3. **Phân quyền (Authorization - RBAC)**: Phân rõ quyền theo vai trò (`customer`, `driver`, `restaurant`, `admin`) và chặn truy cập trái phép (`401` / `403`).
  4. **Bảo vệ API**: Rate limiting / chống spam / bảo vệ endpoint nhạy cảm.
- **Minh chứng của RideEat SOA:**
  - **Cô lập dữ liệu (Logical Database-per-Service)**: `monitoring/init-db.sql` khởi tạo 9 PostgreSQL schema tách biệt hoàn toàn (`auth_schema`, `user_schema`, `ride_schema`, `food_schema`, `map_schema`, `payment_schema`, `rating_schema`, `promo_schema`, `notification_schema` — trong đó 8 schema lưu 15 bảng SQL, còn `map_schema` làm placeholder vì `map-service` lưu tọa độ thời gian thực trên Redis Geo). Dữ liệu chia sẻ giữa các service chỉ qua REST DTO hoặc Kafka Event.
  - **Xác thực & RBAC**: `services/common/security/firebase_auth.py` xác thực JWT + Firebase Admin SDK, định nghĩa `UserRole` (`customer`, `driver`, `restaurant`, `admin`), guard `RequireRole(...)`, đồng thời kiểm tra **phân quyền theo phương tiện** (`normalize_vehicle_category`: xe máy vs ô tô 4/7 chỗ).
  - **Bảo vệ tại API Gateway**: `nginx/nginx.conf` cấu hình `limit_req_zone` chống DDoS/brute-force (`auth_limit`: `10r/s` cho `/api/auth`, `api_limit`: `50r/s` cho các API nghiệp vụ) và không mở thẳng port nội bộ ra Internet khi chạy qua Cloudflare Tunnel.

---

### Tiêu chí 6: Đóng gói và triển khai (1.0 điểm)
> **Yêu cầu gốc:** *"Sử dụng Docker và Docker Compose để đóng gói, cấu hình và triển khai các service; hệ thống khởi chạy ổn định và có thể truy cập từ Internet thông qua ngrok hoặc giải pháp tương đương."*

- **Giảng viên chấm gì?**
  1. Mỗi microservice có `Dockerfile` riêng, cấu hình môi trường qua `.env` (`.env.example`), khởi động đồng bộ toàn bộ hệ thống bằng `docker compose`.
  2. Thứ tự phụ thuộc (`depends_on`, `healthcheck`) giúp DB/Redis/Kafka sẵn sàng trước khi app chạy, hệ thống chạy ổn định không crash vòng lặp.
  3. Có giải pháp đưa hệ thống lên Internet thực tế để mọi người (kể cả giảng viên mở điện thoại/laptop riêng) truy cập được qua HTTPS.
- **Minh chứng của RideEat SOA:**
  - Toàn bộ 9 service + `web-admin` đều có `Dockerfile` riêng (`web-admin/Dockerfile.prod` tối ưu Nginx static SPA cho production).
  - Đóng gói hoàn chỉnh bằng `docker-compose.yml` (17 container khi bật đủ stack) và `docker-compose.domain.yml` cho môi trường tên miền thật trên AWS EC2.
  - Truy cập Internet bảo mật qua **Cloudflare Tunnel (`cloudflared`)** với tên miền HTTPS thật:
    - Ứng dụng & API Gateway: `https://rideeat.lephuu.id.vn`
    - Giám sát Grafana: `https://grafana.lephuu.id.vn`
  - Vẫn giữ profile dự phòng `ngrok` (`scripts/start_ngrok.ps1`) nếu cần chạy demo local nhanh. Chi tiết xem tại `docs/DEPLOY_REAL_DOMAIN.md`.

---

### Tiêu chí 7: Giám sát hệ thống (1.0 điểm)
> **Yêu cầu gốc:** *"Tích hợp Prometheus để thu thập metrics; xây dựng Grafana Dashboard để giám sát hoạt động của các service."*

- **Giảng viên chấm gì?**
  1. Mỗi service đều expose endpoint `/metrics` theo chuẩn Prometheus (không chỉ chạy mỗi container Prometheus rỗng không có target).
  2. Prometheus scrape thành công đủ các service (`UP`).
  3. Grafana kết nối nguồn dữ liệu Prometheus và có **Dashboard trực quan, có ý nghĩa vận hành** (request rate, latency, error rate, trạng thái UP/DOWN của từng service, event Kafka...).
- **Minh chứng của RideEat SOA:**
  - Lớp telemetry dùng chung tại `services/common/observability/telemetry.py` (`ObservabilityManager`, `ELKJsonLogFormatter`):
    - Gắn middleware đo thời gian phản hồi từng request, đếm `http_requests_total`, `http_errors_total`, `http_request_duration_ms_avg`, histogram latency buckets (`_LATENCY_BUCKETS_SEC`), counter Kafka event theo topic (`_kafka_events_by_topic`), và trả header `X-Correlation-ID`, `X-Response-Time-Ms`.
    - Log JSON chuẩn hóa phục vụ thu thập log tập trung.
  - `monitoring/prometheus.yml`: Cấu hình scrape `/metrics` định kỳ 10s cho **tất cả 9 microservices** (`auth-service:8001` đến `notification-service:8009`).
  - `monitoring/grafana-dashboard.json`: Dashboard **"RideEat SOA - Enterprise Observability Dashboard"** gồm các panel:
    - *Microservice Availability (9 Bounded Contexts)*
    - *HTTP Request Rate per Microservice (req/s)*
    - *P95 Latency Across SOA Services (ms)*
    - *Active Ride & Food Orders by State*
    - *Kafka Domain Events Published / Consumed*

---

### Tiêu chí 8: Kiểm thử và chất lượng mã nguồn (0.5 điểm)
> **Yêu cầu gốc:** *"Kiểm thử API/chức năng; xử lý lỗi; mã nguồn có cấu trúc rõ ràng, dễ đọc và bảo trì."*

- **Giảng viên chấm gì?**
  1. Có kịch bản kiểm thử tự động (Unit test / Integration test / Postman-Newman collection) chứng minh API & logic chạy đúng.
  2. Code tổ chức phân tầng rõ ràng (routes -> service/domain -> repository -> model/schema), dùng chung code nền (`services/common`) thay vì copy-paste lộn xộn.
  3. Có CI/CD hoặc quy trình kiểm tra tự động càng tốt.
- **Minh chứng của RideEat SOA:**
  - **Unit & Integration Tests (`tests/` — 49 tests):**
    - `tests/test_oop_core.py`: Kiểm tra cây kế thừa Exception, Auth guard, Redis, Kafka bus, Pricing/Promo Strategy, Telemetry Prometheus labels, cấu trúc OOP của đủ 9 service.
    - `tests/test_auth_service.py`: Hash password, JWT lifecycle, Refresh token, Google OAuth guard, từ chối token giả/hết hạn.
    - `tests/test_domain_services.py`: State Machine của Ride & Food Order, Strategy tính giá/surge, Haversine, quy tắc hủy đơn và chuẩn hóa loại xe.
    - `tests/test_integration_services.py`: Payment Strategy/VNPay, bất biến số dư ví, idempotency `food_order` qua Kafka, Voucher/Loyalty, Rating invariants, Notification dispatcher.
    - `tests/test_admin_management.py`: Thống kê Admin UTC+7 cho Ride & Food (`completed`), vòng đời Voucher Admin và bảo vệ RBAC cho các endpoint quản trị.
  - **API E2E Automated Testing (Postman + Newman):** `postman/rideeat-collection.json` + `postman/environment.domain.json` quét 37 requests / 39 assertions qua đủ 9 microservices trên AWS thật (`0` lỗi).
  - **Frontend Smoke Verification:** `web-admin/verify-build.js`, `web-admin/verify-live-site.js`.
  - **CI/CD Pipeline:** `.github/workflows/main.yml` tự động lint (`flake8`), chạy toàn bộ 49 tests qua `python -m pytest tests -v`, build React (`npm run build`), và kiểm tra cú pháp `docker compose config` & Postman collection.

---

### Tiêu chí 9: Báo cáo, Demo và Hỏi đáp (1.0 điểm)
> **Yêu cầu gốc:** *"Tài liệu đầy đủ; demo hệ thống hoạt động; giải thích được thiết kế, kiến trúc và kỹ thuật triển khai; trả lời câu hỏi."*

- **Giảng viên chấm gì?**
  1. Hệ thống demo mượt, không lúng túng, chứng minh được sự phối hợp giữa nhiều vai trò và nhìn thấy metrics nhảy thật trên Grafana.
  2. Nhóm hiểu rõ **code do mình làm**: giải thích được **thiết kế**, **kiến trúc** và **kỹ thuật triển khai** dưới góc độ kỹ sư hệ thống chứ không chỉ đọc lại slide.

- **Cách giải thích chi tiết 3 trụ cột khi hội đồng hỏi:**
  1. **Giải thích Thiết kế (Design & OOP):**
     - **Phân tách CSDL theo miền (Database-per-Service)**: Giải thích lý do tách 9 schema độc lập (`auth_schema`..`notification_schema` trong `monitoring/init-db.sql`) thay vì `JOIN` chéo bảng — giúp từng service độc lập nâng cấp schema, tránh khóa bảng chéo nhau và dễ tách sang DB riêng khi scale.
     - **OOP & Design Patterns thực chiến**:
       - *Strategy + Factory Pattern*: Dùng để tính giá cước đa loại xe (`motorbike`, `car4`, `car7`, `luxury`) + giờ cao điểm (`pricing_strategy.py`), xử lý nhiều cổng thanh toán (`Wallet`, `Cash`, `VNPay` trong `payment_strategy.py`), và tính mã giảm giá (`promo-service`).
       - *Adapter Pattern*: Bọc API bên ngoài (`Nominatim`, `OSRM` trong `map-service/app/adapters.py`) để khi dịch vụ công cộng chậm/lỗi có thể fallback sang Haversine mà không ảnh hưởng lõi nghiệp vụ.
       - *State Machine & Domain Invariants*: Chặn chuyển trạng thái sai (`InvalidStateTransitionException`), giữ bất biến số dư ví, chặn tài xế ô tô nhận đơn đồ ăn/xe máy (`403`).
  2. **Giải thích Kiến trúc (Architecture & Communication):**
     - **Mô hình giao tiếp lai (Hybrid Sync + Async)**:
       - *Đồng bộ (HTTP/REST nội bộ)* qua `InterServiceHttpClient` (`X-Correlation-ID`) cho các tác vụ cần kết quả ngay: tính tuyến đường (`map-service`), áp voucher (`promo-service`), trừ ví/tạo URL VNPay (`payment-service`).
       - *Bất đồng bộ (Event-Driven)* qua **Apache Kafka** (`ride.created`, `ride.accepted`, `ride.completed`, `order.created`, `payment.success`...) để `notification-service` tự đẩy thông báo mà không làm chậm luồng chính.
       - *Real-time & Cache*: **Redis** lưu vị trí GPS tài xế (tính Haversine nhanh) & OTP đặt lại mật khẩu; **WebSocket** qua Nginx đẩy tọa độ 2 chiều và trạng thái đơn tức thì.
     - **Mở rộng lên 10.000 người dùng cùng lúc**: Chỉ rõ điểm nghẽn hiện tại là 17 container chạy trên 1 node EC2, và phương án nâng cấp lên **Amazon ECS** (scale ngang stateless services sau ALB), **Amazon RDS** (Read Replica + PgBouncer), **Amazon ElastiCache**, và **Amazon MSK** (tăng partition Kafka).
  3. **Giải thích Kỹ thuật triển khai (Deployment, Security & Observability):**
     - **API Gateway (`nginx/nginx.conf`)**: Là điểm vào duy nhất (`:8080`), định tuyến `/api/*` và `/ws/*`, bật `limit_req_zone` chống spam (`10r/s` cho Auth, `50r/s` cho API) và dùng Docker DNS `resolver 127.0.0.11 valid=5s` để tránh lỗi `502 Bad Gateway` khi rebuild container.
     - **Đóng gói & Public Internet an toàn**: Dùng `docker-compose.yml` + `docker-compose.domain.yml` trên AWS EC2 kết nối **Cloudflare Tunnel (`cloudflared`)** ra HTTPS `rideeat.lephuu.id.vn` và `grafana.lephuu.id.vn` mà không cần mở trực tiếp các port nội bộ ra ngoài Internet.
     - **Giám sát & Kiểm thử tự động**: Cả 9 service dùng `ObservabilityManager` expose `/metrics` cho **Prometheus** scrape mỗi 10s và hiển thị trên **Grafana**; kiểm thử bằng 4 bộ unit/integration test Python, **Postman/Newman** (37 requests / 39 assertions), và CI/CD GitHub Actions (`.github/workflows/main.yml`).

- **Minh chứng & công cụ chuẩn bị sẵn của nhóm:**
  - Kịch bản phân vai, timeline 20 phút, phương án rút gọn 10 phút, backup plan và bộ câu hỏi phản biện Q&A (kèm phần mở rộng 10.000 request với Amazon ECS/RDS/MSK/ElastiCache) đã được soạn sẵn tại `docs/DEMO_PRESENTATION_PLAN.md`.

---

## 2. Giải thích Mục III: Bảng Mức Điểm Mục Tiêu (Từ < 5.0 đến 10.0)

Bảng này giúp hội đồng định vị nhanh dự án đang ở phân khúc điểm nào:

- **< 5.0**: Sản phẩm vỡ/chưa chạy được khi demo, thiếu nghiệp vụ cốt lõi.
- **5.0 – 5.9**: Chạy được cơ bản kiểu CRUD đơn giản, kiến trúc Microservices còn rời rạc hoặc mới chỉ dừng ở lý thuyết.
- **6.0 – 6.9**: Có Use Case, ERD, các service gọi được nhau và làm phần lớn chức năng, nhưng còn thiếu bảo mật/giám sát/triển khai chuẩn.
- **7.0 – 7.9**: Đủ nghiệp vụ chính, đúng tinh thần Microservices, có xác thực/xử lý lỗi cơ bản và đóng gói chạy được bằng Docker Compose.
- **8.0 – 8.9**: Đạt mức 7 + thiết kế/mã nguồn tốt + **public được ra Internet** + **có Prometheus và Grafana chạy thật**.
- **9.0 – 9.5**: Đạt mức 8 + tách rõ ranh giới service & dữ liệu + **có kiểm thử API/chức năng bài bản + tài liệu triển khai đầy đủ + Grafana dashboard có ý nghĩa + bảo vệ tốt các quyết định thiết kế**.
- **10.0**: Toàn diện, nhất quán từ phân tích -> kiến trúc -> bảo mật -> kiểm thử -> CI/CD -> giám sát -> triển khai cloud thực tế và có **giải pháp nâng cao phù hợp** (như Event-Driven Kafka, WebSocket real-time, Geo-Spatial Haversine/Redis, OSRM/VNPay/Cloudflare Tunnel, trả lời xuất sắc khi phản biện).

> **Đánh giá vị trí hiện tại của RideEat SOA:** Dự án đã đáp ứng trọn vẹn toàn bộ yêu cầu của **mức 9.0 – 9.5** và chạm ngưỡng **10.0** (có thêm Domain thật trên AWS + Cloudflare Tunnel HTTPS, CI/CD, Newman 37/37 PASS, Kafka Event-Driven, Redis Haversine, VNPay/OSRM/AI Recommendation, RBAC theo loại xe). Điểm quyết định giữa 9.0 và 9.5–10.0 nằm ở **sự mạch lạc lúc demo trực tiếp và phần trả lời hỏi đáp trước hội đồng**.

---

## 3. Giải thích Mục IV: 7 Điều Kiện Giới Hạn Điểm (Điểm Trần — Rất Quan Trọng!)

Đây là các **"lỗi chí mạng" (Hard Caps)**: chỉ cần dính 1 điều kiện trong bảng này, tổng điểm **không được vượt quá mức trần tương ứng** dù các phần khác có làm tốt đến đâu.

| Điều kiện bị dính | Điểm trần tối đa | Trạng thái của RideEat SOA | Cách phòng tránh khi bảo vệ |
| :--- | :---: | :--- | :--- |
| 1. Không có sản phẩm khởi chạy & demo được | **4.0** | **Đã vượt qua** (đang chạy live trên AWS `https://rideeat.lephuu.id.vn`) | Chạy sẵn checklist 15–30 phút trước giờ G; giữ sẵn tab đã đăng nhập + phương án dự phòng chạy local nếu mất mạng. |
| 2. Làm dạng Monolith, không có microservice giao tiếp thực sự | **6.5** | **Đã vượt qua** (9 FastAPI microservices riêng biệt giao tiếp HTTP + Kafka + Redis) | Mở Docker ps cho thấy 17 container đang chạy và giải thích rõ luồng `ride-service` gọi `map-service`/`payment-service` và bắn event Kafka sang `notification-service`. |
| 3. Không hiện thực các chức năng nghiệp vụ chính đã đề ra | **7.0** | **Đã vượt qua** (đủ Đặt xe, Đặt đồ ăn 3 vai trò, Ví/VNPay, Voucher, Đánh giá, Thông báo) | Demo trơn tru ít nhất 1 luồng Đặt đồ ăn 3 vai trò + 1 luồng Đặt xe & phân quyền loại xe trước hội đồng. |
| 4. Không dùng Docker / Docker Compose đóng gói & triển khai | **7.5** | **Đã vượt qua** (có `docker-compose.yml`, `docker-compose.domain.yml`, 10 `Dockerfile`) | Trình bày rõ file `docker-compose.yml` và lệnh khởi chạy container trên EC2. |
| 5. Không tích hợp Prometheus và Grafana giám sát | **8.0** | **Đã vượt qua** (Prometheus scrape đủ 9 `/metrics`, Grafana dashboard live) | Phải mở tab `https://grafana.lephuu.id.vn` cho giảng viên xem biểu đồ nhảy số ngay sau khi chạy demo/Newman! |
| 6. Không có sơ đồ kiến trúc Microservices hoặc tài liệu phân tích thiết kế (Use Case, Database) | **8.0** | **Đã vượt qua** (đủ Use Case, ERD thường, ERD SOA, Workflow, `OOP_SOA_ARCHITECTURE.md`) | Mở sẵn thư mục `docs/diagrams/` và chiếu `erd-soa.png`, `usecase-overview.png`, `rideeat-workflow.html` khi thuyết trình phần thiết kế. |
| 7. Không có giải pháp truy cập hệ thống từ Internet (ngrok hoặc tương đương) | **8.5** | **Đã vượt qua** (dùng **Cloudflare Tunnel** với tên miền HTTPS `rideeat.lephuu.id.vn` thay thế vượt trội hơn ngrok) | Nhấn mạnh đây là bản deploy live trên AWS EC2 qua Cloudflare Tunnel — hội đồng có thể mở trực tiếp trên điện thoại để kiểm chứng ngay tại lớp. |

---

## 4. Checklist 30 giây kiểm tra lại trước khi in phiếu & bước vào phòng bảo vệ

1. Điền đầy đủ **Họ và tên, MSSV, Mã nhóm BC** vào Mục I (và nhớ **không in trang Mục III – IV** nếu phiếu yêu cầu chỉ nộp trang chấm điểm).
2. Kiểm tra `https://rideeat.lephuu.id.vn/health` và `https://grafana.lephuu.id.vn` đều phản hồi tốt.
3. Mở sẵn 4 tab/tài liệu để đối chiếu nhanh khi giảng viên hỏi bất kỳ tiêu chí nào:
   - Sơ đồ Use Case + ERD SOA (`docs/diagrams/`)
   - Web App 3 vai trò (`https://rideeat.lephuu.id.vn`)
   - Grafana Dashboard (`https://grafana.lephuu.id.vn`)
   - Terminal chạy sẵn `npx --yes newman run postman/rideeat-collection.json -e postman/environment.domain.json`
