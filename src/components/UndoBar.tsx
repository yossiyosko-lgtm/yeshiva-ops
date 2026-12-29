import { useEffect, useState } from "react";
import { CircleCheck, CircleAlert, Undo2, X } from "lucide-react";
import { changes, undo } from "../db/localDb";
import type { Tables } from "../types/database";
type Log = Tables["audit_logs"];
const labels: Record<string, string> = {
  notes: "פתק",
  products: "מלאי",
  orders: "הזמנה",
  shopping_list: "קניות",
  tickets: "תקלה",
  suppliers: "איש קשר",
  checklist_templates: "תבנית",
  checklist_runs: "בדיקה",
  inventory_folders: "תיקייה",
  stock_counts: "ספירת מלאי",
  stock_lines: "פריט",
};
function Notice({ log, close }: { log: Log; close: (id: string) => void }) {
  const [error, fail] = useState(""),
    [busy, lock] = useState(false);
  useEffect(() => {
    const n = setTimeout(() => close(log.id), 6000);
    return () => clearTimeout(n);
  }, [log.id, error]);
  return (
    <div className="undoNotice" role="status">
      {error ? <CircleAlert /> : <CircleCheck />}
      <span>
        {error ||
          (labels[log.entity_type] || "שינוי") +
            " · " +
            (log.action === "שחזור" ? "הפעולה בוטלה" : log.action) +
            (log.reason && log.action !== "שחזור" ? " · " + log.reason : "")}
      </span>
      {!error && (
        <button
          disabled={busy}
          onClick={async () => {
            lock(true);
            try {
              await undo(log);
              close(log.id);
            } catch (e) {
              fail((e as Error).message);
            }
          }}
        >
          <Undo2 />
          {log.action === "שחזור" ? "החזרה" : "ביטול"}
        </button>
      )}
      <button aria-label="סגירת הודעה" onClick={() => close(log.id)}>
        <X />
      </button>
    </div>
  );
}
export default function UndoBar() {
  const [logs, set] = useState<Log[]>([]);
  useEffect(() => {
    function saved(e: Event) {
      const log = (e as CustomEvent<Log>).detail;
      set((a) => [
        ...a.filter((x) => log.action !== "שחזור" || x.id !== log.reason),
        log,
      ]);
    }
    changes.addEventListener("saved", saved);
    return () => changes.removeEventListener("saved", saved);
  }, []);
  return (
    <div className="undoStack">
      {logs.map((log) => (
        <Notice
          log={log}
          key={log.id}
          close={(id) => set((a) => a.filter((l) => l.id !== id))}
        />
      ))}
    </div>
  );
}
