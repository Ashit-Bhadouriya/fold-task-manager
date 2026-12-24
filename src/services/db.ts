import { createClient } from "@supabase/supabase-js";
import type { Data, Delta, Task, Project } from "../types";
import { initial } from "../utils";
const env = {
  DEV: import.meta.env.DEV,
  VITE_SUPABASE_URL: import.meta.env.VITE_SUPABASE_URL,
  VITE_SUPABASE_PUBLISHABLE_KEY: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
};
export const db =
  env.VITE_SUPABASE_URL && env.VITE_SUPABASE_PUBLISHABLE_KEY
    ? createClient(env.VITE_SUPABASE_URL, env.VITE_SUPABASE_PUBLISHABLE_KEY)
    : null;
export const preview =
  !db &&
  env.DEV &&
  !env.VITE_SUPABASE_URL &&
  !env.VITE_SUPABASE_PUBLISHABLE_KEY;
async function pages<T>(table: string, columns: string, user: string) {
  const rows: T[] = [];
  for (;;) {
    const { data } = await db!
      .from(table)
      .select(columns)
      .eq("user_id", user)
      .order("id")
      .range(rows.length, rows.length + 199)
      .throwOnError();
    rows.push(...(data as unknown as T[]));
    if (data.length < 200) return rows;
  }
}
export async function load(user: string): Promise<Data> {
  if (!db)
    return (
      JSON.parse(localStorage.getItem("fold-preview") || "null") ||
      initial(true)
    );
  const [projects, tasks, profile, preferences] = await Promise.all([
    pages<Project>(
      "projects",
      "id,name,description,icon,position,archived",
      user,
    ),
    pages<Task & { task_labels: { labels: { name: string } }[] }>(
      "tasks",
      "id,title,description,priority,status,project_id,due,start_date,minutes,completed_at,updated_at,position,archived,deleted,repeat,interval_days,weekdays,previous_id,subtasks(title,done,position),task_labels(labels(name))",
      user,
    ),
    db
      .from("profiles")
      .select("name")
      .eq("user_id", user)
      .maybeSingle()
      .throwOnError(),
    db
      .from("user_preferences")
      .select("settings")
      .eq("user_id", user)
      .maybeSingle()
      .throwOnError(),
  ]);
  return {
    projects,
    tasks: tasks.map(({ task_labels, ...t }) => ({
      ...t,
      labels: task_labels.map((l) => l.labels.name),
      subtasks: t.subtasks.sort(
        (a, b) => Reflect.get(a, "position") - Reflect.get(b, "position"),
      ),
    })),
    name: profile.data?.name || "",
    prefs: { ...initial().prefs, ...preferences.data?.settings },
  };
}
export function merge(d: Data, x: Delta): Data {
  function replace<T extends { id: string }>(a: T[], b: T[] = []) {
    const m = new Map(a.map((v) => [v.id, v]));
    b.forEach((v) => m.set(v.id, v));
    return [...m.values()];
  }
  return {
    name: x.name ?? d.name,
    prefs: x.prefs ?? d.prefs,
    projects: replace(d.projects, x.projects).filter((p) => p.id !== x.remove),
    tasks: replace(d.tasks, x.tasks)
      .filter((t) => !x.purge?.includes(t.id))
      .map((t) => (t.project_id === x.remove ? { ...t, project_id: null } : t)),
  };
}
export async function save(user: string, x: Delta, next: Data) {
  if (!db) return localStorage.setItem("fold-preview", JSON.stringify(next));
  await db.rpc("save_changes", { owner: user, changes: x }).throwOnError();
}
