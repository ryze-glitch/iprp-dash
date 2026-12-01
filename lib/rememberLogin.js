// "Ricordami": scelta fatta nella schermata di accesso. Il ritorno da Discord
// riparte da zero, quindi la scelta passa da sessionStorage; la preferenza
// della casella resta in localStorage.
const CHOICE_KEY = "iprp_remember";
const PREF_KEY = "iprp_remember_pref";

export function getRememberPref() {
  try {
    return localStorage.getItem(PREF_KEY) === "1";
  } catch {
    return false;
  }
}

export function setRememberChoice(value) {
  try {
    localStorage.setItem(PREF_KEY, value ? "1" : "0");
    if (value) sessionStorage.setItem(CHOICE_KEY, "1");
    else sessionStorage.removeItem(CHOICE_KEY);
  } catch {
    /* storage non disponibile */
  }
}

export function takeRememberChoice() {
  try {
    const v = sessionStorage.getItem(CHOICE_KEY) === "1";
    sessionStorage.removeItem(CHOICE_KEY);
    return v;
  } catch {
    return false;
  }
}
