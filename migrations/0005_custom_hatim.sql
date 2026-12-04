-- Özel hatim: bölüm adları JSON dizi olarak hatims.parts içinde (yalnızca kind = 'ozel').
ALTER TABLE hatims ADD COLUMN parts TEXT;

-- Özel hatimler 30'dan fazla bölüm alabilir: juz üst sınırı 200'e çıkarılır.
-- SQLite CHECK kısıtını değiştiremediği için tablo yeniden kurulur.
CREATE TABLE juz_claims_new (
  hatim_id TEXT NOT NULL REFERENCES hatims(id) ON DELETE CASCADE,
  juz INTEGER NOT NULL CHECK (juz BETWEEN 1 AND 200),
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  claimed_at INTEGER NOT NULL,
  completed_at INTEGER,
  PRIMARY KEY (hatim_id, juz)
);
INSERT INTO juz_claims_new (hatim_id, juz, user_id, claimed_at, completed_at)
SELECT hatim_id, juz, user_id, claimed_at, completed_at FROM juz_claims;
DROP TABLE juz_claims;
ALTER TABLE juz_claims_new RENAME TO juz_claims;
CREATE INDEX juz_claims_user ON juz_claims(user_id);
