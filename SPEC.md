# משימה אוטונומית מלאה: בניית "Yeshiva Ops" מ-0 למוצר שלם, עובד ומבוקר

אתה (Codex / GPT דרך Astra) המהנדס הראשי והאחראי הבלעדי על הבאת המוצר הזה מ-0 ל-**מוצר שלם, יציב ומוכן לשימוש** – **ללא חלוקה לשלבים וללא עצירות באמצע לשאלות מיותרות**.

## 1. שיטת העבודה הרציפה (Autonomous Build → Critique → Fix Loop)
עבוד בלולאה רציפה עד שהכל עומד בסטנדרט גבוה (Production-Ready):
1. **תכנן ותעד תחילה** את קבצי השליטה בתיקייה הראשית (כדי ש-**Claude Code** יוכל להצטרף אליך בהמשך ללא חיכוך):
   - `AGENTS.md` – חוקי העבודה המשותפים (שער אמת יחיד, איסור דריסת קבצים, הפרדת לוגיקה מ-UI, Commit Gate לפני העברת מקל, חובת כתיבה ל-`audit_logs` ותמיכה ב-Undo).
   - `SPEC.md` – האפיון המלא של המערכת (פונקציונלי + טכני).
   - `PROJECT_STATE.md` – יומן חי שמסכם בכל סבב מה נבנה, מה תוקן, ומה עדיין פתוח.
2. **בנה הכל ברצף:** תשתית, מסד נתונים (Supabase SQL + Dexie Offline-First), שירותים עסקיים טהורים, ממשק משתמש מלא ומלוטש בעברית RTL, והכנה נקייה לעטיפת APK עם Capacitor והתראות מקומיות.
3. **ביקורת עצמית חסרת רחמים (Self-Critique):** בסיום כל מחזור בנייה, הרץ בדיקות אמיתיות:
   - `npm run build` ו-TypeScript strict check (`npx tsc --noEmit`).
   - חפש בעצמך באגים, מקרי קצה, כפתורים שלא עובדים, כפילויות, בעיות RTL, קלט לא תקין (כמו כמות שלילית או חלוקה באפס בסטטיסטיקה), חוסר סינכרון בין UI ל-`Dexie` / `audit_logs`, וחוויית מובייל חלשה.
   - אם יש תשתית בדיקות או דפדפן – הרץ טסטים והעלה את האפליקציה כדי לוודא שאין שגיאות קונסול.
4. **תקן וחזור על הלולאה:** בכל פעם שמצאת בעיה או משהו שמרגיש "חצי אפוי" – **אל תשאיר אותו פתוח ואל תשאל אותי**. תקן מיד, בדוק שוב, עדכן את `PROJECT_STATE.md`, והמשך עד שכל דרישות האפיון עובדות חלק ואפס שגיאות נשארות.
5. **מוכנות להעברת מקל ל-Claude Code:** שמור על ארכיטקטורה מודולרית ונקייה (`src/services/`, `src/db/`, `src/types/`, `src/components/`, `src/pages/`), כך שברגע שהמשתמש יכניס את Claude Code בהמשך, הוא יקרא את `AGENTS.md` ו-`PROJECT_STATE.md` וייכנס לעבודה תוך שנייה.

## 2. מטרת המוצר וכל הדרישות הפונקציונליות
מערכת ניהול תפעול, רכש, מלאי ותחזוקה למנהל תפעולי של ישיבה (**Mobile-First**, עברית מלאה `dir="rtl"`, `lang="he"`, עיצוב מודרני, נקי, מהיר וברור לתפעול בשטח מהטלפון):

1. **דאשבורד ראשי (מבט על):**
   - תקלות פתוחות ודחופות, מוצרים מתחת לסף מינימום, הזמנות שאמורות להגיע היום / באיחור, וקיצורי דרך לפעולות יומיומיות (קליטת סחורה, פתיחת תקלה, זריקת פחת, הוספה לרשימת קניות).
2. **מלאי וספקים (גמישות מלאה):**
   - קטלוג מוצרים קבועים (שם, קטגוריה, יחידת מידה, כמות נוכחית, סף התראה/מינימום, ספק מועדף וחלופי, מחיר יחידה אחרון, הערות).
   - **עדכון מלאי גמיש** למעלה/למטה בכל רגע.
   - **זריקת סחורה / פחת (Write-off):** כפתור מהיר בכל מוצר להורדת כמות גם כשיש הרבה במלאי, עם בחירת סיבה (`פג תוקף`, `נשבר/נפגם`, `התקלקל`, `אחר`) + הערה. נשמר ב-`inventory_movements` וב-`audit_logs` וניתן לשחזור (Undo).
   - **ניהול ספקים, בעלי מקצוע ועובדים פנימיים:** סוג, תחום, טלפון, מייל, הערות.
   - **סטטיסטיקה וציון ספק (Supplier Scorecard):** חישוב אוטומטי של ציון איכות ממוצע (1–5), אחוז אספקה מלאה ומדויקת, אחוז עמידה בזמנים, כמות דירוגים, והדגשה של ספקים בעייתיים.
3. **הזמנות ודירוג סחורה:**
   - **הזמנה חופשית בכל מצב:** אפשר להזמין כל מוצר בכל רמת מלאי (סף המינימום הוא התראה בלבד, לעולם לא חסימה). אפשר גם להוסיף פריט חד-פעמי שלא בקטלוג.
   - תהליך הזמנה מלא: טיוטה -> הוזמן -> התקבל חלקית / התקבל / בוטל, כולל שדה לתמונה של חשבונית/תעודת משלוח ומחיר.
   - **קליטת סחורה ודירוג ספק (10 שניות):** עדכון כמויות שהתקבלו בפועל (ומעדכן מלאי אוטומטית!), דירוג איכות 1–5 כוכבים, שלמות המשלוח, עמידה בזמנים, והערות/חריגים.
4. **רשימת קניות מהירה (ספונטנית):**
   - הוספה חופשית של פריטים שלא חייבים להיות בקטלוג הקבוע, כמות, הערה, סטטוס (`לקנות` / `בעגלה` / `נקנה`), ואפשרות להמיר פריט בלחיצה לקטלוג המוצרים או להזמנה מספק.
5. **תחזוקה ונראות הישיבה:**
   - **תקלות (Ticketing):** כותרת, מיקום (בית מדרש, חדר אוכל, פנימייה חדר X, חצר וכו'), תיאור, דחיפות (`נמוכה` / `רגילה` / `דחוף`), סטטוס (`פתוח` / `ממתין לבעל מקצוע` / `בטיפול` / `בוצע`), שיוך לבעל מקצוע/ספק/עובד פנימי.
   - **צ'ק-ליסטים של סגירה ופתיחה:** תבניות קבועות (`יציאת בחורים`, `קליטת בחורים`, `שבועי`, `מותאם אישית`), יצירת הרצה בפועל עם סימון V, וכפתור **"פתח תקלה מסעיף זה"** לכל סעיף שנמצא לא תקין.
6. **יומן תיקון טעויות ובקרת שינויים (`audit_logs`):**
   - כל פעולה משנה נתונים (יצירה, עריכה, מחיקה, זריקת פחת, קליטת סחורה, דירוג, עדכון תקלה) נרשמת אוטומטית ל-`audit_logs` עם: סוג ישות, פעולה, `old_data`, `new_data`, סיבה, ו-`actor` (`'user' | 'claude_agent' | 'gpt_agent'`).
   - מסך ייעודי שבו רואים את הפעולות האחרונות, ניתן לסנן לפי סוג ישות/סוג פעולה, ולבצע **שחזור / ביטול פעולה (Undo)** אמיתי שמחזיר את המצב לקדמותו ומתעד גם את הביטול עצמו.

## 3. ארכיטקטורה טכנית ותשתית
- **Stack:** React + Vite + TypeScript (strict) + Tailwind CSS (RTL מלא) + `dexie` + `lucide-react` + `@supabase/supabase-js`.
- **Offline-First מלא:** שמירה מקומית ב-`Dexie.js` (IndexedDB) + seed נתונים התחלתי ריאליסטי לישיבה (כדי שאפשר יהיה לנסות הכל מיד).
- **Supabase Sync מוכן:** קובץ `src/lib/supabase.ts` שקורא `VITE_SUPABASE_URL` ו-`VITE_SUPABASE_ANON_KEY`, עם **fallback בטוח לעבודה לוקאלית בלבד** אם אין `.env`, ובניית שכבת סנכרון נקייה ומוכנה לחיבור מהיר.
- **בנייה ופריסה (GitHub Pages + Capacitor APK):**
  - הקפד ש-`npm run build` מוציא `dist/` נקי ללא אזהרות קריטיות.
  - הגדר קונפיגורציית **Capacitor (`capacitor.config.ts`)** ותשתית נקייה ל-`@capacitor/local-notifications` (התראות חינמיות למלאי נמוך, הזמנות שמאחרות וצ'ק-ליסטים) כך שיישאר רק להריץ build לאנדרואיד כשמחברים Android Studio.
  - צור **שכבת שירות/ממשק נקייה לסוכני AI** (`src/services/agentApi.ts`) עם פעולות מובנות ומוגדרות (למשל `addShoppingItem`, `createTicket`, `getLowStockReport`, `getSupplierScorecards`) שכותבות אוטומטית עם `actor: 'gpt_agent' | 'claude_agent'`, כדי שבהמשך נחבר את הסוכנים של Claude ו-ChatGPT ישירות למערכת בקלות.

## 4. סכמת מסד הנתונים (`supabase/schema.sql`)
הכנס את הקוד הבא במדויק לקובץ `supabase/schema.sql` ודא ש-`src/types/database.ts` ו-`src/db/localDb.ts` תואמים אליו 100%:

```sql
create extension if not exists "pgcrypto";

create table if not exists suppliers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  type text not null check (type in ('product_supplier', 'contractor', 'internal_worker')),
  category text,
  phone text,
  email text,
  notes text,
  active boolean default true,
  created_at timestamptz default now()
);

create table if not exists products (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  category text not null,
  unit text not null default 'יחידה',
  current_qty numeric not null default 0,
  min_qty numeric not null default 0,
  preferred_supplier_id uuid references suppliers(id) on delete set null,
  backup_supplier_id uuid references suppliers(id) on delete set null,
  last_unit_price numeric,
  notes text,
  active boolean default true,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists inventory_movements (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references products(id) on delete cascade,
  movement_type text not null check (movement_type in ('received', 'used', 'write_off', 'correction')),
  qty_delta numeric not null,
  reason text,
  related_order_id uuid,
  actor text not null default 'user',
  reverted_by_id uuid references inventory_movements(id),
  created_at timestamptz default now()
);

create table if not exists orders (
  id uuid primary key default gen_random_uuid(),
  supplier_id uuid not null references suppliers(id) on delete restrict,
  status text not null default 'draft' check (status in ('draft', 'ordered', 'partially_received', 'received', 'cancelled')),
  expected_date date,
  received_date timestamptz,
  invoice_image_url text,
  total_amount numeric,
  notes text,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders(id) on delete cascade,
  product_id uuid references products(id) on delete set null,
  free_text_name text,
  qty_ordered numeric not null,
  qty_received numeric default 0,
  unit_price numeric
);

create table if not exists receiving_reviews (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders(id) on delete cascade,
  supplier_id uuid not null references suppliers(id) on delete cascade,
  quality_rating int not null check (quality_rating between 1 and 5),
  on_time_status text not null check (on_time_status in ('on_time', 'slightly_late', 'very_late')),
  is_complete boolean not null default true,
  defect_notes text,
  defect_image_url text,
  created_at timestamptz default now()
);

create table if not exists shopping_list (
  id uuid primary key default gen_random_uuid(),
  item_name text not null,
  qty text default '1',
  status text not null default 'to_buy' check (status in ('to_buy', 'in_cart', 'bought')),
  linked_product_id uuid references products(id) on delete set null,
  notes text,
  created_at timestamptz default now()
);

create table if not exists tickets (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  location text not null,
  description text,
  priority text not null default 'normal' check (priority in ('low', 'normal', 'urgent')),
  status text not null default 'open' check (status in ('open', 'waiting_contractor', 'in_progress', 'done')),
  assigned_supplier_id uuid references suppliers(id) on delete set null,
  image_url text,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists checklist_templates (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  phase text not null check (phase in ('departure', 'arrival', 'weekly', 'custom')),
  items jsonb not null default '[]'::jsonb,
  created_at timestamptz default now()
);

create table if not exists checklist_runs (
  id uuid primary key default gen_random_uuid(),
  template_id uuid references checklist_templates(id) on delete set null,
  title text not null,
  completed_items jsonb not null default '[]'::jsonb,
  status text not null default 'in_progress' check (status in ('in_progress', 'completed')),
  started_at timestamptz default now(),
  completed_at timestamptz
);

create table if not exists audit_logs (
  id uuid primary key default gen_random_uuid(),
  entity_type text not null,
  entity_id uuid not null,
  action text not null,
  old_data jsonb,
  new_data jsonb,
  reason text,
  actor text not null default 'user',
  created_at timestamptz default now()
);

create or replace view supplier_scorecard as
select
  s.id as supplier_id,
  s.name as supplier_name,
  count(r.id) as total_reviews,
  round(avg(r.quality_rating)::numeric, 2) as avg_quality_rating,
  round(100.0 * avg(case when r.is_complete then 1 else 0 end), 1) as completeness_pct,
  round(100.0 * avg(case when r.on_time_status = 'on_time' then 1 else 0 end), 1) as on_time_pct
from suppliers s
left join receiving_reviews r on r.supplier_id = s.id
group by s.id, s.name;

```
Inventory extension: nested folders with stable IDs, sibling uniqueness, no cycles, optional product folder, bulk assignment, recursive count snapshots independent of search filters, per-line confirmation including zero, progress and history, report-only or atomic reconciliation, stale quantity and unit protection, audit and undo. SQL additions in supabase/inventory.sql.
File browser UX: browse direct children by default. Explicit low-stock report and flat recursive counts include descendants. Drag products or folders to visible folders, ancestor breadcrumbs or ancestor tray. Context menu via right click, stationary long press or ellipsis. Short touch movement scrolls. Keyboard-accessible move dialog supports path search and parent shortcut. Heebo is bundled offline. Respect reduced motion preferences.
Notes with text and freehand PNG sketches, search, pinning and local Hebrew keyword suggestions. Six-second contextual undo on committed local mutations. Product carton sizes are positive integers. Mixed carton quantities and loose units convert to a single base quantity before confirmation. Last size preference is local per product.
Pack definitions in products.carton_sizes JSONB are legacy numeric sizes or objects with packs, content and unit. Inline quantities in count and receiving use last per-product choice and convert compatible units. Location suggestions never use room numbers from the plans.
