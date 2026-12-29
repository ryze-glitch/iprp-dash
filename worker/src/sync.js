// Aggiornamento di Gerarchia e personale dal foglio Google.
// Il Worker legge da solo le due schede (il foglio è visibile a chi ha il link): niente chiave API
// e niente script nel foglio. I riquadri dei gradi si riconoscono dalle righe che li separano,
// quindi si possono aggiungere o togliere righe senza cambiare niente qui.

const FOGLIO = "https://docs.google.com/spreadsheets/d/12VhLXV-f8J7BfaGREjSn9DiH91hafzGqcpo_K9D6Ej8/htmlview/sheet?headers=true&gid=";
const GID_GERARCHIA = "0";
const GID_MATRICOLE = "1496340257";
const PRIMA_RIGA = 11; // sopra c'è l'intestazione

// Riquadri della scheda GERARCHIA GENERALE, dall'alto in basso.
export const GRADI = [
  ["Dirigente Generale", "Dirigenti"],
  ["Dirigente Superiore", "Dirigenti"],
  ["Primo Dirigente", "Dirigenti"],
  ["Vice Questore", "Vice Questori"],
  ["Vice Questore Aggiunto", "Vice Questori"],
  ["Commissario Capo", "Commissari"],
  ["Commissario", "Commissari"],
  ["Vice Commissario", "Commissari"],
  ["Allievo Commissario", "Commissari"],
  ["Sostituto Commissario Coordinatore", "Ispettori"],
  ["Sostituto Commissario", "Ispettori"],
  ["Ispettore Superiore", "Ispettori"],
  ["Ispettore Capo", "Ispettori"],
  ["Ispettore", "Ispettori"],
  ["Vice Ispettore", "Ispettori"],
  ["Allievo Ispettore", "Ispettori"],
  ["Sovrintendente Capo Coordinatore", "Sovrintendenti"],
  ["Sovrintendente Capo", "Sovrintendenti"],
  ["Sovrintendente", "Sovrintendenti"],
  ["Vice Sovrintendente", "Sovrintendenti"],
  ["Allievo Sovrintendente", "Sovrintendenti"],
  ["Assistente Capo Coordinatore", "Assistenti"],
  ["Assistente Capo", "Assistenti"],
  ["Assistente", "Assistenti"],
  ["Agente Scelto", "Agenti"],
  ["Agente", "Agenti"],
  ["Agente in Prova", "Agenti"],
  ["Allievo Agente", "Allievi Agenti"],
];

const pulisci = (v) => String(v ?? "").replace(/\s+/g, " ").trim();
const soloCifre = (v) => String(v ?? "").replace(/\D/g, "");
const canone = (s) => String(s || "").toLowerCase().replace(/[^a-z]/g, "");
// stesso grado scritto in modo diverso nelle due schede: non è un cambio
const ALIAS = { allievoviceispettore: "allievoispettore", allievovicecommissario: "allievocommissario", allievovicesovrintendente: "allievosovrintendente", dirigentegeneraledips: "dirigentegenerale" };
const chiaveGrado = (g) => ALIAS[canone(g)] || canone(g);
const POSTO = new Map(GRADI.map(([g], i) => [canone(g), i]));
const posto = (g) => POSTO.get(chiaveGrado(g)) ?? Infinity;

const ENTITA = { amp: "&", lt: "<", gt: ">", quot: '"', nbsp: " " };
const testoCella = (h) =>
  pulisci(
    h
      .replace(/<[^>]*>/g, "")
      .replace(/&(?:#(\d+)|#x([0-9a-f]+)|(\w+));/gi, (t, d, x, n) => (d ? String.fromCodePoint(+d) : x ? String.fromCodePoint(parseInt(x, 16)) : ENTITA[n] ?? t))
  );
const numero = (attr, nome) => {
  const m = attr.match(new RegExp(nome + '="(\\d+)"'));
  return m ? +m[1] : 1;
};

// Scheda in HTML -> righe { n, celle: { colonna: testo }, larga, classe } rispettando le celle unite.
export function leggiScheda(html) {
  const sfondi = new Map();
  for (const m of html.matchAll(/\.(s\d+)\s*\{([^}]*)\}/g)) {
    const c = /background-color:\s*(#[0-9a-f]{6})/i.exec(m[2]);
    if (c) sfondi.set(m[1], c[1]);
  }
  const righe = [];
  const occupate = []; // per colonna: fino a che riga arriva una cella unita
  for (const tr of html.split(/<tr[^>]*>/).slice(1)) {
    const testa = /<th id="\d+R(\d+)"/.exec(tr);
    if (!testa) continue;
    const n = +testa[1] + 1;
    const riga = { n, celle: {}, separatore: false, sfondo: "" };
    let c = 0;
    for (const m of tr.matchAll(/<td([^>]*)>([\s\S]*?)<\/td>/g)) {
      while (occupate[c] >= n) c++;
      const cs = numero(m[1], "colspan");
      const rs = numero(m[1], "rowspan");
      riga.celle[c] = testoCella(m[2]);
      if (cs >= 11) riga.separatore = true;
      if (c === 0) riga.sfondo = sfondi.get(/class="(s\d+)/.exec(m[1])?.[1]) || "";
      for (let k = 0; k < cs; k++) occupate[c + k] = n + rs - 1;
      c += cs;
    }
    righe.push(riga);
  }
  return righe;
}

// Persone della Gerarchia, ognuna una volta sola: se sta in due riquadri vale il più alto.
export function leggiGerarchia(righe) {
  const riquadri = [];
  let aperto = null;
  for (const r of righe) {
    if (r.n < PRIMA_RIGA) continue;
    if (r.separatore) aperto = null;
    else {
      if (!aperto) riquadri.push((aperto = []));
      aperto.push(r);
    }
  }
  if (riquadri.length !== GRADI.length) throw new Error(`nella Gerarchia ci sono ${riquadri.length} riquadri invece di ${GRADI.length}: foglio cambiato, non applico`);
  const out = [];
  const visti = new Set();
  const doppi = [];
  riquadri.forEach((rr, i) => {
    const [grado, blocco] = GRADI[i];
    for (const { n, celle } of rr) {
      const nome = pulisci(celle[5]);
      if (!nome) continue;
      const id = soloCifre(celle[9]);
      const discordId = id.length >= 17 ? id : "";
      const chiave = discordId || `riga-${n}`;
      if (visti.has(chiave)) {
        doppi.push(`${nome} (${grado}, riga ${n})`);
        continue;
      }
      visti.add(chiave);
      out.push({ chiave, riga: n, nome, giorno: pulisci(celle[7]) || "//", incarico: pulisci(celle[11]), discordId, grado, blocco });
    }
  });
  return { persone: out, doppi };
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

// Una riga per ID Discord: chi ha due matricole tiene quella non licenziata, poi la più recente.
export function leggiMatricole(righe) {
  const out = new Map();
  for (const { celle, sfondo } of righe) {
    const matricola = pulisci(celle[4]);
    const id = soloCifre(celle[8]);
    const nome = pulisci(celle[0]);
    if (!/^PDS\s*-\s*\d+$/i.test(matricola) || id.length < 17 || !nome) continue;
    const p = { id, nome, matricola, qualifica: pulisci(celle[6]), rosso: sfondoRosso(sfondo) };
    const prima = out.get(id);
    if (prima && p.rosso && !prima.rosso) continue;
    out.set(id, p);
  }
  return [...out.values()];
}

// Il grado di ognuno: il più alto fra il riquadro della Gerarchia e la scheda delle matricole
// (dopo una promozione può capitare che sia aggiornata solo una delle due).
export function gradiFinali(persone, personale) {
  const perId = new Map(persone.filter((p) => p.discordId).map((p) => [p.discordId, p]));
  const conMatricola = new Set(personale.map((p) => p.id));
  // stessa persona con un altro account Discord nelle due schede: si riconosce dal nome, se è unico
  const quanti = (lista, nome) => lista.filter((x) => canone(x.nome) === canone(nome)).length;
  const perNome = (p) => {
    const q = persone.filter((x) => canone(x.nome) === canone(p.nome) && !conMatricola.has(x.discordId));
    return q.length === 1 && quanti(personale, p.nome) === 1 ? q[0] : null;
  };
  return personale.map((p) => {
    const g = (perId.get(p.id) || (p.rosso ? null : perNome(p)))?.grado;
    return { ...p, qualifica: g && (posto(g) < posto(p.qualifica) || posto(p.qualifica) === Infinity) ? g : p.qualifica };
  });
}

// Applica le due schede al database, scrivendo solo quello che cambia. Restituisce un riepilogo.
export async function applicaFoglio(env, htmlGerarchia, htmlMatricole) {
  const { persone, doppi } = leggiGerarchia(leggiScheda(htmlGerarchia));
  const personale = gradiFinali(persone, leggiMatricole(leggiScheda(htmlMatricole)));
  // se il foglio è vuoto o cambiato non si tocca niente
  if (persone.length < 20) throw new Error(`solo ${persone.length} persone nella Gerarchia: foglio vuoto o cambiato`);
  if (personale.length < 20) throw new Error(`solo ${personale.length} persone nelle matricole: foglio vuoto o cambiato`);

  const ora = Date.now();
  const syncedAt = { __ts: ora };
  const upsert = env.DB.prepare(
    "INSERT INTO docs(col,id,data,ver,created_at,updated_at) VALUES(?,?,?,1,?,?) ON CONFLICT(col,id) DO UPDATE SET data=excluded.data, ver=docs.ver+1, updated_at=excluded.updated_at"
  );
  const stmts = [];
  const salva = (col, id, doc) => stmts.push(upsert.bind(col, id, JSON.stringify({ ...doc, syncedAt }), ora, ora));
  const uguali = (a, b, campi) => campi.every((k) => a[k] === b[k]);

  const attuali = { gerarchiaFoglio: new Map(), roster: new Map() };
  const rr = await env.DB.prepare("SELECT col, id, data FROM docs WHERE col IN ('gerarchiaFoglio','roster')").all();
  for (const r of rr.results || []) attuali[r.col].set(r.id, JSON.parse(r.data));

  // 1) Gerarchia: una riga per persona, chi non c'è più nel foglio si toglie
  const restano = new Set();
  for (const { chiave, ...doc } of persone) {
    restano.add(chiave);
    const prima = attuali.gerarchiaFoglio.get(chiave);
    if (!prima || !uguali(prima, doc, ["riga", "nome", "giorno", "incarico", "discordId", "grado", "blocco"])) salva("gerarchiaFoglio", chiave, doc);
  }
  const daTogliere = [...attuali.gerarchiaFoglio.keys()].filter((id) => !restano.has(id));
  for (const id of daTogliere) stmts.push(env.DB.prepare("DELETE FROM docs WHERE col='gerarchiaFoglio' AND id=?").bind(id));

  // 2) Personale: nome, matricola, grado e licenziato
  const esito = { gerarchia: persone.length, tolti: daTogliere.length, personale: personale.length, nuovi: 0, aggiornati: 0, disattivati: 0, daRiattivare: 0, doppi };
  for (const p of personale) {
    const prima = attuali.roster.get(p.id);
    // l'accesso si toglie da solo (sfondo rosso nel foglio) ma non si ridà da solo: lo fa il responsabile
    const doc = { nome: p.nome, matricola: p.matricola, qualifica: p.qualifica, disabled: Boolean(prima?.disabled) || p.rosso };
    if (prima?.disabled && !p.rosso) esito.daRiattivare++;
    if (prima && uguali({ ...prima, disabled: Boolean(prima.disabled) }, doc, ["nome", "matricola", "qualifica", "disabled"])) continue;
    esito[prima ? "aggiornati" : "nuovi"]++;
    if (doc.disabled && !prima?.disabled) esito.disattivati++;
    salva("roster", p.id, doc);
  }
  // freno di sicurezza: se il foglio fa disattivare troppe persone in una volta non si applica niente
  if (esito.disattivati > 10) throw new Error(`${esito.disattivati} persone da disattivare in un colpo solo: controllo manuale, non applico`);
  salva("meta", "gerarchiaFoglio", { count: persone.length });
  salva("meta", "rosterSync", esito);

  for (let i = 0; i < stmts.length; i += 90) await env.DB.batch(stmts.slice(i, i + 90));
  return { ok: true, ...esito };
}

async function scarica(gid) {
  const res = await fetch(`${FOGLIO}${gid}&t=${Date.now()}`);
  if (!res.ok) throw new Error(`il foglio Google risponde ${res.status}`);
  return res.text();
}

// Giro automatico (vedi [triggers] in wrangler.toml).
export async function sincronizza(env) {
  const [gerarchia, matricole] = await Promise.all([scarica(GID_GERARCHIA), scarica(GID_MATRICOLE)]);
  return applicaFoglio(env, gerarchia, matricole);
}
