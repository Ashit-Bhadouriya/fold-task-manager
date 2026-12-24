import { format, subDays, parseISO } from "date-fns";
import {
  ArrowUpRight,
  CheckCheck,
  CircleDashed,
  Clock3,
  ListTodo,
  Plus,
} from "lucide-react";
import type { ReactNode } from "react";
import { levels, type Task, type Project } from "../types";
import { day } from "../utils";
import { Mark } from "../components/ui";
export function Progress({ tasks }: { tasks: Task[] }) {
  const done = tasks.filter((t) => t.status === 2).length;
  return (
    <>
      <small>
        {done}/{tasks.length}
      </small>
      <progress
        aria-label="Project progress"
        max={tasks.length || 1}
        value={done}
      />
    </>
  );
}
function Wave() {
  return (
    <svg
      className="wave"
      viewBox="0 0 620 180"
      preserveAspectRatio="none"
      aria-hidden
    >
      {Array.from({ length: 57 }, (_, i) => (
        <path
          key={i}
          d={`M0 ${120 + i} C165 ${145 - i * 3},210 ${-32 + i * 4},340 ${68 + i * 1.3} S515 ${180 - i * 4},660 ${-30 + i * 2.5}`}
          stroke="currentColor"
          strokeWidth=".72"
          opacity={0.78 - i * 0.009}
          fill="none"
        />
      ))}
    </svg>
  );
}
export default function Dashboard({
  tasks,
  projects,
  name,
  today,
  go,
  row,
  add,
}: {
  tasks: Task[];
  projects: Project[];
  name: string;
  today: string;
  go: (s: string) => void;
  row: (t: Task) => ReactNode;
  add: () => void;
}) {
  const finished = tasks.filter((t) => t.status === 2),
    active = tasks.filter((t) => t.status !== 2),
    focus = tasks.filter((t) => t.due === today && t.status !== 2),
    done = finished.filter(
      (t) => day(parseISO(t.completed_at!)) === today,
    ).length;
  const stats = [
    {
      label: "Active tasks",
      Icon: ListTodo,
      n: active.length,
      page: "All tasks",
    },
    {
      label: "Completed",
      Icon: CheckCheck,
      n: finished.length,
      page: "Completed",
    },
    {
      label: "Pending",
      Icon: CircleDashed,
      n: active.filter((t) => !t.status).length,
      page: "Pending",
    },
    {
      label: "Overdue",
      Icon: Clock3,
      n: active.filter((t) => t.due && t.due < today).length,
      page: "Overdue",
    },
  ];
  const week = Array.from({ length: 7 }, (_, i) => {
    const d = subDays(parseISO(today), 6 - i);
    return {
      d,
      n: finished.filter((t) => day(parseISO(t.completed_at!)) === day(d))
        .length,
    };
  });
  const hour = new Date().getHours();
  return (
    <>
      <div className="hero">
        <Wave />
        <div className="relative">
          <p>{format(parseISO(today), "EEEE, MMMM d")}</p>
          <h1>
            Good {hour < 12 ? "morning" : hour < 18 ? "afternoon" : "evening"}
            {name ? ", " + name.split(" ")[0] : ""}
          </h1>
          <p>
            {focus.length ? (
              <>
                You have{" "}
                <b>
                  {focus.length} {focus.length === 1 ? "task" : "tasks"}
                </b>{" "}
                left for today.
              </>
            ) : (
              "You’re all caught up for today."
            )}
          </p>
        </div>
      </div>
      <div className="stats">
        {stats.map(({ label, Icon, n, page }) => (
          <button key={page} className="panel" onClick={() => go(page)}>
            <span className="row">
              <Icon />
              {label}
            </span>
            <strong>{n}</strong>
            <ArrowUpRight />
          </button>
        ))}
      </div>
      <div className="dash">
        <div className="grid content-start gap-5">
          <section className="panel">
            <div className="row">
              <h2 className="grow">Today’s focus</h2>
              <button onClick={() => go("Today")}>
                View all <ArrowUpRight />
              </button>
            </div>
            <div className="row my-4">
              <progress
                aria-label="Today progress"
                value={done}
                max={done + focus.length || 1}
              />
              <small>
                {done}/{done + focus.length} done
              </small>
            </div>
            {focus.slice(0, 7).map(row)}
            {!focus.length && (
              <p className="py-6">Add a task to plan your day.</p>
            )}
            <button className="mt-2" onClick={add}>
              <Plus />
              Add task
            </button>
          </section>
          <section className="panel">
            <h2>Project progress</h2>
            {projects.map((p) => (
              <button
                key={p.id}
                className="projectline"
                onClick={() => go(p.id)}
              >
                <Mark name={p.icon} />
                <span className="truncate">{p.name}</span>
                <Progress tasks={tasks.filter((t) => t.project_id === p.id)} />
              </button>
            ))}
            {!projects.length && (
              <button onClick={() => go("Projects")}>
                Organize work into projects
              </button>
            )}
          </section>
        </div>
        <div className="grid content-start gap-5">
          <section className="panel">
            <h2>Weekly activity</h2>
            <p className="mt-2">
              {week.reduce((sum, x) => sum + x.n, 0)} tasks completed · Last 7
              days
            </p>
            <div className="chart">
              {week.map(({ n, d }, i) => (
                <div key={i} title={format(d, "MMM d") + " · " + n}>
                  <small>{n}</small>
                  <i
                    style={{
                      height: Math.max(
                        2,
                        (105 * n) / Math.max(1, ...week.map((x) => x.n)),
                      ),
                    }}
                  />
                  <small>{format(d, "EEE")}</small>
                </div>
              ))}
            </div>
          </section>
          <section className="panel">
            <h2>Priorities</h2>
            {levels.map((l, i) => (
              <div className="row mt-4" key={l}>
                <i className={"dot p" + i} />
                <span className="grow">{l}</span>
                {active.filter((t) => t.priority === i).length}
              </div>
            ))}
          </section>
          <section className="panel">
            <h2>Recently updated</h2>
            {[...tasks]
              .sort((a, b) => b.updated_at.localeCompare(a.updated_at))
              .slice(0, 4)
              .map(row)}
            {!tasks.length && <p>No activity yet</p>}
          </section>
        </div>
      </div>
    </>
  );
}
