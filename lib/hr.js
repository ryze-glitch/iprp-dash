// Risorse Umane: chi gestisce gli accessi e com'è fatto l'embed del
// rilascio equipaggiamento (ricalcato sul messaggio "Nuova Consegna").

// L'unico che decide chi entra in Risorse Umane. Tenere allineato con
// isHrOwner() in firestore.rules.
// I responsabili: tengono tutto in Risorse Umane (accessi, eliminazioni, configurazione).
// Tenere allineato con isHrOwner() in firestore.rules.
export const HR_OWNER_IDS = ["362397117282648065"];
export const HR_OWNER_ID = HR_OWNER_IDS[0]; // il principale (usato dove serve un solo ID)
export const isOwnerId = (id) => HR_OWNER_IDS.includes(id);

// Chi valuta le Richieste Gerarchia. Serve solo a mostrare la sezione: il controllo vero lo fa
// il Worker gerarchia-richieste (VALUTATORI). Tenere allineati.
export const VALUTATORI_GERARCHIA = [
  "1099039736464683101",
  "602146684453126165",
  "362397117282648065",
  "1308498635889311869",
  "1249738701081153658",
  "991995502998605875",
];
// Accesso temporaneo dalla pagina di accesso (lib/ospite.js): vede le sezioni con dati inventati, il server non lo conosce.
export const OSPITE_ID = "100000000000000001";
export const isValutatore = (id) => id === OSPITE_ID || VALUTATORI_GERARCHIA.includes(id);

// Accesso automatico per ruolo Discord. "manual": il responsabile può
// abilitare anche altri a mano; Investigativa invece è solo per ruolo.
// Tenere allineato con isHrMember/isInvMember in firestore.rules.
export const ROLE_ACCESS = {
  hrAccess: {
    roles: ["992000985381740544"], // Addetto
    label: "Addetto",
    manual: true,
  },
  invAccess: {
    roles: ["991436648606879754"], // Squadra Mobile
    label: "Squadra Mobile",
    manual: false,
  },
  // Revisione dei rapporti: solo Addetti e Funzionari (isStaff nelle regole).
  staffAccess: {
    roles: ["992000985381740544", "1063132285752332338"], // Addetto, Funzionario
    label: "Addetto o Funzionario",
    manual: false,
  },
};

export const EMBED_AUTHOR = "Sistema di Gestione Logistica by Ryze";
// Foto di Ryze accanto all'intestazione (file in /public, servito dal sito).
export const RYZE_ICON = "https://dash.polizia-iprp.com/ryze.png";
// Motivi già pronti per l'equipaggiamento supplementare ("Altro" = testo libero).
// Il motivo salvato resta una sola stringa ("A, B, testo libero"): si scompone e ricompone qui.
export const MOTIVO_SEP = ", ";
export function motiviParse(testo) {
  const parti = String(testo || "").split(MOTIVO_SEP).map((x) => x.trim()).filter(Boolean);
  const sel = [];
  const altro = [];
  for (const x of parti) (MOTIVI_SUPPLEMENTARE.includes(x) && !sel.includes(x) ? sel : altro).push(x);
  return { sel, altro: altro.join(MOTIVO_SEP) };
}
export const motiviJoin = (sel, altro) => [...sel, ...(altro && altro.trim() ? [altro.trim()] : [])].join(MOTIVO_SEP);
export const MOTIVI_SUPPLEMENTARE = ["Rifornimento Munizioni", "Accessori per i Reparti", "Dotazioni Supplementari per il Servizio"];

// Stemma della Polizia usato negli embed (consegne e turni): quadrato, come
// nei messaggi originali.
export const CREST_ICON = "https://dash.polizia-iprp.com/icon-512.png?v=5";

// Nome e avatar con cui il webhook pubblica le consegne su Discord.
export const WEBHOOK_USERNAME = "Gestione Addetti\u00a0 -\u00a0 PDS XI";
// Logo PDS (lo stesso della favicon), servito dal sito.
export const WEBHOOK_AVATAR = "https://dash.polizia-iprp.com/icon-512.png?v=5";

// Thread di "Chat Addetti" in cui finiscono le consegne. Il webhook
// impostato in Gestione accessi deve essere del canale Chat Addetti.
export const EQUIP_THREAD_ID = "1533414317704216767";
export const EMBED_COLOR = 0x9ed7ff;
const BLANK = "⠀";

// Categorie di consegna: "label" finisce nell'embed e nel registro, "text"
// spiega a chi compila quando usarla.
export const CATEGORIE_CONSEGNA = [
  {
    key: "ordinanza",
    label: "👮🏻 Equipaggiamento di Ordinanza",
    text: "Il primo equipaggiamento dato in dotazione per la prima volta a un nuovo Allievo Agente.",
  },
  {
    key: "supplementare",
    label: "🔫 Equipaggiamento Supplementare",
    text: "Risorse supplementari in caso di armi scariche, nuove dotazioni oppure rifornimento munizioni.",
  },
  {
    key: "perso",
    label: "🗑️ Equipaggiamento Perso",
    text: "L'operatore ha perso l'equipaggiamento per Morte Nera o Respawn: paga una multa di €10.000 più l'intero prezzo dell'equipaggiamento.",
  },
  {
    key: "ritirato",
    label: "🔄️ Equipaggiamento Ritirato",
    text: "L'operatore esce dal Corpo e restituisce l'equipaggiamento di servizio completo. Va indicato il numero dell'armadietto di deposito.",
  },
];

export const categoriaOf = (label) => CATEGORIE_CONSEGNA.find((c) => c.label === label) || null;

// Multa fissa per l'equipaggiamento perso, sommata al prezzo degli oggetti.
export const MULTA_PERDITA = 10000;

// Chi ha compilato una consegna può correggerla una sola volta entro
// questo tempo dall'invio; il responsabile sempre. Tenere allineato con
// firestore.rules (hrEquipment).
export const EDIT_WINDOW_MS = 15 * 60 * 1000;

// Armeria Polizia in gioco, prezzo unitario. Ogni oggetto si rilascia una
// sola volta per consegna, in quantità 1; le munizioni fino a 80 colpi.
export const MAX_COLPI = 80;

export const ARMERIA = [
  { nome: "Pistola", prezzo: 5000 },
  { nome: "Giubbotto Antiproiettile", prezzo: 5000 },
  { nome: "Taser Aixon", prezzo: 4500 },
  { nome: "Mitra FFOO", prezzo: 6000 },
  { nome: "Carabina M4", prezzo: 8000 },
  { nome: "Paletta FDO", prezzo: 3000 },
  { nome: "Torcia Fumogena", prezzo: 500 },
  { nome: "Manganello", prezzo: 3000 },
  { nome: "Munizioni 9mm", prezzo: 20, max: MAX_COLPI },
  { nome: "Flare", prezzo: 10 },
  { nome: "Munizioni 5.56", prezzo: 30, max: MAX_COLPI },
  { nome: "AutoVelox", prezzo: 1500 },
  { nome: "Visore Notturno", prezzo: 10000 },
  { nome: "Paracadute", prezzo: 500 },
];

// Non si rilasciano: non vanno aggiunti all'armeria qui sopra.
export const NON_RILASCIABILI = ["Scanner Impronte", "Ariete della Polizia", "Cavigliera Elettronica"];

const MAX_QTA = new Map(ARMERIA.map((a) => [a.nome, a.max || 1]));
export const maxQuantita = (nome) => MAX_QTA.get(nome) || 1;

const PREZZI = new Map(ARMERIA.map((a) => [a.nome, a.prezzo]));

export function lineTotal(item) {
  return (PREZZI.get(item.oggetto) || 0) * (Number(item.quantita) || 0);
}

// Punto come separatore delle migliaia, senza dipendere dalla lingua del
// browser (es. €6.000, come nei messaggi del canale).
function migliaia(n) {
  return String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

export function euro(n) {
  return `€${migliaia(n)}`;
}

export function titleCase(s) {
  return (s || "").toLowerCase().replace(/(^|[\s'-])(\p{L})/gu, (m, sep, c) => sep + c.toUpperCase());
}

export function itemsTotal(items) {
  return items.reduce((sum, it) => sum + lineTotal(it), 0);
}

export function multaOf(form) {
  return categoriaOf(form.categoria)?.key === "perso" ? MULTA_PERDITA : 0;
}

export function deliveryTotal(form) {
  return itemsTotal(form.items) + multaOf(form);
}

export function buildEquipmentEmbed(form, author, number, iconUrl, editor = null) {
  const items = form.items.filter((it) => PREZZI.has(it.oggetto));
  const col = (fn) => (items.length ? items.map(fn).join("\n") : BLANK);
  const kind = categoriaOf(form.categoria)?.key;
  const multa = multaOf(form);

  const description = [
    `**🪪 NOME E COGNOME:** ${form.nome || ""}`,
    `**🆔 ID DISCORD:** ${form.discordId ? `<@${form.discordId}>` : ""}`,
    `**🎖️ MATRICOLA:** ${form.matricola || ""}`,
    `**🔫 N. SERIALE:** ${form.seriale || ""}`,
    ...(kind === "supplementare" ? [`**🖋️ MOTIVO RIC.:** ${form.motivo || ""}`] : []),
    "",
    "",
    `**🧾 CAT. CONSEGNA:** ${form.categoria || ""}`,
    ...(kind === "ritirato" ? [`**🗄️ N. ARMADIETTO DI DEPOSITO:** ${form.armadietto || ""}`] : []),
    "",
    "# 📦 DETTAGLI CONSEGNA",
  ].join("\n");

  return {
    author: { name: EMBED_AUTHOR, icon_url: RYZE_ICON },
    title: `Nuova Consegna Equipaggiamento - #${number}`,
    description,
    color: EMBED_COLOR,
    thumbnail: { url: iconUrl },
    fields: [
      { name: BLANK, value: BLANK, inline: false },
      { name: "🔢 QUANTITA'", value: col((it) => `**x${Number(it.quantita) || 0}**`), inline: true },
      { name: "🔫 OGGETTO", value: col((it) => `**${it.oggetto}**`), inline: true },
      { name: "💰 PREZZO", value: col((it) => `**${euro(lineTotal(it))}**`), inline: true },
      { name: BLANK, value: BLANK, inline: false },
      // Totale senza separatore delle migliaia, come nei messaggi originali
      // del canale (es. "€ 7200").
      ...(multa ? [{ name: "⚠️ MULTA PER PERDITA", value: `€ ${Math.round(multa)}`, inline: false }] : []),
      {
        name: kind === "ritirato" ? "💵 VALORE RESTITUITO" : "💵 PREZZO TOTALE",
        value: `€ ${Math.round(itemsTotal(items) + multa)}`,
        inline: false,
      },
    ],
    footer: {
      text: `Consegnato da: ${titleCase(author.nome)} - ${author.discordId}${editor ? ` · Modificato da: ${titleCase(editor.nome)}` : ""}`,
    },
  };
}

// Limiti di Discord per un embed: meglio fermarsi prima che farsi
// rifiutare l'invio.
// URL del webhook per un messaggio già inviato (serve a modificarlo).
// threadId null = messaggio nel canale del webhook, non in un thread.
export function webhookMessageUrl(webhook, messageId, threadId = EQUIP_THREAD_ID) {
  const url = new URL(webhook);
  url.pathname = `${url.pathname.replace(/\/$/, "")}/messages/${messageId}`;
  if (threadId) url.searchParams.set("thread_id", threadId);
  else url.searchParams.delete("thread_id");
  return url.toString();
}

// Link copiato da Discord (tasto destro › Copia link del messaggio):
// https://discord.com/channels/<server>/<canale o thread>/<messaggio>
export function parseMessageLink(text) {
  const m = (text || "").trim().match(/discord(?:app)?\.com\/channels\/(\d+|@me)\/(\d{5,25})\/(\d{5,25})/);
  return m ? { channelId: m[2], messageId: m[3] } : null;
}

export function embedProblems(embed) {
  const out = [];
  if (embed.description.length > 4096) out.push("La descrizione supera i 4096 caratteri.");
  for (const f of embed.fields) {
    if (f.value.length > 1024) out.push(`Il campo ${f.name} supera i 1024 caratteri.`);
  }
  return out;
}

// ---------------------------------------------------------------
// Turni di servizio degli Addetti ("Turno odierno"): stesso webhook delle
// consegne, nel thread dei turni di Chat Addetti.
// ---------------------------------------------------------------
export const SHIFT_THREAD_ID = "1534498850633547846";
export const SHIFT_COLOR = 0x00ff00;
export const SHIFT_THUMB = CREST_ICON;
export const SHIFT_AUTHOR_ICON = "https://i.imgur.com/6UB4lHp.png";
export const SHIFT_AUTHOR_NAME = "Sistema di Gestione Turnistica\u00a0 |\u00a0 by Ryze";
export const SHIFT_EDITED_COLOR = 16096779; // arancione dei turni modificati
export const SHIFT_EDIT_WINDOW_MS = 24 * 60 * 60 * 1000; // modifica ammessa entro 24 ore, una volta sola

function toMinutes(t) {
  const m = /^(\d{1,2}):(\d{2})$/.exec(t || "");
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
}

// Durata del turno, anche a cavallo della mezzanotte.
export function shiftMinutes(start, end) {
  const a = toMinutes(start);
  const b = toMinutes(end);
  if (a === null || b === null) return null;
  return b > a ? b - a : b + 1440 - a;
}

export const fmtDuration = (min) => (min == null ? "—" : `${Math.floor(min / 60)}h ${min % 60}m`);

const itDate = (iso) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || "");
  return m ? `${m[3]}/${m[2]}/${m[1]}` : iso || "";
};

// Tipo di turno dai ruoli Discord: Funzionario (anche se è pure Addetto)
// compila quello dei Funzionari, senza rapporto; solo Addetto quello degli
// Addetti, con il "📝 Rapporto di Servizio".
export const FUNZIONARIO_ROLE = "1063132285752332338";
export const shiftTipo = (roleIds) => ((roleIds || []).includes(FUNZIONARIO_ROLE) ? "funzionari" : "addetti");
export const SHIFT_TITLES = { addetti: "Turno di Servizio  -  Addetti", funzionari: "Turno di Servizio  -  Funzionari" };
export const SHIFT_EMBED_TITLES = { addetti: "Turno Odierno di Servizio Addetto", funzionari: "Turno Odierno di Servizio Funzionario" };
export const SHIFT_REPORT_MAX = 3500;

export function buildShiftEmbed({ discordId, matricola, date, start, end, tipo = "addetti", rapporto = "" }, when = new Date(), editedBy = "") {
  const embed = {
    color: editedBy ? SHIFT_EDITED_COLOR : SHIFT_COLOR,
    // in alto la firma con la foto; il titolo dice Addetto o Funzionario
    // (dal ruolo Discord); se è una modifica: "(Modificato)" e arancione
    author: { name: SHIFT_AUTHOR_NAME, icon_url: SHIFT_AUTHOR_ICON },
    title: (SHIFT_EMBED_TITLES[tipo] || SHIFT_EMBED_TITLES.addetti) + (editedBy ? " (Modificato)" : ""),
    thumbnail: { url: SHIFT_THUMB },
    fields: [
      { name: "🕒 Orario Inizio Servizio", value: start || BLANK, inline: true },
      { name: BLANK, value: BLANK, inline: true },
      { name: "🕒 Orario Fine Servizio", value: end || BLANK, inline: true },
      { name: "📌 Ore Totali", value: fmtDuration(shiftMinutes(start, end)), inline: true },
    ],
    footer: { text: `🏅 Matricola: ${matricola || "—"}\n⚙️ ID Discord: ${discordId}\n📅 Rapporto del: ${itDate(date)}${editedBy ? `\n✏️ Modificato da ${editedBy}` : ""}` },
    timestamp: when.toISOString(),
  };
  // Rapporto di Servizio sotto "Ore Totali": un campo (max 1024 caratteri su
  // Discord); se è più lungo continua nei campi successivi.
  if (tipo === "addetti") {
    const text = String(rapporto || "").trim() || BLANK;
    // spezzato a fine blocco (riga vuota), non a metà di una riga
    const chunks = [];
    let cur = "";
    for (const block of text.split("\n\n")) {
      const piece = cur ? `${cur}\n\n${block}` : block;
      if (piece.length > 1000 && cur) {
        chunks.push(cur);
        cur = block;
      } else cur = piece;
    }
    if (cur) chunks.push(cur);
    chunks.forEach((c, i) => {
      embed.fields.push({ name: i === 0 ? "📝 Rapporto di Servizio" : BLANK, value: c.slice(0, 1024), inline: false });
    });
  }
  return embed;
}

// ---------------------------------------------------------------
// Rapporto di Servizio guidato degli Addetti:
//   -- ENTRATA IN SERVIZIO --
//   10:00 | Entro in Servizio
//
//   -- SQUADRA VOLANTE --
//   10:10 | Inizio Servizio di Squadra Volante
//   12:15 | Fine Servizio di Squadra Volante
//
//   -- USCITA DAL SERVIZIO --
//   14:50 | Esco dal Servizio
// ---------------------------------------------------------------
export const REPORT_SERVICES = ["Squadra Volante", "Polizia Scientifica", "Squadra Mobile"];

const cleanName = (n) => String(n || "").replace(/\s+/g, " ").trim();

export function buildRapporto(entrata, servizi, uscita) {
  const blocks = [`-- ENTRATA IN SERVIZIO --\n${entrata} | Entro in Servizio`];
  for (const sv of servizi) {
    const nome = cleanName(sv.nome);
    if (!nome) continue;
    blocks.push(`-- ${nome.toUpperCase()} --\n${sv.inizio} | Inizio Servizio di ${nome}\n${sv.fine} | Fine Servizio di ${nome}`);
  }
  blocks.push(`-- USCITA DAL SERVIZIO --\n${uscita} | Esco dal Servizio`);
  return blocks.join("\n\n");
}

// Errore leggibile oppure null se il rapporto è completo.
export function checkRapporto(entrata, servizi, uscita) {
  if (!entrata) return "Indica l'orario di entrata in servizio.";
  if (!uscita) return "Indica l'orario di uscita dal servizio.";
  const done = servizi.filter((s) => cleanName(s.nome) || s.inizio || s.fine);
  if (!done.length) return "Aggiungi almeno un servizio svolto.";
  for (const s of done) {
    if (!cleanName(s.nome)) return "Un servizio non ha il nome.";
    if (!s.inizio || !s.fine) return `Indica inizio e fine di ${cleanName(s.nome)}.`;
  }
  return null;
}

// Rilegge un rapporto salvato per poterlo modificare; null se non è nel formato guidato.
export function parseRapporto(text) {
  const out = { entrata: "", uscita: "", servizi: [] };
  for (const line of String(text || "").split("\n")) {
    let m;
    if ((m = /^(\d{1,2}:\d{2}) \| Entro in Servizio$/.exec(line))) out.entrata = m[1].padStart(5, "0");
    else if ((m = /^(\d{1,2}:\d{2}) \| Esco dal Servizio$/.exec(line))) out.uscita = m[1].padStart(5, "0");
    else if ((m = /^(\d{1,2}:\d{2}) \| Inizio Servizio di (.+)$/.exec(line))) out.servizi.push({ nome: m[2], inizio: m[1].padStart(5, "0"), fine: "" });
    else if ((m = /^(\d{1,2}:\d{2}) \| Fine Servizio di (.+)$/.exec(line))) {
      const open = [...out.servizi].reverse().find((x) => x.nome === m[2] && !x.fine);
      if (open) open.fine = m[1].padStart(5, "0");
    }
  }
  return out.entrata && out.uscita ? out : null;
}
