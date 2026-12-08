# Thiết lập Giá Base, Chuỗi Gọi Hàm, Giá Trần & Luồng Cancel (RideEat SOA)

## 1. Lưu trữ & Thiết lập Giá Base (Write-Through Flow)

- **Nguồn chân lý (PostgreSQL):**
  - `ride_schema.vehicle_pricing_configs`: `vehicle_type` (`motorbike` | `car_4` | `car_7` | `luxury`), `base_fare`, `per_km_rate`, `per_minute_rate`, `min_fare`, `max_surge_multiplier`, `updated_by`.
  - `food_schema.food_delivery_pricing_configs`: `config_key='default'`, `base_delivery_fee`, `base_distance_km`, `per_km_rate`, `min_delivery_fee`, `max_delivery_fee`, `small_order_threshold`, `small_order_fee`, `peak_weather_surcharge`.
- **Cache phụ (Redis):** `ride:pricing:config` và `food:pricing:delivery` (TTL = `0`).
- **Luồng thiết lập khi Admin cập nhật / reset:**
  1. `AdminControlCenter.jsx` kiểm tra form (`validateVehiclePricingForm` / `validateFoodDeliveryForm`) → gọi `PUT /api/rides/pricing/{vehicle_type}` (`POST /api/rides/pricing/reset`) hoặc `PUT /api/food/pricing/delivery` (`POST /api/food/pricing/delivery/reset`).
  2. `routes.py` ép quyền `RequireRole(UserRole.ADMIN)` → hợp nhất 5 trường cấu hình hiện tại + payload → kiểm tra biên & bất biến **trước khi ghi DB**.
  3. Ghi PostgreSQL trước (`VehiclePricingRepository.upsert_pricing` / `FoodDeliveryPricingRepository.update_config`), sau đó mới nạp `RidePricingFactory.update_pricing_config` (RAM) và ghi Redis.
  4. `AdminControlCenter.jsx` gọi `syncVehicleCatalogPricing` và phát `soaEventBus.publish('PRICING_UPDATED')` qua `BroadcastChannel` → `App.jsx` tăng `pricingRefreshTick` để tab Đặt xe (`RIDE`) và Giỏ hàng (`FOOD`/`CART`) tự tính lại giá ngay mà không cần F5.

---

## 2. Chuỗi Gọi Hàm (Call Chain) & Công Thức Tính Giá

### A. Luồng Đặt xe (`ride-service`)
```text
App.jsx (useEffect -> estimatePolymorphicFare / handleBookRide -> bookRide)
  └─► POST /api/rides/estimate | /api/rides/book -> RideApplicationService.estimate_fare() / create_ride()
        ├─ 1. _sync_pricing_from_db()          -> đọc vehicle_pricing_configs -> RidePricingFactory.load_overrides()
        ├─ 2. _resolve_route_metrics()         -> map-service / OSRM -> fallback Haversine * 1.25
        ├─ 3. _resolve_weather_and_surge()     -> WeatherAdvisoryService (1.25 nếu mưa) * (1.2 nếu giờ cao điểm VN)
        ├─ 4. capped_surge = min(effective_surge, RidePricingFactory.get_max_surge_for(vehicle_type))
        ├─ 5. RidePricingFactory.create_strategy(vehicle_type, surge_multiplier=capped_surge)
        │      └─► SurgePricingDecorator.calculate_fare(km, min)
        ├─ 6. _resolve_promo_discount(..., raise_on_error=True) -> POST /api/promos/validate (4xx không rơi fallback)
        └─ 7. Trả RideResponse.final_price -> App.jsx khóa verifiedFare = res.final_price -> POST /api/payments/charge (hold_funds=true)
```
- **Hạng thường (`motorbike`, `car_4`, `car_7`):**
  $$\text{base\_calc} = \max\Big(\text{min\_fare},\ \text{base\_fare} + d \times \text{per\_km\_rate} + t \times \text{per\_minute\_rate}\Big)$$
- **Hạng `luxury` (`LuxuryPricingStrategy`):** áp phụ phí VIP trước khi kẹp sàn `min_fare`:
  $$\text{base\_calc} = \max\Big(\text{min\_fare},\ (\text{base\_fare} + d \times \text{per\_km\_rate} + t \times \text{per\_minute\_rate}) \times 1.15 + 15000\Big)$$
- **Sau `SurgePricingDecorator` & Voucher:**
  $$\text{estimated\_price} = \text{round}(\text{base\_calc} \times \text{capped\_surge}), \quad \text{final\_price} = \max(0,\ \text{estimated\_price} - \text{discount\_amount})$$

### B. Luồng Phí Giao Đồ Ăn (`food-service`)
```text
App.jsx (useEffect -> getDeliveryPricing -> tính cartDistanceKm Haversine 1.0x -> handlePlaceFoodOrder)
  └─► POST /api/food/orders -> FoodApplicationService.create_order()
        ├─ 1. RedisManager.haversine_km(rest.lat, rest.lng, req.delivery_lat, req.delivery_lng) [1.0x]
        ├─ 2. _compute_delivery_fee(distance_km, subtotal)
        │      └─► FoodDeliveryPricingRepository.get_or_seed_default() (lỗi DB -> đọc Redis food:pricing:delivery -> fallback VN)
        │            └─► FoodDeliveryPricingConfig.calculate_delivery_fee()
        └─ 3. _resolve_promo_discount(..., raise_on_error=True) -> tổng total_amount -> POST /api/payments/charge (hold_funds=true)
```
- **Công thức phí giao đồ ăn:**
  $$\text{raw} = \text{base\_delivery\_fee} + \max(0,\ d - \text{base\_distance\_km}) \times \text{per\_km\_rate} + \text{peak\_weather\_surcharge} + \text{small\_fee}$$
  *(trong đó $\text{small\_fee} = \text{small\_order\_fee}$ nếu $\text{subtotal} < \text{small\_order\_threshold}$, ngược lại $0$)*
  $$\text{delivery\_fee} = \text{round}\Big(\min\big(\text{max\_delivery\_fee},\ \max(\text{min\_delivery\_fee},\ \text{raw})\big)\Big)$$

---

## 3. Cơ Chế Giá Sàn – Giá Trần (Bounds & Ceilings)

| Hạng mục | `base_fare` (Sàn–Trần) | `per_km_rate` (Sàn–Trần) | `min_fare` (Sàn–Trần) | Trần Surge (`max_surge_multiplier`) |
| :--- | :--- | :--- | :--- | :--- |
| `motorbike` | `10.000 – 25.000đ` | `3.000 – 8.000đ` | `10.000 – 30.000đ` | `1.0x – 3.0x` (mặc định `2.5x`) |
| `car_4` | `20.000 – 50.000đ` | `8.000 – 20.000đ` | `20.000 – 60.000đ` | `1.0x – 3.0x` (mặc định `2.5x`) |
| `car_7` | `25.000 – 65.000đ` | `11.000 – 25.000đ` | `25.000 – 75.000đ` | `1.0x – 3.0x` (mặc định `2.5x`) |
| `luxury` | `45.000 – 120.000đ` | `16.000 – 40.000đ` | `50.000 – 150.000đ` | `1.0x – 3.0x` (mặc định `2.5x`) |
| `food_delivery` | `10.000 – 30.000đ` | `3.000 – 10.000đ` | Ship min `10.000 – 25.000đ` | **Trần ship:** `30.000 – 120.000đ` |

3 chốt chặn bảo vệ giá:
1. **Chốt cấu hình (Config Guard):** `RidePricingFactory.validate_pricing_bounds()` và `validate_food_delivery_pricing()` chặn giá trị ngoài khoảng Min–Max và ép bất biến chéo **`min_fare >= base_fare`** (với xe) và **`min_delivery_fee <= base_delivery_fee <= max_delivery_fee`** (với ship) → vi phạm trả HTTP `422`.
2. **Chốt trần động lúc chạy (Runtime Ceiling):**
   - Đặt xe: $\text{effective\_surge} = \min(5.0,\ \text{base\_surge} \times 1.2_{\text{peak}} \times 1.25_{\text{rain}})$, sau đó **luôn bị cắt trần** bởi `min(effective_surge, max_surge_multiplier)` của từng loại xe.
   - Giao đồ ăn: $\text{delivery\_fee}$ luôn bị chặn không vượt quá `max_delivery_fee`.
3. **Chốt sàn cước thực thu (Floor Clamp):** Mọi cuốc ngắn hơn ngưỡng đều bị kẹp tối thiểu về `min_fare` / `min_delivery_fee`.

---

## 4. Luồng Cancel & Hoàn Tiền Hybrid Saga (`holding_balance`)

1. **Điều kiện trạng thái & quyền hủy:**
   - **Đặt xe (`Ride.cancel_ride`):** Chỉ hủy được khi `status` là `searching` hoặc `accepted`; đã `in_progress` bị khóa cả ở Frontend lẫn Backend. Nếu tài xế bấm hủy lúc `accepted`: chuyến có lịch hẹn chuyển `request_driver_handover()`, chuyến thường chuyển `reject_and_reassign_driver()` tìm tài xế mới (không hủy chuyến của khách).
   - **Đồ ăn (`FoodOrder.cancel_order`):** Chỉ hủy được khi chưa `delivering`/`completed`; kiểm tra ownership đa quán (`_get_owned_restaurant_ids`); đơn quá 5 phút chưa xong tự hủy qua `expire_stale_food_orders()`. Tài xế từ chối sẽ sang `reject_and_reassign_driver()`.
2. **Chuỗi gọi hàm khi hủy:**
```text
1. Khi đặt (HOLD):
   POST /api/payments/charge (hold_funds=true) -> process_payment()
     └─ WALLET: WalletRepository.atomic_hold() -> balance -= amount; holding_balance += amount; status='held'
     └─ VNPay/MoMo/Card: status='held' (không chạm Wallet.balance) | CASH: status='success' (không giữ ví)

2. Khi hủy (CANCEL -> REFUND):
   cancel_ride() / cancel_order() / expire_stale_food_orders()
     ├─ (a) Đổi status -> 'cancelled' trong PostgreSQL + nhả Redis lock tài xế (release_driver_lock)
     ├─ (b) [Sync Fast-Path] _call_payment_internal(X-Internal-Service-Key) -> POST /api/payments/rollback
     │        └─► PaymentApplicationService.rollback_payment_by_reference()
     │              ├─ atomic_mark_refunded(tx.id) [WHERE status IN ('held','success')] -> idempotent
     │              └─ _credit_wallet_and_record_refund():
     │                   ├─ WALLET đang HELD -> atomic_refund_hold(): holding_balance -= amount; balance += amount
     │                   ├─ WALLET đã SUCCESS -> atomic_deposit(): balance += amount
     │                   └─ Ghi PaymentTransaction (type='refund', status='success') + commit 1 lần + Kafka 'payment.refunded'
     └─ (c) [Async Fallback] Phát Kafka 'ride.cancelled' / 'order.cancelled'
              └─► RideCancelledRefundHandler / OrderCancelledRefundHandler -> gọi lại rollback_payment_by_reference()
                    (Nếu nhánh Sync đã xong -> nhận 'already_refunded' và bỏ qua an toàn)
```
3. **3 chốt chặn bảo mật tài chính:**
   - **Cash Guard:** `payment_method == 'cash'` trả về `refunded=False`, không cộng ví.
   - **External Gateway Guard:** Giao dịch `vnpay`/`momo`/`credit_card` chỉ tạo bản ghi `REFUND` đối soát cổng ngoài, **không** cộng vào `Wallet.balance`.
   - **Internal Auth & Gateway Strip:** `/api/payments/rollback`, `/release`, `/{tx_id}/refund` khóa bởi `RequireRole(UserRole.ADMIN)` + `X-Internal-Service-Key`; `nginx.conf` xóa trắng 4 header `X-User-*` và `X-Internal-Service-Key` trên mọi request từ bên ngoài.
