-- =============================================================================
-- Migration 001: DB-Persisted Base Pricing, Restaurant Name & Escrow Holding
-- =============================================================================

CREATE SCHEMA IF NOT EXISTS ride_schema;
CREATE SCHEMA IF NOT EXISTS food_schema;
CREATE SCHEMA IF NOT EXISTS payment_schema;

CREATE TABLE IF NOT EXISTS ride_schema.vehicle_pricing_configs (
    id VARCHAR(64) PRIMARY KEY,
    vehicle_type VARCHAR(32) UNIQUE NOT NULL,
    display_name VARCHAR(64) NOT NULL,
    base_fare DOUBLE PRECISION NOT NULL,
    per_km_rate DOUBLE PRECISION NOT NULL,
    per_minute_rate DOUBLE PRECISION NOT NULL,
    updated_by VARCHAR(64),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE food_schema.food_orders ADD COLUMN IF NOT EXISTS restaurant_name VARCHAR(180);

ALTER TABLE payment_schema.wallets ADD COLUMN IF NOT EXISTS holding_balance DOUBLE PRECISION NOT NULL DEFAULT 0.0;

ALTER TABLE payment_schema.payment_transactions ADD COLUMN IF NOT EXISTS restaurant_id VARCHAR(64);
ALTER TABLE payment_schema.payment_transactions ADD COLUMN IF NOT EXISTS restaurant_name VARCHAR(180);
ALTER TABLE payment_schema.payment_transactions ADD COLUMN IF NOT EXISTS restaurant_owner_id VARCHAR(64);
ALTER TABLE payment_schema.payment_transactions ADD COLUMN IF NOT EXISTS driver_id VARCHAR(64);
ALTER TABLE payment_schema.payment_transactions ADD COLUMN IF NOT EXISTS merchant_amount DOUBLE PRECISION NOT NULL DEFAULT 0.0;
ALTER TABLE payment_schema.payment_transactions ADD COLUMN IF NOT EXISTS driver_amount DOUBLE PRECISION NOT NULL DEFAULT 0.0;
ALTER TABLE payment_schema.payment_transactions ADD COLUMN IF NOT EXISTS platform_fee DOUBLE PRECISION NOT NULL DEFAULT 0.0;

CREATE INDEX IF NOT EXISTS ix_payment_transactions_restaurant_id ON payment_schema.payment_transactions (restaurant_id);
CREATE INDEX IF NOT EXISTS ix_payment_transactions_restaurant_owner_id ON payment_schema.payment_transactions (restaurant_owner_id);
CREATE INDEX IF NOT EXISTS ix_payment_transactions_driver_id ON payment_schema.payment_transactions (driver_id);
