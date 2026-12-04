-- Telefonla şifresiz giriş (sahip isteği, 2026-12-02).
-- users tablosu yeniden kurulmaz (oturum, hatim ve cüz kayıtları ON DELETE CASCADE ile bağlı).
-- Telefonla açılan hesaplarda email = 'tel:<numara>' yer tutucusu, password_hash = '' (şifre yok) olur.
ALTER TABLE users ADD COLUMN phone TEXT;
CREATE UNIQUE INDEX users_phone ON users(phone) WHERE phone IS NOT NULL;
