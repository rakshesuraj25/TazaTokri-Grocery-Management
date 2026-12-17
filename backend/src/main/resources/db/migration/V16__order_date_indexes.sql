-- Reports, analytics and the unpaid-order expiry job filter orders by created_at,
-- and the daily order board filters by delivery_date alone. Without these, each of
-- those queries reads the whole orders table. Adding indexes changes no data.
CREATE INDEX `idx_orders_created_status` ON `orders` (`created_at`, `status`);
CREATE INDEX `idx_orders_status_created` ON `orders` (`status`, `created_at`);
CREATE INDEX `idx_orders_delivery_date` ON `orders` (`delivery_date`, `id`);
