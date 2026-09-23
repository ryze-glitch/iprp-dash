"use client";

import { useEffect, useState } from "react";

function format(ms) {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = String(Math.floor(total / 3600)).padStart(2, "0");
  const m = String(Math.floor((total % 3600) / 60)).padStart(2, "0");
  const s = String(total % 60).padStart(2, "0");
  return `${h}:${m}:${s}`;
}

export default function SessionTimer({ since }) {
  const [elapsed, setElapsed] = useState(() => Date.now() - since);

  useEffect(() => {
    const id = setInterval(() => setElapsed(Date.now() - since), 1000);
    return () => clearInterval(id);
  }, [since]);

  return <span className="mono">{format(elapsed)}</span>;
}
