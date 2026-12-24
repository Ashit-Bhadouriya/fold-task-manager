import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { task, id, transition } from "../src/utils.ts";
test("recurrence rolls across months and never generates twice", () => {
  const t = { ...task(null, "2026-01-31"), repeat: "Monthly" };
  const [done, next] = transition(t, 2, []);
  assert.equal(next.due, "2026-02-28");
  assert.equal(transition({ ...done, status: 0 }, 2, [next]).length, 1);
  assert.equal(
    transition({ ...t, repeat: "Weekdays", weekdays: [1] }, 2, [])[1].due,
    "2026-02-02",
  );
});
test("migration, RPC, ownership and cross-account isolation", async () => {
  const db = new PGlite();
  const a = id(),
    b = id(),
    p = id(),
    t = {
      ...task(p),
      title: "Private",
      labels: ["tag"],
      subtasks: [{ done: false, title: "step" }],
    };
  const login = (u) => db.exec("set app.uid='" + u + "'");
  const write = (u, x) =>
    db.query("select public.save_changes($1,$2)", [u, JSON.stringify(x)]);
  await db.exec(`create role authenticated;create role anon;create schema auth;
create table auth.users(id uuid primary key);
insert into auth.users values ('${a}'),('${b}');
create function auth.uid() returns uuid language sql as $$select current_setting('app.uid')::uuid$$;
grant usage on schema auth to authenticated;`);
  await db.exec(readFileSync("supabase/migrations/001_fold.sql", "utf8"));
  await db.exec("set role anon");
  await assert.rejects(db.query("select * from tasks"), /permission denied/);
  await db.exec("set role authenticated");
  await login(a);
  await write(a, {
    projects: [
      {
        id: p,
        name: "Mine",
        description: "",
        icon: "Book",
        position: 1,
        archived: false,
      },
    ],
    tasks: [t],
    name: "A",
    prefs: { alerts: true },
  });
  const tag = (await db.query("select id from labels")).rows[0].id;
  const next = { ...t, id: id(), previous_id: t.id };
  await write(a, { tasks: [next] });
  await assert.rejects(
    write(a, { tasks: [{ ...next, id: id() }] }),
    /duplicate/,
  );
  await login(b);
  for (const table of [
    "tasks",
    "projects",
    "subtasks",
    "labels",
    "task_labels",
    "profiles",
    "user_preferences",
  ]) {
    assert.equal((await db.query("select * from " + table)).rows.length, 0);
    assert.equal(
      (await db.query("delete from " + table + " returning id")).rows.length,
      0,
    );
  }
  await assert.rejects(write(a, { name: "fake" }), /Invalid owner/);
  await assert.rejects(
    write(b, { tasks: [{ ...t, id: id() }] }),
    /foreign key/,
  );
  await assert.rejects(
    write(b, { tasks: [{ ...t, project_id: null }] }),
    /row-level security/,
  );
  const own = { ...task(), title: "B" };
  await write(b, { tasks: [own] });
  await assert.rejects(
    db.query(
      "insert into task_labels(user_id,task_id,label_id) values($1,$2,$3)",
      [b, own.id, tag],
    ),
    /foreign key/,
  );
  await login(a);
  await write(a, { remove: p });
  assert.equal(
    (await db.query("select * from tasks where project_id is null")).rows
      .length,
    2,
  );
  await db.close();
});
