import { useState } from "react";
import { useStore } from "../state/store";
import { BOWL_TYPE_LABELS } from "../data/types";
import { useFmt } from "../data/format";

/** Analyst Mode global filter bar — every chart recomputes live. */
export function FilterBar({ labels }: { labels?: string[] }) {
  const { filters, setFilters, resetFilters, innings, setInnings, clearCrossFilter } = useStore();
  const fmt = useFmt(), last = fmt.key === "Test" ? 199 : fmt.overs - 1;
  const [customOvers, setCustomOvers] = useState(false);
  const xf = filters.batter || filters.bowler;

  return (
    <div className="filter-bar">
      {labels && labels.length > 1 && (
        <div className="filter-group" role="group" aria-label="Innings">
          <span className="fg-label">Innings</span>
          {["All", ...labels].map((l, i) => <button key={l} className={`chip ${innings === i ? "active" : ""}`} aria-pressed={innings === i} onClick={() => setInnings(i)}>{l}</button>)}
        </div>
      )}
      <div className="filter-group">
        <span className="fg-label">Phase</span>
        {[
          [0, "All"],
          ...fmt.names.map((n, i) => [i + 1, `${n} ${fmt.spans[i]}`]),
        ].map(([v, l]) => (
          <button
            key={v}
            className={`chip ${filters.phase === v && !filters.overRange ? "active" : ""}`}
            onClick={() => {
              setCustomOvers(false);
              setFilters({ phase: v as 0 | 1 | 2 | 3, overRange: null });
            }}
          >
            {l}
          </button>
        ))}
        <button
          className={`chip ${customOvers || filters.overRange ? "active" : ""}`}
          onClick={() => setCustomOvers((c) => !c)}
        >
          Custom
        </button>
        {(customOvers || filters.overRange) && (
          <span className="mono" style={{ display: "inline-flex", gap: 6, alignItems: "center", fontSize: 12 }}>
            <input
              className="input"
              style={{ width: 52, padding: "5px 8px" }}
              type="number" aria-label="Over"
              min={1}
              max={last + 1}
              value={(filters.overRange?.[0] ?? 0) + 1}
              onChange={(e) =>
                setFilters({
                  overRange: [
                    Math.max(0, +e.target.value - 1),
                    filters.overRange?.[1] ?? last,
                  ],
                })
              }
            />
            –
            <input
              className="input"
              style={{ width: 52, padding: "5px 8px" }}
              type="number" aria-label="Over"
              min={1}
              max={last + 1}
              value={(filters.overRange?.[1] ?? last) + 1}
              onChange={(e) =>
                setFilters({
                  overRange: [filters.overRange?.[0] ?? 0, Math.min(last, +e.target.value - 1)],
                })
              }
            />
          </span>
        )}
      </div>
      <div className="filter-group">
        <span className="fg-label">Bowling</span>
        {(["all", "pace", "spin"] as const).map((k) => (
          <button
            key={k}
            className={`chip ${filters.bowlKind === k && !filters.bowlType ? "active" : ""}`}
            onClick={() => setFilters({ bowlKind: k, bowlType: null })}
          >
            {k === "all" ? "All" : k === "pace" ? "Pace" : "Spin"}
          </button>
        ))}
        <select
          className="select"
          aria-label="Bowling type"
          value={filters.bowlType ?? ""}
          onChange={(e) => setFilters({ bowlType: e.target.value || null, bowlKind: "all" })}
        >
          <option value="">Any type</option>
          {Object.entries(BOWL_TYPE_LABELS).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
      </div>
      <div className="filter-group">
        <span className="fg-label">Bat hand</span>
        {(["all", "R", "L"] as const).map((h) => (
          <button
            key={h}
            className={`chip ${filters.batHand === h ? "active" : ""}`}
            onClick={() => setFilters({ batHand: h })}
          >
            {h === "all" ? "All" : h === "R" ? "Right" : "Left"}
          </button>
        ))}
      </div>
      {xf && (
        <span className="xf-chip">
          {filters.batter && `bat: ${filters.batter}`}
          {filters.batter && filters.bowler && " × "}
          {filters.bowler && `bowl: ${filters.bowler}`}
          <button onClick={clearCrossFilter} aria-label="Clear">✕</button>
        </span>
      )}
      <span style={{ flex: 1 }} />
      <button className="chip danger" onClick={resetFilters}>
        Reset
      </button>
    </div>
  );
}
