-- Owner can cancel a wrong shop bill. Nothing is deleted: the bill stays with who cancelled it,
-- when and why, and its vegetables go back into stock as SHOP_SALE_CANCEL_RETURN movements.
ALTER TABLE `sales`
  ADD COLUMN `status` enum('COMPLETED','CANCELLED') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'COMPLETED',
  ADD COLUMN `cancelled_at` datetime(6) NULL,
  ADD COLUMN `cancelled_by` bigint NULL,
  ADD COLUMN `cancel_reason` varchar(200) COLLATE utf8mb4_unicode_ci NULL;

ALTER TABLE `stock_movements`
  MODIFY COLUMN `type` enum('ADJUSTMENT','ONLINE_CANCEL_RETURN','ONLINE_SALE','PURCHASE','SHOP_SALE','WASTAGE','SHOP_SALE_CANCEL_RETURN') COLLATE utf8mb4_unicode_ci NOT NULL;
