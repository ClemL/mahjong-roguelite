"use client";

import { useEffect, useState } from "react";
import { OPPONENTS } from "@/game/opponents";
import { parlorAt } from "@/game/parlor";
import type { RunView } from "@/game/run";
import { Portrait } from "./Portrait";

/**
 * Everyone about the parlor, chatting beside the shop while it is open: the
 * newest line at the bottom, older ones pushed up and out. Nothing waits on it
 * and it takes no tap.
 *
 * A log that is not announced: a line every few seconds would talk over anyone
 * listening to the shop on a screen reader, who can still go and read it.
 */
export function Parlor({ run, openedAt, keep }: { run: RunView; openedAt: number | null; keep: number }) {
  const [now, setNow] = useState(() => Date.now());
  const { parlor } = run;
  const on = parlor !== null && openedAt !== null;
  const { said, next } = on ? parlorAt(parlor, now - openedAt, keep) : { said: [], next: Infinity };
  useEffect(() => {
    if (!Number.isFinite(next)) return;
    const timer = window.setTimeout(() => setNow(Date.now()), next);
    return () => window.clearTimeout(timer);
  }, [now, next]);
  if (said.length === 0) return null;

  return (
    <section className="parlor" aria-labelledby="parlor-title">
      <h3 id="parlor-title" className="parlor__title">
        Around the parlor <span aria-hidden>麻雀館</span>
      </h3>
      <ol className="parlor__log" role="log" aria-live="off" aria-labelledby="parlor-title">
        {said.map((line) => (
          <li key={line.key} className={`parlor__line${line.first ? " parlor__line--first" : ""}`}>
            <Portrait sign={line.sign} form={line.form} size="pixel" />
            <span className="parlor__bubble">
              <span className="chat__name">{OPPONENTS[line.sign].name}</span>
              <span className="chat__line">{line.text}</span>
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}
