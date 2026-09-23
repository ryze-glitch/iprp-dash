"use client";

import { useEffect, useMemo, useState } from "react";
import { doc, serverTimestamp, setDoc } from "firebase/firestore";
import { Check, Crown, Eye, EyeOff, Search, UserMinus, UserPlus, Webhook } from "lucide-react";
import { db } from "@/lib/firebaseClient";
import { HR_OWNER_ID } from "@/lib/hr";
import { rankLabel } from "@/lib/ranks";
import { useAccessMembers, useEquipCounter, useHrConfig, useRoster } from "./useHr";

const WEBHOOK_RE = /^https:\/\/(?:canary\.|ptb\.)?discord(?:app)?\.com\/api\/webhooks\/\d+\/[\w-]+$/;

function WebhookSettings({ profile }) {
  const config = useHrConfig();
  const counter = useEquipCounter();
  const [url, setUrl] = useState("");
  const [show, setShow] = useState(false);
  const [last, setLast] = useState("");
  const [status, setStatus] = useState(null);

  useEffect(() => {
    if (config) setUrl(config.equipWebhook || "");
  }, [config]);
  useEffect(() => {
    if (counter !== null) setLast(String(counter));
  }, [counter]);

  async function saveWebhook() {
    const clean = url.trim();
    if (clean && !WEBHOOK_RE.test(clean)) {
      return setStatus({ kind: "error", text: "Non sembra un URL webhook di Discord valido." });
    }
    setStatus({ kind: "busy", text: "Verifica del webhook…" });
    let info = null;
    if (clean) {
      try {
        const res = await fetch(clean);
        if (!res.ok) {
          return setStatus({ kind: "error", text: "Discord non riconosce questo webhook (eliminato o URL errato)." });
        }
        info = await res.json();
      } catch {
        // rete o browser hanno bloccato la verifica: si salva comunque
      }
    }
    try {
      await setDoc(doc(db, "hrConfig", "main"), { equipWebhook: clean, updatedBy: profile.discordId, updatedAt: serverTimestamp() });
    } catch {
      return setStatus({ kind: "error", text: "Salvataggio non riuscito." });
    }
    if (!clean) return setStatus({ kind: "ok", text: "Webhook rimosso." });
    setStatus({
      kind: "ok",
      text: info ? `Webhook salvato e verificato: "${info.name}".` : "Webhook salvato (non è stato possibile verificarlo ora).",
    });
  }

  async function saveCounter() {
    const n = Number(last);
    if (!Number.isInteger(n) || n < 0) return setStatus({ kind: "error", text: "Il numero deve essere un intero positivo." });
    try {
      await setDoc(doc(db, "hrConfig", "equipCounter"), { value: n, by: profile.discordId, updatedAt: serverTimestamp() });
      setStatus({ kind: "ok", text: `Numerazione aggiornata: la prossima consegna sarà la #${n + 1}.` });
    } catch {
      setStatus({ kind: "error", text: "Salvataggio non riuscito." });
    }
  }

  return (
    <section className="hr-card">
      <h3>
        <Webhook size={15} strokeWidth={2} /> Rilascio Equipaggiamento
      </h3>
      <label>
        <span>URL webhook Discord</span>
        <div className="hr-inline">
          <input
            type={show ? "text" : "password"}
            placeholder="https://discord.com/api/webhooks/…"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            autoComplete="off"
          />
          <button type="button" className="hr-icon-btn" onClick={() => setShow((s) => !s)} aria-label={show ? "Nascondi" : "Mostra"}>
            {show ? <EyeOff size={15} strokeWidth={1.9} /> : <Eye size={15} strokeWidth={1.9} />}
          </button>
          <button type="button" className="btn-accent" onClick={saveWebhook}>
            <Check size={14} strokeWidth={2.2} />
            Salva
          </button>
        </div>
      </label>
      <label>
        <span>Ultima consegna già inviata</span>
        <div className="hr-inline">
          <input type="number" min="0" value={last} onChange={(e) => setLast(e.target.value)} />
          <button type="button" className="btn-ghost" onClick={saveCounter}>
            Imposta
          </button>
        </div>
        <small className="hr-hint">La prossima consegna userà questo numero + 1.</small>
      </label>
      {status ? <p className={`hr-status is-${status.kind}`}>{status.text}</p> : null}
    </section>
  );
}

// Elenco abilitati di una sezione riservata (col: hrAccess, invAccess).
export function AccessList({ profile, col, title }) {
  const roster = useRoster();
  const members = useAccessMembers(col, true);
  const [q, setQ] = useState("");
  const [error, setError] = useState(null);

  const memberIds = useMemo(() => new Set((members || []).map((m) => m.id)), [members]);
  const candidates = useMemo(() => {
    const t = q.trim().toLowerCase();
    if (!roster || !t) return [];
    return roster
      .filter((a) => a.id !== HR_OWNER_ID && !memberIds.has(a.id))
      .filter((a) => a.nome.toLowerCase().includes(t) || (a.matricola || "").toLowerCase().includes(t))
      .slice(0, 8);
  }, [roster, q, memberIds]);

  async function setAccess(agent, active) {
    setError(null);
    try {
      await setDoc(doc(db, col, agent.id), {
        nome: agent.nome,
        matricola: agent.matricola || "",
        qualifica: agent.qualifica || "",
        active,
        updatedBy: profile.discordId,
        updatedAt: serverTimestamp(),
      });
    } catch {
      setError("Operazione non riuscita. Riprova.");
    }
  }

  return (
    <section className="hr-card">
      <h3>{title}</h3>
      <p className="hr-hint">
        Solo tu puoi aggiungere o togliere persone. Le modifiche valgono subito, anche per chi ha già la pagina aperta.
      </p>
      <label className="hr-input-icon">
        <Search size={15} strokeWidth={1.9} />
        <input type="search" placeholder="Cerca un agente da abilitare" value={q} onChange={(e) => setQ(e.target.value)} />
      </label>
      {candidates.length ? (
        <ul className="hr-people">
          {candidates.map((a) => (
            <li key={a.id}>
              <div>
                <strong>{a.nome}</strong>
                <small>
                  {a.matricola} · {rankLabel(a.qualifica)}
                </small>
              </div>
              <button type="button" className="btn-accent" onClick={() => setAccess(a, true).then(() => setQ(""))}>
                <UserPlus size={14} strokeWidth={2} />
                Abilita
              </button>
            </li>
          ))}
        </ul>
      ) : null}

      <p className="hr-subtitle">Abilitati</p>
      <ul className="hr-people">
        <li className="is-owner">
          <div>
            <strong>
              <Crown size={13} strokeWidth={2} /> {profile.discordId === HR_OWNER_ID ? profile.nome : "Responsabile"}
            </strong>
            <small>Responsabile · accesso permanente</small>
          </div>
        </li>
        {members === null ? <li className="tb-empty">Caricamento…</li> : null}
        {members?.map((m) => (
          <li key={m.id}>
            <div>
              <strong>{m.nome}</strong>
              <small>
                {m.matricola} · {rankLabel(m.qualifica)}
              </small>
            </div>
            <button type="button" className="btn-ghost is-danger" onClick={() => setAccess({ id: m.id, ...m }, false)}>
              <UserMinus size={14} strokeWidth={2} />
              Rimuovi
            </button>
          </li>
        ))}
      </ul>
      {error ? <p className="hr-status is-error">{error}</p> : null}
    </section>
  );
}

export default function AccessManager({ profile }) {
  return (
    <div className="hr-access">
      <AccessList profile={profile} col="hrAccess" title="Chi può entrare in Risorse Umane" />
      <AccessList profile={profile} col="invAccess" title="Chi può entrare in Investigativa" />
      <WebhookSettings profile={profile} />
    </div>
  );
}
