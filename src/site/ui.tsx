import { Component, type ReactNode } from "react";
import { A } from "./router";
import type { Person } from "./data";

/** Initials for everyone, so no player looks more important than another. */
export const Face = ({ p }: { p: Person; big?: boolean }) => <span className="face d" aria-hidden="true">{p.n.split(" ").filter((w) => !/^(de|van|der|von|du|le)$/.test(w)).map((w) => w[0]).filter((_, i, a) => i === 0 || i === a.length - 1).join("")}</span>;
export const Loading = ({ what = "Loading" }) => <div className="skel" role="status"><div className="seamload" /><span className="mute">{what}</span></div>;
export function Failed({ error, retry, what }: { error?: string; retry: () => void; what: string }) {
  const gone = error === "404";
  return <div className="skel"><h1 className="d h2">{gone ? `We don't have that ${what}` : "That didn't load"}</h1><p className="mute">{gone ? "The link may be old, or the match isn't in our records yet." : error === "broke" ? "The site may have just been updated. Try again in a moment." : "Check your connection and try again."}</p>{gone ? <A className="btn" to="/matches">See all matches</A> : <button className="btn" onClick={retry}>Try again</button>}</div>;
}
/** Whatever fails inside says so and leaves the rest standing: a whole page keeps the menu, and one part of a page keeps the page (give it `small`). */
export class Guard extends Component<{ children: ReactNode; small?: ReactNode }, { broke: boolean }> {
  state = { broke: false };
  static getDerivedStateFromError() { return { broke: true }; }
  render() { return !this.state.broke ? this.props.children : this.props.small ?? <Failed error="broke" retry={() => location.reload()} what="page" />; }
}
