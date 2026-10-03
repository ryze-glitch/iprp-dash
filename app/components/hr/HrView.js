"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { stepSwap } from "@/lib/motion";
import { Lock, PackageCheck, ShieldCheck } from "lucide-react";
import EquipmentRelease from "./EquipmentRelease";
import AccessManager from "./AccessManager";
import { useHrAccess } from "./useHr";

export default function HrView({ profile }) {
  const { allowed, isOwner } = useHrAccess(profile);
  const [tab, setTab] = useState("equip");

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
        <button
          className={`tab${tab === "equip" ? " is-active" : ""}`}
          role="tab"
          aria-selected={tab === "equip"}
          onClick={() => setTab("equip")}
        >
          <PackageCheck size={13} strokeWidth={2} />
          Rilascio Equipaggiamento
        </button>
        {isOwner ? (
          <button
            className={`tab${tab === "access" ? " is-active" : ""}`}
            role="tab"
            aria-selected={tab === "access"}
            onClick={() => setTab("access")}
          >
            <ShieldCheck size={13} strokeWidth={2} />
            Gestione accessi
          </button>
        ) : null}
      </div>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div className="hr-panel" key={tab} {...stepSwap}>
          {tab === "access" && isOwner ? <AccessManager profile={profile} /> : <EquipmentRelease profile={profile} />}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
