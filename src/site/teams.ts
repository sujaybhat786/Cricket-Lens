// Team colours. `fill`/`ink` paint large fields; `day`/`night` are line colours
// that stay legible on the light and dark grounds. `alt` is used for the second
// side when two fills are too close to tell apart (India v England, say).
export interface Kit { fill: string; ink: string; day: string; night: string }
const k = (fill: string, ink: string, day = fill, night = fill): Kit => ({ fill, ink, day, night });

const KITS: Record<string, [Kit, Kit]> = {
  IND: [k("#1a5fe6", "#ffffff", "#1a5fe6", "#6f9dff"), k("#ff8a1f", "#241000", "#b85600", "#ff9d42")],
  SL: [k("#f5b51b", "#141b4d", "#946500", "#f5b51b"), k("#1b2f7d", "#ffd15c", "#1b2f7d", "#8fa3f5")],
  AUS: [k("#ffcf0d", "#0a3a22", "#8a6a00", "#ffcf0d"), k("#00573f", "#ffcf0d", "#00573f", "#3fbf94")],
  NZ: [k("#12161d", "#ffffff", "#12161d", "#e6ebf2"), k("#cfd6dd", "#12161d", "#59636e", "#cfd6dd")],
  SA: [k("#00754b", "#ffffff", "#00754b", "#38c78f"), k("#ffb81c", "#063d28", "#946500", "#ffb81c")],
  ENG: [k("#8fcbff", "#0a1f4a", "#1f6fb5", "#8fcbff"), k("#c8142f", "#ffffff", "#c8142f", "#ff7385")],
  WI: [k("#7a1338", "#ffd55e", "#7a1338", "#f07ba4"), k("#ffd55e", "#5c0b28", "#8a6500", "#ffd55e")],
  PAK: [k("#0b6b45", "#ffffff", "#0b6b45", "#4bcf97"), k("#c5ef6b", "#0b3a26", "#557a00", "#c5ef6b")],
  BAN: [k("#d92b3a", "#ffffff", "#c21f2e", "#ff7d88"), k("#006a4e", "#ffffff", "#006a4e", "#3fc79d")],
  AFG: [k("#1d63c9", "#ffffff", "#1d63c9", "#7eb0ff"), k("#d6202f", "#ffffff", "#c21a28", "#ff7d88")],
  IRE: [k("#0f8f4f", "#ffffff", "#0b7a42", "#4fd694"), k("#173a7a", "#ffffff", "#173a7a", "#92b2f5")],
  ZIM: [k("#c92a1f", "#ffe14d", "#b3221a", "#ff8076"), k("#ffdc2e", "#3b0d08", "#806a00", "#ffdc2e")],
  CSK: [k("#ffd21f", "#152a6b", "#8a6a00", "#ffd21f"), k("#152a6b", "#ffd21f", "#152a6b", "#8fa8f7")],
  MI: [k("#0b4ea2", "#ffffff", "#0b4ea2", "#74a9f7"), k("#d9b36a", "#0a2547", "#86611a", "#d9b36a")],
  RCB: [k("#c8102e", "#ffffff", "#c8102e", "#ff7587"), k("#1c1b1f", "#e9c46a", "#1c1b1f", "#e9c46a")],
  KKR: [k("#3d2080", "#f7cb6b", "#3d2080", "#b59bf5"), k("#f7cb6b", "#2b145f", "#8a6200", "#f7cb6b")],
  SRH: [k("#ff6b1a", "#210c00", "#bd4400", "#ff8a47"), k("#1e1a17", "#ff8a47", "#1e1a17", "#ffb48a")],
  DC: [k("#1f62d8", "#ffffff", "#1f62d8", "#7fabff"), k("#e0303f", "#ffffff", "#c8202f", "#ff808b")],
  GT: [k("#15233f", "#e8c67e", "#15233f", "#e8c67e"), k("#d8b56b", "#15233f", "#806017", "#d8b56b")],
  LSG: [k("#27b6ea", "#05283a", "#08769d", "#27b6ea"), k("#f26a1b", "#240d00", "#b84a07", "#ff8d4a")],
  PBKS: [k("#d71f2b", "#ffffff", "#c81a26", "#ff7a84"), k("#c9ced6", "#4a0a10", "#5c6572", "#c9ced6")],
  RR: [k("#e62a86", "#ffffff", "#cc1a72", "#ff7dba"), k("#23408f", "#ffffff", "#23408f", "#94adf5")],
};
const NONE: Kit = k("#5a6480", "#ffffff", "#5a6480", "#aab3d0");

function lab(hex: string): [number, number, number] {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  const l = Math.cbrt(0.4122 * r + 0.5363 * g + 0.0515 * b), m = Math.cbrt(0.2119 * r + 0.6807 * g + 0.1074 * b), s = Math.cbrt(0.0883 * r + 0.2817 * g + 0.63 * b);
  return [0.2105 * l + 0.7936 * m - 0.0041 * s, 1.978 * l - 2.4286 * m + 0.4506 * s, 0.0259 * l + 0.7828 * m - 0.8087 * s];
}
const dist = (a: string, b: string) => Math.hypot(...lab(a).map((v, i) => v - lab(b)[i]));

/** Colours for a pairing; the second side switches to its alternate kit on a clash. */
export function kits(a: string, b: string): [Kit, Kit] {
  const A = (KITS[a] ?? [NONE, NONE])[0], [b0, b1] = KITS[b] ?? [NONE, NONE];
  return [A, dist(A.fill, b0.fill) < 0.2 && dist(A.fill, b1.fill) > dist(A.fill, b0.fill) ? b1 : b0];
}
export const kit = (c: string): Kit => (KITS[c] ?? [NONE, NONE])[0];

const CODES: Record<string, string> = { India: "IND", Australia: "AUS", England: "ENG", "South Africa": "SA", "New Zealand": "NZ", "West Indies": "WI", Pakistan: "PAK", "Sri Lanka": "SL", Bangladesh: "BAN", Afghanistan: "AFG", Ireland: "IRE", Zimbabwe: "ZIM", "Chennai Super Kings": "CSK", "Delhi Capitals": "DC", "Gujarat Titans": "GT", "Kolkata Knight Riders": "KKR", "Lucknow Super Giants": "LSG", "Mumbai Indians": "MI", "Punjab Kings": "PBKS", "Rajasthan Royals": "RR", "Royal Challengers Bengaluru": "RCB", "Sunrisers Hyderabad": "SRH" };
export const codeOf = (n: string) => CODES[n] ?? n.slice(0, 3).toUpperCase();
/** National sides fly their flag. The IPL sides and West Indies, who have no national flag, fly plain team colours. */
/** True width to height of the flags in /flags/wide. The squarer 4:3 set in /flags is for small spaces. */
export const RATIO: Record<string, number> = { AUS: 2.0, BAN: 1.667, ENG: 1.667, IND: 1.5, IRE: 2.0, NZ: 2.0, PAK: 1.5, SA: 1.5, SL: 2.0, ZIM: 2.0 };
export const FLAGS = new Set(["IND", "SL", "AUS", "NZ", "SA", "ENG", "PAK", "BAN", "AFG", "IRE", "ZIM"]);
