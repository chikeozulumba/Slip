import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { cloudflare } from "@cloudflare/vite-plugin";

// React for the SPA + the Cloudflare plugin, which reads wrangler.jsonc and runs
// the Hono Worker inside Vite's dev server (so the API and frontend share one origin).
export default defineConfig({
  plugins: [react(), cloudflare()],
});
