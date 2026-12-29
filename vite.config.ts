import { shares } from "./server/shares";
import { defineConfig } from "vite";
import tailwind from "@tailwindcss/vite";
import { readFileSync } from "node:fs";
const release = Date.now().toString();
export default defineConfig({
  preview: { headers: { "Cache-Control": "no-store" } },
  base: "./",
  plugins: [
    tailwind(),
    {
      name: "ops-share-api",
      configureServer(server) {
        server.middlewares.use("/api/links", shares);
      },
      configurePreviewServer(server) {
        server.middlewares.use("/api/links", shares);
      },
    },
    {
      name: "offline",
      enforce: "post",
      transformIndexHtml() {
        return [
          {
            tag: "meta",
            attrs: { name: "ops-release", content: release },
            injectTo: "head" as const,
          },
        ];
      },
      generateBundle(_, bundle) {
        const files = [
          "index.html",
          ...Object.keys(bundle).filter(
            (x) => x !== "index.html" && !x.endsWith(".map"),
          ),
        ];
        this.emitFile({
          type: "asset",
          fileName: "sw.js",
          source: readFileSync("worker.template.js", "utf8")
            .replace("__VERSION__", release)
            .replace("__FILES__", JSON.stringify(files)),
        });
      },
    },
  ],
  build: {
    outDir: process.env.OPS_QA_DIST || "dist",
    rollupOptions: {
      onwarn(w, warn) {
        if (
          w.code === "MODULE_LEVEL_DIRECTIVE" &&
          w.id?.includes("lucide-react") &&
          w.message.includes("use client")
        )
          return;
        warn(w);
      },
      output: {
        manualChunks: { react: ["react", "react-dom/client"], db: ["dexie"] },
      },
    },
  },
});
