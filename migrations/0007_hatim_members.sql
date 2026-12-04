-- Hatimler artık herkese açık listelenmiyor: kullanıcı yalnızca açtığı,
-- parça aldığı ya da bağlantıyla açtığı hatimleri ana sayfada görür.
CREATE TABLE hatim_members (
  hatim_id TEXT NOT NULL REFERENCES hatims(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  joined_at INTEGER NOT NULL,
  PRIMARY KEY (hatim_id, user_id)
);
CREATE INDEX hatim_members_user ON hatim_members(user_id);

-- Mevcut hatimler: açan kişi ve parça almış olanlar üye sayılır.
INSERT OR IGNORE INTO hatim_members (hatim_id, user_id, joined_at)
  SELECT id, created_by, created_at FROM hatims;
INSERT OR IGNORE INTO hatim_members (hatim_id, user_id, joined_at)
  SELECT hatim_id, user_id, MIN(claimed_at) FROM juz_claims GROUP BY hatim_id, user_id;
