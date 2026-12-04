-- Bir hatim birden çok kez okunabilir (2026-12-04, sahip isteği): hatims.rounds kaç
-- hatim okunacağını tutar, her kayıt hangi hatme (round) ait olduğunu bilir.
ALTER TABLE hatims ADD COLUMN rounds INTEGER NOT NULL DEFAULT 1;

CREATE TABLE juz_claims_new (
  hatim_id TEXT NOT NULL REFERENCES hatims(id) ON DELETE CASCADE,
  round INTEGER NOT NULL DEFAULT 1 CHECK (round BETWEEN 1 AND 1000),
  juz INTEGER NOT NULL CHECK (juz BETWEEN 1 AND 200),
  hizb INTEGER NOT NULL DEFAULT 0 CHECK (hizb BETWEEN 0 AND 4),
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  claimed_at INTEGER NOT NULL,
  completed_at INTEGER,
  PRIMARY KEY (hatim_id, round, juz, hizb)
);
INSERT INTO juz_claims_new (hatim_id, round, juz, hizb, user_id, claimed_at, completed_at)
SELECT hatim_id, 1, juz, hizb, user_id, claimed_at, completed_at FROM juz_claims;
DROP TABLE juz_claims;
ALTER TABLE juz_claims_new RENAME TO juz_claims;
CREATE INDEX juz_claims_user ON juz_claims(user_id);
