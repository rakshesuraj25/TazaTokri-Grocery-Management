-- Track initialization of delivery_serviceable_pincodes so an intentionally empty
-- serviceable PIN-code list is preserved across application restarts.

CREATE TABLE IF NOT EXISTS delivery_serviceability_state (
    id BIGINT NOT NULL PRIMARY KEY,
    initialized BOOLEAN NOT NULL DEFAULT TRUE,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT IGNORE INTO delivery_serviceability_state (id, initialized) VALUES (1, TRUE);
