# Mã nguồn Sơ đồ UML Use Case & ERD (PlantUML / DBML)

Tài liệu này đồng bộ 100% với mã nguồn thực tế (`services/*/app/models.py`, `routes.py`) và đi kèm bộ sơ đồ SVG/HTML chuẩn học thuật tại `docs/diagrams/`:
- [usecase-overview.html](file:///d:/University/SOA/Dự%20án%20cuối%20kỳ%20SOA/rideeat-soa/docs/diagrams/usecase-overview.html)
- [usecase-detail.html](file:///d:/University/SOA/Dự%20án%20cuối%20kỳ%20SOA/rideeat-soa/docs/diagrams/usecase-detail.html)
- [erd-soa.html](file:///d:/University/SOA/Dự%20án%20cuối%20kỳ%20SOA/rideeat-soa/docs/diagrams/erd-soa.html)
- [erd-regular.html](file:///d:/University/SOA/Dự%20án%20cuối%20kỳ%20SOA/rideeat-soa/docs/diagrams/erd-regular.html)

---

## 1. UML 2.5 Use Case Tổng quan (PlantUML)

```plantuml
@startuml
left to right direction
skinparam packageStyle rectangle

actor "Người dùng\n<<abstract>>" as User
actor "Khách hàng" as Customer
actor "Tài xế đối tác" as Driver
actor "Chủ quán ăn" as Merchant
actor "Quản trị viên" as Admin

Customer -|> User
Driver -|> User
Merchant -|> User
Admin -|> User

actor "Google / Firebase Auth\n& Gmail SMTP" as Google <<Supporting>>
actor "OSRM / Nominatim\n& WeatherAPI" as OSM <<Supporting>>
actor "VNPay / MoMo Gateway" as Gateway <<Supporting>>
actor "Google Gemini AI\n& Cloudinary" as AI <<Supporting>>
actor "Kafka / WS / FCM\nNotification" as Notify <<Supporting>>

rectangle "RideEat SOA Super-App (9 Microservices)" {
  usecase "Đăng nhập hệ thống (JWT)" as UC_Login
  usecase "Đăng nhập Google / Firebase" as UC_OAuth
  usecase "Quên mật khẩu qua OTP Email" as UC_Forgot
  usecase "Quản lý hồ sơ & sổ địa chỉ" as UC_Profile
  usecase "Đăng ký tài khoản" as UC_Register

  usecase "Đặt chuyến xe / Đặt lịch" as UC_Ride
  usecase "Tính lộ trình & cước (OSRM + Surge)" as UC_Route
  usecase "Đặt đồ ăn theo bán kính km" as UC_Food
  usecase "Quản lý giỏ hàng (Redis)" as UC_Cart
  usecase "Áp Voucher & Loyalty" as UC_Promo
  usecase "Thanh toán & Đối soát (Ví/VNPay/VAT)" as UC_Pay
  usecase "Quản lý ví (Nạp/Rút) & Đánh giá" as UC_WalletRate
  usecase "Trợ lý AI hành trình & gợi ý món" as UC_AI
  usecase "Theo dõi GPS 2 chiều & Chat" as UC_Track

  usecase "Bật/tắt sẵn sàng & định vị Geo" as UC_Online
  usecase "Nhận & thực hiện cuốc / giao đồ ăn\n(Auto-Dispatch · Reassign · Handover)" as UC_Exec
  usecase "Đẩy thông báo đa kênh" as UC_Notify

  usecase "Quản lý thực đơn & mở/đóng quán" as UC_Menu
  usecase "Xác nhận & chế biến đơn đồ ăn" as UC_MerchantOrder

  usecase "Duyệt KYC tài xế & Tài khoản" as UC_AdminUsers
  usecase "Quản lý Voucher & Flash Sale" as UC_AdminPromo
  usecase "Thống kê 7 ngày & Giám sát SOA" as UC_AdminStats
}

User -- UC_Login
User -- UC_Profile

Customer -- UC_Register
Customer -- UC_Ride
Customer -- UC_Food
Customer -- UC_WalletRate
Customer -- UC_AI
Customer -- UC_Track

Driver -- UC_Track
Driver -- UC_Online
Driver -- UC_Exec

Merchant -- UC_Menu
Merchant -- UC_MerchantOrder

Admin -- UC_AdminUsers
Admin -- UC_AdminPromo
Admin -- UC_AdminStats

UC_OAuth ..> UC_Login : <<extend>>
UC_Forgot ..> UC_Login : <<extend>>

UC_Ride ..> UC_Route : <<include>>
UC_Ride ..> UC_Pay : <<include>>
UC_Food ..> UC_Cart : <<include>>
UC_Food ..> UC_Pay : <<include>>
UC_Promo ..> UC_Ride : <<extend>>
UC_Promo ..> UC_Food : <<extend>>

UC_Exec ..> UC_Track : <<include>>
UC_Exec ..> UC_Notify : <<include>>
UC_MerchantOrder ..> UC_Notify : <<include>>

UC_OAuth -- Google
UC_Forgot -- Google
UC_Route -- OSM
UC_Pay -- Gateway
UC_AI -- AI
UC_Notify -- Notify
@enduml
```

---

## 2. ERD Chuẩn Thường — Mô hình Quan hệ Logic 15 Bảng (DBML cho dbdiagram.io)

> Tất cả 15 bảng đều kế thừa `BaseORMModel` + `TimestampMixin` (`created_at`, `updated_at` kiểu `timestamptz`).

```dbml
Table user_accounts {
  id varchar(64) [pk]
  email varchar(255) [unique, not null]
  phone varchar(32) [unique]
  full_name varchar(255) [not null]
  password_hash varchar(255) [not null]
  role varchar(32) [not null]
  is_active boolean [not null]
  firebase_uid varchar(128) [unique]
  created_at timestamptz [not null]
  updated_at timestamptz [not null]
}

Table user_profiles {
  id varchar(64) [pk]
  user_id varchar(64) [unique, not null, ref: - user_accounts.id]
  full_name varchar(255) [not null]
  phone varchar(32)
  avatar_url varchar(500)
  created_at timestamptz [not null]
  updated_at timestamptz [not null]
}

Table saved_addresses {
  id varchar(64) [pk]
  profile_id varchar(64) [ref: > user_profiles.id]
  user_id varchar(64) [not null, ref: > user_accounts.id]
  label varchar(64) [not null]
  full_address varchar(500) [not null]
  latitude float [not null]
  longitude float [not null]
  is_default boolean [not null]
  created_at timestamptz [not null]
  updated_at timestamptz [not null]
}

Table driver_profiles {
  id varchar(64) [pk]
  user_id varchar(64) [unique, not null, ref: - user_accounts.id]
  vehicle_type varchar(32) [not null]
  license_plate varchar(32) [not null]
  license_image_url varchar(500)
  status varchar(32) [not null]
  rejection_reason varchar(500)
  is_online boolean [not null]
  created_at timestamptz [not null]
  updated_at timestamptz [not null]
}

Table wallets {
  id varchar(64) [pk]
  user_id varchar(64) [unique, not null, ref: - user_accounts.id]
  balance float [not null]
  currency varchar(16) [not null]
  created_at timestamptz [not null]
  updated_at timestamptz [not null]
}

Table loyalty_accounts {
  id varchar(64) [pk]
  user_id varchar(64) [unique, not null, ref: - user_accounts.id]
  points int [not null]
  tier varchar(32) [not null]
  created_at timestamptz [not null]
  updated_at timestamptz [not null]
}

Table vouchers {
  id varchar(64) [pk]
  code varchar(32) [unique, not null]
  title varchar(128) [not null]
  discount_type varchar(32) [not null]
  discount_value float [not null]
  min_order_value float [not null]
  max_discount float
  usage_limit int [not null]
  used_count int [not null]
  is_active boolean [not null]
  expires_at timestamptz
  created_at timestamptz [not null]
  updated_at timestamptz [not null]
}

Table rides {
  id varchar(64) [pk]
  customer_id varchar(64) [not null, ref: > user_accounts.id]
  driver_id varchar(64) [ref: > user_accounts.id]
  pickup_address varchar(255) [not null]
  pickup_lat float [not null]
  pickup_lng float [not null]
  dropoff_address varchar(255) [not null]
  dropoff_lat float [not null]
  dropoff_lng float [not null]
  vehicle_type varchar(32) [not null]
  distance_km float [not null]
  duration_minutes float [not null]
  estimated_price float [not null]
  discount_amount float [not null]
  final_price float [not null]
  status varchar(32) [not null]
  verification_otp varchar(16) [not null]
  share_token varchar(64) [unique, not null]
  scheduled_at timestamptz
  arrived_at timestamptz
  handover_requested boolean [not null]
  handover_reason varchar(255)
  assignment_score float
  assignment_reason varchar(255)
  cancel_reason varchar(255)
  current_lat float
  current_lng float
  customer_lat float
  customer_lng float
  promo_code varchar(64) [ref: > vouchers.code]
  payment_method varchar(32) [not null]
  created_at timestamptz [not null]
  updated_at timestamptz [not null]
}

Table ride_messages {
  id varchar(64) [pk]
  ride_id varchar(64) [not null, ref: > rides.id]
  sender_id varchar(64) [not null, ref: > user_accounts.id]
  sender_role varchar(24) [not null]
  sender_name varchar(120) [not null]
  content varchar(1000) [not null]
  created_at timestamptz [not null]
  updated_at timestamptz [not null]
}

Table restaurants {
  id varchar(64) [pk]
  owner_id varchar(64) [not null, ref: > user_accounts.id]
  name varchar(180) [not null]
  address varchar(255) [not null]
  latitude float [not null]
  longitude float [not null]
  category varchar(64) [not null]
  open_time varchar(16) [not null]
  close_time varchar(16) [not null]
  is_open boolean [not null]
  banner_url varchar(500)
  rating float [not null]
  created_at timestamptz [not null]
  updated_at timestamptz [not null]
}

Table menu_items {
  id varchar(64) [pk]
  restaurant_id varchar(64) [not null, ref: > restaurants.id]
  name varchar(180) [not null]
  description text [not null]
  price float [not null]
  category varchar(64) [not null]
  image_url varchar(500)
  is_available boolean [not null]
  created_at timestamptz [not null]
  updated_at timestamptz [not null]
}

Table food_orders {
  id varchar(64) [pk]
  customer_id varchar(64) [not null, ref: > user_accounts.id]
  restaurant_id varchar(64) [not null, ref: > restaurants.id]
  driver_id varchar(64) [ref: > user_accounts.id]
  items_json text [not null]
  subtotal float [not null]
  delivery_fee float [not null]
  discount_amount float [not null]
  total_amount float [not null]
  delivery_address varchar(255) [not null]
  delivery_lat float [not null]
  delivery_lng float [not null]
  status varchar(32) [not null]
  payment_method varchar(32) [not null]
  cancel_reason varchar(255)
  promo_code varchar(64) [ref: > vouchers.code]
  assignment_score float
  assignment_reason varchar(255)
  created_at timestamptz [not null]
  updated_at timestamptz [not null]
}

Table payment_transactions {
  id varchar(64) [pk]
  user_id varchar(64) [not null, ref: > user_accounts.id]
  reference_id varchar(64) [not null]
  reference_type varchar(32) [not null]
  transaction_type varchar(32) [not null]
  payment_method varchar(32) [not null]
  amount float [not null]
  status varchar(32) [not null]
  description varchar(255)
  created_at timestamptz [not null]
  updated_at timestamptz [not null]
}

Table reviews {
  id varchar(64) [pk]
  reviewer_id varchar(64) [not null, ref: > user_accounts.id]
  target_id varchar(64) [not null]
  target_type varchar(32) [not null]
  reference_id varchar(64) [not null]
  stars int [not null]
  comment text
  image_url varchar(512)
  created_at timestamptz [not null]
  updated_at timestamptz [not null]
}

Table notifications {
  id varchar(64) [pk]
  recipient_id varchar(64) [not null, ref: > user_accounts.id]
  title varchar(160) [not null]
  body text [not null]
  channel varchar(64) [not null]
  event_topic varchar(64)
  is_read boolean [not null]
  created_at timestamptz [not null]
  updated_at timestamptz [not null]
}
```
