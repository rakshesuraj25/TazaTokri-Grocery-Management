-- The tables of the shop (migrations V1 to V29) in SQL Server's own words. For practice only, never for the live shop.
-- What had to change from MySQL is explained in README.md. N'...' and NVARCHAR keep Marathi and Hindi text.
SET ANSI_NULLS, QUOTED_IDENTIFIER ON;
GO

CREATE TABLE [addresses] (
    [id] BIGINT IDENTITY(1,1) NOT NULL,
    [active] BIT NOT NULL,
    [created_at] DATETIME2(6) NOT NULL,
    [default_address] BIT NOT NULL,
    [label] NVARCHAR(30) NOT NULL,
    [landmark] NVARCHAR(100) NULL,
    [line1] NVARCHAR(150) NOT NULL,
    [line2] NVARCHAR(150) NULL,
    [pincode] NVARCHAR(6) NOT NULL,
    [user_id] BIGINT NOT NULL,
    [delivery_instructions] NVARCHAR(255) NULL,
    [latitude] DECIMAL(10,7) NULL,
    [longitude] DECIMAL(10,7) NULL,
    CONSTRAINT [pk_addresses] PRIMARY KEY ([id])
);
CREATE TABLE [ai_extraction_logs] (
    [id] BIGINT IDENTITY(1,1) NOT NULL,
    [user_id] BIGINT NULL,
    [extraction_type] NVARCHAR(40) NULL,
    [input_type] NVARCHAR(30) NULL,
    [model_used] NVARCHAR(80) NULL,
    [status] NVARCHAR(30) NOT NULL,
    [extracted_items_count] INT NOT NULL DEFAULT 0,
    [unmatched_items_count] INT NOT NULL DEFAULT 0,
    [reference_id] BIGINT NULL,
    [error_detail] NVARCHAR(255) NULL,
    [created_at] DATETIME2(6) NOT NULL,
    [workflow_type] NVARCHAR(40) NOT NULL DEFAULT N'UNKNOWN',
    [actor_user_id] BIGINT NULL,
    [actor_phone] NVARCHAR(20) NULL,
    [source_type] NVARCHAR(30) NOT NULL DEFAULT N'UNKNOWN',
    [file_name] NVARCHAR(255) NULL,
    [mime_type] NVARCHAR(80) NULL,
    [file_size_bytes] BIGINT NULL,
    [extracted_lines_count] INT NOT NULL DEFAULT 0,
    [matched_lines_count] INT NOT NULL DEFAULT 0,
    [warning_message] NVARCHAR(500) NULL,
    [lines_checked] INT NULL,
    [lines_right] INT NULL,
    CONSTRAINT [pk_ai_extraction_logs] PRIMARY KEY ([id])
);
CREATE TABLE [assistant_log] (
    [id] BIGINT IDENTITY(1,1) NOT NULL,
    [created_at] DATETIME2(6) NOT NULL,
    [user_id] BIGINT NULL,
    [role] NVARCHAR(20) NOT NULL,
    [question] NVARCHAR(400) NOT NULL,
    [tools] NVARCHAR(500) NOT NULL DEFAULT N'',
    [ok] BIT NOT NULL,
    [error] NVARCHAR(200) NULL,
    [duration_ms] INT NOT NULL,
    CONSTRAINT [pk_assistant_log] PRIMARY KEY ([id])
);
CREATE TABLE [backup_records] (
    [id] BIGINT IDENTITY(1,1) NOT NULL,
    [backup_id] NVARCHAR(36) NOT NULL,
    [backup_type] NVARCHAR(30) NOT NULL,
    [status] NVARCHAR(20) NOT NULL,
    [file_name] NVARCHAR(120) NULL,
    [file_size_bytes] BIGINT NOT NULL DEFAULT 0,
    [sha256_checksum] NVARCHAR(64) NULL,
    [verification_status] NVARCHAR(20) NOT NULL DEFAULT N'PENDING',
    [verification_message] NVARCHAR(255) NULL,
    [verified_at] DATETIME2(6) NULL,
    [created_by] BIGINT NOT NULL,
    [created_at] DATETIME2(6) NOT NULL DEFAULT SYSDATETIME(),
    [notes] NVARCHAR(255) NULL,
    CONSTRAINT [pk_backup_records] PRIMARY KEY ([id])
);
CREATE TABLE [cash_closings] (
    [id] BIGINT IDENTITY(1,1) NOT NULL,
    [closing_date] DATE NOT NULL,
    [opening_cash] DECIMAL(12,2) NOT NULL,
    [shop_cash_sales] DECIMAL(12,2) NOT NULL,
    [cod_cash_settled] DECIMAL(12,2) NOT NULL,
    [cash_expenses] DECIMAL(12,2) NOT NULL,
    [expense_note] NVARCHAR(200) NULL,
    [cash_refunds] DECIMAL(12,2) NOT NULL,
    [expected_cash] DECIMAL(12,2) NOT NULL,
    [actual_cash_counted] DECIMAL(12,2) NOT NULL,
    [difference] DECIMAL(12,2) NOT NULL,
    [note] NVARCHAR(300) NULL,
    [closed_by] NVARCHAR(100) NOT NULL,
    [closed_at] DATETIME2(6) NOT NULL,
    CONSTRAINT [pk_cash_closings] PRIMARY KEY ([id])
);
CREATE TABLE [categories] (
    [id] BIGINT IDENTITY(1,1) NOT NULL,
    [active] BIT NOT NULL,
    [name] NVARCHAR(60) NOT NULL,
    CONSTRAINT [pk_categories] PRIMARY KEY ([id])
);
CREATE TABLE [combo_items] (
    [id] BIGINT IDENTITY(1,1) NOT NULL,
    [combo_id] BIGINT NOT NULL,
    [vegetable_id] BIGINT NOT NULL,
    [unit_label] NVARCHAR(40) NOT NULL,
    [quantity_in_base_unit] DECIMAL(10,3) NOT NULL,
    CONSTRAINT [pk_combo_items] PRIMARY KEY ([id])
);
CREATE TABLE [combos] (
    [id] BIGINT IDENTITY(1,1) NOT NULL,
    [name_en] NVARCHAR(100) NOT NULL,
    [name_mr] NVARCHAR(100) NULL,
    [name_hi] NVARCHAR(100) NULL,
    [description_en] NVARCHAR(300) NULL,
    [description_mr] NVARCHAR(300) NULL,
    [description_hi] NVARCHAR(300) NULL,
    [image_url] NVARCHAR(500) NULL,
    [selling_price] DECIMAL(10,2) NOT NULL,
    [active] BIT NOT NULL DEFAULT 1,
    [available] BIT NOT NULL DEFAULT 1,
    [created_at] DATETIME2(6) NOT NULL,
    [updated_at] DATETIME2(6) NOT NULL,
    CONSTRAINT [pk_combos] PRIMARY KEY ([id])
);
CREATE TABLE [daily_order_counters] (
    [business_date] DATE NOT NULL,
    [branch_code] NVARCHAR(32) NOT NULL DEFAULT N'DEFAULT',
    [last_token_number] INT NOT NULL DEFAULT 0,
    [updated_at] DATETIME2(6) NOT NULL,
    CONSTRAINT [pk_daily_order_counters] PRIMARY KEY ([business_date], [branch_code])
);
CREATE TABLE [delivery_attempts] (
    [id] BIGINT IDENTITY(1,1) NOT NULL,
    [assigned_at] DATETIME2(6) NOT NULL,
    [assigned_by] BIGINT NOT NULL,
    [delivery_user_id] BIGINT NOT NULL,
    [failure_reason] NVARCHAR(255) NULL,
    [finished_at] DATETIME2(6) NULL,
    [order_id] BIGINT NOT NULL,
    [started_at] DATETIME2(6) NULL,
    [status] NVARCHAR(30) NOT NULL,
    [otp_verified] BIT NOT NULL DEFAULT 0,
    [otp_verified_at] DATETIME2(6) NULL,
    [otp_verified_by] BIGINT NULL,
    [otp_verification_method] NVARCHAR(30) NULL,
    [otp_override_reason] NVARCHAR(255) NULL,
    [delivery_note] NVARCHAR(255) NULL,
    CONSTRAINT [pk_delivery_attempts] PRIMARY KEY ([id])
);
CREATE TABLE [delivery_audit_logs] (
    [id] BIGINT IDENTITY(1,1) NOT NULL,
    [order_id] BIGINT NOT NULL,
    [delivery_attempt_id] BIGINT NULL,
    [action_type] NVARCHAR(40) NOT NULL,
    [from_status] NVARCHAR(30) NULL,
    [to_status] NVARCHAR(30) NULL,
    [actor_user_id] BIGINT NOT NULL,
    [actor_role] NVARCHAR(30) NULL,
    [note] NVARCHAR(255) NULL,
    [created_at] DATETIME2(6) NOT NULL,
    CONSTRAINT [pk_delivery_audit_logs] PRIMARY KEY ([id])
);
CREATE TABLE [delivery_evidences] (
    [id] BIGINT IDENTITY(1,1) NOT NULL,
    [order_id] BIGINT NOT NULL,
    [delivery_attempt_id] BIGINT NOT NULL,
    [storage_provider] NVARCHAR(30) NOT NULL,
    [storage_key] NVARCHAR(255) NOT NULL,
    [original_filename] NVARCHAR(255) NULL,
    [mime_type] NVARCHAR(60) NOT NULL,
    [file_size_bytes] BIGINT NOT NULL,
    [sha256_checksum] NVARCHAR(64) NOT NULL,
    [uploaded_by] BIGINT NOT NULL,
    [verification_method] NVARCHAR(30) NULL,
    [delivery_note] NVARCHAR(255) NULL,
    [uploaded_at] DATETIME2(6) NOT NULL,
    CONSTRAINT [pk_delivery_evidences] PRIMARY KEY ([id])
);
CREATE TABLE [delivery_otps] (
    [id] BIGINT IDENTITY(1,1) NOT NULL,
    [order_id] BIGINT NOT NULL,
    [delivery_attempt_id] BIGINT NOT NULL,
    [otp_hash] NVARCHAR(255) NOT NULL,
    [expires_at] DATETIME2(6) NOT NULL,
    [failed_attempts] INT NOT NULL DEFAULT 0,
    [max_attempts] INT NOT NULL DEFAULT 5,
    [status] NVARCHAR(20) NOT NULL,
    [delivery_channel] NVARCHAR(30) NOT NULL,
    [issued_by] BIGINT NOT NULL,
    [verified_by] BIGINT NULL,
    [verified_at] DATETIME2(6) NULL,
    [created_at] DATETIME2(6) NOT NULL,
    CONSTRAINT [pk_delivery_otps] PRIMARY KEY ([id])
);
CREATE TABLE [delivery_serviceability_state] (
    [id] BIGINT NOT NULL,
    [initialized] BIT NOT NULL DEFAULT 1,
    [updated_at] DATETIME2(0) NOT NULL DEFAULT SYSDATETIME(),
    CONSTRAINT [pk_delivery_serviceability_state] PRIMARY KEY ([id])
);
CREATE TABLE [delivery_serviceable_pincodes] (
    [id] BIGINT IDENTITY(1,1) NOT NULL,
    [pincode] NVARCHAR(6) NOT NULL,
    [created_at] DATETIME2(0) NOT NULL DEFAULT SYSDATETIME(),
    [updated_at] DATETIME2(0) NOT NULL DEFAULT SYSDATETIME(),
    CONSTRAINT [pk_delivery_serviceable_pincodes] PRIMARY KEY ([id])
);
CREATE TABLE [loyalty_settings] (
    [id] BIGINT NOT NULL,
    [enabled] BIT NOT NULL DEFAULT 0,
    [points_per_100_inr] DECIMAL(8,2) NOT NULL DEFAULT 5.00,
    [rupees_per_point] DECIMAL(8,4) NOT NULL DEFAULT 1.0000,
    [min_redeem_points] INT NOT NULL DEFAULT 50,
    [max_redeem_points_per_order] INT NOT NULL DEFAULT 200,
    [expiry_days] INT NULL,
    [updated_by] BIGINT NULL,
    [updated_at] DATETIME2(0) NOT NULL DEFAULT SYSDATETIME(),
    CONSTRAINT [pk_loyalty_settings] PRIMARY KEY ([id])
);
CREATE TABLE [loyalty_transactions] (
    [id] BIGINT IDENTITY(1,1) NOT NULL,
    [customer_id] BIGINT NOT NULL,
    [order_id] BIGINT NULL,
    [type] NVARCHAR(24) NOT NULL,
    [points] INT NOT NULL,
    [rupee_value] DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    [idempotency_key] NVARCHAR(80) NOT NULL,
    [description] NVARCHAR(255) NULL,
    [expires_at] DATETIME2(0) NULL,
    [created_at] DATETIME2(0) NOT NULL DEFAULT SYSDATETIME(),
    CONSTRAINT [pk_loyalty_transactions] PRIMARY KEY ([id])
);
CREATE TABLE [mandi_prices] (
    [id] BIGINT IDENTITY(1,1) NOT NULL,
    [price_date] DATE NOT NULL,
    [market] NVARCHAR(150) NOT NULL,
    [commodity] NVARCHAR(150) NOT NULL,
    [variety] NVARCHAR(150) NOT NULL DEFAULT N'',
    [min_price] DECIMAL(10,2) NULL,
    [max_price] DECIMAL(10,2) NULL,
    [modal_price] DECIMAL(10,2) NOT NULL,
    [uploaded_at] DATETIME2(6) NOT NULL,
    CONSTRAINT [pk_mandi_prices] PRIMARY KEY ([id])
);
CREATE TABLE [morning_messages] (
    [id] BIGINT IDENTITY(1,1) NOT NULL,
    [message_date] DATE NOT NULL,
    [facts] NVARCHAR(MAX) NOT NULL,
    [text_en] NVARCHAR(1500) NULL,
    [text_mr] NVARCHAR(1500) NULL,
    [text_hi] NVARCHAR(1500) NULL,
    [created_at] DATETIME2(6) NOT NULL,
    CONSTRAINT [pk_morning_messages] PRIMARY KEY ([id])
);
CREATE TABLE [notification_logs] (
    [id] BIGINT IDENTITY(1,1) NOT NULL,
    [order_id] BIGINT NOT NULL,
    [customer_id] BIGINT NOT NULL,
    [event_type] NVARCHAR(16) NOT NULL
        CONSTRAINT [ck_notification_logs_event_type] CHECK ([event_type] IN (N'ORDER_PLACED', N'ORDER_CONFIRMED', N'ORDER_PACKED', N'OUT_FOR_DELIVERY', N'DELIVERED', N'CANCELLED')),
    [channel] NVARCHAR(18) NOT NULL
        CONSTRAINT [ck_notification_logs_channel] CHECK ([channel] IN (N'WHATSAPP_MANUAL', N'WHATSAPP_CLOUD_API')),
    [language] NVARCHAR(2) NOT NULL
        CONSTRAINT [ck_notification_logs_language] CHECK ([language] IN (N'EN', N'MR', N'HI')),
    [status] NVARCHAR(18) NOT NULL
        CONSTRAINT [ck_notification_logs_status] CHECK ([status] IN (N'PREPARED', N'SENT', N'SKIPPED_NO_CONSENT', N'SKIPPED_DISABLED', N'FAILED')),
    [provider_message_id] NVARCHAR(120) NULL,
    [error_detail] NVARCHAR(255) NULL,
    [created_at] DATETIME2(6) NOT NULL,
    CONSTRAINT [pk_notification_logs] PRIMARY KEY ([id])
);
CREATE TABLE [notification_preferences] (
    [id] BIGINT IDENTITY(1,1) NOT NULL,
    [user_id] BIGINT NOT NULL,
    [whatsapp_opt_in] BIT NOT NULL DEFAULT 0,
    [consent_timestamp] DATETIME2(6) NULL,
    [preferred_language] NVARCHAR(2) NOT NULL DEFAULT N'EN'
        CONSTRAINT [ck_notification_preferences_preferred_language] CHECK ([preferred_language] IN (N'EN', N'MR', N'HI')),
    [updated_at] DATETIME2(6) NOT NULL,
    CONSTRAINT [pk_notification_preferences] PRIMARY KEY ([id])
);
CREATE TABLE [order_complaint_items] (
    [complaint_id] BIGINT NOT NULL,
    [order_item_id] BIGINT NOT NULL,
    CONSTRAINT [pk_order_complaint_items] PRIMARY KEY ([complaint_id], [order_item_id])
);
CREATE TABLE [order_complaints] (
    [id] BIGINT IDENTITY(1,1) NOT NULL,
    [order_id] BIGINT NOT NULL,
    [customer_id] BIGINT NOT NULL,
    [status] NVARCHAR(16) NOT NULL,
    [description] NVARCHAR(500) NOT NULL,
    [requested_amount] DECIMAL(10,2) NOT NULL,
    [photo_storage_provider] NVARCHAR(30) NOT NULL,
    [photo_storage_key] NVARCHAR(255) NOT NULL,
    [photo_mime_type] NVARCHAR(50) NOT NULL,
    [photo_sha256] NVARCHAR(64) NOT NULL,
    [approved_amount] DECIMAL(10,2) NULL,
    [refund_method] NVARCHAR(16) NULL,
    [upi_reference] NVARCHAR(100) NULL,
    [resolution_note] NVARCHAR(255) NULL,
    [resolved_by] BIGINT NULL,
    [resolved_at] DATETIME2(6) NULL,
    [created_at] DATETIME2(6) NOT NULL,
    CONSTRAINT [pk_order_complaints] PRIMARY KEY ([id])
);
CREATE TABLE [order_items] (
    [id] BIGINT IDENTITY(1,1) NOT NULL,
    [actual_quantity] DECIMAL(12,3) NULL,
    [estimated_line_total] DECIMAL(12,2) NOT NULL,
    [final_line_total] DECIMAL(12,2) NULL,
    [quantity] DECIMAL(12,3) NOT NULL,
    [unit_price] DECIMAL(10,2) NOT NULL,
    [order_id] BIGINT NOT NULL,
    [vegetable_id] BIGINT NOT NULL,
    [replaces_vegetable_id] BIGINT NULL,
    CONSTRAINT [pk_order_items] PRIMARY KEY ([id])
);
CREATE TABLE [order_status_history] (
    [id] BIGINT IDENTITY(1,1) NOT NULL,
    [order_id] BIGINT NOT NULL,
    [daily_token] NVARCHAR(16) NULL,
    [dimension] NVARCHAR(20) NOT NULL,
    [previous_status] NVARCHAR(30) NULL,
    [new_status] NVARCHAR(30) NOT NULL,
    [actor_user_id] BIGINT NULL,
    [actor_phone] NVARCHAR(20) NULL,
    [actor_role] NVARCHAR(20) NULL,
    [reason] NVARCHAR(255) NULL,
    [created_at] DATETIME2(6) NOT NULL,
    CONSTRAINT [pk_order_status_history] PRIMARY KEY ([id])
);
CREATE TABLE [orders] (
    [id] BIGINT IDENTITY(1,1) NOT NULL,
    [cancel_reason] NVARCHAR(255) NULL,
    [client_ref] NVARCHAR(40) NOT NULL,
    [created_at] DATETIME2(6) NOT NULL,
    [customer_id] BIGINT NOT NULL,
    [delivery_address] NVARCHAR(500) NOT NULL,
    [delivery_date] DATE NOT NULL,
    [delivery_fee] DECIMAL(10,2) NOT NULL,
    [delivery_pincode] NVARCHAR(6) NOT NULL,
    [estimated_total] DECIMAL(12,2) NOT NULL,
    [final_total] DECIMAL(12,2) NULL,
    [payment_method] NVARCHAR(6) NOT NULL
        CONSTRAINT [ck_orders_payment_method] CHECK ([payment_method] IN (N'COD', N'ONLINE')),
    [status] NVARCHAR(16) NOT NULL
        CONSTRAINT [ck_orders_status] CHECK ([status] IN (N'CANCELLED', N'CONFIRMED', N'DELIVERED', N'OUT_FOR_DELIVERY', N'PACKED', N'PENDING_PAYMENT', N'PLACED')),
    [subtotal] DECIMAL(12,2) NOT NULL,
    [updated_at] DATETIME2(6) NOT NULL,
    [delivery_instructions] NVARCHAR(255) NULL,
    [loyalty_points_redeemed] INT NOT NULL DEFAULT 0,
    [loyalty_discount_amount] DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    [promo_code] NVARCHAR(32) NULL,
    [promo_discount_amount] DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    [token_date] DATE NULL,
    [branch_code] NVARCHAR(32) NOT NULL DEFAULT N'DEFAULT',
    [token_number] INT NULL,
    [daily_token] NVARCHAR(16) NULL,
    [payment_status] NVARCHAR(20) NOT NULL DEFAULT N'PENDING',
    [delivery_status] NVARCHAR(25) NOT NULL DEFAULT N'PENDING',
    [if_unavailable] NVARCHAR(10) NULL,
    CONSTRAINT [pk_orders] PRIMARY KEY ([id])
);
CREATE TABLE [password_help_requests] (
    [id] BIGINT IDENTITY(1,1) NOT NULL,
    [user_id] BIGINT NOT NULL,
    [requested_at] DATETIME2(6) NOT NULL,
    [code_digest] NVARCHAR(64) NULL,
    [code_expires_at] DATETIME2(6) NULL,
    [code_created_by] BIGINT NULL,
    [attempts] INT NOT NULL,
    [closed_at] DATETIME2(6) NULL,
    [outcome] NVARCHAR(20) NULL,
    CONSTRAINT [pk_password_help_requests] PRIMARY KEY ([id])
);
CREATE TABLE [payments] (
    [id] BIGINT IDENTITY(1,1) NOT NULL,
    [amount] DECIMAL(12,2) NOT NULL,
    [collected_by] BIGINT NULL,
    [created_at] DATETIME2(6) NOT NULL,
    [kind] NVARCHAR(10) NOT NULL
        CONSTRAINT [ck_payments_kind] CHECK ([kind] IN (N'COLLECTION', N'REFUND')),
    [method] NVARCHAR(8) NOT NULL
        CONSTRAINT [ck_payments_method] CHECK ([method] IN (N'CASH', N'RAZORPAY', N'UPI_QR')),
    [order_id] BIGINT NOT NULL,
    [reference] NVARCHAR(100) NULL,
    [settled_at] DATETIME2(6) NULL,
    [settled_by] BIGINT NULL,
    [status] NVARCHAR(7) NOT NULL
        CONSTRAINT [ck_payments_status] CHECK ([status] IN (N'FAILED', N'PENDING', N'SUCCESS')),
    [provider_payment_id] NVARCHAR(40) NULL,
    [attempt_count] INT NOT NULL DEFAULT 0,
    [last_error] NVARCHAR(255) NULL,
    CONSTRAINT [pk_payments] PRIMARY KEY ([id])
);
CREATE TABLE [price_suggestion_days] (
    [id] BIGINT IDENTITY(1,1) NOT NULL,
    [suggestion_date] DATE NOT NULL,
    [settings_key] NVARCHAR(200) NOT NULL,
    [choices] NVARCHAR(MAX) NOT NULL,
    [created_at] DATETIME2(6) NOT NULL,
    CONSTRAINT [pk_price_suggestion_days] PRIMARY KEY ([id])
);
CREATE TABLE [price_suggestion_settings] (
    [id] BIGINT NOT NULL,
    [city] NVARCHAR(150) NOT NULL,
    [margin_percent] DECIMAL(5,2) NOT NULL,
    [extra_per_kg] DECIMAL(8,2) NOT NULL,
    [updated_at] DATETIME2(6) NOT NULL,
    CONSTRAINT [pk_price_suggestion_settings] PRIMARY KEY ([id])
);
CREATE TABLE [product_health_notes] (
    [id] BIGINT IDENTITY(1,1) NOT NULL,
    [month] NVARCHAR(7) NOT NULL,
    [lang] NVARCHAR(5) NOT NULL,
    [body] NVARCHAR(4000) NOT NULL,
    [created_at] DATETIME2(6) NOT NULL,
    CONSTRAINT [pk_product_health_notes] PRIMARY KEY ([id])
);
CREATE TABLE [promo_offers] (
    [id] BIGINT IDENTITY(1,1) NOT NULL,
    [name] NVARCHAR(100) NOT NULL,
    [code] NVARCHAR(32) NOT NULL,
    [description] NVARCHAR(255) NULL,
    [discount_type] NVARCHAR(16) NOT NULL,
    [discount_value] DECIMAL(10,2) NOT NULL,
    [min_order_amount] DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    [max_discount_amount] DECIMAL(10,2) NULL,
    [starts_at] DATETIME2(0) NOT NULL,
    [expires_at] DATETIME2(0) NOT NULL,
    [max_total_uses] INT NULL,
    [max_uses_per_customer] INT NOT NULL DEFAULT 1,
    [enabled] BIT NOT NULL DEFAULT 1,
    [created_by] BIGINT NULL,
    [created_at] DATETIME2(0) NOT NULL DEFAULT SYSDATETIME(),
    [updated_at] DATETIME2(0) NOT NULL DEFAULT SYSDATETIME(),
    CONSTRAINT [pk_promo_offers] PRIMARY KEY ([id])
);
CREATE TABLE [promo_redemptions] (
    [id] BIGINT IDENTITY(1,1) NOT NULL,
    [offer_id] BIGINT NOT NULL,
    [customer_id] BIGINT NOT NULL,
    [order_id] BIGINT NOT NULL,
    [discount_amount] DECIMAL(10,2) NOT NULL,
    [created_at] DATETIME2(0) NOT NULL DEFAULT SYSDATETIME(),
    CONSTRAINT [pk_promo_redemptions] PRIMARY KEY ([id])
);
CREATE TABLE [purchase_items] (
    [id] BIGINT IDENTITY(1,1) NOT NULL,
    [landed_cost_per_unit] DECIMAL(12,4) NOT NULL,
    [line_cost] DECIMAL(12,2) NOT NULL,
    [quantity] DECIMAL(12,3) NOT NULL,
    [rate_per_unit] DECIMAL(10,2) NOT NULL,
    [transport_share] DECIMAL(10,2) NOT NULL,
    [purchase_id] BIGINT NOT NULL,
    [vegetable_id] BIGINT NOT NULL,
    CONSTRAINT [pk_purchase_items] PRIMARY KEY ([id])
);
CREATE TABLE [purchases] (
    [id] BIGINT IDENTITY(1,1) NOT NULL,
    [created_at] DATETIME2(6) NOT NULL,
    [created_by] BIGINT NOT NULL,
    [note] NVARCHAR(255) NULL,
    [purchase_date] DATE NOT NULL,
    [total_cost] DECIMAL(12,2) NOT NULL,
    [transport_cost] DECIMAL(10,2) NOT NULL,
    [supplier_id] BIGINT NOT NULL,
    [invoice_number] NVARCHAR(64) NULL,
    [idempotency_key] NVARCHAR(64) NULL,
    [status] NVARCHAR(20) NOT NULL DEFAULT N'COMPLETED',
    [cancelled_at] DATETIME2(6) NULL,
    [cancelled_by] BIGINT NULL,
    [cancel_reason] NVARCHAR(255) NULL,
    CONSTRAINT [pk_purchases] PRIMARY KEY ([id])
);
CREATE TABLE [push_keys] (
    [id] BIGINT NOT NULL,
    [public_key] NVARCHAR(120) NOT NULL,
    [private_key] NVARCHAR(80) NOT NULL,
    [created_at] DATETIME2(6) NOT NULL,
    CONSTRAINT [pk_push_keys] PRIMARY KEY ([id])
);
CREATE TABLE [push_subscriptions] (
    [id] BIGINT IDENTITY(1,1) NOT NULL,
    [user_id] BIGINT NOT NULL,
    [endpoint_hash] NCHAR(64) NOT NULL,
    [endpoint] NVARCHAR(1000) NOT NULL,
    [p256dh] NVARCHAR(120) NOT NULL,
    [auth_secret] NVARCHAR(40) NOT NULL,
    [language] NVARCHAR(2) NOT NULL,
    [for_shop] BIT NOT NULL,
    [created_at] DATETIME2(6) NOT NULL,
    CONSTRAINT [pk_push_subscriptions] PRIMARY KEY ([id])
);
CREATE TABLE [recurring_basket_schedules] (
    [id] BIGINT IDENTITY(1,1) NOT NULL,
    [basket_id] BIGINT NOT NULL,
    [customer_id] BIGINT NOT NULL,
    [frequency] NVARCHAR(14) NOT NULL
        CONSTRAINT [ck_recurring_basket_schedules_frequency] CHECK ([frequency] IN (N'DAILY', N'WEEKLY', N'CUSTOM_WEEKDAY', N'BIWEEKLY')),
    [preferred_day_of_week] INT NULL,
    [next_reminder_date] DATE NOT NULL,
    [status] NVARCHAR(9) NOT NULL DEFAULT N'ACTIVE'
        CONSTRAINT [ck_recurring_basket_schedules_status] CHECK ([status] IN (N'ACTIVE', N'PAUSED', N'CANCELLED')),
    [created_at] DATETIME2(6) NOT NULL,
    [updated_at] DATETIME2(6) NOT NULL,
    CONSTRAINT [pk_recurring_basket_schedules] PRIMARY KEY ([id])
);
CREATE TABLE [sale_items] (
    [id] BIGINT IDENTITY(1,1) NOT NULL,
    [line_total] DECIMAL(12,2) NOT NULL,
    [quantity] DECIMAL(12,3) NOT NULL,
    [unit_price] DECIMAL(10,2) NOT NULL,
    [sale_id] BIGINT NOT NULL,
    [vegetable_id] BIGINT NOT NULL,
    CONSTRAINT [pk_sale_items] PRIMARY KEY ([id])
);
CREATE TABLE [sales] (
    [id] BIGINT IDENTITY(1,1) NOT NULL,
    [client_ref] NVARCHAR(40) NOT NULL,
    [created_at] DATETIME2(6) NOT NULL,
    [created_by] BIGINT NOT NULL,
    [payment_method] NVARCHAR(4) NOT NULL
        CONSTRAINT [ck_sales_payment_method] CHECK ([payment_method] IN (N'CASH', N'UPI')),
    [total_amount] DECIMAL(12,2) NOT NULL,
    [status] NVARCHAR(9) NOT NULL DEFAULT N'COMPLETED'
        CONSTRAINT [ck_sales_status] CHECK ([status] IN (N'COMPLETED', N'CANCELLED')),
    [cancelled_at] DATETIME2(6) NULL,
    [cancelled_by] BIGINT NULL,
    [cancel_reason] NVARCHAR(200) NULL,
    [sold_offline_at] DATETIME2(6) NULL,
    CONSTRAINT [pk_sales] PRIMARY KEY ([id])
);
CREATE TABLE [saved_basket_items] (
    [id] BIGINT IDENTITY(1,1) NOT NULL,
    [basket_id] BIGINT NOT NULL,
    [vegetable_id] BIGINT NOT NULL,
    [unit_id] BIGINT NOT NULL,
    [count] INT NOT NULL,
    CONSTRAINT [pk_saved_basket_items] PRIMARY KEY ([id])
);
CREATE TABLE [saved_baskets] (
    [id] BIGINT IDENTITY(1,1) NOT NULL,
    [customer_id] BIGINT NOT NULL,
    [name] NVARCHAR(100) NOT NULL,
    [created_at] DATETIME2(6) NOT NULL,
    [updated_at] DATETIME2(6) NOT NULL,
    CONSTRAINT [pk_saved_baskets] PRIMARY KEY ([id])
);
CREATE TABLE [shop_contact] (
    [id] BIGINT NOT NULL,
    [legal_name] NVARCHAR(150) NULL,
    [address] NVARCHAR(300) NULL,
    [phone] NVARCHAR(15) NULL,
    [whatsapp] NVARCHAR(15) NULL,
    [email] NVARCHAR(150) NULL,
    [complaints_name] NVARCHAR(100) NULL,
    [updated_at] DATETIME2(6) NOT NULL,
    CONSTRAINT [pk_shop_contact] PRIMARY KEY ([id])
);
CREATE TABLE [shop_rules] (
    [id] BIGINT NOT NULL,
    [keep_kg] DECIMAL(9,3) NOT NULL,
    [keep_bunch] DECIMAL(9,3) NOT NULL,
    [keep_piece] DECIMAL(9,3) NOT NULL,
    [use_real_wastage] BIT NOT NULL,
    [updated_at] DATETIME2(6) NOT NULL,
    [first_cash_limit] DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    CONSTRAINT [pk_shop_rules] PRIMARY KEY ([id])
);
CREATE TABLE [stock_counts] (
    [id] BIGINT IDENTITY(1,1) NOT NULL,
    [vegetable_id] BIGINT NOT NULL,
    [counted_on] DATE NOT NULL,
    [counted_at] DATETIME2(6) NOT NULL,
    [counted_by] BIGINT NOT NULL,
    [app_quantity] DECIMAL(12,3) NOT NULL,
    [counted_quantity] DECIMAL(12,3) NOT NULL,
    [difference] DECIMAL(12,3) NOT NULL,
    [status] NVARCHAR(12) NOT NULL,
    [decided_by] BIGINT NULL,
    [decided_at] DATETIME2(6) NULL,
    CONSTRAINT [pk_stock_counts] PRIMARY KEY ([id])
);
CREATE TABLE [stock_movements] (
    [id] BIGINT IDENTITY(1,1) NOT NULL,
    [created_at] DATETIME2(6) NOT NULL,
    [created_by] BIGINT NOT NULL,
    [note] NVARCHAR(255) NULL,
    [quantity] DECIMAL(12,3) NOT NULL,
    [reference_id] BIGINT NULL,
    [reference_type] NVARCHAR(30) NULL,
    [type] NVARCHAR(23) NOT NULL
        CONSTRAINT [ck_stock_movements_type] CHECK ([type] IN (N'ADJUSTMENT', N'ONLINE_CANCEL_RETURN', N'ONLINE_SALE', N'PURCHASE', N'SHOP_SALE', N'WASTAGE', N'SHOP_SALE_CANCEL_RETURN')),
    [vegetable_id] BIGINT NOT NULL,
    CONSTRAINT [pk_stock_movements] PRIMARY KEY ([id])
);
CREATE TABLE [store_settings] (
    [id] BIGINT NOT NULL,
    [min_order] DECIMAL(10,2) NOT NULL,
    [delivery_fee] DECIMAL(10,2) NOT NULL,
    [free_above] DECIMAL(10,2) NOT NULL,
    [cutoff_time] NVARCHAR(5) NOT NULL,
    [store_open] BIT NOT NULL,
    [updated_at] DATETIME2(6) NOT NULL,
    CONSTRAINT [pk_store_settings] PRIMARY KEY ([id])
);
CREATE TABLE [supplier_payments] (
    [id] BIGINT IDENTITY(1,1) NOT NULL,
    [supplier_id] BIGINT NOT NULL,
    [purchase_id] BIGINT NULL,
    [amount] DECIMAL(12,2) NOT NULL,
    [payment_method] NVARCHAR(20) NOT NULL,
    [payment_date] DATE NOT NULL,
    [reference_number] NVARCHAR(80) NULL,
    [idempotency_key] NVARCHAR(64) NULL,
    [notes] NVARCHAR(500) NULL,
    [recorded_by] BIGINT NOT NULL,
    [created_at] DATETIME2(6) NOT NULL DEFAULT SYSDATETIME(),
    CONSTRAINT [pk_supplier_payments] PRIMARY KEY ([id])
);
CREATE TABLE [suppliers] (
    [id] BIGINT IDENTITY(1,1) NOT NULL,
    [active] BIT NOT NULL,
    [name] NVARCHAR(100) NOT NULL,
    [phone] NVARCHAR(15) NULL,
    [type] NVARCHAR(16) NOT NULL
        CONSTRAINT [ck_suppliers_type] CHECK ([type] IN (N'FARMER', N'OTHER', N'WHOLESALE_MARKET')),
    [address] NVARCHAR(255) NULL,
    [notes] NVARCHAR(500) NULL,
    [created_at] DATETIME2(6) NOT NULL DEFAULT SYSDATETIME(),
    CONSTRAINT [pk_suppliers] PRIMARY KEY ([id])
);
CREATE TABLE [user_roles] (
    [user_id] BIGINT NOT NULL,
    [role] NVARCHAR(8) NOT NULL
        CONSTRAINT [ck_user_roles_role] CHECK ([role] IN (N'CUSTOMER', N'DELIVERY', N'OWNER', N'STAFF')),
    CONSTRAINT [pk_user_roles] PRIMARY KEY ([user_id], [role])
);
CREATE TABLE [users] (
    [id] BIGINT IDENTITY(1,1) NOT NULL,
    [active] BIT NOT NULL,
    [created_at] DATETIME2(6) NOT NULL,
    [email] NVARCHAR(150) NULL,
    [full_name] NVARCHAR(100) NOT NULL,
    [password_hash] NVARCHAR(255) NOT NULL,
    [phone] NVARCHAR(15) NOT NULL,
    [phone_checked_at] DATETIME2(6) NULL,
    [phone_checked_by] BIGINT NULL,
    CONSTRAINT [pk_users] PRIMARY KEY ([id])
);
CREATE TABLE [vegetable_availability_changes] (
    [id] BIGINT IDENTITY(1,1) NOT NULL,
    [vegetable_id] BIGINT NOT NULL,
    [available] BIT NOT NULL,
    [changed_at] DATETIME2(6) NOT NULL,
    CONSTRAINT [pk_vegetable_availability_changes] PRIMARY KEY ([id])
);
CREATE TABLE [vegetable_prices] (
    [id] BIGINT IDENTITY(1,1) NOT NULL,
    [created_at] DATETIME2(6) NOT NULL,
    [created_by] BIGINT NOT NULL,
    [note] NVARCHAR(255) NULL,
    [price_per_unit] DECIMAL(10,2) NOT NULL,
    [source] NVARCHAR(9) NOT NULL
        CONSTRAINT [ck_vegetable_prices_source] CHECK ([source] IN (N'MANUAL', N'SUGGESTED')),
    [vegetable_id] BIGINT NOT NULL,
    CONSTRAINT [pk_vegetable_prices] PRIMARY KEY ([id])
);
CREATE TABLE [vegetable_units] (
    [id] BIGINT IDENTITY(1,1) NOT NULL,
    [active] BIT NOT NULL,
    [default_option] BIT NOT NULL,
    [label] NVARCHAR(30) NOT NULL,
    [quantity_in_base_unit] DECIMAL(10,3) NOT NULL,
    [vegetable_id] BIGINT NOT NULL,
    CONSTRAINT [pk_vegetable_units] PRIMARY KEY ([id])
);
CREATE TABLE [vegetables] (
    [id] BIGINT IDENTITY(1,1) NOT NULL,
    [active] BIT NOT NULL,
    [available] BIT NOT NULL,
    [base_unit] NVARCHAR(5) NOT NULL
        CONSTRAINT [ck_vegetables_base_unit] CHECK ([base_unit] IN (N'BUNCH', N'KG', N'PIECE')),
    [created_at] DATETIME2(6) NOT NULL,
    [image_url] NVARCHAR(500) NULL,
    [name_en] NVARCHAR(100) NOT NULL,
    [name_hi] NVARCHAR(100) NULL,
    [name_mr] NVARCHAR(100) NULL,
    [updated_at] DATETIME2(6) NOT NULL,
    [category_id] BIGINT NOT NULL,
    CONSTRAINT [pk_vegetables] PRIMARY KEY ([id])
);
GO

-- Indexes. A unique index in SQL Server accepts only one empty (NULL) value, MySQL accepts many.
-- The WHERE part leaves the empty ones out, so both behave the same.
CREATE INDEX [idx_addresses_user] ON [addresses] ([user_id]);
CREATE INDEX [idx_ai_logs_user_created] ON [ai_extraction_logs] ([user_id], [created_at]);
CREATE INDEX [idx_assistant_log_time] ON [assistant_log] ([created_at]);
CREATE INDEX [idx_assistant_log_user_time] ON [assistant_log] ([user_id], [created_at]);
CREATE INDEX [fk_backup_records_user] ON [backup_records] ([created_by]);
CREATE INDEX [idx_backup_records_created] ON [backup_records] ([created_at]);
CREATE UNIQUE INDEX [uk_backup_records_backup_id] ON [backup_records] ([backup_id]);
CREATE UNIQUE INDEX [uk_cash_closings_date] ON [cash_closings] ([closing_date]);
CREATE UNIQUE INDEX [uk_categories_name] ON [categories] ([name]);
CREATE INDEX [fk_combo_items_vegetable] ON [combo_items] ([vegetable_id]);
CREATE UNIQUE INDEX [uk_combo_veg] ON [combo_items] ([combo_id], [vegetable_id]);
CREATE UNIQUE INDEX [uk_combos_name_en] ON [combos] ([name_en]);
CREATE INDEX [idx_delivery_order] ON [delivery_attempts] ([order_id]);
CREATE INDEX [idx_delivery_user_status] ON [delivery_attempts] ([delivery_user_id], [status]);
CREATE INDEX [idx_delivery_audit_attempt] ON [delivery_audit_logs] ([delivery_attempt_id]);
CREATE INDEX [idx_delivery_audit_order] ON [delivery_audit_logs] ([order_id], [created_at]);
CREATE INDEX [idx_delivery_evidence_attempt] ON [delivery_evidences] ([delivery_attempt_id]);
CREATE INDEX [idx_delivery_evidence_order] ON [delivery_evidences] ([order_id]);
CREATE UNIQUE INDEX [uk_delivery_evidence_key] ON [delivery_evidences] ([storage_key]);
CREATE INDEX [idx_delivery_otps_attempt] ON [delivery_otps] ([delivery_attempt_id]);
CREATE INDEX [idx_delivery_otps_order_status] ON [delivery_otps] ([order_id], [status]);
CREATE UNIQUE INDEX [uk_delivery_serviceable_pincode] ON [delivery_serviceable_pincodes] ([pincode]);
CREATE INDEX [fk_loyalty_settings_user] ON [loyalty_settings] ([updated_by]);
CREATE INDEX [idx_loyalty_customer_created] ON [loyalty_transactions] ([customer_id], [created_at], [id]);
CREATE INDEX [idx_loyalty_order] ON [loyalty_transactions] ([order_id]);
CREATE INDEX [idx_loyalty_type_created] ON [loyalty_transactions] ([type], [created_at]);
CREATE UNIQUE INDEX [uk_loyalty_idempotency] ON [loyalty_transactions] ([idempotency_key]);
CREATE INDEX [idx_mandi_date] ON [mandi_prices] ([price_date]);
CREATE UNIQUE INDEX [uk_mandi_day_market_item] ON [mandi_prices] ([price_date], [market], [commodity], [variety]);
CREATE UNIQUE INDEX [uk_morning_messages_date] ON [morning_messages] ([message_date]);
CREATE INDEX [fk_notification_logs_customer] ON [notification_logs] ([customer_id]);
CREATE INDEX [idx_notification_order] ON [notification_logs] ([order_id]);
CREATE UNIQUE INDEX [uk_notification_order_event_channel] ON [notification_logs] ([order_id], [event_type], [channel]);
CREATE UNIQUE INDEX [uk_notification_prefs_user] ON [notification_preferences] ([user_id]);
CREATE INDEX [fk_complaint_items_order_item] ON [order_complaint_items] ([order_item_id]);
CREATE INDEX [fk_order_complaints_customer] ON [order_complaints] ([customer_id]);
CREATE INDEX [fk_order_complaints_resolver] ON [order_complaints] ([resolved_by]);
CREATE INDEX [idx_order_complaints_status_created] ON [order_complaints] ([status], [created_at]);
CREATE UNIQUE INDEX [uk_order_complaints_order] ON [order_complaints] ([order_id]);
CREATE INDEX [fk_order_items_vegetable] ON [order_items] ([vegetable_id]);
CREATE UNIQUE INDEX [uk_order_veg] ON [order_items] ([order_id], [vegetable_id]);
CREATE INDEX [idx_order_history_order] ON [order_status_history] ([order_id], [created_at]);
CREATE INDEX [idx_orders_created_status] ON [orders] ([created_at], [status]);
CREATE INDEX [idx_orders_customer] ON [orders] ([customer_id], [id]);
CREATE INDEX [idx_orders_delivery_date] ON [orders] ([delivery_date], [id]);
CREATE INDEX [idx_orders_status_created] ON [orders] ([status], [created_at]);
CREATE INDEX [idx_orders_status_date] ON [orders] ([status], [delivery_date]);
CREATE INDEX [idx_orders_token_lookup] ON [orders] ([token_date], [daily_token]);
CREATE UNIQUE INDEX [uk_orders_client_ref] ON [orders] ([client_ref]);
CREATE UNIQUE INDEX [uk_orders_daily_token] ON [orders] ([token_date], [branch_code], [token_number]) WHERE [token_date] IS NOT NULL AND [token_number] IS NOT NULL;
CREATE INDEX [idx_password_help_open] ON [password_help_requests] ([closed_at], [requested_at]);
CREATE INDEX [idx_password_help_user] ON [password_help_requests] ([user_id], [closed_at]);
CREATE INDEX [idx_payments_cash] ON [payments] ([collected_by], [settled_at]);
CREATE INDEX [idx_payments_order] ON [payments] ([order_id]);
CREATE UNIQUE INDEX [uk_payments_provider_payment] ON [payments] ([provider_payment_id]) WHERE [provider_payment_id] IS NOT NULL;
CREATE UNIQUE INDEX [uk_price_suggestion_days_date] ON [price_suggestion_days] ([suggestion_date]);
CREATE UNIQUE INDEX [uk_product_health_month_lang] ON [product_health_notes] ([month], [lang]);
CREATE INDEX [fk_promo_offers_user] ON [promo_offers] ([created_by]);
CREATE INDEX [idx_promo_offers_active_dates] ON [promo_offers] ([enabled], [starts_at], [expires_at]);
CREATE UNIQUE INDEX [uk_promo_offers_code] ON [promo_offers] ([code]);
CREATE INDEX [fk_promo_redemptions_customer] ON [promo_redemptions] ([customer_id]);
CREATE INDEX [idx_promo_redemptions_offer_customer] ON [promo_redemptions] ([offer_id], [customer_id]);
CREATE UNIQUE INDEX [uk_promo_redemptions_order] ON [promo_redemptions] ([order_id]);
CREATE INDEX [fk_purchase_items_vegetable] ON [purchase_items] ([vegetable_id]);
CREATE UNIQUE INDEX [uk_purchase_veg] ON [purchase_items] ([purchase_id], [vegetable_id]);
CREATE INDEX [fk_purchases_supplier] ON [purchases] ([supplier_id]);
CREATE INDEX [idx_purchases_date] ON [purchases] ([purchase_date]);
CREATE INDEX [idx_purchases_invoice] ON [purchases] ([invoice_number]);
CREATE INDEX [idx_purchases_supplier_date] ON [purchases] ([supplier_id], [purchase_date]);
CREATE UNIQUE INDEX [uk_purchases_idempotency_key] ON [purchases] ([idempotency_key]) WHERE [idempotency_key] IS NOT NULL;
CREATE INDEX [idx_push_subscriptions_user] ON [push_subscriptions] ([user_id]);
CREATE UNIQUE INDEX [uk_push_subscriptions_endpoint] ON [push_subscriptions] ([endpoint_hash]);
CREATE INDEX [idx_recurring_customer_status] ON [recurring_basket_schedules] ([customer_id], [status]);
CREATE UNIQUE INDEX [uk_recurring_schedule_basket] ON [recurring_basket_schedules] ([basket_id]);
CREATE INDEX [fk_sale_items_vegetable] ON [sale_items] ([vegetable_id]);
CREATE UNIQUE INDEX [uk_sale_veg] ON [sale_items] ([sale_id], [vegetable_id]);
CREATE INDEX [idx_sales_created] ON [sales] ([created_at]);
CREATE UNIQUE INDEX [uk_sales_client_ref] ON [sales] ([client_ref]);
CREATE INDEX [fk_basket_items_vegetable] ON [saved_basket_items] ([vegetable_id]);
CREATE UNIQUE INDEX [uk_basket_veg_unit] ON [saved_basket_items] ([basket_id], [vegetable_id], [unit_id]);
CREATE INDEX [idx_saved_baskets_customer] ON [saved_baskets] ([customer_id]);
CREATE INDEX [idx_stock_counts_day] ON [stock_counts] ([counted_on], [vegetable_id]);
CREATE INDEX [idx_stock_counts_status] ON [stock_counts] ([status], [id]);
CREATE INDEX [idx_stock_veg_created] ON [stock_movements] ([vegetable_id], [created_at]);
CREATE INDEX [fk_supplier_payments_user] ON [supplier_payments] ([recorded_by]);
CREATE INDEX [idx_supplier_payments_purchase] ON [supplier_payments] ([purchase_id]);
CREATE INDEX [idx_supplier_payments_supplier_date] ON [supplier_payments] ([supplier_id], [payment_date]);
CREATE UNIQUE INDEX [uk_supplier_payments_idempotency] ON [supplier_payments] ([idempotency_key]) WHERE [idempotency_key] IS NOT NULL;
CREATE UNIQUE INDEX [uk_suppliers_name] ON [suppliers] ([name]);
CREATE UNIQUE INDEX [uq_users_email] ON [users] ([email]) WHERE [email] IS NOT NULL;
CREATE UNIQUE INDEX [uk_users_phone] ON [users] ([phone]);
CREATE INDEX [idx_vac_vegetable_time] ON [vegetable_availability_changes] ([vegetable_id], [changed_at]);
CREATE INDEX [idx_price_veg] ON [vegetable_prices] ([vegetable_id], [id]);
CREATE UNIQUE INDEX [uk_vegetable_units_label] ON [vegetable_units] ([vegetable_id], [label]);
CREATE INDEX [fk_vegetables_category] ON [vegetables] ([category_id]);
CREATE UNIQUE INDEX [uk_vegetables_name_en] ON [vegetables] ([name_en]);
GO

-- Links between tables
ALTER TABLE [ai_extraction_logs] ADD CONSTRAINT [fk_ai_logs_user] FOREIGN KEY ([user_id]) REFERENCES [users] ([id]);
ALTER TABLE [backup_records] ADD CONSTRAINT [fk_backup_records_user] FOREIGN KEY ([created_by]) REFERENCES [users] ([id]);
ALTER TABLE [combo_items] ADD CONSTRAINT [fk_combo_items_combo] FOREIGN KEY ([combo_id]) REFERENCES [combos] ([id]) ON DELETE CASCADE;
ALTER TABLE [combo_items] ADD CONSTRAINT [fk_combo_items_vegetable] FOREIGN KEY ([vegetable_id]) REFERENCES [vegetables] ([id]);
ALTER TABLE [loyalty_settings] ADD CONSTRAINT [fk_loyalty_settings_user] FOREIGN KEY ([updated_by]) REFERENCES [users] ([id]);
ALTER TABLE [loyalty_transactions] ADD CONSTRAINT [fk_loyalty_tx_customer] FOREIGN KEY ([customer_id]) REFERENCES [users] ([id]);
ALTER TABLE [loyalty_transactions] ADD CONSTRAINT [fk_loyalty_tx_order] FOREIGN KEY ([order_id]) REFERENCES [orders] ([id]);
ALTER TABLE [notification_logs] ADD CONSTRAINT [fk_notification_logs_customer] FOREIGN KEY ([customer_id]) REFERENCES [users] ([id]);
ALTER TABLE [notification_logs] ADD CONSTRAINT [fk_notification_logs_order] FOREIGN KEY ([order_id]) REFERENCES [orders] ([id]);
ALTER TABLE [notification_preferences] ADD CONSTRAINT [fk_notification_prefs_user] FOREIGN KEY ([user_id]) REFERENCES [users] ([id]);
ALTER TABLE [order_complaint_items] ADD CONSTRAINT [fk_complaint_items_complaint] FOREIGN KEY ([complaint_id]) REFERENCES [order_complaints] ([id]);
ALTER TABLE [order_complaint_items] ADD CONSTRAINT [fk_complaint_items_order_item] FOREIGN KEY ([order_item_id]) REFERENCES [order_items] ([id]);
ALTER TABLE [order_complaints] ADD CONSTRAINT [fk_order_complaints_customer] FOREIGN KEY ([customer_id]) REFERENCES [users] ([id]);
ALTER TABLE [order_complaints] ADD CONSTRAINT [fk_order_complaints_order] FOREIGN KEY ([order_id]) REFERENCES [orders] ([id]);
ALTER TABLE [order_complaints] ADD CONSTRAINT [fk_order_complaints_resolver] FOREIGN KEY ([resolved_by]) REFERENCES [users] ([id]);
ALTER TABLE [order_items] ADD CONSTRAINT [fk_order_items_order] FOREIGN KEY ([order_id]) REFERENCES [orders] ([id]);
ALTER TABLE [order_items] ADD CONSTRAINT [fk_order_items_vegetable] FOREIGN KEY ([vegetable_id]) REFERENCES [vegetables] ([id]);
ALTER TABLE [order_status_history] ADD CONSTRAINT [fk_order_history_order] FOREIGN KEY ([order_id]) REFERENCES [orders] ([id]);
ALTER TABLE [promo_offers] ADD CONSTRAINT [fk_promo_offers_user] FOREIGN KEY ([created_by]) REFERENCES [users] ([id]);
ALTER TABLE [promo_redemptions] ADD CONSTRAINT [fk_promo_redemptions_customer] FOREIGN KEY ([customer_id]) REFERENCES [users] ([id]);
ALTER TABLE [promo_redemptions] ADD CONSTRAINT [fk_promo_redemptions_offer] FOREIGN KEY ([offer_id]) REFERENCES [promo_offers] ([id]);
ALTER TABLE [promo_redemptions] ADD CONSTRAINT [fk_promo_redemptions_order] FOREIGN KEY ([order_id]) REFERENCES [orders] ([id]);
ALTER TABLE [purchase_items] ADD CONSTRAINT [fk_purchase_items_purchase] FOREIGN KEY ([purchase_id]) REFERENCES [purchases] ([id]);
ALTER TABLE [purchase_items] ADD CONSTRAINT [fk_purchase_items_vegetable] FOREIGN KEY ([vegetable_id]) REFERENCES [vegetables] ([id]);
ALTER TABLE [purchases] ADD CONSTRAINT [fk_purchases_supplier] FOREIGN KEY ([supplier_id]) REFERENCES [suppliers] ([id]);
ALTER TABLE [recurring_basket_schedules] ADD CONSTRAINT [fk_recurring_schedule_basket] FOREIGN KEY ([basket_id]) REFERENCES [saved_baskets] ([id]) ON DELETE CASCADE;
ALTER TABLE [recurring_basket_schedules] ADD CONSTRAINT [fk_recurring_schedule_customer] FOREIGN KEY ([customer_id]) REFERENCES [users] ([id]);
ALTER TABLE [sale_items] ADD CONSTRAINT [fk_sale_items_sale] FOREIGN KEY ([sale_id]) REFERENCES [sales] ([id]);
ALTER TABLE [sale_items] ADD CONSTRAINT [fk_sale_items_vegetable] FOREIGN KEY ([vegetable_id]) REFERENCES [vegetables] ([id]);
ALTER TABLE [saved_basket_items] ADD CONSTRAINT [fk_basket_items_basket] FOREIGN KEY ([basket_id]) REFERENCES [saved_baskets] ([id]) ON DELETE CASCADE;
ALTER TABLE [saved_basket_items] ADD CONSTRAINT [fk_basket_items_vegetable] FOREIGN KEY ([vegetable_id]) REFERENCES [vegetables] ([id]);
ALTER TABLE [saved_baskets] ADD CONSTRAINT [fk_saved_baskets_customer] FOREIGN KEY ([customer_id]) REFERENCES [users] ([id]);
ALTER TABLE [stock_movements] ADD CONSTRAINT [fk_stock_movements_vegetable] FOREIGN KEY ([vegetable_id]) REFERENCES [vegetables] ([id]);
ALTER TABLE [supplier_payments] ADD CONSTRAINT [fk_supplier_payments_purchase] FOREIGN KEY ([purchase_id]) REFERENCES [purchases] ([id]);
ALTER TABLE [supplier_payments] ADD CONSTRAINT [fk_supplier_payments_supplier] FOREIGN KEY ([supplier_id]) REFERENCES [suppliers] ([id]);
ALTER TABLE [supplier_payments] ADD CONSTRAINT [fk_supplier_payments_user] FOREIGN KEY ([recorded_by]) REFERENCES [users] ([id]);
ALTER TABLE [user_roles] ADD CONSTRAINT [fk_user_roles_user] FOREIGN KEY ([user_id]) REFERENCES [users] ([id]);
ALTER TABLE [vegetable_prices] ADD CONSTRAINT [fk_vegetable_prices_vegetable] FOREIGN KEY ([vegetable_id]) REFERENCES [vegetables] ([id]);
ALTER TABLE [vegetable_units] ADD CONSTRAINT [fk_vegetable_units_vegetable] FOREIGN KEY ([vegetable_id]) REFERENCES [vegetables] ([id]);
ALTER TABLE [vegetables] ADD CONSTRAINT [fk_vegetables_category] FOREIGN KEY ([category_id]) REFERENCES [categories] ([id]);
GO
