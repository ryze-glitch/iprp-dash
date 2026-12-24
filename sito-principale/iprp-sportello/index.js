import { WorkerEntrypoint } from "cloudflare:workers";
var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// ../../portal/lib/forms.js
var TIPI_REATO = ["Furto", "Rapina", "Aggressione", "Truffa", "Altro"];
var TIPI_PDA = ["Difesa personale", "Uso sportivo", "Rinnovo"];
var UFFICI = [
  "Questore",
  "Vice Questore Vicario",
  "Dirigente Reparto Volanti",
  "Dirigente Squadra Investigativa",
  "Dirigente Nucleo Operativo Speciale",
  "Dirigente Polizia Stradale",
  "Dirigente URP"
];
var FASCE = ["Mattina (09:00\u201313:00)", "Pomeriggio (14:00\u201318:00)", "Sera (19:00\u201323:00)"];
var RE_NOME = /^[\p{L}][\p{L}' -]{1,39}$/u;
var RE_TEL = /^[0-9 +()-]{5,20}$/;
var RE_DOC = /^[A-Za-z0-9 -]{5,20}$/;
var anagrafica = [
  { name: "nome", label: "Nome (IC)", type: "text", required: true, pattern: RE_NOME, patternMsg: "Usa solo lettere (2\u201340 caratteri).", autoComplete: "given-name", width: "half", inline: true },
  { name: "cognome", label: "Cognome (IC)", type: "text", required: true, pattern: RE_NOME, patternMsg: "Usa solo lettere (2\u201340 caratteri).", autoComplete: "family-name", width: "half", inline: true },
  { name: "telefono", label: "Numero di telefono (IC)", type: "tel", required: true, pattern: RE_TEL, patternMsg: "Inserisci un numero valido (cifre, spazi, + ( ) -).", hint: "Il numero del tuo telefono in gioco.", autoComplete: "tel", width: "half", inline: true },
  { name: "documento", label: "Numero documento d'identit\xE0 (IC)", type: "text", required: true, pattern: RE_DOC, patternMsg: "Da 5 a 20 caratteri alfanumerici.", width: "half", inline: true }
];
var discordField = {
  name: "discord",
  label: "Discord (OOC) \u2014 facoltativo",
  type: "text",
  max: 40,
  hint: "Solo se vuoi essere ricontattato su Discord dallo staff.",
  width: "half",
  inline: true
};
var FORMS = {
  denuncia: {
    id: "denuncia",
    title: "Denuncia online",
    submitLabel: "Invia la denuncia",
    discord: { channel: "DENUNCE", title: "Nuova denuncia online", color: 11805464, description: "Denuncia presentata allo Sportello Telematico." },
    sections: [
      { title: "Dati del querelante", fields: [...anagrafica, discordField] },
      {
        title: "I fatti",
        fields: [
          { name: "reato", label: "Tipologia di reato", type: "select", options: TIPI_REATO, required: true, width: "half", inline: true },
          { name: "reato_altro", label: "Specifica il tipo di reato", type: "text", required: true, max: 80, showWhen: { field: "reato", equals: "Altro" }, width: "half", inline: true },
          { name: "luogo", label: "Luogo dei fatti", type: "text", required: true, min: 3, max: 120, placeholder: "es. Via del Corso, davanti alla banca", width: "half", inline: true },
          { name: "data_fatti", label: "Data e ora dei fatti", type: "datetime", required: true, noFuture: true, width: "half", inline: true },
          { name: "dinamica", label: "Dinamica dei fatti", type: "textarea", required: true, min: 50, max: 1500, rows: 6, hint: "Racconta in modo chiaro cosa \xE8 successo, in ordine cronologico (almeno 50 caratteri)." }
        ]
      },
      {
        title: "Testimoni e prove",
        fields: [
          { name: "testimoni", label: "Testimoni (facoltativo)", type: "textarea", max: 600, rows: 3, hint: "Nome IC ed eventuale contatto delle persone presenti." },
          { name: "prove", label: "Note aggiuntive e link alle prove (facoltativo)", type: "textarea", max: 800, rows: 3, hint: "Link a screenshot o clip (Imgur, YouTube, Discord\u2026)." }
        ]
      },
      {
        title: "Dichiarazioni",
        fields: [
          { name: "veridicita", label: "Dichiaro che i fatti esposti sono veritieri (in-character) e di aver letto il regolamento del server.", type: "checkbox", required: true, embed: false }
        ]
      }
    ]
  },
  pda: {
    id: "pda",
    title: "Porto d'armi (PDA)",
    submitLabel: "Invia la richiesta",
    discord: { channel: "PDA", title: "Richiesta Porto d'Armi", color: 1920913, description: "Richiesta presentata allo Sportello Telematico." },
    sections: [
      {
        title: "Tipo di richiesta",
        fields: [
          { name: "tipo", label: "Tipo di richiesta", type: "select", options: TIPI_PDA, required: true, width: "half", inline: true },
          { name: "numero_precedente", label: "Numero del PDA da rinnovare", type: "text", required: true, max: 20, showWhen: { field: "tipo", equals: "Rinnovo" }, width: "half", inline: true }
        ]
      },
      {
        title: "Dati anagrafici",
        fields: [
          anagrafica[0],
          anagrafica[1],
          { name: "nascita", label: "Data di nascita (IC)", type: "date", required: true, noFuture: true, minAge: 18, hint: "Serve la maggiore et\xE0 in-character (18+).", width: "half", inline: true },
          anagrafica[2],
          anagrafica[3],
          { name: "residenza", label: "Residenza (IC) \u2014 facoltativo", type: "text", max: 120, width: "half", inline: true },
          discordField
        ]
      },
      {
        title: "Motivazione",
        fields: [{ name: "motivazione", label: "Motivo della richiesta", type: "textarea", required: true, min: 30, max: 800, rows: 5, hint: "Spiega perch\xE9 ti serve il porto d\u2019armi (almeno 30 caratteri)." }]
      },
      {
        title: "Dichiarazioni",
        fields: [
          { name: "no_precedenti", label: "Dichiaro di non avere precedenti penali in-character.", type: "checkbox", required: true, embed: false },
          { name: "visita_medica", label: "Mi impegno a presentare in Questura il certificato di idoneit\xE0 psicofisica (visita medica) prima del rilascio.", type: "checkbox", required: true, embed: false }
        ]
      }
    ]
  },
  colloquio: {
    id: "colloquio",
    title: "Colloquio con i Dirigenti",
    submitLabel: "Richiedi il colloquio",
    discord: { channel: "COLLOQUI", title: "Richiesta di colloquio", color: 12950311, description: "Richiesta di appuntamento con la dirigenza." },
    sections: [
      { title: "Dati del richiedente", fields: [...anagrafica.slice(0, 3), discordField] },
      {
        title: "L'appuntamento",
        fields: [
          { name: "ufficio", label: "Con chi vuoi parlare", type: "select", options: UFFICI, required: true, width: "half", inline: true },
          { name: "data_preferita", label: "Data preferita", type: "date", required: true, minToday: true, width: "half", inline: true },
          { name: "fascia", label: "Fascia oraria", type: "select", options: FASCE, required: true, width: "half", inline: true },
          { name: "motivo", label: "Motivo del colloquio", type: "textarea", required: true, min: 20, max: 800, rows: 5 }
        ]
      }
    ]
  }
};
var FORM_IDS = Object.keys(FORMS);
function isVisible(field, values) {
  if (!field.showWhen)
    return true;
  return values[field.showWhen.field] === field.showWhen.equals;
}
__name(isVisible, "isVisible");
var DAY = 24 * 3600 * 1e3;
function toDate(v, type) {
  const d = new Date(type === "date" ? `${v}T12:00:00` : v);
  return Number.isNaN(d.getTime()) ? null : d;
}
__name(toDate, "toDate");
function sanitize(value, max = 4096) {
  return String(value ?? "").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").replace(/\r\n/g, "\n").replace(/\n{3,}/g, "\n\n").replace(/@(everyone|here)/gi, "@\u200B$1").replace(/<@/g, "<\u200B@").trim().slice(0, max);
}
__name(sanitize, "sanitize");
function validateField(field, raw, values) {
  if (!isVisible(field, values))
    return null;
  if (field.type === "checkbox") {
    return field.required && raw !== true ? "Devi accettare questa dichiarazione per proseguire." : null;
  }
  const v = sanitize(raw, (field.max || 200) + 50);
  if (!v)
    return field.required ? "Campo obbligatorio." : null;
  if (field.min && v.length < field.min)
    return `Inserisci almeno ${field.min} caratteri (ora ${v.length}).`;
  if (field.max && v.length > field.max)
    return `Massimo ${field.max} caratteri.`;
  if (field.pattern && !field.pattern.test(v))
    return field.patternMsg || "Formato non valido.";
  if (field.type === "select" && !field.options.includes(v))
    return "Seleziona una voce dell\u2019elenco.";
  if (field.type === "date" || field.type === "datetime") {
    const d = toDate(v, field.type);
    if (!d)
      return "Data non valida.";
    if (field.noFuture && d.getTime() > Date.now() + DAY)
      return "La data non pu\xF2 essere nel futuro.";
    if (field.minToday && d.getTime() < Date.now() - DAY)
      return "Scegli una data da oggi in poi.";
    if (field.minAge) {
      const limit = /* @__PURE__ */ new Date();
      limit.setFullYear(limit.getFullYear() - field.minAge);
      if (d.getTime() > limit.getTime() + DAY)
        return `Serve un\u2019et\xE0 minima di ${field.minAge} anni (IC).`;
    }
  }
  return null;
}
__name(validateField, "validateField");
function validate(formId, values) {
  const form = FORMS[formId];
  const errors = {};
  const clean = {};
  if (!form)
    return { errors: { _form: "Modulo sconosciuto." }, clean };
  for (const section of form.sections) {
    for (const field of section.fields) {
      if (!isVisible(field, values))
        continue;
      const err2 = validateField(field, values[field.name], values);
      if (err2)
        errors[field.name] = err2;
      clean[field.name] = field.type === "checkbox" ? values[field.name] === true : sanitize(values[field.name], field.max || 200);
    }
  }
  return { errors, clean };
}
__name(validate, "validate");
var CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

// ../../portal/lib/formazione.js
var GRADI = [
  "Agente",
  "Agente Scelto",
  "Assistente",
  "Assistente Capo",
  "Sovrintendente",
  "Ispettore",
  "Vice Commissario",
  "Questore"
];
var RUOLI = ["allievo", "istruttore", "admin"];
var STATI_PRATICA_LABEL = {
  richiesta: "Richiesta",
  programmata: "Programmata",
  in_valutazione: "In valutazione",
  superata: "Superata",
  da_ripetere: "Da ripetere"
};
var LIVELLI = {
  non_svolto: { label: "Non svolto", punti: 0 },
  parziale: { label: "Parziale", punti: 1 },
  corretto: { label: "Corretto", punti: 2 }
};
var QUIZ_DEFAULT = { soglia: 70, domande: 5, maxTentativi: 3, attesaMinuti: 30, durataMinuti: 30 };
function gradoIndex(grado) {
  const i = GRADI.indexOf(String(grado || ""));
  return i;
}
__name(gradoIndex, "gradoIndex");

// src/formazione/ruoli.js
function ruoloDi(profilo) {
  const r = profilo && profilo.ruolo;
  return RUOLI.includes(r) ? r : "allievo";
}
__name(ruoloDi, "ruoloDi");
var PERMESSI = {
  allievo: ["studia"],
  istruttore: ["studia", "valuta"],
  admin: ["studia", "valuta", "amministra"]
};
function puo(ruolo, azione) {
  return (PERMESSI[ruolo] || []).includes(azione);
}
__name(puo, "puo");
function ePerAllievi(profilo) {
  const testo = `${profilo && profilo.qualifica || ""} ${profilo && profilo.grado || ""}`;
  return /\ballievo\b/i.test(testo);
}
__name(ePerAllievi, "ePerAllievi");
function accedeSisfor(profilo, ruolo) {
  return ruolo === "admin" || ruolo === "istruttore" || ePerAllievi(profilo);
}
__name(accedeSisfor, "accedeSisfor");

// src/formazione/quiz.js
function configQuiz(modulo) {
  const q = modulo && modulo.quiz || {};
  const num = /* @__PURE__ */ __name((v, d, min, max) => Number.isFinite(Number(v)) && Number(v) >= min && Number(v) <= max ? Math.floor(Number(v)) : d, "num");
  return {
    soglia: num(q.soglia, QUIZ_DEFAULT.soglia, 1, 100),
    domande: num(q.domande, QUIZ_DEFAULT.domande, 1, 100),
    maxTentativi: num(q.maxTentativi, QUIZ_DEFAULT.maxTentativi, 1, 50),
    attesaMinuti: num(q.attesaMinuti, QUIZ_DEFAULT.attesaMinuti, 0, 10080),
    durataMinuti: num(q.durataMinuti, QUIZ_DEFAULT.durataMinuti, 1, 240)
  };
}
__name(configQuiz, "configQuiz");
function mescola(lista, rng = Math.random) {
  const a = lista.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
__name(mescola, "mescola");
function estrai(pool, n, rng = Math.random) {
  return mescola(pool, rng).slice(0, Math.min(n, pool.length));
}
__name(estrai, "estrai");
function perIlBrowser(domanda, rng = Math.random) {
  return {
    id: domanda.id,
    tipo: domanda.tipo || "standard",
    testo: domanda.testo,
    opzioni: mescola(domanda.opzioni, rng).map((o) => ({ id: o.id, testo: o.testo }))
  };
}
__name(perIlBrowser, "perIlBrowser");
function puoTentare(tentativi, cfg, ora) {
  const conclusi = tentativi.filter((t) => t.consegnatoIl || t.scaduto);
  const usati = tentativi.length;
  if (tentativi.some((t) => t.esito === "superato"))
    return { ok: false, motivo: "gia_superato" };
  if (usati >= cfg.maxTentativi)
    return { ok: false, motivo: "tentativi_esauriti" };
  const aperto = tentativi.find((t) => !t.consegnatoIl && !t.scaduto && ora < t.scadeIl);
  if (aperto)
    return { ok: true, riprendi: aperto };
  const ultimo = conclusi.sort((a, b) => b.consegnatoIl - a.consegnatoIl)[0];
  if (ultimo && cfg.attesaMinuti > 0) {
    const fine = ultimo.consegnatoIl + cfg.attesaMinuti * 6e4;
    if (ora < fine)
      return { ok: false, motivo: "attesa", riprovaTra: Math.ceil((fine - ora) / 1e3) };
  }
  return { ok: true };
}
__name(puoTentare, "puoTentare");
function correggi(domande, risposte, soglia) {
  let giuste = 0;
  const errori = [];
  for (const d of domande) {
    const scelta = risposte && Object.prototype.hasOwnProperty.call(risposte, d.id) ? risposte[d.id] : null;
    if (scelta === d.corretta) {
      giuste++;
    } else {
      const giusta = d.opzioni.find((o) => o.id === d.corretta);
      const data = d.opzioni.find((o) => o.id === scelta);
      errori.push({
        domandaId: d.id,
        testo: d.testo,
        scelta: data ? data.testo : null,
        corretta: giusta ? giusta.testo : null,
        spiegazione: d.spiegazione || ""
      });
    }
  }
  const totale = domande.length;
  const punteggio = totale ? Math.round(giuste / totale * 100) : 0;
  return { giuste, totale, punteggio, esito: punteggio >= soglia ? "superato" : "non_superato", errori };
}
__name(correggi, "correggi");

// src/formazione/percorso.js
function statoModuli(moduli, progressi) {
  const letti = new Set(progressi && progressi.moduliLetti || []);
  const quiz = progressi && progressi.quizSuperati || {};
  const ordinati = moduli.slice().sort((a, b) => a.ordine - b.ordine);
  let precedenteCompleto = true;
  return ordinati.map((m) => {
    const letto = letti.has(m.id);
    const superato = !!quiz[m.id];
    const sbloccato = precedenteCompleto;
    const completo = letto && superato;
    const stato = !sbloccato ? "bloccato" : completo ? "completato" : "in_corso";
    const out = { id: m.id, ordine: m.ordine, titolo: m.titolo, stato, letto, quizSbloccato: sbloccato && letto, quizSuperato: superato, punteggio: superato ? quiz[m.id].punteggio : null };
    precedenteCompleto = precedenteCompleto && completo;
    return out;
  });
}
__name(statoModuli, "statoModuli");
function tuttiIQuizSuperati(moduli, progressi) {
  const quiz = progressi && progressi.quizSuperati || {};
  return moduli.length > 0 && moduli.every((m) => !!quiz[m.id]);
}
__name(tuttiIQuizSuperati, "tuttiIQuizSuperati");
function praticaSbloccata(moduli, progressi) {
  return tuttiIQuizSuperati(moduli, progressi);
}
__name(praticaSbloccata, "praticaSbloccata");
function corsoVisibile(corso, grado, abilitazioniOttenute, ruolo) {
  if (ruolo === "admin")
    return true;
  if (corso.pubblicato === false)
    return false;
  const min = corso.gradoMinimo ? gradoIndex(corso.gradoMinimo) : 0;
  if (min < 0)
    return false;
  if (gradoIndex(grado) < min)
    return false;
  const ok = new Set(abilitazioniOttenute || []);
  return (corso.richiede || []).every((id) => ok.has(id));
}
__name(corsoVisibile, "corsoVisibile");

// src/formazione/pratica.js
var ATTIVE = ["richiesta", "programmata", "in_valutazione"];
var praticaAttiva = /* @__PURE__ */ __name((p) => ATTIVE.includes(p.stato), "praticaAttiva");
var TRANSIZIONI = {
  programma: { da: ["richiesta"], a: "programmata" },
  assegna: { da: ["richiesta", "programmata"], a: "in_valutazione" },
  esito_superata: { da: ["in_valutazione"], a: "superata" },
  esito_da_ripetere: { da: ["in_valutazione"], a: "da_ripetere" }
};
function transizione(stato, azione) {
  const t = TRANSIZIONI[azione];
  if (!t || !t.da.includes(stato))
    return null;
  return t.a;
}
__name(transizione, "transizione");
function valuta(griglia, valutazioni) {
  const per = new Map((valutazioni || []).map((v) => [v.criterioId, v.livello]));
  const righe = [];
  let punti = 0;
  let max = 0;
  for (const c of griglia) {
    const livello = per.get(c.id);
    if (!LIVELLI[livello])
      return { errore: `Livello mancante o non valido per \xAB${c.titolo}\xBB.` };
    righe.push({ criterioId: c.id, livello });
    punti += LIVELLI[livello].punti;
    max += 2;
  }
  return { righe, punti, max, percentuale: max ? Math.round(punti / max * 100) : 0 };
}
__name(valuta, "valuta");
function scadenzaAbilitazione(corso, ora) {
  const mesi = corso.abilitazione && Number(corso.abilitazione.scadenzaMesi);
  if (!mesi || mesi <= 0)
    return null;
  const d = new Date(ora);
  d.setUTCMonth(d.getUTCMonth() + mesi);
  return d.getTime();
}
__name(scadenzaAbilitazione, "scadenzaAbilitazione");

// src/formazione/validazione.js
var ID_RE = /^[a-z0-9][a-z0-9-]{0,40}$/;
var txt = /* @__PURE__ */ __name((v, max) => typeof v === "string" && v.trim().length > 0 && v.length <= max, "txt");
var strip = /* @__PURE__ */ __name((s) => String(s).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, ""), "strip");
function validaCorso(b, id) {
  if (!b || typeof b !== "object")
    return { errore: "Corso non valido." };
  if (!ID_RE.test(id))
    return { errore: "Identificativo del corso non valido (minuscole, numeri e trattini)." };
  if (!txt(b.titolo, 120))
    return { errore: "Titolo mancante o troppo lungo." };
  if (b.descrizione !== void 0 && (typeof b.descrizione !== "string" || b.descrizione.length > 1e3))
    return { errore: "Descrizione troppo lunga." };
  if (!GRADI.includes(b.gradoMinimo))
    return { errore: "Grado minimo non valido." };
  const richiede = Array.isArray(b.richiede) ? b.richiede : [];
  if (richiede.some((r) => !ID_RE.test(r)) || richiede.length > 20)
    return { errore: "Abilitazioni richieste non valide." };
  const griglia = Array.isArray(b.griglia) ? b.griglia : [];
  if (griglia.length > 30)
    return { errore: "Troppi criteri nella griglia." };
  const visti = /* @__PURE__ */ new Set();
  for (const c of griglia) {
    if (!c || !ID_RE.test(c.id) || visti.has(c.id) || !txt(c.titolo, 140) || c.descrizione !== void 0 && String(c.descrizione).length > 400)
      return { errore: "Criterio della griglia non valido." };
    visti.add(c.id);
  }
  const ab = b.abilitazione || {};
  if (!txt(ab.nome || b.titolo, 120))
    return { errore: "Nome dell\u2019abilitazione non valido." };
  const mesi = ab.scadenzaMesi === void 0 || ab.scadenzaMesi === null ? 0 : Number(ab.scadenzaMesi);
  if (!Number.isInteger(mesi) || mesi < 0 || mesi > 120)
    return { errore: "Scadenza dell\u2019abilitazione non valida." };
  return {
    dati: {
      titolo: strip(b.titolo.trim()),
      descrizione: strip(b.descrizione || ""),
      gradoMinimo: b.gradoMinimo,
      richiede,
      pubblicato: b.pubblicato !== false,
      abilitazione: { nome: strip((ab.nome || b.titolo).trim()), scadenzaMesi: mesi },
      griglia: griglia.map((c) => ({ id: c.id, titolo: strip(c.titolo.trim()), descrizione: strip(c.descrizione || "") }))
    }
  };
}
__name(validaCorso, "validaCorso");
var BLOCCHI = ["testo", "immagine", "video"];
var YT_RE = /^https:\/\/(www\.youtube\.com\/watch\?v=|youtu\.be\/|www\.youtube-nocookie\.com\/embed\/)[\w-]{6,20}([&?][\w=&%-]*)?$/;
function validaModulo(b, cid, mid) {
  if (!ID_RE.test(cid) || !ID_RE.test(mid))
    return { errore: "Identificativi non validi." };
  if (!b || !txt(b.titolo, 120))
    return { errore: "Titolo del modulo mancante o troppo lungo." };
  const ordine = Number(b.ordine);
  if (!Number.isInteger(ordine) || ordine < 1 || ordine > 99)
    return { errore: "Ordine non valido (1-99)." };
  const blocchi = Array.isArray(b.blocchi) ? b.blocchi : [];
  if (blocchi.length > 60)
    return { errore: "Troppi blocchi di contenuto." };
  const out = [];
  for (const x of blocchi) {
    if (!x || !BLOCCHI.includes(x.tipo))
      return { errore: "Tipo di blocco non valido." };
    if (x.tipo === "testo") {
      if (!txt(x.testo, 6e3))
        return { errore: "Blocco di testo vuoto o troppo lungo." };
      out.push({ tipo: "testo", testo: strip(x.testo) });
    } else if (x.tipo === "immagine") {
      if (typeof x.src !== "string" || !/^\/assets\/[\w./-]{1,120}$/.test(x.src) || x.src.includes(".."))
        return { errore: "Le immagini devono stare in /assets/." };
      out.push({ tipo: "immagine", src: x.src, alt: strip(String(x.alt || "").slice(0, 200)) });
    } else {
      if (typeof x.url !== "string" || !YT_RE.test(x.url))
        return { errore: "Il video deve essere un link YouTube." };
      out.push({ tipo: "video", url: x.url, titolo: strip(String(x.titolo || "").slice(0, 120)) });
    }
  }
  const q = b.quiz || {};
  return { dati: { corsoId: cid, id: mid, titolo: strip(b.titolo.trim()), ordine, blocchi: out, quiz: { soglia: q.soglia, domande: q.domande, maxTentativi: q.maxTentativi, attesaMinuti: q.attesaMinuti, durataMinuti: q.durataMinuti } } };
}
__name(validaModulo, "validaModulo");
function validaDomanda(b, cid, mid, did) {
  if (!ID_RE.test(cid) || !ID_RE.test(mid) || !ID_RE.test(did))
    return { errore: "Identificativi non validi." };
  if (!b || !txt(b.testo, 600))
    return { errore: "Testo della domanda mancante o troppo lungo." };
  const opzioni = Array.isArray(b.opzioni) ? b.opzioni : [];
  if (opzioni.length < 2 || opzioni.length > 6)
    return { errore: "Servono da 2 a 6 opzioni." };
  const ids = /* @__PURE__ */ new Set();
  for (const o of opzioni) {
    if (!o || !/^[a-f0-9a-z]{1,3}$/.test(String(o.id)) || ids.has(o.id) || !txt(o.testo, 300))
      return { errore: "Opzione non valida." };
    ids.add(o.id);
  }
  if (!ids.has(b.corretta))
    return { errore: "La risposta corretta deve essere una delle opzioni." };
  if (b.tipo !== void 0 && !["standard", "situazionale"].includes(b.tipo))
    return { errore: "Tipo di domanda non valido." };
  return {
    dati: {
      corsoId: cid,
      moduloId: mid,
      id: did,
      tipo: b.tipo || "standard",
      testo: strip(b.testo.trim()),
      opzioni: opzioni.map((o) => ({ id: String(o.id), testo: strip(o.testo.trim()) })),
      corretta: b.corretta,
      spiegazione: strip(String(b.spiegazione || "").slice(0, 800))
    }
  };
}
__name(validaDomanda, "validaDomanda");

// src/formazione/api.js
var MAX_BODY = 64 * 1024;
function risposta(body, status, cors) {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...cors } });
}
__name(risposta, "risposta");
var err = /* @__PURE__ */ __name((msg, status, cors, extra = {}) => risposta({ error: msg, ...extra }, status, cors), "err");
var pulisci = /* @__PURE__ */ __name((s, max) => String(s || "").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, " ").slice(0, max), "pulisci");
var idRandom = /* @__PURE__ */ __name(() => Array.from(crypto.getRandomValues(new Uint8Array(10)), (b) => b.toString(16).padStart(2, "0")).join(""), "idRandom");
async function leggiJson(request) {
  const raw = await request.text();
  if (raw.length > MAX_BODY)
    return { errore: "Richiesta troppo grande.", status: 413 };
  if (!raw)
    return { dati: {} };
  try {
    const dati = JSON.parse(raw);
    if (!dati || typeof dati !== "object" || Array.isArray(dati))
      throw new Error("forma");
    return { dati };
  } catch (e) {
    return { errore: "Formato non valido.", status: 400 };
  }
}
__name(leggiJson, "leggiJson");
async function abilitazioniValide(store, allievoId, ora) {
  const lista = await store.list("abilitazioni", { allievoId });
  return lista.filter((a) => !a.scadeIl || a.scadeIl > ora);
}
__name(abilitazioniValide, "abilitazioniValide");
async function caricaCorso(store, cid) {
  const corso = await store.get("corsi", cid);
  if (!corso)
    return null;
  const moduli = (await store.list("moduli", { corsoId: cid })).sort((a, b) => a.ordine - b.ordine);
  return { corso, moduli };
}
__name(caricaCorso, "caricaCorso");
async function progressiDi(store, allievoId, cid) {
  return await store.get("progressi", `${allievoId}__${cid}`) || { allievoId, corsoId: cid, moduliLetti: [], quizSuperati: {} };
}
__name(progressiDi, "progressiDi");
function fase(moduli, progressi, abilitato) {
  if (abilitato)
    return 4;
  const letti = new Set(progressi.moduliLetti || []);
  if (!moduli.length || !moduli.every((m) => letti.has(m.id)))
    return 1;
  return tuttiIQuizSuperati(moduli, progressi) ? 3 : 2;
}
__name(fase, "fase");
async function nomeAllievo(store, id) {
  const p = await store.get("agenti", id);
  return p ? { id, nome: p.nome || "", cognome: p.cognome || "", grado: p.grado || "" } : { id, nome: "", cognome: "", grado: "" };
}
__name(nomeAllievo, "nomeAllievo");
async function gestisci(request, env, { cors, url, verify, store, now = Date.now, rng = Math.random }) {
  if (!store)
    return err("Portale di formazione non configurato: manca il database.", 503, cors);
  const path = url.pathname.replace(/^\/formazione/, "") || "/";
  const m = request.method;
  const auth = request.headers.get("Authorization") || "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7) : "";
  let claims = null;
  try {
    claims = await verify(token);
  } catch (e) {
    return err("Verifica non riuscita.", 502, cors);
  }
  if (!claims)
    return err("Non autorizzato.", 401, cors);
  const uid = claims.sub.startsWith("discord:") ? claims.sub.slice(8) : "";
  if (!/^\d{5,25}$/.test(uid))
    return err("Non autorizzato.", 403, cors);
  const superAdmin = String(env.ADMIN_DISCORD_IDS || "").split(/[\s,;]+/).filter(Boolean).includes(uid);
  let profilo = await store.get("agenti", uid);
  if (!profilo && !superAdmin)
    return err("Non autorizzato.", 403, cors);
  if (!profilo) {
    profilo = { nome: "", cognome: "", grado: GRADI[GRADI.length - 1], ruolo: "admin" };
    await store.set("agenti", uid, profilo);
  }
  const ruolo = superAdmin ? "admin" : ruoloDi(profilo);
  const io = { id: uid, nome: profilo.nome || "", cognome: profilo.cognome || "", grado: profilo.grado || "", qualifica: profilo.qualifica || "", matricola: profilo.matricola || "", ruolo };
  const ora = now();
  const richiedi = /* @__PURE__ */ __name((azione) => puo(ruolo, azione) ? null : err("Permesso negato.", 403, cors), "richiedi");
  const sisfor = accedeSisfor(profilo, ruolo);
  io.sisfor = sisfor;
  let r;
  let body = {};
  if (m === "POST" || m === "PUT") {
    const l = await leggiJson(request);
    if (l.errore)
      return err(l.errore, l.status, cors);
    body = l.dati;
  }
  if (path === "/me" && m === "GET")
    return risposta({ me: io }, 200, cors);
  if (!sisfor)
    return err("Il SISFOR \xE8 riservato agli Allievi Agenti.", 403, cors);
  if (path === "/config" && m === "GET")
    return risposta({ gradi: GRADI, statiPratica: STATI_PRATICA_LABEL, livelli: Object.fromEntries(Object.entries(LIVELLI).map(([k, v]) => [k, v.label])), quiz: QUIZ_DEFAULT }, 200, cors);
  if (path === "/corsi" && m === "GET") {
    const abil = await abilitazioniValide(store, uid, ora);
    const ottenute = abil.map((a) => a.corsoId);
    const corsi = await store.list("corsi");
    const out = [];
    for (const corso of corsi) {
      if (!corsoVisibile(corso, io.grado, ottenute, ruolo))
        continue;
      const cm = await caricaCorso(store, corso.id);
      const pr = await progressiDi(store, uid, corso.id);
      const abilitato = ottenute.includes(corso.id);
      const f = fase(cm.moduli, pr, abilitato);
      const pratiche = (await store.list("pratiche-formazione", { allievoId: uid, corsoId: corso.id })).sort((a, b) => b.richiestaIl - a.richiestaIl);
      const attiva = pratiche.find(praticaAttiva);
      let stato = "non_iniziato";
      if (abilitato)
        stato = "completato";
      else if (attiva)
        stato = "pratica_in_corso";
      else if (praticaSbloccata(cm.moduli, pr))
        stato = "pratica_da_prenotare";
      else if ((pr.moduliLetti || []).length)
        stato = "in_corso";
      out.push({ id: corso.id, titolo: corso.titolo, descrizione: corso.descrizione, gradoMinimo: corso.gradoMinimo, pubblicato: corso.pubblicato !== false, moduli: cm.moduli.length, fase: f, stato, letti: (pr.moduliLetti || []).length, quizSuperati: Object.keys(pr.quizSuperati || {}).length });
    }
    return risposta({ corsi: out }, 200, cors);
  }
  let mt = path.match(/^\/corsi\/([a-z0-9-]+)$/);
  if (mt && m === "GET") {
    const cm = await caricaCorso(store, mt[1]);
    const abil = await abilitazioniValide(store, uid, ora);
    if (!cm || !corsoVisibile(cm.corso, io.grado, abil.map((a) => a.corsoId), ruolo))
      return err("Corso non trovato.", 404, cors);
    const pr = await progressiDi(store, uid, cm.corso.id);
    const stati = statoModuli(cm.moduli, pr);
    const pratiche = (await store.list("pratiche-formazione", { allievoId: uid, corsoId: cm.corso.id })).sort((a, b) => b.richiestaIl - a.richiestaIl);
    const abilitazione = abil.find((a) => a.corsoId === cm.corso.id) || null;
    return risposta({
      corso: { id: cm.corso.id, titolo: cm.corso.titolo, descrizione: cm.corso.descrizione, gradoMinimo: cm.corso.gradoMinimo, abilitazione: cm.corso.abilitazione },
      moduli: stati.map((s) => ({ ...s, quiz: (({ soglia, domande, maxTentativi, attesaMinuti }) => ({ soglia, domande, maxTentativi, attesaMinuti }))(configQuiz(cm.moduli.find((x) => x.id === s.id))) })),
      pratica: { sbloccata: praticaSbloccata(cm.moduli, pr), attiva: pratiche.find(praticaAttiva) || null, ultima: pratiche[0] || null },
      abilitazione,
      fase: fase(cm.moduli, pr, !!abilitazione)
    }, 200, cors);
  }
  mt = path.match(/^\/corsi\/([a-z0-9-]+)\/moduli\/([a-z0-9-]+)$/);
  if (mt && m === "GET") {
    const cm = await caricaCorso(store, mt[1]);
    const abil = await abilitazioniValide(store, uid, ora);
    if (!cm || !corsoVisibile(cm.corso, io.grado, abil.map((a) => a.corsoId), ruolo))
      return err("Corso non trovato.", 404, cors);
    const pr = await progressiDi(store, uid, mt[1]);
    const stato = statoModuli(cm.moduli, pr).find((s) => s.id === mt[2]);
    if (!stato)
      return err("Modulo non trovato.", 404, cors);
    if (stato.stato === "bloccato")
      return err("Modulo bloccato: completa prima il precedente.", 403, cors);
    const modulo = cm.moduli.find((x) => x.id === mt[2]);
    const idx = cm.moduli.findIndex((x) => x.id === mt[2]);
    return risposta({ modulo: { id: modulo.id, titolo: modulo.titolo, ordine: modulo.ordine, blocchi: modulo.blocchi || [] }, stato, successivo: cm.moduli[idx + 1] ? cm.moduli[idx + 1].id : null }, 200, cors);
  }
  mt = path.match(/^\/corsi\/([a-z0-9-]+)\/moduli\/([a-z0-9-]+)\/letto$/);
  if (mt && m === "POST") {
    const cm = await caricaCorso(store, mt[1]);
    if (!cm)
      return err("Corso non trovato.", 404, cors);
    const pr = await progressiDi(store, uid, mt[1]);
    const stato = statoModuli(cm.moduli, pr).find((s) => s.id === mt[2]);
    if (!stato || stato.stato === "bloccato")
      return err("Modulo non disponibile.", 403, cors);
    if (!pr.moduliLetti.includes(mt[2]))
      pr.moduliLetti.push(mt[2]);
    await store.set("progressi", `${uid}__${mt[1]}`, pr);
    return risposta({ ok: true }, 200, cors);
  }
  mt = path.match(/^\/corsi\/([a-z0-9-]+)\/moduli\/([a-z0-9-]+)\/quiz$/);
  if (mt && m === "POST") {
    const cm = await caricaCorso(store, mt[1]);
    if (!cm)
      return err("Corso non trovato.", 404, cors);
    const modulo = cm.moduli.find((x) => x.id === mt[2]);
    const pr = await progressiDi(store, uid, mt[1]);
    const stato = statoModuli(cm.moduli, pr).find((s) => s.id === mt[2]);
    if (!modulo || !stato || !stato.quizSbloccato)
      return err("Quiz non disponibile: leggi prima il modulo.", 403, cors);
    const cfg = configQuiz(modulo);
    const tentativi = await store.list("tentativi", { allievoId: uid, corsoId: mt[1], moduloId: mt[2] });
    const via = puoTentare(tentativi, cfg, ora);
    if (!via.ok) {
      const msg = { gia_superato: "Quiz gi\xE0 superato.", tentativi_esauriti: "Tentativi esauriti: chiedi a un istruttore di riaprirlo.", attesa: "Devi attendere prima del prossimo tentativo." }[via.motivo];
      return err(msg, 429, cors, { motivo: via.motivo, riprovaTra: via.riprovaTra });
    }
    let tentativo = via.riprendi;
    let domande;
    if (tentativo) {
      domande = (await Promise.all(tentativo.domande.map((id) => store.get("domande", `${mt[1]}__${mt[2]}__${id}`)))).filter(Boolean);
    } else {
      const pool = await store.list("domande", { corsoId: mt[1], moduloId: mt[2] });
      if (pool.length < 1)
        return err("Il quiz non ha ancora domande.", 409, cors);
      domande = estrai(pool, cfg.domande, rng);
      const id = idRandom();
      tentativo = { id, allievoId: uid, corsoId: mt[1], moduloId: mt[2], domande: domande.map((d) => d.id), creatoIl: ora, scadeIl: ora + cfg.durataMinuti * 6e4, soglia: cfg.soglia };
      await store.set("tentativi", id, tentativo);
    }
    return risposta({ tentativo: { id: tentativo.id, scadeIl: tentativo.scadeIl, soglia: cfg.soglia, numero: tentativi.length + (via.riprendi ? 0 : 1), max: cfg.maxTentativi }, domande: domande.map((d) => perIlBrowser(d, rng)) }, 200, cors);
  }
  mt = path.match(/^\/quiz\/([a-f0-9]{20})\/consegna$/);
  if (mt && m === "POST") {
    const t = await store.get("tentativi", mt[1]);
    if (!t || t.allievoId !== uid)
      return err("Tentativo non trovato.", 404, cors);
    if (t.consegnatoIl)
      return err("Tentativo gi\xE0 consegnato.", 409, cors);
    const domande = (await Promise.all(t.domande.map((id) => store.get("domande", `${t.corsoId}__${t.moduloId}__${id}`)))).filter(Boolean);
    const scaduto = ora > t.scadeIl;
    const risposte = scaduto ? {} : body.risposte && typeof body.risposte === "object" ? body.risposte : {};
    const esito = correggi(domande, risposte, t.soglia);
    await store.set("tentativi", t.id, { ...t, consegnatoIl: ora, scaduto, punteggio: esito.punteggio, esito: esito.esito });
    if (esito.esito === "superato") {
      const pr = await progressiDi(store, uid, t.corsoId);
      pr.quizSuperati[t.moduloId] = { punteggio: esito.punteggio, data: ora };
      await store.set("progressi", `${uid}__${t.corsoId}`, pr);
    }
    return risposta({ punteggio: esito.punteggio, giuste: esito.giuste, totale: esito.totale, esito: esito.esito, soglia: t.soglia, scaduto, errori: esito.errori }, 200, cors);
  }
  mt = path.match(/^\/corsi\/([a-z0-9-]+)\/pratica$/);
  if (mt && m === "GET") {
    const cm = await caricaCorso(store, mt[1]);
    if (!cm)
      return err("Corso non trovato.", 404, cors);
    const pr = await progressiDi(store, uid, mt[1]);
    const sbloccata = praticaSbloccata(cm.moduli, pr);
    const sessioni = (await store.list("sessioni", { corsoId: mt[1] })).filter((s) => s.data > ora && (s.iscritti || []).length < s.posti).map((s) => ({ id: s.id, data: s.data, luogo: s.luogo, posti: s.posti - (s.iscritti || []).length })).sort((a, b) => a.data - b.data);
    return risposta({ sbloccata, sessioni, criteri: (cm.corso.griglia || []).map((c) => ({ id: c.id, titolo: c.titolo, descrizione: c.descrizione })) }, 200, cors);
  }
  if (mt && m === "POST") {
    const cm = await caricaCorso(store, mt[1]);
    if (!cm)
      return err("Corso non trovato.", 404, cors);
    const pr = await progressiDi(store, uid, mt[1]);
    if (!praticaSbloccata(cm.moduli, pr))
      return err("Devi prima superare tutti i quiz del corso.", 403, cors);
    const abil = await abilitazioniValide(store, uid, ora);
    if (abil.some((a) => a.corsoId === mt[1]))
      return err("Hai gi\xE0 questa abilitazione.", 409, cors);
    const esistenti = await store.list("pratiche-formazione", { allievoId: uid, corsoId: mt[1] });
    if (esistenti.some(praticaAttiva))
      return err("Hai gi\xE0 una pratica in corso per questo corso.", 409, cors);
    let sessione = null;
    if (body.sessioneId !== void 0) {
      if (typeof body.sessioneId !== "string" || !/^[a-f0-9]{20}$/.test(body.sessioneId))
        return err("Sessione non valida.", 422, cors);
      sessione = await store.get("sessioni", body.sessioneId);
      if (!sessione || sessione.corsoId !== mt[1] || sessione.data <= ora)
        return err("Sessione non disponibile.", 409, cors);
      if ((sessione.iscritti || []).length >= sessione.posti)
        return err("Sessione al completo.", 409, cors);
    }
    const id = idRandom();
    const pratica = { id, allievoId: uid, corsoId: mt[1], stato: sessione ? "programmata" : "richiesta", richiestaIl: ora, sessioneId: sessione ? sessione.id : null };
    await store.set("pratiche-formazione", id, pratica);
    if (sessione)
      await store.set("sessioni", sessione.id, { ...sessione, iscritti: [...sessione.iscritti || [], uid] });
    return risposta({ pratica }, 201, cors);
  }
  if (path === "/percorso" && m === "GET") {
    const abil = await store.list("abilitazioni", { allievoId: uid });
    const tentativi = (await store.list("tentativi", { allievoId: uid })).filter((t) => t.consegnatoIl).sort((a, b) => b.consegnatoIl - a.consegnatoIl).map((t) => ({ corsoId: t.corsoId, moduloId: t.moduloId, punteggio: t.punteggio, esito: t.esito, data: t.consegnatoIl }));
    const pratiche = (await store.list("pratiche-formazione", { allievoId: uid })).sort((a, b) => b.richiestaIl - a.richiestaIl).map((p) => ({ id: p.id, corsoId: p.corsoId, stato: p.stato, richiestaIl: p.richiestaIl, note: p.stato === "superata" || p.stato === "da_ripetere" ? p.note || "" : "", punteggio: p.percentuale ?? null }));
    return risposta({ abilitazioni: abil.map((a) => ({ ...a, scaduta: !!(a.scadeIl && a.scadeIl <= ora) })), tentativi, pratiche }, 200, cors);
  }
  if (path.startsWith("/istruttori/")) {
    if (r = richiedi("valuta"))
      return r;
    if (path === "/istruttori/coda" && m === "GET") {
      const tutte = await store.list("pratiche-formazione");
      const coda = tutte.filter(praticaAttiva).sort((a, b) => a.richiestaIl - b.richiestaIl);
      const out = [];
      for (const p of coda)
        out.push({ ...p, allievo: await nomeAllievo(store, p.allievoId) });
      return risposta({ coda: out }, 200, cors);
    }
    if (path === "/istruttori/allievi" && m === "GET") {
      const progressi = await store.list("progressi");
      const corsi = new Map((await store.list("corsi")).map((c) => [c.id, c]));
      const out = [];
      for (const p of progressi) {
        const cm = await caricaCorso(store, p.corsoId);
        if (!cm)
          continue;
        const abil = await store.get("abilitazioni", `${p.allievoId}__${p.corsoId}`);
        out.push({ allievo: await nomeAllievo(store, p.allievoId), corsoId: p.corsoId, corso: corsi.get(p.corsoId).titolo, moduli: cm.moduli.length, letti: (p.moduliLetti || []).length, quiz: Object.keys(p.quizSuperati || {}).length, fase: fase(cm.moduli, p, !!abil) });
      }
      return risposta({ allievi: out }, 200, cors);
    }
    mt = path.match(/^\/istruttori\/pratiche\/([a-f0-9]{20})\/(assegna|esito)$/);
    if (mt && m === "GET")
      return err("Metodo non consentito.", 405, cors);
    if (mt && m === "POST") {
      const p = await store.get("pratiche-formazione", mt[1]);
      if (!p)
        return err("Pratica non trovata.", 404, cors);
      if (mt[2] === "assegna") {
        const a = transizione(p.stato, "assegna");
        if (!a)
          return err("La pratica non \xE8 assegnabile in questo stato.", 409, cors);
        const nuova2 = { ...p, stato: a, assegnataA: uid, assegnataNome: `${io.nome} ${io.cognome}`.trim() };
        await store.set("pratiche-formazione", p.id, nuova2);
        return risposta({ pratica: nuova2 }, 200, cors);
      }
      if (p.stato !== "in_valutazione")
        return err("La pratica non \xE8 in valutazione.", 409, cors);
      if (p.assegnataA !== uid && ruolo !== "admin")
        return err("Solo l\u2019istruttore assegnato pu\xF2 inserire l\u2019esito.", 403, cors);
      if (!["superata", "da_ripetere"].includes(body.esito))
        return err("Esito non valido.", 422, cors);
      const corso = await store.get("corsi", p.corsoId);
      if (!corso)
        return err("Corso non trovato.", 404, cors);
      const v = valuta(corso.griglia || [], body.valutazioni);
      if (v.errore)
        return err(v.errore, 422, cors);
      const nuovoStato = transizione(p.stato, body.esito === "superata" ? "esito_superata" : "esito_da_ripetere");
      const nuova = { ...p, stato: nuovoStato, valutazione: v.righe, punti: v.punti, percentuale: v.percentuale, note: pulisci(body.note, 1500), valutatoIl: ora, valutatoDa: uid };
      await store.set("pratiche-formazione", p.id, nuova);
      if (nuovoStato === "superata") {
        await store.set("abilitazioni", `${p.allievoId}__${p.corsoId}`, { allievoId: p.allievoId, corsoId: p.corsoId, nome: corso.abilitazione && corso.abilitazione.nome || corso.titolo, ottenutaIl: ora, scadeIl: scadenzaAbilitazione(corso, ora), rilasciataDa: uid });
      }
      return risposta({ pratica: nuova }, 200, cors);
    }
    if (path === "/istruttori/sessioni" && m === "POST") {
      const corso = ID_RE.test(String(body.corsoId)) ? await store.get("corsi", body.corsoId) : null;
      const data = Number(body.data);
      const posti = Number(body.posti);
      if (!corso || !Number.isFinite(data) || data <= ora || !Number.isInteger(posti) || posti < 1 || posti > 50)
        return err("Sessione non valida.", 422, cors);
      const id = idRandom();
      const sessione = { id, corsoId: corso.id, data, posti, luogo: pulisci(body.luogo, 120), iscritti: [], creataDa: uid };
      await store.set("sessioni", id, sessione);
      return risposta({ sessione }, 201, cors);
    }
    if (path === "/istruttori/reset-tentativi" && m === "POST") {
      if (!/^\d{5,25}$/.test(String(body.allievoId)) || !ID_RE.test(String(body.corsoId)) || !ID_RE.test(String(body.moduloId)))
        return err("Dati non validi.", 422, cors);
      const lista = await store.list("tentativi", { allievoId: body.allievoId, corsoId: body.corsoId, moduloId: body.moduloId });
      for (const t of lista)
        await store.delete("tentativi", t.id);
      return risposta({ ok: true, rimossi: lista.length }, 200, cors);
    }
    return err("Risorsa non trovata.", 404, cors);
  }
  if (path.startsWith("/admin/")) {
    if (r = richiedi("amministra"))
      return r;
    if (path === "/admin/agenti" && m === "GET") {
      const agenti = (await store.list("agenti")).map((a) => ({ id: a.id, nome: a.nome || "", cognome: a.cognome || "", grado: a.grado || "", ruolo: ruoloDi(a), qualifica: a.qualifica || "", matricola: a.matricola || "", fonte: a.fonte || "manuale" }));
      agenti.sort((a, b) => `${a.cognome} ${a.nome}`.localeCompare(`${b.cognome} ${b.nome}`, "it"));
      return risposta({ agenti, sync: await store.get("meta", "sync-fogli") }, 200, cors);
    }
    mt = path.match(/^\/admin\/agenti\/(\d{5,25})$/);
    if (mt && m === "PUT") {
      const nome = pulisci(body.nome, 40).trim();
      const cognome = pulisci(body.cognome, 40).trim();
      if (!nome || !cognome || !GRADI.includes(body.grado) || !RUOLI.includes(body.ruolo))
        return err("Dati dell\u2019agente non validi.", 422, cors);
      const prima = await store.get("agenti", mt[1]);
      const { id: _id, ...resto } = prima || {};
      const agente = { ...resto, nome, cognome, grado: body.grado, ruolo: body.ruolo, fonte: prima && prima.fonte || "manuale" };
      await store.set("agenti", mt[1], agente);
      return risposta({ agente: { id: mt[1], ...agente } }, 200, cors);
    }
    if (mt && m === "DELETE") {
      if (mt[1] === uid)
        return err("Non puoi rimuovere il tuo stesso account.", 422, cors);
      await store.delete("agenti", mt[1]);
      return risposta({ ok: true }, 200, cors);
    }
    if (path === "/admin/corsi" && m === "GET")
      return risposta({ corsi: await store.list("corsi") }, 200, cors);
    mt = path.match(/^\/admin\/corsi\/([a-z0-9-]+)$/);
    if (mt && m === "PUT") {
      const v = validaCorso(body, mt[1]);
      if (v.errore)
        return err(v.errore, 422, cors);
      await store.set("corsi", mt[1], v.dati);
      return risposta({ ok: true }, 200, cors);
    }
    mt = path.match(/^\/admin\/corsi\/([a-z0-9-]+)\/moduli(?:\/([a-z0-9-]+))?$/);
    if (mt && m === "GET" && !mt[2])
      return risposta({ moduli: (await store.list("moduli", { corsoId: mt[1] })).sort((a, b) => a.ordine - b.ordine) }, 200, cors);
    if (mt && mt[2] && m === "PUT") {
      if (!await store.get("corsi", mt[1]))
        return err("Corso non trovato.", 404, cors);
      const v = validaModulo(body, mt[1], mt[2]);
      if (v.errore)
        return err(v.errore, 422, cors);
      await store.set("moduli", `${mt[1]}__${mt[2]}`, v.dati);
      return risposta({ ok: true }, 200, cors);
    }
    mt = path.match(/^\/admin\/corsi\/([a-z0-9-]+)\/domande(?:\/([a-z0-9-]+)\/([a-z0-9-]+))?$/);
    if (mt && m === "GET" && !mt[2])
      return risposta({ domande: await store.list("domande", { corsoId: mt[1] }) }, 200, cors);
    if (mt && mt[2] && m === "PUT") {
      if (!await store.get("moduli", `${mt[1]}__${mt[2]}`))
        return err("Modulo non trovato.", 404, cors);
      const v = validaDomanda(body, mt[1], mt[2], mt[3]);
      if (v.errore)
        return err(v.errore, 422, cors);
      await store.set("domande", `${mt[1]}__${mt[2]}__${mt[3]}`, v.dati);
      return risposta({ ok: true }, 200, cors);
    }
    return err("Risorsa non trovata.", 404, cors);
  }
  return err("Risorsa non trovata.", 404, cors);
}
__name(gestisci, "gestisci");
async function handleFormazione(request, env, opts) {
  try {
    return await gestisci(request, env, opts);
  } catch (e) {
    console.error("formazione:", e && e.message);
    const dettaglio = String(e && e.message || "errore sconosciuto").replace(/[^\w .:()/-]/g, "").slice(0, 120);
    return err(`Errore del server (${dettaglio}).`, 500, opts.cors || {});
  }
}
__name(handleFormazione, "handleFormazione");

// src/formazione/store.js
function d1Store(db) {
  const out = /* @__PURE__ */ __name((id, json2) => ({ id, ...JSON.parse(json2) }), "out");
  return {
    async get(col, id) {
      const r = await db.prepare("SELECT data FROM docs WHERE col = ?1 AND id = ?2").bind(col, id).first();
      return r ? out(id, r.data) : null;
    },
    async set(col, id, data) {
      await db.prepare("INSERT INTO docs (col, id, data) VALUES (?1, ?2, ?3) ON CONFLICT(col, id) DO UPDATE SET data = excluded.data").bind(col, id, JSON.stringify(data)).run();
    },
    async delete(col, id) {
      await db.prepare("DELETE FROM docs WHERE col = ?1 AND id = ?2").bind(col, id).run();
    },
    // Scritture multiple in un'unica richiesta al database (a blocchi), per non superare i limiti di Cloudflare.
    async setMany(col, voci) {
      const st = "INSERT INTO docs (col, id, data) VALUES (?1, ?2, ?3) ON CONFLICT(col, id) DO UPDATE SET data = excluded.data";
      for (let i = 0; i < voci.length; i += 80)
        await db.batch(voci.slice(i, i + 80).map(([id, data]) => db.prepare(st).bind(col, id, JSON.stringify(data))));
    },
    async deleteMany(col, ids) {
      for (let i = 0; i < ids.length; i += 80)
        await db.batch(ids.slice(i, i + 80).map((id) => db.prepare("DELETE FROM docs WHERE col = ?1 AND id = ?2").bind(col, id)));
    },
    async list(col, where = {}) {
      const { results } = await db.prepare("SELECT id, data FROM docs WHERE col = ?1 LIMIT 5000").bind(col).all();
      return (results || []).map((r) => out(r.id, r.data)).filter((d) => Object.entries(where).every(([f, v]) => d[f] === v));
    }
  };
}
__name(d1Store, "d1Store");

// src/formazione/fogli.js
var ID_RE2 = /^\d{15,25}$/;
var titolo = /* @__PURE__ */ __name((s) => String(s || "").replace(/\s+/g, " ").trim().toLowerCase().replace(/(^|[\s'’-])(\p{L})/gu, (m, a, b) => a + b.toUpperCase()), "titolo");
function mappaGrado(qualifica) {
  const q = String(qualifica || "").toLowerCase();
  if (/questore|dirigente/.test(q))
    return "Questore";
  if (/commissario/.test(q))
    return "Vice Commissario";
  if (/ispettore/.test(q))
    return "Ispettore";
  if (/sovrintendente/.test(q))
    return "Sovrintendente";
  if (/assistente capo/.test(q))
    return "Assistente Capo";
  if (/assistente/.test(q))
    return "Assistente";
  if (/agente scelto/.test(q))
    return "Agente Scelto";
  return GRADI[0];
}
__name(mappaGrado, "mappaGrado");
function normalizzaRighe(righe) {
  const visti = /* @__PURE__ */ new Set();
  const agenti = [];
  let scartate = 0;
  for (const r of Array.isArray(righe) ? righe : []) {
    const id = String(r && (r.discordId ?? r.id) || "").trim();
    const parole = titolo(r && r.nome).split(" ").filter(Boolean);
    if (!ID_RE2.test(id) || parole.length < 2 || visti.has(id)) {
      if (id || parole.length)
        scartate++;
      continue;
    }
    visti.add(id);
    const qualifica = String(r && r.qualifica || "").replace(/\s+/g, " ").trim().slice(0, 80);
    agenti.push({
      id,
      nome: parole[0].slice(0, 40),
      cognome: parole.slice(1).join(" ").slice(0, 40),
      qualifica,
      grado: mappaGrado(qualifica),
      matricola: String(r && r.matricola || "").replace(/\s+/g, " ").trim().slice(0, 20)
    });
  }
  return { agenti, scartate };
}
__name(normalizzaRighe, "normalizzaRighe");
var MIN_RIGHE = 5;
async function sincronizzaAgenti(store, righe, ora = Date.now()) {
  const { agenti, scartate } = normalizzaRighe(righe);
  if (agenti.length < MIN_RIGHE)
    return { ok: false, errore: `Foglio non valido: solo ${agenti.length} agenti riconosciuti.`, scartate };
  const esistenti = new Map((await store.list("agenti")).map((a) => [a.id, a]));
  const scrivi = [];
  let aggiunti = 0;
  let aggiornati = 0;
  for (const a of agenti) {
    const prima = esistenti.get(a.id);
    const dati = { nome: a.nome, cognome: a.cognome, grado: a.grado, qualifica: a.qualifica, matricola: a.matricola, ruolo: prima && prima.ruolo || "allievo", fonte: "fogli" };
    if (!prima) {
      aggiunti++;
      scrivi.push([a.id, dati]);
    } else if (["nome", "cognome", "grado", "qualifica", "matricola", "fonte"].some((k) => prima[k] !== dati[k])) {
      aggiornati++;
      scrivi.push([a.id, dati]);
    }
  }
  const nelFoglio = new Set(agenti.map((a) => a.id));
  const rimuovi = [...esistenti.values()].filter((a) => a.fonte === "fogli" && !nelFoglio.has(a.id)).map((a) => a.id);
  if (scrivi.length)
    await store.setMany("agenti", scrivi);
  if (rimuovi.length)
    await store.deleteMany("agenti", rimuovi);
  const esito = { ok: true, totale: agenti.length, aggiunti, aggiornati, rimossi: rimuovi.length, scartate, ultimaSincronizzazione: ora };
  await store.set("meta", "sync-fogli", esito);
  return esito;
}
__name(sincronizzaAgenti, "sincronizzaAgenti");

// src/handler.js
var DEFAULT_ORIGINS = [
  "https://polizia-iprp.web.app",
  "https://polizia-iprp.firebaseapp.com",
  "http://localhost:3000"
];
var MAX_BODY2 = 32 * 1024;
var RATE_WINDOW_MS = 10 * 60 * 1e3;
var RATE_MAX = 6;
var CODE_RE = /^POL-\d{4}-[A-HJ-NP-Z2-9]{6}$/;
var TG_TOKEN_RE = /^\d{6,12}:[\w-]{30,}$/;
var TG_CHAT_RE = /^(-?\d{5,20}|@\w{4,})$/;
var WEBHOOK_RE = /^https:\/\/(?:canary\.|ptb\.)?discord(?:app)?\.com\/api\/webhooks\/\d+\/[\w-]+$/;
var hits = /* @__PURE__ */ new Map();
function json(body, status, cors, extra = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...cors, ...extra }
  });
}
__name(json, "json");
function genCode() {
  const bytes = crypto.getRandomValues(new Uint8Array(6));
  let s = "";
  for (const b of bytes)
    s += CODE_ALPHABET[b % CODE_ALPHABET.length];
  return `POL-${(/* @__PURE__ */ new Date()).getUTCFullYear()}-${s}`;
}
__name(genCode, "genCode");
function rateLimited(ip, now) {
  const list = (hits.get(ip) || []).filter((t) => now - t < RATE_WINDOW_MS);
  list.push(now);
  hits.set(ip, list);
  if (hits.size > 5e3) {
    for (const [k, v] of hits)
      if (!v.some((t) => now - t < RATE_WINDOW_MS))
        hits.delete(k);
  }
  return list.length > RATE_MAX;
}
__name(rateLimited, "rateLimited");
function chunk(text, size = 1e3) {
  const out = [];
  for (let i = 0; i < text.length; i += size)
    out.push(text.slice(i, i + size));
  return out.length ? out : ["\u2014"];
}
__name(chunk, "chunk");
function buildEmbed(form, clean, code, account) {
  const fields = [
    { name: "Codice pratica", value: `\`${code}\``, inline: true },
    { name: "Tipo", value: form.title, inline: true }
  ];
  if (account)
    fields.push({ name: "Account Google", value: account, inline: false });
  for (const section of form.sections) {
    for (const f of section.fields) {
      if (f.embed === false || f.type === "checkbox")
        continue;
      const v = clean[f.name];
      if (!v)
        continue;
      const label = f.label.replace(/ — facoltativo/i, "").replace(/ \(facoltativo\)/i, "");
      if (v.length > 60 || f.type === "textarea") {
        chunk(v).forEach((c, i) => fields.push({ name: i === 0 ? label : `${label} (continua)`, value: c, inline: false }));
      } else {
        fields.push({ name: label, value: v, inline: f.inline !== false });
      }
    }
  }
  return {
    title: `${form.discord.title} \u2014 ${code}`,
    description: form.discord.description,
    color: form.discord.color,
    fields: fields.slice(0, 25),
    timestamp: (/* @__PURE__ */ new Date()).toISOString(),
    footer: { text: "Sportello Telematico \u2014 Questura IPRP" }
  };
}
__name(buildEmbed, "buildEmbed");
function telegramConfigured(env) {
  return TG_TOKEN_RE.test(env.TELEGRAM_BOT_TOKEN || "") && TG_CHAT_RE.test(String(env.TELEGRAM_CHAT_ID || ""));
}
__name(telegramConfigured, "telegramConfigured");
function buildTelegramText(form, clean, code, account) {
  const embed = buildEmbed(form, clean, code, account);
  const lines = [`Nuova pratica ${code} \u2014 ${form.title}`, ""];
  for (const f of embed.fields) {
    if (f.name === "Codice pratica" || f.name === "Tipo")
      continue;
    lines.push(`${f.name}: ${String(f.value).replace(/`/g, "")}`);
  }
  lines.push("", "Sportello Telematico \u2014 Questura IPRP");
  return lines.join("\n").slice(0, 3900);
}
__name(buildTelegramText, "buildTelegramText");
async function sendTelegram(env, text) {
  const res = await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ chat_id: env.TELEGRAM_CHAT_ID, text, disable_web_page_preview: true })
  });
  if (!res.ok) {
    let why = "";
    try {
      why = (await res.json()).description || "";
    } catch (e) {
    }
    throw new Error(`telegram ${res.status} ${why}`.trim());
  }
}
__name(sendTelegram, "sendTelegram");
var FIREBASE_PROJECT = "polizia-iprp";
var JWKS_URL = "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com";
var STATI = ["ricevuta", "in_lavorazione", "in_attesa", "conclusa", "respinta"];
var STATI_LABEL = { ricevuta: "Ricevuta", in_lavorazione: "In lavorazione", in_attesa: "In attesa di documenti", conclusa: "Conclusa", respinta: "Respinta" };
var GOOGLE_JWKS_URL = "https://www.googleapis.com/oauth2/v3/certs";
var jwksCaches = {};
function b64urlToBytes(str) {
  const b = atob(str.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(str.length / 4) * 4, "="));
  return Uint8Array.from(b, (c) => c.charCodeAt(0));
}
__name(b64urlToBytes, "b64urlToBytes");
function b64urlJson(str) {
  return JSON.parse(new TextDecoder().decode(b64urlToBytes(str)));
}
__name(b64urlJson, "b64urlJson");
async function getJwks(url, force = false) {
  const c = jwksCaches[url];
  if (!force && c && Date.now() - c.at < 36e5)
    return c.keys;
  const res = await fetch(url);
  if (!res.ok)
    throw new Error("jwks");
  const { keys } = await res.json();
  jwksCaches[url] = { at: Date.now(), keys };
  return keys;
}
__name(getJwks, "getJwks");
async function verifyJwtSignature(token, jwksUrl) {
  const parts = String(token || "").split(".");
  if (parts.length !== 3)
    return null;
  let header;
  let claims;
  try {
    header = b64urlJson(parts[0]);
    claims = b64urlJson(parts[1]);
  } catch (e) {
    return null;
  }
  if (header.alg !== "RS256" || !header.kid)
    return null;
  let jwk = (await getJwks(jwksUrl)).find((k) => k.kid === header.kid);
  if (!jwk)
    jwk = (await getJwks(jwksUrl, true)).find((k) => k.kid === header.kid);
  if (!jwk)
    return null;
  const key = await crypto.subtle.importKey("jwk", jwk, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
  const ok = await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, b64urlToBytes(parts[2]), new TextEncoder().encode(`${parts[0]}.${parts[1]}`));
  return ok ? claims : null;
}
__name(verifyJwtSignature, "verifyJwtSignature");
async function verifyFirebaseToken(token) {
  const claims = await verifyJwtSignature(token, JWKS_URL);
  if (!claims)
    return null;
  const now = Math.floor(Date.now() / 1e3);
  if (claims.aud !== FIREBASE_PROJECT || claims.iss !== `https://securetoken.google.com/${FIREBASE_PROJECT}`)
    return null;
  if (!claims.sub || typeof claims.sub !== "string" || !(claims.exp > now) || claims.iat > now + 300)
    return null;
  return claims;
}
__name(verifyFirebaseToken, "verifyFirebaseToken");
async function verifyGoogleIdToken(token, clientId) {
  if (!clientId)
    return null;
  const claims = await verifyJwtSignature(token, GOOGLE_JWKS_URL);
  if (!claims)
    return null;
  const now = Math.floor(Date.now() / 1e3);
  if (claims.iss !== "https://accounts.google.com" && claims.iss !== "accounts.google.com")
    return null;
  if (claims.aud !== clientId || !claims.sub || !(claims.exp > now))
    return null;
  if (claims.email_verified !== true && claims.email_verified !== "true")
    return null;
  return claims;
}
__name(verifyGoogleIdToken, "verifyGoogleIdToken");
async function agentInfo(claims, token) {
  const id = claims.sub.startsWith("discord:") ? claims.sub.slice(8) : null;
  if (!id || !/^\d{5,25}$/.test(id))
    return null;
  const res = await fetch(`https://firestore.googleapis.com/v1/projects/${FIREBASE_PROJECT}/databases/(default)/documents/auth-sito/${id}`, {
    headers: { Authorization: `Bearer ${token}` }
  });
  if (!res.ok)
    return null;
  const doc = await res.json();
  const f = doc.fields || {};
  const name = `${f.nome?.stringValue || ""} ${f.cognome?.stringValue || ""}`.trim();
  return { id, name: name || "Agente" };
}
__name(agentInfo, "agentInfo");
async function verifyTurnstile(env, token, ip) {
  if (!env.TURNSTILE_SECRET)
    return true;
  if (!token || typeof token !== "string" || token.length > 2048)
    return false;
  const body = new URLSearchParams({ secret: env.TURNSTILE_SECRET, response: token });
  if (ip && ip !== "unknown")
    body.set("remoteip", ip);
  try {
    const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", { method: "POST", body });
    const data = await res.json();
    return data.success === true;
  } catch (e) {
    return false;
  }
}
__name(verifyTurnstile, "verifyTurnstile");
async function postLog(env, text) {
  const tasks = [];
  const hook = env.DISCORD_WEBHOOK_LOG || env.DISCORD_WEBHOOK_DENUNCE;
  if (hook && WEBHOOK_RE.test(hook)) {
    tasks.push(
      fetch(hook, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: "Sportello Telematico IPRP", content: text, allowed_mentions: { parse: [] } })
      }).then((r) => {
        if (!r.ok)
          throw new Error(`discord ${r.status}`);
      })
    );
  }
  if (telegramConfigured(env))
    tasks.push(sendTelegram(env, text));
  const results = await Promise.allSettled(tasks);
  results.forEach((r) => r.status === "rejected" && console.error("Log non inviato:", r.reason && r.reason.message));
  return results.some((r) => r.status === "fulfilled");
}
__name(postLog, "postLog");
function uguali(a, b) {
  if (a.length !== b.length)
    return false;
  let d = 0;
  for (let i = 0; i < a.length; i++)
    d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}
__name(uguali, "uguali");
async function handleRequest(request, env = {}) {
  const url = new URL(request.url);
  const origin = request.headers.get("Origin");
  const allowed = env.ALLOWED_ORIGINS ? String(env.ALLOWED_ORIGINS).split(",").map((s) => s.trim()) : DEFAULT_ORIGINS;
  const originOk = !!origin && allowed.includes(origin);
  const cors = originOk ? { "Access-Control-Allow-Origin": origin, Vary: "Origin" } : { Vary: "Origin" };
  if (request.method === "OPTIONS") {
    return new Response(null, {
      status: 204,
      headers: { ...cors, "Access-Control-Allow-Methods": "POST, GET, PUT, OPTIONS", "Access-Control-Allow-Headers": "Content-Type, Authorization", "Access-Control-Max-Age": "86400" }
    });
  }
  if (url.pathname === "/health") {
    const configured = {};
    for (const f of Object.values(FORMS))
      configured[f.id] = WEBHOOK_RE.test(env[`DISCORD_WEBHOOK_${f.discord.channel}`] || "");
    configured.telegram = telegramConfigured(env);
    return json({ ok: true, configured }, 200, cors);
  }
  if (url.pathname === "/config" && request.method === "GET") {
    return json(
      {
        turnstileSiteKey: env.TURNSTILE_SITEKEY && env.TURNSTILE_SECRET ? String(env.TURNSTILE_SITEKEY) : null,
        googleClientId: env.GOOGLE_CLIENT_ID ? String(env.GOOGLE_CLIENT_ID) : null
      },
      200,
      cors
    );
  }
  if (url.pathname === "/formazione/sync/agenti" && request.method === "POST") {
    const chiave = String(env.SYNC_KEY || "");
    const ricevuta = request.headers.get("X-Sync-Key") || "";
    if (chiave.length < 16 || !uguali(ricevuta, chiave))
      return json({ error: "Chiave di sincronizzazione non valida." }, 401, cors);
    const store = env.__store || (env.DB ? d1Store(env.DB) : null);
    if (!store)
      return json({ error: "Database non configurato." }, 503, cors);
    let corpo;
    try {
      corpo = JSON.parse(await request.text());
    } catch (e) {
      return json({ error: "Formato non valido." }, 400, cors);
    }
    try {
      const esito = await sincronizzaAgenti(store, corpo && corpo.righe);
      return json(esito, esito.ok ? 200 : 422, cors);
    } catch (e) {
      return json({ error: "Sincronizzazione non riuscita." }, 500, cors);
    }
  }
  if (url.pathname.startsWith("/formazione/")) {
    if (!originOk)
      return json({ error: "Origine non autorizzata." }, 403, cors);
    return handleFormazione(request, env, { cors, url, verify: verifyFirebaseToken, store: env.__store || (env.DB ? d1Store(env.DB) : null) });
  }
  if (url.pathname === "/log" && request.method === "POST") {
    if (!originOk)
      return json({ error: "Origine non autorizzata." }, 403, cors);
    const auth = request.headers.get("Authorization") || "";
    const token = auth.startsWith("Bearer ") ? auth.slice(7) : "";
    let claims = null;
    try {
      claims = await verifyFirebaseToken(token);
    } catch (e) {
      return json({ error: "Verifica non riuscita." }, 502, cors);
    }
    if (!claims)
      return json({ error: "Non autorizzato." }, 401, cors);
    const agent = await agentInfo(claims, token);
    if (!agent)
      return json({ error: "Non autorizzato." }, 403, cors);
    let b;
    try {
      b = JSON.parse(await request.text());
    } catch (e) {
      return json({ error: "Formato non valido." }, 400, cors);
    }
    const code2 = String(b && b.code || "");
    if (!CODE_RE.test(code2) || !STATI.includes(b.stato))
      return json({ error: "Dati non validi." }, 422, cors);
    const nota = String(b.nota || "").replace(/[\u0000-\u001F\u007F]/g, " ").replace(/@(everyone|here)/gi, "@\u200B$1").slice(0, 300);
    const assegn = b.assegnataA ? String(b.assegnataA).replace(/[\u0000-\u001F\u007F]/g, " ").slice(0, 60) : "";
    const text = `Pratica ${code2} \u2192 ${STATI_LABEL[b.stato]} (agente: ${agent.name})${assegn ? `
Assegnata a: ${assegn}` : ""}${nota ? `
Nota: ${nota}` : ""}`;
    const ok = await postLog(env, text);
    return ok ? json({ ok: true }, 200, cors) : json({ error: "Log non inviato." }, 502, cors);
  }
  const m = url.pathname.match(/^\/submit\/([a-z]+)$/);
  if (!m || request.method !== "POST")
    return json({ error: "Risorsa non trovata." }, 404, cors);
  if (!originOk)
    return json({ error: "Origine non autorizzata." }, 403, cors);
  const form = FORMS[m[1]];
  if (!form)
    return json({ error: "Modulo sconosciuto." }, 404, cors);
  if (Number(request.headers.get("content-length") || 0) > MAX_BODY2)
    return json({ error: "Richiesta troppo grande." }, 413, cors);
  const raw = await request.text();
  if (raw.length > MAX_BODY2)
    return json({ error: "Richiesta troppo grande." }, 413, cors);
  let body;
  try {
    body = JSON.parse(raw);
  } catch (e) {
    return json({ error: "Formato della richiesta non valido." }, 400, cors);
  }
  if (!body || typeof body !== "object" || Array.isArray(body))
    return json({ error: "Formato della richiesta non valido." }, 400, cors);
  if (typeof body.website === "string" && body.website.trim() !== "")
    return json({ ok: true, code: genCode() }, 200, cors);
  let account = null;
  if (env.GOOGLE_CLIENT_ID) {
    let g = null;
    try {
      g = await verifyGoogleIdToken(body.googleToken, String(env.GOOGLE_CLIENT_ID));
    } catch (e) {
      return json({ error: "Verifica dell\u2019accesso non riuscita, riprova." }, 502, cors);
    }
    if (!g)
      return json({ error: "Accedi con il tuo account Google per inviare la richiesta.", needLogin: true }, 401, cors);
    const clean2 = /* @__PURE__ */ __name((v) => String(v || "").replace(/[\u0000-\u001F\u007F`]/g, " ").replace(/@(everyone|here)/gi, "@\u200B$1").slice(0, 80), "clean");
    account = `${clean2(g.name)} <${clean2(g.email)}>`.trim();
  }
  const ip = request.headers.get("CF-Connecting-IP") || request.headers.get("x-forwarded-for") || "unknown";
  if (!await verifyTurnstile(env, body.turnstile, ip))
    return json({ error: "Verifica anti-bot non superata. Ricarica la pagina e riprova." }, 403, cors);
  if (rateLimited(ip, Date.now()))
    return json({ error: "Troppe richieste ravvicinate. Riprova tra qualche minuto." }, 429, cors, { "Retry-After": "300" });
  const { errors, clean } = validate(form.id, body);
  if (Object.keys(errors).length)
    return json({ error: "Controlla i campi evidenziati.", fields: errors }, 422, cors);
  const channel = form.discord.channel;
  const webhook = env[`DISCORD_WEBHOOK_${channel}`];
  const discordOk = !!webhook && WEBHOOK_RE.test(webhook);
  const telegramOk = telegramConfigured(env);
  if (!discordOk && !telegramOk) {
    return json({ error: "Lo Sportello non \xE8 ancora collegato. Contatta un amministratore del server." }, 503, cors);
  }
  const code = genCode();
  const tasks = [];
  if (discordOk) {
    const role = /^\d{5,25}$/.test(env[`DISCORD_ROLE_${channel}`] || "") ? env[`DISCORD_ROLE_${channel}`] : null;
    const payload = {
      username: "Sportello Telematico IPRP",
      content: `${role ? `<@&${role}> ` : ""}Nuova pratica **${code}** \u2014 ${form.title}`,
      embeds: [buildEmbed(form, clean, code, account)],
      allowed_mentions: role ? { parse: [], roles: [role] } : { parse: [] }
    };
    tasks.push(
      fetch(webhook, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) }).then((res) => {
        if (!res.ok)
          throw new Error(`discord ${res.status}`);
      })
    );
  }
  if (telegramOk)
    tasks.push(sendTelegram(env, buildTelegramText(form, clean, code, account)));
  const results = await Promise.allSettled(tasks);
  results.forEach((r) => {
    if (r.status === "rejected")
      console.error("Inoltro pratica non riuscito:", r.reason && r.reason.message);
  });
  if (!results.some((r) => r.status === "fulfilled"))
    return json({ error: "Invio non riuscito, riprova tra poco." }, 502, cors);
  if (env.DASH_DB) {
    const ora = Date.now();
    try {
      await env.DASH_DB.prepare("INSERT OR IGNORE INTO docs (col,id,data,ver,created_at,updated_at) VALUES ('pratiche',?,?,1,?,?)").bind(code, JSON.stringify({ tipo: form.id, stato: "ricevuta", creatoIl: { __ts: ora }, aggiornamenti: [] }), ora, ora).run();
    } catch (e) {
      console.error("Pratica non registrata su D1:", e && e.message);
    }
  }
  return json({ ok: true, code }, 200, cors);
}
__name(handleRequest, "handleRequest");

// src/index.js
// Raggiungibile solo dagli altri Worker dell'account (service binding), mai da internet.
var Interno = class extends WorkerEntrypoint {
  async logPratica(b) {
    if (!b || !CODE_RE.test(String(b.codice)) || !STATI.includes(b.stato))
      return false;
    const pulito = (v, n) => String(v || "").replace(/[\u0000-\u001F\u007F]/g, " ").replace(/@(everyone|here)/gi, "@\u200B$1").slice(0, n);
    const assegn = pulito(b.assegnataA, 60);
    const nota = pulito(b.nota, 300);
    return postLog(this.env, `Pratica ${b.codice} \u2192 ${STATI_LABEL[b.stato]} (agente: ${pulito(b.agente, 60)})${assegn ? `\nAssegnata a: ${assegn}` : ""}${nota ? `\nNota: ${nota}` : ""}`);
  }
};
var src_default = {
  fetch: (request, env) => handleRequest(request, env)
};
export {
  Interno,
  src_default as default
};
