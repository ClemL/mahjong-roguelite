"use client";

import { type CSSProperties, useEffect, useState } from "react";
import { type Remark, meeting, openingLines } from "@/game/banter";
import { FORM_LABELS, OPPONENTS } from "@/game/opponents";
import type { RoomView } from "@/game/room";
import { STORIES } from "@/game/story";
import { Portrait } from "./Portrait";
import { BossNote } from "./RunKinds";

/** A remark as a chat bubble: who is talking, small, and what they say. */
export function ChatBubble({ remark, style, className }: { remark: Remark; style?: CSSProperties; className?: string }) {
  return (
    <div key={remark.key} className={`chat${className ? ` ${className}` : ""}`} style={style}>
      <Portrait sign={remark.sign} form={remark.form} size="pixel" />
      <span className="chat__text">
        <span className="chat__name">{OPPONENTS[remark.sign].name}</span>
        <span className="chat__line">{remark.text}</span>
      </span>
    </div>
  );
}

/** What was said about a hand or a round, printed with its result. */
export function Quote({ remark }: { remark: Remark | null }) {
  if (!remark) return null;
  return (
    <figure className="quote">
      <Portrait sign={remark.sign} form={remark.form} size="pixel" />
      <div>
        <figcaption className="chat__name">{OPPONENTS[remark.sign].name}</figcaption>
        <blockquote className="chat__line">{remark.text}</blockquote>
      </div>
    </figure>
  );
}

/**
 * What the three opponents of a round say as it opens, a line at a time, over
 * the lower half of the felt: the next scene of the run's story, in which the
 * player has no lines, or an introduction from each once it has been told. Nothing waits on it but the player: they open
 * every round, so it is there until they have read it or thrown a tile. It
 * covers no control and holds no focus, so it is not an overlay for Back.
 */
export function MeetOpponents({ view, on, hidden }: { view: RoomView; on: boolean; hidden: boolean }) {
  // Which round has been met, and how far through what is said this one is.
  const [at, setAt] = useState({ round: 0, step: 0 });
  const step = at.round === view.gameId ? at.step : 0;
  const open = on && !hidden && meeting(view);
  const lines = open ? openingLines(view) : [];
  const said = lines[step];
  // The next one's picture is asked for early, so it does not arrive after their words.
  const next = lines[step + 1];
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !e.defaultPrevented) setAt({ round: view.gameId, step: Infinity });
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, view.gameId]);
  if (!said) return null;
  const who = OPPONENTS[said.sign];
  // Whoever is talking stays on one side for the whole scene.
  const speakers = [...new Set(lines.map((l) => l.sign))];
  const side = speakers.indexOf(said.sign) % 2 ? "right" : "left";
  const chapter = view.run?.chapter;
  const heading = chapter ? `${STORIES[chapter.story].title}, part ${chapter.round}` : null;
  const go = (to: number) => setAt({ round: view.gameId, step: to });

  return (
    <section className="meet" data-form={said.form} role="dialog" aria-modal="false" aria-label={heading ?? "Meet your opponents"}>
      <Portrait key={said.sign} sign={said.sign} form={said.form} size="bust" className={`meet__bust meet__bust--${side}`} />
      {next ? <Portrait sign={next.sign} form={next.form} size="bust" className="meet__next" /> : null}
      <div className="meet__box">
        <header className="meet__plate">
          <span className="meet__chinese" aria-hidden>
            {who.chinese}
          </span>
          <span>
            <strong className="meet__name">{who.name}</strong>
            <span className="meet__title">{who.title}</span>
          </span>
          {said.form ? <span className="meet__form">{FORM_LABELS[said.form]}</span> : null}
        </header>
        <BossNote run={view.run} />
        <p className="meet__line" aria-live="polite">
          {said.text}
        </p>
        <footer className="meet__actions">
          <span className="meet__count">
            {heading ? <span className="meet__story">{heading}</span> : null}
            {step + 1} of {lines.length}
          </span>
          {next ? (
            <>
              <button type="button" className="btn btn--ghost" onClick={() => go(lines.length)}>
                Skip
              </button>
              <button type="button" className="btn btn--primary" onClick={() => go(step + 1)}>
                Next
              </button>
            </>
          ) : (
            <button type="button" className="btn btn--primary" onClick={() => go(lines.length)}>
              Play
            </button>
          )}
        </footer>
      </div>
    </section>
  );
}
