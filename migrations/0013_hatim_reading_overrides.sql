-- Mevcut ileri tarihli işaretler okunmuş kalır; 0, otomatik işareti geri alır.
ALTER TABLE hatim_reading_marks ADD COLUMN is_read INTEGER NOT NULL DEFAULT 1 CHECK (is_read IN (0, 1));
