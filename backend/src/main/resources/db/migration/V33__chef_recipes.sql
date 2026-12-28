-- Phase 20. One new table; nothing that exists is changed.

-- What TazaTokri Chef (AI) wrote for a dish and the cook's choices. The next person with the same wish gets it at once
-- and Google is not asked again. No customer is named here: a wish holds only the dish and choices from our own lists.
CREATE TABLE chef_recipes (
    id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    wish VARCHAR(120) NOT NULL,
    body TEXT NOT NULL,
    made_at DATETIME(6) NOT NULL,
    CONSTRAINT uk_chef_recipes_wish UNIQUE (wish)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE INDEX idx_chef_recipes_made_at ON chef_recipes (made_at);
