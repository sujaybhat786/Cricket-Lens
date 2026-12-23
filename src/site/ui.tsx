import { A } from "./router";
import type { Person } from "./data";

/** Initials for everyone, so no player looks more important than another. */
export const Face = ({ p }: { p: Person; big?: boolean }) => <span className="face d" aria-hidden="true">{p.n.split(" ").filter((w) => !/^(de|van|der|von|du|le)$/.test(w)).map((w) => w[0]).filter((_, i, a) => i === 0 || i === a.length - 1).join("")}</span>;
export const Loading = ({ what = "Loading" }) => <div className="skel" role="status"><div className="seamload" /><span className="mute">{what}</span></div>;
export function Failed({ error, retry, what }: { error?: string; retry: () => void; what: string }) {
  const gone = error === "404";
  return <div className="skel"><h1 className="d h2">{gone ? `We don't have that ${what}` : "That didn't load"}</h1><p className="mute">{gone ? "The link may be old, or the match isn't in our records yet." : "Check your connection and try again."}</p>{gone ? <A className="btn" to="/matches">See all matches</A> : <button className="btn" onClick={retry}>Try again</button>}</div>;
}
