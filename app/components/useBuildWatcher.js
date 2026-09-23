"use client";

import { useEffect } from "react";
import { BUILD_ID } from "../buildId";

const CHECK_MS = 2 * 60 * 1000;
const RELOAD_FLAG = "iprp_stale_reload";

// A deploy can land while a tab is already open (or the browser can hand
// back a cached shell on a plain refresh). Poll a tiny no-cache file for the
// build id baked into *this* running bundle; when it drifts, the tab is
// stale and silently missing whatever shipped after it loaded, so force one
// reload to pick up the new bundle instead of leaving it degraded.
export function useBuildWatcher() {
  useEffect(() => {
    let cancelled = false;

    async function check() {
      try {
        const res = await fetch(`/build-id.txt?t=${Date.now()}`, { cache: "no-store" });
        if (!res.ok) return;
        const latest = (await res.text()).trim();
        if (cancelled || !latest || latest === BUILD_ID) return;
        if (sessionStorage.getItem(RELOAD_FLAG) === latest) return;
        sessionStorage.setItem(RELOAD_FLAG, latest);
        window.location.reload();
      } catch {
        // offline or blocked: leave the tab as-is, try again next tick
      }
    }

    const id = setInterval(check, CHECK_MS);
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") check();
    });
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, []);
}
