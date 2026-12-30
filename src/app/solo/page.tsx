"use client";

import { type FormEvent, useCallback, useEffect, useId, useState } from "react";
import { PhoneWaiting } from "@/components/PhoneJoin";
import { PhoneView } from "@/components/PhoneView";
import { savedLook } from "@/hooks/savedLook";
import { PLAYER_NAME, profileId, recall, remember } from "@/hooks/device";
import { SOLO_SEAT, SOLO_TABLE } from "@/hooks/oneScreen";
import { useRoom } from "@/hooks/useRoom";
import { useRoomSound } from "@/hooks/useRoomSound";
import { DEFAULT_PLAYER_NAME, NAME_LENGTH } from "@/game/room";
import { primeAudio } from "@/game/sound";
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
async function setUp(name: string): Promise<Held> {
  const { handle: table } = await ask<{ handle: string }>("/api/runs", null, { look: savedLook() });
  const { ticket } = await ask<DeviceView>("/api/runs/state", table);
  const { handle: seat } = await ask<{ handle: string }>("/api/runs/join", ticket, { name, profile: profileId(), current: null });
  remember(SOLO_TABLE, table);
  remember(SOLO_SEAT, seat);
  return { table, seat };
}

/** What this screen holds: the seat, whose view has the hand in it, and the table it sits at. */
interface Held {
  table: string;
  seat: string;
}

/** The run itself, from the lobby on. */
function SoloGame({ held, onEnded }: { held: Held; onEnded: (reason: string) => void }) {
  const api = useRoom(held.seat, undefined, held.table);
  const { view, ended } = api;
  const sound = useRoomSound(view);
  useEffect(() => {
    if (ended) onEnded(ended);
  }, [ended, onEnded]);
  if (!view) {
    return (
      <main className="app solo notice">
        <p className="notice__text" role="status">
          {api.error ?? "Setting up the table…"}
        </p>
      </main>
    );
  }
  return (
    <main
      className={view.started ? "app solo app--paced app--handset" : "app solo"}
      data-speed={view.started ? view.settings.speed : undefined}
    >
      {view.started ? <PhoneView api={api} view={view} sound={sound} solo /> : <PhoneWaiting api={api} view={view} sound={sound} />}
      {api.error ? <p className="lobby__error">{api.error}</p> : null}
    </main>
  );
}

/**
 * The table and the hand on one screen, for a foldable or a tablet and nobody
 * else's eyes. Opened out it is a table with the hand in front of it; folded,
 * the same game in a strip.
 */
export default function SoloPage() {
  // Undefined until storage has been read, which the server cannot do.
  const [held, setHeld] = useState<Held | null | undefined>(undefined);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const id = useId();

  const forget = useCallback((reason: string) => {
    remember(SOLO_TABLE, null);
    remember(SOLO_SEAT, null);
    setError(reason);
    setHeld(null);
  }, []);

  useEffect(() => {
    setName(recall(PLAYER_NAME) ?? "");
    const table = recall(SOLO_TABLE);
    const seat = recall(SOLO_SEAT);
    setHeld(table !== null && seat !== null ? { table, seat } : null);
  }, []);

  const start = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    // The tap that sits down is the one that may start sound.
    primeAudio();
    try {
      const next = await setUp(name.trim());
      remember(PLAYER_NAME, name.trim() || null);
      setHeld(next);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not set up the table");
    } finally {
      setBusy(false);
    }
  };

  if (held === undefined) return <main className="app solo" />;
  if (held) return <SoloGame held={held} onEnded={forget} />;
  return (
    <main className="app solo">
      <form className="solo__card" onSubmit={(e) => void start(e)}>
        <h1 className="phone-join__title">Play on this screen</h1>
        <p className="notice__text">The table and your hand share this screen. No second device is needed. On a foldable, fold and unfold it whenever you like.</p>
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
