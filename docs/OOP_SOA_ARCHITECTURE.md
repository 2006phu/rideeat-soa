# 🏛️ Tài Liệu Kiến Trúc Hướng Dịch Vụ (SOA) & Lập Trình Hướng Đối Tượng (OOP) — RideEat Super-App

> Tài liệu này đã được đối chiếu 1:1 với mã nguồn thực tế (`services/` và `web-admin/src/services/ApiClient.js`). Xem kèm sơ đồ SVG sắc nét tại [class-diagram-backend.html](./diagrams/class-diagram-backend.html) và [service-communication.html](./diagrams/service-communication.html).

## 1. Tổng Quan Kiến Trúc Hệ Thống (SOA Overview)

**RideEat** là siêu ứng dụng (Super-App) tích hợp **Đặt Xe Công Nghệ (Ride-Hailing)**, **Giao Đồ Ăn (Food Delivery)** và **Ví Điện Tử Đa Kênh (E-Wallet)** thiết kế theo **Service-Oriented Architecture (SOA)** kết hợp **OOP**, **DDD Bounded Contexts** và **SOLID Principles**.

### Sơ Đồ Kiến Trúc Tổng Thể (Mermaid Architecture Diagram)

```mermaid
flowchart TB
    subgraph ClientTier["Tầng Giao Diện & Biên (Client & Edge)"]
        WebAdmin["💻 React 18 Super-App + AdminControlCenter (:3000)"]
        Postman["🧪 Postman / Newman Suite (37 requests)"]
        CF["☁️ Cloudflare Tunnel (HTTPS · rideeat.lephuu.id.vn)"]
    end

    subgraph GatewayTier["Tầng Điều Phối (API Gateway Tier)"]
        Nginx["🛡️ Nginx Gateway (:8080)<br/>Rate Limit 10r/s Auth · 50r/s API · WS Proxy · Docker DNS 5s"]
    end

    subgraph SOATier["Tầng 9 Microservices Độc Lập (SOA Bounded Contexts)"]
        Auth["1. auth-service (:8001)<br/>JWT, RBAC, Google OAuth, OTP Reset"]
        User["2. user-service (:8002)<br/>Profiles, SavedAddress, Driver KYC & QR"]
        Ride["3. ride-service (:8003)<br/>Pricing Strategy, Surge, FSM, Auto-Dispatch, Chat, AI"]
        Food["4. food-service (:8004)<br/>Haversine Radius, Cart, 3-Role FSM, 5m Auto-Cancel, AI"]
        Map["5. map-service (:8005)<br/>OSRM, Nominatim, Haversine, Redis Geo"]
        Payment["6. payment-service (:8006)<br/>Wallet, Payment Strategy/Adapters, VNPay IPN, VAT 8%"]
        Rating["7. rating-service (:8007)<br/>1..5 Star Reviews, Bayesian Weighted Score"]
        Promo["8. promo-service (:8008)<br/>DiscountStrategy, Loyalty Tier, Flash Sale"]
        Notif["9. notification-service (:8009)<br/>9-Topic Kafka Consumer, Composite Push (WS/FCM/Email)"]
    end

    subgraph InfraTier["Tầng Hạ Tầng & Giám Sát (17 Docker Containers)"]
        Postgres[("🐘 PostgreSQL 15<br/>9 Schemas Init (8 Active SQL + map_schema)")]
        Redis[("⚡ Redis 7<br/>Geo · Cart · Dispatch Lock · Weather · OTP · Cache")]
        Kafka[["📨 Apache Kafka (KRaft)<br/>Event-Driven Bus"]]
        Prometheus["📈 Prometheus (:9090)<br/>Scrape /metrics (10s)"]
        Grafana["📊 Grafana (:3001)<br/>grafana.lephuu.id.vn"]
    end

    subgraph ExternalTier["Dịch vụ Bên Ngoài (External APIs)"]
        Ext["🌐 OSRM · Nominatim · WeatherAPI · Gemini AI · VNPay · Firebase · SMTP · Cloudinary"]
    end

    WebAdmin --> CF --> Nginx
    Postman --> Nginx
    Nginx --> Auth & User & Ride & Food & Map & Payment & Rating & Promo & Notif
    Auth & User & Ride & Food & Payment & Rating & Promo & Notif --> Postgres
    Auth & Ride & Food & Map & Rating & Promo --> Redis
    Auth & User & Ride & Food & Payment & Rating & Promo --> Kafka
    Kafka --> Payment
    Kafka --> Notif
    Auth & Ride & Food & Map & Payment & Notif --> Ext
    Prometheus --> Auth & User & Ride & Food & Map & Payment & Rating & Promo & Notif
    Grafana --> Prometheus
```

---

## 2. Chứng Minh 4 Trụ Cột Hướng Đối Tượng (4 Pillars of OOP)

| Trụ Cột OOP | Triển Khai Cụ Thể Trong Mã Nguồn RideEat SOA | Minh Chứng Kỹ Thuật (`file:class`) |
| :--- | :--- | :--- |
| **1. Tính Đóng Gói (Encapsulation)** | Bảo vệ dữ liệu nội tại và các quy tắc bất biến (Domain Invariants) bên trong Entity thay vì để route/controller gán trực tiếp. | `Wallet.deposit()` / `Wallet.debit()` (`services/payment-service/app/models.py`) chặn số dư âm (`InsufficientBalanceException`); `UserAccount.hash_password()` / `verify_password()` (`services/auth-service/app/models.py`) băm PBKDF2-HMAC-SHA256; `Ride` / `FoodOrder` chỉ đổi trạng thái qua method FSM; `BaseApiClient` đóng gói token & correlation header (`web-admin/src/services/ApiClient.js`). |
| **2. Tính Kế Thừa (Inheritance)** | Tái sử dụng khung chung ở tầng ORM, Repository, Service, Strategy và Frontend API Client. | Backend: mọi ORM model kế thừa `BaseORMModel` + `TimestampMixin` (`services/common/db/base.py`); mọi repository kế thừa `BaseRepository[T]`; mọi service kế thừa `BaseApplicationService`; các chiến lược giá kế thừa `BaseVehiclePricingStrategy`; mọi ngoại lệ kế thừa `DomainException`. Frontend: các dịch vụ API kế thừa `BaseApiClient`. |
| **3. Tính Đa Hình (Polymorphism)** | Gọi chung một giao diện trừu tượng nhưng hành vi tự động thay đổi theo đối tượng cụ thể tại runtime, loại bỏ `if/else` cứng nhắc. | `pricing_strategy.calculate_fare(distance_km, duration_minutes)` (`ride-service`), `payment_strategy.execute_payment(tx, wallet_repo)` (`payment-service`), `discount_strategy.compute_discount(...)` (`promo-service`), `channel.send(...)` (`notification-service`), và `handler.handle(event)` (`IEventHandler`). |
| **4. Tính Trừu Tượng (Abstraction)** | Tách biệt hoàn toàn hợp đồng trừu tượng (`ABC` / Interface) khỏi cài đặt hạ tầng cụ thể (PostgreSQL, Redis, Kafka, OSRM, VNPay). | `IRepository[T]`, `ICacheProvider`, `IGeoSpatialProvider`, `IEventPublisher`, `IEventHandler`, `IAuthVerifier`, `IRidePricingStrategy`, `IPaymentStrategy`, `IDiscountStrategy`, `IRoutingProvider`, `IGeocodingProvider`, `INotificationChannel`. |

---

## 3. Sơ Đồ Lớp Backend Thật (Mermaid Class Diagram)

```mermaid
classDiagram
    class IRidePricingStrategy {
        <<interface>>
        +vehicle_type: str
        +base_fare: float
        +per_km_rate: float
        +per_minute_rate: float
        +calculate_fare(distance_km, duration_minutes)* float
    }
    class BaseVehiclePricingStrategy {
        -_vehicle_type: str
        -_base_fare: float
        -_per_km_rate: float
        -_per_minute_rate: float
        +calculate_fare(distance_km, duration_minutes) float
    }
    class MotorbikePricingStrategy
    class Car4PricingStrategy
    class Car7PricingStrategy
    class LuxuryPricingStrategy {
        +calculate_fare(distance_km, duration_minutes) float
    }
    class SurgePricingDecorator {
        -_wrapped: IRidePricingStrategy
        -_surge_multiplier: float
        +calculate_fare(distance_km, duration_minutes) float
    }
    class RidePricingFactory {
        +create_strategy(vehicle_type, surge_multiplier)$ IRidePricingStrategy
    }

    IRidePricingStrategy <|.. BaseVehiclePricingStrategy
    BaseVehiclePricingStrategy <|-- MotorbikePricingStrategy
    BaseVehiclePricingStrategy <|-- Car4PricingStrategy
    BaseVehiclePricingStrategy <|-- Car7PricingStrategy
    BaseVehiclePricingStrategy <|-- LuxuryPricingStrategy
    IRidePricingStrategy <|.. SurgePricingDecorator
    SurgePricingDecorator o--> IRidePricingStrategy : wraps
    RidePricingFactory ..> SurgePricingDecorator : creates

    class IPaymentStrategy {
        <<interface>>
        +execute_payment(tx, wallet_repo)* bool
    }
    class CashPaymentStrategy
    class WalletPaymentStrategy
    class MockGatewayPaymentStrategy
    class VNPayPaymentAdapter
    class MoMoPaymentAdapter
    class CreditCardPaymentAdapter
    class PaymentStrategyFactory {
        +get_strategy(method)$ IPaymentStrategy
    }

    IPaymentStrategy <|.. CashPaymentStrategy
    IPaymentStrategy <|.. WalletPaymentStrategy
    IPaymentStrategy <|.. MockGatewayPaymentStrategy
    IPaymentStrategy <|.. VNPayPaymentAdapter
    IPaymentStrategy <|.. MoMoPaymentAdapter
    IPaymentStrategy <|.. CreditCardPaymentAdapter
    PaymentStrategyFactory ..> IPaymentStrategy : resolves
```

---

## 4. Danh Mục Design Patterns Thực Tế Trong Mã Nguồn

### 4.1. Các Design Patterns ở Backend Python (9 Microservices)
1. **Strategy Pattern:**
   - `ride-service` (`pricing_strategy.py`): `IRidePricingStrategy` → `MotorbikePricingStrategy`, `Car4PricingStrategy`, `Car7PricingStrategy`, `LuxuryPricingStrategy`.
   - `payment-service` (`payment_strategy.py`): `IPaymentStrategy` → `CashPaymentStrategy`, `WalletPaymentStrategy`, `MockGatewayPaymentStrategy`.
   - `promo-service` (`discount_strategy.py`): `IDiscountStrategy` → `PercentageDiscountStrategy`, `FixedAmountDiscountStrategy`.
2. **Decorator Pattern (Open/Closed Principle):**
   - `ride-service` (`pricing_strategy.py`): `SurgePricingDecorator` bọc bất kỳ `IRidePricingStrategy` nào để nhân hệ số giờ cao điểm (`1.2x` khung `07:00–09:00` & `17:00–19:30` UTC+7) và thời tiết mưa thật (`1.25x` khi WeatherAPI báo `precip_mm >= 0.3` hoặc mã mưa thực, chặn trần `5.0x`).
3. **Factory Method Pattern:**
   - `RidePricingFactory` (`ride-service`), `PaymentStrategyFactory` (`payment-service`), `DiscountStrategyFactory` (`promo-service`).
4. **Adapter Pattern:**
   - `map-service` (`adapters.py`): `OSRMRoutingAdapter`, `NominatimGeocodingAdapter` (bọc API công cộng kèm fallback Haversine/Landmark).
   - `payment-service` (`payment_strategy.py`): `VNPayPaymentAdapter`, `MoMoPaymentAdapter`, `CreditCardPaymentAdapter`.
   - `common/security/firebase_auth.py`: `FirebaseAuthVerifier` triển khai `IAuthVerifier`.
5. **Composite Pattern:**
   - `notification-service` (`channels.py`): `CompositeNotificationDispatcher` triển khai `INotificationChannel`, phân phối song song tới `WebSocketNotificationChannel`, `FCMNotificationChannel`, `EmailNotificationChannel`.
6. **State Machine Pattern (Domain FSM & Invariants):**
   - `Ride` (`services/ride-service/app/models.py`): `searching → accepted (arrived / handover_requested) → in_progress → completed / cancelled` (+ `release_driver_for_reassign` quay về `searching`).
   - `FoodOrder` (`services/food-service/app/models.py`): `pending → confirmed → preparing → delivering → completed / cancelled` (+ auto-cancel sau 5 phút nếu chưa có quán/tài xế nhận).
   - `DriverProfile` (`services/user-service/app/models.py`): `pending → approved / rejected` (chỉ `approved` mới được bật `is_online=True`).
   - `PaymentTransaction` (`services/payment-service/app/models.py`): `pending → success / failed`, `success → refunded`.
7. **Observer / Pub-Sub Pattern (Event-Driven Architecture via Kafka):**
   - `IEventPublisher` & `IEventHandler` (`services/common/messaging/`): `KafkaEventBus` phát các topic chi tiết (`ride.created`, `ride.accepted`, `ride.completed`, `ride.cancelled`, `ride.handover_requested`, `ride.driver_rejected`, `ride.chat_message`, `order.created`, `order.confirmed`, `order.preparing`, `order.driver_assigned`, `order.completed`, `order.cancelled`, `order.driver_rejected`, `payment.success`, `payment.failed`, `payment.refunded`, `payment.wallet_topup`, `driver.approved`, `driver.rejected`, `user.registered`, `promo.*`, `rating.created`).
   - Consumers thực tế: `payment-service` (`RideCompletedPaymentHandler`, `OrderCompletedPaymentHandler` nhận `ride.completed`, `order.completed`) và `notification-service` (`KafkaTopicNotificationHandler` nhận 9 topics).
8. **Repository & Unit-of-Work Pattern + Distributed Locking:**
   - `BaseRepository[T]` (`services/common/domain/base_repository.py`) và `DriverAutoDispatcher` (`services/common/domain/auto_dispatcher.py`) dùng Redis lock `rideeat:dispatch:lock:{driver_id}` (TTL 5s) để chống điều phối trùng tài xế.

### 4.2. Các Design Patterns Bổ Trợ ở Frontend (`web-admin/src/services/ApiClient.js`)
Phía React SPA áp dụng OOP mô phỏng/tính ước lượng tức thì tại client (hoạt động song song và đồng bộ với API Gateway):
- `BaseApiClient` và các lớp dịch vụ kế thừa (`AuthApiService`, `UserApiService`, `RideApiService`, `FoodApiService`, `MapApiService`, `PaymentApiService`, `PromoApiService`, `RatingApiService`, `NotificationApiService`, `SystemMonitorService`).
- Các lớp tiện ích OOP phía UI: `AbstractVehicle` (`BikeVehicle`, `Car4SeatVehicle`, `Car7SeatVehicle`, `LuxuryLimousineVehicle`), `NormalPricingStrategy`/`SurgePricingStrategy`/`RainyWeatherPricingStrategy`, `InsuranceFeeDecorator`/`PriorityDispatchDecorator`, `MenuComponent`/`MenuItemLeaf`/`ComboMealComposite`, `MinOrderAmountSpec`/`TimeWindowSpec`, `AuthStrategyFactory`.
