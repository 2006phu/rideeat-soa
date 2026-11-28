# Mã nguồn Sơ đồ UML Use Case & ERD (PlantUML / Mermaid / DBML)

Tài liệu này đi kèm với 4 bản đồ họa SVG/HTML chuẩn học thuật tại `docs/diagrams/`:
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

actor "Khách hàng\n(Customer)" as Customer
actor "Tài xế đối tác\n(Driver)" as Driver
actor "Chủ quán ăn\n(Merchant)" as Merchant
actor "Quản trị viên\n(Admin)" as Admin

actor "Firebase / Google OAuth" as Google <<Secondary>>
actor "OSRM / OpenStreetMap" as OSM <<Secondary>>
actor "VNPay / MoMo Gateway" as Gateway <<Secondary>>

rectangle "RideEat SOA Super-App" {
  usecase "UC1. Đăng nhập & Xác thực RBAC" as UC1
  usecase "UC2. Đặt xe & Theo dõi GPS" as UC2
  usecase "UC3. Đặt đồ ăn & Giỏ hàng" as UC3
  usecase "UC4. Quản lý Ví & Thanh toán" as UC4
  usecase "UC5. Áp Voucher & Đổi điểm" as UC5
  usecase "UC6. Nhận cuốc & Điều hướng GPS" as UC6
  usecase "UC7. Quản lý Quán & Đơn Kanban" as UC7
  usecase "UC8. Duyệt KYC & Giám sát SOA" as UC8
  usecase "UC9. Đánh giá & Thông báo" as UC9
}

Customer --> UC1
Customer --> UC2
Customer --> UC3
Customer --> UC4

Driver --> UC1
Driver --> UC4
Driver --> UC6

Merchant --> UC1
Merchant --> UC7

Admin --> UC8

UC2 ..> UC4 : <<include>>
UC3 ..> UC4 : <<include>>
UC6 ..> UC9 : <<include>>

UC5 ..> UC2 : <<extend>>
UC5 ..> UC3 : <<extend>>
UC9 ..> UC2 : <<extend>>
UC9 ..> UC3 : <<extend>>

UC1 --> Google
UC2 --> OSM
UC6 --> OSM
UC4 --> Gateway
@enduml
```

---

## 2. ERD Chuẩn Thường — Monolithic 3NF (DBML cho dbdiagram.io)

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
}

Table user_profiles {
  id varchar(64) [pk]
  user_id varchar(64) [unique, ref: - user_accounts.id]
  full_name varchar(255)
  phone varchar(32)
  avatar_url varchar(500)
}

Table saved_addresses {
  id varchar(64) [pk]
  profile_id varchar(64) [ref: > user_profiles.id]
  label varchar(64)
  full_address varchar(500)
  latitude float
  longitude float
  is_default boolean
}

Table driver_profiles {
  id varchar(64) [pk]
  user_id varchar(64) [unique, ref: - user_accounts.id]
  vehicle_type varchar(32)
  license_plate varchar(32)
  status varchar(32)
  is_online boolean
}

Table wallets {
  id varchar(64) [pk]
  user_id varchar(64) [unique, ref: - user_accounts.id]
  balance float [not null]
  currency varchar(16)
}

Table loyalty_accounts {
  id varchar(64) [pk]
  user_id varchar(64) [unique, ref: - user_accounts.id]
  points int
  tier varchar(32)
}

Table vouchers {
  id varchar(64) [pk]
  code varchar(32) [unique]
  discount_type varchar(32)
  discount_value float
  min_order_value float
  usage_limit int
  used_count int
}

Table rides {
  id varchar(64) [pk]
  customer_id varchar(64) [ref: > user_accounts.id]
  driver_id varchar(64) [ref: > user_accounts.id]
  voucher_id varchar(64) [ref: > vouchers.id]
  pickup_address varchar(255)
  dropoff_address varchar(255)
  vehicle_type varchar(32)
  final_price float
  status varchar(32)
  verification_otp varchar(16)
  current_lat float
  current_lng float
}

Table restaurants {
  id varchar(64) [pk]
  owner_id varchar(64) [ref: > user_accounts.id]
  name varchar(180)
  address varchar(255)
  category varchar(64)
  is_open boolean
  rating float
}

Table menu_items {
  id varchar(64) [pk]
  restaurant_id varchar(64) [ref: > restaurants.id]
  name varchar(180)
  price float
  is_available boolean
}

Table food_orders {
  id varchar(64) [pk]
  customer_id varchar(64) [ref: > user_accounts.id]
  driver_id varchar(64) [ref: > user_accounts.id]
  restaurant_id varchar(64) [ref: > restaurants.id]
  items_json text
  total_amount float
  status varchar(32)
}

Table payment_transactions {
  id varchar(64) [pk]
  user_id varchar(64) [ref: > user_accounts.id]
  reference_id varchar(64)
  reference_type varchar(32)
  amount float
  status varchar(32)
}

Table reviews {
  id varchar(64) [pk]
  reviewer_id varchar(64) [ref: > user_accounts.id]
  target_id varchar(64)
  reference_id varchar(64)
  stars int
  comment text
}

Table notifications {
  id varchar(64) [pk]
  recipient_id varchar(64) [ref: > user_accounts.id]
  title varchar(160)
  body text
  event_topic varchar(64)
  is_read boolean
}
```
