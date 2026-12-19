-- Owner-managed store settings, so they survive restarts and redeploys.
-- A single row (id = 1) is written the first time the owner saves; until then configuration defaults apply.

CREATE TABLE IF NOT EXISTS store_settings (
    id BIGINT NOT NULL PRIMARY KEY,
    min_order DECIMAL(10,2) NOT NULL,
    delivery_fee DECIMAL(10,2) NOT NULL,
    free_above DECIMAL(10,2) NOT NULL,
    cutoff_time VARCHAR(5) NOT NULL,
    store_open BOOLEAN NOT NULL,
    updated_at DATETIME(6) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
