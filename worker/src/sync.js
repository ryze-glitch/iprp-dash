// Aggiornamento di Gerarchia e personale dal foglio Google.
// Il foglio (script "SincronizzaDashboard") manda i suoi dati a /api/sync/foglio ogni ora:
// niente chiave API, il foglio resta privato. Qui si applica la stessa logica di scripts/sync-gerarchia.js.

// Riquadri della scheda GERARCHIA GENERALE (righe, estremi compresi).
export const SEGMENTI = [
  [11, 13, "Dirigente Generale", "Dirigenti"],
  [15, 17, "Dirigente Superiore", "Dirigenti"],
  [19, 21, "Primo Dirigente", "Dirigenti"],
  [23, 25, "Vice Questore", "Vice Questori"],
  [27, 29, "Vice Questore Aggiunto", "Vice Questori"],
  [31, 33, "Commissario Capo", "Commissari"],
  [35, 38, "Commissario", "Commissari"],
  [40, 42, "Vice Commissario", "Commissari"],
  [44, 46, "Allievo Commissario", "Commissari"],
  [48, 50, "Sostituto Commissario Coordinatore", "Ispettori"],
  [52, 54, "Sostituto Commissario", "Ispettori"],
  [56, 59, "Ispettore Superiore", "Ispettori"],
  [61, 63, "Ispettore Capo", "Ispettori"],
  [65, 67, "Ispettore", "Ispettori"],
  [69, 71, "Vice Ispettore", "Ispettori"],
  [73, 76, "Allievo Ispettore", "Ispettori"],
  [78, 80, "Sovrintendente Capo Coordinatore", "Sovrintendenti"],
  [82, 84, "Sovrintendente Capo", "Sovrintendenti"],
  [86, 90, "Sovrintendente", "Sovrintendenti"],
  [92, 94, "Vice Sovrintendente", "Sovrintendenti"],
  [96, 104, "Allievo Sovrintendente", "Sovrintendenti"],
  [106, 119, "Assistente Capo Coordinatore", "Assistenti"],
  [121, 127, "Assistente Capo", "Assistenti"],
  [129, 140, "Assistente", "Assistenti"],
  [142, 152, "Agente Scelto", "Agenti"],
  [154, 168, "Agente", "Agenti"],
  [170, 174, "Agente in Prova", "Agenti"],
  [179, 200, "Allievo Agente", "Allievi Agenti"],
];

const pulisci = (v) => String(v ?? "").replace(/\s+/g, " ").trim();
const soloCifre = (v) => String(v ?? "").replace(/\D/g, "");
const canone = (s) => String(s || "").toLowerCase().replace(/[^a-z]/g, "");
// stesso grado scritto in modo diverso nei due fogli: non è un cambio
const ALIAS = { allievoispettore: "allievoviceispettore", dirigentegenerale: "dirigentegeneraledips", dirigentegeneraledip: "dirigentegeneraledips" };
const stessoGrado = (a, b) => {
  const x = canone(a);
  const y = canone(b);
  return x === y || (ALIAS[x] || x) === (ALIAS[y] || y);
};

export function leggiGerarchia(righe) {
  const out = [];
  const visti = new Set();
  for (const [da, a, grado, blocco] of SEGMENTI) {
    for (let r = da; r <= a; r++) {
      const row = righe[r - 1] || [];
      const nome = pulisci(row[5]);
      if (!nome) continue;
      const id = soloCifre(row[9]);
      const discordId = id.length >= 17 ? id : "";
      const chiave = discordId || `riga-${r}`;
      if (visti.has(chiave)) continue; // persona scritta due volte: vale la prima riga
      visti.add(chiave);
      out.push({ chiave, riga: r, nome, giorno: pulisci(row[7]) || "//", incarico: pulisci(row[11]), discordId, grado, blocco });
    }
  }
  return out;
}

// Sfondo rosso chiaro = licenziato (non il testo rosso scuro dell'alta dirigenza).
function sfondoRosso(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || ""));
  if (!m) return false;
  const n = parseInt(m[1], 16);
  const r = (n >> 16) / 255;
  const g = ((n >> 8) & 255) / 255;
  const b = (n & 255) / 255;
  if (r > 0.97 && g > 0.97 && b > 0.97) return false;
  return r > g + 0.03 && r > b + 0.03;
}

export function leggiMatricole(righe, sfondi) {
  const out = [];
  righe.forEach((row, i) => {
    const matricola = pulisci(row[4]);
    const id = soloCifre(row[8]);
    const nome = pulisci(row[0]);
    if (!/^PDS\s*-\s*\d+$/i.test(matricola) || id.length < 17 || !nome) return;
    out.push({ id, nome, matricola, qualifica: pulisci(row[6]), rosso: Array.isArray(sfondi) && sfondi.length === righe.length ? sfondoRosso(sfondi[i]) : false });
  });
  return out;
}

const dimensioneOk = (n) => Number.isFinite(n) && n < 900000;

// Applica i dati arrivati dal foglio. Restituisce un riepilogo.
export async function applicaFoglio(env, body) {
  const ger = Array.isArray(body.gerarchia) ? body.gerarchia : null;
  const mat = Array.isArray(body.matricole) ? body.matricole : null;
  if (!ger || !mat) return { errore: "mancano gerarchia o matricole", status: 400 };
  if (!dimensioneOk(JSON.stringify(body).length)) return { errore: "dati troppo grandi", status: 413 };

  const persone = leggiGerarchia(ger);
  const personale = leggiMatricole(mat, body.sfondi);
  // se il foglio è vuoto o cambiato non si tocca niente
  if (persone.length < 20) return { errore: `solo ${persone.length} persone nella gerarchia: foglio vuoto o cambiato`, status: 422 };
  if (personale.length < 20) return { errore: `solo ${personale.length} persone nelle matricole: foglio vuoto o cambiato`, status: 422 };

  const ora = Date.now();
  const ts = JSON.stringify({ __ts: ora });
  const upsert = env.DB.prepare(
    "INSERT INTO docs(col,id,data,ver,created_at,updated_at) VALUES(?,?,?,1,?,?) ON CONFLICT(col,id) DO UPDATE SET data=excluded.data, ver=docs.ver+1, updated_at=excluded.updated_at"
  );
  const stmts = [];

  // 1) Gerarchia: una riga per persona, chi non c'è più nel foglio si toglie
  const ids = persone.map((p) => p.chiave);
  for (const p of persone) {
    const { chiave, ...doc } = p;
    stmts.push(upsert.bind("gerarchiaFoglio", chiave, JSON.stringify({ ...doc, syncedAt: JSON.parse(ts) }), ora, ora));
  }
  const attuali = await env.DB.prepare("SELECT id FROM docs WHERE col='gerarchiaFoglio'").all();
  const daTogliere = (attuali.results || []).map((r) => r.id).filter((id) => !ids.includes(id));
  for (const id of daTogliere) stmts.push(env.DB.prepare("DELETE FROM docs WHERE col='gerarchiaFoglio' AND id=?").bind(id));
  stmts.push(upsert.bind("meta", "gerarchiaFoglio", JSON.stringify({ count: persone.length, syncedAt: JSON.parse(ts) }), ora, ora));

  // 2) Personale: nome, matricola, grado e licenziato; il grado lo decide il riquadro della Gerarchia
  const gradoDi = new Map(persone.filter((p) => p.discordId).map((p) => [p.discordId, p.grado]));
  const esistenti = new Map();
  const rr = await env.DB.prepare("SELECT id, data FROM docs WHERE col='roster'").all();
  for (const r of rr.results || []) esistenti.set(r.id, JSON.parse(r.data));
  let nuovi = 0;
  let aggiornati = 0;
  let disattivati = 0;
  let daRiattivare = 0;
  const daFare = [];
  for (const p of personale) {
    const g = gradoDi.get(p.id);
    const qualifica = g && !stessoGrado(g, p.qualifica) ? g : p.qualifica;
    const prima = esistenti.get(p.id);
    // l'accesso si toglie da solo (sfondo rosso nel foglio) ma non si ridà da solo: lo fa il responsabile
    const disabled = Boolean(prima?.disabled) || p.rosso;
    if (prima && prima.disabled && !p.rosso) daRiattivare++;
    const doc = { nome: p.nome, matricola: p.matricola, qualifica, disabled, syncedAt: JSON.parse(ts) };
    if (prima) {
      const uguale = prima.nome === doc.nome && prima.matricola === doc.matricola && prima.qualifica === doc.qualifica && Boolean(prima.disabled) === doc.disabled;
      if (uguale) continue;
      aggiornati++;
      if (doc.disabled && !prima.disabled) disattivati++;
    } else {
      nuovi++;
      if (doc.disabled) disattivati++;
    }
    daFare.push([p.id, doc]);
  }
  // freno di sicurezza: se il foglio fa disattivare troppe persone in una volta non si applica niente
  if (disattivati > 10) return { errore: `${disattivati} persone da disattivare in un colpo solo: controllo manuale, non applico`, status: 422 };
  for (const [id, doc] of daFare) stmts.push(upsert.bind("roster", id, JSON.stringify(doc), ora, ora));
  stmts.push(upsert.bind("meta", "rosterSync", JSON.stringify({ count: personale.length, syncedAt: JSON.parse(ts) }), ora, ora));

  for (let i = 0; i < stmts.length; i += 90) await env.DB.batch(stmts.slice(i, i + 90));
  return { ok: true, gerarchia: persone.length, tolti: daTogliere.length, personale: personale.length, nuovi, aggiornati, disattivati, daRiattivare };
}

// Il giro orario di Cloudflare non fa più niente: i dati li manda il foglio.
export async function sincronizza() {}
