"use client";

import { useState } from "react";
import Markdown from "./Markdown";
import { FormatToolbar, useFormatting } from "./useFormatting";

// Testo lungo con grassetto/corsivo/sottolineato e anteprima.
export default function RichText({ label, value, onChange, rows = 8, max = 8000, placeholder }) {
  const [preview, setPreview] = useState(false);
  const fmt = useFormatting();

  return (
    <div className="field">
      <div className="field-head">
        <span>{label}</span>
        <div className="seg">
          <button type="button" className={preview ? "" : "is-active"} onClick={() => setPreview(false)}>
            Scrivi
          </button>
          <button type="button" className={preview ? "is-active" : ""} onClick={() => setPreview(true)}>
            Anteprima
          </button>
        </div>
      </div>
      {preview ? (
        <Markdown className="md-preview" text={value || "*Niente da mostrare*"} />
      ) : (
        <>
          <FormatToolbar fmt={fmt} />
          <textarea rows={rows} maxLength={max} placeholder={placeholder} {...fmt.bind("text", value, onChange)} />
        </>
      )}
      <small className="hr-hint">
        **grassetto**, *corsivo*, __sottolineato__, &gt; citazione, - elenco · {value.length}/{max}
      </small>
    </div>
  );
}
