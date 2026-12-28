import type { State } from "../types/database";
export const round = (x: number) => +x.toFixed(3);
export function report(s: State, from: string, to: string) {
  const start = new Date(from + "T00:00:00"),
    end = new Date(to + "T00:00:00");
  end.setDate(end.getDate() + 1);
  const days = Math.round((+end - +start) / 86400000);
  const prev = new Date(start);
  prev.setDate(prev.getDate() - days);
  const groups = new Map<string, State["inventory_movements"]>();
  for (const m of s.inventory_movements) {
    if (!m.created_at || m.reverted_by_id) continue;
    if (!groups.has(m.product_id)) groups.set(m.product_id, []);
    groups.get(m.product_id)!.push(m);
  }
  const incoming = new Map<string, number>();
  const orders = new Set(
    s.orders
      .filter(
        (o) => o.status === "ordered" || o.status === "partially_received",
      )
      .map((o) => o.id),
  );
  for (const line of s.order_items)
    if (line.product_id && orders.has(line.order_id))
      incoming.set(
        line.product_id,
        (incoming.get(line.product_id) || 0) +
          line.qty_ordered -
          (line.qty_received || 0),
      );
  return s.products.map((p) => {
    const movements = (groups.get(p.id) || []).sort(
      (a, b) => Date.parse(b.created_at!) - Date.parse(a.created_at!),
    );
    let closing = p.current_qty,
      opening = p.current_qty,
      used = 0,
      waste = 0,
      received = 0,
      correction = 0,
      zeros = 0,
      previous = 0;
    const events = [];
    for (const m of movements) {
      const date = new Date(m.created_at!),
        n = m.qty_delta;
      if (date < prev) break;
      if (date < start) {
        if (m.movement_type === "used") previous -= n;
        continue;
      }
      if (date >= end) closing = round(closing - n);
      else {
        events.push(m);
        if (opening === 0 && n < 0) zeros++;
        if (m.movement_type === "used") used -= n;
        if (m.movement_type === "write_off") waste -= n;
        if (m.movement_type === "received") received += n;
        if (m.movement_type === "correction") correction += n;
      }
      opening = round(opening - n);
    }
    const daily = used / days,
      ordered = round(incoming.get(p.id) || 0);
    return {
      p,
      opening,
      closing,
      events,
      zeros,
      ordered,
      used: round(used),
      previous: round(previous),
      received: round(received),
      waste: round(waste),
      correction: round(correction),
      daily: round(daily),
      cover: daily ? Math.floor(p.current_qty / daily) : null,
      need: Math.max(0, round(p.min_qty - p.current_qty - ordered)),
      value:
        p.last_unit_price === null
          ? null
          : round(p.current_qty * p.last_unit_price),
    };
  });
}
