"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { collection, doc, getDocs, serverTimestamp, setDoc } from "firebase/firestore";
import { motion } from "framer-motion";
import { ImagePlus, Search, Trash2, X } from "lucide-react";
import { fade, popUp } from "@/lib/motion";
import { db } from "@/lib/firebaseClient";
import { canManagePhotos, rankLabel } from "@/lib/ranks";
import { initials } from "@/lib/initials";
import { useAgentPhoto } from "./useLiveDoc";

const OUT_W = 360;
const OUT_H = 450;
const MAX_CHARS = 300000;

// Ritaglio 4:5 leggermente spostato verso l'alto (la faccia negli screenshot
// in-game sta quasi sempre nella metà superiore), poi JPEG finché sta sotto
// il limite imposto anche da firestore.rules.
async function toPortrait(file) {
  const bmp = await createImageBitmap(file);
  const ratio = OUT_W / OUT_H;
  let sw = bmp.width;
  let sh = bmp.height;
  let sx = 0;
  let sy = 0;
  if (sw / sh > ratio) {
    sw = sh * ratio;
    sx = (bmp.width - sw) / 2;
  } else {
    sh = sw / ratio;
    sy = (bmp.height - sh) * 0.25;
  }
  const canvas = document.createElement("canvas");
  canvas.width = OUT_W;
  canvas.height = OUT_H;
  canvas.getContext("2d").drawImage(bmp, sx, sy, sw, sh, 0, 0, OUT_W, OUT_H);
  bmp.close?.();

  let url = "";
  for (const q of [0.86, 0.76, 0.64, 0.5, 0.38]) {
    url = canvas.toDataURL("image/jpeg", q);
    if (url.length < MAX_CHARS) return url;
  }
  throw new Error("too_large");
}

export default function PhotoManager({ profile, initialId, onClose }) {
  const [roster, setRoster] = useState(null);
  const [rosterError, setRosterError] = useState(false);
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState(initialId);
  const [status, setStatus] = useState(null);
  const fileRef = useRef(null);
  const photo = useAgentPhoto(selectedId);
  const allowed = canManagePhotos(profile.qualifica);

  useEffect(() => {
    getDocs(collection(db, "roster"))
      .then((snap) => {
        const list = [];
        snap.forEach((d) => {
          const data = d.data();
          if (!data.disabled) list.push({ id: d.id, ...data });
        });
        list.sort((a, b) => a.nome.localeCompare(b.nome));
        setRoster(list);
        setSelectedId((cur) => cur ?? list[0]?.id ?? null);
      })
      .catch(() => setRosterError(true));
  }, []);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  const filtered = useMemo(() => {
    if (!roster) return [];
    const q = query.trim().toLowerCase();
    if (!q) return roster;
    return roster.filter(
      (a) =>
        a.nome.toLowerCase().includes(q) ||
        (a.matricola || "").toLowerCase().includes(q) ||
        rankLabel(a.qualifica || "").toLowerCase().includes(q)
    );
  }, [roster, query]);

  const selected = roster?.find((a) => a.id === selectedId) || null;

  async function save(image) {
    await setDoc(doc(db, "agentPhotos", selectedId), {
      image,
      updatedBy: profile.discordId,
      updatedAt: serverTimestamp(),
    });
  }

  async function handleFile(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !selectedId) return;
    if (!file.type.startsWith("image/")) {
      setStatus({ kind: "error", text: "Il file scelto non è un'immagine." });
      return;
    }
    setStatus({ kind: "busy", text: "Caricamento…" });
    try {
      await save(await toPortrait(file));
      setStatus({ kind: "ok", text: "Foto aggiornata." });
    } catch (err) {
      setStatus({
        kind: "error",
        text:
          err.message === "too_large"
            ? "Immagine troppo pesante anche dopo la compressione."
            : "Salvataggio non riuscito. Riprova.",
      });
    }
  }

  async function handleRemove() {
    setStatus({ kind: "busy", text: "Rimozione…" });
    try {
      await save("");
      setStatus({ kind: "ok", text: "Foto rimossa." });
    } catch {
      setStatus({ kind: "error", text: "Rimozione non riuscita. Riprova." });
    }
  }

  return (
    <motion.div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()} {...fade}>
      <motion.div className="modal" role="dialog" aria-modal="true" aria-labelledby="photo-mgr-title" {...popUp}>
        <div className="modal-head">
          <div>
            <p className="topbar-kicker">Gestione personale</p>
            <h2 id="photo-mgr-title">Foto agenti in-game</h2>
          </div>
          <button className="tb-btn" onClick={onClose} aria-label="Chiudi">
            <X size={16} strokeWidth={1.9} />
          </button>
        </div>

        {!allowed ? (
          <p className="modal-denied">
            Solo dal grado di Vice Questore Aggiunto in su si possono caricare le foto degli agenti.
          </p>
        ) : (
          <div className="photo-mgr">
            <div className="photo-mgr-list">
              <label className="photo-mgr-search">
                <Search size={14} strokeWidth={1.9} />
                <input
                  type="search"
                  placeholder="Cerca nome, matricola o grado"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  autoFocus
                />
              </label>
              <ul>
                {rosterError ? (
                  <li className="tb-empty">Impossibile caricare il roster. Riprova più tardi.</li>
                ) : roster === null ? (
                  <li className="tb-empty">Caricamento roster…</li>
                ) : null}
                {roster && filtered.length === 0 ? <li className="tb-empty">Nessun agente trovato</li> : null}
                {filtered.map((a) => (
                  <li key={a.id}>
                    <button
                      className={a.id === selectedId ? "is-active" : ""}
                      onClick={() => {
                        setSelectedId(a.id);
                        setStatus(null);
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
            </div>

            <div className="photo-mgr-detail">
              {selected ? (
                <>
                  <div className="agent-portrait is-large">
                    {photo ? (
                      <img src={photo} alt={`Foto di ${selected.nome}`} />
                    ) : (
                      <span aria-hidden="true">{initials(selected.nome)}</span>
                    )}
                  </div>
                  <div className="photo-mgr-name">{selected.nome}</div>
                  <div className="photo-mgr-sub">
                    {selected.matricola} · {rankLabel(selected.qualifica)}
                  </div>
                  <div className="photo-mgr-actions">
                    <button
                      className="btn-accent"
                      onClick={() => fileRef.current?.click()}
                      disabled={status?.kind === "busy"}
                    >
                      <ImagePlus size={15} strokeWidth={1.9} />
                      {photo ? "Sostituisci foto" : "Carica foto"}
                    </button>
                    {photo ? (
                      <button
                        className="btn-ghost"
                        onClick={handleRemove}
                        disabled={status?.kind === "busy"}
                      >
                        <Trash2 size={15} strokeWidth={1.9} />
                        Rimuovi
                      </button>
                    ) : null}
                  </div>
                  <input
                    ref={fileRef}
                    type="file"
                    accept="image/*"
                    hidden
                    onChange={handleFile}
                  />
                  <p className="photo-mgr-hint">
                    Screenshot in-game del personaggio. Viene ritagliata in verticale (4:5)
                    e compressa automaticamente.
                  </p>
                  {status ? <p className={`photo-mgr-status is-${status.kind}`}>{status.text}</p> : null}
                </>
              ) : (
                <p className="tb-empty">Seleziona un agente dall&apos;elenco.</p>
              )}
            </div>
          </div>
        )}
      </motion.div>
    </motion.div>
  );
}
