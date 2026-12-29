"use client";

import { useCallback, useEffect, useState } from "react";
import type { RunHistory } from "@/server/progress";
import { hasProfile, profileId } from "./device";

/** `none` is a device nobody has played on, which has nothing to ask for. */
export type HistoryState = { status: "loading" | "failed" | "none" } | { status: "ready"; history: RunHistory };

/** Every run this device's player has on record. */
export function useHistory(): { state: HistoryState; retry: () => void } {
  const [state, setState] = useState<HistoryState>({ status: "loading" });
  const [tries, setTries] = useState(0);
  useEffect(() => {
    if (!hasProfile()) return setState({ status: "none" });
    let live = true;
    setState({ status: "loading" });
    fetch("/api/progress/runs", { cache: "no-store", headers: { Authorization: `Bearer ${profileId()}` } })
      .then((response) => {
        if (!response.ok) throw new Error(String(response.status));
        return response.json() as Promise<RunHistory>;
      })
      .then((history) => live && setState({ status: "ready", history }))
      .catch(() => live && setState({ status: "failed" }));
    return () => {
      live = false;
    };
  }, [tries]);
  return { state, retry: useCallback(() => setTries((n) => n + 1), []) };
}
