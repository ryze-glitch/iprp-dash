// Nomi, colori e ordine dei ruoli arrivano da Firestore (meta/discordRoles),
// scritti dal workflow "Sync Discord roles" tramite il bot. ROLE_NAMES resta
// solo come ripiego finché quella sincronizzazione non è mai girata.

export const GUILD_ID = "960929150808506368";

export const ROLE_NAMES = {
  "961236712871297054": "Polizia di Stato",
  "1258920566631432202": "Dirigente Generale di P.S.",
  "961233953728131122": "Dirigente Superiore",
  "1385382952661160006": "Primo Dirigente",
  "961233989203537990": "Vice Questore",
};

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

const WIDE_CHARS = 11;

export function resolveRoles(ids, meta) {
  return ids
    .map((id) => {
      const m = meta?.[id];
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
      const name = ROLE_NAMES[id] || (/^\d+$/.test(id) ? null : id);
      return { id, name: name || id, color: null, position: -1, known: Boolean(name) };
    })
    .sort((a, b) => b.position - a.position)
    .map((r) => ({ ...r, wide: Boolean(r.separator) || !r.known || Array.from(r.name).length > WIDE_CHARS }));
}
