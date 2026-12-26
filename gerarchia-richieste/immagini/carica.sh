#!/usr/bin/env bash
# Carica immagini/file/ nel KV indicato: ./carica.sh <id del KV>. Servono CLOUDFLARE_ACCOUNT_ID e CLOUDFLARE_API_TOKEN.
set -euo pipefail
cd "$(dirname "$0")"
tmp="$(mktemp)"
python3 - "$tmp" <<'PY'
import base64, glob, json, os, sys
out = [{"key": "img:" + os.path.splitext(os.path.basename(f))[0], "value": base64.b64encode(open(f, "rb").read()).decode(), "base64": True} for f in glob.glob("file/*")]
json.dump(out, open(sys.argv[1], "w")); print(len(out), "immagini")
PY
curl -sS --fail-with-body -X PUT -H "Authorization: Bearer $CLOUDFLARE_API_TOKEN" -H "Content-Type: application/json" \
  "https://api.cloudflare.com/client/v4/accounts/$CLOUDFLARE_ACCOUNT_ID/storage/kv/namespaces/$1/bulk" --data-binary "@$tmp"
rm -f "$tmp"
