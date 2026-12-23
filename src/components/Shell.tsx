import { useEffect, useRef } from "react";
import { motion, useReducedMotion, useSpring } from "framer-motion";

/** Animated count-up number that respects prefers-reduced-motion. */
export function CountUp({ value, className, decimals = 0 }: { value: number; className?: string; decimals?: number }) {
  const reduced = useReducedMotion();
  const spring = useSpring(0, { stiffness: 60, damping: 18 });
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (reduced) {
      if (ref.current) ref.current.textContent = value.toFixed(decimals);
      return;
    }
    spring.set(value);
    return spring.on("change", (v) => {
      if (ref.current) ref.current.textContent = v.toFixed(decimals);
    });
  }, [value, reduced, spring, decimals]);
  return (
    <motion.span
      ref={ref}
      className={className}
      initial={reduced ? false : { opacity: 0 }}
      whileInView={{ opacity: 1 }}
      viewport={{ once: true }}
    >
      {reduced ? value.toFixed(decimals) : "0"}
    </motion.span>
  );
}

export function StatTile({ label, value, accent, sub, decimals }: {
  label: string;
  value: number | string | null;
  accent?: boolean;
  sub?: string;
  decimals?: number;
}) {
  return (
    <div style={{ minWidth: 90 }}>
      <div className="stat-label" style={{ marginBottom: 4 }}>{label}</div>
      {typeof value === "number" ? (
        <span style={accent ? { color: "var(--accent)" } : undefined}>
          <CountUp
            value={value}
            decimals={decimals ?? (Number.isInteger(value) ? 0 : 1)}
            className="stat-big"
          />
        </span>
      ) : (
        <span className="stat-big" style={accent ? { color: "var(--accent)" } : undefined}>{value ?? "–"}</span>
      )}
      {sub && <div style={{ fontSize: 12, color: "var(--ink-3)", marginTop: 2 }}>{sub}</div>}
    </div>
  );
}

