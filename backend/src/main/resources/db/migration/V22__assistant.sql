-- Phase 5.7: AI assistant. A log of questions (personal details masked) and the monthly product health notes.
CREATE TABLE assistant_log (
    id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    created_at DATETIME(6) NOT NULL,
    user_id BIGINT NULL,
    role VARCHAR(20) NOT NULL,
    question VARCHAR(400) NOT NULL,
    tools VARCHAR(500) NOT NULL DEFAULT '',
    ok BOOLEAN NOT NULL,
    error VARCHAR(200) NULL,
    duration_ms INT NOT NULL,
    KEY idx_assistant_log_user_time (user_id, created_at),
    KEY idx_assistant_log_time (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Phase 5.9: one note per month and language, written by the AI from the month's reports.
CREATE TABLE product_health_notes (
    id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    month VARCHAR(7) NOT NULL,
    lang VARCHAR(5) NOT NULL,
    body VARCHAR(4000) NOT NULL,
    created_at DATETIME(6) NOT NULL,
    UNIQUE KEY uk_product_health_month_lang (month, lang)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
