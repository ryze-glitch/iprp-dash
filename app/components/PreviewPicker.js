"use client";

import { useState } from "react";
import { Eye } from "lucide-react";
import { TIERS } from "@/lib/ranks";
import { ROLE_ACCESS } from "@/lib/hr";
import { startPreview } from "@/lib/preview";
import { Dialog, Field } from "./ui/Kit";

const ROLE_OPTIONS = [
  { id: ROLE_ACCESS.hrAccess.roles[0], label: "Addetto", note: "entra in Risorse Umane" },
  { id: ROLE_ACCESS.invAccess.roles[0], label: "Squadra Mobile", note: "entra in Investigativa" },
  { id: ROLE_ACCESS.staffAccess.roles[1], label: "Funzionario", note: "revisiona i rapporti" },
];

// Scelta dell'account di prova: nome, grado e ruoli Discord da simulare.
export default function PreviewPicker({ onClose }) {
  const [nome, setNome] = useState("Agente di Prova");
  const [qualifica, setQualifica] = useState("Agente");
  const [roleIds, setRoleIds] = useState([]);

  const toggle = (id) => setRoleIds((r) => (r.includes(id) ? r.filter((x) => x !== id) : [...r, id]));

  return (
    <Dialog title="Account di prova" kicker="Solo per il responsabile" onClose={onClose}>
      <div className="hr-card is-plain">
        <p className="hr-hint">
          Vedi la dashboard come la vedrebbe un agente con il grado e i ruoli che scegli: sezioni bloccate, home e pagine. Le
          azioni a suo nome vengono rifiutate, quindi non cambia niente nei dati.
        </p>
        <Field label="Nome">
          <input maxLength={40} value={nome} onChange={(e) => setNome(e.target.value)} />
        </Field>
        <Field label="Grado">
          <select value={qualifica} onChange={(e) => setQualifica(e.target.value)}>
            {TIERS.map((t) => (
              <optgroup key={t.key} label={t.name}>
                {t.ranks.map((r) => (
                  <option key={r}>{r}</option>
                ))}
              </optgroup>
            ))}
          </select>
        </Field>
        <div className="field">
          <span>Ruoli Discord</span>
          <div className="preview-roles">
            {ROLE_OPTIONS.map((r) => (
              <label key={r.id} className="preview-role">
                <input type="checkbox" checked={roleIds.includes(r.id)} onChange={() => toggle(r.id)} />
                <span>
                  <strong>{r.label}</strong>
                  <small>{r.note}</small>
                </span>
              </label>
            ))}
          </div>
        </div>
        <div className="hr-actions">
          <button type="button" className="btn-ghost" onClick={onClose}>
            Annulla
          </button>
          <button
            type="button"
            className="btn-accent"
            onClick={() => {
              startPreview({ nome: nome.trim(), qualifica, roleIds });
              onClose();
            }}
          >
            <Eye size={15} strokeWidth={2} />
            Entra come account di prova
          </button>
        </div>
      </div>
    </Dialog>
  );
}
