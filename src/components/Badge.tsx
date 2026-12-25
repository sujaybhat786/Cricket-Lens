import { useTip } from "./Tooltip";

export const LABEL = { RECORDED: "Recorded", DERIVED: "Derived", MODELED: "Modelled" };
export const EXPLAIN: Record<string, string> = {
  RECORDED: "Counted straight from the ball-by-ball record.",
  DERIVED: "Worked out from recorded balls: rates, splits and win probability.",
  MODELED:
    "A reconstruction, not tracking. No open data records where the ball went, so positions are estimated from batting hand, bowling type, runs and dismissal. The runs and wickets are real.",
};

export function Badge({ tier, label }: { tier: "RECORDED" | "DERIVED" | "MODELED"; label?: string }) {
  const { show, hide } = useTip();
  return (
    <span
      className={`badge badge-${tier.toLowerCase()}`}
      onPointerMove={(e) => show(e.clientX, e.clientY, <span>{EXPLAIN[tier]}</span>)}
      onPointerLeave={hide}
    >
      {label ?? LABEL[tier]}
    </span>
  );
}

export function SampleBadge({ n, unit = "balls" }: { n: number; unit?: string }) {
  const { show, hide } = useTip();
  const small = n < 30;
  return (
    <span
      className="badge badge-sample"
      style={small ? { color: "var(--gold)", borderColor: "rgba(255,184,0,0.4)" } : undefined}
      onPointerMove={(e) =>
        show(
          e.clientX,
          e.clientY,
          <span>
            Sample size: {n} {unit}.{small ? " That is a small sample." : ""}
          </span>,
        )
      }
      onPointerLeave={hide}
    >
      {n} {unit}
    </span>
  );
}
