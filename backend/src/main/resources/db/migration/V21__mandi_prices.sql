-- Phase 5.6: wholesale (mandi) prices the owner loads from an Agmarknet or data.gov.in price file.
-- Prices are rupees per quintal (100 kg), as published. One row per day, market, commodity and variety;
-- loading the same day again updates the row. Matched to our vegetables by name when read, so nothing
-- here points at the vegetables table.
CREATE TABLE `mandi_prices` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,
  `price_date` DATE NOT NULL,
  `market` VARCHAR(150) NOT NULL,
  `commodity` VARCHAR(150) NOT NULL,
  `variety` VARCHAR(150) NOT NULL DEFAULT '',
  `min_price` DECIMAL(10,2) NULL,
  `max_price` DECIMAL(10,2) NULL,
  `modal_price` DECIMAL(10,2) NOT NULL,
  `uploaded_at` DATETIME(6) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_mandi_day_market_item` (`price_date`, `market`, `commodity`, `variety`),
  KEY `idx_mandi_date` (`price_date`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
