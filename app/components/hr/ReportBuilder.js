"use client";

import { Plus, X } from "lucide-react";
import { REPORT_SERVICES } from "@/lib/hr";

// Rapporto di Servizio guidato: entrata, servizi svolti (nome + inizio + fine), uscita.
export default function ReportBuilder({ entrata, onEntrata, uscita, onUscita, servizi, setServizi }) {
  const setServizio = (i, patch) => setServizi((l) => l.map((x, k) => (k === i ? { ...x, ...patch } : x)));
  return (
      <div className="rp-builder">
        <h4>📝 Rapporto di Servizio</h4>
        <div className="rp-fixed">
          <span className="rp-tag">ENTRATA IN SERVIZIO</span>
          <input type="time" aria-label="Entrata in servizio" value={entrata} onChange={(e) => onEntrata(e.target.value)} />
          <small>Entro in Servizio</small>
        </div>
        {servizi.map((sv, i) => (
          <div className="rp-service" key={i}>
            <div className="rp-service-head">
              <input
                list="rp-servizi"
                placeholder="Servizio (es. Squadra Volante)"
                aria-label="Nome del servizio"
                value={sv.nome}
                onChange={(e) => setServizio(i, { nome: e.target.value })}
              />
              <button type="button" className="hr-icon-btn" aria-label="Rimuovi servizio" disabled={servizi.length === 1} onClick={() => setServizi((l) => l.filter((_, k) => k !== i))}>
                <X size={14} strokeWidth={2} />
              </button>
            </div>
            <div className="rp-times">
              <label>
                <span>Inizio servizio</span>
                <input type="time" value={sv.inizio} onChange={(e) => setServizio(i, { inizio: e.target.value })} />
              </label>
              <label>
                <span>Fine servizio</span>
                <input type="time" value={sv.fine} onChange={(e) => setServizio(i, { fine: e.target.value })} />
              </label>
            </div>
          </div>
        ))}
        <datalist id="rp-servizi">
          {REPORT_SERVICES.map((n) => (
            <option key={n} value={n} />
          ))}
        </datalist>
        <button type="button" className="btn-ghost rp-add" onClick={() => setServizi((l) => [...l, { nome: "", inizio: "", fine: "" }])}>
          <Plus size={14} strokeWidth={2} />
          Aggiungi servizio
        </button>
        <div className="rp-fixed">
          <span className="rp-tag">USCITA DAL SERVIZIO</span>
          <input type="time" aria-label="Uscita dal servizio" value={uscita} onChange={(e) => onUscita(e.target.value)} />
          <small>Esco dal Servizio</small>
        </div>
      </div>

  );
}
