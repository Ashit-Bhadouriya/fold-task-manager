import assert from "node:assert/strict";
// Exercise the real SDK and UI while intercepting all requests to a fictional host.
export async function authChecks(browser) {
  const page = await browser.newPage();
  page.setDefaultTimeout(12000);
  await page.route("**/src/services/db.ts*", async (route) => {
    const response = await route.fetch();
    const body = (await response.text()).replace(
      /import\.meta\.env = \{[^;]*\};/,
      'import.meta.env = {"VITE_SUPABASE_URL":"https://mock.invalid","VITE_SUPABASE_PUBLISHABLE_KEY":"sb_publishable_test"};',
    );
    assert(body.includes("mock.invalid"));
    await route.fulfill({ response, body });
  });
  const user = {
    id: crypto.randomUUID(),
    email: "check@example.org",
    aud: "authenticated",
    app_metadata: {},
    user_metadata: {},
  };
  const calls = [];
  let fail = true;
  await page.route("https://mock.invalid/**", (r) => {
    const req = r.request(),
      path = new URL(req.url()).pathname.split("/").pop();
    calls.push(path);
    if (path === "token" && fail)
      return r.fulfill({
        status: 400,
        json: { message: "Invalid login credentials" },
      });
    if (path === "token")
      return r.fulfill({
        json: {
          access_token: "mock-token",
          refresh_token: "mock-refresh",
          expires_in: 3600,
          token_type: "bearer",
          user,
        },
      });
    if (path === "signup" || path === "user") return r.fulfill({ json: user });
    if (path === "recover") return r.fulfill({ json: {} });
    return r.fulfill({ status: 403, json: { message: "Workspace offline" } });
  });
  const button = (name) =>
    page.getByRole("button", { name, exact: true }).click();
  await page.goto("http://localhost:5173/");
  await button("Create account");
  await page.getByLabel("Email").fill(user.email);
  await page.getByLabel("Password").fill("sample-pass-123");
  await button("Create account");
  await page.getByText(/Check your inbox/).waitFor();
  await button("Forgot password");
  await button("Send reset email");
  await page.getByText(/Check your inbox/).waitFor();
  await button("Sign in");
  await page.getByLabel("Password").fill("sample-pass-123");
  await button("Sign in");
  await page.getByText(/Invalid login/).waitFor();
  fail = false;
  await button("Sign in");
  await page.getByText("Workspace offline").waitFor();
  await page.goto("http://localhost:5173/?reset=1");
  await page.getByLabel("New password").fill("changed-pass-456");
  await button("Reset password");
  await page.getByText("Workspace offline").waitFor();
  assert(
    ["user", "signup", "recover", "token", "tasks"].every((k) =>
      calls.includes(k),
    ),
  );
  await page.close();
  console.log("Mock authentication and workspace failure checks passed");
}
