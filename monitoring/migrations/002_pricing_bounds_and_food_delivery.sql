-- =============================================================================
-- Migration 002: Vehicle Pricing Min-Max Guardrails & Food Delivery Base Pricing
-- =============================================================================

CREATE SCHEMA IF NOT EXISTS ride_schema;
CREATE SCHEMA IF NOT EXISTS food_schema;

ALTER TABLE ride_schema.vehicle_pricing_configs
    ADD COLUMN IF NOT EXISTS min_fare DOUBLE PRECISION NOT NULL DEFAULT 12000.0;

ALTER TABLE ride_schema.vehicle_pricing_configs
    ADD COLUMN IF NOT EXISTS max_surge_multiplier DOUBLE PRECISION NOT NULL DEFAULT 2.5;

UPDATE ride_schema.vehicle_pricing_configs
    SET min_fare = GREATEST(min_fare, base_fare)
    WHERE min_fare < base_fare;

CREATE TABLE IF NOT EXISTS food_schema.food_delivery_pricing_configs (
    id VARCHAR(64) PRIMARY KEY,
    config_key VARCHAR(32) UNIQUE NOT NULL,
    display_name VARCHAR(80) NOT NULL,
    base_delivery_fee DOUBLE PRECISION NOT NULL,
    base_distance_km DOUBLE PRECISION NOT NULL,
    per_km_rate DOUBLE PRECISION NOT NULL,
    min_delivery_fee DOUBLE PRECISION NOT NULL,
    max_delivery_fee DOUBLE PRECISION NOT NULL,
    small_order_threshold DOUBLE PRECISION NOT NULL DEFAULT 50000.0,
    small_order_fee DOUBLE PRECISION NOT NULL DEFAULT 0.0,
    peak_weather_surcharge DOUBLE PRECISION NOT NULL DEFAULT 0.0,
    updated_by VARCHAR(64),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);
