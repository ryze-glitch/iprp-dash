"use client";

import { useRef, useState } from "react";
import { Bold, Italic, Underline } from "lucide-react";

const MARKS = { b: "**", i: "*", u: "__" };

// Grassetto/corsivo/sottolineato (markdown Discord) sul campo attivo, da
// toolbar o con Ctrl+B / Ctrl+I / Ctrl+U.
export function useFormatting() {
  const fields = useRef({});
  const [active, setActive] = useState(null);

  function apply(kind, key = active) {
    const f = key && fields.current[key];
    if (!f?.el) return;
    const mark = MARKS[kind];
    const value = f.get() || "";
    const a = f.el.selectionStart ?? value.length;
    const b = f.el.selectionEnd ?? value.length;
    const wrapped = value.slice(a - mark.length, a) === mark && value.slice(b, b + mark.length) === mark;
    const next = wrapped
      ? value.slice(0, a - mark.length) + value.slice(a, b) + value.slice(b + mark.length)
      : value.slice(0, a) + mark + value.slice(a, b) + mark + value.slice(b);
    const shift = wrapped ? -mark.length : mark.length;
    // DOM aggiornato subito: chi scrive veloce non finisce fuori dai segni
    f.el.value = next;
    f.el.setSelectionRange(a + shift, b + shift);
    f.set(next);
    if (document.activeElement !== f.el) f.el.focus();
  }

  function bind(key, value, setValue) {
    fields.current[key] = { ...fields.current[key], get: () => value, set: setValue };
    return {
      ref: (el) => {
        fields.current[key] = { ...fields.current[key], el };
      },
      value,
      onChange: (e) => setValue(e.target.value),
      onFocus: () => setActive(key),
      onKeyDown: (e) => {
        const k = e.key.toLowerCase();
        if ((e.ctrlKey || e.metaKey) && MARKS[k]) {
          e.preventDefault();
          apply(k, key);
        }
      },
    };
  }

  return { bind, apply, active };
}

export function FormatToolbar({ fmt }) {
  return (
    <div className="hr-fmt" role="toolbar" aria-label="Formattazione">
      {[
        ["b", Bold, "Grassetto (Ctrl+B)"],
        ["i", Italic, "Corsivo (Ctrl+I)"],
        ["u", Underline, "Sottolineato (Ctrl+U)"],
      ].map(([k, Icon, label]) => (
        <button
          key={k}
          type="button"
          title={label}
          aria-label={label}
          disabled={!fmt.active}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => fmt.apply(k)}
        >
          <Icon size={14} strokeWidth={2.2} />
        </button>
      ))}
    </div>
  );
}
