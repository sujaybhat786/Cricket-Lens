import type { Fmt } from "./format";
import type { PlayerLookup } from "./analytics";

export interface Wicket {
  kind: string;
  out: string;
  fielders: string[];
}

/** Enriched delivery from the ETL. wh/pm are MODELED reconstructions. */
export interface Delivery {
  ov: number;
  b: number;
  bat: string;
  bwl: string;
  ns: string;
  rb: number;
  re: number;
  rt: number;
  ek: string | null;
  wk: Wicket | null;
  cr: number;
  cw: number;
  ph: 1 | 2 | 3;
  wp: number | null; // chance the side batting first wins; null in Tests
  wh: [number, number] | null; // [field angle deg, distance 0..1.15]
  pm: [number, number]; // [line -1..1 (leg->off), length m from stumps]
  bd: 0 | 4 | 6; // a real boundary, not all-run
  conc: number; // runs charged to the bowler
  i?: number; // position in the whole match
  // player-dossier balls only:
  m?: string;
  when?: string;
}

export interface Innings {
  team: string; code: string; t: 0 | 1; nth: number; so: boolean; label: string;
  total: number; wickets: number; balls: number; target: number | null; targetBalls: number; deliveries: Delivery[];
}

/** A delivery that changed the match: by win probability, or by weight of event in Tests. */
export interface KeyMoment {
  i: number; inn: number; team: string; ov: number; b: number; swing: number; wpFrom: number | null; wpTo: number | null;
  bat: string; bwl: string; rb: number; rt: number; wk: Wicket | null; score: string; desc: string;
}

export interface LabMatch {
  id: string; fmt: Fmt; teams: [string, string]; short: [string, string]; prob: boolean; innings: Innings[]; keyMoments: KeyMoment[]; lookup: PlayerLookup;
}

export interface BattingAgg {
  runs: number;
  balls: number;
  outs: number;
  bowlerOuts: number;
  sr: number | null;
  avg: number | null;
  boundaryPct: number | null;
  dotPct: number | null;
  fours: number;
  sixes: number;
}

export interface BowlingAgg {
  balls: number;
  runs: number;
  wkts: number;
  econ: number | null;
  sr: number | null;
  avg: number | null;
  dotPct: number | null;
  boundaryPct: number | null;
}

export interface PlayerMeta {
  bat: "R" | "L";
  bowl: string | null;
  wk: boolean;
  uncertain: boolean;
}

export interface AccelBucket {
  bucket: string;
  sr: number | null;
  balls: number;
}

export interface PlayerInningsEntry {
  m: string;
  date: string;
  opp: string;
  runs: number;
  balls: number;
  out: boolean;
  prog: number[];
}

export interface Player {
  id: string;
  name: string;
  team: string;
  meta: PlayerMeta;
  role: string;
  lookup: PlayerLookup;
  span: [string, string];
  matches: number;
  batting: {
    overall: BattingAgg;
    phase: Record<string, BattingAgg>;
    vsKind: Record<string, BattingAgg>;
    vsType: Record<string, BattingAgg>;
    dismissals: Record<string, number>;
    dismissalPhase: Record<string, number>;
    acceleration: AccelBucket[];
    innings: PlayerInningsEntry[];
    vsBowlers: ({ name: string; type: string | null } & BattingAgg)[];
  };
  bowling: {
    overall: BowlingAgg;
    phase: Record<string, BowlingAgg>;
    vsHand: Record<string, BowlingAgg>;
    wicketKinds: Record<string, number>;
    vsBatters: ({ name: string; hand: string } & BowlingAgg)[];
  };
  balls: { bat: Delivery[]; bowl: Delivery[] };
}

export interface PlayerIndexEntry { id: string; name: string; bat: string; bowl: string | null; wk: boolean; uncertain: boolean }

export interface SquadRow { i: string; n: string; h?: string; b?: string; w?: 1; u?: 1; m: number; bat: [runs: number, balls: number]; bowl: [runs: number, balls: number, wkts: number]; p: [number, number][] }
export interface TeamRow { n: string; c: string; m: [id: string, date: string, opp: string, result: -1 | 0 | 1][]; won: number; bat: [number, number, number][]; bowl: [number, number, number][]; ct: number; ro: number; sq: SquadRow[] }
export interface VenueRow { n: string; c: string; m: number; f: number | null; ch: [number, number]; s: [number, number, number]; p: [number, number, number] }
/** One competition: every side, its phases and squad, the grounds, and the averages to compare with. */
export interface TeamBook { key: string; f: Fmt["key"]; since: string; n: number; comp: [number, number][]; acc: [number, number][]; teams: TeamRow[]; venues: VenueRow[] }

export const PACE_TYPES = ["RF", "RM", "LF", "LM"];
export const SPIN_TYPES = ["OB", "LB", "SLA", "LWS"];
export const BOWL_TYPE_LABELS: Record<string, string> = {
  RF: "Right-arm fast",
  RM: "Right-arm medium",
  LF: "Left-arm fast",
  LM: "Left-arm medium",
  OB: "Off-spin",
  LB: "Leg-spin",
  SLA: "Left-arm orthodox",
  LWS: "Left-arm wrist spin",
};
