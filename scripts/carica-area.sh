#!/usr/bin/env bash
# Carica out-area/ nel KV della dashboard, sotto /area. Servono CLOUDFLARE_ACCOUNT_ID e CLOUDFLARE_API_TOKEN.
set -euo pipefail
cd "$(dirname "$0")/.."
tmp="$(mktemp)"
python3 - "$tmp" <<'PY'
import base64, json, os, sys
out = []
for d, _, files in os.walk("out-area"):
    for f in files:
        p = os.path.join(d, f)
        out.append({"key": "/area/" + os.path.relpath(p, "out-area"), "value": base64.b64encode(open(p, "rb").read()).decode(), "base64": True})
json.dump(out, open(sys.argv[1], "w"))
print(len(out), "file")
PY
curl -sS --fail-with-body -X PUT -H "Authorization: Bearer $CLOUDFLARE_API_TOKEN" -H "Content-Type: application/json" \
  "https://api.cloudflare.com/client/v4/accounts/$CLOUDFLARE_ACCOUNT_ID/storage/kv/namespaces/a8b12fc3e21641cdb515b45a4d4993be/bulk" --data-binary "@$tmp"
rm -f "$tmp"
