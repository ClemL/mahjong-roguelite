"use client";

import type { Threat } from "@/game/room";
import { type Seat, tileName } from "@/game/tiles";
import { TileFace } from "./TileView";

/** What an opponent is about to win on, in words: whose tile it is, seen from the player's chair. */
export function threatText({ seat, faan, tile, from, robbing }: Threat, nameOf: (seat: Seat) => string): string {
  const whose = from === 0 ? "your" : from === null ? "" : `${nameOf(from)}’s`;
  const on = from === null ? `on their own draw, ${tileName(tile)}` : robbing ? `by robbing ${whose} kong of ${tileName(tile)}` : `on ${whose} ${tileName(tile)}`;
  return `${nameOf(seat)} is about to win ${faan} faan ${on}.`;
}

/**
 * An opponent's win, held until the player has had their say: a gem swaps the
 * tile for one from the wall, or the win stands.
 */
export function ThreatChoice({
  threat,
  gems,
  busy,
  onAnswer,
}: {
  threat: Threat;
  gems: number;
  busy: boolean;
  onAnswer: (dismiss: boolean) => void;
}) {
  const cost = threat.gems ?? 1;
  return (
    <div className="claims threat" role="group" aria-label={cost === 1 ? "Spend a gem on this win?" : `Spend ${cost} gems on this win?`}>
      <button type="button" className="claim threat__dismiss" disabled={busy} onClick={() => onAnswer(true)}>
        <span className="claim__label">{"◆".repeat(cost)} Turn it away</span>
        <span className="threat__swap">
          <TileFace code={threat.tile} size="sm" />
          <span>
            back to the wall
            <br />{cost} of your {gems} {gems === 1 ? "gem" : "gems"}
          </span>
        </span>
      </button>
      <button type="button" className="btn btn--ghost claims__pass" disabled={busy} onClick={() => onAnswer(false)}>
        <span>Let it win</span>
        <span className="threat__cost">{threat.cost > 0 ? `You pay ${threat.cost}` : "You pay nothing"}</span>
      </button>
    </div>
  );
}
