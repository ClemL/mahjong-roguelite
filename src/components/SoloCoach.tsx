"use client";

import { useMemo } from "react";
import { type CoachTable, type Ready, bestThrow, readyOn, readyWithout, tilesFromReady } from "@/game/coach";
import type { RoomView } from "@/game/room";
import { minFaanFor } from "@/game/rules";
import { type Seat, type Tile, tileName } from "@/game/tiles";
import { WaitList, sacredWaits } from "./HelperPanel";

/** What the coach has worked out from the hand as it stands. */
export interface Coaching {
  /** On your turn: the throw that leaves you ready. */
  best: { tile: Tile; ready: Ready } | null;
  /** Between turns: what you are waiting on. */
  standing: Ready | null;
  /** How far off, while neither is so. */
  away: number;
}

const tableFor = (view: RoomView, seat: Seat): CoachTable => ({
  seat,
  players: view.players,
  dealer: view.dealer,
  roundWind: view.roundWind,
  config: view.config,
  upgrades: view.run?.upgrades,
});

/** Nothing while the helper is off or the hand is turned down, when it would say what is in it. */
export function useCoach(view: RoomView, seat: Seat, on: boolean, yourTurn: boolean): Coaching | null {
  return useMemo(() => {
    if (!on || (view.phase !== "action" && view.phase !== "claiming")) return null;
    const { hand, melds } = view.players[seat];
    const table = tableFor(view, seat);
    const best = yourTurn ? bestThrow(table, hand) : null;
    const standing = yourTurn ? null : readyOn(table, hand);
    return { best, standing, away: best || standing ? 0 : tilesFromReady(hand, melds) };
  }, [view, seat, on, yourTurn]);
}

/** The hand with one tile picked to go, if that leaves it ready. */
export function useReadyWithout(view: RoomView, seat: Seat, on: boolean, tileId: string | null): Ready | null {
  return useMemo(
    () => (on && tileId ? readyWithout(tableFor(view, seat), view.players[seat].hand, tileId) : null),
    [view, seat, on, tileId],
  );
}

/** "5 left · 4 faan · +32, or +72 on your own draw". */
export function worth(ready: Ready, least: number): string {
  const left = `${ready.live} left`;
  if (ready.live === 0) return "None left to win on";
  if (!ready.faan || !ready.chips) return `${left} · worth less than the ${least} faan it takes to win`;
  const [low, high] = ready.faan;
  const { thrown, drawn } = ready.chips;
  return [
    left,
    `${low === high ? low : `${low}–${high}`} faan`,
    thrown === null ? `+${drawn}, on your own draw only` : `+${thrown}, or +${drawn} on your own draw`,
  ].join(" · ");
}

/** The tiles a hand would win on, each with how many are left. */
export function CoachWaits({ ready, view, seat }: { ready: Ready; view: RoomView; seat: Seat }) {
  return <WaitList waits={ready.waits} sacred={sacredWaits(ready.waits, seat, view.players, view.config)} />;
}

/** The line itself: what to do in bold, and what it is worth under it. */
export function CoachLine({
  view,
  seat,
  coaching,
  prompt,
  picked,
}: {
  view: RoomView;
  seat: Seat;
  coaching: Coaching | null;
  /** What is happening, where the coach has nothing better to say. */
  prompt: string;
  /** The tile picked to go, and what its leaving comes to. */
  picked: { tile: Tile; ready: Ready | null } | null;
}) {
  const least = minFaanFor(view.config, true);
  const ready = picked ? picked.ready : (coaching?.best?.ready ?? coaching?.standing ?? null);
  const title = picked
    ? `Discard ${tileName(picked.tile.code)}?`
    : coaching?.best
      ? `Throw ${tileName(coaching.best.tile.code)} and you are ready`
      : prompt;
  const under = ready
    ? `${!picked && !coaching?.best ? "You are ready: " : ""}${worth(ready, least)}`
    : picked
      ? null
      : coaching && coaching.away > 0
        ? `${coaching.away} ${coaching.away === 1 ? "tile" : "tiles"} from ready`
        : null;
  return (
    <>
      {ready ? <CoachWaits ready={ready} view={view} seat={seat} /> : null}
      <span className="solo-coach__text">
        <span className="solo-coach__title phone__prompt">{title}</span>
        {under ? <span className="solo-coach__under">{under}</span> : null}
      </span>
    </>
  );
}
