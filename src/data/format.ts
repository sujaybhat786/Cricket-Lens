import { createContext, useContext } from "react";

/** What changes between T20s, one-dayers and Tests. Phase cuts mirror CUTS in scripts/lab_data.py. */
export interface Fmt {
  key: "T20" | "ODI" | "Test"; label: string; overs: number; cuts: [number, number]; names: [string, string, string]; spans: [string, string, string];
  /** balls in the momentum window, balls per settling-in bucket, par strike rate */
  win: number; step: number; par: number;
  bat: { p1: R; p3: R; kind: R; resist: R; good: number; bad: number }; bowl: { p1: R; p2: R; p3: R; sr: R; dot: R; good: number; bad: number };
  team: { spin: R; pace: R; death: R };
}
type R = [number, number];
export const FMT: Record<Fmt["key"], Fmt> = {
  T20: { key: "T20", label: "T20", overs: 20, cuts: [6, 16], names: ["Powerplay", "Middle", "Death"], spans: ["1–6", "7–16", "17–20"], win: 12, step: 10, par: 135,
    bat: { p1: [80, 200], p3: [100, 240], kind: [80, 200], resist: [8, 45], good: 150, bad: 110 }, bowl: { p1: [5, 12], p2: [5, 12], p3: [6, 14], sr: [10, 40], dot: [20, 55], good: 7.5, bad: 10 }, team: { spin: [10, 60], pace: [10, 60], death: [8, 13] } },
  ODI: { key: "ODI", label: "ODI", overs: 50, cuts: [10, 40], names: ["Powerplay", "Middle", "Death"], spans: ["1–10", "11–40", "41–50"], win: 30, step: 20, par: 88,
    bat: { p1: [50, 130], p3: [70, 180], kind: [55, 125], resist: [15, 65], good: 100, bad: 72 }, bowl: { p1: [3.5, 7], p2: [3.8, 7], p3: [5, 10], sr: [22, 60], dot: [38, 68], good: 5, bad: 6.5 }, team: { spin: [10, 60], pace: [10, 60], death: [5, 9] } },
  Test: { key: "Test", label: "Test", overs: 90, cuts: [20, 80], names: ["New ball", "Old ball", "Second new ball"], spans: ["1–20", "21–80", "81+"], win: 60, step: 30, par: 52,
    bat: { p1: [28, 75], p3: [30, 85], kind: [30, 80], resist: [25, 125], good: 65, bad: 38 }, bowl: { p1: [2, 4.6], p2: [2, 4.6], p3: [2, 4.8], sr: [35, 95], dot: [62, 86], good: 2.8, bad: 4 }, team: { spin: [10, 60], pace: [10, 60], death: [2.3, 4.5] } },
};
export const fmtOf = (type: string): Fmt => (type === "Test" ? FMT.Test : type === "ODI" ? FMT.ODI : FMT.T20);
export const phaseIn = (f: Fmt, ov: number) => (1 + +(ov >= f.cuts[0]) + +(ov >= f.cuts[1])) as 1 | 2 | 3;
export const FmtCtx = createContext<Fmt>(FMT.T20);
export const useFmt = () => useContext(FmtCtx);
