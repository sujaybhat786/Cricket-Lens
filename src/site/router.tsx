import { useSyncExternalStore, type AnchorHTMLAttributes } from "react";

const subs = new Set<() => void>();
const sub = (f: () => void) => { subs.add(f); addEventListener("popstate", f); return () => { subs.delete(f); removeEventListener("popstate", f); }; };
export const usePath = () => useSyncExternalStore(sub, () => location.pathname);
export function go(to: string, keep = false) {
  if (to !== location.pathname) history.pushState(null, "", to);
  subs.forEach((f) => f());
  if (!keep) scrollTo(0, 0);
}
export function A({ to, keep, ...p }: AnchorHTMLAttributes<HTMLAnchorElement> & { to: string; keep?: boolean }) {
  return <a href={to} {...p} onClick={(e) => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return; e.preventDefault(); go(to, keep); }} />;
}
