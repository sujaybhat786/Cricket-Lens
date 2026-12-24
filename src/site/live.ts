import { useEffect, useState } from "react";
import type { Fixture, TeamRef } from "./data";
export interface LiveMatch { id: string; no?: string; ev?: string; type: string; g: "m" | "f"; teams: [TeamRef, TeamRef]; venue: string; status: string; start: string | null; started: boolean; ended: boolean; sc: { t: 0 | 1; r: number; w: number; n: number }[] }
interface Feed { configured: boolean; at: string | null; bad?: boolean; poll: number; matches: LiveMatch[] }
let last: Feed | undefined, asked = 0; // kept between pages, so moving around the site doesn't ask again
/** Every live score, for as long as the tab is visible. The server says how long to wait. Stops for good if scores are switched off. */
export function useLive() {
  const [s, set] = useState<{ data?: Feed; bad?: boolean }>({ data: last });
  useEffect(() => {
    let on = true, id = 0;
    const tick = async () => {
      let wait = last?.poll ?? 60; const age = (Date.now() - asked) / 1000;
      if (last && age < Math.min(wait, 40)) wait -= age;
      else if (document.visibilityState === "visible") {
        asked = Date.now();
        try { const r = await fetch("/api/live"), here = /json/.test(r.headers.get("content-type") ?? ""); if (!r.ok && r.status !== 404) throw 0; const j: Feed = { at: null, poll: 300, matches: [], ...(here ? await r.json() : { configured: false }) }; /* a host without the live server answers with a page */ last = j; wait = j.poll; if (on) set({ data: j, bad: j.bad }); } catch { if (on) set((p) => ({ ...p, bad: true })); }
      }
      if (on && last?.configured !== false) id = window.setTimeout(tick, Math.max(5, wait * (.95 + Math.random() * .1)) * 1000);
    };
    const wake = () => { if (document.visibilityState === "visible" && last?.configured !== false) { clearTimeout(id); void tick(); } };
    void tick(); document.addEventListener("visibilitychange", wake);
    return () => { on = false; clearTimeout(id); document.removeEventListener("visibilitychange", wake); };
  }, []);
  return { on: s.data?.configured !== false, at: s.data?.at ?? undefined, bad: s.bad, all: s.data?.matches, now: s.data?.matches.filter((m) => m.started && !m.ended) ?? [] };
}
/** Is this live match that fixture? The same sides meet several times in a series, so the start has to agree too. */
export const isFixture = (m: LiveMatch, f: Fixture) => (!m.type || m.type === f.type) && m.g === f.g && f.teams.every((t) => m.teams.some((x) => x.c === t.c)) && (!m.start || Math.abs(Date.parse(m.start) - Date.parse(f.start ?? `${f.date}T12:00Z`)) < 20 * 36e5);
