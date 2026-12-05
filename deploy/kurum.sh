#!/bin/sh
# Kurum entegrasyonu yönetimi (docs/entegrasyon.md).
#
#   deploy/kurum.sh ekle <kimlik> "<Kurum adı>"   yeni kurum ekler, imza anahtarını bir kez yazar
#   deploy/kurum.sh anahtar <kimlik>              imza anahtarını yeniler (eskisi hemen geçersiz olur)
#   deploy/kurum.sh kapat <kimlik>                kurumla girişi ve kurum hatimlerinin listelenmesini kapatır
#   deploy/kurum.sh ac <kimlik>                   kapatılmış kurumu yeniden açar
#   deploy/kurum.sh liste                         kurumları listeler (anahtarlar gösterilmez)
#
# Docker kapsayıcısında:  docker exec kuran-hatmi deploy/kurum.sh liste
# Yerel geliştirmede:     sh deploy/kurum.sh liste
set -e
cd "$(dirname "$0")/.."

if [ -d /data ] && [ -f dist/kuran_hatmi/wrangler.json ]; then
  D1="npx wrangler d1 execute kuran-hatmi --local --persist-to /data -c dist/kuran_hatmi/wrangler.json"
else
  D1="npx wrangler d1 execute kuran-hatmi --local"
fi

sql() { $D1 --command "$1"; }

kimlik_dogrula() {
  echo "$1" | grep -Eq '^[a-z0-9][a-z0-9-]{1,31}$' || {
    echo "Kimlik 2–32 karakter olmalı: küçük harf, rakam ve tire (ör. ornek-dernek)." >&2
    exit 1
  }
}

yeni_anahtar() { node -e 'console.log(require("crypto").randomBytes(36).toString("base64url"))'; }

case "$1" in
  ekle)
    kimlik_dogrula "$2"
    ad=$(printf '%s' "$3" | sed "s/'/''/g")
    [ -n "$ad" ] || { echo "Kurum adı gerekli." >&2; exit 1; }
    anahtar=$(yeni_anahtar)
    sql "INSERT INTO orgs (id, name, secret, active, created_at) VALUES ('$2', '$ad', '$anahtar', 1, $(date +%s)000)" >/dev/null
    echo "Kurum eklendi: $2"
    echo "İmza anahtarı (yalnızca şimdi gösterilir, kuruma güvenli yoldan iletin):"
    echo "$anahtar"
    ;;
  anahtar)
    kimlik_dogrula "$2"
    anahtar=$(yeni_anahtar)
    sql "UPDATE orgs SET secret = '$anahtar' WHERE id = '$2'" >/dev/null
    echo "Yeni imza anahtarı ($2):"
    echo "$anahtar"
    ;;
  kapat | ac)
    kimlik_dogrula "$2"
    [ "$1" = kapat ] && deger=0 || deger=1
    sql "UPDATE orgs SET active = $deger WHERE id = '$2'"
    ;;
  liste)
    sql "SELECT id, name, active, datetime(created_at / 1000, 'unixepoch') AS eklendi,
           (SELECT COUNT(*) FROM org_users u WHERE u.org_id = orgs.id) AS kullanici,
           (SELECT COUNT(*) FROM hatims h WHERE h.org_id = orgs.id) AS hatim
         FROM orgs ORDER BY id"
    ;;
  *)
    sed -n '2,11p' "$0" | sed 's/^# \{0,1\}//'
    exit 1
    ;;
esac
