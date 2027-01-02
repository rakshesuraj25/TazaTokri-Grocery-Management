-- Phase 30. One new table and two new empty columns; nothing that exists is changed.

-- Who changed a setting of the shop, when, and from what to what.
CREATE TABLE setting_changes (
    id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    changed_at DATETIME(6) NOT NULL,
    -- Empty when the server could not tell who it was.
    changed_by BIGINT NULL,
    setting VARCHAR(40) NOT NULL,
    old_value VARCHAR(60) NOT NULL,
    new_value VARCHAR(60) NOT NULL,
    KEY idx_setting_changes_when (changed_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- The village or farmer a vegetable came from, in the shop's own words, and the day somebody wrote it.
ALTER TABLE vegetables ADD COLUMN came_from VARCHAR(60) NULL;
ALTER TABLE vegetables ADD COLUMN came_from_on DATE NULL;
