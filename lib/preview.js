// "Account di prova": il responsabile vede la dashboard come un agente
// qualsiasi (grado e ruoli a scelta), senza uscire dal proprio accesso.
// Solo lettura di fatto: l'ID di prova non è nel roster, quindi le regole
// del database rifiutano ogni scrittura fatta a suo nome.
export const PREVIEW_EVENT = "iprp:preview";
export const PREVIEW_KEY = "iprp_preview";
export const PREVIEW_ID = "100000000000000000";

export function buildPreviewProfile({ nome, qualifica, roleIds }) {
  return {
    discordId: PREVIEW_ID,
    username: "account.prova",
    avatar: null,
    nome: (nome || "Agente di Prova").toUpperCase(),
    matricola: "PDS-0000",
    qualifica,
    roleIds,
    preview: true,
  };
}

export function startPreview(cfg) {
  const p = buildPreviewProfile(cfg);
  try {
    sessionStorage.setItem(PREVIEW_KEY, JSON.stringify(p));
  } catch {
    // archiviazione bloccata: la vista vale fino al prossimo ricaricamento
  }
  window.dispatchEvent(new CustomEvent(PREVIEW_EVENT, { detail: p }));
}

export function stopPreview() {
  try {
    sessionStorage.removeItem(PREVIEW_KEY);
  } catch {
    // niente da togliere
  }
  window.dispatchEvent(new CustomEvent(PREVIEW_EVENT, { detail: null }));
}

export function readPreview() {
  try {
    const p = JSON.parse(sessionStorage.getItem(PREVIEW_KEY) || "null");
    return p && p.preview ? p : null;
  } catch {
    return null;
  }
}
