-- Persist Owner-configured serviceable delivery PIN codes in MySQL/TiDB

CREATE TABLE IF NOT EXISTS delivery_serviceable_pincodes (
    id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    pincode VARCHAR(6) NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT uk_delivery_serviceable_pincode UNIQUE (pincode)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT IGNORE INTO delivery_serviceable_pincodes (pincode) VALUES ('411026'), ('411039');
