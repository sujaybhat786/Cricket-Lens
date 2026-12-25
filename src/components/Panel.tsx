import { useEffect, useRef, useState, type ReactNode } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Badge, EXPLAIN, LABEL } from "./Badge";
import { Info } from "./Info";
import { exportPanelPng } from "./exportChart";

interface PanelProps {
  title: string;
  sub?: string;
  tier?: "RECORDED" | "DERIVED" | "MODELED";
  tierLabel?: string;
  n?: number;
  nUnit?: string;
  children: ReactNode;
  insight?: string | null;
  wide?: boolean;
}

/** Chart panel. What it shows, where it comes from and how big the sample is sit behind the "i"; modelled charts always say so in the open. */
export function Panel({ title, sub, tier, tierLabel, n, nUnit, children, insight, wide }: PanelProps) {
  const ref = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();

  // Charts are drawn shortly before they scroll into view, so a long page opens quickly.
  const [near, setNear] = useState(false);
  useEffect(() => {
    const io = new IntersectionObserver((e) => { if (e.some((x) => x.isIntersecting)) { setNear(true); io.disconnect(); } }, { rootMargin: "700px 0px" });
    io.observe(ref.current!);
    return () => io.disconnect();
  }, []);

  const [exporting, setExporting] = useState(false);
  const [hasChart, setHasChart] = useState(false);

  useEffect(() => {
    // only offer PNG export on panels that actually contain a chart SVG
    if (hasChart) return;
    if ([...(ref.current?.querySelectorAll("svg") ?? [])].some((e) => e.clientWidth > 40)) setHasChart(true);
  });

  const exportPng = async () => {
    if (!ref.current || exporting) return;
    setExporting(true);
    try {
      await exportPanelPng(ref.current, title);
    } catch (e) {
      console.error("PNG export failed", e);
    } finally {
      setExporting(false);
    }
  };

  return (
    <motion.div
      ref={ref}
      className="panel" data-panel={title}
      style={wide ? { gridColumn: "1 / -1" } : undefined}
      initial={reduced ? false : { opacity: 0, y: 26 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-60px" }}
      transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
    >
      <div className="panel-title">
        <h3>{title}</h3>
        {(sub || tier || n != null) && <Info title={title}>{sub && <span>{sub}</span>}{tier && <span><b>{tierLabel ?? LABEL[tier]}.</b> {EXPLAIN[tier]}</span>}{n != null && <span>From {n} {nUnit ?? "balls"}.{n < 30 && (nUnit ?? "balls") === "balls" && " That is a small sample."}</span>}</Info>}
        {tier === "MODELED" && <Badge tier={tier} />}
        {hasChart && (
          <button data-noexport="1" type="button" className="ico save" style={{ opacity: exporting ? 0.4 : 1 }} onClick={exportPng} disabled={exporting} aria-label={`Download ${title} as an image`} title="Download as an image">
            <svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M10 3v9.500M6 9l4 4 4-4M3.500 16.500h13" /></svg>
          </button>
        )}
      </div>
      {near ? children : <div style={{ height: 320 }} />}
      {insight && (
        <div className="scout-note" style={{ marginTop: 14 }}>
          <span className="sn-kicker">What stands out</span>
          {insight}
        </div>
      )}
    </motion.div>
  );
}
