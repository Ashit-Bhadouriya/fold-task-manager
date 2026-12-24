import {
  addDays,
  addMonths,
  format,
  parseISO,
  differenceInCalendarDays,
} from "date-fns";
import type { Task, Data } from "./types";
export const id = () => crypto.randomUUID(),
  now = () => new Date().toISOString(),
  day = (d = new Date()) => format(d, "yyyy-MM-dd");
export function task(
  project_id: string | null = null,
  due: string | null = null,
): Task {
  return {
    id: id(),
    project_id,
    due,
    title: "",
    description: "",
    minutes: 0,
    start_date: null,
    priority: 0,
    status: 0,
    completed_at: null,
    updated_at: now(),
    position: Date.now(),
    archived: false,
    deleted: false,
    repeat: "Never",
    interval_days: 1,
    weekdays: [],
    previous_id: null,
    labels: [],
    subtasks: [],
  };
}
export function transition(t: Task, status: number, all: Task[]) {
  const current = {
    ...t,
    status,
    completed_at: status === 2 ? t.completed_at || now() : null,
    updated_at: now(),
  };
  if (
    status !== 2 ||
    t.status === 2 ||
    current.repeat === "Never" ||
    all.some((x) => x.previous_id === t.id)
  )
    return [current];
  const base = parseISO(t.due || day());
  let next = addDays(
    base,
    t.repeat === "Weekly" ? 7 : t.repeat === "Custom" ? t.interval_days : 1,
  );
  if (t.repeat === "Monthly") next = addMonths(base, 1);
  if (t.repeat === "Weekdays" && t.weekdays.length)
    while (!t.weekdays.includes(next.getDay())) next = addDays(next, 1);
  return [
    current,
    {
      ...current,
      id: id(),
      previous_id: t.id,
      status: 0,
      completed_at: null,
      due: day(next),
      start_date: t.start_date
        ? day(
            addDays(
              parseISO(t.start_date),
              differenceInCalendarDays(next, base),
            ),
          )
        : null,
      subtasks: t.subtasks.map((s) => ({ ...s, done: false })),
    },
  ];
}
export function initial(sample = false): Data {
  const projects = sample
    ? ["Design studio", "Product launch", "Personal", "Learning"].map(
        (name, i) => ({
          name,
          id: id(),
          description: "",
          icon: ["Layers", "Rocket", "Coffee", "Book"][i],
          archived: false,
          position: i,
        }),
      )
    : [];
  const tasks = sample
    ? [
        "Review homepage wireframes",
        "Finalize launch checklist",
        "Schedule dentist appointment",
        "Organize component library",
        "Read chapter on typography",
        "Share product update",
        "Plan weekend hike",
        "Prepare sprint notes",
        "Collect design references",
        "Update project timeline",
        "Buy groceries",
        "Research accessibility",
        "Sync design tokens",
        "Draft release notes",
        "Review feedback",
        "Back up files",
        "Map onboarding flow",
        "Outline case study",
        "Plan monthly budget",
        "Clean up workspace",
        "Write meeting summary",
        "Explore grid systems",
        "Book train tickets",
        "Set weekly goals",
      ].map((title, i) => {
        const due = day(
          addDays(
            new Date(),
            i < 5 || i === 7 || i === 8
              ? 0
              : i === 5
                ? -1
                : i === 6
                  ? 2
                  : -1 - [0, 2, 3, 1, 3, 4, 0, 5, 2, 0, 5, 1, 3, 4, 3][i - 9],
          ),
        );
        return {
          ...task(projects[[0, 1, 2, 0, 3, 1, 2][i % 7]].id, due),
          title,
          priority: [3, 2, 1, 2, 0][i % 5],
          status: i >= 7 ? 2 : i === 0 ? 1 : 0,
          completed_at: i >= 7 ? parseISO(due).toISOString() : null,
          position: i,
          subtasks:
            i === 1
              ? [
                  { title: "Confirm copy", done: true },
                  { title: "Check assets", done: false },
                ]
              : [],
        };
      })
    : [];
  return {
    name: sample ? "Alex Morgan" : "",
    projects,
    tasks,
    prefs: {
      light: false,
      view: "List",
      alerts: true,
      notify: false,
      group: "Status",
      sort: "Manual",
    },
  };
}
