-- Daily cash closings: one row per business day, never changed after the day is closed.
-- Amounts are the figures at closing time, so later corrections do not rewrite an old closing.
CREATE TABLE `cash_closings` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,
  `closing_date` DATE NOT NULL,
  `opening_cash` DECIMAL(12,2) NOT NULL,
  `shop_cash_sales` DECIMAL(12,2) NOT NULL,
  `cod_cash_settled` DECIMAL(12,2) NOT NULL,
  `cash_expenses` DECIMAL(12,2) NOT NULL,
  `expense_note` VARCHAR(200) NULL,
  `cash_refunds` DECIMAL(12,2) NOT NULL,
  `expected_cash` DECIMAL(12,2) NOT NULL,
  `actual_cash_counted` DECIMAL(12,2) NOT NULL,
  `difference` DECIMAL(12,2) NOT NULL,
  `note` VARCHAR(300) NULL,
  `closed_by` VARCHAR(100) NOT NULL,
  `closed_at` DATETIME(6) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_cash_closings_date` (`closing_date`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
