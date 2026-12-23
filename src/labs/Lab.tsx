import { useEffect, type ReactNode } from "react";
import "@fontsource/ibm-plex-mono/latin-400.css";
import "@fontsource/ibm-plex-mono/latin-500.css";
import "../styles/global.css";
import "../site/lab-pages.css";
import { FmtCtx, type Fmt } from "../data/format";
import { TooltipHost, useTip } from "../components/Tooltip";
import { DeliveryDrawer } from "../components/DeliveryDrawer";
import { useStore } from "../state/store";

/** Styles, format, tooltip and the ball drawer that every Lab chart needs. */
export function Lab({ f, k, children }: { f: Fmt; k: string; children: ReactNode }) {
  const open = useStore((s) => s.openMatch);
  useEffect(() => { open(); const hide = () => useTip.getState().hide(); addEventListener("scroll", hide, { passive: true }); return () => { removeEventListener("scroll", hide); hide(); }; }, [k, open]);
  return <FmtCtx.Provider value={f}><div className="labs">{children}<TooltipHost /><DeliveryDrawer /></div></FmtCtx.Provider>;
}
