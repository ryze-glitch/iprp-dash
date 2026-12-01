"use client";

import { useEffect, useMemo, useState } from "react";
import { doc, onSnapshot, serverTimestamp, setDoc } from "firebase/firestore";
import { Bell, Check, Crown, Eye, EyeOff, Search, Send, UserMinus, UserPlus, Webhook } from "lucide-react";
import { db } from "@/lib/firebaseClient";
import { logAction } from "@/lib/audit";
import { DISCORD_KINDS, NOTIFY_KINDS } from "@/lib/notify";
import { ROLE_ACCESS, isOwnerId } from "@/lib/hr";
import { rankLabel } from "@/lib/ranks";
import AppUsageList from "./AppUsageList";
import HierarchyLog from "./HierarchyLog";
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
      logAction(profile, "impostazioni", clean ? "Aggiornato il webhook del Rilascio Equipaggiamento" : "Rimosso il webhook del Rilascio Equipaggiamento");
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
            // campo di testo mascherato, non "password": così il browser
            // non propone di salvare l'URL del webhook come password
            type="text"
            className={show ? "" : "is-masked"}
            name="discord-webhook"
            placeholder="https://discord.com/api/webhooks/…"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            autoComplete="off"
            spellCheck={false}
            data-1p-ignore=""
            data-lpignore="true"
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

// Avvisi pubblici della dashboard anche su un canale Discord.
function NotifySettings({ profile }) {
  const [url, setUrl] = useState("");
  const [events, setEvents] = useState({});
  const [show, setShow] = useState(false);
  const [status, setStatus] = useState(null);

  useEffect(
    () =>
      onSnapshot(
        doc(db, "notifyConfig", "main"),
        (snap) => {
          const d = snap.exists() ? snap.data() : {};
          setUrl(d.webhook || "");
          setEvents(d.events || {});
        },
        () => {}
      ),
    []
  );

  const on = (k) => events[k] !== false;

  async function save() {
    const clean = url.trim();
    if (clean && !WEBHOOK_RE.test(clean)) return setStatus({ kind: "error", text: "Non sembra un URL webhook di Discord valido." });
    const flags = Object.fromEntries(DISCORD_KINDS.map((k) => [k, on(k)]));
    try {
      await setDoc(doc(db, "notifyConfig", "main"), { webhook: clean, events: flags, updatedBy: profile.discordId, updatedAt: serverTimestamp() });
      logAction(profile, "impostazioni", clean ? "Aggiornati gli avvisi Discord" : "Disattivati gli avvisi Discord", {
        detail: DISCORD_KINDS.filter((k) => flags[k]).map((k) => NOTIFY_KINDS[k]).join(", "),
      });
      setStatus({ kind: "ok", text: clean ? "Avvisi Discord salvati." : "Avvisi Discord disattivati." });
    } catch {
      setStatus({ kind: "error", text: "Salvataggio non riuscito." });
    }
  }

  async function test() {
    setStatus({ kind: "busy", text: "Invio del messaggio di prova…" });
    try {
      const res = await fetch(url.trim(), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          embeds: [{ title: "Avvisi della dashboard attivi", description: `Configurati da ${profile.nome}.`, color: 0x9ed7ff }],
        }),
      });
      setStatus(res.ok ? { kind: "ok", text: "Messaggio di prova inviato: controlla il canale." } : { kind: "error", text: "Discord ha rifiutato il messaggio." });
    } catch {
      setStatus({ kind: "error", text: "Discord non raggiungibile." });
    }
  }

  return (
    <section className="hr-card">
      <h3>
        <Bell size={15} strokeWidth={2} /> Avvisi su Discord
      </h3>
      <p className="hr-hint">Le novità pubbliche della dashboard vengono pubblicate anche in un canale Discord, con il link alla sezione.</p>
      <label>
        <span>URL webhook del canale avvisi</span>
        <div className="hr-inline">
          <input
            // campo di testo mascherato, non "password": così il browser
            // non propone di salvare l'URL del webhook come password
            type="text"
            className={show ? "" : "is-masked"}
            name="discord-webhook"
            placeholder="https://discord.com/api/webhooks/…"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            autoComplete="off"
            spellCheck={false}
            data-1p-ignore=""
            data-lpignore="true"
          />
          <button type="button" className="hr-icon-btn" onClick={() => setShow((x) => !x)} aria-label={show ? "Nascondi" : "Mostra"}>
            {show ? <EyeOff size={15} strokeWidth={1.9} /> : <Eye size={15} strokeWidth={1.9} />}
          </button>
        </div>
      </label>
      <div className="notify-kinds">
        {DISCORD_KINDS.map((k) => (
          <label key={k} className="check-row">
            <input type="checkbox" checked={on(k)} onChange={(e) => setEvents((x) => ({ ...x, [k]: e.target.checked }))} />
            <span>{NOTIFY_KINDS[k]}</span>
          </label>
        ))}
      </div>
      <div className="hr-actions">
        <button type="button" className="btn-ghost" onClick={test} disabled={!WEBHOOK_RE.test(url.trim())}>
          <Send size={14} strokeWidth={2} />
          Prova
        </button>
        <button type="button" className="btn-accent" onClick={save}>
          <Check size={14} strokeWidth={2.2} />
          Salva
        </button>
      </div>
      {status ? <p className={`hr-status is-${status.kind}`}>{status.text}</p> : null}
    </section>
  );
}

// Elenco abilitati di una sezione riservata (col: hrAccess, invAccess).
export function AccessList({ profile, col, title }) {
  const roster = useRoster();
  const rule = ROLE_ACCESS[col];
  const allMembers = useAccessMembers(col, true);
  // Investigativa: contano solo gli accessi automatici per ruolo
  const members = allMembers && (rule.manual ? allMembers : allMembers.filter((m) => m.auto));
  const [q, setQ] = useState("");
  const [error, setError] = useState(null);

  const memberIds = useMemo(() => new Set((members || []).map((m) => m.id)), [members]);
  const candidates = useMemo(() => {
    const t = q.trim().toLowerCase();
    if (!roster || !t) return [];
    return roster
      .filter((a) => !isOwnerId(a.id) && !memberIds.has(a.id))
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
      logAction(profile, "accessi", `${active ? "Abilitato" : "Rimosso"} ${agent.nome}`, {
        detail: col === "invAccess" ? "Investigativa" : "Risorse Umane",
      });
    } catch {
      setError("Operazione non riuscita. Riprova.");
    }
  }

  return (
    <section className="hr-card">
      <h3>{title}</h3>
      <p className="hr-hint">
        {rule.manual
          ? `Entra in automatico chi ha il ruolo ${rule.label} su Discord. In più puoi abilitare a mano altre persone: solo tu puoi aggiungerle o toglierle, e le modifiche valgono subito.`
          : `Entra solo chi ha il ruolo ${rule.label} su Discord: per dare o togliere l'accesso cambia il ruolo sul server. L'elenco si aggiorna quando la persona apre la dashboard.`}
      </p>
      {rule.manual ? (
        <label className="hr-input-icon">
          <Search size={15} strokeWidth={1.9} />
          <input type="search" placeholder="Cerca un agente da abilitare" value={q} onChange={(e) => setQ(e.target.value)} />
        </label>
      ) : null}
      {rule.manual && candidates.length ? (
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

      <p className="hr-subtitle">{rule.manual ? "Abilitati" : `Con il ruolo ${rule.label}`}</p>
      <ul className="hr-people">
        <li className="is-owner">
          <div>
            <strong>
              <Crown size={13} strokeWidth={2} /> {isOwnerId(profile.discordId) ? profile.nome : "Responsabile"}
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
                {m.auto ? ` · ruolo ${rule.label}` : " · abilitato a mano"}
              </small>
            </div>
            {m.auto ? (
              <span className="badge is-info">Ruolo Discord</span>
            ) : (
              <button type="button" className="btn-ghost is-danger" onClick={() => setAccess({ id: m.id, ...m }, false)}>
                <UserMinus size={14} strokeWidth={2} />
                Rimuovi
              </button>
            )}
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
      <NotifySettings profile={profile} />
      <HierarchyLog />
      <AppUsageList />
    </div>
  );
}
