import { useState } from "react";
import { useData, type Index } from "../data";
import { Failed, Loading } from "../ui";
import { useTitle } from "../title";
import { fmtOf } from "../../data/format";
import { Lab } from "../../labs/Lab";
import { PlayerLab } from "../../labs/PlayerLab";
import { TeamLab } from "../../labs/TeamLab";
import { bookOf } from "../../labs/skills";
import { Sex } from "./Browse";

/** Player Lab on its own: opens on the players in form, and search reaches everyone. */
export function Players() {
  useTitle("Player Lab"); const { data: ix, error, retry } = useData<Index>("index.json"), [star, sex] = location.hash.slice(1).split("-"), [g, setG] = useState<"m" | "f">(sex === "f" ? "f" : "m"); // the home page opens it on one player: /players#id
  if (error) return <Failed error={error} retry={retry} what="page" />; if (!ix) return <Loading />;
  const L = ix.leaders[g], ids = [...new Set([...L.runs, ...L.wkts, ...L.sixes].map((p) => p.i))];
  return <Lab f={fmtOf("T20I")} k={`players-${g}`}><div className="wrap wider page"><h1 className="d h1">Player Lab</h1><p className="lede">Search for a player to see where they score, how they get out and who troubles them.</p><div className="filters"><Sex g={g} set={setG} /></div><PlayerLab key={g} ids={star && !ids.includes(star) && g === (sex === "f" ? "f" : "m") ? [star, ...ids] : ids} g={g} star={star || undefined} hint="Players in form. Search for anyone else." /></div></Lab>;
}
/** Team Lab on its own: pick a competition, then two sides. */
export function Teams() {
  useTitle("Team Lab"); const [t, setT] = useState("T20I"), [g, setG] = useState<"m" | "f">("m"), sex = t === "IPL" ? "m" : g;
  return <Lab f={fmtOf(t)} k={`teams-${t}-${sex}`}><div className="wrap wider page"><h1 className="d h1">Team Lab</h1><p className="lede">Pick a side to see its strengths, its record and the grounds that suit it.</p><div className="filters"><div className="seg" role="group" aria-label="Format">{["Test", "ODI", "T20I", "IPL"].map((x) => <button key={x} aria-pressed={x === t} onClick={() => setT(x)}>{x}</button>)}</div>{t !== "IPL" && <Sex g={g} set={setG} />}</div><TeamLab key={t + sex} codes={t === "IPL" ? ["MI", "CSK"] : ["IND", "AUS"]} bucket={bookOf(t, sex)} /></div></Lab>;
}
