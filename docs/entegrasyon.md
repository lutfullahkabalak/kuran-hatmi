# Kurum entegrasyonu (SSO + grup hatimleri) — API dokümantasyonu

Bu belge, kendi uygulaması olan bir kurumun (dernek, vakıf, okul, cemaat uygulaması…) kullanıcılarını
Hatim'e **tek tıkla, telefon numarasıyla** göndermesini ve kullanıcıların **kurumun ve gruplarının
hatimlerini** görmesini anlatır. Entegrasyon geneldir: herhangi bir kurum aynı kurallarla bağlanabilir.

> English summary at the end of this document.

## Nasıl çalışır?

```
Kurum uygulaması (sunucu)                     Hatim
──────────────────────────                    ─────────────────────────────────────────────
1. Kullanıcı “Hatim” düğmesine basar.
2. Kurum sunucusu kısa ömürlü, imzalı
   bir JWT üretir (telefon, ad, gruplar).
3. Tarayıcı token'ı POST /api/sso'ya  ───────▶  4. İmza, süre ve tek kullanım denetlenir.
   gönderir (form ile).                        5. Kullanıcı telefon numarasıyla eşleşir;
                                                  hesap yoksa açılır. Oturum açılır.
                                               6. Kullanıcının kurumdaki grupları kaydedilir.
                                               7. 303 ile return_to (varsayılan "/") açılır:
                                                  kullanıcı kendi hatimlerini, kurumun ve
                                                  gruplarının hatimlerini görür.
```

- Token **kurumun sunucusunda** üretilmelidir. İmza anahtarı tarayıcıya, mobil uygulamaya ya da herkese
  açık koda konmamalıdır.
- Hatim'de SMS doğrulaması yoktur; telefon numarasının doğruluğundan **kurum sorumludur**. Bu yüzden
  yalnızca güvenilen kurumlar kaydedilir.

## 1. Kurum kaydı

Kurumlar Hatim sunucusunda yöneticinin çalıştırdığı komutla eklenir (kayıt arayüzü yoktur):

```bash
# Docker ile çalışan sunucuda
docker exec kuran-hatmi deploy/kurum.sh ekle ornek-dernek "Örnek Derneği"
# Yerel geliştirmede
sh deploy/kurum.sh ekle ornek-dernek "Örnek Derneği"
```

Komut bir **imza anahtarı** yazar (yalnızca bir kez gösterilir). Kurum kimliği (`ornek-dernek`) ve
anahtar kuruma güvenli bir yoldan iletilir. Diğer komutlar:

| Komut | Açıklama |
|---|---|
| `deploy/kurum.sh liste` | Kurumlar, kullanıcı ve hatim sayıları (anahtarlar gösterilmez) |
| `deploy/kurum.sh anahtar <kimlik>` | Anahtarı yeniler; eskisiyle imzalanan token'lar hemen geçersiz olur |
| `deploy/kurum.sh kapat <kimlik>` | Kurumla girişi ve kurum hatimlerinin listelenmesini kapatır |
| `deploy/kurum.sh ac <kimlik>` | Kapatılmış kurumu yeniden açar |

Kurum kimliği: 2–32 karakter, küçük harf, rakam ve tire (`^[a-z0-9][a-z0-9-]{1,31}$`).

## 2. Token (JWT, HS256)

Standart bir [JWT](https://datatracker.ietf.org/doc/html/rfc7519). Başlık `{"alg":"HS256","typ":"JWT"}`,
imza anahtarı **imza anahtarı metninin UTF-8 baytlarıdır** (base64 çözülmez).

| Alan | Tür | Zorunlu | Açıklama |
|---|---|---|---|
| `iss` | string | evet | Kurum kimliği, ör. `ornek-dernek` |
| `aud` | string | evet | Her zaman `"hatim"` |
| `sub` | string | evet | Kullanıcının kurumdaki **değişmeyen** kimliği (1–64 karakter: harf, rakam, `. _ : @ -`) |
| `jti` | string | evet | Her token için yeni, benzersiz değer (8–128 karakter; UUID önerilir). Token **bir kez** kullanılabilir |
| `iat` | number | evet | Üretilme zamanı (Unix saniye) |
| `exp` | number | evet | Son geçerlilik (Unix saniye). `exp − iat` en fazla **600 sn**; 60–120 sn önerilir |
| `phone` | string | evet | Cep telefonu. E.164 (`+905321234567`) önerilir; Türkiye için `05321234567` ve `5321234567` da kabul edilir |
| `name` | string | evet | Ad soyad (2–60 karakter). Yalnızca **yeni** hesap açılırken kullanılır |
| `groups` | array | hayır | Kullanıcının gruplar listesi (en fazla 500): `{"id": string, "name": string, "manager": boolean}` |
| `manager` | boolean | hayır | `true`: kurumun **tamamına** hatim açabilir (kurum yöneticisi) |
| `return_to` | string | hayır | Girişten sonra açılacak site içi yol, ör. `/hatim/abc123` (yoksa `/`) |

Grup alanları:

- `id`: grubun kurumdaki değişmeyen kimliği (1–64 karakter; sayı da verilebilir).
- `name`: görünen ad (en fazla 80 karakter); her girişte güncellenir.
- `manager`: `true` ise kullanıcı **bu gruba** hatim açabilir. Kurum yöneticisi (`manager: true`)
  listesindeki tüm gruplara açabilir.

Örnek gövde:

```json
{
  "iss": "ornek-dernek",
  "aud": "hatim",
  "sub": "8f3c2d1e-5a4b-4c3d-9e8f-7a6b5c4d3e2f",
  "jti": "4b8e2f0a-1c3d-4e5f-8a9b-0c1d2e3f4a5b",
  "iat": 1796457600,
  "exp": 1796457720,
  "phone": "+905321234567",
  "name": "Ayşe Yılmaz",
  "manager": false,
  "groups": [
    { "id": "grp-12", "name": "Gençlik Grubu", "manager": true },
    { "id": "grp-40", "name": "Kadınlar Grubu", "manager": false }
  ]
}
```

## 3. Uç noktalar

### `POST /api/sso` (önerilen) · `GET /api/sso?token=…`

Kullanıcının **tarayıcısı** bu adrese gönderilir (sunucudan sunucuya değil; oturum çerezi tarayıcıya
yazılır).

- POST gövdesi: `application/x-www-form-urlencoded` ya da `multipart/form-data` alanı `token`
  (veya `application/json` `{ "token": "…" }`). Uzun grup listelerinde adres uzunluğu sınırına
  takılmamak ve token'ın günlüklere düşmemesi için **form ile POST** önerilir.
- GET: `?token=` sorgu parametresi (kısa token'lar için).

Yanıt her durumda bir yönlendirmedir (`303 See Other`):

| Durum | Yönlendirme |
|---|---|
| Başarılı | `return_to` (varsayılan `/`); oturum çerezi `hatim_sid` yazılır. Tarayıcıda başka bir hesap açıksa kapatılır |
| Hata | `/giris?sso_hata=<kod>`; giriş sayfası kullanıcıya Türkçe açıklama gösterir |

Hata kodları:

| Kod | Anlamı |
|---|---|
| `gecersiz` | Token biçimi, `alg`, `aud`, `iat/exp`, `jti`, `sub` ya da `groups` geçersiz; ömür 600 sn'den uzun |
| `kurum` | `iss` kayıtlı değil ya da kurum kapatılmış |
| `imza` | İmza tutmuyor (yanlış anahtar) |
| `suresi-dolmus` | `exp` geçmiş ya da `iat` gelecekte (60 sn tolerans) |
| `kullanilmis` | Bu `jti` daha önce kullanılmış |
| `telefon` | Telefon numarası geçersiz |
| `ad` | Ad eksik ya da 2 karakterden kısa |

Tarayıcıdan form ile gönderme örneği:

```html
<form method="POST" action="https://hatim.abapnews.tr/api/sso">
  <input type="hidden" name="token" value="eyJhbGciOi...">
</form>
<script>document.forms[0].submit()</script>
```

### `GET /api/me/orgs`

Oturum açmış kullanıcının kurumları ve grupları (Hatim arayüzü kullanır; hatim açma formundaki
“Kimlerle paylaşılsın?” seçenekleri buradan gelir).

```json
{ "orgs": [ { "id": "ornek-dernek", "name": "Örnek Derneği", "manager": false,
              "groups": [ { "id": "grp-12", "name": "Gençlik Grubu", "manager": true } ] } ] }
```

### `POST /api/hatims` — paylaşım alanları

Hatim açarken gövdeye eklenebilir: `"org": "<kurum kimliği>"` ve isteğe bağlı `"group": "<grup kimliği>"`.
Yetki yoksa `403`. `org` yoksa hatim eskisi gibi yalnızca bağlantıyla paylaşılır.

Hatim özetlerinde (`GET /api/hatims`, `GET /api/hatims/:id`) iki alan bulunur:
`"org": {"id","name"} | null`, `"group": {"id","name"} | null`.

## 4. Eşleşme ve görünürlük kuralları

**Hesap eşleşmesi** (her girişte, sırayla):

1. Bu kurumda aynı `sub` ile daha önce gelen kullanıcı varsa o hesap.
2. Yoksa aynı telefon numarasına sahip Hatim hesabı (kullanıcı daha önce Hatim'e kendisi girmiş olabilir).
3. O da yoksa `name` ve `phone` ile yeni hesap açılır.

Hesap bir kez bağlandıktan sonra kurumdaki telefon değişse de aynı hesapla devam edilir. Var olan
hesabın adı değiştirilmez.

**Senkronizasyon:** Her girişte kullanıcının o kurumdaki yöneticilik durumu ve grup listesi token'daki
değerlerle **tamamen değiştirilir**. Gruptan çıkarılan kişi, bir sonraki girişinden itibaren o grubun
hatimlerini listede görmez.

**Ana sayfada görünen hatimler:**

- Kullanıcının açtığı, parça aldığı ya da bağlantıyla açtığı hatimler (eski davranış);
- `org` dolu, `group` boş hatimler: o kurumdan giriş yapmış **tüm** kullanıcılar;
- `org` ve `group` dolu hatimler: o grubun üyeleri (token'da grubu bulunanlar).

Hatim bağlantısını bilen, giriş yapmış herkes hatmi açabilir; bu kural değişmedi.

## 5. Örnek kodlar

### Node.js (bağımlılıksız)

```js
import crypto from "node:crypto";

export function hatimToken({ orgId, secret, user, groups = [], manager = false, returnTo }) {
  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const now = Math.floor(Date.now() / 1000);
  const payload = {
    iss: orgId, aud: "hatim", sub: String(user.id), jti: crypto.randomUUID(),
    iat: now, exp: now + 120, phone: user.phone, name: user.name, manager, groups,
    ...(returnTo ? { return_to: returnTo } : {}),
  };
  const data = `${b64({ alg: "HS256", typ: "JWT" })}.${b64(payload)}`;
  return `${data}.${crypto.createHmac("sha256", secret).update(data).digest("base64url")}`;
}
```

### C# (.NET, bağımlılıksız)

```csharp
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;

static string B64Url(byte[] b) => Convert.ToBase64String(b).TrimEnd('=').Replace('+', '-').Replace('/', '_');

static string HatimToken(string orgId, string secret, string userId, string phone, string name,
                         object[] groups, bool manager)
{
    var now = DateTimeOffset.UtcNow.ToUnixTimeSeconds();
    var header = B64Url(JsonSerializer.SerializeToUtf8Bytes(new { alg = "HS256", typ = "JWT" }));
    var payload = B64Url(JsonSerializer.SerializeToUtf8Bytes(new Dictionary<string, object>
    {
        ["iss"] = orgId, ["aud"] = "hatim", ["sub"] = userId, ["jti"] = Guid.NewGuid().ToString(),
        ["iat"] = now, ["exp"] = now + 120, ["phone"] = phone, ["name"] = name,
        ["manager"] = manager, ["groups"] = groups, // new { id = "grp-12", name = "Gençlik Grubu", manager = true }
    }));
    var data = $"{header}.{payload}";
    var sig = HMACSHA256.HashData(Encoding.UTF8.GetBytes(secret), Encoding.UTF8.GetBytes(data));
    return $"{data}.{B64Url(sig)}";
}
```

### Python (PyJWT)

```python
import time, uuid, jwt

def hatim_token(org_id, secret, user, groups=(), manager=False):
    now = int(time.time())
    return jwt.encode({
        "iss": org_id, "aud": "hatim", "sub": str(user["id"]), "jti": str(uuid.uuid4()),
        "iat": now, "exp": now + 120, "phone": user["phone"], "name": user["name"],
        "manager": manager, "groups": list(groups),
    }, secret, algorithm="HS256")
```

### PHP (firebase/php-jwt)

```php
use Firebase\JWT\JWT;

$now = time();
$token = JWT::encode([
    'iss' => 'ornek-dernek', 'aud' => 'hatim', 'sub' => (string) $user->id,
    'jti' => bin2hex(random_bytes(16)), 'iat' => $now, 'exp' => $now + 120,
    'phone' => $user->phone, 'name' => $user->name, 'manager' => false,
    'groups' => [['id' => 'grp-12', 'name' => 'Gençlik Grubu', 'manager' => true]],
], $secret, 'HS256');
```

## 6. Önerilen akış (kurum tarafı)

1. Kullanıcının uygulamanızda oturum açtığı bir uç nokta yazın (ör. `POST /api/hatim-giris`). Bu uç nokta
   kullanıcının telefonunu, adını, gruplarını ve yetkisini sizin veritabanınızdan alıp token üretir ve
   `{ "url": "https://hatim.abapnews.tr/api/sso", "token": "…" }` döndürür.
2. Arayüzde “Hatim” düğmesi bu uç noktayı çağırır ve gelen token'ı gizli bir formla `POST` eder.
3. İmza anahtarını ortam değişkeninde/sır yöneticisinde tutun; koda ve depoya yazmayın.
4. Token'ı her tıklamada yeniden üretin (tek kullanımlıktır ve 2 dakikada geçersiz olur).

## Güvenlik notları

- İmza anahtarını bilen herkes, o kurum adına **istediği telefon numarasıyla** giriş yapabilir. Anahtar
  sızarsa `deploy/kurum.sh anahtar <kimlik>` ile hemen yenileyin.
- Token'lar tek kullanımlıktır (`jti`), en fazla 10 dakika geçerlidir; `return_to` yalnızca site içi yol
  kabul eder (açık yönlendirme yoktur).
- Şifre koymuş bir Hatim hesabı da kurum girişiyle şifresiz açılır; kurum, telefonu doğrulanmış
  kişiler için token üretmelidir.

---

## English summary

Hatim supports a generic **organization integration**. A registered organization (`deploy/kurum.sh ekle`)
receives an id and an HS256 secret. Its backend signs a short-lived JWT (`iss` = org id, `aud` = `"hatim"`,
`sub`, `jti`, `iat`, `exp` ≤ 600 s after `iat`, `phone`, `name`, optional `groups[{id,name,manager}]`,
`manager`, `return_to`) and the user's browser POSTs it as form field `token` to `/api/sso`. Hatim verifies
the signature, expiry and single use, matches the user by previous link or phone number (or creates an
account), opens a session, syncs the user's groups and redirects (303) to `return_to`. Errors redirect to
`/giris?sso_hata=<code>`. Hatims can be shared with the whole organization or one of its groups
(`POST /api/hatims` with `org` / `group`); members see them on their home page.
