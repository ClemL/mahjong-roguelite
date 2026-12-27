"use client";

import { useEffect, useState } from "react";
import type { Progress } from "@/server/progress";
import { profileId } from "./device";

/**
 * This phone's player's progress, read when asked for and again whenever
 * `fresh` changes. Null until it has been read, and if it cannot be: it is
 * something to look at, never something to wait for.
 */
export function useProgress(wanted: boolean, fresh: string | number = 0): Progress | null {
  const [progress, setProgress] = useState<Progress | null>(null);
  useEffect(() => {
    if (!wanted) return;
    let live = true;
    fetch("/api/progress", { cache: "no-store", headers: { Authorization: `Bearer ${profileId()}` } })
      .then((response) => (response.ok ? response.json() : null))
      .then((body: Progress | null) => {
        if (live && body) setProgress(body);
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [wanted, fresh]);
  return progress;
}
