import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  // Only whether a key exists reaches the browser, never the key.
  define: { __LIVE__: JSON.stringify(!!process.env.CRICKET_API_KEY) },
});
