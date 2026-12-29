import Selection from "../components/Selection";
import { useState } from "react";
import {
  Folder,
  FolderPlus,
  Ellipsis,
  ClipboardCheck,
  Plus,
  ArrowUp,
  Search,
} from "lucide-react";
import { Popup } from "./Inventory";
import { useExplorer } from "../components/useExplorer";
import { CreateSelect, QuickAdd } from "../components/CreateSelect";
import { tree, type Folder as Dir } from "../services/tree";
import { change, save, check } from "../db/localDb";
import { base, start, toggle } from "../services/ops";
import type { Props } from "./App";
import type { Tables } from "../types/database";
type Template = Tables["checklist_templates"];
type Item = Template | Dir;
function name(i: Item) {
  return "title" in i ? i.title : i.name;
}
export default function Checks({
  s,
  open,
  run,
}: Pick<Props, "s" | "open" | "run">) {
  const [root, set] = useState(""),
    [q, search] = useState(""),
    [adding, add] = useState(false),
    [editing, edit] = useState<Item>(),
    [selected, pick] = useState<string[]>([]),
    [err, fail] = useState("");
  const t = tree({ ...s, inventory_folders: s.checklist_folders });
  const here = t.nodes.has(root) ? root : "";
  const dirs = t.options.filter(
    (f) => (f.parent_id || "") === here && f.name.includes(q),
  );
  const lists = s.checklist_templates.filter(
    (c) => (c.checklist_folder_id || "") === here,
  );
  const visible = lists.filter((c) =>
    [c.title, ...c.items].join(" ").includes(q),
  );
  const runs = s.checklist_runs
    .filter(
      (r) =>
        (lists.some((c) => c.id === r.template_id) ||
          (!r.template_id && (r.checklist_folder_id || "") === here)) &&
        [
          r.title,
          ...r.completed_items.map((x) => x.label + " " + (x.answer || "")),
        ]
          .join(" ")
          .includes(q),
    )
    .sort((a, b) => b.started_at!.localeCompare(a.started_at!));
  function go(id: string) {
    set(id);
    search("");
    pick([]);
  }
  function move(item: Item, id: string | null) {
    run(async () => {
      if ("parent_id" in item)
        await save("checklist_folders", { ...item, parent_id: id }, item);
      else await relocate(item, id);
      pick([]);
    });
  }
  function relocate(item: Template, id: string | null) {
    const items = selected.includes(item.id)
      ? lists.filter((c) => selected.includes(c.id))
      : [item];
    return change(
      "checklist_templates",
      item.id,
      "העברת רשימות",
      (state) => {
        for (const c of items) {
          const cur = state.checklist_templates.find((x) => x.id === c.id);
          check(
            cur && cur.checklist_folder_id === c.checklist_folder_id,
            "הרשימה השתנתה",
          );
          cur.checklist_folder_id = id;
        }
      },
      items.map((c) => c.title).join(", "),
    );
  }
  const { events, drag, menu, context, showMenu } = useExplorer<Item>(move);
  const m = menu?.item;
  const path = [{ name: "כל הרשימות", id: "" }, ...t.chain(here || null)];
  function dots(item: Item) {
    return (
      <button
        data-action=""
        className="dots"
        aria-label={"פעולות עבור " + name(item)}
        onClick={(e) => showMenu(item, e)}
      >
        <Ellipsis />
      </button>
    );
  }
  function launch(c: Template) {
    run(async () => {
      await start(c);
      search("");
      requestAnimationFrame(() =>
        document
          .querySelector(".checkrun")
          ?.scrollIntoView({ block: "center" }),
      );
    });
  }
  return (
    <div className="inventory explorer checks">
      <section className="exploreHead">
        <div className="invbar">
          <button
            className="primary"
            onClick={() => open({ kind: "תבנית", source: here })}
          >
            <Plus />
            תבנית חדשה
          </button>
          <button onClick={() => add(true)}>
            <FolderPlus />
            תיקייה חדשה
          </button>
          <button
            disabled={
              !s.checklist_templates.some((c) =>
                t.inside(here || null, c.checklist_folder_id),
              )
            }
            onClick={() =>
              run(async () => {
                const templates = s.checklist_templates.filter((c) =>
                  t.inside(here || null, c.checklist_folder_id),
                );

                const row = base();
                await change(
                  "checklist_runs",
                  row.id,
                  "פתיחת בדיקה משולבת",
                  (state) => {
                    state.checklist_runs.push({
                      id: row.id,
                      title: "בדיקה משולבת · " + path[path.length - 1].name,
                      template_id: null,
                      checklist_folder_id: here || null,
                      status: "in_progress",
                      started_at: row.created_at,
                      completed_at: null,
                      completed_items: templates.flatMap((c) =>
                        c.items.map((label) => ({
                          label: c.title + " · " + label,
                          done: false,
                        })),
                      ),
                    });
                  },
                );
                search("");
              })
            }
          >
            <ClipboardCheck />
            בדוק תיקייה זאת
          </button>
        </div>
      </section>
      <div className="pathline">
        {here && (
          <button className="up" onClick={() => go(path[path.length - 2].id)}>
            <ArrowUp />
          </button>
        )}
        <div className="crumbs">
          {path.map((f) => (
            <button
              key={f.id}
              data-drop={f.id}
              data-label={f.name}
              onClick={() => go(f.id)}
            >
              {f.name}
            </button>
          ))}
        </div>
      </div>
      <div className="toolbar">
        <label>
          <Search />
          <input
            placeholder="חיפוש בתיקייה זו…"
            value={q}
            onChange={(e) => {
              search(e.target.value);
              pick([]);
            }}
          />
        </label>
      </div>
      {!!dirs.length && (
        <div className="foldergrid">
          {dirs.map((f, i) => (
            <div
              className={"dir hue" + (i % 4)}
              key={f.id}
              {...events(f)}
              data-drop={f.id}
              data-label={f.name}
            >
              <button className="enterdir" onClick={() => go(f.id)}>
                <Folder fill="currentColor" />
                <span>
                  {f.name}
                  <small>
                    {
                      s.checklist_templates.filter((c) =>
                        t.inside(f.id, c.checklist_folder_id),
                      ).length
                    }{" "}
                    רשימות
                  </small>
                </span>
              </button>
              {dots(f)}
            </div>
          ))}
        </div>
      )}
      <Selection
        value={selected}
        onChange={pick}
        explorer
        actions={(ids) => (
          <button onClick={() => edit(lists.find((c) => ids.includes(c.id)))}>
            העברה לתיקייה
          </button>
        )}
      >
        <article className="filelist">
          {visible.map((c) => (
            <div
              key={c.id}
              className={
                "productrow " + (selected.includes(c.id) ? "picked" : "")
              }
              {...events(c)}
              data-pick={c.id}
              data-summary={c.title}
            >
              <input
                type="checkbox"
                aria-label={"בחירת " + c.title}
                checked={selected.includes(c.id)}
                onChange={(e) =>
                  pick(
                    e.target.checked
                      ? [...selected, c.id]
                      : selected.filter((id) => id !== c.id),
                  )
                }
              />
              <button
                className="filename"
                onClick={() =>
                  selected.length
                    ? pick(
                        selected.includes(c.id)
                          ? selected.filter((id) => id !== c.id)
                          : [...selected, c.id],
                      )
                    : open({ kind: "תבנית", uid: c.id })
                }
              >
                <span className="pkg">
                  <ClipboardCheck />
                </span>
                <span>
                  {c.title}
                  <small>{c.items.length} סעיפים</small>
                </span>
              </button>
              <button
                className="primary"
                data-action=""
                onClick={() => launch(c)}
              >
                התחלת בדיקה
              </button>
              {dots(c)}
            </div>
          ))}
          {!visible.length && <p>אין תבניות בתיקייה זו</p>}
        </article>
      </Selection>
      <h2>בדיקות ושיחות · {runs.length}</h2>
      <Selection>
        {runs.map((r) => (
          <article
            className="checkrun"
            key={r.id}
            data-pick={r.id}
            data-summary={[
              r.title,
              ...r.completed_items.map((x) => x.label + " " + (x.answer || "")),
            ].join("\n")}
          >
            <header>
              <h2>{r.title}</h2>
              <em>{r.status === "completed" ? "הושלם" : "בתהליך"}</em>
            </header>
            <small>
              {new Date(r.started_at!).toLocaleString("he-IL")} ·{" "}
              {r.completed_items.filter((x) => x.done).length} מתוך{" "}
              {r.completed_items.length}
            </small>
            {r.completed_items.map((x, i) => (
              <div key={i}>
                <header className="task">
                  <label className="inline">
                    <input
                      type="checkbox"
                      checked={x.done}
                      onChange={() => run(() => toggle(r.id, i))}
                    />
                    {x.label}
                  </label>
                  <button
                    onClick={() => open({ kind: "תקלה", source: x.label })}
                  >
                    פתח תקלה מסעיף זה
                  </button>
                </header>
                <textarea
                  key={x.answer}
                  rows={1}
                  aria-label={"תשובה " + x.label}
                  placeholder="תשובה או הערה…"
                  defaultValue={x.answer}
                  onBlur={(e) => {
                    const value = e.target.value;
                    if (value !== (x.answer || ""))
                      run(() =>
                        change(
                          "checklist_runs",
                          r.id,
                          "שמירת תשובה",
                          (state) => {
                            const item = state.checklist_runs.find(
                              (y) => y.id === r.id,
                            )?.completed_items[i];
                            check(
                              item && item.answer === x.answer,
                              "התשובה השתנתה",
                            );
                            item.answer = value;
                          },
                          r.title,
                        ),
                      );
                  }}
                />
              </div>
            ))}
          </article>
        ))}
      </Selection>{" "}
      {adding && (
        <QuickAdd
          kind="checklist"
          s={s}
          parent={here}
          close={() => add(false)}
        />
      )}
      {m && menu && (
        <Popup x={menu.x} y={menu.y} close={() => context(undefined)}>
          <h2>{name(m)}</h2>
          <div className="menuitems" onClick={() => context(undefined)}>
            {"title" in m && (
              <button onClick={() => pick([...new Set([...selected, m.id])])}>
                סימון כמה רשימות
              </button>
            )}
            {"title" in m ? (
              <>
                <button onClick={() => launch(m)}>התחלת בדיקה</button>
                <button onClick={() => open({ kind: "תבנית", uid: m.id })}>
                  עריכת תבנית
                </button>
              </>
            ) : (
              <button onClick={() => go(m.id)}>פתיחת תיקייה</button>
            )}
            <button
              onClick={() => {
                fail("");
                edit(m);
              }}
            >
              {"title" in m ? "העברה לתיקייה" : "עריכת תיקייה והעברה"}
            </button>
            <button
              className="danger"
              onClick={() =>
                open({
                  kind: "מחיקה",
                  key:
                    "title" in m ? "checklist_templates" : "checklist_folders",
                  uid: m.id,
                })
              }
            >
              מחיקה
            </button>
          </div>
        </Popup>
      )}
      {editing && (
        <Popup close={() => edit(undefined)}>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const data = new FormData(e.currentTarget),
                parent = String(data.get("parent")) || null;
              try {
                if ("title" in editing) await relocate(editing, parent);
                else
                  await save(
                    "checklist_folders",
                    {
                      ...editing,
                      name: String(data.get("name")).trim(),
                      parent_id: parent,
                    },
                    editing,
                  );
                pick([]);
                edit(undefined);
              } catch (e) {
                fail((e as Error).message);
              }
            }}
          >
            <h2>{name(editing)}</h2>
            {"parent_id" in editing && (
              <label>
                שם התיקייה
                <input name="name" required defaultValue={editing.name} />
              </label>
            )}
            <label>
              בתוך תיקייה
              <CreateSelect
                s={s}
                kind="checklist"
                name="parent"
                defaultValue={here}
              >
                <option value="">כל הרשימות</option>
                {t.options
                  .filter(
                    (f) => "title" in editing || !t.inside(editing.id, f.id),
                  )
                  .map((f) => (
                    <option key={f.id} value={f.id}>
                      {t.path(f.id)}
                    </option>
                  ))}
              </CreateSelect>
            </label>
            {err && <p role="alert">{err}</p>}
            <button className="primary">שמירה</button>
          </form>
        </Popup>
      )}
      {drag && (
        <div className="ghost" style={{ left: drag.x - 75, top: drag.y - 80 }}>
          {name(drag.item)}
          <small>{drag.over}</small>
        </div>
      )}
    </div>
  );
}
