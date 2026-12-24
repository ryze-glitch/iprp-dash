#!/usr/bin/env bash
# Genera pubblico/ (pagine dello Sportello) dal sorgente del sito (repo della-pds) + sportello-d1.patch.
set -euo pipefail
qui="$(cd "$(dirname "$0")" && pwd)"
lavoro="$(mktemp -d)"
git clone -q https://github.com/ryze-glitch/della-pds "$lavoro"
git -C "$lavoro" checkout -q 049d0cc # versione su cui è stata fatta la modifica
git -C "$lavoro" apply "$qui/sportello-d1.patch"
(cd "$lavoro/portal" && npm ci --no-audit --no-fund && npx next build)
rm -rf "$qui/pubblico" && mkdir -p "$qui/pubblico/_next"
cp -r "$lavoro"/portal/out/sportello* "$qui/pubblico/"
cp -r "$lavoro/portal/out/_next/static" "$qui/pubblico/_next/"
echo "Fatto: ora ./carica.sh e poi 'npx wrangler deploy' da $qui"
