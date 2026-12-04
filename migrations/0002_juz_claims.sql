-- Hizb kaldırıldı: artık her cüz tek parça halinde alınır.
-- Eski hizb kayıtları cüz kaydına dönüştürülür; cüzü ilk hizbi alan kişi alır,
-- dört hizbin hepsi okunduysa cüz okunmuş sayılır.
CREATE TABLE juz_claims (
  hatim_id TEXT NOT NULL REFERENCES hatims(id) ON DELETE CASCADE,
  juz INTEGER NOT NULL CHECK (juz BETWEEN 1 AND 30),
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  claimed_at INTEGER NOT NULL,
  completed_at INTEGER,
  PRIMARY KEY (hatim_id, juz)
);
CREATE INDEX juz_claims_user ON juz_claims(user_id);

INSERT INTO juz_claims (hatim_id, juz, user_id, claimed_at, completed_at)
SELECT c.hatim_id, c.juz, c.user_id, c.claimed_at,
       (SELECT CASE WHEN COUNT(x.completed_at) = 4 THEN MAX(x.completed_at) END
          FROM claims x WHERE x.hatim_id = c.hatim_id AND x.juz = c.juz)
FROM claims c
WHERE c.hizb = (SELECT MIN(y.hizb) FROM claims y WHERE y.hatim_id = c.hatim_id AND y.juz = c.juz);

DROP TABLE claims;
