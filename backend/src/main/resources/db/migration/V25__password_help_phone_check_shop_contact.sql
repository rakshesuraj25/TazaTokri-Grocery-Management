-- Phase 7, safety. Only new tables and columns; nothing that exists is changed.

-- Has the shop checked that this phone number really belongs to the account?
-- Empty for everyone at first. Cleared again when the number changes.
ALTER TABLE users ADD COLUMN phone_checked_at DATETIME(6) NULL;
ALTER TABLE users ADD COLUMN phone_checked_by BIGINT NULL;

-- A person who forgot the password asks the shop for help. The owner makes a one-time code and sends it.
-- The code itself is never stored, only a keyed digest of it.
CREATE TABLE password_help_requests (
    id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT NOT NULL,
    requested_at DATETIME(6) NOT NULL,
    code_digest VARCHAR(64) NULL,
    code_expires_at DATETIME(6) NULL,
    code_created_by BIGINT NULL,
    attempts INT NOT NULL,
    closed_at DATETIME(6) NULL,
    outcome VARCHAR(20) NULL,
    KEY idx_password_help_user (user_id, closed_at),
    KEY idx_password_help_open (closed_at, requested_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- What customers see on the contact and policy pages. One row (id 1), filled in by the owner.
CREATE TABLE shop_contact (
    id BIGINT NOT NULL PRIMARY KEY,
    legal_name VARCHAR(150) NULL,
    address VARCHAR(300) NULL,
    phone VARCHAR(15) NULL,
    whatsapp VARCHAR(15) NULL,
    email VARCHAR(150) NULL,
    complaints_name VARCHAR(100) NULL,
    updated_at DATETIME(6) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
