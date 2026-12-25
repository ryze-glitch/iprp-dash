#!/usr/bin/env bash
# Compila la dashboard per polizia-iprp.com/area nella cartella out-area/ (quella normale resta in out/).
set -euo pipefail
cd "$(dirname "$0")/.."
rm -rf out-area .area-tmp
[ -d out ] && mv out .area-tmp
NEXT_PUBLIC_BASE_PATH=/area npm run build
mv out out-area
[ -d .area-tmp ] && mv .area-tmp out
node -e '
const fs = require("fs"), f = "out-area/manifest.webmanifest", m = JSON.parse(fs.readFileSync(f, "utf8"));
m.id = m.start_url = m.scope = "/area/";
m.icons.forEach((i) => (i.src = "/area" + i.src));
fs.writeFileSync(f, JSON.stringify(m, null, 2));
'
