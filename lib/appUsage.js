// App installata: come si riconosce che la dashboard gira "come app" e su che dispositivo.
export function isStandalone() {
  try {
    return Boolean(window.matchMedia?.("(display-mode: standalone)").matches || window.navigator.standalone === true);
  } catch {
    return false;
  }
}

// Tenere allineato con la regola /appUsage in firestore.rules.
export const PLATFORMS = ["Computer", "Android", "iPhone/iPad"];

export function detectPlatform() {
  const ua = window.navigator.userAgent || "";
  if (/iphone|ipad|ipod/i.test(ua)) return "iPhone/iPad";
  if (/android/i.test(ua)) return "Android";
  return "Computer";
}
