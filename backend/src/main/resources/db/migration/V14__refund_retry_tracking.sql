-- Track refund attempts so a refund that keeps failing stops retrying and is surfaced as FAILED
-- instead of being retried forever. Separate statements keep this TiDB/MySQL compatible.

ALTER TABLE `payments` ADD COLUMN `attempt_count` int NOT NULL DEFAULT 0;
ALTER TABLE `payments` ADD COLUMN `last_error` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL;
