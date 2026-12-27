"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { JoinCode, TableLobby } from "@/components/TableLobby";
import { TableTop } from "@/components/TableTop";
import { recall, remember } from "@/hooks/device";
import { pane, tableKey, tellEnded } from "@/hooks/oneScreen";
import { savedLook } from "@/hooks/savedLook";
import { useRoom } from "@/hooks/useRoom";
import { useRoomSound } from "@/hooks/useRoomSound";

/**
 * The tablet as the table. Opening it sets a table up, with a database of its
 * own, or goes back to the one this tablet already has.
 */
export default function TablePage() {
  const [handle, setHandle] = useState<string | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const setting = useRef(false);

  const setUp = useCallback(async () => {
    // One table at a time: development runs effects twice, and each table is a database.
    if (setting.current) return;
    setting.current = true;
    setFailed(null);
    remember(tableKey(), null);
    setHandle(null);
    try {
      const response = await fetch("/api/runs", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ look: savedLook() }),
      });
      const body = (await response.json()) as { handle?: string; error?: string };
      if (!response.ok || !body.handle) throw new Error(body.error ?? "Could not set up the table");
      remember(tableKey(), body.handle);
      setHandle(body.handle);
    } catch (error) {
      setFailed(error instanceof Error ? error.message : "Could not set up the table");
    } finally {
      setting.current = false;
    }
  }, []);

  useEffect(() => {
    const stored = recall(tableKey());
    if (stored) setHandle(stored);
    // Beside the hand, a table of its own would have nobody at it.
    else if (pane()) tellEnded("The table is not on this device any more.");
    else void setUp();
  }, [setUp]);

  const api = useRoom(handle);
  const { view } = api;
  const sound = useRoomSound(view);
  const over = failed ?? api.ended;
  useEffect(() => {
    if (api.ended && pane()) tellEnded(api.ended);
  }, [api.ended]);

  if (over) {
    return (
      <main className="app notice">
        <h1 className="notice__title">{failed ? "The table could not be set up" : "This table is finished"}</h1>
        <p className="notice__text">{over}</p>
        <div className="actions">
          <button type="button" className="btn btn--primary" onClick={() => void setUp()}>
            {failed ? "Try again" : "Set up a new table"}
          </button>
          <a className="btn btn--ghost" href="/" target="_top">
            Start page
          </a>
        </div>
      </main>
    );
  }
  if (!view) {
    return (
      <main className="app notice">
        <p className="notice__text" role="status">
          {api.error ?? "Setting up the table…"}
        </p>
      </main>
    );
  }
  if (!view.started) {
    return (
      <main className="app app--table">
        <TableLobby api={api} view={view} sound={sound} />
        {api.error ? <p className="lobby__error">{api.error}</p> : null}
      </main>
    );
  }
  return (
    <main className="app app--table app--paced app--felt" data-speed={view.settings.speed}>
      <TableTop api={api} view={view} sound={sound} />
      {/* Nothing moves while the seat is empty, so the code to fill it goes over everything. */}
      {view.seated ? null : <JoinCode view={view} />}
      {api.error ? <p className="lobby__error">{api.error}</p> : null}
    </main>
  );
}
