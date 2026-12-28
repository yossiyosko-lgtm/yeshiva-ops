import { change, id, now, demo } from "./localDb";
import { base, product, ticket, shopping, day } from "../services/ops";
export const seed = () =>
  change(
    "products",
    id(),
    "אתחול",
    (s) => {
      if (s.audit_logs.length) return;
      if (demo) {
        ["משק העמק", "שיווק הדר", "אלי כהן", "יוסי לוי"].forEach((name, i) =>
          s.suppliers.push({
            ...base(),
            name,
            category: ["מוצרי חלב", "מזון יבש", "אינסטלציה", "אחזקה"][i],
            type:
              i < 2
                ? "product_supplier"
                : i === 2
                  ? "contractor"
                  : "internal_worker",
            phone: null,
            email: null,
            notes: null,
            active: true,
          }),
        );
        [
          "חלב 3%",
          "אורז בסמטי",
          "שמן קנולה",
          "קמח לבן",
          "נייר לניגוב",
          "סבון ידיים",
        ].forEach((name, i) =>
          s.products.push({
            ...product(name),
            category: i < 4 ? "מטבח" : "ניקיון",
            unit: ["ליטר", "ק״ג", "בקבוק", "ק״ג", "גליל", "ליטר"][i],
            current_qty: [8, 12, 4, 42, 36, 20][i],
            min_qty: 15,
            last_unit_price: [6, 8, 11, 5, 3, 9][i],
            preferred_supplier_id: s.suppliers[i ? 1 : 0].id,
          }),
        );
        [
          "נזילה מתחת לכיור",
          "החלפת מנורה",
          "ידית רופפת בדלת",
          "תיקון ברז",
        ].forEach((t, i) =>
          s.tickets.push({
            ...ticket(
              t,
              ["פנימייה • חדר 12", "בית המדרש", "חדר האוכל", "חצר"][i],
            ),
            priority: i ? "normal" : "urgent",
            status: i === 1 ? "in_progress" : "open",
          }),
        );
        s.shopping_list.push(
          shopping("סוללות AA", "8", "לשעוני הקיר"),
          shopping("שקיות אשפה", "3"),
        );
      }
      (["departure", "arrival", "weekly"] as const).forEach((phase, i) =>
        s.checklist_templates.push({
          ...base(),
          phase,
          title: ["יציאת בחורים", "קליטת בחורים", "בדיקה שבועית"][i],
          items: [
            ["כיבוי מזגנים", "סגירת חלונות", "נעילת חדרים"],
            ["סידור מיטות", "בדיקת מים חמים", "ניקיון חדר האוכל"],
            ["בדיקת תאורת חירום", "מעבר בחצר", "בדיקת ברזים"],
          ][i],
        }),
      );
      if (demo)
        for (let i = 0; i < 4; i++) {
          const supplier_id = s.suppliers[i % 2].id,
            p = s.products[i % 2],
            o = base();
          s.orders.push({
            ...o,
            supplier_id,
            status: i < 2 ? "ordered" : "received",
            expected_date: day(-i),
            received_date: i < 2 ? null : now(),
            updated_at: now(),
            total_amount: 10 * p.last_unit_price!,
            invoice_image_url: null,
            notes: null,
          });
          s.order_items.push({
            id: id(),
            product_id: p.id,
            order_id: o.id,
            qty_ordered: 10,
            qty_received: i < 2 ? 0 : 10,
            unit_price: p.last_unit_price,
            free_text_name: null,
          });
          if (i >= 2)
            s.receiving_reviews.push({
              ...base(),
              supplier_id,
              order_id: o.id,
              quality_rating: i === 2 ? 5 : 3,
              is_complete: true,
              on_time_status: i === 2 ? "on_time" : "very_late",
              defect_notes: null,
              defect_image_url: null,
            });
        }
    },
    demo ? "נתוני הדגמה" : "תבניות התחלתיות",
  );
