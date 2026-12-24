import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/red-hat-display/wght.css";
import "@fontsource-variable/archivo/wght.css";
import App from "./site/App";

// After an update the old script files are gone. Someone who had the site open gets the new version instead of an error.
addEventListener("vite:preloadError", (e) => { try { const k = "reloaded", t = Date.now(); if (t - Number(sessionStorage.getItem(k) ?? 0) < 60_000) return; sessionStorage.setItem(k, String(t)); e.preventDefault(); location.reload(); } catch { /* storage is off: show the error */ } });

createRoot(document.getElementById("root")!).render(<StrictMode><App /></StrictMode>);
