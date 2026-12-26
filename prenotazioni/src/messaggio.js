// Le prenotazioni della Questura: lettura delle risposte del modulo e messaggio Discord (Components V2).
export const SERVIZI = {
  colloquio: "Colloquio di Lavoro",
  "richiesta-armi": "Richiesta Licenza Armi",
  "rilascio-armi": "Rilascio Licenza Armi",
  denuncia: "Denuncia, Querela, Esposto",
  urp: "Sportello URP",
  questore: "Colloquio con il Questore"
};
export const STATI = { attesa: "In Attesa", confermata: "Confermata", rifiutata: "Rifiutata" };

const una = (s) => String(s ?? "").replace(/\s+/g, " ").trim();
// MARIO ROSSI -> Mario Rossi, d'angelo -> D'Angelo
export const nomeProprio = (s) => una(s).toLowerCase().replace(/(^|[\s'’-])(\p{L})/gu, (_, a, b) => a + b.toUpperCase());

function servizio(v) {
  if (/questore/i.test(v)) return "questore";
  if (/rilascio/i.test(v)) return "rilascio-armi";
  if (/arm/i.test(v)) return "richiesta-armi";
  if (/denun|querela|esposto/i.test(v)) return "denuncia";
  if (/colloquio/i.test(v)) return "colloquio";
  return "urp";
}

// Il modulo manda le date come 2026-12-28. Quello che non è una data vera resta com'è scritto.
export function dataEstesa(v, giorno = false) {
  const d = /^\d{4}-\d{2}-\d{2}$/.test(v) ? new Date(`${v}T12:00:00Z`) : null;
  if (!d || Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== v) return una(v);
  const t = new Intl.DateTimeFormat("it-IT", { timeZone: "UTC", day: "numeric", month: "long", year: "numeric", ...(giorno ? { weekday: "long" } : {}) }).format(d);
  return t.replace(/\p{L}+/gu, (p) => p[0].toUpperCase() + p.slice(1));
}

// Risposte del modulo -> prenotazione. Le domande si riconoscono dal titolo, l'ordine non conta.
export function daModulo(risposte) {
  const p = { servizio: "urp", nome: "", nascita: "", telefono: "", did: "", data: "", ora: "", note: "" };
  for (const r of Array.isArray(risposte) ? risposte : []) {
    const titolo = una(r?.titolo), v = String(r?.valore ?? "").trim().slice(0, 2000);
    if (!v) continue;
    if (/nome e cognome/i.test(titolo)) p.nome = una(v).slice(0, 120);
    else if (/nascita/i.test(titolo)) p.nascita = una(v).slice(0, 40);
    else if (/telefono/i.test(titolo)) p.telefono = una(v).slice(0, 80);
    else if (/id discord/i.test(titolo)) p.did = una(v).slice(0, 80);
    else if (/data della prenotazione/i.test(titolo)) p.data = una(v).slice(0, 40);
    else if (/fascia oraria/i.test(titolo)) p.ora = una(v).slice(0, 300);
    else if (/tipo di servizio/i.test(titolo)) p.servizio = servizio(v);
    else if (/dettagli|note/i.test(titolo)) p.note = v;
  }
  return p;
}

export const idValido = (did) => /^\d{17,20}$/.test(did);

// I testi arrivano dal modulo: niente grassetti rotti, citazioni, titoli o menzioni finte.
const pulito = (s, max = 300) => {
  const t = una(s);
  return (t.length > max ? `${t.slice(0, max - 1)}…` : t).replace(/([\\*_~`|>#[\]<])/g, "\\$1");
};
const testo = (content) => ({ type: 10, content });
const voci = (l) => testo(l.map(([k, v]) => `-# ${k}\n${v || "—"}`).join("\n"));
const forte = (v) => (v ? `**${v}**` : "");
const linea = { type: 14, divider: true, spacing: 1 };

export function creaMessaggio(p, { ruolo, inviata, versione }) {
  const immagini = [`fascia-${p.servizio}-${p.stato}`, `icona-${p.servizio}`];
  const media = (n) => ({ url: `attachment://${n}.png` });
  const chi = idValido(p.did) ? `  –  <@${p.did}>` : p.did ? `  –  ID ${pulito(p.did, 40)}` : "";
  return {
    immagini,
    flags: 1 << 15,
    components: [
      ...(ruolo ? [testo(`<@&${ruolo}>`)] : []),
      {
        type: 17,
        components: [
          { type: 12, items: [{ media: media(immagini[0]), description: `${SERVIZI[p.servizio]}: ${STATI[p.stato]}` }] },
          {
            type: 9,
            components: [voci([["Cittadino", `${forte(pulito(nomeProprio(p.nome))) || "—"}${chi}`], ["Data di Nascita", pulito(dataEstesa(p.nascita))], ["Numero di Telefono", pulito(p.telefono)]])],
            accessory: { type: 11, media: media(immagini[1]), description: SERVIZI[p.servizio] }
          },
          linea,
          voci([["Data della Prenotazione", forte(pulito(dataEstesa(p.data, true)))], ["Fascia Oraria", forte(pulito(p.ora))], ...(p.note ? [["Note", pulito(p.note, 1000)]] : [])]),
          linea,
          testo(`-# ${[p.stato !== "attesa" && `${STATI[p.stato]} da ${pulito(nomeProprio(p.val || "—"))}`, inviata, versione].filter(Boolean).join("  │  ")}`)
        ]
      }
    ]
  };
}
