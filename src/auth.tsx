import { useState } from "react";
import { db } from "./services/db";
import { Logo } from "./components/ui";
export function Auth({
  reset,
  finish,
}: {
  reset: boolean;
  finish: () => void;
}) {
  const [mode, set] = useState(reset ? "Reset password" : "Sign in"),
    [msg, say] = useState(""),
    [busy, wait] = useState(false);
  const forgot = mode === "Forgot password",
    signup = mode === "Create account",
    redirectTo = location.origin;
  async function run(
    action: () => PromiseLike<{ error: { message: string } | null }>,
    message = "",
  ) {
    wait(true);
    say("");
    try {
      const { error } = await action();
      if (error) say(error.message);
      else if (reset) finish();
      else say(message);
    } catch {
      say("Connection failed. Check your network and try again.");
    } finally {
      wait(false);
    }
  }
  return (
    <main className="center">
      <form
        className="panel grid gap-5 w-full max-w-sm"
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget),
            email = String(f.get("email")),
            password = String(f.get("password")),
            a = db!.auth;
          run(
            () =>
              reset
                ? a.updateUser({ password })
                : forgot
                  ? a.resetPasswordForEmail(email, {
                      redirectTo: redirectTo + "/?reset=1",
                    })
                  : signup
                    ? a.signUp({
                        email,
                        password,
                        options: { emailRedirectTo: redirectTo },
                      })
                    : a.signInWithPassword({ email, password }),
            "Check your inbox for a link to continue.",
          );
        }}
      >
        <Logo />
        <h1>{mode}</h1>
        {!reset && (
          <label>
            Email
            <input name="email" type="email" required autoComplete="email" />
          </label>
        )}
        {!forgot && (
          <label>
            {reset ? "New password" : "Password"}
            <input
              name="password"
              type="password"
              minLength={signup || reset ? 8 : 1}
              required
              autoComplete={
                signup || reset ? "new-password" : "current-password"
              }
            />
          </label>
        )}
        {msg && <p role="alert">{msg}</p>}
        <button disabled={busy} className="primary">
          {busy ? "Working…" : forgot ? "Send reset email" : mode}
        </button>
        {!reset && (
          <>
            {import.meta.env.VITE_GOOGLE_AUTH === "true" && (
              <button
                type="button"
                onClick={() =>
                  run(() =>
                    db!.auth.signInWithOAuth({
                      provider: "google",
                      options: { redirectTo },
                    }),
                  )
                }
              >
                Continue with Google
              </button>
            )}
            {["Sign in", "Create account", "Forgot password"]
              .filter((m) => m !== mode)
              .map((m) => (
                <button
                  type="button"
                  key={m}
                  onClick={() => {
                    set(m);
                    say("");
                  }}
                >
                  {m}
                </button>
              ))}
          </>
        )}
      </form>
    </main>
  );
}
