# SQL Server practice

For learning only. The live shop stays on TiDB (MySQL words). **This branch is never merged and never released.**

## Start

It uses SQL Server LocalDB, a small SQL Server that is already on this PC. It costs nothing and needs no internet.

```powershell
powershell -ExecutionPolicy Bypass -File practice/sql-server/run.ps1
```

This makes the 55 tables of the shop, puts in made-up data and runs six example queries. Run it again any time to
start fresh. To look around, connect SSMS or the VS Code "SQL Server" extension to `(localdb)\TazaPractice`,
database `shop_practice`, with Windows sign-in.

| File | What is in it |
| --- | --- |
| `01_tables.sql` | All tables, indexes and links after migrations V1 to V29 |
| `02_sample_data.sql` | 4 vegetables, 2 people, 28 bills, stock |
| `03_same_queries.sql` | The MySQL-only queries of the shop, written for SQL Server |

## What is different

| MySQL / TiDB | SQL Server | Why it matters |
| --- | --- | --- |
| `AUTO_INCREMENT` | `IDENTITY(1,1)` | Numbers for new rows |
| `VARCHAR` with utf8mb4, `'टोमॅटो'` | `NVARCHAR`, `N'टोमॅटो'` | Without `N`, Marathi can turn into `????` |
| `ENUM('CASH','UPI')` | `NVARCHAR` + `CHECK (... IN (...))` | SQL Server has no ENUM |
| `DATETIME(6)`, `now(6)` | `DATETIME2(6)`, `SYSDATETIME()` | Same exactness |
| `LIMIT 3` | `OFFSET 0 ROWS FETCH NEXT 3 ROWS ONLY`, or `TOP 3` | `OFFSET` needs an `ORDER BY` |
| `SELECT ... FOR UPDATE` | `WITH (UPDLOCK, ROWLOCK)` | Holds the row until `COMMIT` |
| `ON DUPLICATE KEY UPDATE` | `UPDATE`, then `INSERT` if no row, with `HOLDLOCK` | Daily order tokens |
| `INSERT IGNORE` | `INSERT ... WHERE NOT EXISTS` | Insert only once |
| Unique index allows many NULLs | Allows one; add `WHERE column IS NOT NULL` | Else only one user could have no email |
| `` `name` `` | `[name]` | Quoting names |

## Checked

- All 503 columns have the same name and the same "may be empty" rule as in MySQL
- 40 order tokens asked for at the same moment: 40 different numbers, no gap
- **Not done:** the shop's app itself does not run on SQL Server here

## If the shop ever really moved

1. Add the Microsoft driver and Flyway's SQL Server part to `backend/pom.xml`
2. Write 29 migrations again as one new first migration (`01_tables.sql` is a start)
3. Rewrite the native queries (`grep -rn nativeQuery backend/src/main/java`)
4. Run all backend tests against SQL Server, and move the data with a tested copy
5. Pay for hosting, or find a free plan that fits: LocalDB works only on one PC

Good for learning, but it gives the shop nothing it does not have today.

## Try it yourself

1. Which vegetable sold best on each day? (`RANK() OVER (PARTITION BY ...)`)
2. Which bills are above the average bill?
3. Open two query windows. In the first run `BEGIN TRANSACTION` and query 2 without `COMMIT`. Run it in the second:
   it waits. Now `COMMIT` in the first. That is how one last kilo is sold only once.
4. Add a wastage row and see the stock change

## Remove it

```powershell
sqllocaldb stop TazaPractice
```

```powershell
sqllocaldb delete TazaPractice
```
