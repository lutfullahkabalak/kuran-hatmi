CREATE TABLE hatim_reading_marks (
  hatim_id TEXT NOT NULL REFERENCES hatims(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  round INTEGER NOT NULL CHECK (round >= 1),
  juz INTEGER NOT NULL CHECK (juz BETWEEN 1 AND 200),
  hizb INTEGER NOT NULL CHECK (hizb BETWEEN 0 AND 4),
  PRIMARY KEY (hatim_id, user_id, round, juz, hizb)
);
