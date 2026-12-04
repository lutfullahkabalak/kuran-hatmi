#!/usr/bin/env bash
# Güncel hâli GitHub'daki herkese açık depoya tek commit olarak gönderir; yerel geçmiş gönderilmez
# (eski commit'lerde herkese açılmayacak dosyalar var). Kullanım: scripts/github-gonder.sh "Mesaj"
set -euo pipefail
cd "$(dirname "$0")/.."
MESAJ=${1:?Commit mesajı verin}
[ -z "$(git status --porcelain)" ] || { echo "Önce değişiklikleri commit'leyin." >&2; exit 1; }
git fetch -q origin main
TREE=$(git rev-parse 'HEAD^{tree}')
if [ "$(git rev-parse 'origin/main^{tree}')" = "$TREE" ]; then echo "GitHub zaten güncel."; exit 0; fi
YENI=$(git commit-tree "$TREE" -p origin/main -m "$MESAJ")
git push -q origin "$YENI:refs/heads/main"
echo "Gönderildi: $YENI"
