import { useState, type ReactNode } from "react";
import { DndContext, useDraggable, useDroppable } from "@dnd-kit/core";
import {
  addDays,
  addMonths,
  startOfWeek,
  startOfMonth,
  endOfMonth,
  format,
  differenceInCalendarDays,
  parseISO,
} from "date-fns";
import { ChevronLeft, ChevronRight, GripVertical, Plus } from "lucide-react";
import { levels, statuses, type Task } from "../types";
import { day } from "../utils";
import { Pick } from "./ui";
function draggableId(t: Task) {
  return "row" + t.id;
}
function Card({ t, children }: { t: Task; children: ReactNode }) {
  const { setNodeRef, attributes, listeners, isDragging, transform } =
    useDraggable({ id: draggableId(t), data: { t } });
  const drop = useDroppable({ id: t.id, data: { t } });
  return (
    <div ref={drop.setNodeRef} className={drop.isOver ? "border-t" : ""}>
      <div
        ref={setNodeRef}
        className="panel card"
        style={
          isDragging && transform
            ? {
                transform:
                  "translate(" + transform.x + "px," + transform.y + "px)",
                zIndex: 5,
              }
            : {}
        }
      >
        {children}
        <button
          className="touch-none cursor-grab"
          {...attributes}
          {...listeners}
          title="Drag task"
        >
          <GripVertical />
        </button>
      </div>
    </div>
  );
}
function Column({ i, children }: { i: number; children: ReactNode }) {
  const drop = useDroppable({ id: i });
  return (
    <div
      className={"column " + (drop.isOver ? "on" : "")}
      ref={drop.setNodeRef}
    >
      <h3>{statuses[i]}</h3>
      {children}
    </div>
  );
}
export function Board({
  tasks,
  row,
  move,
}: {
  tasks: Task[];
  row: (t: Task) => ReactNode;
  move: (t: Task, s: number, pos: number) => void;
}) {
  return (
    <DndContext
      onDragEnd={({ active, over }) => {
        if (!over) return;
        const t: Task = active.data.current!.t,
          target: Task | undefined = over.data.current?.t;
        if (target === t) return;
        const s = target?.status ?? Number(over.id),
          list = tasks.filter((x) => x !== t && x.status === s),
          index = target ? list.indexOf(target) : list.length;
        const left = list[index - 1]?.position,
          right = list[index]?.position;
        move(
          t,
          s,
          right === undefined
            ? (left ?? 0) + 1000
            : left === undefined
              ? right - 1000
              : (left + right) / 2,
        );
      }}
    >
      <div className="board">
        {statuses.map((s, i) => (
          <Column key={s} i={i}>
            {tasks
              .filter((t) => t.status === i)
              .map((t) => (
                <Card key={t.id} t={t}>
                  {row(t)}
                  <Pick
                    label="Move to"
                    value={s}
                    options={statuses}
                    change={(v) => move(t, statuses.indexOf(v), Date.now())}
                  />
                </Card>
              ))}
          </Column>
        ))}
      </div>
    </DndContext>
  );
}
export function CalendarView({
  tasks,
  open,
  create,
}: {
  tasks: Task[];
  open: (t: Task) => void;
  create: (date: string) => void;
}) {
  const [date, set] = useState(new Date()),
    [week, toggle] = useState(false);
  const start = startOfWeek(week ? date : startOfMonth(date)),
    count = week
      ? 7
      : Math.ceil((differenceInCalendarDays(endOfMonth(date), start) + 1) / 7) *
        7;
  const step = (n: number) =>
    set(week ? addDays(date, 7 * n) : addMonths(date, n));
  return (
    <div className="panel">
      <div className="row flex-wrap mb-4">
        <h2 className="grow">
          {format(date, week ? "MMM d, yyyy" : "MMMM yyyy")}
        </h2>
        <button onClick={() => toggle(!week)}>{week ? "Month" : "Week"}</button>
        <button onClick={() => set(new Date())}>Today</button>
        <button title="Previous" onClick={() => step(-1)}>
          <ChevronLeft />
        </button>
        <button title="Next" onClick={() => step(1)}>
          <ChevronRight />
        </button>
      </div>
      <div className="calendar">
        {Array.from({ length: count }, (_, i) => {
          const d = addDays(start, i),
            key = day(d);
          return (
            <div key={key} className={key === day() ? "on" : ""}>
              <button title={"Add task " + key} onClick={() => create(key)}>
                {format(d, "EEE d")}
                <Plus />
              </button>
              {tasks
                .filter((t) => t.due === key)
                .map((t) => (
                  <button
                    title={t.title}
                    className={t.status === 2 ? "line-through" : ""}
                    key={t.id}
                    onClick={() => open(t)}
                  >
                    <span className="truncate">{t.title}</span>
                  </button>
                ))}
            </div>
          );
        })}
      </div>
    </div>
  );
}
export function List({
  tasks,
  group,
  row,
  project,
}: {
  tasks: Task[];
  group: string;
  row: (t: Task) => ReactNode;
  project: (t: Task) => string;
}) {
  const [limit, more] = useState(50);
  const groups = new Map<string, Task[]>();
  tasks.slice(0, limit).forEach((t) => {
    const k =
      group === "Status"
        ? statuses[t.status]
        : group === "Date"
          ? t.due || "Unscheduled"
          : group === "Priority"
            ? levels[t.priority]
            : project(t);
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k)!.push(t);
  });
  return (
    <>
      {[...groups].map(([k, list]) => (
        <section className="panel mb-4" key={k}>
          <h3>
            {group === "Date" && k !== "Unscheduled"
              ? format(parseISO(k), "EEE, MMM d, yyyy")
              : k}{" "}
            · {list.length}
          </h3>
          {list.map(row)}
        </section>
      ))}
      {limit < tasks.length && (
        <button onClick={() => more(limit + 50)}>Load more</button>
      )}
    </>
  );
}
