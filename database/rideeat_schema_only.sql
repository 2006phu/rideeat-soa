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
