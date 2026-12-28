import { defineConfig } from "vite";
import tailwind from "@tailwindcss/vite";
export default defineConfig({
  base: "./",
  plugins: [
    tailwind(),
    {
      name: "offline",
      enforce: "post",
      generateBundle(_, bundle) {
        const files = [
          "./",
          ...Object.keys(bundle).filter((x) => !x.endsWith(".map")),
        ];
        this.emitFile({
          type: "asset",
          fileName: "sw.js",
          source: `
const name='ops-'+self.registration.scope+'-${Date.now()}', files=${JSON.stringify(files)}
self.oninstall=e=>e.waitUntil(caches.open(name).then(c=>c.addAll(files)))
self.onactivate=e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('ops-'+self.registration.scope+'-')&&k!==name).map(k=>caches.delete(k)))).then(()=>clients.claim()))
self.onfetch=e=>{if(e.request.method==='GET'&&e.request.url.startsWith(self.registration.scope))e.respondWith(caches.open(name).then(async c=>await c.match(e.request,{ignoreSearch:true,ignoreVary:true})||fetch(e.request)))}
`,
        });
      },
    },
  ],
  build: {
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
