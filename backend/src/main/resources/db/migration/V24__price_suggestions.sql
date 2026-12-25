-- Daily price suggestions for the owner. Nothing in these tables changes a selling price.
-- Settings: one row (id 1) with the city, the margin and the extra cost per kg the owner chose.
CREATE TABLE price_suggestion_settings (
    id BIGINT NOT NULL PRIMARY KEY,
    city VARCHAR(150) NOT NULL,
    margin_percent DECIMAL(5,2) NOT NULL,
    extra_per_kg DECIMAL(8,2) NOT NULL,
    updated_at DATETIME(6) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- What the AI chose on a day, with the settings it was made for. One row per day.
CREATE TABLE price_suggestion_days (
    id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    suggestion_date DATE NOT NULL,
    settings_key VARCHAR(200) NOT NULL,
    choices TEXT NOT NULL,
    created_at DATETIME(6) NOT NULL,
    UNIQUE KEY uk_price_suggestion_days_date (suggestion_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
