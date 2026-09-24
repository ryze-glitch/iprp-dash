"use client";

import { useEffect, useState } from "react";
import { Power } from "lucide-react";
import { tsMillis } from "@/lib/dates";
import { endDuty, fmtClock, startDuty } from "./useDuty";

// Inizio / fine servizio con il tempo trascorso.
export default function DutyButton({ profile, entry, compact = false }) {
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const on = Boolean(entry);
  const since = on ? tsMillis(entry.since) : 0;

  useEffect(() => {
    if (!on) return undefined;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [on]);

  async function toggle() {
    setBusy(true);
    try {
      if (on) await endDuty(entry, profile.discordId);
      else await startDuty(profile);
    } catch {
      /* lo stato live resta quello vero */
    }
    setBusy(false);
  }

  return (
    <button
      type="button"
      className={`duty-btn${on ? " is-on" : ""}${compact ? " is-compact" : ""}`}
      onClick={toggle}
      disabled={busy || (on && !since)}
      title={on ? "Termina il servizio" : "Inizia il servizio"}
    >
      <Power size={compact ? 13 : 15} strokeWidth={2.2} />
      <span>{on ? (since ? fmtClock(now - since) : "…") : compact ? "Fuori servizio" : "Inizia servizio"}</span>
      {on && !compact ? <em>Termina</em> : null}
    </button>
  );
}
