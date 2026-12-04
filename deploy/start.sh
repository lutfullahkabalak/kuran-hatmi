#!/bin/sh
# Kapsayıcı açılışı: bekleyen D1 migration'larını uygula, sonra Worker'ı sun.
set -e
CONFIG=dist/kuran_hatmi/wrangler.json
npx wrangler d1 migrations apply kuran-hatmi --local --persist-to /data -c "$CONFIG"
exec npx wrangler dev -c "$CONFIG" --local --persist-to /data \
  --ip 0.0.0.0 --port 8787 --live-reload=false --show-interactive-dev-session=false
