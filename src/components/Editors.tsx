import { useState } from "react";
import { Plus, X, Trash2, Copy, Archive } from "lucide-react";

import { icons, Modal, Pick } from "./ui";
import { levels, statuses, type Project, type Task } from "../types";
export function Projects({
  projects,
  value,
  change,
  label = "Inbox",
}: {
  projects: Project[];
  value: string | null;
  change: (v: string | null) => void;
  label?: string;
}) {
  return (
    <select
      aria-label="Project"
      value={value || ""}
      onChange={(e) => change(e.target.value || null)}
    >
      <option value="">{label}</option>
      {projects.map((p) => (
        <option value={p.id} key={p.id}>
          {p.name}
        </option>
      ))}
    </select>
  );
}
type Base = { close: () => void; exists: boolean };
export function ProjectForm({
  item,
  close,
  exists,
  save,
  remove,
}: Base & { item: Project; save: (p: Project) => void; remove: () => void }) {
  const [p, set] = useState(item);
  return (
    <Modal title={exists ? "Edit project" : "New project"} close={close}>
      <form
        className="grid gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (p.name.trim()) save({ ...p, name: p.name.trim() });
        }}
      >
        <label>
          Project name
          <input
            autoFocus
            required
            maxLength={100}
            pattern=".*\S.*"
            value={p.name}
            onChange={(e) => set({ ...p, name: e.target.value })}
          />
        </label>
        <label>
          Description
          <textarea
            maxLength={5000}
            value={p.description}
            onChange={(e) => set({ ...p, description: e.target.value })}
          />
        </label>
        <div className="row flex-wrap">
          {Object.entries(icons).map(([name, I]) => (
            <button
              key={name}
              title={name}
              type="button"
              className={p.icon === name ? "on" : ""}
              onClick={() => set({ ...p, icon: name })}
            >
              <I />
            </button>
          ))}
        </div>
        <div className="row">
          {exists && (
            <>
              <button type="button" title="Delete project" onClick={remove}>
                <Trash2 />
              </button>
              <button
                type="button"
                onClick={() => save({ ...item, archived: !item.archived })}
              >
                {item.archived ? "Restore" : "Archive"}
              </button>
            </>
          )}
          <button className="primary ml-auto">Save project</button>
        </div>
      </form>
    </Modal>
  );
}
export function TaskForm({
  item,
  projects,
  close,
  save,
  exists,
  action,
}: Base & {
  item: Task;
  projects: Project[];
  save: (t: Task) => void;
  action: (a: string) => void;
}) {
  const [t, set] = useState(item),
    [tags, tag] = useState(t.labels.join(", "));
  const [validation, warn] = useState("");
  const patch = (x: Partial<Task>) => set({ ...t, ...x });
  function sub(i: number, x: Partial<Task["subtasks"][number]>) {
    patch({
      subtasks: t.subtasks.map((s, j) => (i === j ? { ...s, ...x } : s)),
    });
  }
  return (
    <Modal close={close} title={exists ? "Task details" : "New task"}>
      {validation && (
        <p className="late" role="alert">
          {validation}
        </p>
      )}
      <form
        className="grid gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          const labels = [
            ...new Set(
              tags
                .split(",")
                .map((s) => s.trim())
                .filter(Boolean),
            ),
          ];
          if (
            !t.title.trim() ||
            labels.some((l) => l.length > 50) ||
            t.subtasks.some((s) => !s.title.trim())
          )
            return warn(
              "Enter a title for each item and keep labels under 51 characters.",
            );
          if (t.repeat === "Weekdays" && !t.weekdays.length)
            return warn("Select at least one weekday.");
          save({ ...t, title: t.title.trim(), labels });
        }}
      >
        <input
          aria-label="Task title"
          required
          autoFocus
          placeholder="What needs doing?"
          maxLength={250}
          value={t.title}
          onChange={(e) => patch({ title: e.target.value })}
        />
        <textarea
          aria-label="Description"
          placeholder="Add a description…"
          maxLength={10000}
          value={t.description}
          onChange={(e) => patch({ description: e.target.value })}
        />
        <div className="grid grid-cols-2 gap-3">
          <label>
            Project
            <Projects
              projects={projects}
              value={t.project_id}
              change={(project_id) => patch({ project_id })}
            />
          </label>
          {[
            ["Priority", levels, t.priority],
            ["Status", statuses, t.status],
          ].map(([k, opts, v]) => (
            <label key={String(k)}>
              {k}
              <Pick
                label={String(k)}
                options={opts as string[]}
                value={(opts as string[])[Number(v)]}
                change={(o) =>
                  patch({
                    [k === "Status" ? "status" : "priority"]: (
                      opts as string[]
                    ).indexOf(o),
                  })
                }
              />
            </label>
          ))}
          <label>
            Estimate (minutes)
            <input
              type="number"
              min="0"
              max="100000"
              value={t.minutes || ""}
              onChange={(e) => patch({ minutes: +e.target.value })}
            />
          </label>
          <label>
            Start date
            <input
              type="date"
              value={t.start_date || ""}
              onChange={(e) => patch({ start_date: e.target.value || null })}
            />
          </label>
          <label>
            Due date
            <input
              type="date"
              min={t.start_date || undefined}
              value={t.due || ""}
              onChange={(e) => patch({ due: e.target.value || null })}
            />
          </label>
          <label>
            Labels
            <input
              placeholder="Comma separated"
              value={tags}
              onChange={(e) => tag(e.target.value)}
            />
          </label>
          <label>
            Repeat
            <Pick
              label="Repeat"
              value={t.repeat}
              options={[
                "Never",
                "Daily",
                "Weekly",
                "Monthly",
                "Weekdays",
                "Custom",
              ]}
              change={(repeat) => patch({ repeat })}
            />
          </label>
        </div>
        {t.repeat === "Custom" && (
          <label>
            Every N days
            <input
              required
              type="number"
              min={1}
              max={3650}
              value={t.interval_days || ""}
              onChange={(e) => patch({ interval_days: +e.target.value })}
            />
          </label>
        )}
        {t.repeat === "Weekdays" && (
          <div className="row flex-wrap">
            {"Sun Mon Tue Wed Thu Fri Sat".split(" ").map((s, i) => (
              <button
                key={s}
                type="button"
                className={t.weekdays.includes(i) ? "on" : ""}
                onClick={() =>
                  patch({
                    weekdays: t.weekdays.includes(i)
                      ? t.weekdays.filter((d) => d !== i)
                      : [...t.weekdays, i],
                  })
                }
              >
                {s}
              </button>
            ))}
          </div>
        )}
        <div className="row">
          Subtasks · {t.subtasks.filter((s) => s.done).length}/
          {t.subtasks.length}
          <button
            type="button"
            onClick={() =>
              patch({ subtasks: [...t.subtasks, { title: "", done: false }] })
            }
          >
            <Plus />
            Add subtask
          </button>
        </div>
        {t.subtasks.map((s, i) => (
          <div key={i} className="row">
            <input
              type="checkbox"
              aria-label="Done"
              checked={s.done}
              onChange={() => sub(i, { done: !s.done })}
            />
            <input
              required
              aria-label="Subtask"
              maxLength={250}
              value={s.title}
              onChange={(e) => sub(i, { title: e.target.value })}
            />
            <button
              title="Remove subtask"
              type="button"
              onClick={() =>
                patch({ subtasks: t.subtasks.filter((_, j) => i !== j) })
              }
            >
              <X />
            </button>
          </div>
        ))}
        <div className="row flex-wrap">
          {exists && (
            <>
              {item.deleted ? (
                <button type="button" onClick={() => action("restore")}>
                  Restore
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    title="Duplicate"
                    onClick={() => action("copy")}
                  >
                    <Copy />
                  </button>
                  <button type="button" onClick={() => action("archive")}>
                    <Archive />
                    {item.archived ? "Restore" : "Archive"}
                  </button>
                </>
              )}
              <button
                title={item.deleted ? "Delete permanently" : "Move to trash"}
                type="button"
                onClick={() => action("delete")}
              >
                <Trash2 />
              </button>
            </>
          )}
          <button className="primary ml-auto">
            {exists ? "Save changes" : "Create task"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
