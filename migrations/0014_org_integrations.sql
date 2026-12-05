-- Kurum entegrasyonu (docs/entegrasyon.md): başka bir uygulama (kurum) kullanıcısını imzalı bir
-- token ile Hatim'e gönderir; kullanıcı telefon numarasıyla eşleşip giriş yapar, gruplarının ve kurumun
-- hatimlerini görür.

-- Kayıtlı kurumlar. `secret`, kurumun token imzaladığı HS256 anahtarıdır (yalnızca sunucuda kalır).
CREATE TABLE orgs (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  secret TEXT NOT NULL,
  active INTEGER NOT NULL DEFAULT 1,
  created_at INTEGER NOT NULL
);

-- Kurumdaki kullanıcı kimliği (token `sub`) ↔ Hatim kullanıcısı. `manager` = kurum geneline hatim açabilir.
CREATE TABLE org_users (
  org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE,
  external_id TEXT NOT NULL,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  manager INTEGER NOT NULL DEFAULT 0,
  synced_at INTEGER NOT NULL,
  PRIMARY KEY (org_id, external_id)
);
CREATE UNIQUE INDEX org_users_user ON org_users(org_id, user_id);

-- Kurumun grupları (kimlik ve ad kurumdan gelir, her girişte güncellenir).
CREATE TABLE org_groups (
  org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE,
  external_id TEXT NOT NULL,
  name TEXT NOT NULL,
  PRIMARY KEY (org_id, external_id)
);

-- Kullanıcının kurumdaki grupları; her girişte token'daki listeyle değiştirilir.
-- `manager` = bu gruba hatim açabilir.
CREATE TABLE org_group_members (
  org_id TEXT NOT NULL,
  group_id TEXT NOT NULL,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  manager INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (org_id, group_id, user_id),
  FOREIGN KEY (org_id, group_id) REFERENCES org_groups(org_id, external_id) ON DELETE CASCADE
);
CREATE INDEX org_group_members_user ON org_group_members(user_id);

-- Kullanılmış token kimlikleri (`jti`): her token bir kez kullanılabilir.
CREATE TABLE org_token_uses (
  org_id TEXT NOT NULL,
  jti TEXT NOT NULL,
  expires_at INTEGER NOT NULL,
  PRIMARY KEY (org_id, jti)
);

-- Hatmin paylaşıldığı kurum / grup. org_id boşsa hatim yalnızca bağlantıyla paylaşılır (eski davranış);
-- org_id dolu, org_group_id boşsa kurumun tüm kullanıcıları görür; ikisi doluysa yalnızca o grup.
ALTER TABLE hatims ADD COLUMN org_id TEXT REFERENCES orgs(id) ON DELETE SET NULL;
ALTER TABLE hatims ADD COLUMN org_group_id TEXT;
CREATE INDEX hatims_org ON hatims(org_id, org_group_id);
