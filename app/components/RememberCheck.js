"use client";

import { useEffect, useState } from "react";
import { getRememberPref, setRememberChoice } from "@/lib/rememberLogin";

// Casella "Ricorda il mio accesso": la scelta vale al click su "Accedi con Discord".
export default function RememberCheck() {
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    const pref = getRememberPref();
    setChecked(pref);
    setRememberChoice(pref);
  }, []);

  return (
    <label className="login-remember">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => {
          setChecked(e.target.checked);
          setRememberChoice(e.target.checked);
        }}
      />
      <span>
        Ricorda il mio accesso su questo dispositivo
        <small>Resti connesso fino a 30 giorni. Non usarlo su computer condivisi.</small>
      </span>
    </label>
  );
}
