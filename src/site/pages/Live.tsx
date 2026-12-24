import { useEffect, useState } from "react";
import { get, useData, type Index } from "../data";
import { isFixture, useLive } from "../live";
import { probFirst, type Model } from "../winprob";
import { Failed, Loading } from "../ui";
import { Board } from "../match/Hero";
import { fmtOf } from "../../data/format";
import { Lab } from "../../labs/Lab";
import { Stage } from "../../labs/Stage";
import { LiveReport } from "../../labs/Reports";
import { FixtureCard, Head, LiveCard, phase, useNow, Views } from "./parts";
import { useTitle } from "../title";

export function LiveList() {
  useTitle("Live cricket");
  const L = useLive(), ix = useData<Index>("index.json"), now = useNow();
  const on = L.now, fx = ix.data?.fixtures.filter((f) => !f.result && phase(f, now) !== "over") ?? [];
  return <div className="wrap page"><h1 className="d h1">Live scores</h1><Views at="/live" />
    {on.length ? <div className="cards">{on.map((m) => <LiveCard key={m.id} m={m} fx={ix.data?.fixtures} />)}</div> : <p className="note">{!L.on ? "Live scores are coming soon. Full replays appear under Matches a day or two after each game." : L.bad && !L.all?.length ? "Live scores aren't loading right now. We'll keep trying." : L.all ? "Nothing is being played right now." : "Checking for live matches."}</p>}
    <section className="sec"><Head t="Next up" to="/schedule" more="Full schedule" /><div className="cards">{fx.filter((f) => !on.some((m) => isFixture(m, f))).slice(0, 3).map((f) => <FixtureCard key={f.id} f={f} now={now} />)}</div></section></div>;
}

export function LivePage({ id }: { id: string }) {
  const L = useLive(), m = L.all?.find((x) => x.id === id), [M, setM] = useState<Record<string, Model>>();
  useEffect(() => { void get<Record<string, Model>>("wp.json").then(setM, () => {}); }, []);
  useTitle(m && `Live: ${m.teams[0].n} v ${m.teams[1].n}`);
  if (!m && (L.bad || L.all)) return <Failed error={L.bad ? "x" : "404"} retry={() => location.reload()} what="live match" />;
  if (!m) return <Loading what="Getting the score" />;
  const cur = m.sc.at(-1), first = m.sc[0], cut = /\b(rain|reduced|dls|d\/l|overs (game|match|a side))\b/i.test(m.status) /* the model only knows full-length games */, mod = m.type === "Test" || !m.type || cut ? undefined : M?.[m.type === "IPL" ? "ipl" : `${m.type === "ODI" ? "odi" : "t20i"}_${m.g}`], pf = mod && cur && m.sc.length <= 2 ? probFirst(mod, m.sc.length === 2, cur.n, cur.r, cur.w, first.r + 1) * 100 : null, win = pf == null ? null : first.t ? 100 - pf : pf;
  const need = mod && m.sc.length === 2 ? first.r + 1 - cur!.r : 0, left = mod && cur ? mod.max - cur.n : 0, side = (t: 0 | 1) => { const S = m.sc.filter((x) => x.t === t), z = S.at(-1); return <div className={cur?.t === t ? "on" : ""}><span className="code d">{m.teams[t].c}</span>{S.length > 1 && <span className="past d">{S.slice(0, -1).map((x) => `${x.r}/${x.w}`).join(" & ")} &</span>}<span className="big d">{z ? <>{z.r}<small>{z.w < 10 ? `/${z.w}` : ""}</small></> : "–"}</span><span className="ovs">{z ? `${Math.floor(z.n / 6)}.${z.n % 6} overs` : "Yet to bat"}</span></div>; };
  return <><h1 className="sr">{m.teams[0].n} v {m.teams[1].n}, live</h1><Board codes={[m.teams[0].c, m.teams[1].c]} top={[<><b>{m.ev || "International"}</b><small>{m.ended ? "Finished" : <span style={{ color: "var(--wkt)" }}>Live</span>}{(m.no || m.type) && `, ${m.no || m.type}`}{m.g === "f" && ", Women"}</small></>, <><b className="hide-s">{m.venue}</b><small className="hide-l">{m.venue.split(", ").at(-1)}</small></>]} left={side(0)} right={side(1)} foot={<div className="board-foot"><div className="wrap"><p className="res d">{m.status}</p><p className="mute">{need > 0 && left > 0 ? `Need ${need} from ${left}, ${((need / left) * 6).toFixed(1)} an over` : cur?.n ? `${((cur.r / cur.n) * 6).toFixed(2)} an over` : ""}</p></div></div>} />
    <Lab f={fmtOf(m.type)} k={m.id}><div className="wrap wider" style={{ paddingTop: 22 }}><Stage title="Live score" open={300}>{() => <LiveReport L={m} at={L.at} bad={L.bad} win={win} />}</Stage></div></Lab></>;
}
