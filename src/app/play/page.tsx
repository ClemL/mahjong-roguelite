"use client";

import { useCallback, useEffect, useState } from "react";
import { PhoneJoin, PhoneWaiting } from "@/components/PhoneJoin";
import { PhoneView } from "@/components/PhoneView";
import { recall, remember } from "@/hooks/device";
import { pane, seatKey, tellEnded } from "@/hooks/oneScreen";
import { useRoom } from "@/hooks/useRoom";
import { useRoomSound } from "@/hooks/useRoomSound";

/**
 * The phone: the player's hand. It arrives here by scanning the tablet's code,
 * whose ticket rides in the address's fragment, and comes back here to the
 * seat it holds.
 */
export default function PlayPage() {
  // Undefined until the address and the storage have been read, which the server cannot do.
  const [ticket, setTicket] = useState<string | null | undefined>(undefined);
  const [handle, setHandle] = useState<string | null>(null);

  useEffect(() => {
    const read = () => {
      const scanned = new URLSearchParams(window.location.hash.slice(1)).get("t");
      if (scanned) {
        // Out of the address at once: a reload, or the link passed on, must not try the seat again.
        window.history.replaceState(window.history.state, "", window.location.pathname);
      }
      setTicket((held) => scanned ?? held ?? null);
      return scanned;
    };
    // With a fresh code in hand the join screen comes first; it hands back the
    // seat this phone already holds if the code is for the same table.
    if (!read()) setHandle(recall(seatKey()));
    // Scanning again with the page still open changes only the fragment.
    const onHash = () => {
      if (read()) setHandle(null);
    };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  const forget = useCallback(() => {
    remember(seatKey(), null);
    setHandle(null);
  }, []);
  const api = useRoom(handle, forget);
  const { view } = api;
  const sound = useRoomSound(view);
  useEffect(() => {
    if (api.ended && pane()) tellEnded(api.ended);
  }, [api.ended]);

  if (ticket === undefined) return <main className="app" />;

  if (!handle || api.ended) {
    return (
      <main className="app">
        <PhoneJoin
          ticket={ticket}
          why={handle ? api.ended : null}
          onSeated={(next) => {
            remember(seatKey(), next);
            // Spent: a phone that loses this seat needs the code the tablet shows then.
            setTicket(null);
            setHandle(next);
          }}
        />
      </main>
    );
  }
  if (!view) {
    return (
      <main className="app notice">
        <p className="notice__text" role="status">
          {api.error ?? "Finding your seat…"}
        </p>
      </main>
    );
  }
  return (
    <main
      className={view.started ? "app app--paced app--handset" : "app"}
      data-speed={view.started ? view.settings.speed : undefined}
    >
      {view.started ? (
        <PhoneView api={api} view={view} sound={sound} />
      ) : (
        <PhoneWaiting api={api} view={view} sound={sound} />
      )}
      {api.error ? <p className="lobby__error">{api.error}</p> : null}
    </main>
  );
}
