-- Kur’ân Hatmi’nde cüz, 4 hizbe bölünerek de alınabilir (2026-12-04, sahip isteği).
-- hizb = 0: parçanın tamamı; 1–4: cüzün o hizbi. Aynı cüzde tam kayıt ile hizb kaydı
-- bir arada olamaz; bunu claim uç noktası denetler. Birincil anahtar hizb'i de kapsar.
CREATE TABLE juz_claims_new (
  hatim_id TEXT NOT NULL REFERENCES hatims(id) ON DELETE CASCADE,
  juz INTEGER NOT NULL CHECK (juz BETWEEN 1 AND 200),
  hizb INTEGER NOT NULL DEFAULT 0 CHECK (hizb BETWEEN 0 AND 4),
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  claimed_at INTEGER NOT NULL,
  completed_at INTEGER,
  PRIMARY KEY (hatim_id, juz, hizb)
);
INSERT INTO juz_claims_new (hatim_id, juz, hizb, user_id, claimed_at, completed_at)
SELECT hatim_id, juz, 0, user_id, claimed_at, completed_at FROM juz_claims;
DROP TABLE juz_claims;
ALTER TABLE juz_claims_new RENAME TO juz_claims;
CREATE INDEX juz_claims_user ON juz_claims(user_id);
