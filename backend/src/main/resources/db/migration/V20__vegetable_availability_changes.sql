-- Every time a vegetable is switched on or off for sale, one row is added. Rows are never changed.
-- Lets the missed-sales report count the days an item could not be ordered. History starts the day
-- this migration runs: earlier switches were not recorded. No foreign key on purpose: it is a log, and a
-- log row must never block removing a vegetable.
CREATE TABLE `vegetable_availability_changes` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,
  `vegetable_id` BIGINT NOT NULL,
  `available` BOOLEAN NOT NULL,
  `changed_at` DATETIME(6) NOT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_vac_vegetable_time` (`vegetable_id`, `changed_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
