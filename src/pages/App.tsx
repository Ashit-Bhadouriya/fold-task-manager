import { useState, useEffect, lazy, Suspense } from "react";
import {
  LayoutDashboard,
  Inbox,
  CalendarDays,
  CalendarClock,
  CalendarCheck,
  Folder,
  CheckCircle2,
  Settings,
  Search,
  Plus,
  Command,
  Sun,
  Moon,
  ChevronDown,
  ChevronRight,
  Archive,
  Trash2,
  PanelLeft,
  MoreHorizontal,
  Flag,
  Check,
  ListChecks,
  SlidersHorizontal,
  ArrowUp,
  ArrowDown,
  Repeat2,
  ArrowUpDown,
  Bell,
  ListTodo,
} from "lucide-react";
import { motion, MotionConfig } from "framer-motion";
import { toast, Toaster } from "sonner";
import { format, parseISO } from "date-fns";
import { db, preview } from "../services/db";
import { useWorkspace } from "../hooks/useWorkspace";
import { id, task, transition, day, now } from "../utils";
import {
  statuses,
  levels,
  type Task,
  type Project,
  type Data,
  type Delta,
} from "../types";
import { Modal, Logo, Mark, Pick } from "../components/ui";
import { Projects, TaskForm, ProjectForm } from "../components/Editors";
import Dashboard, { Progress } from "./Dashboard";
const Views = () => import("../components/Views");
const Board = lazy(() => Views().then((m) => ({ default: m.Board }))),
  List = lazy(() => Views().then((m) => ({ default: m.List }))),
  CalendarView = lazy(() => Views().then((m) => ({ default: m.CalendarView })));
const navigation = {
  Dashboard: LayoutDashboard,
  Inbox,
  Today: CalendarCheck,
  Upcoming: CalendarClock,
  Calendar: CalendarDays,
  "All tasks": ListTodo,
  Completed: CheckCircle2,
  Projects: Folder,
  Archive,
  Trash: Trash2,
  Settings,
};
const blank = {
  priority: "Any priority",
  status: "Any status",
  project: null as string | null,
  label: "Any label",
  date: "",
};
export default function App({
  user,
}: {
  user: { id: string; email?: string };
}) {
  const { data: d, error, refetch, commit, today } = useWorkspace(user.id);
  const [page, setPage] = useState("Dashboard"),
    [side, show] = useState(false),
    [expanded, expand] = useState(true),
    [dialog, popup] = useState(""),
    [edit, open] = useState<Task | null>(null),
    [project, manage] = useState<Project | null>(null),
    [q, search] = useState(""),
    [term, setTerm] = useState(""),
    [filter, f] = useState(blank),
    [bulk, select] = useState<string[]>([]),
    [selecting, multi] = useState(false),
    [view, setView] = useState(""),
    [inline, unfold] = useState("");
  const prefs = d?.prefs,
    projects = [...(d?.projects || [])].sort((a, b) => a.position - b.position),
    live = projects.filter((p) => !p.archived),
    current = projects.find((p) => p.id === page);
  const all = d?.tasks || [],
    tasks = all.filter((t) => !t.deleted && !t.archived),
    due = tasks.filter((t) => t.status !== 2 && t.due && t.due <= today);
  const mode = page === "Calendar" ? "Calendar" : view || prefs?.view || "List";
  function go(p: string) {
    window.scrollTo(0, 0);
    setPage(p);
    show(false);
    popup("");
    search("");
    setTerm("");
    f(blank);
    select([]);
    multi(false);
    setView("");
  }
  function add(
    date: string | null = ["Today", "Dashboard"].includes(page) ? today : null,
  ) {
    popup("");
    open(task(current?.id, date));
  }
  function close() {
    popup("");
    manage(null);
    open(null);
  }
  function pref(x: Partial<Data["prefs"]>) {
    if (prefs) void commit({ prefs: { ...prefs, ...x } });
  }
  useEffect(() => {
    const timer = setTimeout(() => setTerm(q.trim().toLowerCase()), 180);
    return () => clearTimeout(timer);
  }, [q]);
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (document.querySelector("dialog")) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        popup("Commands");
      } else if (e.key === "Escape") show(false);
      else if (
        e.key === "q" &&
        !e.ctrlKey &&
        !e.metaKey &&
        !(e.target as Element).matches("input,textarea,select")
      ) {
        e.preventDefault();
        add();
      }
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });
  useEffect(() => {
    if (!prefs?.alerts || !due.length) return;
    const key = "fold-reminder" + user.id + today;
    if (sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key, "1");
    const message = due.length + " tasks due today or overdue";
    toast(message, { action: { label: "Review", onClick: () => go("Today") } });
    if (
      prefs.notify &&
      "Notification" in window &&
      Notification.permission === "granted"
    )
      try {
        new Notification(message);
      } catch {
        toast("Browser notifications unavailable");
      }
  }, [prefs?.alerts, prefs?.notify, due.length, user.id, today]);
  if (!d || !prefs)
    return (
      <div className="center">
        {error ? (
          <section className="panel">
            Workspace unavailable. Check your connection, migrations and
            Supabase project status.<p>{error.message}</p>
            <button onClick={() => refetch()}>Retry</button>
          </section>
        ) : (
          <div className="panel animate-pulse w-64">Loading tasks…</div>
        )}
      </div>
    );
  const name = d.name || user.email?.split("@")[0] || "",
    title = current?.name || page;
  const projectOf = (t: Task) => projects.find((p) => p.id === t.project_id);
  const matches = (t: Task) =>
    !term || (t.title + " " + t.description).toLowerCase().includes(term);
  const visible = all
    .filter((t) => {
      if (page === "Trash") return t.deleted;
      if (t.deleted) return false;
      if (page === "Archive") return t.archived;
      if (t.archived) return false;
      switch (page) {
        case "Today":
          return t.status === 2
            ? day(parseISO(t.completed_at!)) === today
            : !!t.due && t.due <= today;
        case "Upcoming":
          return !!t.due && (t.status !== 2 || mode === "Board");
        case "Completed":
          return t.status === 2;
        case "Inbox":
          return !t.project_id;
        case "Pending":
          return t.status === 0;
        case "Overdue":
          return t.status !== 2 && !!t.due && t.due < today;
        case "All tasks":
          return mode === "Board" || t.status !== 2;
        default:
          return !current || t.project_id === current.id;
      }
    })
    .filter(
      (t) =>
        matches(t) &&
        (filter.priority === blank.priority ||
          levels[t.priority] === filter.priority) &&
        (filter.status === blank.status ||
          statuses[t.status] === filter.status) &&
        (!filter.project || filter.project === t.project_id) &&
        (!filter.date || filter.date === t.due) &&
        (filter.label === blank.label || t.labels.includes(filter.label)),
    );
  const sort =
    mode === "Board" ? "Manual" : page === "Upcoming" ? "Due date" : prefs.sort;
  visible.sort((a, b) =>
    sort === "Priority"
      ? b.priority - a.priority
      : sort === "Title"
        ? a.title.localeCompare(b.title)
        : sort === "Due date"
          ? (a.due || "z").localeCompare(b.due || "z")
          : sort === "Updated"
            ? b.updated_at.localeCompare(a.updated_at)
            : page === "Completed"
              ? (b.completed_at || "").localeCompare(a.completed_at || "")
              : a.position - b.position,
  );
  const selected = visible.filter((t) => bulk.includes(t.id));
  async function apply(x: Delta, message: string, undo?: Delta) {
    if (await commit(x, message, undo)) {
      close();
      select([]);
      multi(false);
    }
  }
  function change(items: Task[], patch: Partial<Task>, message = "Updated") {
    const updated = items.flatMap((t) =>
      transition(
        { ...t, ...patch, status: t.status },
        patch.status ?? t.status,
        all,
      ),
    );
    void apply(
      { tasks: updated },
      message,
      patch.deleted || patch.archived ? { tasks: items } : undefined,
    );
  }
  function remove(items: Task[]) {
    if (
      !confirm(
        items.every((t) => t.deleted)
          ? "Permanently delete selected tasks?"
          : "Move selected tasks to trash?",
      )
    )
      return;
    if (items.every((t) => t.deleted))
      void apply({ purge: items.map((t) => t.id) }, "Permanently deleted");
    else change(items, { deleted: true }, "Moved to trash");
  }
  function newProject() {
    manage({
      id: id(),
      name: "",
      description: "",
      icon: "Folder",
      position: Date.now(),
      archived: false,
    });
    show(false);
  }
  function reorder(p: Project, offset: number) {
    const other = live[live.indexOf(p) + offset];
    if (other)
      void commit({
        projects: [
          { ...p, position: other.position },
          { ...other, position: p.position },
        ],
      });
  }
  function row(t: Task) {
    const p = projectOf(t),
      done = t.status === 2,
      late = !done && t.due && t.due < today;
    return (
      <div
        className="task"
        key={t.id}
        onContextMenu={(e) => {
          e.preventDefault();
          open(t);
        }}
      >
        <div className="row">
          {selecting ? (
            <input
              aria-label={"Select " + t.title}
              type="checkbox"
              checked={bulk.includes(t.id)}
              onChange={() =>
                select(
                  bulk.includes(t.id)
                    ? bulk.filter((v) => v !== t.id)
                    : [...bulk, t.id],
                )
              }
            />
          ) : (
            <button
              title={done ? "Reopen" : "Complete"}
              disabled={t.deleted}
              className={"circle " + (done ? "done" : "")}
              onClick={() =>
                change(
                  [t],
                  { status: done ? 0 : 2 },
                  done ? "Reopened" : "Completed",
                )
              }
            >
              {done && <Check />}
            </button>
          )}
          <button className="tasktext" onClick={() => open(t)}>
            <span className={done ? "line-through" : ""}>{t.title}</span>
            <small className="row flex-wrap">
              {p ? <Mark name={p.icon} /> : <Inbox />}
              {p?.name || "Inbox"}
              {t.repeat !== "Never" && <Repeat2 />}
              {t.due && (page !== "Dashboard" || late) && (
                <span className={late ? "late" : ""}>
                  {format(parseISO(t.due), "MMM d")}
                </span>
              )}
              {t.labels.map((l) => (
                <span key={l}>#{l}</span>
              ))}
            </small>
          </button>
          {!!t.subtasks.length && (
            <button
              title="Toggle subtasks"
              onClick={() => unfold(inline === t.id ? "" : t.id)}
            >
              <ListChecks />
              {t.subtasks.filter((s) => s.done).length}/{t.subtasks.length}
            </button>
          )}
          {!!t.priority && (
            <span title={levels[t.priority]} className={"p" + t.priority}>
              <Flag fill="currentColor" />
            </span>
          )}
          <button title="Task options" onClick={() => open(t)}>
            <MoreHorizontal />
          </button>
        </div>
        {inline === t.id &&
          t.subtasks.map((s, i) => (
            <label className="row ml-7 py-2" key={i}>
              <input
                type="checkbox"
                checked={s.done}
                onChange={() =>
                  change([t], {
                    subtasks: t.subtasks.map((v, j) =>
                      j === i ? { ...v, done: !v.done } : v,
                    ),
                  })
                }
              />
              {s.title}
            </label>
          ))}
      </div>
    );
  }
  function nav(k: string) {
    const I = navigation[k as keyof typeof navigation],
      count =
        k === "Today"
          ? due.length
          : k === "Inbox"
            ? tasks.filter((t) => !t.project_id && t.status !== 2).length
            : 0;
    return (
      <button key={k} className={page === k ? "on" : ""} onClick={() => go(k)}>
        <I />
        {k}
        {!!count && <small className="ml-auto">{count}</small>}
      </button>
    );
  }
  const projectList = (list: Project[]) =>
    list.map((p) => (
      <section key={p.id} className="panel mb-4">
        <div className="row flex-wrap">
          <button onClick={() => go(p.id)}>
            <Mark name={p.icon} />
            {p.name}
          </button>
          <div className="grow" />
          {!p.archived && (
            <>
              <button
                title="Move up"
                disabled={live.indexOf(p) === 0}
                onClick={() => reorder(p, -1)}
              >
                <ArrowUp />
              </button>
              <button
                title="Move down"
                disabled={live.indexOf(p) === live.length - 1}
                onClick={() => reorder(p, 1)}
              >
                <ArrowDown />
              </button>
            </>
          )}
          <button onClick={() => manage(p)}>Edit project</button>
        </div>
        <p>{p.description}</p>
        <div className="row mt-3">
          <Progress tasks={tasks.filter((t) => t.project_id === p.id)} />
        </div>
      </section>
    ));
  return (
    <MotionConfig reducedMotion="user">
      <div className={"app " + (prefs.light ? "light" : "")}>
        <Toaster
          visibleToasts={1}
          duration={3000}
          theme={prefs.light ? "light" : "dark"}
        />
        {side && (
          <button
            aria-label="Close navigation"
            className="shade"
            onClick={() => show(false)}
          />
        )}
        <aside className={side ? "visibleSide" : ""}>
          <Logo />
          <nav>{Object.keys(navigation).slice(0, 7).map(nav)}</nav>
          <div className="row mt-6">
            <button className="grow" onClick={() => go("Projects")}>
              Projects
            </button>
            <button title="New project" onClick={newProject}>
              <Plus />
            </button>
            <button title="Toggle projects" onClick={() => expand(!expanded)}>
              {expanded ? <ChevronDown /> : <ChevronRight />}
            </button>
          </div>
          {expanded && (
            <nav>
              {live.map((p) => (
                <button
                  key={p.id}
                  className={page === p.id ? "on" : ""}
                  onClick={() => go(p.id)}
                >
                  <Mark name={p.icon} />
                  <span className="truncate">{p.name}</span>
                </button>
              ))}
            </nav>
          )}
          <nav className="mt-auto pt-6">
            {["Archive", "Trash", "Settings"].map(nav)}
          </nav>
          {preview && (
            <small className="text-center">Local preview · Sample data</small>
          )}
        </aside>
        <main>
          <header>
            {preview && <small className="previewBadge">Sample data</small>}
            <button title="Menu" className="menu" onClick={() => show(true)}>
              <PanelLeft />
            </button>
            <span className="crumb">{title}</span>
            <button className="search" onClick={() => popup("Search")}>
              <Search />
              <span>Search tasks…</span>
              <kbd>⌘ K</kbd>
            </button>
            <button
              title="Commands (Ctrl + K)"
              className="command"
              onClick={() => popup("Commands")}
            >
              <Command />
            </button>
            <button
              title="Toggle theme"
              onClick={() => pref({ light: !prefs.light })}
            >
              {prefs.light ? <Moon /> : <Sun />}
            </button>
            <button title="Reminders" onClick={() => go("Today")}>
              <Bell />
            </button>
            <button
              className="primary"
              title="Add task (Q)"
              onClick={() => add()}
            >
              <Plus />
              <span>Add task</span>
            </button>
            <button
              className="avatar"
              title="Profile"
              onClick={() => popup("Profile")}
            >
              {name
                .split(" ")
                .slice(0, 2)
                .map((x) => x[0])
                .join("")
                .toUpperCase() || "U"}
            </button>
          </header>
          <motion.article
            key={page}
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.18 }}
          >
            {page === "Dashboard" ? (
              <Dashboard
                {...{ tasks, name, today, go, row }}
                projects={live}
                add={() => add()}
              />
            ) : (
              <>
                <div className="row mb-6 flex-wrap">
                  <h1 className="grow">{title}</h1>
                  {current && (
                    <button onClick={() => manage(current)}>
                      Edit project
                    </button>
                  )}
                  {page === "Projects" && (
                    <button className="primary" onClick={newProject}>
                      <Plus />
                      New project
                    </button>
                  )}
                </div>
                {current && (
                  <section className="panel mb-5">
                    <p>{current.description}</p>
                    <div className="row">
                      <Progress
                        tasks={tasks.filter((t) => t.project_id === page)}
                      />
                    </div>
                  </section>
                )}

                {page === "Settings" ? (
                  <section className="panel grid gap-5 max-w-xl">
                    <form
                      className="row"
                      onSubmit={(e) => {
                        e.preventDefault();
                        void commit({
                          name: String(
                            new FormData(e.currentTarget).get("name"),
                          ).trim(),
                        });
                      }}
                    >
                      <label className="grow">
                        Display name
                        <input name="name" maxLength={80} defaultValue={name} />
                      </label>
                      <button className="primary">Save</button>
                    </form>
                    <label>
                      Default view
                      <Pick
                        label="Default view"
                        value={prefs.view}
                        options={["List", "Board", "Calendar"]}
                        change={(view) => pref({ view })}
                      />
                    </label>
                    <label className="row">
                      <input
                        type="checkbox"
                        checked={prefs.light}
                        onChange={() => pref({ light: !prefs.light })}
                      />
                      Light theme
                    </label>
                    <label className="row">
                      <input
                        type="checkbox"
                        checked={prefs.alerts}
                        onChange={() => pref({ alerts: !prefs.alerts })}
                      />
                      Daily reminders while open
                    </label>
                    {"Notification" in window && (
                      <label className="row">
                        <input
                          type="checkbox"
                          disabled={!prefs.alerts}
                          checked={prefs.notify}
                          onChange={async () => {
                            if (
                              !prefs.notify &&
                              (await Notification.requestPermission()) !==
                                "granted"
                            )
                              return toast.error("Notifications blocked");
                            pref({ notify: !prefs.notify });
                          }}
                        />
                        Browser notifications while open
                      </label>
                    )}
                    <p>
                      Dates follow your device ·{" "}
                      {Intl.DateTimeFormat().resolvedOptions().timeZone}
                    </p>
                    <p>Shortcuts · Q to add a task · Ctrl/⌘ K for commands</p>
                    {preview && (
                      <button
                        onClick={() => {
                          if (
                            confirm(
                              "Clear this local workspace, including all edits?",
                            )
                          ) {
                            localStorage.setItem(
                              "fold-preview",
                              JSON.stringify({ ...d, tasks: [], projects: [] }),
                            );
                            location.reload();
                          }
                        }}
                      >
                        Clear local tasks and projects
                      </button>
                    )}
                  </section>
                ) : page === "Projects" ? (
                  live.length ? (
                    projectList(live)
                  ) : (
                    <p>Create a project to group related tasks.</p>
                  )
                ) : (
                  <>
                    {page === "Archive" &&
                      projectList(projects.filter((p) => p.archived))}
                    <div className="row toolbar flex-wrap mb-4">
                      {page !== "Calendar" && (
                        <Pick
                          label="View"
                          options={["List", "Board", "Calendar"]}
                          value={mode}
                          change={(v) => {
                            setView(v);
                            multi(false);
                            select([]);
                          }}
                        />
                      )}
                      <input
                        placeholder="Search this view"
                        aria-label="Search this view"
                        value={q}
                        onChange={(e) => search(e.target.value)}
                      />
                      <button
                        className={
                          JSON.stringify(filter) !== JSON.stringify(blank)
                            ? "on"
                            : ""
                        }
                        onClick={() => popup("Filters")}
                      >
                        <SlidersHorizontal />
                        Filters
                      </button>
                      {mode === "List" && page !== "Upcoming" && (
                        <>
                          <ArrowUpDown />
                          <Pick
                            label="Sort"
                            value={prefs.sort}
                            options={[
                              "Manual",
                              "Title",
                              "Priority",
                              "Due date",
                              "Updated",
                            ]}
                            change={(sort) => pref({ sort })}
                          />
                          <Pick
                            label="Group by"
                            value={prefs.group}
                            options={["Status", "Date", "Project", "Priority"]}
                            change={(group) => pref({ group })}
                          />
                        </>
                      )}
                      {mode !== "Calendar" && (
                        <button
                          onClick={() => {
                            multi(!selecting);
                            select([]);
                          }}
                        >
                          {selecting ? "Cancel" : "Select"}
                        </button>
                      )}
                    </div>
                    {selecting && (
                      <div className="row flex-wrap panel mb-4">
                        <button
                          onClick={() => select(visible.map((t) => t.id))}
                        >
                          Select all ({selected.length})
                        </button>
                        {!!selected.length &&
                          (page === "Trash" ? (
                            <button
                              onClick={() =>
                                change(selected, { deleted: false })
                              }
                            >
                              Restore
                            </button>
                          ) : (
                            <>
                              <button
                                onClick={() => change(selected, { status: 2 })}
                              >
                                Complete
                              </button>
                              <Pick
                                label="Change priority"
                                options={["Priority", ...levels]}
                                value="Priority"
                                change={(v) =>
                                  change(selected, {
                                    priority: levels.indexOf(v),
                                  })
                                }
                              />
                              <Projects
                                projects={live}
                                value={null}
                                label="Assign project"
                                change={(project_id) =>
                                  change(selected, { project_id })
                                }
                              />
                              <button
                                onClick={() =>
                                  change(selected, { project_id: null })
                                }
                              >
                                To Inbox
                              </button>
                            </>
                          ))}
                        {!!selected.length && (
                          <button onClick={() => remove(selected)}>
                            Delete
                          </button>
                        )}
                      </div>
                    )}
                    <Suspense
                      fallback={<p className="animate-pulse">Loading view…</p>}
                    >
                      {mode === "Calendar" ? (
                        <CalendarView
                          tasks={visible}
                          open={open}
                          create={add}
                        />
                      ) : !visible.length ? (
                        <section className="panel grid gap-4 justify-items-center">
                          <CheckCircle2 />
                          No tasks in this view
                          <button onClick={() => add()}>
                            <Plus />
                            Add task
                          </button>
                        </section>
                      ) : mode === "Board" ? (
                        <Board
                          tasks={visible}
                          row={row}
                          move={(t, status, position) =>
                            change([t], { status, position })
                          }
                        />
                      ) : (
                        <List
                          tasks={visible}
                          group={page === "Upcoming" ? "Date" : prefs.group}
                          row={row}
                          project={(t) => projectOf(t)?.name || "Inbox"}
                        />
                      )}
                    </Suspense>
                  </>
                )}
              </>
            )}
          </motion.article>
        </main>
        {edit && (
          <TaskForm
            item={edit}
            exists={all.some((t) => t.id === edit.id)}
            projects={projects}
            close={close}
            save={(t) => change([edit], t, "Task saved")}
            action={(a) => {
              if (a === "copy")
                void apply(
                  {
                    tasks: [
                      {
                        ...edit,
                        id: id(),
                        previous_id: null,
                        status: 0,
                        completed_at: null,
                        updated_at: now(),
                        position: Date.now(),
                        title: (edit.title + " (copy)").slice(0, 250),
                      },
                    ],
                  },
                  "Duplicated",
                );
              else if (a === "delete") remove([edit]);
              else
                change(
                  [edit],
                  a === "restore"
                    ? { deleted: false }
                    : { archived: !edit.archived },
                );
            }}
          />
        )}
        {project && (
          <ProjectForm
            item={project}
            exists={projects.some((p) => p.id === project.id)}
            close={close}
            save={(p) => apply({ projects: [p] }, "Project saved")}
            remove={async () => {
              if (
                confirm("Delete project? All its tasks will move to Inbox.") &&
                (await commit({ remove: project.id }, "Project deleted"))
              ) {
                close();
                go("Projects");
              }
            }}
          />
        )}
        {dialog && (
          <Modal title={dialog} close={close}>
            {dialog === "Profile" ? (
              <>
                <h3>{name}</h3>
                <p>{user.email || "Local preview · Sample data"}</p>
                {nav("Settings")}
                {db && (
                  <button
                    onClick={async () => {
                      const r = await db!.auth.signOut({ scope: "local" });
                      if (r.error) toast.error(r.error.message);
                    }}
                  >
                    Sign out
                  </button>
                )}
              </>
            ) : dialog === "Filters" ? (
              <>
                <Pick
                  label="Priority"
                  options={[blank.priority, ...levels]}
                  value={filter.priority}
                  change={(priority) => f({ ...filter, priority })}
                />
                <Pick
                  label="Status"
                  options={[blank.status, ...statuses]}
                  value={filter.status}
                  change={(status) => f({ ...filter, status })}
                />
                <Projects
                  projects={projects}
                  value={filter.project}
                  label="Any project"
                  change={(project) => f({ ...filter, project })}
                />
                <Pick
                  label="Label"
                  options={[
                    blank.label,
                    ...new Set(tasks.flatMap((t) => t.labels)),
                  ]}
                  value={filter.label}
                  change={(label) => f({ ...filter, label })}
                />
                <label>
                  Due date
                  <input
                    type="date"
                    value={filter.date}
                    onChange={(e) => f({ ...filter, date: e.target.value })}
                  />
                </label>
                <button onClick={() => f(blank)}>Clear filters</button>
                <button className="primary" onClick={close}>
                  Show {visible.length} tasks
                </button>
              </>
            ) : (
              <Finder
                commands={dialog === "Commands"}
                tasks={all}
                go={go}
                add={() => add()}
                open={(t) => {
                  close();
                  open(t);
                }}
              />
            )}
          </Modal>
        )}
      </div>
    </MotionConfig>
  );
}
function Finder({
  commands,
  tasks,
  go,
  add,
  open,
}: {
  commands: boolean;
  tasks: Task[];
  go: (k: string) => void;
  add: () => void;
  open: (t: Task) => void;
}) {
  const [value, set] = useState("");
  const term = value.trim().toLowerCase(),
    results = tasks.filter(
      (t) =>
        !t.deleted &&
        (t.title + " " + t.description).toLowerCase().includes(term),
    );
  return (
    <>
      <input
        autoFocus
        aria-label="Global search"
        placeholder="Find tasks or commands…"
        value={value}
        onChange={(e) => set(e.target.value)}
      />
      {commands &&
        ["Add task", ...Object.keys(navigation)]
          .filter((k) => k.toLowerCase().includes(term))
          .map((k) => (
            <button key={k} onClick={() => (k === "Add task" ? add() : go(k))}>
              {k}
            </button>
          ))}
      {results.slice(0, 40).map((t) => (
        <button key={t.id} onClick={() => open(t)}>
          {t.title}{" "}
          <small>{t.archived ? "Archived" : statuses[t.status]}</small>
        </button>
      ))}
      {!results.length && <p>No matching tasks</p>}
      {results.length > 40 && <p>Showing 40 matches. Refine your search.</p>}
    </>
  );
}
