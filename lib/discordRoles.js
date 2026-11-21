// Ruoli del server IPRP nell'ordine in cui vanno mostrati (dall'alto).
// Nome esattamente come su Discord; colore #3498db salvo dove indicato.
// Per un ruolo nuovo basta aggiungere una riga qui. Quelli non presenti
// usano, se c'è, meta/discordRoles scritto dal workflow col bot, altrimenti
// mostrano l'ID.

export const GUILD_ID = "960929150808506368";

const DEFAULT_COLOR = 0x3498db;

const ROLES = [
  ["961236712871297054", "Polizia di Stato 👮"],
  ["1258920566631432202", "Dirigente Generale di P.S. 👮"],
  ["961233953728131122", "Dirigente Superiore 👮"],
  ["1385382952661160006", "Primo Dirigente 👮"],
  ["961233989203537990", "Vice Questore 👮"],
  ["1545381990495289424", "Vice Questore Aggiunto 👮"],
  ["1545382073240657971", "Commissario Capo 👮"],
  ["961233997931880458", "Commissario 👮"],
  ["1544301385246572625", "Vice Commissario 👮"],
  ["1410926622055338005", "Allievo Commissario 👮"],
  ["1544301195470970881", "Sostituto Commissario Coordinatore 👮"],
  ["1544301103150141450", "Sostituto Commissario 👮"],
  ["1544300946446880899", "Ispettore Superiore 👮"],
  ["1544300854109016134", "Ispettore Capo 👮"],
  ["961235834844110858", "Ispettore 👮"],
  ["1544300728841932900", "Vice Ispettore 👮"],
  ["1413148985668927589", "Allievo Ispettore 👮"],
  ["1544300566992265226", "Sovrintendente Capo Coordinatore 👮"],
  ["1544300638320726100", "Sovrintendente Capo 👮"],
  ["961235837603950632", "Sovrintendente 👮"],
  ["1544300454194843748", "Vice Sovrintendente 👮"],
  ["1413149039935094836", "Allievo Sovrintendente 👮"],
  ["1544300323265450066", "Assistente Capo Coordinatore 👮"],
  ["1544300261521232014", "Assistente Capo 👮"],
  ["961236292035821568", "Assistente 👮"],
  ["1536277157188337665", "Agente Scelto 👮"],
  ["961236293017284649", "Agente 👮"],
  ["1544300114380722226", "Agente in Prova 👮"],
  ["961236293885513758", "Allievo Agente 👮"],
  ["1420120054116384830", "Questore ⭐"],
  ["1538210466525085719", "Dirigenza 👮"],
  ["1420120142356021298", "Questore Vicario 🌟"],
  ["1063132285752332338", "Funzionario 👮"],
  ["992000985381740544", "Addetto 👮"],
  ["1271220907276239020", "Ufficio di Gabinetto 💼"],
  ["1099256183879118939", "Responsabile del Personale Operativo 👮"],
  ["991437369125380206", "Responsabile Gerarchia 👮"],
  ["1569046450380349510", "Resp. Colloqui 👮"],
  ["1068874218487431238", "Capo Reparto 🎖️", 0x206694],
  ["1536307200568463360", "Ufficio Ricorsi 💫"],
  ["1056552891495751680", "Reparto Mobile 🔰"],
  ["991304605583548436", "N.O.C.S 🥷"],
  ["991437062538530866", "Artificieri-Scientifica 🧬"],
  ["1459186105118363916", "DIGOS 🔎"],
  ["991436648606879754", "Squadra Mobile 🕵️"],
  ["1442544426126671994", "N.O.S. 👮"],
  ["991437028443045978", "Polizia Stradale 🚓"],
  ["991437375794327623", "Servizio Aereo 🚁"],
  ["1092475217328226395", "Polizia Penitenziaria ⛓️"],
  ["1213430060678389811", "U.O.P.I 👮"],
  ["1212889026135330936", "C.O 21 📞"],
  ["1092475755746828318", "Istruttore Scuola Allievi 🏫"],
  ["966379687225991170", "Forze dell'Ordine 👨‍✈️", 0x0053ce],
  ["961300649042137119", "Cittadino di IPRP 🕴", 0x2ecc71],
];

const STATIC_META = Object.fromEntries(
  ROLES.map(([id, name, color = DEFAULT_COLOR], i) => [
    id,
    { name, color, position: 10000 - i },
  ])
);

// Sessioni salvate prima di questa lista hanno alcuni ruoli per nome
// ("Vice Questore") invece che per ID.
const LEGACY_NAME_TO_ID = Object.fromEntries(
  ROLES.map(([id, name]) => [name.replace(/\s*[^\p{L}\p{N}.)]+$/u, ""), id])
);

// Ruoli "divisore" del server (es. "━━ Truppe ━━", "[ Divisioni ]"):
// simboli su entrambi i lati del nome e almeno una linea o parentesi.
const EDGE = /^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu;
const LINE = /[━─═—–\-_▬⎯=]{2,}|^[\s[【〈«(]+.*[\]】〉»)\s]+$/u;

function separatorLabel(name) {
  const trimmed = name.trim();
  const clean = trimmed.replace(EDGE, "").trim();
  if (!clean || clean === trimmed) return null;
  const bothEnds = /^[^\p{L}\p{N}]/u.test(trimmed) && /[^\p{L}\p{N}]$/u.test(trimmed);
  return bothEnds && LINE.test(trimmed) ? clean : null;
}

export function resolveRoles(ids, meta) {
  return [...new Set(ids.map((id) => LEGACY_NAME_TO_ID[id] || id))]
    .map((id) => {
      const m = STATIC_META[id] || meta?.[id];
      if (m) {
        return {
          id,
          name: m.name,
          color: m.color ? `#${m.color.toString(16).padStart(6, "0")}` : null,
          position: m.position ?? 0,
          icon: m.icon
            ? `https://cdn.discordapp.com/role-icons/${id}/${m.icon}.png?size=32`
            : null,
          emoji: m.emoji || null,
          known: true,
          separator: separatorLabel(m.name),
        };
      }
      const name = /^\d+$/.test(id) ? null : id;
      return { id, name: name || id, color: null, position: -1, known: Boolean(name) };
    })
    .sort((a, b) => b.position - a.position);
}

// true se tra i ruoli dell'utente (ID, o nomi delle sessioni vecchie) c'è
// almeno uno di quelli richiesti.
export function hasAnyRole(ids, wanted) {
  const have = new Set((ids || []).map((id) => LEGACY_NAME_TO_ID[id] || id));
  return wanted.some((id) => have.has(id));
}
