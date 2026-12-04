-- Hatim bitiş tarihi (2026-12-04, sahip isteği): isteğe bağlı, son okuma gününün Türkiye saatiyle 00:00 anı (ms).
-- Bu günden sonra parça alınamaz; dönüşlü hatimde bu günü içeren dönem son dönemdir.
ALTER TABLE hatims ADD COLUMN ends_at INTEGER;
