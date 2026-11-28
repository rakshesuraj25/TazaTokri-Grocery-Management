-- TazaTokri 2.0 Phase 1A: Daily Order Token System
-- Atomic per-day, per-branch order token allocation and order token lookup columns.

CREATE TABLE `daily_order_counters` (
  `business_date` date NOT NULL,
  `branch_code` varchar(32) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'DEFAULT',
  `last_token_number` int NOT NULL DEFAULT 0,
  `updated_at` datetime(6) NOT NULL,
  PRIMARY KEY (`business_date`, `branch_code`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

ALTER TABLE `orders` ADD COLUMN `token_date` date DEFAULT NULL;
ALTER TABLE `orders` ADD COLUMN `branch_code` varchar(32) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'DEFAULT';
ALTER TABLE `orders` ADD COLUMN `token_number` int DEFAULT NULL;
ALTER TABLE `orders` ADD COLUMN `daily_token` varchar(16) COLLATE utf8mb4_unicode_ci DEFAULT NULL;

ALTER TABLE `orders` ADD CONSTRAINT `uk_orders_daily_token` UNIQUE (`token_date`, `branch_code`, `token_number`);
CREATE INDEX `idx_orders_token_lookup` ON `orders` (`token_date`, `daily_token`);
