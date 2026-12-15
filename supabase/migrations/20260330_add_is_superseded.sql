-- Migration: Add is_superseded to extraction_batches
ALTER TABLE extraction_batches ADD COLUMN IF NOT EXISTS is_superseded BOOLEAN DEFAULT FALSE;
