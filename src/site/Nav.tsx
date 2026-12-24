import { useEffect, useRef, type ReactNode } from "react";
import { A, usePath } from "./router";
import { BRAND } from "./brand";
import { Logo } from "./Logo";
import { useLive } from "./live";

const I = ({ children }: { children: ReactNode }) => <svg viewBox="0 0 24 24" width="23" height="23" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>;
const ICON: Record<string, ReactNode> = {
  home: <I><path d="M4 11 12 4l8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z" /></I>,
  matches: <I><rect x="4" y="5" width="16" height="15" rx="2" /><path d="M4 10h16M8 3v4M16 3v4" /></I>,
  lab: <I><path d="M7 20V9M12 20V9M17 20V9M6 5.500h5M13 5.500h5" /></I>,
  player: <I><circle cx="12" cy="8" r="3.600" /><path d="M5 20c.6-4 3.300-6 7-6s6.400 2 7 6" /></I>,
  team: <I><circle cx="8.500" cy="9" r="3" /><circle cx="16.500" cy="10" r="2.400" /><path d="M3 19c.4-3.400 2.500-5 5.500-5s5.100 1.600 5.500 5M16 14.500c2.800 0 4.500 1.400 5 4" /></I>,
  menu: <I><path d="M4 7h16M4 12h16M4 17h16" /></I>,
};
/** Which main section an address belongs to. */
const place = (path: string) => { const a = path.split("/")[1] ?? ""; return !a ? "home" : ["labs", "match"].includes(a) ? "lab" : ["players", "player"].includes(a) ? "player" : a === "teams" ? "team" : ["matches", "live", "schedule", "series", "preview"].includes(a) ? "matches" : ""; };
const MAIN = [["home", "/", "Home"], ["matches", "/matches", "Matches"], ["lab", "/labs", "Match Lab"], ["player", "/players", "Player Lab"], ["team", "/teams", "Team Lab"]] as const;
const MENU: [string, [string, string, string][]][] = [
  ["Matches", [["/live", "Live scores", "Every international being played"], ["/schedule", "Schedule", "What's coming up"], ["/matches", "Results", "Scorecards and replays"], ["/series", "Series", "Every tour we cover"]]],
  ["Labs", [["/labs", "Match Lab", "Any match, ball by ball"], ["/players", "Player Lab", "Any player's strengths"], ["/teams", "Team Lab", "Compare two sides"]]],
  ["More", [["/stats", "Stats", "Most runs, wickets and sixes"], ["/about", "About", "Sources and method"]]],
];

function Menu({ box }: { box: React.RefObject<HTMLDialogElement | null> }) {
  const path = usePath(), close = () => box.current?.close();
  useEffect(() => { box.current?.close(); }, [path, box]);
  return <dialog ref={box} className="menu" aria-label="Menu" onClick={(e) => { if (e.target === e.currentTarget || (e.target as Element).closest("a")) close(); }}><div>
    <header><Logo /><button onClick={close} aria-label="Close menu"><I><path d="M6 6l12 12M18 6 6 18" /></I></button></header>
    {MENU.map(([t, L]) => <section key={t}><h2>{t}</h2><ul>{L.map(([to, l, d]) => <li key={to}><A to={to} aria-current={path === to ? "page" : undefined}><b>{l}</b><span>{d}</span></A></li>)}</ul></section>)}
  </div></dialog>;
}

/** The bar on top, the bar at the bottom on phones, and the menu both of them open. */
export function Nav() {
  const at = place(usePath()), live = useLive(240).now.length, box = useRef<HTMLDialogElement>(null), open = () => box.current?.showModal();
  const links = MAIN.map(([k, to, l]) => <A key={k} to={to} aria-current={at === k ? "page" : undefined}>{ICON[k]}<span>{l}</span></A>), menu = <button onClick={open} aria-haspopup="dialog">{ICON.menu}<span>Menu</span></button>;
  return <><header className="bar"><div className="wrap"><A to="/" className="mark" aria-label={`${BRAND} home`}><Logo /></A><nav aria-label="Main">{links}{menu}</nav><A to="/live" className={`golive ${live ? "on" : ""}`} aria-label={live ? `Live scores, ${live} on now` : "Live scores"}><i />{live > 1 ? `${live} live` : "Live"}</A></div></header>
    <nav className="dock" aria-label="Main, bottom">{links}{menu}</nav><Menu box={box} /></>;
}
