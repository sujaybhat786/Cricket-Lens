import { useState } from "react";
import { span, useData, type Fixture, type Index } from "../data";
import { Failed, Loading } from "../ui";
import { A } from "../router";
import { useTitle } from "../title";
import { Mini } from "../match/Flag";
import { isFixture, useLive } from "../live";
import { fixtures } from "../results";
import { FixtureCard, Leaders, LiveCard, phase, useNow, Views } from "./parts";

const useIx = () => useData<Index>("index.json");
export const soonest = (F: Fixture[], now: number) => F.filter((f) => !f.result && phase(f, now) !== "over").sort((a, b) => (a.start ?? a.date).localeCompare(b.start ?? b.date));

/** Fixtures under the day they start on, in the visitor's own time zone. */
export function Schedule() {
  useTitle("Schedule"); const { data: ix, error, retry } = useIx(), now = useNow(), L = useLive(60);
  if (error) return <Failed error={error} retry={retry} what="page" />; if (!ix) return <Loading />;
  const days = new Map<string, Fixture[]>(); for (const f of soonest(fixtures(ix, L.all), now)) { const k = new Date(f.start ?? f.date + "T12:00Z").toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" }); days.set(k, [...(days.get(k) ?? []), f]); }
  return <div className="wrap page"><h1 className="d h1">Schedule</h1><Views at="/schedule" />
    {days.size ? [...days].map(([d, F]) => <section key={d} className="dayrow"><h2>{d}</h2><div className="cards">{F.map((f) => { const m = L.now.find((x) => isFixture(x, f)); return m ? <LiveCard key={f.id} m={m} ix={ix} /> : <FixtureCard key={f.id} f={f} now={now} />; })}</div></section>) : <p className="note">No fixtures are listed right now.</p>}</div>;
}
export function SeriesList() {
  useTitle("Series"); const { data: ix, error, retry } = useIx();
  if (error) return <Failed error={error} retry={retry} what="page" />; if (!ix) return <Loading />;
  const L = [...ix.series].sort((a, b) => b.to.localeCompare(a.to));
  return <div className="wrap page"><h1 className="d h1">Series</h1><Views at="/series" /><ul className="rowsl">{L.map((s) => { const T = Object.keys(s.teams), more = ix.fixtures.filter((f) => f.sid === s.id && !f.result).length; return <li key={s.id}><A to={`/series/${s.id}`}><span className="flags">{T.slice(0, 2).map((c) => <Mini key={c} c={c} />)}</span><span><b>{s.name}</b><small>{span(s.from, s.to)}{T.length > 2 && `, ${T.length} teams`}</small></span><span className="r"><b>{s.m.length} match{s.m.length === 1 ? "" : "es"}</b>{more > 0 && <small>{more} still to come</small>}</span></A></li>; })}</ul></div>;
}
export function Stats() {
  useTitle("Stats"); const { data: ix, error, retry } = useIx(), [g, setG] = useState<"m" | "f">("m");
  if (error) return <Failed error={error} retry={retry} what="page" />; if (!ix) return <Loading />;
  const L = ix.leaders[g];
  return <div className="wrap page"><h1 className="d h1">Stats</h1><p className="lede">Internationals between full members since 1 October 2026.</p><div className="filters"><Sex g={g} set={setG} /></div><div className="lead"><Leaders t="Most runs" L={L.runs} /><Leaders t="Most wickets" L={L.wkts} /><Leaders t="Most sixes" L={L.sixes} /></div></div>;
}
export const Sex = ({ g, set }: { g: "m" | "f"; set: (g: "m" | "f") => void }) => <div className="seg" role="group" aria-label="Men or women"><button aria-pressed={g === "m"} onClick={() => set("m")}>Men</button><button aria-pressed={g === "f"} onClick={() => set("f")}>Women</button></div>;
