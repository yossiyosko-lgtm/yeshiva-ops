import { Capacitor } from "@capacitor/core";
import { LocalNotifications as local } from "@capacitor/local-notifications";
import type { State } from "../types/database";
import { summary, day } from "./ops";
export const notifications = {
  native: Capacitor.isNativePlatform(),
  async enable(s: State) {
    if ((await local.requestPermissions()).display !== "granted")
      throw Error("יש לאשר התראות במכשיר");
    localStorage.reminders = "1";
    await this.refresh(s);
  },
  async refresh(s: State) {
    const { low, pending } = summary(s);
    await local.cancel({
      notifications: (await local.getPending()).notifications,
    });
    const list = [
      ...low.map((p) => ({ title: "מלאי נמוך", body: p.name, date: day() })),
      ...pending
        .filter((o) => o.expected_date)
        .map((o) => ({
          title: "הזמנה באיחור",
          body: s.suppliers.find((x) => x.id === o.supplier_id)!.name,
          date: o.expected_date! + "T00:00:00",
        })),
      ...s.checklist_runs
        .filter((r) => r.status === "in_progress")
        .map((r) => ({ title: "בדיקה להשלמה", body: r.title, date: day() })),
    ];
    if (list.length)
      await local.schedule({
        notifications: list.map(({ title, body, date }, i) => {
          const at = new Date(date.slice(0, 10) + "T09:00:00");
          if (date.includes("T")) at.setDate(at.getDate() + 1);
          if (+at < Date.now()) {
            at.setTime(Date.now());
            at.setDate(at.getDate() + 1);
            at.setHours(9, 0, 0, 0);
          }
          return { title, body, id: i + 1, schedule: { at } };
        }),
      });
  },
};
