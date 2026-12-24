// Browser port of prob_first() in scripts/fit_winprob.py, for live scores. scripts/check_winprob.mjs holds the two together.
export interface Model { max: number; p: number[]; q: number[]; par: number; s0: number; b1: number[]; b2: number[] }
const sig = (x: number) => 1 / (1 + Math.exp(-Math.max(-30, Math.min(30, x))));
/** Runs a side usually adds from here, with n balls gone and w wickets down. */
export function remaining(M: Model, n: number, w: number, maxb = M.max) { let F = M.p[0]; for (let i = 0; i < Math.min(9, w); i++) F *= M.p[2 + i]; return F * (1 - Math.exp((-M.p[1] * Math.max(maxb - n, 0)) / F)); }
export function probFirst(M: Model, chase: boolean, n: number, r: number, w: number, target = 0, maxb = M.max) {
  const u = Math.max(maxb - n, 0), z0 = remaining(M, n, w, maxb);
  if (!chase) return sig(M.b1[0] + ((r + (w < 10 ? z0 : 0) - M.par) / M.s0) * (M.b1[1] + (M.b1[2] * n) / M.max));
  const need = target - r;
  if (need <= 0) return 0;
  if (u <= 0 || w >= 10) return need === 1 ? 0.5 : 1;
  const g = u / M.max, z = (z0 - need) / (Math.sqrt(Math.max(M.q[0] * u + M.q[1] * u * u, 1e-6)) + 1);
  return 1 - sig(M.b2[0] + M.b2[3] * g + z * (M.b2[1] + M.b2[2] * g));
}
