"use client";

import { X } from "lucide-react";
import { CORPI } from "@/lib/arresti/regole";
import { Field } from "../../ui/Kit";

// Dati del verbale: quelli letti dallo screenshot si controllano e si correggono qui, prima dell'analisi.
function Scelte({ label, scelti, voci, onChange, aggiungi }) {
  const gruppi = [...new Set(voci.map((v) => v.gruppo || ""))];
  const libere = voci.filter((v) => !scelti.includes(v.id));
  return (
    <div className="va-scelte">
      <span className="va-label">{label}</span>
      {scelti.length ? (
        <ul>
          {scelti.map((id) => {
            const v = voci.find((x) => x.id === id);
            return (
              <li key={id}>
                <span>
                  <strong>{v?.art || id}</strong> {v?.nome}
                </span>
                <button type="button" onClick={() => onChange(scelti.filter((x) => x !== id))} aria-label={`Togli ${v?.art || id}`}>
                  <X size={13} strokeWidth={2.2} />
                </button>
              </li>
            );
          })}
        </ul>
      ) : null}
      <select value="" onChange={(e) => e.target.value && onChange([...scelti, e.target.value])} aria-label={aggiungi} className="is-placeholder">
        <option value="">{aggiungi}</option>
        {gruppi.map((g) => {
          const opz = libere.filter((v) => (v.gruppo || "") === g).map((v) => (
            <option key={v.id} value={v.id}>
              {v.art} {v.nome}
            </option>
          ));
          return g ? (
            <optgroup key={g} label={g}>
              {opz}
            </optgroup>
          ) : (
            opz
          );
        })}
      </select>
    </div>
  );
}

const numero = (t) => (t.replace(/\D/g, "") === "" ? null : Number(t.replace(/\D/g, "").slice(0, 8)));

export default function Dati({ v, dubbi, norme, onChange }) {
  const dai = (campo) => (val) => onChange({ ...v, [campo]: val });
  const dubbio = (campo) => {
    const d = dubbi.find((x) => x.campo === campo);
    if (!d || (Array.isArray(v[campo]) ? v[campo].length : v[campo] !== "" && v[campo] !== null)) return undefined;
    return d.letto ? `Letto «${d.letto}»: completa a mano` : "Non letto: compila se lo sai";
  };
  const testo = (campo, label, extra = {}) => (
    <Field label={label} hint={dubbio(campo)}>
      <input value={v[campo]} onChange={(e) => dai(campo)(e.target.value)} {...extra} />
    </Field>
  );
  const area = (campo, label, righe, esempio) => (
    <Field label={label} hint={dubbio(campo)}>
      <textarea rows={righe} placeholder={esempio} value={v[campo]} onChange={(e) => dai(campo)(e.target.value)} />
    </Field>
  );
  const cifra = (campo, label, extra = {}) => (
    <Field label={label} hint={dubbio(campo)}>
      <input inputMode="numeric" value={v[campo] ?? ""} onChange={(e) => dai(campo)(numero(e.target.value))} {...extra} />
    </Field>
  );
  const ora = (campo, label) => (
    <Field label={label} hint={dubbio(campo)}>
      <input type="datetime-local" value={v[campo]} onChange={(e) => dai(campo)(e.target.value.slice(0, 16))} />
    </Field>
  );
  return (
    <div className="va-dati">
      <section className="hr-card">
        <h3>Generalità e reati</h3>
        <div className="va-due">
          {testo("nome", "Nome e cognome")}
          <Field label="Data di nascita" hint={dubbio("nascita")}>
            <input type="date" value={v.nascita} onChange={(e) => dai("nascita")(e.target.value)} />
          </Field>
        </div>
        <Scelte label="Reati contestati" scelti={v.reati} voci={norme.reati} onChange={dai("reati")} aggiungi="Aggiungi un reato" />
        {v.ignoti.length ? (
          <div className="va-ignoti">
            {v.ignoti.map((t) => (
              <p key={t} className="hr-status is-warn">
                Non è nel vademecum: «{t}»
                <button type="button" onClick={() => dai("ignoti")(v.ignoti.filter((x) => x !== t))} aria-label="Togli">
                  <X size={13} strokeWidth={2.2} />
                </button>
              </p>
            ))}
          </div>
        ) : null}
        <Scelte label="Illeciti stradali" scelti={v.cds} voci={norme.cds} onChange={dai("cds")} aggiungi="Aggiungi un illecito stradale" />
      </section>

      <section className="hr-card">
        <h3>Sanzioni e oggetti</h3>
        <div className="va-due">
          {cifra("mesi", "Mesi di reclusione")}
          {cifra("multa", "Sanzioni pecuniarie (€)")}
        </div>
        {area("sequestri", "Oggetti sequestrati, armadietto e seriali", 2)}
      </section>

      <section className="hr-card">
        <h3>Accaduto</h3>
        {area("descrizione", "Descrizione", 6)}
        {area("complici", "Complici noti", 2, "Uno per riga: Nome Cognome - gg/mm/aaaa")}
        {area("note", "Note", 2)}
        <div className="va-due">
          {ora("fatti", "Data e ora dell'accaduto")}
          {ora("arresto", "Data e ora dell'arresto")}
          {ora("registrato", v.rettifica ? "Rettifica su Discord" : "Registrato su Discord")}
          {v.rettifica ? ora("registratoOriginale", "Prima registrazione") : null}
        </div>
        <label className="va-spunta">
          <input type="checkbox" checked={v.rettifica} onChange={(e) => dai("rettifica")(e.target.checked)} />
          <span>È la rettifica di un modulo già registrato</span>
        </label>
      </section>

      <section className="hr-card">
        <h3>Corpo e firme</h3>
        <div className="va-corpi" role="group" aria-label="Corpo che ha eseguito l'arresto">
          {CORPI.map((c) => (
            <button key={c} type="button" className={`tab${v.corpi.includes(c) ? " is-active" : ""}`} aria-pressed={v.corpi.includes(c)} onClick={() => dai("corpi")(v.corpi.includes(c) ? v.corpi.filter((x) => x !== c) : [...v.corpi, c])}>
              {c}
            </button>
          ))}
        </div>
        {area("firme", "Firme degli operatori", 2)}
      </section>

      <section className="hr-card">
        <h3>Dati fuori dal modulo</h3>
        <p className="hr-hint">Compilali solo se li hai controllati: se restano vuoti il report non li dà per scontati.</p>
        <div className="va-due">
          {cifra("fedina", "Mesi già in fedina", { placeholder: "Da controllare" })}
          <Field label="Precedenti pertinenti">
            <select value={v.precedenti} onChange={(e) => dai("precedenti")(e.target.value)}>
              <option value="">Da controllare</option>
              <option value="si">Sì</option>
              <option value="no">No</option>
            </select>
          </Field>
          <Field label="Porto d'armi">
            <select value={v.pda} onChange={(e) => dai("pda")(e.target.value)}>
              <option value="">Da controllare</option>
              <option value="valido">Valido</option>
              <option value="assente">Assente</option>
            </select>
          </Field>
        </div>
      </section>
    </div>
  );
}
