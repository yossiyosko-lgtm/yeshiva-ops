import type { State, Tables } from "../types/database";
export type Folder = Tables["inventory_folders"];
export function tree(s: State) {
  const nodes = new Map(s.inventory_folders.map((f) => [f.id, f]));
  function chain(uid: string | null) {
    const result: Folder[] = [],
      seen = new Set<string>();
    while (uid) {
      if (seen.has(uid))
        throw Error("אי אפשר להעביר תיקייה לתוך עצמה או לתיקיית משנה שלה");
      seen.add(uid);
      const folder = nodes.get(uid);
      if (!folder) throw Error("התיקייה אינה קיימת");
      result.unshift(folder);
      uid = folder.parent_id;
    }
    return result;
  }
  const path = (uid?: string | null) =>
    chain(uid || null)
      .map((f) => f.name)
      .join(" / ") || "כל המלאי";
  const paths = new Map([...nodes.keys()].map((k) => [k, path(k)]));
  const options = [...nodes.values()].sort((a, b) =>
    paths.get(a.id)!.localeCompare(paths.get(b.id)!, "he", { numeric: true }),
  );
  function inside(root: string | null, uid?: string | null) {
    return !root || chain(uid || null).some((x) => x.id === root);
  }
  function scope(root: string | null) {
    return s.products.filter((p) => inside(root, p.folder_id));
  }
  return { chain, path, options, inside, scope, nodes };
}
export function validateTree(s: State) {
  const seen = new Set<string>();
  tree(s);
  for (const f of s.inventory_folders) {
    const key = JSON.stringify([f.parent_id, f.name.trim().toLowerCase()]);
    if (!f.name.trim() || seen.has(key))
      throw Error("יש לבחור שם תיקייה ייחודי באותה רמה");
    seen.add(key);
  }
}
