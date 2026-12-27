-- Phase 18. A new column and a new table; nothing that exists is changed.

-- Somebody wants a new phone number on the account. It goes the way of a forgotten password: the owner makes a one-time
-- code and sends it, but to the new number, so only a person who has that phone can finish.
-- Empty = a forgotten password. Emptied again when the request is closed.
ALTER TABLE password_help_requests ADD COLUMN new_phone VARCHAR(15) NULL;

-- Photos of a reported problem or of a delivery. They are kept here because the server's own disk is emptied at every
-- start. The website makes them small before it sends them.
CREATE TABLE stored_photos (
    storage_key VARCHAR(255) NOT NULL PRIMARY KEY,
    image MEDIUMBLOB NOT NULL,
    saved_at DATETIME(6) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
