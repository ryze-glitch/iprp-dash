"use client";

import { BASE } from "@/lib/base";
import { useEffect } from "react";
import { BUILD_ID } from "../buildId";

const CHECK_MS = 60 * 1000;
const RELOAD_FLAG = "iprp_stale_reload";

// Compares the build id baked into this bundle with the live one. On drift
// it navigates to "/?v=<id>": a URL the browser has never cached, so even a
// shell restored from disk/bfcache is replaced by the current deploy.
export function useBuildWatcher() {
  useEffect(() => {
    if (BUILD_ID === "dev") return undefined;

    const url = new URL(window.location.href);
    if (url.searchParams.has("v")) {
      url.searchParams.delete("v");
      window.history.replaceState(null, "", url.pathname + url.search + url.hash);
    }

    let cancelled = false;

    async function check() {
      if (window.location.hash.includes("access_token=")) return;
      try {
        const res = await fetch(`${BASE}/build-id.txt?t=${Date.now()}`, { cache: "no-store" });
        if (!res.ok) return;
        const latest = (await res.text()).trim();
        if (cancelled || !latest || latest === BUILD_ID) return;
        if (sessionStorage.getItem(RELOAD_FLAG) === latest) return;
        sessionStorage.setItem(RELOAD_FLAG, latest);
        window.location.replace(`${window.location.pathname}?v=${encodeURIComponent(latest)}${window.location.hash}`);
      } catch {
        // offline: riprova al prossimo giro
      }
    }

    const onVisible = () => {
      if (document.visibilityState === "visible") check();
    };
    const onPageShow = (e) => {
      if (e.persisted) check();
    };

    check();
    const id = setInterval(check, CHECK_MS);
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("pageshow", onPageShow);
    window.addEventListener("focus", check);
    return () => {
      cancelled = true;
      clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("pageshow", onPageShow);
      window.removeEventListener("focus", check);
    };
  }, []);
}
