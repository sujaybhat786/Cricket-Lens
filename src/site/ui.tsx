import type { ReactNode } from "react";
import { A } from "./router";
import { kit } from "./teams";
import type { Person } from "./data";

/** Portrait if we hold a freely licensed one, initials otherwise. */
export function Face({ p, big }: { p: Person; big?: boolean }) {
  if (!p.k) return <span className="face d" aria-hidden="true">{p.n.split(" ").map((w) => w[0]).slice(0, 2).join("")}</span>;
  return <img className="face" src={big ? `/p/${p.i}.webp` : `/p/s/${p.i}.webp`} alt={big ? `Portrait of ${p.n}` : ""} width={big ? 320 : 104} height={big ? 400 : 130} loading={big ? "eager" : "lazy"} decoding="async" />;
}
export const Chip = ({ c }: { c: string }) => <i className="sw" style={{ background: kit(c).fill, boxShadow: "0 0 0 1px var(--line2)" }} />;
export const Name = ({ p, children }: { p: Person; children?: ReactNode }) => <A to={`/player/${p.i}`}><b>{p.n}</b>{children}</A>;
export const Loading = ({ what = "Loading" }) => <div className="skel" role="status"><div className="seamload" /><span className="mute">{what}</span></div>;
export function Failed({ error, retry, what }: { error?: string; retry: () => void; what: string }) {
  const gone = error === "404";
  return <div className="skel"><h1 className="d h2">{gone ? `We don't have that ${what}` : "That didn't load"}</h1><p className="mute">{gone ? "The link may be old, or the match isn't in our records yet." : "Check your connection and try again."}</p>{gone ? <A className="btn" to="/matches">See all matches</A> : <button className="btn" onClick={retry}>Try again</button>}</div>;
}
