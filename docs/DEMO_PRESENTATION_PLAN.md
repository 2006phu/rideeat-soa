# Kế Hoạch Thuyết Trình & Demo Trực Tiếp — RideEat SOA Super-App

- **Thời lượng chuẩn:** 20 phút (có thêm phương án rút gọn 10 phút ở Mục 6)
- **Đội hình:** 2 thành viên (**Thành viên A** và **Thành viên B**)
- **Tỷ trọng nội dung:** ~70% thời lượng (14 phút) tập trung vào **4 cụm điểm mạnh cốt lõi**; ~30% thời lượng (6 phút) mở đầu, nói lướt phần phụ/phần giả lập một cách trung thực và chốt bài.
- **Môi trường chạy thật (AWS EC2 Singapore `ap-southeast-1`, `13.212.222.232`, `m7i-flex.large`):**
  - Ứng dụng chính: `https://rideeat.lephuu.id.vn`
  - API Gateway Health: `https://rideeat.lephuu.id.vn/health`
  - Giám sát Grafana: `https://grafana.lephuu.id.vn`

---

## 1. Checklist Chuẩn Bị Trước Giờ Bảo Vệ & Test Postman (Làm Trước 15–30 Phút)

1. **Chạy kiểm thử tự động Postman + Newman trên AWS (chạy ngay để xác nhận 9 service đều xanh):**
   ```powershell
   cd "d:\University\SOA\Dự án cuối kỳ SOA\rideeat-soa"
   npx --yes newman run postman/rideeat-collection.json -e postman/environment.domain.json
   ```
   *(Kết quả chuẩn: **37/37 requests PASS, 39/39 assertions PASS, 0 failed**).*
2. **Kiểm tra AWS EC2 đang sống khỏe:**
   ```powershell
   curl.exe -sS https://rideeat.lephuu.id.vn/health
   ssh -i "$env:USERPROFILE\Downloads\rideeat-key.pem" ubuntu@13.212.222.232 "cd ~/rideeat-soa && docker compose -f docker-compose.yml -f docker-compose.domain.yml ps --format '{{.Name}}: {{.Status}}'"
   ```
   Xác nhận đủ **17/17 container** đang `Up` (`postgres`, `redis`, `kafka` ở trạng thái `healthy`).
3. **Dọn sạch trình duyệt & đăng nhập sẵn 3 vai trò trên 3 tab Chrome:**
   - Mở `https://rideeat.lephuu.id.vn`, bấm `Ctrl + Shift + R` trên cả 3 tab.
   - Tab 1: `customer@rideeat.vn` / `Password123!` (vào sẵn trang Chủ, giỏ hàng sạch).
   - Tab 2: `restaurant@rideeat.vn` / `Password123!` (vào sẵn tab Quán, kiểm tra tab `Tất cả` đang gọn `0` đơn).
   - Tab 3 (hoặc mở trên điện thoại 4G): `driver@rideeat.vn` / `Password123!` (bật công tắc **ĐANG TRỰC TUYẾN**).
4. **Mở sẵn 3 tab phụ trợ:**
   - Tab 4: `https://grafana.lephuu.id.vn` (đăng nhập sẵn `admin` / mật khẩu trong `.env`, mở sẵn dashboard RideEat).
   - Tab 5: AWS EC2 Console (Region Singapore, trang chi tiết `rideeat-soa`).
   - Tab 6: Sơ đồ `docs/diagrams/erd-soa.png` hoặc `docs/diagrams/rideeat-workflow.html`.
5. **Mở sẵn IDE & tắt thông báo gây xao nhãng:** Bật **Do Not Disturb** trên Windows/điện thoại, tắt Zalo/Facebook trên trình duyệt chiếu.

---

## 2. Phân Công Vai Trò Cho 2 Thành Viên

| Vai trò | Phụ trách chính khi nói | Thao tác máy khi người kia đang nói |
|---|---|---|
| **Thành viên A** *(Kiến trúc, Luồng Khách & Tổng kết)* | Mở đầu, Kiến trúc SOA 9 microservices, Nginx API Gateway, điều khiển tab **Khách hàng** khi demo, Cloud/AWS + Cloudflare Tunnel, chốt tổng kết. | Khi B demo Quán/Tài xế hoặc show code backend, A mở sẵn Grafana, AWS EC2 Console và cửa sổ PowerShell chạy Newman. |
| **Thành viên B** *(Luồng Quán/Tài xế, Backend sâu, Patterns & Testing)* | Điều khiển tab **Chủ quán** & **Tài xế** (nhận đơn song song, bếp nấu, lấy món, giao xong), phân tích Kafka/Redis/WebSocket, mở code OOP & Design Patterns, chạy Newman, trình bày trung thực phần hạn chế & hướng phát triển. | Khi A trình bày kiến trúc & đặt đơn trên tab Khách, B chuẩn bị sẵn tab Quán & tab Tài xế đặt song song trên màn hình (hoặc trên điện thoại) để bấm nhận đơn ngay lập tức. |

> **Mẹo phối hợp cho 2 người:** Cả 2 cùng đứng cạnh máy chiếu hoặc dùng 1 laptop chiếu màn hình chính (chia đôi cửa sổ: trái là Khách, phải là Quán) + 1 điện thoại hoặc tab thứ 3 cho Tài xế. Khi Khách vừa bấm **Đặt món**, màn hình Quán và Tài xế cùng hiện đơn mới ngay trước mắt hội đồng.

---

## 3. Kịch Bản Chi Tiết Theo Từng Phút (Tổng 20 Phút)

| Mốc giờ | Thời lượng | Người nói | Nội dung | Mức độ |
|---|---|---|---|---|
| **00:00 – 01:30** | 1.5 phút | **A** | Mở đầu, bài toán Super-App & 4 vai trò | Nói lướt |
| **01:30 – 04:30** | 3.0 phút | **A** | **Điểm mạnh 1:** Kiến trúc SOA 9 Microservices, Database-per-Schema & Nginx API Gateway | **Nói sâu** |
| **04:30 – 10:30** | 6.0 phút | **A + B** | **Điểm mạnh 2:** Demo live trên AWS (Đặt món đồng thời 3 vai trò + Tự hủy quá 5p + Đặt xe GPS/Chat + Bảo mật Google OAuth & Mobile UI) | **Nói sâu & Demo kỹ** |
| **10:30 – 14:30** | 4.0 phút | **B** | **Điểm mạnh 3:** Giải phẫu kỹ thuật sâu (Kafka, Redis, WebSocket, 8 OOP Design Patterns trong code thật) | **Nói sâu** |
| **14:30 – 17:30** | 3.0 phút | **A + B** | **Điểm mạnh 4:** Cloud Production trên AWS EC2 (17 containers), Cloudflare Tunnel, Grafana live & chạy Newman 35/35 requests | **Nói sâu & Demo kỹ** |
| **17:30 – 19:00** | 1.5 phút | **B** | Những phần còn hạn chế/giả lập & Hướng phát triển (ELK, OpenTelemetry, cổng thanh toán thật) | Nói lướt trung thực |
| **19:00 – 20:00** | 1.0 phút | **A** | Tổng kết giá trị hệ thống & mời Hội đồng đặt câu hỏi | Gọn, dứt khoát |

---

### Phần 1: Mở Đầu & Bài Toán (00:00 – 01:30 | 1.5 phút | Thành viên A — Nói lướt)

- **Mục tiêu:** Giới thiệu nhanh đề tài, không sa đà vào lý thuyết dài dòng để dành giờ cho kiến trúc và demo.
- **Gợi ý lời thoại (A):**
  > "Em chào thầy cô. Nhóm em gồm 2 thành viên là [Tên A] và [Tên B]. Hôm nay nhóm trình bày đồ án cuối kỳ môn SOA: **RideEat**, một nền tảng Super-App kết hợp đặt xe công nghệ và giao đồ ăn theo kiến trúc hướng dịch vụ.
  > Hệ thống phục vụ 4 vai trò: **Khách hàng**, **Tài xế**, **Chủ quán ăn** và **Quản trị viên**. Điểm nhóm em tập trung sâu nhất là tách bạch 9 microservices độc lập, xử lý giao tiếp bất đồng bộ bằng Kafka, real-time bằng WebSocket/Redis, áp dụng OOP Design Patterns nhất quán ở backend, và triển khai chạy thật 24/7 trên AWS EC2 qua domain HTTPS `rideeat.lephuu.id.vn`."

---

### Phần 2: Kiến Trúc SOA 9 Microservices & API Gateway (01:30 – 04:30 | 3.0 phút | Thành viên A — ĐIỂM MẠNH 1)

- **Màn hình hiển thị:** Mở sơ đồ kiến trúc `docs/diagrams/erd-soa.png` (hoặc `docs/diagrams/rideeat-workflow.html`) và file `nginx/nginx.conf`.
- **Các ý cốt lõi bắt buộc nhấn mạnh:**
  1. **9 Bounded Contexts độc lập** (mỗi service chạy 1 FastAPI process riêng, cổng `8001` đến `8009`):
     - `auth-service` (`:8001`): Đăng ký, đăng nhập, cấp JWT HS256, đổi token Google/Firebase.
     - `user-service` (`:8002`): Hồ sơ người dùng, địa chỉ lưu sẵn, đăng ký/duyệt tài xế, tạo QR tài xế.
     - `ride-service` (`:8003`): Ước tính giá cước, đặt xe, ghép tài xế, WebSocket vị trí & chat chuyến đi.
     - `food-service` (`:8004`): Quán ăn, thực đơn (cache Redis), giỏ hàng Redis, vòng đời đơn hàng, tự động hủy đơn quá hạn, gợi ý món AI.
     - `map-service` (`:8005`): Geocode/Reverse Geocode (Nominatim), tính lộ trình (OSRM + fallback), Redis Geo tìm tài xế gần nhất.
     - `payment-service` (`:8006`): Ví điện tử, nạp/rút, thanh toán đa phương thức, sinh hóa đơn, lắng nghe sự kiện Kafka để ghi nhận thanh toán.
     - `rating-service` (`:8007`): Đánh giá 1–5 sao, cache điểm trung bình bằng Redis.
     - `promo-service` (`:8008`): Quản lý voucher, áp mã giảm giá, flash sale, điểm thưởng Loyalty.
     - `notification-service` (`:8009`): Lắng nghe Kafka topic (`ride.*`, `order.*`, `payment.*`), phát thông báo đa kênh.
  2. **Cô lập dữ liệu (Schema-per-Service):** Cả cụm dùng PostgreSQL 15 nhưng tách thành **8 schema độc lập** (`auth_schema`, `user_schema`, `ride_schema`, `food_schema`, `payment_schema`, `rating_schema`, `promo_schema`, `notification_schema`) cấu hình trong `services/common/db/base.py` và `monitoring/init-db.sql`. Service này không query trực tiếp bảng của service khác, chỉ giao tiếp qua REST (`InterServiceHttpClient`) hoặc sự kiện Kafka.
  3. **API Gateway (`nginx/nginx.conf`, cổng `8080`):**
     - Điểm vào duy nhất cho toàn bộ `/api/*` và WebSocket (`/ws/rides`, `/ws/orders`).
     - Bật **Rate Limiting** chống spam/DDoS (`auth_limit`: 10 req/s cho đăng nhập; `api_limit`: 50 req/s cho API nghiệp vụ).
     - Cấu hình `resolver 127.0.0.11 valid=5s ipv6=off` kèm biến `$*_upstream` để mỗi khi rebuild 1 service trên Docker, Gateway tự phân giải lại IP mới sau 5 giây, không bị dính lỗi `502 Bad Gateway` do cache IP cũ.

- **Câu chốt ăn điểm (A):**
  > "Thiết kế tách schema và giao tiếp qua API Gateway + Kafka giúp nhóm em sửa hoặc deploy lại riêng từng service (như vừa rồi sửa `food-service`) mà 8 service còn lại vẫn chạy bình thường, không kéo sập toàn hệ thống."

---

### Phần 3: Demo Trực Tiếp Trên AWS (`https://rideeat.lephuu.id.vn`) (04:30 – 10:30 | 6.0 phút | Thành viên A + B — ĐIỂM MẠNH 2)

> **Cài đặt trước khi demo:** Mở sẵn 3 tab Chrome trên `https://rideeat.lephuu.id.vn`:
> - Tab 1 (**A**): Khách hàng (`customer@rideeat.vn` / `Password123!`)
> - Tab 2 (**B**): Chủ quán (`restaurant@rideeat.vn` / `Password123!`)
> - Tab 3 (**B** hoặc điện thoại): Tài xế (`driver@rideeat.vn` / `Password123!`)

#### Kịch bản Demo 3.1: Đặt món 3 vai trò đồng thời & Tự động hủy quá 5 phút (3.0 phút)
1. **A** mở tab Khách → vào **Đặt món** → chỉ cho thầy thấy quán duy nhất **`Bếp Trung Tâm RideEat Kitchen - Đa Ẩm Thực`** với 30 món chia theo danh mục lọc trực tiếp → thêm 1–2 món → mở Giỏ hàng → bấm **Đặt món**.
2. **B** chỉ sang tab **Chủ quán** và tab **Tài xế**:
   - **Điểm nhấn nghiệp vụ:** Ngay khi Khách bấm đặt (`status = pending`), **cả Quán lẫn Tài xế nhận đơn đồng thời** (API `/api/food/orders/available` trả đơn `pending` cho Tài xế ngay lập tức).
   - **B** bấm **`✓ Nhận đơn`** ở tab Quán (`confirmed`): chỉ cho thầy thấy nút **`🍳 Bắt đầu làm món`** lúc này đang khóa với thông báo *"Chờ Tài xế cùng nhận đơn trước khi nấu"*.
   - **B** chuyển sang tab **Tài xế** bấm **`✓ NHẬN ĐƠN GIAO MÓN`** (`POST /api/food/orders/{id}/assign-driver`): gán `driver_id` mà **không nhảy vội sang đang giao** vì bếp chưa nấu.
   - Quay lại tab **Chủ quán**: tên tài xế hiện lên ngay, nút **`🍳 Bắt đầu làm món`** sáng lên → B bấm nấu (`preparing`).
   - Tab **Tài xế** tự cập nhật từ *"Chờ quán nhận & nấu"* sang **`Đã lấy món (#PIN) • Bắt đầu giao`** (`POST /pickup` → `delivering`) → bấm **`Giao xong`** (`POST /complete` → `completed`).
3. **A** giải thích nhanh 2 điểm kỹ thuật đằng sau demo vừa rồi:
   - **Cô lập JWT theo từng tab (`sessionStorage`):** Trong `web-admin/src/services/ApiClient.js`, mỗi tab giữ token riêng nên demo 3 vai trò trên cùng 1 trình duyệt không bao giờ bị ghi đè quyền `RBAC` (tránh lỗi `HTTP 403`).
   - **Tự động hủy đơn quá 5 phút:** Trong `services/food-service/app/main.py` và `service.py`, background task chạy mỗi 30 giây (và kiểm tra tức thì khi query đơn) tự chuyển các đơn `pending`/`confirmed`/`preparing` quá 5 phút sang `cancelled` rồi phát event Kafka `order.cancelled` + WebSocket để tránh kẹt đơn treo.

#### Kịch bản Demo 3.2: Đặt xe & Chat Real-time (2.0 phút)
1. **A** vào tab Khách → **Đặt xe** → chọn điểm đi/đến (hoặc gõ tìm địa chỉ qua Nominatim) → bản đồ Leaflet vẽ tuyến đường thật từ OSRM kèm ước tính giá 4 loại xe (`motorbike`, `car_4`, `car_7`, `luxury`) → bấm **Đặt xe**.
2. **B** ở tab **Tài xế** nhận cuốc → nhấn mở **Chat** gửi 1 tin nhắn cho Khách → **A** nhận tin nhắn real-time trên tab Khách (WebSocket `/ws/rides/{ride_id}`) → **B** hoàn thành chuyến đi.

#### Kịch bản Demo 3.3: Bảo mật phân quyền, Upload ảnh Cloud & Giao diện Mobile (1.0 phút — Nói lướt có trọng điểm)
1. **A** đăng xuất 1 tab, bấm thử tab **Tài xế / Quán / Admin** trên màn hình Đăng nhập: chỉ rõ **nút Google/Firebase bị ẩn và chặn cả ở backend** (`services/auth-service/app/service.py`), chỉ cho phép **Khách hàng** đăng nhập Google; đối tác phải dùng tài khoản nội bộ đã duyệt.
2. **B** chỉ nhanh nút **Đổi avatar** / **Ảnh món ăn** / **Ảnh GPLX** upload thẳng lên **Cloudinary** (`web-admin/src/services/cloudStorage.js`) không tốn dung lượng đĩa máy chủ EC2, và mở điện thoại (hoặc DevTools `375x812`) lướt nhanh giao diện mobile không tràn ngang, không che nút.

---

### Phần 4: Giải Phẫu Kỹ Thuật Sâu & OOP Design Patterns (10:30 – 14:30 | 4.0 phút | Thành viên B — ĐIỂM MẠNH 3)

- **Màn hình hiển thị:** Mở VS Code (mở sẵn 4 tab code để chuyển trong 1 giây, không mất công tìm file lúc thuyết trình):
  1. `services/ride-service/app/pricing_strategy.py`
  2. `services/food-service/app/models.py`
  3. `services/notification-service/app/channels.py`
  4. `services/common/messaging/kafka_bus.py` & `services/common/cache/redis_client.py`

- **Trình bày theo cấu trúc "Vấn đề → Pattern áp dụng → File chứng minh":**
  1. **Strategy + Decorator + Factory Pattern** (`services/ride-service/app/pricing_strategy.py`, `services/payment-service/app/payment_strategy.py`, `services/promo-service/app/discount_strategy.py`):
     - Tính giá 4 loại xe bằng `MotorbikePricingStrategy`, `Car4PricingStrategy`, `Car7PricingStrategy`, `LuxuryPricingStrategy` kế thừa `IRidePricingStrategy`.
     - Giờ cao điểm / trời mưa không viết `if/else` rải rác mà bọc bằng `SurgePricingDecorator` (hệ số 1.0–5.0) thông qua `RidePricingFactory`.
     - Tương tự ở thanh toán (`WalletPaymentStrategy`, `CashPaymentStrategy`, `VNPayPaymentAdapter`, `MoMoPaymentAdapter`) và khuyến mãi (`PercentageDiscountStrategy`, `FixedAmountDiscountStrategy`). Muốn thêm loại xe hay ví mới chỉ cần thêm class mới (Open/Closed Principle).
  2. **State Machine đóng gói trong Domain Entity** (`services/food-service/app/models.py`, `services/ride-service/app/models.py`):
     - Mọi bước chuyển trạng thái đơn (`confirm_by_restaurant`, `mark_preparing`, `assign_driver`, `start_delivery`, `complete_delivery`, `cancel_order`) nằm trong chính class `FoodOrder`. Gọi sai thứ tự sẽ ném `InvalidStateTransitionException` trả HTTP 409, ngăn lỗi dữ liệu ngay từ tầng Domain.
  3. **Event-Driven (Observer / Pub-Sub) với Kafka KRaft & Composite Pattern** (`services/common/messaging/kafka_bus.py`, `services/notification-service/app/channels.py`):
     - Khi đơn đặt món hoàn tất hay bị hủy, `food-service` chỉ phát `DomainEvent` lên Kafka (`order.created`, `order.confirmed`, `order.preparing`, `order.completed`, `order.cancelled`).
     - `payment-service` và `notification-service` tự lắng nghe bất đồng bộ; riêng `notification-service` dùng `CompositeNotificationDispatcher` phát song song qua `FCMNotificationChannel`, `WebSocketNotificationChannel`, `EmailNotificationChannel`.
  4. **Redis cho 3 bài toán tốc độ cao** (`services/common/cache/redis_client.py`, `services/food-service/app/cart_manager.py`):
     - **Cache thực đơn:** giảm truy vấn PostgreSQL mỗi lần khách mở quán, tự xóa cache khi quán thêm/sửa món.
     - **Giỏ hàng có TTL 30 phút (`RedisCartManager`):** dữ liệu tạm không làm phình bảng Postgres.
     - **Redis Geo (`GEOADD` / `GEORADIUS`):** lưu tọa độ tài xế và tìm tài xế trong bán kính `radius_km` trong vài mili-giây.
  5. **Generic Repository & Shared Security** (`services/common/domain/base_repository.py`, `services/common/security/firebase_auth.py`):
     - Toàn bộ 9 service kế thừa `SqlAlchemyRepository[T]` tránh lặp code CRUD, và dùng chung dependency `RequireRole(UserRole.DRIVER, ...)` để kiểm tra RBAC đồng nhất.

---

### Phần 5: Triển Khai Production Trên AWS, Giám Sát & Kiểm Thử Tự Động (14:30 – 17:30 | 3.0 phút | Thành viên A + B — ĐIỂM MẠNH 4)

1. **Hạ tầng Cloud thực tế (A — 1.0 phút):**
   - Mở **AWS Console (Singapore `ap-southeast-1`)** cho thầy thấy máy ảo EC2 `rideeat-soa` (`i-091308a60b5bd33b6`, `m7i-flex.large`, 8 GB RAM) đang chạy **17 container Docker** qua `docker-compose.yml` + `docker-compose.domain.yml`.
   - Giải thích **Cloudflare Tunnel (`rideeat-cloudflared`)**: EC2 không cần mở public port `80`, `443`, `5432`, `9092` ra Internet (chỉ mở duy nhất SSH 22), toàn bộ traffic đi qua đường hầm mã hóa ra domain HTTPS `rideeat.lephuu.id.vn` và `grafana.lephuu.id.vn`.
2. **Giám sát hệ thống live bằng Prometheus + Grafana (A — 1.0 phút):**
   - Mở `https://grafana.lephuu.id.vn` (đăng nhập sẵn trước giờ): chỉ cho thầy thấy biểu đồ thực tế vừa tăng lên nhờ các request trong phần demo vừa rồi (tổng request, độ trễ trung bình, histogram latency, Kafka events theo topic được scrape từ `/metrics` của cả 9 service trong `services/common/observability/telemetry.py`).
3. **Kiểm thử tự động Postman + Newman & CI/CD (B — 1.0 phút):**
   - Mở PowerShell chạy trực tiếp 1 lệnh trước mặt hội đồng:
     ```powershell
     npx --yes newman run postman/rideeat-collection.json -e postman/environment.domain.json
     ```
   - Chờ ~8 giây hiện bảng kết quả **35/35 requests PASS, 37/37 assertions PASS, 0 lỗi** quét qua đủ 9 microservices trên AWS (kèm cả luồng đặt món 3 vai trò vừa demo).
   - Nhắc nhanh CI/CD `.github/workflows/main.yml` tự kiểm tra cú pháp Python (`flake8`), unit test OOP (`tests/test_oop_core.py`), build React và kiểm tra `docker-compose.yml` mỗi lần push code.

---

### Phần 6: Hạn Chế Hiện Tại & Hướng Phát Triển (17:30 – 19:00 | 1.5 phút | Thành viên B — Nói lướt trung thực)

> **Nguyên tắc ghi điểm với giảng viên:** Chủ động nêu rõ giới hạn trước khi thầy hỏi sẽ tạo ấn tượng rất trung thực và chuyên nghiệp, tránh bị bắt bẻ lúc phản biện.

- **Gợi ý lời thoại (B):**
  > "Bên cạnh các phần đã chạy thật trên AWS, nhóm em cũng xin trình bày thẳng 4 điểm hiện mới ở mức nền tảng hoặc giả lập để phát triển tiếp:
  > 1. **Cổng thanh toán VNPay / MoMo:** Đã tách chuẩn `VNPayPaymentAdapter` và `MoMoPaymentAdapter`, nhưng hiện chưa ký hợp đồng sandbox doanh nghiệp nên xử lý mô phỏng trên ví nội bộ.
  > 2. **ELK Stack & OpenTelemetry:** Trong `services/common/observability/telemetry.py` nhóm đã chuẩn hóa log JSON theo định dạng ELK (`ELKJsonLogFormatter`) và gắn `X-Correlation-ID` xuyên suốt request, nhưng chưa chạy thêm cụm Elasticsearch/Kibana hay Jaeger lên EC2 để giữ RAM ổn định cho 17 container hiện tại.
  > 3. **Một số thẻ thống kê giao diện:** Các chỉ số như doanh thu đầu ngày của Quán, thu nhập ngày của Tài xế và điểm hạng thành viên Loyalty hiện vẫn khởi tạo giá trị mẫu trên frontend, chưa tổng hợp hoàn toàn từ sổ cái backend.
  > 4. **Mở rộng quy mô:** Giai đoạn tiếp theo có thể tách PostgreSQL sang Amazon RDS, dùng Amazon MSK cho Kafka và chuyển sang Kubernetes/ECS khi tải tăng cao."

---

### Phần 7: Tổng Kết & Chuyển Sang Hỏi Đáp (19:00 – 20:00 | 1.0 phút | Thành viên A)

- **Gợi ý lời thoại (A):**
  > "Tóm lại, RideEat hoàn thành đầy đủ vòng đời một hệ thống SOA: 9 microservices tách schema dữ liệu, giao tiếp đồng bộ qua Nginx Gateway và bất đồng bộ qua Kafka/WebSocket, chuẩn hóa OOP Design Patterns, kiểm thử tự động 35/35 API bằng Newman và vận hành thật 24/7 trên AWS EC2 kèm giám sát Grafana. Em cảm ơn thầy cô đã lắng nghe, nhóm em xin mời thầy cô đặt câu hỏi ạ."

---

## 4. Bảng Giải Thích Đầy Đủ Toàn Bộ Công Nghệ Đã Áp Dụng

*(Bảng này giúp cả 2 thành viên trả lời nhanh câu hỏi "Công nghệ X là gì, dùng ở chỗ nào và tại sao lại chọn nó?")*

### 3.1. Nhóm Backend & Kiến Trúc Microservices

| Công nghệ | Là gì (ngắn gọn) | Dùng ở đâu trong RideEat | Lý do chọn & đánh đổi (ADR) | Khi nói |
|---|---|---|---|---|
| **Python 3.11 + FastAPI (`>=0.110`) + Uvicorn** | Framework web Python bất đồng bộ (`async/await`), tự sinh tài liệu OpenAPI/Swagger. | Toàn bộ 9 microservices trong `services/*/app/main.py`, `routes.py`. | **Chọn thay cho Django/Flask:** FastAPI nhẹ, hỗ trợ native `async/await` (phù hợp WebSocket, Kafka, gọi liên service không block) và validate tự động qua Pydantic. Đánh đổi: phải tự tổ chức lớp Repository/Service (nhóm đã giải quyết bằng `services/common/`). | **Nói sâu** |
| **Pydantic v2 (`>=2.6`) & `pydantic-settings`** | Thư viện kiểm tra kiểu dữ liệu (DTO/Schema) và đọc biến môi trường. | `services/*/app/schemas.py`, `services/common/contracts/dtos.py`, `config.py`. | Đảm bảo hợp đồng dữ liệu (Data Contract) chặt giữa các service; tự trả lỗi 422 rõ ràng khi client gửi sai định dạng. | Nói vừa |
| **SQLAlchemy 2.0 Async + `asyncpg`** | ORM Python phiên bản bất đồng bộ kết hợp driver PostgreSQL tốc độ cao. | `services/common/db/base.py`, `base_repository.py`, `services/*/app/models.py`. | Tránh viết SQL lặp, ngăn SQL Injection, cho phép dùng chung `SqlAlchemyRepository[T]` cho cả 9 service; dùng `aiosqlite` khi chạy unit test nhanh không cần DB thật. | **Nói sâu** |
| **HTTPX Async (`InterServiceHttpClient`)** | Thư viện gọi HTTP bất đồng bộ giữa các microservice. | `services/common/http_client.py` (ví dụ `ride-service` gọi `map-service`, `food-service` gọi `promo-service`). | Hỗ trợ timeout, truyền `X-Correlation-ID` giữa các service để truy vết request liên dịch vụ. | Nói vừa |

### 3.2. Nhóm Cơ Sở Dữ Liệu, Cache & Nhắn Tin Bất Đồng Bộ

| Công nghệ | Là gì (ngắn gọn) | Dùng ở đâu trong RideEat | Lý do chọn & đánh đổi (ADR) | Khi nói |
|---|---|---|---|---|
| **PostgreSQL 15 Alpine** | Hệ quản trị CSDL quan hệ chuẩn ACID. | Container `rideeat-postgres`, khởi tạo 8 schema riêng tại `monitoring/init-db.sql`. | **Chọn 1 Postgres tách 8 schema thay vì 8 container DB riêng:** Giữ nguyên nguyên tắc cô lập dữ liệu (Schema-per-Service) mà vẫn tiết kiệm RAM trên EC2 8 GB; dễ tách sang 8 RDS riêng về sau. | **Nói sâu** |
| **Redis 7 Alpine** | Kho dữ liệu In-Memory cực nhanh (Key-Value + Geo-Spatial + TTL). | Container `rideeat-redis`, `services/common/cache/redis_client.py`, `services/food-service/app/cart_manager.py`, `map-service`, `rating-service`. | Giải quyết 3 việc mà Postgres làm chậm hơn: cache thực đơn, lưu giỏ hàng tự hết hạn sau 30 phút (TTL), và tìm tài xế gần nhất bằng `GEOADD`/`GEORADIUS`. | **Nói sâu** |
| **Apache Kafka 3.6 (KRaft mode) + `aiokafka`** | Nền tảng truyền tải sự kiện phân tán (Message Broker). | Container `rideeat-kafka`, `services/common/messaging/kafka_bus.py`, `payment-service/app/event_handlers.py`, `notification-service/app/event_handlers.py`. | **Chọn Kafka KRaft thay vì gọi REST nối chuỗi:** Tách rời (decouple) bên phát sự kiện (`ride-service`, `food-service`) khỏi bên xử lý (`notification`, `payment`); dùng KRaft bỏ được ZooKeeper nên nhẹ hơn 1 container. | **Nói sâu** |
| **WebSocket** | Giao thức kết nối hai chiều liên tục giữa trình duyệt và server. | `services/ride-service/app/websocket_manager.py` (`/ws/rides/{id}`), `services/food-service/app/service.py` (`/ws/orders/{id}`), `nginx/nginx.conf`. | Cập nhật tọa độ GPS tài xế, tin nhắn chat và trạng thái đơn hàng tức thì mà không phải reload trang. | **Nói sâu** |

### 3.3. Nhóm API Gateway, Frontend & Tích Hợp Bên Thứ Ba

| Công nghệ | Là gì (ngắn gọn) | Dùng ở đâu trong RideEat | Lý do chọn & đánh đổi (ADR) | Khi nói |
|---|---|---|---|---|
| **Nginx 1.25 (API Gateway & Static SPA)** | Reverse Proxy hiệu năng cao đóng 2 vai: API Gateway và máy chủ phát file tĩnh React. | `nginx/nginx.conf` (cổng `8080`), `web-admin/nginx-spa.conf` (cổng `3000`). | Tập trung routing 9 service vào 1 cổng duy nhất, gắn Rate Limiting (`auth_limit`, `api_limit`), upgrade WebSocket và tự giải phân giải DNS Docker mỗi 5s (`resolver 127.0.0.11 valid=5s`). | **Nói sâu** |
| **React 18 + Vite 5 + `motion` + `styled-components` + `lucide-react`** | Thư viện UI SPA xây dựng giao diện 4 vai trò trên cùng 1 ứng dụng web. | `web-admin/src/App.jsx`, `web-admin/src/components/`, `web-admin/src/services/ApiClient.js`. | Vite build bản production gọn nhanh; tách tầng gọi API hướng đối tượng trong `ApiClient.js` có cô lập token theo tab (`sessionStorage`) và đồng bộ đa tab qua `BroadcastChannel`. | Nói vừa |
| **Leaflet + OpenStreetMap (Nominatim & OSRM)** | Thư viện bản đồ mở + dịch vụ tìm địa chỉ và chỉ đường miễn phí. | `services/map-service/app/adapters.py`, `web-admin/src/App.jsx`, `ApiClient.js`. | **Chọn thay cho Google Maps API:** Không tốn phí thẻ tín dụng cho đồ án, có sẵn Adapter (`NominatimGeocodingAdapter`, `OSRMRoutingAdapter`) và thuật toán A* / Haversine dự phòng khi mạng ngoài chậm. | Nói vừa |
| **Firebase Auth (Client SDK + `firebase-admin`) & JWT HS256** | Đăng nhập Google OAuth cho Khách hàng + token JWT tự ký cho hệ thống nội bộ. | `services/common/security/firebase_auth.py`, `services/auth-service/app/service.py`, `web-admin/src/services/firebaseClient.js`. | Khóa Google OAuth chỉ cho vai trò `CUSTOMER` ở cả UI lẫn Backend (`403` với Tài xế/Quán/Admin); token nội bộ dùng chuẩn Bearer JWT + Refresh Token + `RequireRole` RBAC. | **Nói sâu** |
| **Cloudinary (Unsigned Upload Preset)** | Dịch vụ lưu trữ & phân phối ảnh qua CDN miễn phí. | `web-admin/src/services/cloudStorage.js` (upload Avatar, ảnh món ăn, ảnh GPLX tài xế). | **Chọn thay cho Firebase Storage (đòi bật Blaze trả phí) và lưu ổ đĩa local:** Miễn phí, ảnh tải nhanh qua CDN, database chỉ lưu URL gọn nhẹ. | Nói lướt |
| **Google Gemini AI API** | Mô hình ngôn ngữ lớn hỗ trợ tư vấn món ăn & giải đáp giá cước. | `services/food-service/app/ai_recommender.py`, `services/ride-service/app/ai_assistant.py`, widget AI trong `App.jsx`. | Tăng trải nghiệm người dùng khi gợi ý món theo thời tiết/ngân sách, có logic gợi ý nội bộ dự phòng khi chưa cấu hình API key. | Nói lướt |

### 3.4. Nhóm Hạ Tầng Cloud, Giám Sát & Kiểm Thử

| Công nghệ | Là gì (ngắn gọn) | Dùng ở đâu trong RideEat | Lý do chọn & đánh đổi (ADR) | Khi nói |
|---|---|---|---|---|
| **Docker & Docker Compose** | Đóng gói từng service thành container độc lập và chạy đồng loạt cả cụm 17 container. | `docker-compose.yml`, `docker-compose.domain.yml`, `services/*/Dockerfile`, `web-admin/Dockerfile.prod`. | Loại bỏ lỗi "chạy trên máy em được, lên server lỗi"; tái lập nguyên môi trường chỉ bằng 1 lệnh `docker compose up -d --build`. | **Nói sâu** |
| **AWS EC2 (`ap-southeast-1` Singapore)** | Máy chủ ảo đám mây chạy 24/7 (`m7i-flex.large`, 2 vCPU, 8 GB RAM, 30 GB EBS). | Instance `i-091308a60b5bd33b6` (`13.212.222.232`). | Chọn Singapore để độ trễ từ Việt Nam thấp (~30–40ms); dùng gói AWS Free Plan + Credit $100 không tốn chi phí thật. | **Nói sâu** |
| **Cloudflare Tunnel (`cloudflared`)** | Đường hầm outbound mã hóa kết nối trực tiếp Docker nội bộ ra domain HTTPS công khai. | Container `rideeat-cloudflared` trong `docker-compose.domain.yml`, domain `rideeat.lephuu.id.vn` & `grafana.lephuu.id.vn`. | Có ngay chứng chỉ SSL/HTTPS xanh (bắt buộc để chạy GPS trình duyệt và Google Login) mà **không cần mở port inbound** trên Security Group của AWS EC2. | **Nói sâu** |
| **Prometheus + Grafana** | Thu thập chỉ số vận hành (`/metrics`) và vẽ dashboard trực quan theo thời gian thực. | `monitoring/prometheus.yml`, `monitoring/grafana-dashboard.json`, `services/common/observability/telemetry.py`. | Theo dõi trực tiếp lưu lượng request, tỷ lệ lỗi 5xx, độ trễ (histogram) và lượng sự kiện Kafka của cả 9 microservices tại `https://grafana.lephuu.id.vn`. | **Nói sâu** |
| **Postman + Newman & GitHub Actions + Puppeteer** | Bộ kiểm thử API tự động (CLI), pipeline CI/CD và kiểm thử giao diện headless. | `postman/rideeat-collection.json`, `postman/environment.domain.json`, `.github/workflows/main.yml`, `web-admin/verify-build.js`. | Newman chạy 1 lệnh kiểm chứng 35/35 API trên AWS trong ~8 giây; `verify-build.js` mở headless Chromium kiểm tra web build không bị màn hình trắng trước khi deploy. | **Nói sâu** |

---

## 5. Phương Án Dự Phòng Khi Gặp Sự Cố (Backup Plan)

| Sự cố có thể xảy ra | Cách xử lý bình tĩnh trong 10 giây |
|---|---|
| **Wi-Fi hội trường chập chờn / chặn domain** | Phát 4G/5G từ điện thoại sang laptop ngay lập tức. Toàn bộ hệ thống đang nằm trên AWS Singapore nên 4G truy cập rất mượt (~40ms). |
| **Tab Tài xế lỡ nhận đơn chậm** | Chờ tối đa 2.5 giây (chu kỳ polling dự phòng) hoặc bấm `F5` nhẹ trên tab đó. Nhờ token lưu trong `sessionStorage`, 3 tab không bị lẫn quyền. |
| **Bị lỗi 403/401 do token hết hạn (sau 60 phút)** | Đăng xuất và đăng nhập lại nhanh bằng nút chọn vai trò (đã điền sẵn email/mật khẩu demo), mất 3 giây. |
| **EC2 gặp sự cố đột xuất không vào được** | Chạy `START_RIDEEAT.bat` (Docker local) làm phương án dự phòng cuối, hoặc trình bày kết quả Newman + ảnh/code trực tiếp trên VS Code. |

---

## 6. Phương Án Rút Gọn 10 Phút (Nếu Hội Đồng Cắt Bớt Thời Gian)

Nếu đến lượt nhóm mà thầy cô báo chỉ còn **10 phút**, cắt bỏ phần giải thích chi tiết từng service và chạy đúng 4 khối sau:
1. **00:00 – 01:30 (A):** Giới thiệu đề tài + chiếu sơ đồ 9 microservices tách schema + Nginx Gateway.
2. **01:30 – 05:30 (A + B):** Demo trực tiếp luồng **Đặt món 3 vai trò đồng thời** (Khách → Quán & Tài xế cùng nhận → Bếp nấu → Giao xong) + nói nhanh cơ chế tự hủy quá 5 phút & cô lập JWT `sessionStorage`.
3. **05:30 – 07:30 (B):** Mở nhanh `pricing_strategy.py` (Strategy + Decorator) và `food-service/app/models.py` (State Machine) + giải thích vai trò Kafka & Redis.
4. **07:30 – 10:00 (A + B):** Mở AWS EC2 + Grafana live → chạy `newman` pass **35/35** → nêu trung thực 3 hướng phát triển (ELK, OpenTelemetry, cổng thanh toán thật) → kết thúc.

---

## 7. Bộ Câu Hỏi Phản Biện Thường Gặp & Gợi Ý Trả Lời

1. **SOA và Microservices trong bài của nhóm khác nhau chỗ nào?**
   - *Trả lời:* SOA nhấn mạnh việc chia hệ thống thành các dịch vụ tái sử dụng qua hợp đồng giao tiếp rõ ràng (Data Contracts trong `services/common/contracts/`). Nhóm em triển khai SOA theo phong cách Microservices hiện đại: mỗi dịch vụ quản lý 1 bounded context độc lập, có schema dữ liệu riêng, đóng gói bằng Docker riêng và giao tiếp không qua ESB cồng kềnh mà qua REST nhẹ (Nginx Gateway) + Event Broker (Kafka).
2. **Tại sao cả 9 service lại dùng chung 1 container PostgreSQL? Như vậy có vi phạm Database-per-Service không?**
   - *Trả lời:* Về logic là **tách hoàn toàn** vì mỗi service chỉ kết nối vào 1 schema riêng (`DB_SCHEMA=food_schema`, `ride_schema`...) và tuyệt đối không `JOIN` chéo bảng của service khác. Nhóm đặt chung 1 instance PostgreSQL vật lý để tối ưu RAM khi triển khai 17 container trên 1 máy EC2 8 GB; khi lên production quy mô lớn chỉ cần đổi biến `DATABASE_URL` từng service sang 8 RDS riêng mà không sửa 1 dòng code nghiệp vụ.
3. **Nếu 2 tài xế bấm nhận cùng 1 đơn đồ ăn hoặc cùng 1 cuốc xe thì xử lý sao?**
   - *Trả lời:* Khi tài xế gửi `POST /assign-driver`, `FoodOrder.assign_driver` kiểm tra `if self.driver_id and self.driver_id != clean_driver_id` sẽ ném `BusinessRuleViolationException` (HTTP 400) báo *"Đơn hàng đã có tài xế khác nhận"*. Tương tự ở `ride-service`, chỉ cuốc ở trạng thái `searching` mới cho phép nhận, tài xế bấm sau sẽ nhận thông báo lỗi và đóng popup.
4. **Tại sao lại cần Kafka khi các service gọi HTTP trực tiếp cho nhau cũng được?**
   - *Trả lời:* Gọi HTTP trực tiếp tạo phụ thuộc chặt: ví dụ khi đơn giao xong, nếu `notification-service` đang bảo trì mà `food-service` gọi đồng bộ thì đơn bị chậm hoặc lỗi theo. Dùng Kafka, `food-service` chỉ cần phát sự kiện `order.completed` là xong ngay; `payment-service` và `notification-service` tự đọc và xử lý độc lập, nếu tạm tắt thì khi bật lại vẫn đọc tiếp không mất sự kiện.
5. **Nếu Kafka bị tắt giữa chừng thì hệ thống có chết luôn không?**
   - *Trả lời:* Không chết. Trong `KafkaEventBus` và các hàm `expire_stale_food_orders` / service layer, việc gửi sự kiện có bọc xử lý ngoại lệ để không làm sập luồng chính, đồng thời các tác vụ ghi dữ liệu cốt lõi vẫn lưu an toàn vào PostgreSQL.
6. **Xác thực JWT và Firebase trong dự án phối hợp thế nào? Tại sao lại khóa Google Login của Tài xế và Quán?**
   - *Trả lời:* Khi Khách bấm Google Login, Frontend lấy Firebase ID Token gửi lên `POST /api/auth/google/exchange`. Backend dùng `firebase-admin` xác thực chữ ký token đó, tạo hoặc lấy tài khoản vai trò `customer`, rồi cấp cặp `access_token` (JWT HS256) và `refresh_token` nội bộ. Nhóm khóa Google Login cho Tài xế, Quán và Admin ở cả giao diện lẫn backend (`403 Forbidden`) vì ngoài thực tế đối tác và quản trị viên phải qua quy trình duyệt hồ sơ (CCCD, GPLX, quán ăn), không thể để người lạ tự đăng nhập bằng Gmail cá nhân vào nhận cuốc hay sửa menu.
7. **Tại sao mở nhiều tab trên cùng trình duyệt lại hay bị lỗi phân quyền và nhóm xử lý thế nào?**
   - *Trả lời:* Nếu lưu JWT trong `localStorage`, mọi tab cùng domain dùng chung 1 token nên tab đăng nhập sau sẽ ghi đè token của tab trước, gây lỗi `HTTP 403` do `RequireRole` từ chối sai vai trò. Nhóm chuyển sang ưu tiên lưu token theo từng tab trong `sessionStorage` tại `web-admin/src/services/ApiClient.js`, giúp demo đồng thời Khách, Quán, Tài xế trên cùng trình duyệt mà không đụng quyền nhau.
8. **Redis đang dùng làm gì? Nếu xóa sạch dữ liệu trong Redis thì có mất đơn hàng không?**
   - *Trả lời:* Không mất đơn hàng hay tiền trong ví vì mọi dữ liệu giao dịch cốt lõi nằm trong PostgreSQL. Redis chỉ giữ 3 loại dữ liệu tạm/tốc độ cao: cache thực đơn (mất thì lần đọc sau tự nạp lại từ Postgres), giỏ hàng tạm TTL 30 phút và vị trí GPS tức thời của tài xế.
9. **Cơ chế tự động hủy đơn quá 5 phút hoạt động ra sao? Có sợ hủy nhầm đơn tài xế đang đi giao không?**
   - *Trả lời:* Trong `services/food-service/app/repositories.py`, hàm `list_expired_active_orders` chỉ quét các đơn có `status IN ('pending', 'confirmed', 'preparing')` quá 5 phút, **tuyệt đối không đụng** tới đơn `delivering` (tài xế đang giao) hay `completed`. Quá trình quét chạy định kỳ 30 giây/lần trong `lifespan` của `main.py` và chạy kèm trước các truy vấn danh sách đơn để đảm bảo trạng thái luôn chính xác tức thì.
10. **Tại sao dùng Cloudflare Tunnel thay vì mở port 80/443 trực tiếp trên AWS EC2?**
    - *Trả lời:* Dùng Cloudflare Tunnel (`cloudflared`) cho 2 lợi ích lớn: thứ nhất là bảo mật tốt hơn vì toàn bộ port ứng dụng (`8080`, `3000`, `5432`, `9092`, `3001`) đều đóng chặt trên AWS Security Group, không lộ IP gốc của máy chủ; thứ hai là có sẵn HTTPS hợp lệ từ Cloudflare Edge giúp trình duyệt cho phép lấy GPS thật và chạy Google OAuth mà không cần tự cấu hình gia hạn Certbot.
11. **Nếu hệ thống tăng lên 10.000 người dùng cùng lúc, nút thắt cổ chai ở đâu và mở rộng thế nào?**
    - *Trả lời:* Hiện tại tất cả 17 container đang nằm trên 1 node EC2 duy nhất. Để scale ngang: (1) chuyển từ Docker Compose sang **Amazon ECS / Kubernetes** nhân bản các stateless service (`ride-service`, `food-service`, `auth-service`) sau Load Balancer; (2) tách PostgreSQL sang **Amazon RDS** có Read Replica và connection pool (PgBouncer); (3) tách Redis sang **ElastiCache** và Kafka sang **Amazon MSK** với nhiều partition hơn để nhiều consumer instance cùng xử lý song song.
12. **Vì sao chưa cài đủ ELK Stack và OpenTelemetry dù có nhắc tới trong tài liệu?**
    - *Trả lời:* Nhóm đã chuẩn bị sẵn tầng nền trong `services/common/observability/telemetry.py` (`ELKJsonLogFormatter` xuất log JSON chuẩn và middleware gắn `X-Correlation-ID` + `X-Response-Time-Ms`), đồng thời đã vận hành hoàn chỉnh **Prometheus + Grafana**. Nhóm chủ động chưa triển khai thêm cụm Elasticsearch/Logstash/Kibana (ngốn thêm 2–4 GB RAM) lên con EC2 8 GB đang chạy 17 container để đảm bảo độ ổn định cao nhất khi chạy thật, và đưa ELK/Jaeger vào hướng phát triển khi tách hạ tầng monitoring riêng.


---

## 8. Phụ Lục Trả Lời Sâu: Mở Rộng Hệ Thống Lên 10.000 Người Dùng & Các Dịch Vụ AWS (ECS, RDS, MSK, ElastiCache)

### 8.1. Khi tăng lên 10.000 người dùng cùng lúc, nút thắt cổ chai ở đâu và mở rộng thế nào?

Hiện tại toàn bộ **17 container** (9 microservice, Nginx, Frontend, Postgres, Redis, Kafka, Prometheus, Grafana, cloudflared) đang nằm gọn trên **1 máy EC2 duy nhất (`8 GB RAM`)**. Khi tăng lên **10.000 người dùng đồng thời (concurrent users)**, hệ thống sẽ nghẽn ở **4 nút thắt cổ chai**:

1. **Nút thắt 1 — Compute & Single Node (1 máy chủ, mỗi service chỉ có 1 container):**
   - Lúc cao điểm (VD 12h trưa đặt cơm đồng loạt), hàng nghìn request vào `/api/food`, `/api/rides`, `/api/auth` cùng dồn vào 1 container sẽ làm **CPU/RAM 100%** và nghẽn toàn bộ hệ thống (*Single Point of Failure*).
   - **Cách giải quyết:** Vì các service của RideEat thiết kế **Stateless** (trạng thái đơn/ví/giỏ hàng đều lưu ở DB/Redis chứ không giữ trong RAM của app Python), ta chỉ việc đặt **Application Load Balancer (ALB)** ở trước và dùng **Amazon ECS** nhân bản mỗi service nặng thành nhiều container song song (ví dụ 5 container `food-service`, 5 container `ride-service`).
   - *(Chi tiết về WebSocket)*: Khi nhân bản `ride-service` lên nhiều container, gắn thêm **Redis Pub/Sub** làm cầu nối giữa các container để khách nối WebSocket vào container A vẫn nhận được tọa độ GPS do tài xế gửi vào container B.

2. **Nút thắt 2 — Database (1 PostgreSQL dùng chung & cạn kết nối):**
   - Hiện tại 8 schema (`auth_schema`, `food_schema`, `ride_schema`...) dùng chung 1 container `postgres`. Khi nhân bản thành 20–30 container backend, hàng nghìn kết nối mở đồng thời vào 1 Postgres sẽ làm **tràn giới hạn connection** (`too many clients`) và nghẽn I/O đọc/ghi đĩa.
   - **Cách giải quyết:** Đưa DB lên **Amazon RDS (for PostgreSQL)** theo 3 lớp:
     - **Tách DB vật lý thật:** Đổi `DATABASE_URL` để `ride-service`, `food-service`, `payment-service` chạy trên các RDS độc lập hoàn toàn.
     - **Read Replica (Bản sao chỉ đọc):** Mọi thao tác đọc nhiều (xem menu quán, lịch sử chuyến, tìm quán) đọc từ Read Replica; chỉ thao tác ghi (đặt đơn, trừ ví) ghi vào node chính (Primary).
     - **Connection Pooling (PgBouncer / RDS Proxy):** Đặt ở giữa để tái sử dụng kết nối, tránh hàng nghìn container làm quá tải Postgres.

3. **Nút thắt 3 — Cache & GPS thời gian thực (1 container Redis):**
   - RideEat dùng Redis cho cache menu, giỏ hàng, OTP quên mật khẩu và đặc biệt là `GEOADD` / `GEORADIUS` cập nhật GPS tài xế liên tục. Khi 10.000 người dùng + hàng nghìn tài xế gửi GPS mỗi 2–3 giây, 1 container Redis đơn lẻ sẽ bị nghẽn CPU đơn luồng hoặc đầy RAM.
   - **Cách giải quyết:** Chuyển sang **Amazon ElastiCache (Redis Cluster)** để chia tải (sharding) key sang nhiều node Redis và có node dự phòng tự động.

4. **Nút thắt 4 — Message Broker (1 container Kafka, 1 partition):**
   - Hiện tại chỉ có 1 broker Kafka. Nếu topic như `order.created` hay `order.completed` chỉ có 1 partition và 1 consumer (`notification-service`), hàng nghìn sự kiện dồn vào sẽ phải **xếp hàng xử lý tuần tự**, dẫn đến gửi thông báo hoặc cộng tiền bị trễ.
   - **Cách giải quyết:** Chuyển sang **Amazon MSK** (cụm nhiều Kafka Broker) và **chia nhiều Partition** cho mỗi topic (ví dụ `order.created` có 6 partition) → khi đó có thể bật **6 container `notification-service` trong cùng 1 Consumer Group** để xử lý song song 6 luồng cùng lúc.

### 8.2. Giải thích rõ Amazon ECS, Amazon RDS, Amazon MSK & Amazon ElastiCache

| Dịch vụ AWS | Tên đầy đủ & Định nghĩa dễ hiểu | Thay thế cho cái gì trong dự án hiện tại? | Tại sao lên Production phải dùng nó? |
| --- | --- | --- | --- |
| **Amazon ECS** | **Elastic Container Service** — Dịch vụ quản lý và chạy Docker container phân tán trên nhiều máy chủ (hoặc chạy serverless qua **AWS Fargate** không cần tự quản lý EC2). | Thay cho **Docker Compose** đang chạy 17 container trên 1 máy EC2. | • Tự chia container ra nhiều máy chủ thuộc nhiều Availability Zone.<br>• Container nào sập tự khởi động lại.<br>• Hỗ trợ **Auto Scaling**: đông khách tự nhân bản thêm container, vắng khách tự thu gọn để tiết kiệm chi phí. |
| **Amazon RDS** | **Relational Database Service** — Dịch vụ **Database quan hệ được AWS vận hành sẵn** (hỗ trợ PostgreSQL, MySQL...). | Thay cho container **`rideeat-postgres`** tự cài trong Docker. | • AWS tự lo backup tự động hằng ngày, vá lỗi bảo mật, nâng cấp.<br>• Có **Multi-AZ**: node chính sập vì sự cố hạ tầng là tự chuyển sang node dự phòng trong ~1 phút, không mất dữ liệu.<br>• Tạo **Read Replica** dễ dàng để chia tải đọc. |
| **Amazon MSK** | **Managed Streaming for Apache Kafka** — Dịch vụ **cụm Apache Kafka được AWS dựng và quản lý sẵn**. | Thay cho container **`rideeat-kafka`** đơn lẻ tự dựng bằng KRaft. | • Tự dựng cụm Kafka phân tán nhiều node + chia partition + giám sát disk ngoài thực tế rất dễ lỗi.<br>• MSK dựng sẵn cụm nhiều Broker ở nhiều vùng (Multi-AZ), tự nhân bản message chống mất sự kiện và dễ dàng mở rộng throughput khi lượng event tăng vọt. |
| **Amazon ElastiCache** | Dịch vụ **Redis / Memcached được AWS quản lý sẵn**. | Thay cho container **`rideeat-redis`**. | • Hỗ trợ Redis Cluster (chia dữ liệu ra nhiều node) và Failover tự động khi node chính gặp sự cố. |

### 8.3. Mẫu trả lời nhanh ~30 giây trước hội đồng

> *"Thưa thầy, hiện tại nhóm em chạy cả 17 container trên 1 máy EC2 duy nhất để tối ưu chi phí demo, nên khi lên 10.000 người dùng đồng thời sẽ nghẽn ở 3 chỗ: CPU/RAM của các container backend đơn lẻ, giới hạn kết nối vào 1 instance Postgres, và throughput của 1 broker Kafka/Redis.*  
> *Vì các microservice của nhóm đã tách **Stateless** và **Schema-per-Service** sẵn rồi nên khi mở rộng không cần sửa logic nghiệp vụ: (1) đưa các service lên **Amazon ECS** sau **Load Balancer** để auto-scale ngang nhiều bản sao; (2) tách database sang **Amazon RDS** có Read Replica và connection pool; (3) chuyển Redis sang **ElastiCache Cluster** và Kafka sang **Amazon MSK** tăng số partition để nhiều consumer đọc song song ạ."*
