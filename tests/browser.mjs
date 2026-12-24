import { authChecks } from "./auth.mjs";
import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || "msedge",
});
try {
  const p = await browser.newPage({
    viewport: { width: 1380, height: 940 },
    deviceScaleFactor: 0.65,
  });
  p.on("pageerror", (e) => console.error(e));
  p.setDefaultTimeout(5000);
  await p.goto("http://localhost:5173", { timeout: 30000 });
  const click = (t) => p.getByText(t, { exact: true }).first().click();
  await p.locator(".hero").waitFor({ timeout: 30000 });
  await p.waitForTimeout(500);
  await p.screenshot({ path: "desktop.local.png" });
  await p.keyboard.press("q");
  await p.getByLabel("Task title").fill("Browser test");
  await click("Add subtask");
  await p.getByLabel("Subtask", { exact: true }).fill("child");
  await p.getByLabel("Repeat", { exact: true }).selectOption("Daily");
  await click("Create task");
  await p.locator("nav").getByText("Today").click();
  await click("Browser test");
  await p.getByLabel("Task title").fill("Edited task");
  await click("Save changes");
  const row = p.locator(".task").filter({ hasText: "Edited task" }).first();
  await row.getByTitle("Complete", { exact: true }).click();
  await p.locator("nav").getByText("Completed").click();
  await row.getByTitle("Reopen").click();
  await p.locator("nav").getByText("Inbox").click();
  assert.equal(
    (await p.getByText("Edited task").count()) ||
      (await p
        .getByText("Edited task")
        .first()
        .waitFor()
        .then(() => p.getByText("Edited task").count())),
    2,
  );
  await p.getByLabel("Search this view").fill("missing");
  await p.getByText("No tasks in this view").waitFor();
  await p.getByLabel("Search this view").fill("");
  await p.getByLabel("View", { exact: true }).selectOption("Board");
  await p
    .locator(".card")
    .first()
    .getByTitle("Drag task")
    .dragTo(p.locator(".column").nth(1), { steps: 12 });
  await p.locator(".column").nth(1).locator(".card").waitFor();
  await click("Edited task");
  await p.getByTitle("Move to trash").click({ trial: true });
  p.on("dialog", (d) => d.accept());
  await p.getByTitle("Move to trash").click();
  await click("Trash");
  await click("Edited task");
  await click("Restore");
  await click("Calendar");
  await p.getByTitle("Next", { exact: true }).click();
  await click("Week");
  await p.getByTitle("Previous").click();
  await p.getByTitle("New project").click();
  await p.getByLabel("Project name").fill("Example");
  await click("Save project");
  await click("Example");
  await click("Dashboard");
  await p.setViewportSize({ width: 375, height: 812 });
  await p.waitForTimeout(500);
  await p.screenshot({ path: "mobile.local.png" });
  assert(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
  await p.getByTitle("Menu").click();
  await p.locator("nav").getByText("Inbox").click();
  await click("Filters");
  await p.getByLabel("Priority", { exact: true }).selectOption("Urgent");
  await click("Show 0 tasks");
  await p.getByText("No tasks in this view").waitFor();
  console.log("Browser checks passed");
  await authChecks(browser);
} finally {
  await browser.close();
}
