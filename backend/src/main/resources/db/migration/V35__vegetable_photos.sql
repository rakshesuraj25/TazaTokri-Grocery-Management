-- Phase 26. One new table; nothing that exists is changed.

-- The shop's own photo of a vegetable, taken with the phone; a new one takes the place of the old one. The website has
-- already cut it out and made it small. It is kept here because the server's own disk is emptied at every start, and
-- apart from vegetables so that a list of vegetables never has to load it.
CREATE TABLE vegetable_photos (
    vegetable_id BIGINT NOT NULL PRIMARY KEY,
    image MEDIUMBLOB NOT NULL,
    taken_at DATETIME(6) NOT NULL,
    -- The photo link that the vegetable had before. It comes back when the own photo is removed.
    link_before VARCHAR(500) NULL,
    CONSTRAINT fk_vegetable_photo_vegetable FOREIGN KEY (vegetable_id) REFERENCES vegetables (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
