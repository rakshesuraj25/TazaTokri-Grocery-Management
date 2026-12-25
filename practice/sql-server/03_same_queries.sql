-- The places where the shop's code uses MySQL's own words, written for SQL Server.
SET NOCOUNT ON;
GO

-- 1. LIMIT  ->  OFFSET ... FETCH (or TOP). An ORDER BY is required.
--    MySQL:  SELECT ... ORDER BY id DESC LIMIT 3
PRINT '1. The last three bills';
SELECT id, CONVERT(CHAR(10), created_at, 23) AS day, payment_method, total_amount
FROM sales ORDER BY id DESC OFFSET 0 ROWS FETCH NEXT 3 ROWS ONLY;
GO

-- 2. SELECT ... FOR UPDATE  ->  WITH (UPDLOCK, ROWLOCK)
--    Holds the row until COMMIT, so two counters cannot sell the same last kilo.
--    MySQL:  SELECT * FROM vegetables WHERE id = 1 FOR UPDATE
PRINT '2. Lock one vegetable while selling it';
BEGIN TRANSACTION;
SELECT id, name_en, name_mr FROM vegetables WITH (UPDLOCK, ROWLOCK) WHERE id = 1;
COMMIT;
GO

-- 3. INSERT ... ON DUPLICATE KEY UPDATE  ->  UPDATE first, INSERT when there was no row
--    HOLDLOCK also locks the empty place, so two first orders of the day cannot both insert.
--    The shop's code does this in DailyOrderCounterRepository, in three steps.
CREATE OR ALTER PROCEDURE next_order_token @day DATE, @branch NVARCHAR(32), @token INT OUTPUT AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    BEGIN TRANSACTION;
    UPDATE daily_order_counters WITH (UPDLOCK, HOLDLOCK)
    SET last_token_number += 1, updated_at = SYSDATETIME(), @token = last_token_number + 1
    WHERE business_date = @day AND branch_code = @branch;
    IF @@ROWCOUNT = 0
    BEGIN
        SET @token = 1;
        INSERT INTO daily_order_counters (business_date, branch_code, last_token_number, updated_at)
        VALUES (@day, @branch, 1, SYSDATETIME());
    END;
    COMMIT;
END;
GO
PRINT '3. Two order tokens for the same day';
DECLARE @a INT, @b INT;
EXEC next_order_token '2027-01-01', N'MAIN', @a OUTPUT;
EXEC next_order_token '2027-01-01', N'MAIN', @b OUTPUT;
SELECT @a AS first_token, @b AS second_token;
GO

-- 4. INSERT IGNORE  ->  INSERT ... WHERE NOT EXISTS
--    MySQL:  INSERT IGNORE INTO push_keys ...
PRINT '4. The second insert changes nothing';
DECLARE @i INT = 0;
WHILE @i < 2
BEGIN
    INSERT INTO push_keys (id, public_key, private_key, created_at)
    SELECT 1, CONCAT(N'sample-public-', @i), N'sample-private', SYSDATETIME()
    WHERE NOT EXISTS (SELECT 1 FROM push_keys WITH (UPDLOCK, HOLDLOCK) WHERE id = 1);
    SET @i += 1;
END;
SELECT id, public_key FROM push_keys;
GO

-- 5. A report: sales per vegetable, its share, and its place. Works in both databases.
PRINT '5. Best sellers of the last seven days';
SELECT RANK() OVER (ORDER BY SUM(i.line_total) DESC) AS place, v.name_en, v.name_mr,
       SUM(i.quantity) AS sold, SUM(i.line_total) AS rupees,
       CAST(100 * SUM(i.line_total) / SUM(SUM(i.line_total)) OVER () AS DECIMAL(5, 1)) AS percent_of_sales
FROM sale_items i
JOIN sales s ON s.id = i.sale_id AND s.status = N'COMPLETED'
JOIN vegetables v ON v.id = i.vegetable_id
GROUP BY v.id, v.name_en, v.name_mr
ORDER BY place;
GO

-- 6. Stock is never stored as one number: it is the sum of everything that came in and went out.
PRINT '6. Stock now';
SELECT v.name_en, SUM(m.quantity) AS stock, v.base_unit
FROM vegetables v JOIN stock_movements m ON m.vegetable_id = v.id
GROUP BY v.name_en, v.base_unit ORDER BY v.name_en;
GO
