import { create } from "zustand";
import type { BallFilters } from "../data/analytics";
import { DEFAULT_FILTERS } from "../data/analytics";
import type { Delivery } from "../data/types";

export interface DrawerPayload {
  title: string;
  subtitle?: string;
  balls: Delivery[];
}

interface AppState {
  playerId: string | null;
  comparePlayerId: string | null; // pinned ghost for Player Lab
  teamId: string | null;
  compareTeamId: string | null;

  filters: BallFilters;
  innings: number; // 0 = all, else 1-based

  drawer: DrawerPayload | null;

  openMatch: () => void;
  setPlayer: (id: string | null) => void;
  setComparePlayer: (id: string | null) => void;
  setTeam: (id: string | null) => void;
  setCompareTeam: (id: string | null) => void;
  setFilters: (f: Partial<BallFilters>) => void;
  clearCrossFilter: () => void;
  resetFilters: () => void;
  setInnings: (i: number) => void;
  openDrawer: (p: DrawerPayload) => void;
  closeDrawer: () => void;
}

export const useStore = create<AppState>((set) => ({
  playerId: null,
  comparePlayerId: null,
  teamId: null,
  compareTeamId: null,
  filters: { ...DEFAULT_FILTERS },
  innings: 0,
  drawer: null,

  /** A new match starts with clean filters and no players or teams carried over. */
  openMatch: () => set({ filters: { ...DEFAULT_FILTERS }, innings: 0, drawer: null, playerId: null, comparePlayerId: null, teamId: null, compareTeamId: null }),
  setPlayer: (id) => set({ playerId: id }),
  setComparePlayer: (id) => set({ comparePlayerId: id }),
  setTeam: (id) => set({ teamId: id }),
  setCompareTeam: (id) => set({ compareTeamId: id }),
  setFilters: (f) => set((s) => ({ filters: { ...s.filters, ...f } })),
  clearCrossFilter: () =>
    set((s) => ({ filters: { ...s.filters, batter: null, bowler: null } })),
  resetFilters: () => set({ filters: { ...DEFAULT_FILTERS } }),
  setInnings: (i) => set({ innings: i }),
  openDrawer: (p) => set({ drawer: p }),
  closeDrawer: () => set({ drawer: null }),
}));
