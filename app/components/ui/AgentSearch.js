"use client";

import { useMemo, useState } from "react";
import { UserSearch, X } from "lucide-react";
import { rankLabel } from "@/lib/ranks";

export function AgentSearch({ roster, onPick, exclude = [], placeholder = "Cerca un agente per nome o matricola" }) {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const matches = useMemo(() => {
    const t = q.trim().toLowerCase();
    if (!roster || !t) return [];
    const skip = new Set(exclude);
    return roster
      .filter((a) => !skip.has(a.id))
      .filter((a) => a.nome.toLowerCase().includes(t) || (a.matricola || "").toLowerCase().includes(t))
      .slice(0, 8);
  }, [roster, q, exclude]);

  return (
    <div className="hr-picker">
      <label className="hr-input-icon">
        <UserSearch size={15} strokeWidth={1.9} />
        <input
          type="search"
          placeholder={roster ? placeholder : "Caricamento roster…"}
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 120)}
        />
      </label>
      {open && matches.length ? (
        <ul className="hr-picker-list">
          {matches.map((a) => (
            <li key={a.id}>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  onPick(a);
                  setQ("");
                  setOpen(false);
                }}
              >
                <span>{a.nome}</span>
                <small>
                  {a.matricola} · {rankLabel(a.qualifica)}
                </small>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

// Più agenti: ricerca + elenco a "chip" rimovibili.
export function AgentMultiPicker({ roster, value, onChange, placeholder }) {
  const byId = useMemo(() => new Map((roster || []).map((a) => [a.id, a])), [roster]);
  return (
    <div className="agent-multi">
      <AgentSearch
        roster={roster}
        exclude={value}
        placeholder={placeholder}
        onPick={(a) => onChange([...value, a.id])}
      />
      {value.length ? (
        <ul className="agent-chips">
          {value.map((id) => (
            <li key={id}>
              {byId.get(id)?.nome || id}
              <button type="button" aria-label="Rimuovi" onClick={() => onChange(value.filter((x) => x !== id))}>
                <X size={12} strokeWidth={2.4} />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
