-- The owner's morning message: the numbers as they were at 7 am, and the AI's sentences about them.
CREATE TABLE morning_messages (
    id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    message_date DATE NOT NULL,
    facts TEXT NOT NULL,
    text_en VARCHAR(1500) NULL,
    text_mr VARCHAR(1500) NULL,
    text_hi VARCHAR(1500) NULL,
    created_at DATETIME(6) NOT NULL,
    UNIQUE KEY uk_morning_messages_date (message_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
