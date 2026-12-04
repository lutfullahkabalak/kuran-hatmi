-- Dönüşlü hatim (2026-12-04, sahip isteği): hatim her `cycle_days` günde bir yeniden okunur, kişiler her
-- `shift_days` günde bir sıradaki parçaya geçer. Normal hatimlerde ikisi de NULL.
-- Dönüşlü hatimde juz_claims kayıtları round = 1 ile "koltuk" tutar (dönüş 0'daki parça numarası).
ALTER TABLE hatims ADD COLUMN cycle_days INTEGER CHECK (cycle_days BETWEEN 1 AND 365);
ALTER TABLE hatims ADD COLUMN shift_days INTEGER CHECK (shift_days BETWEEN 1 AND 365);
ALTER TABLE hatims ADD COLUMN starts_at INTEGER;
