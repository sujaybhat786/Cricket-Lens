import { useEffect, useState } from "react";
import type { TeamRef } from "./data";
declare const __LIVE__: boolean; // true only when the build had CRICKET_API_KEY set
export interface LiveMatch { id: string; type: string; g: "m" | "f"; teams: [TeamRef, TeamRef]; venue: string; status: string; start: string | null; started: boolean; ended: boolean;
  sc: { t: 0 | 1; r: number; w: number; n: number }[]; inn: { t: 0 | 1; bat: { n: string; r: number; b: number; f: number; s: number; out: string }[]; bowl: { n: string; n2: number; m: number; r: number; w: number }[] }[] }
export const LIVE = __LIVE__;
/** Polls every 30 seconds while the tab is visible. Off entirely when the site was built without a key. */
export function useLive<T>(query = "") {
  const [s, set] = useState<{ q: string; data?: T; at?: string; bad?: boolean }>({ q: query });
  useEffect(() => {
    if (!LIVE) return;
    let on = true, id = 0;
    const tick = async () => {
      if (document.visibilityState === "visible") try { const r = await fetch(`/api/live${query}`), j = await r.json(); if (!r.ok || !j.configured) throw 0; if (on) set({ q: query, data: j, at: j.at }); } catch { if (on) set((p) => ({ ...(p.q === query ? p : { q: query }), bad: true })); }
      if (on) id = window.setTimeout(tick, 30000);
    };
    const wake = () => { if (document.visibilityState === "visible") { clearTimeout(id); void tick(); } };
    void tick(); document.addEventListener("visibilitychange", wake);
    return () => { on = false; clearTimeout(id); document.removeEventListener("visibilitychange", wake); };
  }, [query]);
  return s.q === query ? s : { q: query };
}
