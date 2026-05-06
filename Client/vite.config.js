import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react({ include: "**/*.jsx" })],
  server: {
    host: true,
    port: 5173,
  },
  preview: {
    host: true,
    // Render injects PORT for the preview server when serving the static
    // build via `npm run preview`. The static-site flow uses dist/ directly,
    // but this keeps `npm run preview` working anywhere.
    port: process.env.PORT ? Number(process.env.PORT) : 4173,
  },
  build: {
    sourcemap: false,
    chunkSizeWarningLimit: 1000,
  },
});
