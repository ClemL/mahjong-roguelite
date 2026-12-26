"use client";

import { useMemo } from "react";
import type { Meld } from "@/game/melds";
import { type RuleConfig, sacredDiscardInPlay, sevenPairsInPlay } from "@/game/rules";
import { partialSets } from "@/game/helper";
import { type OpenSeat, type Wait, standingWaits, thrownBy } from "@/game/waits";
import { type Seat, type Tile, type TileCode, tileName } from "@/game/tiles";
import { TileFace } from "./TileView";

/** The tiles that would finish something, each with how many are still out there to be drawn or thrown. */
export function WaitList({ waits, sacred }: { waits: Wait[]; sacred?: ReadonlySet<TileCode> }) {
  return (
    <span className="waits">
      {waits.map((w) => {
        const barred = sacred?.has(w.code) ?? false;
        const className = ["waits__tile", w.left === 0 && "waits__tile--dead", barred && "waits__tile--sacred"]
          .filter(Boolean)
          .join(" ");
        return (
          <span
            key={w.code}
            className={className}
            title={`${tileName(w.code)}: ${w.left} left${barred ? " — you threw one, so it wins only off your own draw" : ""}`}
          >
            <TileFace code={w.code} size="sm" />
            <span className="waits__left" aria-hidden>
              ×{w.left}
            </span>
            {/* Spelled out, not only coloured, so the warning does not rest on colour. */}
            {barred ? (
              <span className="waits__sacred" aria-hidden>
                現打
              </span>
            ) : null}
            <span className="sr-only">
              {tileName(w.code)}, {w.left} left{barred ? ", self-draw only: you threw one" : ""}
            </span>
          </span>
        );
      })}
    </span>
  );
}

/**
 * At a table playing sacred discard, the tiles this ready hand waits on that
 * the seat has thrown itself: they win only by self-draw.
 */
export function sacredWaits(
  waits: Wait[],
  seat: Seat,
  seats: readonly (OpenSeat & { seat: Seat })[],
  config: Pick<RuleConfig, "sacredDiscard">,
): Set<TileCode> {
  if (!sacredDiscardInPlay(config) || waits.length === 0) return new Set();
  const thrown = thrownBy(seat, seats);
  return new Set(waits.map((w) => w.code).filter((code) => thrown.has(code)));
}

/** The wheelchair toggle that opens the helper. */
export function HelperButton({
  open,
  onToggle,
  className = "btn btn--sm btn--ghost",
  sacred = false,
}: {
  open: boolean;
  onToggle: () => void;
  className?: string;
  /** The hand waits on a tile its owner has thrown: flagged while the helper is closed too. */
  sacred?: boolean;
}) {
  return (
    <button
      type="button"
      className={`${className} helper__toggle`}
      aria-pressed={open}
      aria-expanded={open}
      aria-label={
        sacred
          ? "Helper: what finishes the sets you have started. Warning: you are waiting on a tile you threw"
          : "Helper: what finishes the sets you have started"
      }
      title={sacred ? "You are waiting on a tile you threw — it wins only off your own draw" : "What finishes the sets you have started"}
      onClick={onToggle}
    >
      <img className="helper__icon" src="/helper-wheelchair.png" alt="" width={93} height={144} />
      {sacred ? (
        <span className="helper__alert" aria-hidden>
          現打
        </span>
      ) : null}
    </button>
  );
}

/**
 * Every set the hand has started, and the tiles that would finish it — plus,
 * once the hand is ready, what it wins on. Read from the player's own tiles
 * and the open table only.
 */
export function HelperPanel({
  seat,
  hand,
  melds,
  seats,
  seatWind,
  roundWind,
  config,
}: {
  seat: Seat;
  hand: Tile[];
  melds: Meld[];
  seats: (OpenSeat & { seat: Seat })[];
  seatWind: TileCode;
  roundWind: TileCode;
  config: Pick<RuleConfig, "faan" | "sevenPairs" | "sacredDiscard">;
}) {
  const parts = useMemo(
    () => partialSets(hand, seatWind, roundWind, config, seats),
    [hand, seatWind, roundWind, config, seats],
  );
  const sevenPairs = sevenPairsInPlay(config);
  const wins = useMemo(
    () => standingWaits(hand, melds, seats, { sevenPairs }),
    [hand, melds, seats, sevenPairs],
  );
  const sacred = useMemo(() => sacredWaits(wins, seat, seats, config), [wins, seat, seats, config]);
  return (
    <section className="helper" aria-label="Helper" aria-live="polite">
      {wins.length > 0 ? (
        <p className="helper__row">
          <span className="helper__label">Ready — wins on</span>
          <WaitList waits={wins} sacred={sacred} />
        </p>
      ) : null}
      {sacred.size > 0 ? (
        <p className="helper__row helper__warn" role="note">
          <span className="helper__warn-tag">現打 Sacred discard</span>
          <span>
            You threw {[...sacred].map(tileName).join(" and ")}: off a discard it cannot win for you. Only your own draw
            can.
          </span>
        </p>
      ) : null}
      {parts.length === 0 && wins.length === 0 ? (
        <p className="helper__row helper__label">No sets started: no pairs or tiles a step apart.</p>
      ) : null}
      {parts.map((part) => (
        <p key={part.tileIds.join()} className="helper__row">
          <span className="helper__held">
            {part.codes.map((code, i) => (
              <TileFace key={i} code={code} size="sm" />
            ))}
            <span className="sr-only">
              {part.codes.map(tileName).join(" and ")}
            </span>
          </span>
          <span className="helper__label">{part.kind === "pair" ? "pung with" : "run with"}</span>
          <WaitList waits={part.needs} />
        </p>
      ))}
    </section>
  );
}
