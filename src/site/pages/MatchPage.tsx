import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { decode, gender, score, useData, type Index, type Match, type MatchDoc } from "../data";
import { A } from "../router";
import { Failed, Loading } from "../ui";
import { stateAt, useReplay } from "../match/replay";
import { MatchHero } from "../match/Hero";
import { Mini } from "../match/Flag";
import { Scorecard } from "../match/Scorecard";
import { toLab } from "../../data/adapt";
import { Lab } from "../../labs/Lab";
import { MatchLab } from "../../labs/MatchLab";
import { bookOf } from "../../labs/skills";
import { useTitle } from "../title";

const PlayerLab = lazy(() => import("../../labs/PlayerLab").then((x) => ({ default: x.PlayerLab }))), TeamLab = lazy(() => import("../../labs/TeamLab").then((x) => ({ default: x.TeamLab })));
export const TABS = [["", "Match Lab"], ["scorecard", "Scorecard"], ["players", "Player Lab"], ["teams", "Team Lab"]] as const;
export default function MatchPage({ id, tab = "" }: { id: string; tab?: string }) {
  const { data, error, retry } = useData<MatchDoc>(`m/${id}.json`);
  useTitle(data && `${data.teams[0].n} v ${data.teams[1].n}, ${data.no}: ${data.res}`);
  const m = useMemo(() => (data ? decode(data) : null), [data]);
  if (error) return <Failed error={error} retry={retry} what="match" />;
  return m ? <Body key={m.id} m={m} tab={TABS.some((t) => t[0] === tab) ? tab : ""} /> : <Loading what="Loading every ball" />;
}

/** The other matches in this series, one tap away. */
function Picker({ m, tab }: { m: Match; tab: string }) {
  const ix = useData<Index>("index.json").data, ref = useRef<HTMLDivElement>(null), list = useMemo(() => { const s = ix?.matches.filter((c) => c.sid === m.sid) ?? []; return (m.type === "IPL" ? s.slice(0, 40) : s).slice().sort((a, b) => a.date.localeCompare(b.date)); }, [ix, m]);
  useEffect(() => { const e = ref.current, c = e?.querySelector<HTMLElement>("[aria-current]"); if (e && c) e.scrollLeft = c.offsetLeft - e.clientWidth / 2 + c.clientWidth / 2; }, [list]);
  return <nav className="picker" aria-label={`Matches in ${m.event}`} ref={ref}>{list.map((c) => <A key={c.id} to={`/match/${c.id}${tab ? "/" + tab : ""}`} aria-current={c.id === m.id ? "page" : undefined}><small>{c.no}{gender(c) && ", Women"}</small>{[0, 1].map((t) => <span key={t} className={c.win === 1 - t ? "lost" : ""}><Mini c={c.teams[t].c} />{c.teams[t].c}<b>{c.sc.filter((x) => x[0] === t).map((x) => score(x[1], x[2], x[4])).join(" & ") || "–"}</b></span>)}</A>)}{ix && <A to={`/series/${m.sid}`} className="all">All matches in the series</A>}</nav>;
}

function Body({ m, tab }: { m: Match; tab: string }) {
  const lab = useMemo(() => toLab(m), [m]), r = useReplay(m), s = useMemo(() => stateAt(m, r.pos), [m, r.pos]), ids = useMemo(() => m.pl.map((p) => p.i), [m]), [copied, setCopied] = useState(false);
  const share = async () => { const d = { title: document.title, url: `https://${location.host}/match/${m.id}` }; try { if (navigator.share) await navigator.share(d); else { await navigator.clipboard.writeText(d.url); setCopied(true); setTimeout(() => setCopied(false), 2000); } } catch { /* closed */ } };
  return <>
    <h1 className="sr">{m.teams[0].n} v {m.teams[1].n}, {m.no}, {m.venue}. {m.res}</h1>
    <MatchHero m={m} s={s} r={r} />
    <Lab f={lab.fmt} k={m.id}><div className="wrap wider">
      <div className="tabbar"><nav aria-label="Match sections">{TABS.map(([k, l]) => <A key={k} keep to={`/match/${m.id}${k ? "/" + k : ""}`} aria-current={tab === k ? "page" : undefined}>{l}</A>)}</nav><button className="chip hide-s" onClick={share}>{copied ? "Link copied" : "Share"}</button></div>
      {tab === "" && <><A to="/labs" className="other">Pick another match</A><Picker m={m} tab={tab} /></>}
      <Suspense fallback={<div style={{ minHeight: "80vh" }}><Loading /></div>}>{tab === "scorecard" ? <Scorecard m={m} lab={lab} r={r} /> : tab === "players" ? <PlayerLab ids={ids} g={m.g} star={m.pom?.[0]?.i} /> : tab === "teams" ? <TeamLab codes={[m.teams[0].c, m.teams[1].c]} bucket={bookOf(m.type, m.g)} /> : <MatchLab m={m} lab={lab} r={r} />}</Suspense>
    </div></Lab>
  </>;
}
