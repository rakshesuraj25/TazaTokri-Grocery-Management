-- Phase 23. Two new tables and two new columns; nothing that exists is changed.

-- What other shops in the city ask for a vegetable, as the owner saw it. One price per vegetable and day.
-- The price suggestions use it for a week.
CREATE TABLE seen_prices (
    id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    vegetable_id BIGINT NOT NULL,
    seen_on DATE NOT NULL,
    price DECIMAL(10,2) NOT NULL,
    UNIQUE KEY uk_seen_price_day (vegetable_id, seen_on),
    CONSTRAINT fk_seen_price_vegetable FOREIGN KEY (vegetable_id) REFERENCES vegetables (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- The two delivery rounds of a day. Only one row; without it the hours in the program count.
CREATE TABLE delivery_hours (
    id BIGINT NOT NULL PRIMARY KEY,
    shown BOOLEAN NOT NULL,
    morning_from VARCHAR(5) NOT NULL,
    morning_to VARCHAR(5) NOT NULL,
    evening_from VARCHAR(5) NOT NULL,
    evening_to VARCHAR(5) NOT NULL,
    updated_at DATETIME(6) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- The hours promised when the order was placed. They stay when the owner changes the rounds later.
-- Empty on older orders, and when the hours are not shown.
ALTER TABLE orders ADD COLUMN delivery_from VARCHAR(5) NULL;
ALTER TABLE orders ADD COLUMN delivery_to VARCHAR(5) NULL;
