import { TIERS } from "../../../lib/ranks.js";

// Segni sulla spallina: [segno, quanti, dettaglio]. Letti dalle immagini in public/assets/gradi.
const SEGNI = {
  "Agente": ["aquila", 0],
  "Agente Scelto": ["barra", 1],
  "Assistente": ["barra", 2],
  "Assistente Capo": ["barra", 3, "Solo le barre"],
  "Assistente Capo Coordinatore": ["barra", 3, "Anche un rombo vuoto"],
  "Vice Sovrintendente": ["rombo", 1],
  "Sovrintendente": ["rombo", 2],
  "Sovrintendente Capo": ["rombo", 3, "Solo i rombi"],
  "Sovrintendente Capo Coordinatore": ["rombo", 3, "Anche un pentagono vuoto"],
  "Vice Ispettore": ["pentagono", 1],
  "Ispettore": ["pentagono", 2],
  "Ispettore Capo": ["pentagono", 3],
  "Ispettore Superiore": ["stella", 1, "Una striscia"],
  "Sostituto Commissario": ["stella", 1, "Due strisce"],
  "Sostituto Commissario Coordinatore": ["stella", 1, "Due strisce bordate di rosso"],
  "Vice Commissario": ["stella", 2, "Solo l’aquila"],
  "Commissario": ["stella", 3, "Solo l’aquila"],
  "Commissario Capo": ["stella", 1, "Aquila nel cerchio"],
  "Vice Questore Aggiunto": ["stella", 2, "Aquila nel cerchio"],
  "Vice Questore": ["stella", 3, "Aquila nel cerchio"],
  "Primo Dirigente": ["stella", 4, "Aquila nel cerchio"],
  "Dirigente Superiore": ["stella", 1, "Aquila tra due fasce"],
  "Dirigente Generale di P.S.": ["stella", 2, "Aquila tra due fasce"],
};

// Testi già pubblicati nell'organigramma del sito (portal/lib/data.js, repo della-pds).
const TESTI = {
  "Agente": "Primo grado dopo l’accademia: pattugliamento, controlli di routine e primo contatto con la cittadinanza.",
  "Agente Scelto": "Maggiore autonomia operativa dopo i primi mesi di servizio sul campo.",
  "Assistente": "Coordina piccoli interventi e affianca le nuove reclute in servizio.",
  "Assistente Capo": "Responsabilità aggiuntive nella gestione delle pattuglie e dei turni.",
  "Sovrintendente": "Supervisiona un gruppo di agenti e riporta ai superiori di reparto.",
  "Ispettore": "Guida operazioni più complesse e coordina più reparti in interventi congiunti.",
  "Vice Commissario": "Gestisce un intero reparto e ne definisce le priorità operative.",
};

export const slug = (n) => n.toLowerCase().replace(/[^a-z]+/g, "-").replace(/^-|-$/g, "");

// Dal primo gradino al vertice.
export const RUOLI = [...TIERS].reverse().map((t) => ({ key: t.key, nome: t.name, gradi: [...t.ranks].reverse() }));
export const GRADI = RUOLI.flatMap((r, riga) =>
  r.gradi.map((nome, col) => {
    const s = SEGNI[nome];
    return { nome, ruolo: r.nome, riga, col, id: slug(nome), segno: s?.[0] || null, quanti: s?.[1] ?? 0, dettaglio: s?.[2] || null, testo: TESTI[nome] || null };
  })
).map((g, i) => ({ ...g, i }));
export const CON_INSEGNA = GRADI.filter((g) => g.segno);
