import { useMemo } from "react";
import type { Delivery } from "../data/types";
import { matchupMatrix } from "../data/analytics";
import { diverge } from "./common";
import { useFmt } from "../data/format";
import { useTip } from "../components/Tooltip";
import { useStore } from "../state/store";

/** Batters × bowlers grid. Color = SR vs expectation. Click a cell → cross-filter everything. */
export function MatchupMatrix({ balls, title }: { balls: Delivery[]; title?: string }) {
  const expectedSR = useFmt().par;
  const { show, hide } = useTip();
  const { filters, setFilters, openDrawer } = useStore();

  const { batters, bowlers, cells } = useMemo(() => matchupMatrix(balls), [balls]);

  // Surnames on a phone, so more bowlers fit. An initial where two share one, the whole name where that is not enough.
  const slim = innerWidth < 700, tag = (n: string, L: string[]) => { if (!slim) return n; const s = n.split(" ").pop()!; const same = L.filter((x) => x.split(" ").pop() === s); return same.length < 2 ? s : same.filter((x) => x[0] === n[0]).length < 2 ? `${n[0]} ${s}` : n; };

  if (!batters.length) return <div style={{ color: "var(--ink-3)", padding: 20 }}>No balls match the current filters.</div>;

  return (
    <div className="xs">
      {title && <h4 className="mini">{title}</h4>}
      <table style={{ borderCollapse: "separate", borderSpacing: 3 }}>
        <thead>
          <tr>
            <th />
            {bowlers.map((b) => (
              <th key={b} style={{ padding: "4px 2px", verticalAlign: "bottom", height: 92 }}>
                <div className="mono" style={{
                  fontSize: 11.5, color: "var(--ink-2)", writingMode: "vertical-rl",
                  transform: "rotate(180deg)", margin: "0 auto", letterSpacing: "0.05em", maxHeight: 88,
                  overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap",
                }}>
                  {tag(b, bowlers)}
                </div>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {batters.map((bat) => (
            <tr key={bat}>
              <td className="mono" style={{
                fontSize: 12, color: "var(--ink-2)", paddingRight: 8, whiteSpace: "nowrap", position: "sticky", left: 0, zIndex: 1, background: "var(--panel-solid)",
                maxWidth: 130, overflow: "hidden", textOverflow: "ellipsis",
              }}>
                {tag(bat, batters)}
              </td>
              {bowlers.map((bwl) => {
                const c = cells.get(`${bat}|${bwl}`);
                if (!c || !c.balls)
                  return <td key={bwl} style={{ width: slim ? 38 : 44, height: 36, background: "rgba(148,170,200,0.03)", borderRadius: 6 }} />;
                const rel = c.sr != null ? Math.max(-1, Math.min(1, (c.sr - expectedSR) / expectedSR)) : 0;
                const active = filters.batter === bat && filters.bowler === bwl;
                return (
                  <td
                    key={bwl}
                    style={{
                      width: slim ? 38 : 44, height: 36, borderRadius: 6, textAlign: "center", cursor: "pointer",
                      background: `${diverge(rel)}${c.outs ? "" : ""}`,
                      opacity: 0.28 + 0.6 * Math.min(1, c.balls / 15),
                      outline: active ? "2px solid var(--gold)" : c.outs ? "1.5px solid #ff4d6d" : "none",
                      transition: "opacity 0.15s",
                    }}
                    tabIndex={0} role="button" aria-label={`${bat} against ${bwl}: ${c.runs} off ${c.balls}${c.outs ? `, out ${c.outs}` : ""}`}
                    onKeyDown={(e) => { if (e.key === "Enter") setFilters(active ? { batter: null, bowler: null } : { batter: bat, bowler: bwl }); }}
                    onMouseMove={(e) =>
                      show(e.clientX, e.clientY, (
                        <div>
                          <div className="tt-head">{bat} vs {bwl}</div>
                          {c.runs} off {c.balls} (SR {c.sr}){c.outs ? ` · out ${c.outs}×` : ""}
                          <div style={{ color: "var(--ink-3)", marginTop: 3, fontSize: 12 }}>
                            Pick it to narrow every chart. Double-click for the balls.
                          </div>
                        </div>
                      ))
                    }
                    onMouseLeave={hide}
                    onClick={() =>
                      active
                        ? setFilters({ batter: null, bowler: null })
                        : setFilters({ batter: bat, bowler: bwl })
                    }
                    onDoubleClick={() =>
                      openDrawer({ title: `${bat} vs ${bwl}`, subtitle: `${c.runs} runs off ${c.balls} balls`, balls: c.balls_ })
                    }
                  >
                    <span className="mono" style={{ fontSize: 12, color: "#eef2f7", fontWeight: 600 }}>
                      {c.runs}
                      <span style={{ color: "rgba(238,242,247,0.55)", fontSize: 12 }}>/{c.balls}</span>
                    </span>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <div className="mono" style={{ fontSize: 11.5, color: "var(--ink-3)", marginTop: 8 }}>
        Runs/balls. Green scores faster than {expectedSR} per 100 balls, red slower. A red ring is a dismissal.
      </div>
    </div>
  );
}
