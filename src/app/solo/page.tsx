"use client";

import { type FormEvent, useCallback, useEffect, useId, useRef, useState } from "react";
import { savedLook } from "@/hooks/savedLook";
import { PLAYER_NAME, profileId, recall, remember } from "@/hooks/device";
import { PANE_NAMES, SOLO_SEAT, SOLO_TABLE, SPLIT_KEY, SPLITS, type Split, isEnded } from "@/hooks/oneScreen";
import { useLocalSetting } from "@/hooks/useLocalSetting";
import { useRoomyScreen } from "@/hooks/useRoomyScreen";
import { DEFAULT_PLAYER_NAME, NAME_LENGTH } from "@/game/room";
import type { DeviceView } from "@/server/runs";

async function ask<T>(path: string, bearer: string | null, payload?: object): Promise<T> {
  const response = await fetch(path, {
    method: payload ? "POST" : "GET",
    cache: "no-store",
    headers: { "content-type": "application/json", ...(bearer ? { Authorization: `Bearer ${bearer}` } : {}) },
    body: payload && JSON.stringify(payload),
  });
  const body = (await response.json()) as T & { error?: string };
  if (!response.ok) throw new Error(body.error ?? "Could not reach the table");
  return body;
}

/** What two devices do between them: set a table up, then sit down at it with the ticket its code would carry. */
async function setUp(name: string): Promise<void> {
  const { handle: table } = await ask<{ handle: string }>("/api/runs", null, { look: savedLook() });
  const { ticket } = await ask<DeviceView>("/api/runs/state", table);
  const { handle: seat } = await ask<{ handle: string }>("/api/runs/join", ticket, { name, profile: profileId(), current: null });
  remember(SOLO_TABLE, table);
  remember(SOLO_SEAT, seat);
}

/**
 * The table and the hand on one screen, for a foldable opened out or a tablet
 * and nobody else's eyes: the table above, the player's tiles below.
 */
export default function SoloPage() {
  // Undefined until storage has been read, which the server cannot do.
  const [playing, setPlaying] = useState<boolean | undefined>(undefined);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const roomy = useRoomyScreen();
  const halves = useRef<HTMLDivElement>(null);
  const id = useId();
  // Chosen in the settings of either half, which reaches this page as a change to what is stored.
  const [split, setSplit] = useLocalSetting<Split>(SPLIT_KEY, "even", SPLITS);
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === SPLIT_KEY && SPLITS.includes(e.newValue as Split)) setSplit(e.newValue as Split);
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [setSplit]);

  const forget = useCallback((reason: string | null) => {
    remember(SOLO_TABLE, null);
    remember(SOLO_SEAT, null);
    setError(reason);
    setPlaying(false);
  }, []);

  useEffect(() => {
    setName(recall(PLAYER_NAME) ?? "");
    setPlaying(recall(SOLO_TABLE) !== null && recall(SOLO_SEAT) !== null);
    const onMessage = (e: MessageEvent) => {
      const ours = [...(halves.current?.querySelectorAll("iframe") ?? [])].some((f) => f.contentWindow === e.source);
      if (e.origin === window.location.origin && ours && isEnded(e.data)) forget(e.data.reason);
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [forget]);

  const start = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await setUp(name.trim());
      remember(PLAYER_NAME, name.trim() || null);
      setPlaying(true);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not set up the table");
    } finally {
      setBusy(false);
    }
  };

  if (playing === undefined) return <main className="solo" />;
  if (!playing) {
    return (
      <main className="solo solo--setup">
        <form className="solo__card" onSubmit={(e) => void start(e)}>
          <h1 className="phone-join__title">Play on this screen</h1>
          <p className="notice__text">The table is the top half and your hand is the bottom half. No second device is needed.</p>
          <label className="field" htmlFor={id}>
            <span className="field__label">Your name</span>
          </label>
          <input
            id={id}
            className="field__input"
            value={name}
            maxLength={NAME_LENGTH}
            placeholder={DEFAULT_PLAYER_NAME}
            autoComplete="off"
            spellCheck={false}
            enterKeyHint="go"
            onChange={(e) => setName(e.target.value)}
          />
          <button type="submit" className="btn btn--primary btn--deal" disabled={busy}>
            {busy ? "Setting up the table…" : "Set up the table"}
          </button>
          {error ? (
            <p className="lobby__error" role="alert">
              {error}
            </p>
          ) : null}
          <a className="solo__back" href="/">
            Start page
          </a>
        </form>
      </main>
    );
  }
  return (
    <main className="solo" data-split={split} ref={halves}>
      {/* Still there while folded, so opening the phone again finds everything where it was. */}
      <iframe className="solo__table" name={PANE_NAMES.table} src="/table" title="The table" allow="fullscreen; autoplay; screen-wake-lock" />
      <iframe className="solo__hand" name={PANE_NAMES.hand} src="/play" title="Your hand" allow="fullscreen; autoplay; screen-wake-lock" />
      {roomy ? null : (
        <div className="solo__folded" role="status">
          <p className="notice__title">Open the phone out</p>
          <p className="notice__text">The table and your hand need the big screen. The hand waits as it is.</p>
          <a className="solo__back" href="/">
            Start page
          </a>
        </div>
      )}
    </main>
  );
}
