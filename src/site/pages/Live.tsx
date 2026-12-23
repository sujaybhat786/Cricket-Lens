import { useEffect, useState } from "react";
import { get, useData, type Index } from "../data";
import { LIVE, useLive, type LiveMatch } from "../live";
import { probFirst, type Model } from "../winprob";
import { Failed, Loading } from "../ui";
import { Board } from "../match/Hero";
import { fmtOf } from "../../data/format";
import { Lab } from "../../labs/Lab";
import { Stage } from "../../labs/Stage";
import { LiveReport } from "../../labs/Reports";
import { FixtureRow, LiveRow, phase, useNow } from "./parts";
import { useTitle } from "../title";

export function LiveList() {
  useTitle("Live cricket");
  const L = useLive<{ matches: LiveMatch[] }>(), ix = useData<Index>("index.json"), now = useNow();
  const on = L.data?.matches.filter((m) => m.started && !m.ended) ?? [], fx = ix.data?.fixtures.filter((f) => !f.result && phase(f, now) !== "over") ?? [];
  return <div className="wrap sec"><h1 className="d h2" style={{ fontSize: "clamp(34px, 6vw, 78px)" }}>Live</h1>
    {on.length ? <ul>{on.map((m) => <LiveRow key={m.id} m={m} />)}</ul> : <p className="note">{!LIVE ? "Live scores aren't switched on yet. Results and full replays appear here soon after each match." : L.bad && !L.data ? "Live scores aren't loading right now. We'll keep trying." : L.data ? "Nothing is being played right now." : "Checking for live matches."}</p>}
    <h2 className="d h2" style={{ marginTop: 56 }}>Coming up</h2><ul>{fx.map((f) => <FixtureRow key={f.id} f={f} now={now} />)}</ul></div>;
}

export function LivePage({ id }: { id: string }) {
  const L = useLive<{ match: LiveMatch }>(`?id=${encodeURIComponent(id)}`), m = L.data?.match, [M, setM] = useState<Record<string, Model>>();
  useEffect(() => { void get<Record<string, Model>>("wp.json").then(setM, () => {}); }, []);
  useTitle(m && `Live: ${m.teams[0].n} v ${m.teams[1].n}`);
  if (!LIVE || (L.bad && !m)) return <Failed error={LIVE ? "x" : "404"} retry={() => location.reload()} what="live match" />;
  if (!m) return <Loading what="Getting the score" />;
  const cur = m.sc.at(-1), first = m.sc[0], mod = m.type === "Test" ? undefined : M?.[m.type === "IPL" ? "ipl" : `${m.type === "ODI" ? "odi" : "t20i"}_${m.g}`], pf = mod && cur && m.sc.length <= 2 ? probFirst(mod, m.sc.length === 2, cur.n, cur.r, cur.w, first.r + 1) * 100 : null, win = pf == null ? null : first.t ? 100 - pf : pf;
  const need = mod && m.sc.length === 2 ? first.r + 1 - cur!.r : 0, left = mod && cur ? mod.max - cur.n : 0, side = (t: 0 | 1) => { const S = m.sc.filter((x) => x.t === t), z = S.at(-1); return <div className={cur?.t === t ? "on" : ""}><span className="code d">{m.teams[t].c}</span>{S.length > 1 && <span className="past d">{S.slice(0, -1).map((x) => `${x.r}/${x.w}`).join(" & ")} &</span>}<span className="big d">{z ? <>{z.r}<small>{z.w < 10 ? `/${z.w}` : ""}</small></> : "–"}</span><span className="ovs">{z ? `${Math.floor(z.n / 6)}.${z.n % 6} overs` : "Yet to bat"}</span></div>; };
  return <><h1 className="sr">{m.teams[0].n} v {m.teams[1].n}, live</h1><Board codes={[m.teams[0].c, m.teams[1].c]} top={[<>{m.ended ? "Finished" : <b style={{ color: "var(--wkt)" }}>Live</b>}, {m.type}</>, m.venue]} left={side(0)} right={side(1)} foot={<div className="board-foot"><div className="wrap"><p className="res d">{m.status}</p><p className="mute">{need > 0 && left > 0 ? `Need ${need} from ${left}, ${((need / left) * 6).toFixed(1)} an over` : cur?.n ? `${((cur.r / cur.n) * 6).toFixed(2)} an over` : ""}</p></div></div>} />
    <Lab f={fmtOf(m.type)} k={m.id}><div className="wrap wider" style={{ paddingTop: 22 }}><Stage title="Live scorecard" open={620}>{() => <LiveReport L={m} at={L.at} bad={L.bad} win={win} />}</Stage></div></Lab></>;
}
