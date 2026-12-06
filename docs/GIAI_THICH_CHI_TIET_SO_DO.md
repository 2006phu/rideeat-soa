# 📐 Tài Liệu Giải Thích Chi Tiết Toàn Bộ Lược Đồ Hệ Thống — RideEat SOA

> **Phiên bản đồng bộ mã nguồn:** `HEAD a18feab` (+ AdminControlCenter, WeatherAPI real-only `>= 0.3mm` & Peak-Hour Surge, Auto-Dispatcher + Reassign, 15 SQL tables / 8 active PostgreSQL schemas + Redis 7).
> **Mục đích:** Tài liệu đi kèm hồ sơ đồ án cuối kỳ môn **Kiến Trúc Hướng Dịch Vụ (504070 – ĐH Tôn Đức Thắng)**, giúp sinh viên trình bày rõ từng lược đồ trong báo cáo và tự tin trả lời vấn đáp trước hội đồng.

---

## 1. Danh mục 12 Lược đồ Chuẩn hóa (HTML/SVG + PNG)

| # | Tên lược đồ | Tệp Vector (HTML) | Tệp Ảnh báo cáo (PNG) | Tiêu chí Rubric đáp ứng |
| :---: | :--- | :--- | :--- | :--- |
| 1 | **Use Case Tổng quát (UML 2.5)** | [usecase-overview.html](./diagrams/usecase-overview.html) | [usecase-overview.png](./diagrams/usecase-overview.png) | Tiêu chí 1 (1.5đ) |
| 2 | **Use Case Chi tiết Đặt xe & Giao đồ ăn** | [usecase-detail.html](./diagrams/usecase-detail.html) | [usecase-detail.png](./diagrams/usecase-detail.png) | Tiêu chí 1 (1.5đ), 3 (1.5đ) |
| 3 | **ERD Chuẩn Thường (Logic 15 bảng)** | [erd-regular.html](./diagrams/erd-regular.html) | [erd-regular.png](./diagrams/erd-regular.png) | Tiêu chí 1 (1.5đ) |
| 4 | **ERD SOA Database-per-Service** | [erd-soa.html](./diagrams/erd-soa.html) | [erd-soa.png](./diagrams/erd-soa.png) | Tiêu chí 1 (1.5đ), 2 (1.5đ), 5 (1.0đ) |
| 5 | **Kiến trúc Hạ tầng & Triển khai AWS/Docker** | [rideeat-architecture.html](./diagrams/rideeat-architecture.html) · [Draw.io](./rideeat-aws-architecture.drawio) | [rideeat-architecture.png](./diagrams/rideeat-architecture.png) | Tiêu chí 2 (1.5đ), 6 (1.0đ), 7 (1.0đ) |
| 6 | **Giao tiếp Chi tiết 9 Microservices** | [service-communication.html](./diagrams/service-communication.html) | [service-communication.png](./diagrams/service-communication.png) | Tiêu chí 2 (1.5đ), 4 (1.0đ) |
| 7 | **Luồng Vận hành End-to-End (Swimlane)** | [rideeat-workflow.html](./diagrams/rideeat-workflow.html) | [rideeat-workflow.png](./diagrams/rideeat-workflow.png) | Tiêu chí 2 (1.5đ), 3 (1.5đ), 4 (1.0đ) |
| 8 | **Sequence 1: Đặt xe, Surge, Auto-Dispatch & Kafka** | [sequence-ride-payment.html](./diagrams/sequence-ride-payment.html) | [sequence-ride-payment.png](./diagrams/sequence-ride-payment.png) | Tiêu chí 3 (1.5đ), 4 (1.0đ) |
| 9 | **Sequence 2: Đặt đồ ăn 3 vai trò & Auto-Cancel 5p** | [sequence-food-dispatch.html](./diagrams/sequence-food-dispatch.html) | [sequence-food-dispatch.png](./diagrams/sequence-food-dispatch.png) | Tiêu chí 3 (1.5đ), 4 (1.0đ) |
| 10 | **Sequence 3: Xác thực JWT, OAuth, RBAC & OTP** | [sequence-auth-security.html](./diagrams/sequence-auth-security.html) | [sequence-auth-security.png](./diagrams/sequence-auth-security.png) | Tiêu chí 5 (1.0đ) |
| 11 | **State Machine (Ride, FoodOrder, KYC, Payment)** | [state-machines.html](./diagrams/state-machines.html) | [state-machines.png](./diagrams/state-machines.png) | Tiêu chí 3 (1.5đ) |
| 12 | **Class Diagram Backend OOP (Python thật)** | [class-diagram-backend.html](./diagrams/class-diagram-backend.html) | [class-diagram-backend.png](./diagrams/class-diagram-backend.png) | Tiêu chí 2 (1.5đ), 8 (0.5đ) |

> Mã nguồn text chuẩn PlantUML & DBML đi kèm tại [source-plantuml-mermaid-dbml.md](./diagrams/source-plantuml-mermaid-dbml.md) và tài liệu kiến trúc OOP tại [OOP_SOA_ARCHITECTURE.md](./OOP_SOA_ARCHITECTURE.md).

---

## 2. Giải thích chi tiết từng lược đồ

### Sơ đồ 1: Use Case Tổng quát (`usecase-overview.html` / `.png`)
- **Mục đích:** Xác định ranh giới hệ thống (System Boundary), phân loại rõ 3 nhóm tác nhân theo chuẩn **OMG UML 2.5**:
  1. **Primary Actors (bên trái):** 4 vai trò cụ thể (`Khách hàng`, `Tài xế đối tác`, `Chủ quán ăn`, `Quản trị viên`) kế thừa tổng quát hóa (Generalization) từ tác nhân trừu tượng *`Người dùng`* (dùng chung đăng nhập JWT & quản lý hồ sơ/sổ địa chỉ).
  2. **Supporting Systems (bên phải):** 5 hệ thống ngoài tích hợp thực tế qua Adapter/Client: `Google/Firebase Auth & Gmail SMTP`, `OSRM/Nominatim & WeatherAPI`, `VNPay Sandbox / MoMo`, `Google Gemini AI & Cloudinary`, và `Kafka / WS / FCM`.
  3. **Offstage Stakeholders (ghi chú dưới đáy, không nối dây theo chuẩn UML):** Cơ quan Thuế (Hóa đơn VAT 8%), Sở GTVT (KYC bằng lái), Kiểm toán tài chính (số dư ví không âm, chống double-pay).
- **Điểm mới đã đồng bộ với mã nguồn:**
  - `Quên mật khẩu qua OTP Email` (`«extend»` Đăng nhập — `auth-service/app/routes.py`: `/forgot-password`, `/verify-reset-otp`, `/reset-password`).
  - `Quản trị viên` (**AdminControlCenter** — `web-admin/src/components/AdminControlCenter.jsx`): Duyệt KYC & quản lý tài khoản (`/api/auth/users`, `/admin/users`), Quản lý Voucher & Flash Sale (`/api/promos/admin/vouchers`), Xem thống kê 7 ngày (`/api/rides/admin/stats`, `/api/food/admin/stats` qua `services/common/domain/stats.py`) và giám sát Grafana.
  - `Trợ lý AI hành trình & gợi ý món` (`/api/rides/ai-support`, `/api/food/ai-recommend`) và `Quản lý ví (Nạp/Rút) & Đánh giá`.
- **Gợi ý trả lời vấn đáp:** *"Vì sao `Áp Voucher & Loyalty` dùng mũi tên `«extend»` hướng vào `Đặt chuyến xe` và `Đặt đồ ăn`, còn `Thanh toán & Đối soát` dùng `«include»`?"* → Vì mã giảm giá là hành vi **tùy chọn** (có thể đặt mà không dùng mã), còn thanh toán (ví/VNPay/tiền mặt) là bước **bắt buộc** để khép kín giao dịch.

---

### Sơ đồ 2: Use Case Chi tiết Đặt xe & Giao đồ ăn (`usecase-detail.html` / `.png`)
- **Mục đích:** Phân rã sâu 2 nghiệp vụ cốt lõi nhất (Mobility & Food Commerce) cùng các điều kiện mở rộng (Extension Points) và ràng buộc thực tế.
- **Các luồng nghiệp vụ đặc thù thể hiện trên sơ đồ:**
  - **Đặt xe:** `Đặt lịch hẹn giờ & Chia sẻ link` (`scheduled_at`, `share_token`), `Hủy chuyến trước khi đón` (`cancel_ride`), `Ước tính cước` có tích hợp **OSRM + Surge giờ cao điểm (`1.2x`) + Surge mưa thật WeatherAPI (`precip_mm >= 0.3mm → 1.25x`)**.
  - **Tài xế:** `Xác thực OTP / QR lên xe` (`start_ride`), `Nhượng chuyến đặt lịch / Từ chối để tự điều phối lại` (`request_driver_handover`, `reject_and_reassign_driver`), và **phân quyền loại xe** (ô tô bị chặn `403` khi nhận đơn đồ ăn hoặc xe máy).
  - **Đặt đồ ăn 3 vai trò:** Tìm quán theo khoảng cách **Haversine** (`max_distance_km`), giỏ hàng Redis (`food:cart:{uid}`), **chặn món hết hàng** (`is_available=false`), quán xác nhận & chế biến song song với Auto-Dispatch shipper, và background task **tự hủy sau 5 phút** (`_auto_cancel_loop`) nếu không ai nhận.
- **Đối chiếu mã nguồn:** `services/ride-service/app/routes.py`, `services/food-service/app/routes.py`, `services/ride-service/app/weather_service.py`.

---

### Sơ đồ 3: ERD Chuẩn Thường — Mô hình Quan hệ Logic 15 Bảng (`erd-regular.html` / `.png`)
- **Mục đích:** Trình bày góc nhìn phân tích dữ liệu quan hệ thống nhất (3NF Logical Model) với ký hiệu **Crow's Foot** (`1:0..1`, `1:N`) trước khi áp dụng phân mảnh theo Microservices.
- **15 thực thể SQL thực tế:**
  1. `user_accounts` (trung tâm định danh)
  2. `user_profiles`, `saved_addresses`, `driver_profiles`
  3. `rides`, **`ride_messages`** *(bảng chat Khách–Tài xế mới đồng bộ từ `ride-service/app/models.py#L285`)*
  4. `restaurants`, `menu_items`, `food_orders`
  5. `wallets`, `payment_transactions`
  6. `vouchers`, `loyalty_accounts`
  7. `reviews`, `notifications`
- **Lưu ý quan trọng:** Tất cả 15 bảng đều kế thừa `BaseORMModel` + `TimestampMixin` (`created_at`, `updated_at` UTC). `rides` và `food_orders` liên kết với `vouchers` qua cột `promo_code` (`varchar(64)`), không dùng `voucher_id`.

---

### Sơ đồ 4: ERD SOA — Kiến trúc Database-per-Service (`erd-soa.html` / `.png`)
- **Mục đích:** Chứng minh **Tiêu chí 1 & Tiêu chí 5 (Quản lý dữ liệu chuẩn Microservices)** — tách 15 bảng SQL vào **8 PostgreSQL schema hoạt động độc lập** + **Redis 7** (trong tổng số 9 schema được khởi tạo bởi `monitoring/init-db.sql`, với `map_schema` làm placeholder vì `map-service` chạy thuần Redis Geo).
- **Quy tắc thiết kế SOA thể hiện rõ trên hình:**
  - **Khóa ngoại vật lý (`FK` nét liền)** chỉ tồn tại **bên trong cùng 1 schema** (2 FK duy nhất trong toàn hệ thống: `saved_addresses.profile_id → user_profiles.id` và `menu_items.restaurant_id → restaurants.id`).
  - **Tham chiếu chéo miền (`~>` Soft Reference)** không khai báo `FOREIGN KEY` ở mức DB (như `rides.customer_id`, `food_orders.driver_id`, `wallets.user_id`, `reviews.target_id`) nhằm đảm bảo mỗi service có thể tách sang server DB riêng mà không vỡ ràng buộc.
  - **Khối Redis 7 Keyspaces** liệt kê chính xác 8 nhóm key thực tế trong code:
    - `rideeat:geo:drivers:all` / `:{type}` (`map-service`)
    - `food:cart:{user_id}` (`food-service`)
    - `rideeat:dispatch:lock:{driver_id}` (Mutex 5s) & `rideeat:dispatch:rating:{driver}` (`auto_dispatcher.py`)
    - `pwd_reset:{email}` & `pwd_reset_cd:{email}` (`auth-service`, TTL 600s / 30s)
    - `rideeat:weather:v2:wide:{lat}:{lng}` (`weather_service.py`, TTL 1800s)
    - `rating:summary:{type}:{id}` (`rating-service`) & `promo:flash_sale:active` (`promo-service`)
- **Gợi ý trả lời vấn đáp:** *"Vì sao `init-db.sql` tạo 9 schema mà ERD chỉ có 8 schema có bảng?"* → Vì `map-service` chuyên xử lý tọa độ GPS thời gian thực (`GEOADD`/`GEOSEARCH`) nên lưu trên **Redis 7** đạt độ trễ mili-giây; `map_schema` được khởi tạo sẵn trong `init-db.sql` để giữ chuẩn đồng bộ 9 service nếu sau này cần lưu lịch sử tuyến đường dài hạn.

---

### Sơ đồ 5: Kiến trúc Hạ tầng & Triển khai AWS/Docker (`rideeat-architecture.html`, `.png`, `rideeat-aws-architecture.drawio`)
- **Mục đích:** Chứng minh **Tiêu chí 6 (Đóng gói & Triển khai Internet)** và **Tiêu chí 7 (Giám sát Prometheus + Grafana)**.
- **Cấu trúc 17 Docker Containers trong mạng cô lập `rideeat-net`:**
  - **1 Public Tunnel:** `cloudflared` (production `docker-compose.domain.yml` đưa HTTPS `rideeat.lephuu.id.vn` vào Nginx `:8080` và `grafana.lephuu.id.vn` vào Grafana `:3000` mà không mở port nội bộ ra Internet; giữ `ngrok` làm profile dự phòng demo local).
  - **2 Edge & UI:** `api-gateway` (Nginx 1.25, rate limit `10r/s` Auth & `50r/s` API, Docker DNS `resolver 127.0.0.11 valid=5s` chống lỗi 502 khi rebuild container) và `web-admin` (React 18 Static SPA `:3000`).
  - **9 Microservices FastAPI:** `:8001` → `:8009`.
  - **3 Hạ tầng dữ liệu & sự kiện:** PostgreSQL 15 (`:5432`), Redis 7 AOF (`:6379`), Apache Kafka 3.6 KRaft (`:9092`, không cần ZooKeeper).
  - **2 Giám sát:** Prometheus v2.48 (`:9090`, scrape `/metrics` của cả 9 service mỗi 10s) và Grafana 10.2 (`:3001 → :3000`).
- **Tích hợp ngoài (External APIs):** OSRM, Nominatim, WeatherAPI.com, Google Gemini AI, VNPay Sandbox, Firebase Auth/FCM, Gmail SMTP, Cloudinary.

---

### Sơ đồ 6: Giao tiếp Chi tiết 9 Microservices (`service-communication.html` / `.png`)
- **Mục đích:** Giải quyết triệt để **Tiêu chí 2 & Tiêu chí 4** bằng cách mở bung toàn bộ 9 service (không gộp hộp) để giảng viên thấy rõ **service nào gọi service nào, qua giao thức nào**:
  - **Giao tiếp Đồng bộ (Sync REST qua `InterServiceHttpClient` + `X-Correlation-ID`):**
    - `auth-service → user-service`: `GET /api/users/drivers/{id}` (kiểm tra hồ sơ KYC tài xế khi đăng nhập).
    - `ride-service → map-service`: `POST /api/map/route` (tính km & ETA), `GET /api/map/drivers/nearby` (tìm tài xế gần).
    - `ride-service → promo-service`: `POST /api/promos/validate` (kiểm tra & áp mã giảm giá).
    - `ride-service & food-service → user-service & rating-service`: `DriverAutoDispatcher` gọi `GET /api/users/drivers` và `GET /api/ratings/summary/driver/{id}` để chấm điểm chọn tài xế tối ưu.
    - `food-service → promo-service`: `POST /api/promos/validate`.
  - **Giao tiếp Bất đồng bộ (Async Kafka KRaft):**
    - **Producers:** 7 service (`auth`, `user`, `ride`, `food`, `payment`, `promo`, `rating`) phát hơn 20 domain topics chi tiết.
    - **Consumers thực tế (2 services):**
      1. `payment-service` lắng nghe 2 topic **`ride.completed`** và **`order.completed`** để tự động trừ ví (hoặc fallback tiền mặt nếu thiếu số dư) rồi phát tiếp **`payment.success`**.
      2. `notification-service` lắng nghe **9 topics** (`ride.created`, `ride.accepted`, `ride.completed`, `ride.cancelled`, `order.created`, `order.confirmed`, `order.completed`, `payment.success`, `driver.approved`), có cơ chế chống xử lý trùng theo `event_id` (`_processed_event_ids`) và đẩy đa kênh qua `CompositeNotificationDispatcher`.

---

### Sơ đồ 7: Luồng Vận hành End-to-End Swimlane (`rideeat-workflow.html` / `.png`)
- **Mục đích:** Tóm lược toàn bộ hành trình xử lý 1 giao dịch từ lúc khách bấm nút đến khi nhận biên lai & metrics nhảy trên Grafana theo 4 làn trách nhiệm (`Client Portals`, `Edge & Support`, `Core Orchestration`, `Data, Auth & Bus`) và 3 giai đoạn:
  1. **Edge, Auth & Ước tính giá (Sync):** Cloudflare + Nginx → Auth JWT/RBAC → OSRM + WeatherAPI (`≥ 0.3mm`) + Peak Hour (`1.2x`) + Promo.
  2. **Auto-Dispatch, Live WS & Thực thi:** `DriverAutoDispatcher` + Redis Lock 5s → Driver/Shop thao tác (Reassign nếu từ chối, 5m Auto-Cancel nếu quá hạn) → OTP/QR Start → Complete.
  3. **Kafka Settlement, Push & Giám sát (Async):** Complete → Kafka Bus → Payment quyết toán ví/VNPay → `payment.success` → Notify đẩy WS/FCM/SMTP → Receipt UI & Grafana Dashboard.

---

### Sơ đồ 8: Sequence Diagram 1 — Đặt xe, Surge, Auto-Dispatch & Thanh toán Kafka (`sequence-ride-payment.html` / `.png`)
- **Mục đích:** Mô tả chính xác trình tự thời gian của luồng đặt xe phức tạp nhất giữa 8 lifeline (`Khách hàng`, `Nginx`, `ride-service`, `Map/Promo/User`, `Redis 7`, `Tài xế`, `Kafka`, `Payment & Notify`).
- **Các điểm kỹ thuật cần nhấn mạnh khi thuyết trình:**
  - **Chống Surge giả (commit `a18feab`):** `WeatherAdvisoryService` cache 30 phút theo ô lưới ~11km (`rideeat:weather:v2:wide:{lat}:{lng}`) và lọc bỏ các mã thời tiết mơ hồ ("mưa rải rác gần đây") nếu lượng mưa thực tế `precip_mm < 0.3mm`.
  - **Chống Race Condition khi điều phối:** `DriverAutoDispatcher` dùng khóa phân tán Redis `SET NX rideeat:dispatch:lock:{driver_id}` (TTL 5s); nếu tài xế từ chối (`POST /cancel`), hệ thống gọi `release_driver_for_reassign()`, xóa lock cũ và gán ngay tài xế tối ưu tiếp theo.
  - **Idempotent Async Payment & Fallback:** `RideCompletedPaymentHandler` kiểm tra `get_by_reference(ride_id)` tránh trừ tiền 2 lần; nếu ví không đủ (`InsufficientBalanceException`), tự động fallback sang `CashPaymentStrategy` để không bị treo giao dịch.

---

### Sơ đồ 9: Sequence Diagram 2 — Đặt đồ ăn 3 vai trò & Auto-Cancel 5 phút (`sequence-food-dispatch.html` / `.png`)
- **Mục đích:** Minh họa cơ chế phối hợp song song (`par` fragment) giữa **Khách hàng – Chủ quán ăn – Tài xế xe máy** trong `food-service`.
- **Các điểm kỹ thuật nổi bật:**
  - Tìm quán theo khoảng cách Haversine (`GET /api/food/restaurants?lat&lng&max_distance_km`) và giỏ hàng lưu Redis (`food:cart:{user_id}`).
  - **Chặn món hết hàng** (`is_available=false`) ngay ở bước thêm giỏ và tạo đơn.
  - **Khung `par` (Song song):** Quán xác nhận/chuẩn bị (`confirm → prepare`) và Tài xế xe máy nhận đơn (`assign-driver`, chặn tài xế ô tô `403`) có thể diễn ra đồng thời để giảm thời gian chờ; màn hình Quán tự đồng bộ thông tin shipper.
  - **Khung `opt` (Auto-Cancel 5 phút):** Background task `_auto_cancel_loop()` (`food-service/app/main.py`) quét định kỳ các đơn `pending` chưa có tài xế quá 300s để tự hủy, giải phóng lock và phát `order.cancelled`.

---

### Sơ đồ 10: Sequence Diagram 3 — Xác thực JWT, Google OAuth, RBAC & Quên mật khẩu OTP (`sequence-auth-security.html` / `.png`)
- **Mục đích:** Minh họa trực diện **Tiêu chí 5 (Bảo mật & Phân quyền — 1.0đ)** theo mô hình phòng thủ nhiều tầng (*Defense in Depth*):
  - **Luồng A (Đăng nhập & OAuth):** Nginx chặn brute-force bằng `auth_limit 10r/s burst=20`; mật khẩu băm `PBKDF2-HMAC-SHA256` (100,000 vòng + salt ngẫu nhiên); Google OAuth xác thực qua Firebase Admin SDK ở backend (không lộ secret key) và **chặn role không phải `customer`** (`_ensure_customer_only_for_firebase → 403`).
  - **Luồng B (Quên mật khẩu 3 bước):** Sinh OTP 6 chữ số → lưu mã băm `SHA-256` vào Redis `pwd_reset:{email}` (TTL 10 phút, cooldown 30s) → gửi qua Gmail SMTP → so sánh an toàn `hmac.compare_digest` → đổi mật khẩu & xóa key.
  - **Luồng C (RBAC & Vehicle Guard):** Mọi service dùng `get_current_user()` + `RequireRole(...)` trả `401`/`403` chuẩn hóa, kết hợp kiểm tra năng lực phương tiện với `user-service` (chặn xe máy nhận cuốc ô tô và chặn ô tô nhận đơn đồ ăn).

---

### Sơ đồ 11: State Machine Diagrams (`state-machines.html` / `.png`)
- **Mục đích:** Chứng minh **Tiêu chí 3 (Business Invariants & FSM — 1.5đ)** với đúng 4 máy trạng thái đang được đóng gói trong các Domain Entity Python:
  1. **`Ride` (`RideStatus`):** `searching ⇄ accepted (arrived / handover) → in_progress → completed` và nhánh `cancelled` (chỉ được hủy ở `searching` hoặc `accepted`; cấm hủy khi `in_progress`).
  2. **`FoodOrder` (`FoodOrderStatus`):** `pending → confirmed → preparing → delivering → completed` và nhánh `cancelled` (khách chỉ hủy được khi `pending && driver_id is None`; quán/admin hủy được trước `delivering`).
  3. **`DriverProfile` (KYC):** `pending → approved / rejected` — chỉ tài xế `approved` mới được gọi `set_online(True)`, nếu bị `rejected` thì tự động ép `is_online = False`.
  4. **`PaymentTransaction` (`TransactionStatus`):** `pending → success / failed`, và `success → refunded` (chỉ hoàn tiền giao dịch đã thành công).

---

### Sơ đồ 12: Class Diagram Backend OOP (`class-diagram-backend.html` / `.png`)
- **Mục đích:** Khắc phục hoàn toàn tình trạng lệch tên lớp giữa tài liệu và mã nguồn, trình bày đúng 100% hệ thống lớp Backend Python cùng bảng phân tách rõ ràng với lớp OOP ở Frontend:
  - **Pricing (`ride-service/app/pricing_strategy.py`):** `IRidePricingStrategy` ← `BaseVehiclePricingStrategy` ← (`MotorbikePricingStrategy`, `Car4PricingStrategy`, `Car7PricingStrategy`, `LuxuryPricingStrategy`) + `SurgePricingDecorator` (OCP) + `RidePricingFactory`.
  - **Payment (`payment-service/app/payment_strategy.py` & `event_handlers.py`):** `IPaymentStrategy` ← (`WalletPaymentStrategy`, `CashPaymentStrategy`, `MockGatewayPaymentStrategy`, `VNPayPaymentAdapter`, `MoMoPaymentAdapter`, `CreditCardPaymentAdapter`) + `PaymentStrategyFactory` + `RideCompletedPaymentHandler` / `OrderCompletedPaymentHandler`.
  - **Discount (`promo-service/app/discount_strategy.py`):** `IDiscountStrategy` ← (`PercentageDiscountStrategy`, `FixedAmountDiscountStrategy`) + `DiscountStrategyFactory`.
  - **Notification (`notification-service/app/channels.py`):** `INotificationChannel` ← (`WebSocketNotificationChannel`, `FCMNotificationChannel`, `EmailNotificationChannel`, `CompositeNotificationDispatcher`).
  - **Shared OOP Kernel (`services/common/`):** `BaseORMModel`, `TimestampMixin`, `BaseRepository[T]`, `BaseApplicationService`, `DriverAutoDispatcher`, `OSRMRoutingAdapter`, `NominatimGeocodingAdapter`, `FirebaseAuthVerifier`, `RedisManager`, và phân cấp ngoại lệ `DomainException`.
  - **Khung phân tách rõ Frontend (`web-admin/src/services/ApiClient.js`):** Ghi rõ `BaseApiClient` cùng các lớp tiện ích UI (`AbstractVehicle`, `InsuranceFeeDecorator`, `MenuComponent`, `MinOrderAmountSpec`) thuộc tầng Frontend, không lẫn lộn với Backend.

---

## 3. Bộ câu hỏi phản biện nhanh về Sơ đồ (Defense Cheat-Sheet)

| Câu hỏi thường gặp của Giảng viên | Sơ đồ mở ra để chỉ | Câu trả lời ngắn gọn, trúng trọng tâm |
| :--- | :--- | :--- |
| *Tại sao không dùng 1 CSDL chung có `JOIN` cho nhanh?* | `erd-soa.png` vs `erd-regular.png` | Trong Microservices, `JOIN` xuyên service gây tight-coupling, khóa bảng chéo nhau và không thể deploy/scale độc lập. Nhóm cô lập 8 schema hoạt động (15 bảng) + Redis Geo, liên kết qua Soft Reference + REST/Kafka. |
| *Service nào gọi đồng bộ, service nào bất đồng bộ? Nếu Kafka sập thì sao?* | `service-communication.png` & `sequence-ride-payment.png` | Cần kết quả ngay (định tuyến OSRM, tính Surge, áp Voucher, kiểm tra KYC) dùng **Sync REST** (`X-Correlation-ID`). Tác vụ hậu xử lý (quyết toán ví sau `complete`, gửi thông báo WS/FCM/Email) dùng **Async Kafka** để không làm chậm UX và tránh mất dữ liệu khi tải cao. |
| *Làm sao chống 2 đơn cùng gán 1 tài xế hoặc trừ tiền 2 lần?* | `sequence-ride-payment.png` & `state-machines.png` | Chống gán trùng bằng Redis lock `SET NX rideeat:dispatch:lock:{driver_id}` (TTL 5s); chống trừ tiền 2 lần bằng kiểm tra `get_by_reference()` (Idempotency) và `atomic_debit()` ở `payment-service`; chống nhảy trạng thái sai bằng FSM trong Domain Entity (`409 Conflict`). |
| *Lỡ trời chỉ có "mưa rải rác gần đây" mà app nhân giá mưa 1.25x thì sao?* | `sequence-ride-payment.png` & `class-diagram-backend.png` | `WeatherAdvisoryService` lọc bỏ các từ khóa dự báo mơ hồ (`nearby`, `patchy`, `lác đác`) và yêu cầu lượng mưa thực `precip_mm >= 0.3mm` hoặc mã mưa thực mới kích hoạt `SurgePricingDecorator(1.25x)`, kết hợp giờ cao điểm VN (`1.2x`), cache Redis 30 phút theo ô lưới ~11km. |
| *Hệ thống hiện chạy 17 container trên 1 máy EC2, lên 10.000 user chịu nổi không?* | `rideeat-architecture.png` | Hiện tại tối ưu chi phí cho đồ án (Single-Node EC2 + Cloudflare Tunnel). Khi scale 10.000 user, nhờ kiến trúc stateless và DB tách schema sẵn, có thể chuyển thẳng sang **ECS Auto-Scaling + ALB**, **RDS Read Replica**, **ElastiCache** và **MSK Kafka** tăng partition mà không cần viết lại logic nghiệp vụ. |
