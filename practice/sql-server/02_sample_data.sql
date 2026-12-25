-- Made-up data only: no real customer, phone number or price.
SET NOCOUNT ON;
SET XACT_ABORT ON;  -- one mistake undoes everything
BEGIN TRANSACTION;

DECLARE @now DATETIME2(6) = SYSDATETIME();

INSERT INTO categories (active, name) VALUES (1, N'Everyday Vegetables'), (1, N'Leafy Greens');

INSERT INTO users (active, created_at, full_name, password_hash, phone)
VALUES (1, @now, N'Sample Owner', N'not-a-real-hash', N'9000000001'),
       (1, @now, N'Sample Staff', N'not-a-real-hash', N'9000000002');
INSERT INTO user_roles (user_id, role) VALUES (1, N'OWNER'), (2, N'STAFF');

-- The N before the quotes keeps Marathi and Hindi letters. Without it they can turn into ????
INSERT INTO vegetables (active, available, base_unit, created_at, name_en, name_mr, name_hi, updated_at, category_id)
VALUES (1, 1, N'KG',    @now, N'Tomato',    N'टोमॅटो',  N'टमाटर',  @now, 1),
       (1, 1, N'KG',    @now, N'Onion',     N'कांदा',   N'प्याज',   @now, 1),
       (1, 1, N'KG',    @now, N'Potato',    N'बटाटा',   N'आलू',    @now, 1),
       (1, 1, N'BUNCH', @now, N'Coriander', N'कोथिंबीर', N'धनिया',  @now, 2);

INSERT INTO vegetable_prices (created_at, created_by, price_per_unit, source, vegetable_id)
VALUES (@now, 1, 40, N'MANUAL', 1), (@now, 1, 30, N'MANUAL', 2), (@now, 1, 25, N'MANUAL', 3), (@now, 1, 15, N'MANUAL', 4);

INSERT INTO stock_movements (created_at, created_by, quantity, type, vegetable_id)
VALUES (DATEADD(DAY, -7, @now), 1, 60, N'PURCHASE', 1), (DATEADD(DAY, -7, @now), 1, 80, N'PURCHASE', 2),
       (DATEADD(DAY, -7, @now), 1, 70, N'PURCHASE', 3), (DATEADD(DAY, -7, @now), 1, 40, N'PURCHASE', 4);

-- Four bills a day for seven days, one line each.
WITH days AS (SELECT value AS d FROM GENERATE_SERIES(0, 6)),
     veg  AS (SELECT v.id, p.price_per_unit FROM vegetables v JOIN vegetable_prices p ON p.vegetable_id = v.id)
INSERT INTO sales (client_ref, created_at, created_by, payment_method, total_amount, status)
SELECT CONCAT(N'sample-', d, N'-', veg.id), DATEADD(DAY, -d, @now), 2, IIF(veg.id % 2 = 0, N'UPI', N'CASH'),
       veg.price_per_unit * (1 + (d + veg.id) % 3), N'COMPLETED'
FROM days CROSS JOIN veg;

INSERT INTO sale_items (line_total, quantity, unit_price, sale_id, vegetable_id)
SELECT s.total_amount, s.total_amount / p.price_per_unit, p.price_per_unit, s.id, p.vegetable_id
FROM sales s
JOIN vegetable_prices p ON p.vegetable_id = CAST(RIGHT(s.client_ref, 1) AS BIGINT);

INSERT INTO stock_movements (created_at, created_by, quantity, reference_id, reference_type, type, vegetable_id)
SELECT s.created_at, 2, -i.quantity, s.id, N'SALE', N'SHOP_SALE', i.vegetable_id
FROM sale_items i JOIN sales s ON s.id = i.sale_id;

COMMIT;
