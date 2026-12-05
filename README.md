# Hatim — Online Kur'an Hatmi Dağıtma ve Takip Uygulaması

**Hatim**, Kur'an-ı Kerim hatmini cüz cüz birden çok kişiye dağıtmaya ve kimin hangi cüzü okuduğunu tek bir bağlantı üzerinden takip etmeye yarayan ücretsiz, açık kaynaklı bir web uygulamasıdır. Toplu hatim, mevlid ve taziye hatmi, Ramazan hatmi ya da her hafta tekrarlanan dönüşlü hatimler için kullanılır.

🔗 **Canlı uygulama:** [hatim.abapnews.tr](https://hatim.abapnews.tr)

> Kısaca: Bir hatim açın, bağlantıyı WhatsApp grubunuza gönderin; herkes boş bir cüze dokunup "Ben okuyacağım" desin. 30 cüz dolunca hatim tamamlanır.

---

## İçindekiler

- [Ekran görüntüleri](#ekran-görüntüleri)
- [Ne işe yarar?](#ne-işe-yarar)
- [Özellikler](#özellikler)
- [Hatim paketleri](#hatim-paketleri)
- [Nasıl kullanılır?](#nasıl-kullanılır)
- [Dönüşlü hatim nedir?](#dönüşlü-hatim-nedir)
- [Sıkça sorulan sorular](#sıkça-sorulan-sorular)
- [Teknik yapı](#teknik-yapı)
- [Kurum entegrasyonu](#kurum-entegrasyonu)
- [Yerelde çalıştırma](#yerelde-çalıştırma)
- [Proje yapısı](#proje-yapısı)
- [Lisans](#lisans)
- [English summary](#english-summary)

## Ekran görüntüleri

![Hatim sayfası: cüz panosu, hatimler ve okuyanlar](docs/screenshots/hatim.png)

![Ana sayfa: hatimleriniz ve doluluk durumları](docs/screenshots/ana-sayfa.png)

<p align="center">
  <img src="docs/screenshots/giris-mobil.png" width="240" alt="Telefon numarasıyla giriş">
  <img src="docs/screenshots/ana-sayfa-mobil.png" width="240" alt="Telefonda ana sayfa">
  <img src="docs/screenshots/cuz-mobil.png" width="240" alt="Cüz penceresi: cüzün tamamı ya da bir hizb alınır">
</p>
<p align="center">
  <img src="docs/screenshots/donuslu-mobil.png" width="240" alt="Dönüşlü hatim kartı">
  <img src="docs/screenshots/takvim-mobil.png" width="240" alt="Kişiye özel okuma takvimi">
  <img src="docs/screenshots/cevsen-mobil.png" width="240" alt="Cevşen hatmi bölümleri">
</p>

<p align="center"><sub>Giriş · Ana sayfa · Cüz ve hizb seçimi · Dönüşlü hatim · Okuma takvimi · Cevşen hatmi</sub></p>

## Ne işe yarar?

Toplu hatimlerde cüzler genelde WhatsApp mesajlarıyla elle dağıtılır: biri liste tutar, aynı cüzü iki kişi alır, boş kalan cüz unutulur. Hatim bu işi tek bir sayfada çözer:

- Her cüz yalnızca **bir kişiye** verilir; aynı cüzü iki kişi alamaz.
- Herkes **hangi cüzlerin boş, hangilerinin alındığını** canlı olarak görür.
- Hatmi açan kişi listeyi elle güncellemek zorunda kalmaz.
- Tüm cüzler alındığında hatim **tamamlandı** olarak işaretlenir.

## Özellikler

- **Cüz cüz hatim dağıtımı:** 30 cüz bir pano üzerinde gösterilir; boş cüze dokunup alınır, istenirse bırakılır.
- **Hizb hizb paylaşım:** Kur'an hatminde bir cüzün tamamı ya da 4 hizbinden biri (5'er sayfa) alınabilir.
- **Birden çok hatim:** Aynı grup için 2, 3 … 100 hatim birlikte açılabilir; her hatim ayrı dağıtılır.
- **Dönüşlü hatim:** Hatim belirli aralıklarla (ör. her hafta) yeniden okunur, herkes her dönem sıradaki cüze geçer. Kişiye özel **okuma takvimi** hangi tarihte hangi cüzün okunacağını gösterir.
- **Bitiş tarihi:** Hatme son gün konabilir; bu tarihten sonra yeni cüz alınamaz.
- **Özel hatim:** Bölümleri kendiniz yazarak (ör. Yâsîn, tesbihat, salavat adedi) dilediğiniz hatmi dağıtabilirsiniz.
- **Bağlantıyla davet:** Hatimler herkese açık listelenmez; yalnızca bağlantıyı bilenler katılır.
- **Telefon numarasıyla giriş:** Üyelik formu yok; ad ve telefon numarası yeterli, şifre isteğe bağlı.
- **Kurum entegrasyonu:** Dernek, vakıf, okul gibi kurumlar kendi uygulamalarından kullanıcılarını tek tıkla (telefon numarasıyla) Hatim'e gönderebilir; hatimler kurumun tamamına ya da bir grubuna paylaşılır. [Ayrıntılar](docs/entegrasyon.md).
- **Telefona uygulama gibi kurulur (PWA):** Ana ekrana eklenebilir, mobilde hızlı açılır.
- **Hayrat mushafı düzeni:** Cüz sayfaları 604 sayfalık Hayrat Neşriyat mushafına göre hesaplanır (1. cüz 1–20, 2. cüz 21–40 … 30. cüz 581–604).

## Hatim paketleri

| Paket | İçerik |
| --- | --- |
| **Kur'ân Hatmi** | 30 cüz, 604 sayfa; cüzler hizb hizb de alınabilir |
| **Cevşen Hatmi** | Büyük Cevşen, 10 bölüm |
| **Hizbü'l-Kur'ân Hatmi** | 148 sayfa, 29 parça |
| **Nâriye Hatmi** | 4444 Salât-ı Nâriye, 40 bölüm |
| **Özel hatim** | 2–200 bölüm, bölüm adlarını siz yazarsınız |

## Nasıl kullanılır?

1. [hatim.abapnews.tr](https://hatim.abapnews.tr) adresine girin, adınız ve telefon numaranızla giriş yapın.
2. **Hatim başlat** düğmesine basın; paketi, hatim adını ve isterseniz niyeti, hatim sayısını ya da bitiş tarihini seçin.
3. **Davet et** ile bağlantıyı kopyalayıp gruba gönderin.
4. Katılanlar boş bir cüze dokunup "Ben okuyacağım" der. Pano herkes için birkaç saniyede bir güncellenir.
5. Tüm cüzler alınınca hatim tamamlanır ve kutlama ekranı çıkar.

## Dönüşlü hatim nedir?

Dönüşlü hatim, aynı grubun hatmi düzenli aralıklarla tekrar tekrar okumasıdır. Hatim açılırken iki süre **gün olarak** girilir:

- **Hatim kaç günde okunsun?** Örneğin 7 gün: her hafta bir hatim tamamlanır.
- **Kaç günde bir sıradakine geçilsin?** Örneğin 7 gün: bu hafta 3. cüzü okuyan, gelecek hafta 4. cüzü okur; 30. cüzden sonra 1. cüze döner.

Kişi bir kez yer seçer, sonraki dönemlerde cüzü kendiliğinden değişir. "Okuma takvimim" penceresi kişinin hangi tarihlerde hangi cüzü okuyacağını listeler.

## Sıkça sorulan sorular

**Online hatim nasıl dağıtılır?**
Hatim uygulamasında bir hatim açıp bağlantıyı paylaşmanız yeterlidir. Katılanlar boş cüzleri kendileri seçer; kimin hangi cüzü aldığı herkesin ekranında görünür.

**Kendi uygulamamızdan kullanıcılarımızı Hatim'e gönderebilir miyiz?**
Evet. Kurum kaydı yapıldıktan sonra sunucunuzda imzaladığınız kısa ömürlü bir token ile kullanıcılarınız telefon numaralarıyla doğrudan giriş yapar ve kurumunuzun ve gruplarının hatimlerini görür. API ve örnek kodlar: [docs/entegrasyon.md](docs/entegrasyon.md).

**Aynı cüzü iki kişi alabilir mi?**
Hayır. Bir cüz ya da hizb alındığı anda başkası için kapanır. Aynı anda iki kişi aynı cüze dokunursa yalnızca ilki alır, diğerine uyarı gösterilir.

**Uygulama ücretli mi? Reklam var mı?**
Hayır. Hatim ücretsizdir, reklam içermez ve kaynak kodu bu depoda açıktır.

**Uygulamayı indirmem gerekiyor mu?**
Hayır, tarayıcıdan çalışır. İsterseniz sayfa altındaki "Uygulamayı indir" ile telefonunuzun ana ekranına ekleyebilirsiniz.

**Haftalık hatim veya her gün okunan hatim yapılabilir mi?**
Evet. "Dönüşlü" okuma düzeniyle hatim her gün, her hafta ya da istediğiniz gün sayısında bir yeniden başlar; katılımcılar sıradaki cüze geçer.

**Cüzler hangi sayfalardan oluşuyor?**
Hayrat Neşriyat'ın 604 sayfalık mushafı esas alınır: her cüz 20 sayfadır (30. cüz 581–604).

**Hatimler herkese açık mı?**
Hayır. Hatimler listelenmez; yalnızca bağlantıyı bilen ve giriş yapmış kişiler hatmi görür ve katılır.

## Teknik yapı

| Katman | Teknoloji |
| --- | --- |
| Arayüz | React 19, Vite, Tailwind CSS v4, Motion |
| API | [Hono](https://hono.dev) ile yazılmış Cloudflare Worker |
| Veritabanı | Cloudflare D1 (SQLite), sürümlü migration dosyaları |
| Oturum | HttpOnly çerez; isteğe bağlı şifreler PBKDF2 ile saklanır |
| Yayın | Cloudflare Workers ya da Docker içinde `wrangler dev` (bkz. `Dockerfile`) |

## Kurum entegrasyonu

Başka bir uygulama, kendi kullanıcılarını HS256 ile imzalanmış kısa ömürlü bir JWT ile `POST /api/sso` adresine gönderir. Hatim token'ı doğrular, kullanıcıyı telefon numarasıyla eşleştirir (gerekirse hesap açar), oturum açar ve kurumdaki gruplarını kaydeder. Hatimler kurumun tamamına ya da bir grubuna paylaşılabilir. Kurumlar sunucuda `deploy/kurum.sh` ile eklenir.

Token alanları, hata kodları, görünürlük kuralları ve Node.js / C# / Python / PHP örnekleri: **[docs/entegrasyon.md](docs/entegrasyon.md)**.

## Yerelde çalıştırma

Gereken: Node.js 22 veya üstü.

```bash
npm install
npm run db:migrate:local
npm run dev
```

Uygulama `http://localhost:5173` adresinde açılır; yerel D1 veritabanı `.wrangler/` altında tutulur.

### Cloudflare Workers'a yayınlama

```bash
npx wrangler d1 create kuran-hatmi
```

Çıkan `database_id` değerini `wrangler.jsonc` içine yazın, sonra:

```bash
npm run db:migrate:remote
npm run deploy
```

### Docker ile yayınlama

`Dockerfile` ve `deploy/compose.yaml`, Worker'ı kendi sunucunuzda `wrangler dev --local` ile çalıştırır. Bekleyen migration'lar açılışta `deploy/start.sh` ile uygulanır. Veri, kapsayıcıya bağlanan `/data` klasöründe durur.

## Proje yapısı

```
src/          React arayüzü (sayfalar, bileşenler)
worker/       Hono API: giriş, hatim, cüz alma/bırakma, kurum entegrasyonu (orgs.ts)
shared/       Ortak tipler, mushaf sayfa hesapları, hatim paketleri, dönüşlü hatim takvimi
migrations/   D1 veritabanı şeması (sırayla uygulanır)
public/       Simgeler, yazı tipleri, PWA manifest
docs/entegrasyon.md  Kurum entegrasyonu API dokümantasyonu
deploy/       Docker açılışı, kurum yönetim komutu (kurum.sh)
docs/knowledge/  Proje bilgi tabanı: kararlar ve gerekçeleri
docs/screenshots/  README ekran görüntüleri
```

Tasarım ve ürün kararlarının ayrıntısı [`docs/knowledge/README.md`](docs/knowledge/README.md) dosyasındadır.

## Lisans

Kaynak kod [MIT lisansı](LICENSE) ile açıktır. Hayrat mushafından alınan görseller (`public/hayrat/`) ve yazı tipleri (`public/fonts/`) bu lisansa dahil değildir; hakları sahiplerine aittir.

## English summary

**Hatim** is a free, open-source web app for organizing a group **Quran khatm** (complete recitation of the Quran). The organizer creates a khatm and shares a link; each participant claims one of the 30 juz (or a single hizb), so no juz is read twice and none is left out. It supports multiple khatms at once, recurring "rotating" khatms where everyone moves to the next juz each period, end dates, and custom khatms such as Jawshan or Salat an-Nariya. The interface is in Turkish. Organizations can send their users in with a signed JWT (single sign-on by phone number) and share khatms with the whole organization or a group; see [docs/entegrasyon.md](docs/entegrasyon.md). Built with React, Hono, Cloudflare Workers and D1. Source code is MIT licensed.

**Keywords:** Quran khatm organizer, group Quran reading, juz distribution, khatm tracker, online hatim, cüz dağıtma, toplu hatim, hatim takip, hatim paylaşma, haftalık hatim.
