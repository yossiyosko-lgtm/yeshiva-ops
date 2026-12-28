import fs from "node:fs";
let sql =
    fs.readFileSync("supabase/schema.sql", "utf8") +
    fs.readFileSync("supabase/inventory.sql", "utf8") +
    fs.readFileSync("supabase/notes.sql", "utf8"),
  names = [],
  code =
    "export type Actor='user'|'gpt_agent'|'claude_agent'\nexport interface Tables {\n";
for (let [, name, body] of sql.matchAll(
  /create table if not exists (\w+) \(([\s\S]+?)\n\);/g,
)) {
  names.push(name);
  code += name + ": {\n";
  if (name === "products")
    code +=
      "carton_sizes?: (number|{packs:number,content:number,unit:string})[]\nfolder_id?: string | null\n";
  for (let line of body.trim().split("\n")) {
    let [key, t] = line.trim().replace(/,$/, "").split(" ");
    let type =
      line.match(/ in \((.+?)\)/)?.[1].replaceAll(", ", "|") ??
      (key === "actor"
        ? "Actor"
        : t === "jsonb"
          ? key.endsWith("data")
            ? "unknown"
            : key === "items"
              ? "string[]"
              : "{label:string,done:boolean}[]"
          : ["int", "numeric"].includes(t)
            ? "number"
            : t === "boolean"
              ? "boolean"
              : "string");
    code +=
      key +
      ": " +
      type +
      (/not null|primary key/.test(line) ? "" : " | null") +
      "\n";
  }
  code += "}\n";
}
fs.writeFileSync(
  "src/types/database.ts",
  code +
    "}\nexport const names=" +
    JSON.stringify(names) +
    " as const\nexport type State={[K in keyof Tables]:Tables[K][] }\nexport interface SupplierScorecard {supplier_id:string;supplier_name:string;total_reviews:number;avg_quality_rating:number|null;completeness_pct:number;on_time_pct:number}\n",
);
