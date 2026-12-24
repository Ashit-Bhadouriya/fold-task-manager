import { lazy, Suspense, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { db, preview } from "./services/db";
import { Auth } from "./auth";
import "@fontsource-variable/inter/index.css";
import "./style.css";
const App = lazy(() => import("./pages/App"));
const cache = new QueryClient({
  defaultOptions: { queries: { staleTime: 120000, retry: 1 } },
});
const loading = <div className="center animate-pulse">Opening Fold…</div>;
function Root() {
  const [user, set] = useState<
      { id: string; email?: string } | null | undefined
    >(preview ? { id: "local" } : undefined),
    [reset, recover] = useState(
      location.search.includes("reset=1") ||
        location.hash.includes("type=recovery"),
    ),
    [error, fail] = useState(
      new URLSearchParams(location.hash.slice(1)).get("error_description"),
    );
  useEffect(() => {
    if (!db) return;
    const { data } = db.auth.onAuthStateChange((event, s) => {
      if (event === "PASSWORD_RECOVERY") recover(true);
      if (!s) cache.clear();
      set(s?.user ?? null);
    });
    return () => data.subscription.unsubscribe();
  }, []);
  function clear() {
    history.replaceState(null, "", "/");
    recover(false);
    fail(null);
  }
  if (!db && !preview)
    return (
      <div className="center">
        Configure both Supabase environment variables and rebuild Fold.
      </div>
    );
  if (error)
    return (
      <div className="center">
        {error}
        <button onClick={clear}>Continue</button>
      </div>
    );
  if (user === undefined) return loading;
  return user && !reset ? (
    <App key={user.id} user={user} />
  ) : (
    <Auth
      key={String(reset && !!user)}
      reset={!!user && reset}
      finish={clear}
    />
  );
}
createRoot(document.getElementById("root")!).render(
  <QueryClientProvider client={cache}>
    <Suspense fallback={loading}>
      <Root />
    </Suspense>
  </QueryClientProvider>,
);
