-- Phase 11. After a bill photo was read and the purchase saved: how many lines the bill had and how many were read right.
-- Only the two counts are kept, never the photo.
ALTER TABLE ai_extraction_logs
  ADD COLUMN lines_checked INT NULL,
  ADD COLUMN lines_right INT NULL;
