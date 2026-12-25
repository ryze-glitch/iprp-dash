#!/usr/bin/env bash
# Carica pubblico/ (o la cartella indicata, es. pubblico-qualifiche) nel KV del sito. Servono CLOUDFLARE_ACCOUNT_ID e CLOUDFLARE_API_TOKEN.
set -euo pipefail
cd "$(dirname "$0")"
tmp="$(mktemp)"
python3 - "$tmp" "${1:-pubblico}" <<'PY'
import base64, json, os, sys
out = []
for d, _, files in os.walk(sys.argv[2]):
    for f in files:
        p = os.path.join(d, f)
        out.append({"key": "/" + os.path.relpath(p, sys.argv[2]), "value": base64.b64encode(open(p, "rb").read()).decode(), "base64": True})
json.dump(out, open(sys.argv[1], "w"))
print(len(out), "file")
PY
curl -sS --fail-with-body -X PUT -H "Authorization: Bearer $CLOUDFLARE_API_TOKEN" -H "Content-Type: application/json" \
  "https://api.cloudflare.com/client/v4/accounts/$CLOUDFLARE_ACCOUNT_ID/storage/kv/namespaces/1c37356226c8477ba2ac73f1518fa5ea/bulk" --data-binary "@$tmp"
rm -f "$tmp"
