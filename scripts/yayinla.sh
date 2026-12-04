#!/usr/bin/env bash
# Uygulamayı sunucuya gönderir, kapsayıcıyı yeniden derleyip başlatır.
# Yalnız git'te izlenen dosyalar gider; önce commit'leyin.
set -euo pipefail
cd "$(dirname "$0")/.."
# Sunucu adı git dışındaki scripts/yayin.env içinde: HATIM_SUNUCU=<ssh adı>
[ -f scripts/yayin.env ] && . scripts/yayin.env
SUNUCU=${HATIM_SUNUCU:?HATIM_SUNUCU ayarlı değil (scripts/yayin.env)}
HEDEF=${HATIM_HEDEF:-kuran-hatmi}

git ls-files -z | COPYFILE_DISABLE=1 tar --no-xattrs --no-mac-metadata -c -f - --null -T - |
  ssh "$SUNUCU" "set -e; mkdir -p $HEDEF/veri; rm -rf $HEDEF/uygulama.yeni; mkdir $HEDEF/uygulama.yeni;
    tar -x -f - -C $HEDEF/uygulama.yeni; rm -rf $HEDEF/uygulama; mv $HEDEF/uygulama.yeni $HEDEF/uygulama;
    cp $HEDEF/uygulama/deploy/compose.yaml $HEDEF/compose.yaml"
ssh "$SUNUCU" "cd $HEDEF && docker compose up -d --build 2>&1 | tail -5; docker compose ps"
