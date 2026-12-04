-- Hatim paketleri: kuran (30 cüz), cevsen (10 bölüm), hizb (Hizbü'l-Kur'ân, 29 parça).
-- Parça numarası juz_claims.juz sütununda kalır (1..30 kısıtı her pakete yeter).
ALTER TABLE hatims ADD COLUMN kind TEXT NOT NULL DEFAULT 'kuran';
