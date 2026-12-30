-- Phase 26. One new table; nothing that exists is changed.

-- The shop's own photo of a cooked dish. The photos that came with the app stay where they are and show for every dish that
-- is not in this table.
CREATE TABLE dish_photos (
    dish VARCHAR(60) NOT NULL PRIMARY KEY,
    image MEDIUMBLOB NOT NULL,
    -- When it was taken, in milliseconds. It is a part of the photo's address, so that no phone shows an old photo.
    taken_ms BIGINT NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
