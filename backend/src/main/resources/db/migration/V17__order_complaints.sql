-- Customer complaints about delivered orders (bad or missing items).
-- One complaint per order; reported items stay with the customer, so stock is not changed.
CREATE TABLE `order_complaints` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,
  `order_id` BIGINT NOT NULL,
  `customer_id` BIGINT NOT NULL,
  `status` VARCHAR(16) NOT NULL,
  `description` VARCHAR(500) NOT NULL,
  `requested_amount` DECIMAL(10,2) NOT NULL,
  `photo_storage_provider` VARCHAR(30) NOT NULL,
  `photo_storage_key` VARCHAR(255) NOT NULL,
  `photo_mime_type` VARCHAR(50) NOT NULL,
  `photo_sha256` VARCHAR(64) NOT NULL,
  `approved_amount` DECIMAL(10,2) NULL,
  `refund_method` VARCHAR(16) NULL,
  `upi_reference` VARCHAR(100) NULL,
  `resolution_note` VARCHAR(255) NULL,
  `resolved_by` BIGINT NULL,
  `resolved_at` DATETIME(6) NULL,
  `created_at` DATETIME(6) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_order_complaints_order` (`order_id`),
  KEY `idx_order_complaints_status_created` (`status`, `created_at`),
  CONSTRAINT `fk_order_complaints_order` FOREIGN KEY (`order_id`) REFERENCES `orders` (`id`),
  CONSTRAINT `fk_order_complaints_customer` FOREIGN KEY (`customer_id`) REFERENCES `users` (`id`),
  CONSTRAINT `fk_order_complaints_resolver` FOREIGN KEY (`resolved_by`) REFERENCES `users` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `order_complaint_items` (
  `complaint_id` BIGINT NOT NULL,
  `order_item_id` BIGINT NOT NULL,
  PRIMARY KEY (`complaint_id`, `order_item_id`),
  CONSTRAINT `fk_complaint_items_complaint` FOREIGN KEY (`complaint_id`) REFERENCES `order_complaints` (`id`),
  CONSTRAINT `fk_complaint_items_order_item` FOREIGN KEY (`order_item_id`) REFERENCES `order_items` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
