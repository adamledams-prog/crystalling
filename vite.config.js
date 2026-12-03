import { defineConfig } from "vite";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const rootDir = dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  root: resolve(rootDir, "frontend"),
  publicDir: resolve(rootDir, "frontend/public"),
  server: {
    port: 5173,
    strictPort: false,
    open: true,
    host: true,
    proxy: {
      "/api": {
        target: "http://localhost:3000",
        changeOrigin: true,
      },
      "/ws": {
        target: "http://localhost:3000",
        ws: true,
        changeOrigin: true,
      },
    },
    headers: {
      "Cache-Control": "no-store",
    },
  },
  preview: {
    port: 4173,
    open: true,
  },
  build: {
    outDir: resolve(rootDir, "dist"),
    emptyOutDir: true,
    rollupOptions: {
      input: resolve(rootDir, "frontend/index.html"),
    },
  },
});