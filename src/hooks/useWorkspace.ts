import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { load, merge, save } from "../services/db";
import type { Data, Delta } from "../types";
import { day } from "../utils";
export function useWorkspace(user: string) {
  const client = useQueryClient(),
    key = ["fold", user],
    lock = useRef(false);
  const q = useQuery({
    queryKey: key,
    queryFn: () => load(user),
    refetchOnWindowFocus: () =>
      !lock.current && !document.querySelector("dialog[open]"),
    networkMode: "always",
  });
  const [today, set] = useState(day());
  useEffect(() => {
    const timer = setInterval(() => set(day()), 30000);
    return () => clearInterval(timer);
  }, []);
  async function commit(x: Delta, msg = "Saved", undo?: Delta) {
    if (lock.current) {
      toast("Still saving. Try again in a moment.");
      return false;
    }
    lock.current = true;
    await client.cancelQueries({ queryKey: key });
    const old = client.getQueryData<Data>(key)!;
    const next = merge(old, x);
    client.setQueryData(key, next);
    try {
      await save(user, x, next);
      toast(
        msg,
        undo
          ? {
              action: {
                label: "Undo",
                onClick: () => {
                  void commit(undo, "Undone");
                },
              },
            }
          : {},
      );
      return true;
    } catch (e) {
      client.setQueryData(key, old);
      const message = "Change rolled back. " + (e as Error).message;
      if (document.querySelector("dialog[open]")) window.alert(message);
      else toast.error(message);
      return false;
    } finally {
      lock.current = false;
      if (x.tasks || x.remove || x.purge)
        void client.invalidateQueries({ queryKey: key, refetchType: "none" });
    }
  }
  return { ...q, commit, today };
}
