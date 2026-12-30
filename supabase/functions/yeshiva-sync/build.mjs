import { build } from "esbuild";
import { resolve } from "node:path";
const result = await build({
  entryPoints: ["supabase/functions/yeshiva-sync/index.ts"],
  write: false,
  bundle: true,
  format: "esm",
  platform: "neutral",
  target: "es2022",
  plugins: [
    {
      name: "pure-domain",
      setup(b) {
        b.onResolve({ filter: /db\/localDb$/ }, () => ({
          path: "edge-db",
          namespace: "domain",
        }));
        b.onLoad({ filter: /.*/, namespace: "domain" }, () => ({
          contents:
            'export const now=()=>new Date().toISOString(),id=()=>crypto.randomUUID(),check=v=>{if(!v)throw Error("invalid")},change=()=>{throw Error("local only")}',
        }));
      },
    },
  ],
});
process.stdout.write(result.outputFiles[0].text);
