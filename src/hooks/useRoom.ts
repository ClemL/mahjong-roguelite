"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { RoomView } from "@/game/room";
import { VERSIONS_CHANNEL, pane } from "./oneScreen";
import type { DeviceView, PhoneAction, TableCommand } from "@/server/runs";

/** While a hand is being played: every move shows up within about a second. */
export const POLL_MS = 1100;
/** Waiting for a phone, paused, or between rounds: nothing moves on its own there. */
export const CALM_POLL_MS = 2500;
/**
 * A device left alone while nothing changes — a tablet left on all evening —
 * slows right down. Hosting is metered per request, and a forgotten screen
 * polling every second spends a month's allowance in days.
 */
export const IDLE_POLL_MS = 20_000;
/** How long nothing has to change, with nobody touching this device, before it counts as idle. */
export const IDLE_AFTER_MS = 10 * 60_000;

/** How long to wait before asking again: by what the table is doing, and how long it has been quiet here. */
export function pollDelay(view: RoomView | null, quietFor: number): number {
  if (quietFor >= IDLE_AFTER_MS) return IDLE_POLL_MS;
  if (!view) return POLL_MS;
  const live = view.started && view.seated && !view.paused && view.phase !== "gameOver";
  return live ? POLL_MS : CALM_POLL_MS;
}

/** The handle is no good any more: expired, taken over, or sealed by another build. Asking again cannot help. */
const ENDED = [401, 403, 410];

export interface RoomApi {
  view: DeviceView | null;
  error: string | null;
  busy: boolean;
  /** Why this device is no longer at the table, in words, once it is not. */
  ended: string | null;
  /** True when the table took the move; a refusal is in `error`. */
  act: (action: PhoneAction) => Promise<boolean>;
  control: (command: TableCommand) => Promise<boolean>;
  /** Give up this phone's seat. */
  leave: () => Promise<void>;
}

/**
 * Keeps one view of the table fresh by polling its version. The server answers
 * with a bare `unchanged` marker when nothing has moved, so the steady state
 * costs a few dozen bytes a poll rather than a whole table — and the poll
 * itself slows when nothing can move, or nobody is there to see it
 * (`pollDelay`).
 *
 * There is no table to look up by name: the sealed handle is both the address
 * and the key.
 */
export function useRoom(handle: string | null, onLeft?: () => void): RoomApi {
  const [view, setView] = useState<DeviceView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [ended, setEnded] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [nonce, setNonce] = useState(0);
  // What the poll's pace is read from: the newest view, when the table last
  // changed or this device was last touched, and whether it is idling now.
  const viewRef = useRef<DeviceView | null>(null);
  const quietSinceRef = useRef(Date.now());
  const idleRef = useRef(false);
  const handleRef = useRef(handle);
  // The other half of one screen, told of every change this half hears of first.
  const beside = useRef<BroadcastChannel | null>(null);
  const left = useRef(onLeft);
  left.current = onLeft;

  // A new handle is another table: nothing known about the last one applies.
  useEffect(() => {
    handleRef.current = handle;
    viewRef.current = null;
    setView(null);
    setError(null);
    setEnded(null);
  }, [handle]);

  const take = useCallback((next: DeviceView) => {
    // A poll sent before a move can be answered after it; the older table loses.
    if (viewRef.current && next.version < viewRef.current.version) return;
    viewRef.current = next;
    quietSinceRef.current = Date.now();
    setView(next);
    beside.current?.postMessage(next.version);
  }, []);

  useEffect(() => {
    if (!pane() || typeof BroadcastChannel === "undefined") return;
    const channel = new BroadcastChannel(VERSIONS_CHANNEL);
    channel.onmessage = ({ data }) => {
      if (viewRef.current && typeof data === "number" && data > viewRef.current.version) setNonce((n) => n + 1);
    };
    beside.current = channel;
    return () => {
      beside.current = null;
      channel.close();
    };
  }, []);

  useEffect(() => {
    if (!handle) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout>;
    const poll = async () => {
      try {
        const since = viewRef.current?.version;
        const response = await fetch(`/api/runs/state${since ? `?since=${since}` : ""}`, {
          cache: "no-store",
          headers: { Authorization: `Bearer ${handle}` },
        });
        const body = (await response.json().catch(() => ({}))) as
          | DeviceView
          | { unchanged: true; version: number }
          | { error?: string };
        if (cancelled) return;
        if (response.ok) {
          setError(null);
          if (!("unchanged" in body)) take(body as DeviceView);
        } else {
          const reason = ("error" in body && body.error) || "Lost the table";
          if (ENDED.includes(response.status)) {
            setEnded(reason);
            return;
          }
          setError(reason);
        }
      } catch {
        if (cancelled) return;
        setError("Connection lost — retrying");
      }
      const delay = pollDelay(viewRef.current, Date.now() - quietSinceRef.current);
      idleRef.current = delay === IDLE_POLL_MS;
      timer = setTimeout(poll, delay);
    };
    void poll();
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [handle, nonce, take]);

  // A touch on an idle device asks straight away rather than waiting out the
  // slow poll, and any touch puts idling off. So does the screen coming back:
  // a phone out of its lock screen may not run its pending timer for a while.
  useEffect(() => {
    const ask = () => {
      idleRef.current = false;
      setNonce((n) => n + 1);
    };
    const wake = () => {
      quietSinceRef.current = Date.now();
      if (idleRef.current) ask();
    };
    const onVisible = () => {
      if (document.visibilityState !== "visible") return;
      quietSinceRef.current = Date.now();
      ask();
    };
    window.addEventListener("pointerdown", wake, true);
    window.addEventListener("keydown", wake, true);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.removeEventListener("pointerdown", wake, true);
      window.removeEventListener("keydown", wake, true);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  /** The view after the request, null when there is none to have, or undefined when it was refused. */
  const send = useCallback(
    async (path: "action" | "control", payload: object): Promise<DeviceView | null | undefined> => {
      const mine = handleRef.current;
      if (!mine) return undefined;
      setBusy(true);
      try {
        const response = await fetch(`/api/runs/${path}`, {
          method: "POST",
          headers: { "content-type": "application/json", Authorization: `Bearer ${mine}` },
          body: JSON.stringify(payload),
        });
        const body = (await response.json()) as (DeviceView & { error?: string }) | null;
        if (handleRef.current !== mine) return undefined;
        if (!response.ok) {
          const reason = body?.error ?? "That did not work";
          if (ENDED.includes(response.status)) setEnded(reason);
          else setError(reason);
          return undefined;
        }
        setError(null);
        if (body) take(body);
        return body;
      } catch {
        setError("Could not reach the table");
        return undefined;
      } finally {
        setBusy(false);
      }
    },
    [take],
  );

  return {
    view,
    error,
    busy,
    ended,
    act: useCallback(async (action: PhoneAction) => (await send("action", { action })) !== undefined, [send]),
    control: useCallback(async (command: TableCommand) => (await send("control", { command })) !== undefined, [send]),
    leave: useCallback(async () => {
      if ((await send("action", { action: { type: "leave" } })) !== undefined) left.current?.();
    }, [send]),
  };
}
