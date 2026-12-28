"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { RoomView } from "@/game/room";
import { playSound, primeAudio } from "@/game/sound";
import { soundsBetween } from "@/components/soundsBetween";
import { pane } from "./oneScreen";

const STORAGE_KEY = "hk-mahjong.muted";

/** This device's mute switch, handed to the settings that show it. */
export interface SoundToggle {
  muted: boolean;
  setMuted: (value: boolean) => void;
}

/**
 * Table cues for a polled room.
 *
 * Sounds are derived by diffing consecutive views, which is all the
 * information a poll carries anyway. This is what makes the shared tablet
 * audible — a clack when someone discards, a distinct cue for a claim, a run
 * of notes on a win, and a sound of its own for each thing a gem, a perk or an
 * upgrade does.
 */
export function useRoomSound(view: RoomView | null): SoundToggle {
  const [muted, setMutedState] = useState(false);
  const mutedRef = useRef(muted);
  mutedRef.current = muted;
  const previous = useRef<RoomView | null>(null);

  useEffect(() => {
    try {
      setMutedState(window.localStorage.getItem(STORAGE_KEY) === "1");
    } catch {
      // Storage unavailable; the default (audible) stands.
    }
    // On one screen the switch is in two places, and either is for both.
    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY && pane()) setMutedState(e.newValue === "1");
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const setMuted = useCallback((value: boolean) => {
    setMutedState(value);
    try {
      window.localStorage.setItem(STORAGE_KEY, value ? "1" : "0");
    } catch {
      // A preference that cannot be saved still applies for this session.
    }
    if (!value) primeAudio();
  }, []);

  useEffect(() => {
    const before = previous.current;
    previous.current = view;
    if (!view || !before || mutedRef.current) return;
    // Both halves of one screen hear the same cue. The hand plays it: it is the half that gets touched,
    // and a browser lets nothing sound in a page that has not been.
    if (pane() === "table") return;
    for (const { name, at, step } of soundsBetween(before, view)) playSound(name, at, step);
  }, [view]);

  return { muted, setMuted };
}
