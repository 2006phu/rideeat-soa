-- =============================================================================
-- RideEat SOA - PostgreSQL 15 Complete Database Schema (Database-per-Service)
-- Generated directly from SQLAlchemy ORM models across all 9 Bounded Contexts
-- =============================================================================

CREATE SCHEMA IF NOT EXISTS auth_schema;
CREATE SCHEMA IF NOT EXISTS user_schema;
CREATE SCHEMA IF NOT EXISTS ride_schema;
CREATE SCHEMA IF NOT EXISTS food_schema;
CREATE SCHEMA IF NOT EXISTS map_schema;
CREATE SCHEMA IF NOT EXISTS payment_schema;
CREATE SCHEMA IF NOT EXISTS rating_schema;
CREATE SCHEMA IF NOT EXISTS promo_schema;
CREATE SCHEMA IF NOT EXISTS notification_schema;

GRANT ALL PRIVILEGES ON SCHEMA auth_schema TO rideeat;
GRANT ALL PRIVILEGES ON SCHEMA user_schema TO rideeat;
GRANT ALL PRIVILEGES ON SCHEMA ride_schema TO rideeat;
GRANT ALL PRIVILEGES ON SCHEMA food_schema TO rideeat;
GRANT ALL PRIVILEGES ON SCHEMA map_schema TO rideeat;
GRANT ALL PRIVILEGES ON SCHEMA payment_schema TO rideeat;
GRANT ALL PRIVILEGES ON SCHEMA rating_schema TO rideeat;
GRANT ALL PRIVILEGES ON SCHEMA promo_schema TO rideeat;
GRANT ALL PRIVILEGES ON SCHEMA notification_schema TO rideeat;

-- -----------------------------------------------------------------------------
-- Service: auth-service | Schema: auth_schema | Tables: 1
-- -----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS auth_schema.user_accounts (
	email VARCHAR(255) NOT NULL, 
	phone VARCHAR(32), 
	full_name VARCHAR(255) NOT NULL, 
	password_hash VARCHAR(255) NOT NULL, 
	role VARCHAR(32) NOT NULL, 
	is_active BOOLEAN NOT NULL, 
	firebase_uid VARCHAR(128), 
	id VARCHAR(64) NOT NULL, 
	created_at TIMESTAMP WITH TIME ZONE NOT NULL, 
	updated_at TIMESTAMP WITH TIME ZONE NOT NULL, 
	PRIMARY KEY (id)
);
CREATE UNIQUE INDEX IF NOT EXISTS ix_user_accounts_email ON auth_schema.user_accounts (email);
CREATE UNIQUE INDEX IF NOT EXISTS ix_user_accounts_firebase_uid ON auth_schema.user_accounts (firebase_uid);
CREATE UNIQUE INDEX IF NOT EXISTS ix_user_accounts_phone ON auth_schema.user_accounts (phone);
CREATE INDEX IF NOT EXISTS ix_user_accounts_role ON auth_schema.user_accounts (role);

-- -----------------------------------------------------------------------------
-- Service: user-service | Schema: user_schema | Tables: 3
-- -----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS user_schema.driver_profiles (
	user_id VARCHAR(64) NOT NULL, 
	vehicle_type VARCHAR(32) NOT NULL, 
	license_plate VARCHAR(32) NOT NULL, 
	license_image_url VARCHAR(500), 
	status VARCHAR(32) NOT NULL, 
	rejection_reason VARCHAR(500), 
	is_online BOOLEAN NOT NULL, 
	id VARCHAR(64) NOT NULL, 
	created_at TIMESTAMP WITH TIME ZONE NOT NULL, 
	updated_at TIMESTAMP WITH TIME ZONE NOT NULL, 
	PRIMARY KEY (id)
);
CREATE INDEX IF NOT EXISTS ix_driver_profiles_status ON user_schema.driver_profiles (status);
CREATE UNIQUE INDEX IF NOT EXISTS ix_driver_profiles_user_id ON user_schema.driver_profiles (user_id);

CREATE TABLE IF NOT EXISTS user_schema.user_profiles (
	user_id VARCHAR(64) NOT NULL, 
	full_name VARCHAR(255) NOT NULL, 
	phone VARCHAR(32), 
	avatar_url VARCHAR(500), 
	id VARCHAR(64) NOT NULL, 
	created_at TIMESTAMP WITH TIME ZONE NOT NULL, 
	updated_at TIMESTAMP WITH TIME ZONE NOT NULL, 
	PRIMARY KEY (id)
);
CREATE UNIQUE INDEX IF NOT EXISTS ix_user_profiles_user_id ON user_schema.user_profiles (user_id);

CREATE TABLE IF NOT EXISTS user_schema.saved_addresses (
	profile_id VARCHAR(64), 
	user_id VARCHAR(64) NOT NULL, 
	label VARCHAR(64) NOT NULL, 
	full_address VARCHAR(500) NOT NULL, 
	latitude FLOAT NOT NULL, 
	longitude FLOAT NOT NULL, 
	is_default BOOLEAN NOT NULL, 
	id VARCHAR(64) NOT NULL, 
	created_at TIMESTAMP WITH TIME ZONE NOT NULL, 
	updated_at TIMESTAMP WITH TIME ZONE NOT NULL, 
	PRIMARY KEY (id), 
	FOREIGN KEY(profile_id) REFERENCES user_schema.user_profiles (id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS ix_saved_addresses_profile_id ON user_schema.saved_addresses (profile_id);
CREATE INDEX IF NOT EXISTS ix_saved_addresses_user_id ON user_schema.saved_addresses (user_id);

-- -----------------------------------------------------------------------------
-- Service: ride-service | Schema: ride_schema | Tables: 3
-- -----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS ride_schema.ride_messages (
	ride_id VARCHAR(64) NOT NULL, 
	sender_id VARCHAR(64) NOT NULL, 
	sender_role VARCHAR(24) NOT NULL, 
	sender_name VARCHAR(120) NOT NULL, 
	content VARCHAR(1000) NOT NULL, 
	id VARCHAR(64) NOT NULL, 
	created_at TIMESTAMP WITH TIME ZONE NOT NULL, 
	updated_at TIMESTAMP WITH TIME ZONE NOT NULL, 
	PRIMARY KEY (id)
);
CREATE INDEX IF NOT EXISTS ix_ride_messages_ride_id ON ride_schema.ride_messages (ride_id);

CREATE TABLE IF NOT EXISTS ride_schema.rides (
	customer_id VARCHAR(64) NOT NULL, 
	driver_id VARCHAR(64), 
	pickup_address VARCHAR(255) NOT NULL, 
	pickup_lat FLOAT NOT NULL, 
	pickup_lng FLOAT NOT NULL, 
	dropoff_address VARCHAR(255) NOT NULL, 
	dropoff_lat FLOAT NOT NULL, 
	dropoff_lng FLOAT NOT NULL, 
	vehicle_type VARCHAR(32) NOT NULL, 
	distance_km FLOAT NOT NULL, 
	duration_minutes FLOAT NOT NULL, 
	estimated_price FLOAT NOT NULL, 
	discount_amount FLOAT NOT NULL, 
	final_price FLOAT NOT NULL, 
	status VARCHAR(32) NOT NULL, 
	verification_otp VARCHAR(16) NOT NULL, 
	scheduled_at TIMESTAMP WITH TIME ZONE, 
	arrived_at TIMESTAMP WITH TIME ZONE, 
	handover_requested BOOLEAN NOT NULL, 
	handover_reason VARCHAR(255), 
	assignment_score FLOAT, 
	assignment_reason VARCHAR(255), 
	share_token VARCHAR(64) NOT NULL, 
	cancel_reason VARCHAR(255), 
	current_lat FLOAT, 
	current_lng FLOAT, 
	customer_lat FLOAT, 
	customer_lng FLOAT, 
	promo_code VARCHAR(64), 
	payment_method VARCHAR(32) NOT NULL, 
	id VARCHAR(64) NOT NULL, 
	created_at TIMESTAMP WITH TIME ZONE NOT NULL, 
	updated_at TIMESTAMP WITH TIME ZONE NOT NULL, 
	PRIMARY KEY (id)
);
CREATE INDEX IF NOT EXISTS ix_rides_customer_id ON ride_schema.rides (customer_id);
CREATE INDEX IF NOT EXISTS ix_rides_driver_id ON ride_schema.rides (driver_id);
CREATE UNIQUE INDEX IF NOT EXISTS ix_rides_share_token ON ride_schema.rides (share_token);
CREATE INDEX IF NOT EXISTS ix_rides_status ON ride_schema.rides (status);

CREATE TABLE IF NOT EXISTS ride_schema.vehicle_pricing_configs (
	vehicle_type VARCHAR(32) NOT NULL, 
	display_name VARCHAR(64) NOT NULL, 
	base_fare FLOAT NOT NULL, 
	per_km_rate FLOAT NOT NULL, 
	per_minute_rate FLOAT NOT NULL, 
	min_fare FLOAT NOT NULL, 
	max_surge_multiplier FLOAT NOT NULL, 
	updated_by VARCHAR(64), 
	id VARCHAR(64) NOT NULL, 
	created_at TIMESTAMP WITH TIME ZONE NOT NULL, 
	updated_at TIMESTAMP WITH TIME ZONE NOT NULL, 
	PRIMARY KEY (id)
);
CREATE UNIQUE INDEX IF NOT EXISTS ix_vehicle_pricing_configs_vehicle_type ON ride_schema.vehicle_pricing_configs (vehicle_type);

-- -----------------------------------------------------------------------------
-- Service: food-service | Schema: food_schema | Tables: 4
-- -----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS food_schema.food_delivery_pricing_configs (
	config_key VARCHAR(32) NOT NULL, 
	display_name VARCHAR(80) NOT NULL, 
	base_delivery_fee FLOAT NOT NULL, 
	base_distance_km FLOAT NOT NULL, 
	per_km_rate FLOAT NOT NULL, 
	min_delivery_fee FLOAT NOT NULL, 
	max_delivery_fee FLOAT NOT NULL, 
	small_order_threshold FLOAT NOT NULL, 
	small_order_fee FLOAT NOT NULL, 
	peak_weather_surcharge FLOAT NOT NULL, 
	updated_by VARCHAR(64), 
	id VARCHAR(64) NOT NULL, 
	created_at TIMESTAMP WITH TIME ZONE NOT NULL, 
	updated_at TIMESTAMP WITH TIME ZONE NOT NULL, 
	PRIMARY KEY (id)
);
CREATE UNIQUE INDEX IF NOT EXISTS ix_food_delivery_pricing_configs_config_key ON food_schema.food_delivery_pricing_configs (config_key);

CREATE TABLE IF NOT EXISTS food_schema.food_orders (
	customer_id VARCHAR(64) NOT NULL, 
	restaurant_id VARCHAR(64) NOT NULL, 
	restaurant_name VARCHAR(180), 
	driver_id VARCHAR(64), 
	items_json TEXT NOT NULL, 
	subtotal FLOAT NOT NULL, 
	delivery_fee FLOAT NOT NULL, 
	discount_amount FLOAT NOT NULL, 
	total_amount FLOAT NOT NULL, 
	delivery_address VARCHAR(255) NOT NULL, 
	delivery_lat FLOAT NOT NULL, 
	delivery_lng FLOAT NOT NULL, 
	status VARCHAR(32) NOT NULL, 
	payment_method VARCHAR(32) NOT NULL, 
	cancel_reason VARCHAR(255), 
	promo_code VARCHAR(64), 
	assignment_score FLOAT, 
	assignment_reason VARCHAR(255), 
	id VARCHAR(64) NOT NULL, 
	created_at TIMESTAMP WITH TIME ZONE NOT NULL, 
	updated_at TIMESTAMP WITH TIME ZONE NOT NULL, 
	PRIMARY KEY (id)
);
CREATE INDEX IF NOT EXISTS ix_food_orders_customer_id ON food_schema.food_orders (customer_id);
CREATE INDEX IF NOT EXISTS ix_food_orders_driver_id ON food_schema.food_orders (driver_id);
CREATE INDEX IF NOT EXISTS ix_food_orders_restaurant_id ON food_schema.food_orders (restaurant_id);
CREATE INDEX IF NOT EXISTS ix_food_orders_status ON food_schema.food_orders (status);

CREATE TABLE IF NOT EXISTS food_schema.restaurants (
	owner_id VARCHAR(64) NOT NULL, 
	name VARCHAR(180) NOT NULL, 
	address VARCHAR(255) NOT NULL, 
	latitude FLOAT NOT NULL, 
	longitude FLOAT NOT NULL, 
	category VARCHAR(64) NOT NULL, 
	open_time VARCHAR(16) NOT NULL, 
	close_time VARCHAR(16) NOT NULL, 
	is_open BOOLEAN NOT NULL, 
	banner_url VARCHAR(500), 
	rating FLOAT NOT NULL, 
	id VARCHAR(64) NOT NULL, 
	created_at TIMESTAMP WITH TIME ZONE NOT NULL, 
	updated_at TIMESTAMP WITH TIME ZONE NOT NULL, 
	PRIMARY KEY (id)
);
CREATE INDEX IF NOT EXISTS ix_restaurants_category ON food_schema.restaurants (category);
CREATE INDEX IF NOT EXISTS ix_restaurants_name ON food_schema.restaurants (name);
CREATE INDEX IF NOT EXISTS ix_restaurants_owner_id ON food_schema.restaurants (owner_id);

CREATE TABLE IF NOT EXISTS food_schema.menu_items (
	restaurant_id VARCHAR(64) NOT NULL, 
	name VARCHAR(180) NOT NULL, 
	description TEXT NOT NULL, 
	price FLOAT NOT NULL, 
	category VARCHAR(64) NOT NULL, 
	image_url VARCHAR(500), 
	is_available BOOLEAN NOT NULL, 
	id VARCHAR(64) NOT NULL, 
	created_at TIMESTAMP WITH TIME ZONE NOT NULL, 
	updated_at TIMESTAMP WITH TIME ZONE NOT NULL, 
	PRIMARY KEY (id), 
	FOREIGN KEY(restaurant_id) REFERENCES food_schema.restaurants (id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS ix_menu_items_restaurant_id ON food_schema.menu_items (restaurant_id);

-- -----------------------------------------------------------------------------
-- map-service (map_schema): Stateless / Redis Geo spatial cache (0 SQL tables)
-- -----------------------------------------------------------------------------

-- -----------------------------------------------------------------------------
-- Service: payment-service | Schema: payment_schema | Tables: 2
-- -----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS payment_schema.payment_transactions (
	user_id VARCHAR(64) NOT NULL, 
	reference_id VARCHAR(64) NOT NULL, 
	reference_type VARCHAR(32) NOT NULL, 
	transaction_type VARCHAR(32) NOT NULL, 
	payment_method VARCHAR(32) NOT NULL, 
	amount FLOAT NOT NULL, 
	status VARCHAR(32) NOT NULL, 
	description VARCHAR(255), 
	restaurant_id VARCHAR(64), 
	restaurant_name VARCHAR(180), 
	restaurant_owner_id VARCHAR(64), 
	driver_id VARCHAR(64), 
	merchant_amount FLOAT NOT NULL, 
	driver_amount FLOAT NOT NULL, 
	platform_fee FLOAT NOT NULL, 
	id VARCHAR(64) NOT NULL, 
	created_at TIMESTAMP WITH TIME ZONE NOT NULL, 
	updated_at TIMESTAMP WITH TIME ZONE NOT NULL, 
	PRIMARY KEY (id)
);
CREATE INDEX IF NOT EXISTS ix_payment_transactions_driver_id ON payment_schema.payment_transactions (driver_id);
CREATE INDEX IF NOT EXISTS ix_payment_transactions_reference_id ON payment_schema.payment_transactions (reference_id);
CREATE INDEX IF NOT EXISTS ix_payment_transactions_restaurant_id ON payment_schema.payment_transactions (restaurant_id);
CREATE INDEX IF NOT EXISTS ix_payment_transactions_restaurant_owner_id ON payment_schema.payment_transactions (restaurant_owner_id);
CREATE INDEX IF NOT EXISTS ix_payment_transactions_status ON payment_schema.payment_transactions (status);
CREATE INDEX IF NOT EXISTS ix_payment_transactions_user_id ON payment_schema.payment_transactions (user_id);

CREATE TABLE IF NOT EXISTS payment_schema.wallets (
	user_id VARCHAR(64) NOT NULL, 
	balance FLOAT NOT NULL, 
	holding_balance FLOAT NOT NULL, 
	currency VARCHAR(16) NOT NULL, 
	id VARCHAR(64) NOT NULL, 
	created_at TIMESTAMP WITH TIME ZONE NOT NULL, 
	updated_at TIMESTAMP WITH TIME ZONE NOT NULL, 
	PRIMARY KEY (id)
);
CREATE UNIQUE INDEX IF NOT EXISTS ix_wallets_user_id ON payment_schema.wallets (user_id);

-- -----------------------------------------------------------------------------
-- Service: rating-service | Schema: rating_schema | Tables: 1
-- -----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS rating_schema.reviews (
	reviewer_id VARCHAR(64) NOT NULL, 
	target_id VARCHAR(64) NOT NULL, 
	target_type VARCHAR(32) NOT NULL, 
	reference_id VARCHAR(64) NOT NULL, 
	stars INTEGER NOT NULL, 
	comment TEXT, 
	image_url VARCHAR(512), 
	id VARCHAR(64) NOT NULL, 
	created_at TIMESTAMP WITH TIME ZONE NOT NULL, 
	updated_at TIMESTAMP WITH TIME ZONE NOT NULL, 
	PRIMARY KEY (id)
);
CREATE INDEX IF NOT EXISTS ix_reviews_reference_id ON rating_schema.reviews (reference_id);
CREATE INDEX IF NOT EXISTS ix_reviews_reviewer_id ON rating_schema.reviews (reviewer_id);
CREATE INDEX IF NOT EXISTS ix_reviews_target_id ON rating_schema.reviews (target_id);
CREATE INDEX IF NOT EXISTS ix_reviews_target_type ON rating_schema.reviews (target_type);

-- -----------------------------------------------------------------------------
-- Service: promo-service | Schema: promo_schema | Tables: 3
-- -----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS promo_schema.flash_sale_configs (
	config_key VARCHAR(32) NOT NULL, 
	active BOOLEAN NOT NULL, 
	campaign_name VARCHAR(128) NOT NULL, 
	voucher_code VARCHAR(32) NOT NULL, 
	bonus_discount_percent FLOAT NOT NULL, 
	featured_vouchers_json VARCHAR(255) NOT NULL, 
	ends_at TIMESTAMP WITH TIME ZONE NOT NULL, 
	id VARCHAR(64) NOT NULL, 
	created_at TIMESTAMP WITH TIME ZONE NOT NULL, 
	updated_at TIMESTAMP WITH TIME ZONE NOT NULL, 
	PRIMARY KEY (id)
);
CREATE UNIQUE INDEX IF NOT EXISTS ix_flash_sale_configs_config_key ON promo_schema.flash_sale_configs (config_key);

CREATE TABLE IF NOT EXISTS promo_schema.loyalty_accounts (
	user_id VARCHAR(64) NOT NULL, 
	points INTEGER NOT NULL, 
	tier VARCHAR(32) NOT NULL, 
	id VARCHAR(64) NOT NULL, 
	created_at TIMESTAMP WITH TIME ZONE NOT NULL, 
	updated_at TIMESTAMP WITH TIME ZONE NOT NULL, 
	PRIMARY KEY (id)
);
CREATE UNIQUE INDEX IF NOT EXISTS ix_loyalty_accounts_user_id ON promo_schema.loyalty_accounts (user_id);

CREATE TABLE IF NOT EXISTS promo_schema.vouchers (
	code VARCHAR(32) NOT NULL, 
	title VARCHAR(128) NOT NULL, 
	discount_type VARCHAR(32) NOT NULL, 
	discount_value FLOAT NOT NULL, 
	min_order_value FLOAT NOT NULL, 
	max_discount FLOAT, 
	usage_limit INTEGER NOT NULL, 
	used_count INTEGER NOT NULL, 
	is_active BOOLEAN NOT NULL, 
	expires_at TIMESTAMP WITH TIME ZONE, 
	id VARCHAR(64) NOT NULL, 
	created_at TIMESTAMP WITH TIME ZONE NOT NULL, 
	updated_at TIMESTAMP WITH TIME ZONE NOT NULL, 
	PRIMARY KEY (id)
);
CREATE UNIQUE INDEX IF NOT EXISTS ix_vouchers_code ON promo_schema.vouchers (code);

-- -----------------------------------------------------------------------------
-- Service: notification-service | Schema: notification_schema | Tables: 1
-- -----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS notification_schema.notifications (
	recipient_id VARCHAR(64) NOT NULL, 
	title VARCHAR(160) NOT NULL, 
	body TEXT NOT NULL, 
	channel VARCHAR(64) NOT NULL, 
	event_topic VARCHAR(64), 
	is_read BOOLEAN NOT NULL, 
	id VARCHAR(64) NOT NULL, 
	created_at TIMESTAMP WITH TIME ZONE NOT NULL, 
	updated_at TIMESTAMP WITH TIME ZONE NOT NULL, 
	PRIMARY KEY (id)
);
CREATE INDEX IF NOT EXISTS ix_notifications_event_topic ON notification_schema.notifications (event_topic);
CREATE INDEX IF NOT EXISTS ix_notifications_recipient_id ON notification_schema.notifications (recipient_id);

-- =============================================================================
-- Seed & Operational Dataset (Idempotent INSERT ... ON CONFLICT DO NOTHING)
-- Demo credential password for all demo accounts is PBKDF2-HMAC-SHA256 hashed.
-- =============================================================================

BEGIN;

-- 1. auth_schema.user_accounts (12 accounts across 4 RBAC roles)
INSERT INTO auth_schema.user_accounts (id, email, phone, full_name, password_hash, role, is_active, firebase_uid, created_at, updated_at) VALUES ('demo-customer-001', 'customer@rideeat.vn', '0901000001', 'Nguyen Van Khach', 'pbkdf2_sha256$100000$d480ad6a14a6a89cb0293d254d5b34ea$5a2a1de8fc61f315efe749dba2b630135dacbb4c2f8adfd69fab2ae7e39578fc', 'customer', TRUE, 'fb-customer-001', '2026-12-14T10:00:00+00:00'::timestamptz, '2026-12-14T10:00:00+00:00'::timestamptz) ON CONFLICT (id) DO NOTHING;
INSERT INTO auth_schema.user_accounts (id, email, phone, full_name, password_hash, role, is_active, firebase_uid, created_at, updated_at) VALUES ('demo-customer-002', 'customer2@rideeat.vn', '0901000009', 'Tran Thi Khach 2', 'pbkdf2_sha256$100000$d480ad6a14a6a89cb0293d254d5b34ea$5a2a1de8fc61f315efe749dba2b630135dacbb4c2f8adfd69fab2ae7e39578fc', 'customer', TRUE, 'fb-customer-002', '2026-12-14T10:00:00+00:00'::timestamptz, '2026-12-14T10:00:00+00:00'::timestamptz) ON CONFLICT (id) DO NOTHING;
INSERT INTO auth_schema.user_accounts (id, email, phone, full_name, password_hash, role, is_active, firebase_uid, created_at, updated_at) VALUES ('demo-customer-003', 'customer3@rideeat.vn', '0901000010', 'Pham Minh Khach 3', 'pbkdf2_sha256$100000$d480ad6a14a6a89cb0293d254d5b34ea$5a2a1de8fc61f315efe749dba2b630135dacbb4c2f8adfd69fab2ae7e39578fc', 'customer', TRUE, 'fb-customer-003', '2026-12-14T10:00:00+00:00'::timestamptz, '2026-12-14T10:00:00+00:00'::timestamptz) ON CONFLICT (id) DO NOTHING;
INSERT INTO auth_schema.user_accounts (id, email, phone, full_name, password_hash, role, is_active, firebase_uid, created_at, updated_at) VALUES ('demo-driver-001', 'driver@rideeat.vn', '0901000002', 'Tran Minh Tai (Xe May)', 'pbkdf2_sha256$100000$d480ad6a14a6a89cb0293d254d5b34ea$5a2a1de8fc61f315efe749dba2b630135dacbb4c2f8adfd69fab2ae7e39578fc', 'driver', TRUE, 'fb-driver-001', '2026-12-14T10:00:00+00:00'::timestamptz, '2026-12-14T10:00:00+00:00'::timestamptz) ON CONFLICT (id) DO NOTHING;
INSERT INTO auth_schema.user_accounts (id, email, phone, full_name, password_hash, role, is_active, firebase_uid, created_at, updated_at) VALUES ('demo-driver-003', 'driver2@rideeat.vn', '0901000011', 'Nguyen Hoang Nam (Xe May 2)', 'pbkdf2_sha256$100000$d480ad6a14a6a89cb0293d254d5b34ea$5a2a1de8fc61f315efe749dba2b630135dacbb4c2f8adfd69fab2ae7e39578fc', 'driver', TRUE, 'fb-driver-003', '2026-12-14T10:00:00+00:00'::timestamptz, '2026-12-14T10:00:00+00:00'::timestamptz) ON CONFLICT (id) DO NOTHING;
INSERT INTO auth_schema.user_accounts (id, email, phone, full_name, password_hash, role, is_active, firebase_uid, created_at, updated_at) VALUES ('demo-driver-002', 'drivercar@rideeat.vn', '0901000005', 'Le Van Hung (O To 4 Cho)', 'pbkdf2_sha256$100000$d480ad6a14a6a89cb0293d254d5b34ea$5a2a1de8fc61f315efe749dba2b630135dacbb4c2f8adfd69fab2ae7e39578fc', 'driver', TRUE, 'fb-driver-002', '2026-12-14T10:00:00+00:00'::timestamptz, '2026-12-14T10:00:00+00:00'::timestamptz) ON CONFLICT (id) DO NOTHING;
INSERT INTO auth_schema.user_accounts (id, email, phone, full_name, password_hash, role, is_active, firebase_uid, created_at, updated_at) VALUES ('demo-driver-004', 'driver3@rideeat.vn', '0901000012', 'Vo Quoc Bao (O To 7 Cho)', 'pbkdf2_sha256$100000$d480ad6a14a6a89cb0293d254d5b34ea$5a2a1de8fc61f315efe749dba2b630135dacbb4c2f8adfd69fab2ae7e39578fc', 'driver', TRUE, 'fb-driver-004', '2026-12-14T10:00:00+00:00'::timestamptz, '2026-12-14T10:00:00+00:00'::timestamptz) ON CONFLICT (id) DO NOTHING;
INSERT INTO auth_schema.user_accounts (id, email, phone, full_name, password_hash, role, is_active, firebase_uid, created_at, updated_at) VALUES ('demo-restaurant-001', 'restaurant@rideeat.vn', '0901000003', 'Phở Thìn & Bún Bò Huế Gia Truyền', 'pbkdf2_sha256$100000$d480ad6a14a6a89cb0293d254d5b34ea$5a2a1de8fc61f315efe749dba2b630135dacbb4c2f8adfd69fab2ae7e39578fc', 'restaurant', TRUE, 'fb-restaurant-001', '2026-12-14T10:00:00+00:00'::timestamptz, '2026-12-14T10:00:00+00:00'::timestamptz) ON CONFLICT (id) DO NOTHING;
INSERT INTO auth_schema.user_accounts (id, email, phone, full_name, password_hash, role, is_active, firebase_uid, created_at, updated_at) VALUES ('demo-restaurant-002', 'comtam@rideeat.vn', '0901000006', 'Cơm Tấm Ba Ghiền - Sài Gòn 1985', 'pbkdf2_sha256$100000$d480ad6a14a6a89cb0293d254d5b34ea$5a2a1de8fc61f315efe749dba2b630135dacbb4c2f8adfd69fab2ae7e39578fc', 'restaurant', TRUE, 'fb-restaurant-002', '2026-12-14T10:00:00+00:00'::timestamptz, '2026-12-14T10:00:00+00:00'::timestamptz) ON CONFLICT (id) DO NOTHING;
INSERT INTO auth_schema.user_accounts (id, email, phone, full_name, password_hash, role, is_active, firebase_uid, created_at, updated_at) VALUES ('demo-restaurant-003', 'katinat@rideeat.vn', '0901000007', 'Katinat & Cà Phê Thủ Công Sài Gòn', 'pbkdf2_sha256$100000$d480ad6a14a6a89cb0293d254d5b34ea$5a2a1de8fc61f315efe749dba2b630135dacbb4c2f8adfd69fab2ae7e39578fc', 'restaurant', TRUE, 'fb-restaurant-003', '2026-12-14T10:00:00+00:00'::timestamptz, '2026-12-14T10:00:00+00:00'::timestamptz) ON CONFLICT (id) DO NOTHING;
INSERT INTO auth_schema.user_accounts (id, email, phone, full_name, password_hash, role, is_active, firebase_uid, created_at, updated_at) VALUES ('demo-restaurant-004', 'healthy@rideeat.vn', '0901000008', 'Green Bowl & Crispy Kitchen', 'pbkdf2_sha256$100000$d480ad6a14a6a89cb0293d254d5b34ea$5a2a1de8fc61f315efe749dba2b630135dacbb4c2f8adfd69fab2ae7e39578fc', 'restaurant', TRUE, 'fb-restaurant-004', '2026-12-14T10:00:00+00:00'::timestamptz, '2026-12-14T10:00:00+00:00'::timestamptz) ON CONFLICT (id) DO NOTHING;
INSERT INTO auth_schema.user_accounts (id, email, phone, full_name, password_hash, role, is_active, firebase_uid, created_at, updated_at) VALUES ('demo-admin-001', 'admin@rideeat.vn', '0901000004', 'Quan Tri Vien RideEat', 'pbkdf2_sha256$100000$d480ad6a14a6a89cb0293d254d5b34ea$5a2a1de8fc61f315efe749dba2b630135dacbb4c2f8adfd69fab2ae7e39578fc', 'admin', TRUE, 'fb-admin-001', '2026-12-14T10:00:00+00:00'::timestamptz, '2026-12-14T10:00:00+00:00'::timestamptz) ON CONFLICT (id) DO NOTHING;

-- 2. user_schema (user_profiles, saved_addresses, driver_profiles)
INSERT INTO user_schema.user_profiles (id, user_id, full_name, phone, avatar_url, created_at, updated_at) VALUES ('profile-customer-001', 'demo-customer-001', 'Nguyen Van Khach', '0901000001', 'https://api.dicebear.com/7.x/avataaars/svg?seed=customer001', '2026-12-14T10:00:00+00:00'::timestamptz, '2026-12-14T10:00:00+00:00'::timestamptz) ON CONFLICT (id) DO NOTHING;
INSERT INTO user_schema.user_profiles (id, user_id, full_name, phone, avatar_url, created_at, updated_at) VALUES ('profile-customer-002', 'demo-customer-002', 'Tran Thi Khach 2', '0901000009', 'https://api.dicebear.com/7.x/avataaars/svg?seed=customer002', '2026-12-14T10:00:00+00:00'::timestamptz, '2026-12-14T10:00:00+00:00'::timestamptz) ON CONFLICT (id) DO NOTHING;
INSERT INTO user_schema.user_profiles (id, user_id, full_name, phone, avatar_url, created_at, updated_at) VALUES ('profile-customer-003', 'demo-customer-003', 'Pham Minh Khach 3', '0901000010', 'https://api.dicebear.com/7.x/avataaars/svg?seed=customer003', '2026-12-14T10:00:00+00:00'::timestamptz, '2026-12-14T10:00:00+00:00'::timestamptz) ON CONFLICT (id) DO NOTHING;
INSERT INTO user_schema.user_profiles (id, user_id, full_name, phone, avatar_url, created_at, updated_at) VALUES ('profile-driver-001', 'demo-driver-001', 'Tran Van Tai Xe', '0901000002', 'https://api.dicebear.com/7.x/avataaars/svg?seed=driver001', '2026-12-14T10:00:00+00:00'::timestamptz, '2026-12-14T10:00:00+00:00'::timestamptz) ON CONFLICT (id) DO NOTHING;
INSERT INTO user_schema.user_profiles (id, user_id, full_name, phone, avatar_url, created_at, updated_at) VALUES ('profile-driver-002', 'demo-driver-002', 'Le Van Tai Xe O To', '0901000005', 'https://api.dicebear.com/7.x/avataaars/svg?seed=driver002', '2026-12-14T10:00:00+00:00'::timestamptz, '2026-12-14T10:00:00+00:00'::timestamptz) ON CONFLICT (id) DO NOTHING;
INSERT INTO user_schema.user_profiles (id, user_id, full_name, phone, avatar_url, created_at, updated_at) VALUES ('profile-driver-003', 'demo-driver-003', 'Nguyen Hoang Nam (Xe May 2)', '0901000011', 'https://api.dicebear.com/7.x/avataaars/svg?seed=demo-driver-003', '2026-12-14T10:00:00+00:00'::timestamptz, '2026-12-14T10:00:00+00:00'::timestamptz) ON CONFLICT (id) DO NOTHING;
INSERT INTO user_schema.user_profiles (id, user_id, full_name, phone, avatar_url, created_at, updated_at) VALUES ('profile-driver-004', 'demo-driver-004', 'Vo Quoc Bao (O To 7 Cho)', '0901000012', 'https://api.dicebear.com/7.x/avataaars/svg?seed=demo-driver-004', '2026-12-14T10:00:00+00:00'::timestamptz, '2026-12-14T10:00:00+00:00'::timestamptz) ON CONFLICT (id) DO NOTHING;
INSERT INTO user_schema.saved_addresses (id, profile_id, user_id, label, full_address, latitude, longitude, is_default, created_at, updated_at) VALUES ('addr-home-001', 'profile-customer-001', 'demo-customer-001', 'Home', 'Cho Ben Thanh, Quan 1, TP. Ho Chi Minh', 10.7725, 106.698, TRUE, '2026-12-14T10:00:00+00:00'::timestamptz, '2026-12-14T10:00:00+00:00'::timestamptz) ON CONFLICT (id) DO NOTHING;
INSERT INTO user_schema.saved_addresses (id, profile_id, user_id, label, full_address, latitude, longitude, is_default, created_at, updated_at) VALUES ('addr-work-001', 'profile-customer-001', 'demo-customer-001', 'Office', 'Landmark 81, Binh Thanh, TP. Ho Chi Minh', 10.795, 106.7218, FALSE, '2026-12-14T10:00:00+00:00'::timestamptz, '2026-12-14T10:00:00+00:00'::timestamptz) ON CONFLICT (id) DO NOTHING;
INSERT INTO user_schema.driver_profiles (id, user_id, vehicle_type, license_plate, license_image_url, status, is_online, created_at, updated_at) VALUES ('driver-profile-001', 'demo-driver-001', 'motorbike', '59-A1 123.45', 'https://storage.googleapis.com/rideeat-soa.appspot.com/licenses/driver-001.jpg', 'approved', TRUE, '2026-12-14T10:00:00+00:00'::timestamptz, '2026-12-14T10:00:00+00:00'::timestamptz) ON CONFLICT (id) DO NOTHING;
INSERT INTO user_schema.driver_profiles (id, user_id, vehicle_type, license_plate, license_image_url, status, is_online, created_at, updated_at) VALUES ('driver-profile-002', 'demo-driver-002', 'car4', '51F-888.99', 'https://storage.googleapis.com/rideeat-soa.appspot.com/licenses/driver-002.jpg', 'approved', TRUE, '2026-12-14T10:00:00+00:00'::timestamptz, '2026-12-14T10:00:00+00:00'::timestamptz) ON CONFLICT (id) DO NOTHING;
INSERT INTO user_schema.driver_profiles (id, user_id, vehicle_type, license_plate, license_image_url, status, is_online, created_at, updated_at) VALUES ('driver-profile-003', 'demo-driver-003', 'motorbike', '59-C2 456.78', 'https://storage.googleapis.com/rideeat-soa.appspot.com/licenses/demo-driver-003.jpg', 'approved', TRUE, '2026-12-14T10:00:00+00:00'::timestamptz, '2026-12-14T10:00:00+00:00'::timestamptz) ON CONFLICT (id) DO NOTHING;
INSERT INTO user_schema.driver_profiles (id, user_id, vehicle_type, license_plate, license_image_url, status, is_online, created_at, updated_at) VALUES ('driver-profile-004', 'demo-driver-004', 'car7', '51G-999.88', 'https://storage.googleapis.com/rideeat-soa.appspot.com/licenses/demo-driver-004.jpg', 'approved', TRUE, '2026-12-14T10:00:00+00:00'::timestamptz, '2026-12-14T10:00:00+00:00'::timestamptz) ON CONFLICT (id) DO NOTHING;

-- 3. ride_schema.vehicle_pricing_configs
INSERT INTO ride_schema.vehicle_pricing_configs (id, vehicle_type, display_name, base_fare, per_km_rate, per_minute_rate, min_fare, max_surge_multiplier, updated_by, created_at, updated_at) VALUES ('pricing-motorbike', 'motorbike', 'Xe máy (Bike)', 12000.0, 4500.0, 300.0, 12000.0, 2.5, 'demo-admin-001', '2026-12-14T10:00:00+00:00'::timestamptz, '2026-12-14T10:00:00+00:00'::timestamptz) ON CONFLICT (id) DO NOTHING;
INSERT INTO ride_schema.vehicle_pricing_configs (id, vehicle_type, display_name, base_fare, per_km_rate, per_minute_rate, min_fare, max_surge_multiplier, updated_by, created_at, updated_at) VALUES ('pricing-car_4', 'car_4', 'Ô tô 4 chỗ', 25000.0, 11000.0, 500.0, 25000.0, 2.5, 'demo-admin-001', '2026-12-14T10:00:00+00:00'::timestamptz, '2026-12-14T10:00:00+00:00'::timestamptz) ON CONFLICT (id) DO NOTHING;
INSERT INTO ride_schema.vehicle_pricing_configs (id, vehicle_type, display_name, base_fare, per_km_rate, per_minute_rate, min_fare, max_surge_multiplier, updated_by, created_at, updated_at) VALUES ('pricing-car_7', 'car_7', 'Ô tô 7 chỗ', 30000.0, 14000.0, 600.0, 30000.0, 2.5, 'demo-admin-001', '2026-12-14T10:00:00+00:00'::timestamptz, '2026-12-14T10:00:00+00:00'::timestamptz) ON CONFLICT (id) DO NOTHING;
INSERT INTO ride_schema.vehicle_pricing_configs (id, vehicle_type, display_name, base_fare, per_km_rate, per_minute_rate, min_fare, max_surge_multiplier, updated_by, created_at, updated_at) VALUES ('pricing-luxury', 'luxury', 'Luxury VIP', 65000.0, 21000.0, 1800.0, 65000.0, 2.5, 'demo-admin-001', '2026-12-14T10:00:00+00:00'::timestamptz, '2026-12-14T10:00:00+00:00'::timestamptz) ON CONFLICT (id) DO NOTHING;

-- 4. ride_schema.rides & ride_messages (sample completed + cancelled escrow rides)
INSERT INTO ride_schema.rides (id, customer_id, driver_id, pickup_address, pickup_lat, pickup_lng, dropoff_address, dropoff_lat, dropoff_lng, vehicle_type, distance_km, duration_minutes, estimated_price, discount_amount, final_price, surge_multiplier, status, payment_method, cancel_reason, is_scheduled, handover_requested, created_at, updated_at) VALUES ('ride-sample-completed-001', 'demo-customer-001', 'demo-driver-001', 'Chợ Bến Thành, Quận 1', 10.7725, 106.698, 'Vinhomes Landmark 81, Bình Thạnh', 10.795, 106.7218, 'motorbike', 4.1, 14, 30450.0, 0.0, 30450.0, 1.0, 'completed', 'wallet', NULL, FALSE, FALSE, '2026-12-14T10:00:00+00:00'::timestamptz, '2026-12-14T10:00:00+00:00'::timestamptz) ON CONFLICT (id) DO NOTHING;
INSERT INTO ride_schema.rides (id, customer_id, driver_id, pickup_address, pickup_lat, pickup_lng, dropoff_address, dropoff_lat, dropoff_lng, vehicle_type, distance_km, duration_minutes, estimated_price, discount_amount, final_price, surge_multiplier, status, payment_method, cancel_reason, is_scheduled, handover_requested, created_at, updated_at) VALUES ('ride-sample-cancelled-002', 'demo-customer-002', 'demo-driver-002', 'Chợ Bến Thành, Quận 1', 10.7725, 106.698, 'Vinhomes Landmark 81, Bình Thạnh', 10.795, 106.7218, 'car_4', 4.1, 14, 77100.0, 22930.0, 54170.0, 1.0, 'cancelled', 'wallet', 'Cancelled by customer', FALSE, FALSE, '2026-12-14T10:00:00+00:00'::timestamptz, '2026-12-14T10:00:00+00:00'::timestamptz) ON CONFLICT (id) DO NOTHING;
INSERT INTO ride_schema.ride_messages (id, ride_id, sender_id, sender_role, content, created_at, updated_at) VALUES ('msg-sample-001', 'ride-sample-completed-001', 'demo-driver-001', 'driver', 'Tôi đang đến cổng chính Chợ Bến Thành đón bạn.', '2026-12-14T10:00:00+00:00'::timestamptz, '2026-12-14T10:00:00+00:00'::timestamptz) ON CONFLICT (id) DO NOTHING;

-- 5. food_schema (food_delivery_pricing_configs, restaurants, menu_items, food_orders)
INSERT INTO food_schema.food_delivery_pricing_configs (id, config_key, display_name, base_delivery_fee, base_distance_km, per_km_rate, min_delivery_fee, max_delivery_fee, small_order_threshold, small_order_fee, peak_weather_surcharge, updated_by, created_at, updated_at) VALUES ('food-delivery-default', 'default', 'Phí giao đồ ăn chuẩn RideFood VN', 15000.0, 2.0, 4500.0, 15000.0, 60000.0, 50000.0, 0.0, 0.0, 'demo-admin-001', '2026-12-14T10:00:00+00:00'::timestamptz, '2026-12-14T10:00:00+00:00'::timestamptz) ON CONFLICT (id) DO NOTHING;
INSERT INTO food_schema.restaurants (id, owner_id, name, address, latitude, longitude, category, open_time, close_time, is_open, rating, banner_url, created_at, updated_at) VALUES ('rest-pho-thin-01', 'demo-restaurant-001', 'Phở Thìn & Bún Bò Huế Gia Truyền', '120 Nguyễn Thị Minh Khai, Quận 1, TP.HCM', 10.7798, 106.6945, 'Phở & Bún Bò Huế', '06:00', '23:00', TRUE, 4.9, 'https://images.unsplash.com/photo-1582878826629-29b7ad1cdc43?w=800', '2026-12-14T10:00:00+00:00'::timestamptz, '2026-12-14T10:00:00+00:00'::timestamptz) ON CONFLICT (id) DO NOTHING;
INSERT INTO food_schema.menu_items (id, restaurant_id, name, description, price, category, is_available, created_at, updated_at) VALUES ('rest-pho-thin-01-item-01', 'rest-pho-thin-01', 'Phở Bò Tái Lăn Đặc Biệt', 'Thịt bò thăn xào tỏi thơm nồng trên chảo gang, nước ninh xương 18 giờ', 65000.0, 'soup', TRUE, '2026-12-14T10:00:00+00:00'::timestamptz, '2026-12-14T10:00:00+00:00'::timestamptz) ON CONFLICT (id) DO NOTHING;
INSERT INTO food_schema.menu_items (id, restaurant_id, name, description, price, category, is_available, created_at, updated_at) VALUES ('rest-pho-thin-01-item-02', 'rest-pho-thin-01', 'Phở Bò Chín Nạm Gầu Nước Trong', 'Nạm gầu giòn sần sật, nước dùng thanh ngọt tự nhiên không mì chính', 62000.0, 'soup', TRUE, '2026-12-14T10:00:00+00:00'::timestamptz, '2026-12-14T10:00:00+00:00'::timestamptz) ON CONFLICT (id) DO NOTHING;
INSERT INTO food_schema.menu_items (id, restaurant_id, name, description, price, category, is_available, created_at, updated_at) VALUES ('rest-pho-thin-01-item-03', 'rest-pho-thin-01', 'Bún Thang Phố Cổ Hà Nội', 'Trứng tráng chỉ, gà xé, giò lụa, nấm hương nước dùng thơm ngát', 68000.0, 'cooking-pot', TRUE, '2026-12-14T10:00:00+00:00'::timestamptz, '2026-12-14T10:00:00+00:00'::timestamptz) ON CONFLICT (id) DO NOTHING;
INSERT INTO food_schema.menu_items (id, restaurant_id, name, description, price, category, is_available, created_at, updated_at) VALUES ('rest-pho-thin-01-item-04', 'rest-pho-thin-01', 'Quẩy Giòn Hà Nội Nóng Hổi (Đĩa)', 'Quẩy chiên vàng ruộm giòn tan, nhúng nước phở béo ngậy', 15000.0, 'cookie', TRUE, '2026-12-14T10:00:00+00:00'::timestamptz, '2026-12-14T10:00:00+00:00'::timestamptz) ON CONFLICT (id) DO NOTHING;
INSERT INTO food_schema.menu_items (id, restaurant_id, name, description, price, category, is_available, created_at, updated_at) VALUES ('rest-pho-thin-01-item-05', 'rest-pho-thin-01', 'Trà Đá Thảo Mộc Thanh Nhiệt', 'Trà thảo mộc hoa cúc ủ lạnh giải nhiệt sảng khoái', 10000.0, 'cup-soda', TRUE, '2026-12-14T10:00:00+00:00'::timestamptz, '2026-12-14T10:00:00+00:00'::timestamptz) ON CONFLICT (id) DO NOTHING;
INSERT INTO food_schema.menu_items (id, restaurant_id, name, description, price, category, is_available, created_at, updated_at) VALUES ('rest-pho-thin-01-item-06', 'rest-pho-thin-01', 'Bún Bò Huế Đặc Biệt Thập Cẩm Giò Heo', 'Nước dùng ruốc sả thơm nồng, bắp hoa, chả cua, móng giò heo mềm', 72000.0, 'cooking-pot', TRUE, '2026-12-14T10:00:00+00:00'::timestamptz, '2026-12-14T10:00:00+00:00'::timestamptz) ON CONFLICT (id) DO NOTHING;
INSERT INTO food_schema.menu_items (id, restaurant_id, name, description, price, category, is_available, created_at, updated_at) VALUES ('rest-pho-thin-01-item-07', 'rest-pho-thin-01', 'Bún Bò Tái Bắp Hoa Chả Cua', 'Bắp hoa bò giòn sần sật kết hợp chả cua nguyên chất giã tay xứ Huế', 62000.0, 'soup', TRUE, '2026-12-14T10:00:00+00:00'::timestamptz, '2026-12-14T10:00:00+00:00'::timestamptz) ON CONFLICT (id) DO NOTHING;
INSERT INTO food_schema.menu_items (id, restaurant_id, name, description, price, category, is_available, created_at, updated_at) VALUES ('rest-pho-thin-01-item-08', 'rest-pho-thin-01', 'Bánh Bèo Chén Tôm Cháy Sa Tế (Khay 6 Chén)', 'Bột gạo dẻo mịn rắc tôm cháy đỏ hồng, tóp mỡ da heo sốt mắm ớt', 38000.0, 'utensils', TRUE, '2026-12-14T10:00:00+00:00'::timestamptz, '2026-12-14T10:00:00+00:00'::timestamptz) ON CONFLICT (id) DO NOTHING;
INSERT INTO food_schema.menu_items (id, restaurant_id, name, description, price, category, is_available, created_at, updated_at) VALUES ('rest-pho-thin-01-item-09', 'rest-pho-thin-01', 'Nem Lụi Nướng Than Bọc Sả (4 Cây)', 'Nem giò sống quấn đầu sả nướng vàng, chấm sốt đậu phộng gan bùi béo', 45000.0, 'flame', TRUE, '2026-12-14T10:00:00+00:00'::timestamptz, '2026-12-14T10:00:00+00:00'::timestamptz) ON CONFLICT (id) DO NOTHING;
INSERT INTO food_schema.menu_items (id, restaurant_id, name, description, price, category, is_available, created_at, updated_at) VALUES ('rest-pho-thin-01-item-10', 'rest-pho-thin-01', 'Nước Mơ Ngâm Chùa Hương Đá', 'Mơ ngâm ủ đường phèn thanh chua kích thích vị giác', 22000.0, 'cup-soda', TRUE, '2026-12-14T10:00:00+00:00'::timestamptz, '2026-12-14T10:00:00+00:00'::timestamptz) ON CONFLICT (id) DO NOTHING;
INSERT INTO food_schema.restaurants (id, owner_id, name, address, latitude, longitude, category, open_time, close_time, is_open, rating, banner_url, created_at, updated_at) VALUES ('rest-com-tam-02', 'demo-restaurant-002', 'Cơm Tấm Ba Ghiền - Sài Gòn 1985', '84 Đặng Văn Ngữ, Phú Nhuận, TP.HCM', 10.7931, 106.6708, 'Cơm Tấm & Món Việt', '06:30', '22:30', TRUE, 4.8, 'https://images.unsplash.com/photo-1569058242253-92a9c755a0ec?w=800', '2026-12-14T10:00:00+00:00'::timestamptz, '2026-12-14T10:00:00+00:00'::timestamptz) ON CONFLICT (id) DO NOTHING;
INSERT INTO food_schema.menu_items (id, restaurant_id, name, description, price, category, is_available, created_at, updated_at) VALUES ('rest-com-tam-02-item-01', 'rest-com-tam-02', 'Cơm Tấm Sườn Bì Chả Trứng Đặc Biệt', 'Miếng sườn cốt lết to bản ướp sả ớt nướng than hoa kèm chả trứng', 75000.0, 'beef', TRUE, '2026-12-14T10:00:00+00:00'::timestamptz, '2026-12-14T10:00:00+00:00'::timestamptz) ON CONFLICT (id) DO NOTHING;
INSERT INTO food_schema.menu_items (id, restaurant_id, name, description, price, category, is_available, created_at, updated_at) VALUES ('rest-com-tam-02-item-02', 'rest-com-tam-02', 'Cơm Sườn Cây Nướng Mật Ong Rừng', 'Sườn cây nướng mềm róc xương, sốt mật ong bóng bẩy thơm lừng', 65000.0, 'beef', TRUE, '2026-12-14T10:00:00+00:00'::timestamptz, '2026-12-14T10:00:00+00:00'::timestamptz) ON CONFLICT (id) DO NOTHING;
INSERT INTO food_schema.menu_items (id, restaurant_id, name, description, price, category, is_available, created_at, updated_at) VALUES ('rest-com-tam-02-item-03', 'rest-com-tam-02', 'Cơm Đùi Gà Xối Mỡ Da Giòn', 'Đùi gà góc tư chiên xối mỡ giòn rụm bên ngoài mọng nước bên trong', 58000.0, 'drumstick', TRUE, '2026-12-14T10:00:00+00:00'::timestamptz, '2026-12-14T10:00:00+00:00'::timestamptz) ON CONFLICT (id) DO NOTHING;
INSERT INTO food_schema.menu_items (id, restaurant_id, name, description, price, category, is_available, created_at, updated_at) VALUES ('rest-com-tam-02-item-04', 'rest-com-tam-02', 'Canh Khổ Qua Nhồi Thịt Thác Lác', 'Khổ qua nhồi thịt băm và cá thác lác dẻo dai hầm xương ngọt lịm', 25000.0, 'soup', TRUE, '2026-12-14T10:00:00+00:00'::timestamptz, '2026-12-14T10:00:00+00:00'::timestamptz) ON CONFLICT (id) DO NOTHING;
INSERT INTO food_schema.menu_items (id, restaurant_id, name, description, price, category, is_available, created_at, updated_at) VALUES ('rest-com-tam-02-item-05', 'rest-com-tam-02', 'Trà Tắc Xí Muội Mát Lạnh', 'Chua ngọt mặn mà đậm đà vị xí muội giải nhiệt sau bữa trưa', 18000.0, 'cup-soda', TRUE, '2026-12-14T10:00:00+00:00'::timestamptz, '2026-12-14T10:00:00+00:00'::timestamptz) ON CONFLICT (id) DO NOTHING;
INSERT INTO food_schema.restaurants (id, owner_id, name, address, latitude, longitude, category, open_time, close_time, is_open, rating, banner_url, created_at, updated_at) VALUES ('rest-highlands-04', 'demo-restaurant-003', 'Katinat & Cà Phê Thủ Công Sài Gòn', '92 Đồng Khởi, Quận 1, TP.HCM', 10.7756, 106.7034, 'Trà Sữa & Cà Phê', '07:00', '23:30', TRUE, 4.9, 'https://images.unsplash.com/photo-1558857563-b37df2dd4364?w=800', '2026-12-14T10:00:00+00:00'::timestamptz, '2026-12-14T10:00:00+00:00'::timestamptz) ON CONFLICT (id) DO NOTHING;
INSERT INTO food_schema.menu_items (id, restaurant_id, name, description, price, category, is_available, created_at, updated_at) VALUES ('rest-highlands-04-item-01', 'rest-highlands-04', 'Trà Sữa Chôm Chôm Nướng Kem Phô Mai', 'Kem phô mai béo ngậy nướng cháy mặt trên nền trà sữa ô long đậm vị', 55000.0, 'cup-soda', TRUE, '2026-12-14T10:00:00+00:00'::timestamptz, '2026-12-14T10:00:00+00:00'::timestamptz) ON CONFLICT (id) DO NOTHING;
INSERT INTO food_schema.menu_items (id, restaurant_id, name, description, price, category, is_available, created_at, updated_at) VALUES ('rest-highlands-04-item-02', 'rest-highlands-04', 'Cà Phê Sữa Đá Sài Gòn Pha Phin', 'Robusta Buôn Ma Thuột rang mộc pha phin, sữa đặc ngọt dịu đậm đà', 35000.0, 'coffee', TRUE, '2026-12-14T10:00:00+00:00'::timestamptz, '2026-12-14T10:00:00+00:00'::timestamptz) ON CONFLICT (id) DO NOTHING;
INSERT INTO food_schema.menu_items (id, restaurant_id, name, description, price, category, is_available, created_at, updated_at) VALUES ('rest-highlands-04-item-03', 'rest-highlands-04', 'Trà Đào Hồng Đài Hạt Chia', 'Hồng trà ủ lạnh thơm thanh, đào miếng giòn và hạt chia bổ dưỡng', 48000.0, 'cup-soda', TRUE, '2026-12-14T10:00:00+00:00'::timestamptz, '2026-12-14T10:00:00+00:00'::timestamptz) ON CONFLICT (id) DO NOTHING;
INSERT INTO food_schema.menu_items (id, restaurant_id, name, description, price, category, is_available, created_at, updated_at) VALUES ('rest-highlands-04-item-04', 'rest-highlands-04', 'Bánh Croissant Bơ Tỏi Phô Mai Nóng', 'Bánh sừng bò ngàn lớp nướng nóng giòn quyện sốt bơ tỏi thơm lừng', 42000.0, 'cake', TRUE, '2026-12-14T10:00:00+00:00'::timestamptz, '2026-12-14T10:00:00+00:00'::timestamptz) ON CONFLICT (id) DO NOTHING;
INSERT INTO food_schema.menu_items (id, restaurant_id, name, description, price, category, is_available, created_at, updated_at) VALUES ('rest-highlands-04-item-05', 'rest-highlands-04', 'Espresso Macchiato Đá Xay Caramel', 'Cà phê đậm vị kết hợp sốt caramel muối bồng bềnh béo mịn', 52000.0, 'coffee', TRUE, '2026-12-14T10:00:00+00:00'::timestamptz, '2026-12-14T10:00:00+00:00'::timestamptz) ON CONFLICT (id) DO NOTHING;
INSERT INTO food_schema.restaurants (id, owner_id, name, address, latitude, longitude, category, open_time, close_time, is_open, rating, banner_url, created_at, updated_at) VALUES ('rest-green-healthy-06', 'demo-restaurant-004', 'Green Bowl & Crispy Kitchen', '45 Thảo Điền, TP. Thủ Đức, TP.HCM', 10.8045, 106.7336, 'Healthy & Burger', '08:00', '22:30', TRUE, 4.8, 'https://images.unsplash.com/photo-1540420773420-3366772f4999?w=800', '2026-12-14T10:00:00+00:00'::timestamptz, '2026-12-14T10:00:00+00:00'::timestamptz) ON CONFLICT (id) DO NOTHING;
INSERT INTO food_schema.menu_items (id, restaurant_id, name, description, price, category, is_available, created_at, updated_at) VALUES ('rest-green-healthy-06-item-01', 'rest-green-healthy-06', 'Burger Bò Phô Mai Khổng Lồ 2 Tầng', '2 lát bò Úc nướng lửa hồng, 2 lát phô mai Cheddar tan chảy, sốt BBQ khói', 79000.0, 'sandwich', TRUE, '2026-12-14T10:00:00+00:00'::timestamptz, '2026-12-14T10:00:00+00:00'::timestamptz) ON CONFLICT (id) DO NOTHING;
INSERT INTO food_schema.menu_items (id, restaurant_id, name, description, price, category, is_available, created_at, updated_at) VALUES ('rest-green-healthy-06-item-02', 'rest-green-healthy-06', 'Gà Rán Cay Giòn Rụm Sốt Mật Ong Tỏi (2 Miếng)', 'Gà tươi tẩm bột 11 gia vị chiên giòn tan rắc mè rang thơm nức', 68000.0, 'drumstick', TRUE, '2026-12-14T10:00:00+00:00'::timestamptz, '2026-12-14T10:00:00+00:00'::timestamptz) ON CONFLICT (id) DO NOTHING;
INSERT INTO food_schema.menu_items (id, restaurant_id, name, description, price, category, is_available, created_at, updated_at) VALUES ('rest-green-healthy-06-item-03', 'rest-green-healthy-06', 'Burger Gà Giòn Cay Sốt Mayo Tỏi Ớt', 'Ức gà phi lê chiên giòn kẹp rau xà lách tươi, dưa chuột muối giòn', 59000.0, 'sandwich', TRUE, '2026-12-14T10:00:00+00:00'::timestamptz, '2026-12-14T10:00:00+00:00'::timestamptz) ON CONFLICT (id) DO NOTHING;
INSERT INTO food_schema.menu_items (id, restaurant_id, name, description, price, category, is_available, created_at, updated_at) VALUES ('rest-green-healthy-06-item-04', 'rest-green-healthy-06', 'Khoai Tây Chiên Lắc Phô Mai Rong Biển', 'Khoai tây cọng Bỉ chiên vàng ươm lắc ngập bột phô mai mặn béo', 39000.0, 'cookie', TRUE, '2026-12-14T10:00:00+00:00'::timestamptz, '2026-12-14T10:00:00+00:00'::timestamptz) ON CONFLICT (id) DO NOTHING;
INSERT INTO food_schema.menu_items (id, restaurant_id, name, description, price, category, is_available, created_at, updated_at) VALUES ('rest-green-healthy-06-item-05', 'rest-green-healthy-06', 'Coca-Cola Tươi Ly Khổng Lồ Kèm Chanh Đá', 'Nước ngọt có ga ướp lạnh đánh tan dầu mỡ sảng khoái', 20000.0, 'cup-soda', TRUE, '2026-12-14T10:00:00+00:00'::timestamptz, '2026-12-14T10:00:00+00:00'::timestamptz) ON CONFLICT (id) DO NOTHING;
INSERT INTO food_schema.menu_items (id, restaurant_id, name, description, price, category, is_available, created_at, updated_at) VALUES ('rest-green-healthy-06-item-06', 'rest-green-healthy-06', 'Salad Ức Gà Nướng Sốt Mè Rang Nhật Bản', 'Ức gà thảo mộc xé sợi, xà lách xoăn, cà chua bi, trứng luộc và mè rang', 65000.0, 'salad', TRUE, '2026-12-14T10:00:00+00:00'::timestamptz, '2026-12-14T10:00:00+00:00'::timestamptz) ON CONFLICT (id) DO NOTHING;
INSERT INTO food_schema.menu_items (id, restaurant_id, name, description, price, category, is_available, created_at, updated_at) VALUES ('rest-green-healthy-06-item-07', 'rest-green-healthy-06', 'Bún Gạo Lứt Trộn Nấm Đùi Gà & Đậu Hũ Non', 'Bún lứt dai giòn sốt xì dầu tỏi ớt, nấm kho tiêu và đậu non chiên vàng', 55000.0, 'leaf', TRUE, '2026-12-14T10:00:00+00:00'::timestamptz, '2026-12-14T10:00:00+00:00'::timestamptz) ON CONFLICT (id) DO NOTHING;
INSERT INTO food_schema.menu_items (id, restaurant_id, name, description, price, category, is_available, created_at, updated_at) VALUES ('rest-green-healthy-06-item-08', 'rest-green-healthy-06', 'Poke Bowl Cá Hồi Tươi Bơ Sáp & Trứng Tôm', 'Cá hồi Na Uy sốt Ponzu mè, bơ sáp Đắk Lắk trên nền cơm gạo lứt', 89000.0, 'fish', TRUE, '2026-12-14T10:00:00+00:00'::timestamptz, '2026-12-14T10:00:00+00:00'::timestamptz) ON CONFLICT (id) DO NOTHING;
INSERT INTO food_schema.menu_items (id, restaurant_id, name, description, price, category, is_available, created_at, updated_at) VALUES ('rest-green-healthy-06-item-09', 'rest-green-healthy-06', 'Nước Ép Cần Tây Táo Xanh Detox Giữ Dáng', 'Ép lạnh nguyên chất 100% không thêm đường thanh lọc cơ thể', 42000.0, 'apple', TRUE, '2026-12-14T10:00:00+00:00'::timestamptz, '2026-12-14T10:00:00+00:00'::timestamptz) ON CONFLICT (id) DO NOTHING;
INSERT INTO food_schema.menu_items (id, restaurant_id, name, description, price, category, is_available, created_at, updated_at) VALUES ('rest-green-healthy-06-item-10', 'rest-green-healthy-06', 'Sữa Hạt Hạnh Nhân Yến Mạch Dưỡng Nhan', 'Sữa hạt organic nấu mới mỗi ngày giàu vitamin E và chất xơ hòa tan', 38000.0, 'heart-pulse', TRUE, '2026-12-14T10:00:00+00:00'::timestamptz, '2026-12-14T10:00:00+00:00'::timestamptz) ON CONFLICT (id) DO NOTHING;
INSERT INTO food_schema.food_orders (id, customer_id, restaurant_id, restaurant_name, driver_id, delivery_address, delivery_lat, delivery_lng, items_json, subtotal, delivery_fee, discount_amount, total_amount, payment_method, status, pickup_pin, created_at, updated_at) VALUES ('order-sample-001', 'demo-customer-001', 'rest-pho-thin-01', 'Phở Thìn & Bún Bò Huế Gia Truyền', 'demo-driver-001', 'Chợ Bến Thành, Quận 1, TP.HCM', 10.7725, 106.6980, '[{"menu_item_id": "rest-pho-thin-01-item-01", "name": "Phở Bò Tái Lăn Đặc Biệt", "quantity": 1, "unit_price": 65000.0}]', 65000.0, 15000.0, 0.0, 80000.0, 'wallet', 'completed', '4821', '2026-12-14T10:00:00+00:00'::timestamptz, '2026-12-14T10:00:00+00:00'::timestamptz) ON CONFLICT (id) DO NOTHING;

-- 6. payment_schema (wallets, payment_transactions)
INSERT INTO payment_schema.wallets (id, user_id, balance, holding_balance, currency, created_at, updated_at) VALUES ('wallet-cust-001', 'demo-customer-001', 459550.0, 0.0, 'VND', '2026-12-14T10:00:00+00:00'::timestamptz, '2026-12-14T10:00:00+00:00'::timestamptz) ON CONFLICT (id) DO NOTHING;
INSERT INTO payment_schema.wallets (id, user_id, balance, holding_balance, currency, created_at, updated_at) VALUES ('wallet-cust-002', 'demo-customer-002', 258581.0, 18480.0, 'VND', '2026-12-14T10:00:00+00:00'::timestamptz, '2026-12-14T10:00:00+00:00'::timestamptz) ON CONFLICT (id) DO NOTHING;
INSERT INTO payment_schema.wallets (id, user_id, balance, holding_balance, currency, created_at, updated_at) VALUES ('wallet-cust-003', 'demo-customer-003', 500000.0, 0.0, 'VND', '2026-12-14T10:00:00+00:00'::timestamptz, '2026-12-14T10:00:00+00:00'::timestamptz) ON CONFLICT (id) DO NOTHING;
INSERT INTO payment_schema.wallets (id, user_id, balance, holding_balance, currency, created_at, updated_at) VALUES ('wallet-drv-001', 'demo-driver-001', 37860.0, 0.0, 'VND', '2026-12-14T10:00:00+00:00'::timestamptz, '2026-12-14T10:00:00+00:00'::timestamptz) ON CONFLICT (id) DO NOTHING;
INSERT INTO payment_schema.wallets (id, user_id, balance, holding_balance, currency, created_at, updated_at) VALUES ('wallet-drv-002', 'demo-driver-002', 0.0, 0.0, 'VND', '2026-12-14T10:00:00+00:00'::timestamptz, '2026-12-14T10:00:00+00:00'::timestamptz) ON CONFLICT (id) DO NOTHING;
INSERT INTO payment_schema.wallets (id, user_id, balance, holding_balance, currency, created_at, updated_at) VALUES ('wallet-drv-003', 'demo-driver-003', 0.0, 0.0, 'VND', '2026-12-14T10:00:00+00:00'::timestamptz, '2026-12-14T10:00:00+00:00'::timestamptz) ON CONFLICT (id) DO NOTHING;
INSERT INTO payment_schema.wallets (id, user_id, balance, holding_balance, currency, created_at, updated_at) VALUES ('wallet-drv-004', 'demo-driver-004', 0.0, 0.0, 'VND', '2026-12-14T10:00:00+00:00'::timestamptz, '2026-12-14T10:00:00+00:00'::timestamptz) ON CONFLICT (id) DO NOTHING;
INSERT INTO payment_schema.wallets (id, user_id, balance, holding_balance, currency, created_at, updated_at) VALUES ('wallet-rest-001', 'demo-restaurant-001', 58500.0, 0.0, 'VND', '2026-12-14T10:00:00+00:00'::timestamptz, '2026-12-14T10:00:00+00:00'::timestamptz) ON CONFLICT (id) DO NOTHING;
INSERT INTO payment_schema.wallets (id, user_id, balance, holding_balance, currency, created_at, updated_at) VALUES ('wallet-rest-002', 'demo-restaurant-002', 0.0, 0.0, 'VND', '2026-12-14T10:00:00+00:00'::timestamptz, '2026-12-14T10:00:00+00:00'::timestamptz) ON CONFLICT (id) DO NOTHING;
INSERT INTO payment_schema.wallets (id, user_id, balance, holding_balance, currency, created_at, updated_at) VALUES ('wallet-rest-003', 'demo-restaurant-003', 0.0, 0.0, 'VND', '2026-12-14T10:00:00+00:00'::timestamptz, '2026-12-14T10:00:00+00:00'::timestamptz) ON CONFLICT (id) DO NOTHING;
INSERT INTO payment_schema.wallets (id, user_id, balance, holding_balance, currency, created_at, updated_at) VALUES ('wallet-rest-004', 'demo-restaurant-004', 0.0, 0.0, 'VND', '2026-12-14T10:00:00+00:00'::timestamptz, '2026-12-14T10:00:00+00:00'::timestamptz) ON CONFLICT (id) DO NOTHING;
INSERT INTO payment_schema.wallets (id, user_id, balance, holding_balance, currency, created_at, updated_at) VALUES ('wallet-treasury', 'platform-treasury', 14090.0, 0.0, 'VND', '2026-12-14T10:00:00+00:00'::timestamptz, '2026-12-14T10:00:00+00:00'::timestamptz) ON CONFLICT (id) DO NOTHING;
INSERT INTO payment_schema.payment_transactions (id, user_id, reference_id, reference_type, amount, payment_method, status, invoice_number, description, restaurant_id, restaurant_name, restaurant_owner_id, driver_id, merchant_amount, driver_amount, platform_fee, created_at, updated_at) VALUES ('tx-ride-escrow-001', 'demo-customer-001', 'ride-sample-completed-001', 'ride', 30450.0, 'wallet', 'released', 'INV-RIDE0001', 'Tạm giữ & giải ngân cuốc xe Chợ Bến Thành -> Landmark 81', NULL, NULL, NULL, 'demo-driver-001', 0.0, 24360.0, 6090.0, '2026-12-14T10:00:00+00:00'::timestamptz, '2026-12-14T10:00:00+00:00'::timestamptz) ON CONFLICT (id) DO NOTHING;
INSERT INTO payment_schema.payment_transactions (id, user_id, reference_id, reference_type, amount, payment_method, status, invoice_number, description, restaurant_id, restaurant_name, restaurant_owner_id, driver_id, merchant_amount, driver_amount, platform_fee, created_at, updated_at) VALUES ('tx-ride-refund-002', 'demo-customer-002', 'ride-sample-cancelled-002', 'ride', 54170.0, 'wallet', 'refunded', 'INV-RIDE0002', 'Hoàn tiền hủy chuyến xe #ride-sample-cancelled-002: Cancelled by customer', NULL, NULL, NULL, 'demo-driver-002', 0.0, 0.0, 0.0, '2026-12-14T10:00:00+00:00'::timestamptz, '2026-12-14T10:00:00+00:00'::timestamptz) ON CONFLICT (id) DO NOTHING;
INSERT INTO payment_schema.payment_transactions (id, user_id, reference_id, reference_type, amount, payment_method, status, invoice_number, description, restaurant_id, restaurant_name, restaurant_owner_id, driver_id, merchant_amount, driver_amount, platform_fee, created_at, updated_at) VALUES ('tx-food-escrow-001', 'demo-customer-001', 'order-sample-001', 'food_order', 80000.0, 'wallet', 'released', 'INV-FOOD0001', 'Thanh toán đơn Phở Thìn & Bún Bò Huế (đã quyết toán 90/10 + 90% ship)', 'rest-pho-thin-01', 'Phở Thìn & Bún Bò Huế Gia Truyền', 'demo-restaurant-001', 'demo-driver-001', 58500.0, 13500.0, 8000.0, '2026-12-14T10:00:00+00:00'::timestamptz, '2026-12-14T10:00:00+00:00'::timestamptz) ON CONFLICT (id) DO NOTHING;

-- 7. promo_schema (vouchers, loyalty_accounts, flash_sale_configs)
INSERT INTO promo_schema.vouchers (id, code, title, discount_type, discount_value, min_order_value, max_discount, usage_limit, used_count, is_active, expires_at, created_at, updated_at) VALUES ('vch-giam20', 'GIAM20', 'Giảm thẳng 20,000đ cho chuyến xe & đơn đồ ăn', 'fixed', 20000.0, 30000.0, 20000.0, 1000, 12, TRUE, '2027-03-14T10:00:00+00:00'::timestamptz, '2026-12-14T10:00:00+00:00'::timestamptz, '2026-12-14T10:00:00+00:00'::timestamptz) ON CONFLICT (id) DO NOTHING;
INSERT INTO promo_schema.vouchers (id, code, title, discount_type, discount_value, min_order_value, max_discount, usage_limit, used_count, is_active, expires_at, created_at, updated_at) VALUES ('vch-rideeat20', 'RIDEEAT20', 'Giảm 20% tối đa 30,000đ cho chuyến xe & đơn đồ ăn', 'percentage', 20.0, 15000.0, 30000.0, 1000, 5, TRUE, '2027-03-14T10:00:00+00:00'::timestamptz, '2026-12-14T10:00:00+00:00'::timestamptz, '2026-12-14T10:00:00+00:00'::timestamptz) ON CONFLICT (id) DO NOTHING;
INSERT INTO promo_schema.vouchers (id, code, title, discount_type, discount_value, min_order_value, max_discount, usage_limit, used_count, is_active, expires_at, created_at, updated_at) VALUES ('vch-freeship15k', 'FREESHIP15K', 'Miễn phí giao hàng 15,000đ cho đơn từ 30,000đ', 'fixed', 15000.0, 30000.0, 15000.0, 2000, 45, TRUE, '2027-03-14T10:00:00+00:00'::timestamptz, '2026-12-14T10:00:00+00:00'::timestamptz, '2026-12-14T10:00:00+00:00'::timestamptz) ON CONFLICT (id) DO NOTHING;
INSERT INTO promo_schema.vouchers (id, code, title, discount_type, discount_value, min_order_value, max_discount, usage_limit, used_count, is_active, expires_at, created_at, updated_at) VALUES ('vch-freeship', 'FREESHIP', 'Miễn phí giao hàng 15,000đ', 'fixed', 15000.0, 20000.0, 15000.0, 2000, 18, TRUE, '2027-03-14T10:00:00+00:00'::timestamptz, '2026-12-14T10:00:00+00:00'::timestamptz, '2026-12-14T10:00:00+00:00'::timestamptz) ON CONFLICT (id) DO NOTHING;
INSERT INTO promo_schema.vouchers (id, code, title, discount_type, discount_value, min_order_value, max_discount, usage_limit, used_count, is_active, expires_at, created_at, updated_at) VALUES ('vch-grab50', 'GRAB50', 'Flash Sale Giảm 50% tối đa 50,000đ cho đơn từ 20,000đ', 'percentage', 50.0, 20000.0, 50000.0, 500, 8, TRUE, '2027-03-14T10:00:00+00:00'::timestamptz, '2026-12-14T10:00:00+00:00'::timestamptz, '2026-12-14T10:00:00+00:00'::timestamptz) ON CONFLICT (id) DO NOTHING;
INSERT INTO promo_schema.vouchers (id, code, title, discount_type, discount_value, min_order_value, max_discount, usage_limit, used_count, is_active, expires_at, created_at, updated_at) VALUES ('vch-rideeat50', 'RIDEEAT50', 'Flash Sale Giảm 50% tối đa 30,000đ cho chuyến xe & đồ ăn', 'percentage', 50.0, 15000.0, 30000.0, 500, 3, TRUE, '2027-03-14T10:00:00+00:00'::timestamptz, '2026-12-14T10:00:00+00:00'::timestamptz, '2026-12-14T10:00:00+00:00'::timestamptz) ON CONFLICT (id) DO NOTHING;
INSERT INTO promo_schema.loyalty_accounts (id, user_id, points, tier, lifetime_points, created_at, updated_at) VALUES ('loy-demo-001', 'demo-customer-001', 65, 'Silver', 65, '2026-12-14T10:00:00+00:00'::timestamptz, '2026-12-14T10:00:00+00:00'::timestamptz) ON CONFLICT (id) DO NOTHING;
INSERT INTO promo_schema.loyalty_accounts (id, user_id, points, tier, lifetime_points, created_at, updated_at) VALUES ('loy-demo-002', 'demo-customer-002', 40, 'Silver', 40, '2026-12-14T10:00:00+00:00'::timestamptz, '2026-12-14T10:00:00+00:00'::timestamptz) ON CONFLICT (id) DO NOTHING;
INSERT INTO promo_schema.loyalty_accounts (id, user_id, points, tier, lifetime_points, created_at, updated_at) VALUES ('loy-demo-003', 'demo-customer-003', 10, 'Silver', 10, '2026-12-14T10:00:00+00:00'::timestamptz, '2026-12-14T10:00:00+00:00'::timestamptz) ON CONFLICT (id) DO NOTHING;
INSERT INTO promo_schema.flash_sale_configs (id, config_key, active, campaign_name, voucher_code, bonus_discount_percent, featured_vouchers_json, ends_at, created_at, updated_at) VALUES ('flash-sale-default', 'default', TRUE, 'Siêu Sale Giờ Vàng RideEat', 'GRAB50', 50.0, '["GIAM20","FREESHIP15K","GRAB50"]', '2026-12-14T22:00:00+00:00'::timestamptz, '2026-12-14T10:00:00+00:00'::timestamptz, '2026-12-14T10:00:00+00:00'::timestamptz) ON CONFLICT (id) DO NOTHING;

-- 8. rating_schema.reviews
INSERT INTO rating_schema.reviews (id, reviewer_id, target_id, target_type, reference_id, stars, comment, created_at, updated_at) VALUES ('rev-seed-001', 'demo-customer-001', 'demo-driver-001', 'driver', 'ride-sample-completed-001', 5, 'Tài xế thân thiện, lái xe an toàn và đúng giờ!', '2026-12-14T10:00:00+00:00'::timestamptz, '2026-12-14T10:00:00+00:00'::timestamptz) ON CONFLICT (id) DO NOTHING;
INSERT INTO rating_schema.reviews (id, reviewer_id, target_id, target_type, reference_id, stars, comment, created_at, updated_at) VALUES ('rev-seed-002', 'demo-customer-002', 'demo-driver-001', 'driver', 'ride-seed-002', 5, 'Xe sạch sẽ, chạy êm.', '2026-12-14T10:00:00+00:00'::timestamptz, '2026-12-14T10:00:00+00:00'::timestamptz) ON CONFLICT (id) DO NOTHING;
INSERT INTO rating_schema.reviews (id, reviewer_id, target_id, target_type, reference_id, stars, comment, created_at, updated_at) VALUES ('rev-seed-003', 'demo-customer-001', 'rest-pho-thin-01', 'restaurant', 'order-sample-001', 5, 'Phở bò thơm ngon, đóng gói cẩn thận và còn nóng hổi!', '2026-12-14T10:00:00+00:00'::timestamptz, '2026-12-14T10:00:00+00:00'::timestamptz) ON CONFLICT (id) DO NOTHING;

-- 9. notification_schema.notifications
INSERT INTO notification_schema.notifications (id, user_id, title, body, channel, event_type, reference_id, is_read, created_at, updated_at) VALUES ('notif-001', 'demo-customer-001', 'Chuyến xe hoàn tất & Hóa đơn VAT', 'Chuyến xe Chợ Bến Thành -> Landmark 81 đã hoàn tất. Đã giải ngân 30,450đ từ ví tạm giữ.', 'IN_APP', 'ride.completed', 'INV-RIDE0001', TRUE, '2026-12-14T10:00:00+00:00'::timestamptz, '2026-12-14T10:00:00+00:00'::timestamptz) ON CONFLICT (id) DO NOTHING;
INSERT INTO notification_schema.notifications (id, user_id, title, body, channel, event_type, reference_id, is_read, created_at, updated_at) VALUES ('notif-002', 'demo-customer-002', 'Hoàn tiền hủy chuyến thành công', 'Hệ thống đã hoàn 54,170đ về số dư khả dụng từ ví tạm giữ cho chuyến xe đã hủy.', 'IN_APP', 'ride.cancelled', 'ride-sample-cancelled-002', TRUE, '2026-12-14T10:00:00+00:00'::timestamptz, '2026-12-14T10:00:00+00:00'::timestamptz) ON CONFLICT (id) DO NOTHING;
INSERT INTO notification_schema.notifications (id, user_id, title, body, channel, event_type, reference_id, is_read, created_at, updated_at) VALUES ('notif-003', 'demo-restaurant-001', 'Doanh thu đơn hàng #order-sample-001', 'Đơn hàng Phở Bò Tái Lăn Đặc Biệt đã giao thành công. Ví quán nhận +58,500đ (90%).', 'IN_APP', 'order.completed', 'order-sample-001', TRUE, '2026-12-14T10:00:00+00:00'::timestamptz, '2026-12-14T10:00:00+00:00'::timestamptz) ON CONFLICT (id) DO NOTHING;

COMMIT;
