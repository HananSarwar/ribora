import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    // Docker on Windows does not tell when a file changes, so there Vite has to look itself.
    watch: { usePolling: process.env.WATCH_BY_POLLING === "true", interval: 1000 },
    proxy: {
      // The browser asks this server for /api/..., which passes it to the backend.
      "/api": {
        target: process.env.API_URL ?? "http://localhost:8000",
        rewrite: (path) => path.replace(/^\/api/, ""),
      },
    },
  },
});
