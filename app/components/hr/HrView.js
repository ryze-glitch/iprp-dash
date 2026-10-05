"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { stepSwap } from "@/lib/motion";
import { CalendarClock, Lock, PackageCheck, ShieldCheck } from "lucide-react";
import EquipmentRelease from "./EquipmentRelease";
import AccessManager from "./AccessManager";
import StaffShifts from "./StaffShifts";
import { useAccess, useHrAccess } from "./useHr";

export default function HrView({ profile }) {
  const { allowed: hrAllowed, isOwner } = useHrAccess(profile);
  // Addetti e Funzionari (ruolo Discord) registrano i turni di servizio
  const { allowed: staffAllowed } = useAccess("staffAccess", profile);
  const allowed = hrAllowed || staffAllowed ? true : hrAllowed === undefined ? undefined : false;
  const [tab, setTab] = useState(null);
  const current = tab || (hrAllowed ? "equip" : "shifts");

  if (allowed === undefined) {
    return <p className="tb-empty">Verifica accesso…</p>;
  }

  if (!allowed) {
    return (
      <div className="hr-denied">
        <Lock size={22} strokeWidth={1.8} />
        <h3>Accesso riservato</h3>
        <p>
          Risorse Umane è per chi ha il ruolo Addetto o Funzionario su Discord. Se hai appena ricevuto il ruolo premi
          “Aggiorna” nella barra delle azioni, altrimenti chiedi al responsabile di abilitarti.
        </p>
      </div>
    );
  }

  return (
    <div className="hr">
      <div className="tabs hr-tabs" role="tablist">
        {hrAllowed ? (
          <button className={`tab${current === "equip" ? " is-active" : ""}`} role="tab" aria-selected={current === "equip"} onClick={() => setTab("equip")}>
            <PackageCheck size={13} strokeWidth={2} />
            Rilascio Equipaggiamento
          </button>
        ) : null}
        <button className={`tab${current === "shifts" ? " is-active" : ""}`} role="tab" aria-selected={current === "shifts"} onClick={() => setTab("shifts")}>
          <CalendarClock size={13} strokeWidth={2} />
          Turni di Servizio
        </button>
        {isOwner ? (
          <button className={`tab${current === "access" ? " is-active" : ""}`} role="tab" aria-selected={current === "access"} onClick={() => setTab("access")}>
            <ShieldCheck size={13} strokeWidth={2} />
            Gestione accessi
          </button>
        ) : null}
      </div>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div className="hr-panel" key={current} {...stepSwap}>
          {current === "access" && isOwner ? (
            <AccessManager profile={profile} />
          ) : current === "shifts" || !hrAllowed ? (
            <StaffShifts profile={profile} />
          ) : (
            <EquipmentRelease profile={profile} />
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
