-- Phase 10. A counter bill made without internet keeps the time it was really sold. Empty for every other bill.
ALTER TABLE sales ADD COLUMN sold_offline_at DATETIME(6) NULL;
