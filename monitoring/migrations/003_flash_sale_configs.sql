-- =============================================================================
-- Migration 003: PostgreSQL-Persisted Flash Sale Campaign Configuration
-- =============================================================================

CREATE SCHEMA IF NOT EXISTS promo_schema;

CREATE TABLE IF NOT EXISTS promo_schema.flash_sale_configs (
    id VARCHAR(64) PRIMARY KEY,
    config_key VARCHAR(32) UNIQUE NOT NULL,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    campaign_name VARCHAR(128) NOT NULL,
    voucher_code VARCHAR(32) NOT NULL,
    bonus_discount_percent DOUBLE PRECISION NOT NULL DEFAULT 50.0,
    featured_vouchers_json VARCHAR(255) NOT NULL DEFAULT '["GIAM20","FREESHIP15K","GRAB50"]',
    ends_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);
