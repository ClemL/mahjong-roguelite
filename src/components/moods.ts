/** How things stand with the opponents, for the pictures of them on the table: read off the view, like everything seen there. */
import { atRisk } from "@/game/engine";
import { PLAYER_SEAT, type RoomView } from "@/game/room";
import type { Seat } from "@/game/tiles";
import type { Effect } from "./effects";
import { winnersOf } from "./TableResult";

/** With this few tiles left, somebody is about to be knocked out: one more turn each, or two. */
export const WALL_LOW = 10;

export function wallIsLow({ phase, wallCount }: Pick<RoomView, "phase" | "wallCount">): boolean {
  return (phase === "action" || phase === "claiming") && wallCount <= WALL_LOW;
}

/** Who would go if the wall ran out now. Nobody, until it is about to. */
export function seatsAtRisk(view: RoomView): Seat[] {
  return wallIsLow(view) ? atRisk(view.players, PLAYER_SEAT, view.config) : [];
}

export type Mood = "won" | "lost" | "denied" | "out" | "risk";

/** What an opponent's sprite acts out, if anything: the news first, then how they are placed. */
export function moodOf(view: RoomView, seat: Seat, effects: readonly Effect[]): Mood | null {
  if (view.players[seat].out) return "out";
  if (effects.some((e) => e.emblem === "gem" && e.about === seat)) return "denied";
  if (view.phase === "handOver" && view.result?.type === "win") {
    return winnersOf(view.result).some((w) => w.winner === seat) ? "won" : view.result.from === seat ? "lost" : null;
  }
  return seatsAtRisk(view).includes(seat) ? "risk" : null;
}
