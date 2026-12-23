import { useEffect } from "react";
import { BRAND } from "./brand";
export const HOME = `${BRAND}: every match, taken apart ball by ball`;
export function useTitle(t?: string | null | false) { useEffect(() => { if (t) document.title = `${t} | ${BRAND}`; return () => { document.title = HOME; }; }, [t]); }
