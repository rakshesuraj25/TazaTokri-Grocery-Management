-- Phase 9, more customers. Only new tables and one new column; nothing that exists is changed.

-- The app's own key pair for phone alerts (one row, id 1), made by the app the first time it is needed.
-- It can only send alerts to phones that switched them on here; it opens nothing else.
CREATE TABLE push_keys (
    id BIGINT NOT NULL PRIMARY KEY,
    public_key VARCHAR(120) NOT NULL,
    private_key VARCHAR(80) NOT NULL,
    created_at DATETIME(6) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- One row per phone or computer that switched alerts on.
CREATE TABLE push_subscriptions (
    id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT NOT NULL,
    endpoint_hash CHAR(64) NOT NULL,
    endpoint VARCHAR(1000) NOT NULL,
    p256dh VARCHAR(120) NOT NULL,
    auth_secret VARCHAR(40) NOT NULL,
    language VARCHAR(2) NOT NULL,
    for_shop BOOLEAN NOT NULL,
    created_at DATETIME(6) NOT NULL,
    UNIQUE KEY uk_push_subscriptions_endpoint (endpoint_hash),
    KEY idx_push_subscriptions_user (user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- The most a customer may order with cash on delivery before the first delivered order. 0 = no limit.
ALTER TABLE shop_rules ADD COLUMN first_cash_limit DECIMAL(10,2) NOT NULL DEFAULT 0;
