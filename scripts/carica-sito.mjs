// Carica la cartella "out" nel KV del sito (Cloudflare). Uso: node scripts/carica-sito.mjs
import fs from "fs";
import path from "path";
const A = process.env.CLOUDFLARE_ACCOUNT_ID, T = process.env.CLOUDFLARE_API_TOKEN, NS = "a8b12fc3e21641cdb515b45a4d4993be";
const root = path.resolve("out");
const files = [];
(function walk(d) { for (const f of fs.readdirSync(d)) { const p = path.join(d, f); fs.statSync(p).isDirectory() ? walk(p) : files.push(p); } })(root);
const body = files.map((p) => ({ key: "/" + path.relative(root, p).split(path.sep).join("/"), value: fs.readFileSync(p).toString("base64"), base64: true }));
const r = await fetch(`https://api.cloudflare.com/client/v4/accounts/${A}/storage/kv/namespaces/${NS}/bulk`, { method: "PUT", headers: { Authorization: `Bearer ${T}`, "Content-Type": "application/json" }, body: JSON.stringify(body) });
console.log(files.length, "file", r.status, (await r.text()).slice(0, 200));
