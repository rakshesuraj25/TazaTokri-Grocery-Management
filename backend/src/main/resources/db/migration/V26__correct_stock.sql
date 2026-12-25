-- Phase 8, correct stock. Only new tables and columns; nothing that exists is changed.

-- The owner's own limits, one row (id 1). Without a row, or with 0, everything works as before.
CREATE TABLE shop_rules (
    id BIGINT NOT NULL PRIMARY KEY,
    keep_kg DECIMAL(9,3) NOT NULL,
    keep_bunch DECIMAL(9,3) NOT NULL,
    keep_piece DECIMAL(9,3) NOT NULL,
    use_real_wastage BOOLEAN NOT NULL,
    updated_at DATETIME(6) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- What somebody counted on the shelf, next to what the app thought. A difference changes the stock only
-- after the owner accepts it.
CREATE TABLE stock_counts (
    id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    vegetable_id BIGINT NOT NULL,
    counted_on DATE NOT NULL,
    counted_at DATETIME(6) NOT NULL,
    counted_by BIGINT NOT NULL,
    app_quantity DECIMAL(12,3) NOT NULL,
    counted_quantity DECIMAL(12,3) NOT NULL,
    difference DECIMAL(12,3) NOT NULL,
    status VARCHAR(12) NOT NULL,
    decided_by BIGINT NULL,
    decided_at DATETIME(6) NULL,
    KEY idx_stock_counts_day (counted_on, vegetable_id),
    KEY idx_stock_counts_status (status, id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- What the customer wants when a vegetable is not there: REMOVE, CALL or REPLACE. Empty on older orders.
ALTER TABLE orders ADD COLUMN if_unavailable VARCHAR(10) NULL;

-- Set on an item that was packed in place of another vegetable of the same order.
ALTER TABLE order_items ADD COLUMN replaces_vegetable_id BIGINT NULL;
