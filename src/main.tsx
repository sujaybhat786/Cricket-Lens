import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/red-hat-display/wght.css";
import "@fontsource-variable/archivo/wght.css";
import App from "./site/App";


createRoot(document.getElementById("root")!).render(<StrictMode><App /></StrictMode>);
