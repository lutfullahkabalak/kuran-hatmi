-- Sahip isteği: ayrı "Okudum" işareti kaldırıldı; bir parçayı almak okunmuş sayılır.
-- Daha önce alınıp okundu işaretlenmemiş kayıtlar okunmuş kabul edilir.
UPDATE juz_claims SET completed_at = claimed_at WHERE completed_at IS NULL;
