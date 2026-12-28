"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { RoomView } from "@/game/room";
import {
  DEFAULT_VOLUME,
  SOUND_GROUPS,
  type SoundGroup,
  type SoundName,
  playSound,
  primeAudio,
  setVolume as setFader,
} from "@/game/sound";
import { soundsBetween } from "@/components/soundsBetween";
import { recall, remember } from "./device";
import { pane } from "./oneScreen";

const STORAGE_KEY = "hk-mahjong.muted";
const VOLUME_KEYS: Record<SoundGroup, string> = {
  tiles: "hk-mahjong.volume-tiles",
  effects: "hk-mahjong.volume-effects",
};
/** What a slider is judged by: played once it comes to rest. */
const SAMPLES: Record<SoundGroup, SoundName> = { tiles: "discard", effects: "gem" };
const REST_MS = 200;

type Volumes = Record<SoundGroup, number>;

/** What this device last chose, or as written where nothing, or nothing sensible, is kept. */
function volumeFrom(stored: string | null): number {
  const value = stored === null || stored.trim() === "" ? NaN : Number(stored);
  return value >= 0 && value <= 100 ? value : DEFAULT_VOLUME;
}

/** This device's mute switch and its two volumes, handed to the settings that show it. */
export interface SoundToggle {
  muted: boolean;
  setMuted: (value: boolean) => void;
  /** From 0 to 100. */
  volume: Volumes;
  setVolume: (group: SoundGroup, value: number) => void;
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
  const [volume, setVolumeState] = useState<Volumes>({ tiles: DEFAULT_VOLUME, effects: DEFAULT_VOLUME });
  const previous = useRef<RoomView | null>(null);
  const rest = useRef<number | undefined>(undefined);

  useEffect(() => {
    try {
      setMutedState(window.localStorage.getItem(STORAGE_KEY) === "1");
    } catch {
      // Storage unavailable; the default (audible) stands.
    }
    setVolumeState({ tiles: volumeFrom(recall(VOLUME_KEYS.tiles)), effects: volumeFrom(recall(VOLUME_KEYS.effects)) });
    // On one screen the switch is in two places, and either is for both.
    const onStorage = (e: StorageEvent) => {
      if (!pane()) return;
      if (e.key === STORAGE_KEY) setMutedState(e.newValue === "1");
      const group = SOUND_GROUPS.find((g) => VOLUME_KEYS[g] === e.key);
      if (group) setVolumeState((v) => ({ ...v, [group]: volumeFrom(e.newValue) }));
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

  // Muted is both at nothing, so the switch also cuts short what is sounding.
  useEffect(() => {
    for (const group of SOUND_GROUPS) setFader(group, muted ? 0 : volume[group]);
  }, [muted, volume]);

  const setVolume = useCallback((group: SoundGroup, value: number) => {
    setVolumeState((v) => ({ ...v, [group]: value }));
    remember(VOLUME_KEYS[group], String(value));
    window.clearTimeout(rest.current);
    rest.current = window.setTimeout(() => playSound(SAMPLES[group]), REST_MS);
  }, []);
  useEffect(() => () => window.clearTimeout(rest.current), []);

  useEffect(() => {
    const before = previous.current;
    previous.current = view;
    if (!view || !before || mutedRef.current) return;
    // Both halves of one screen hear the same cue. The hand plays it: it is the half that gets touched,
    // and a browser lets nothing sound in a page that has not been.
    if (pane() === "table") return;
    for (const { name, at, step } of soundsBetween(before, view)) playSound(name, at, step);
  }, [view]);

  return { muted, setMuted, volume, setVolume };
}
