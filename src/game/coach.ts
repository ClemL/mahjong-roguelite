/**
 * What the coach line over the hand says: the throw that leaves the player ready, what the hand would then win on,
 * and what a win would pay. Read from the player's own tiles and the open table only, like the rest of the helper,
 * and scored by the same `scoreHand` as a real win, so it can never promise what the table would not pay.
 */
import { type RuleConfig, halfShare, minFaanFor, othersPayHalfInPlay, sacredDiscardInPlay, sevenPairsInPlay } from "./rules";
import { scoreHand } from "./scoring";
import { shantenOfCodes } from "./shanten";
import { type Seat, type Tile, type TileCode, isFlower } from "./tiles";
import type { Meld } from "./melds";
import type { UpgradeId } from "./upgrades";
import { type OpenSeat, type Wait, liveTiles, seenCounts, thrownBy, waitsWithCounts } from "./waits";

/** The open table, as the player's view carries it. */
export interface CoachTable {
  seat: Seat;
  players: readonly (OpenSeat & { seat: Seat; flowers: Tile[]; out?: boolean })[];
  dealer: Seat;
  roundWind: TileCode;
  config: RuleConfig;
  upgrades?: readonly UpgradeId[];
}

/** A hand one tile short, and what it is worth. */
export interface Ready {
  waits: Wait[];
  /** Winning tiles nobody has seen yet, of the ones that would really win. */
  live: number;
  /** The least and the most it would score; null when it is worth too little to win with. */
  faan: readonly [number, number] | null;
  /** The most it would pay: off somebody's discard, or null where it cannot win that way, and on the player's own draw. */
  chips: { thrown: number | null; drawn: number } | null;
}

/** What a hand waits on as it stands, or null while it is not ready. */
export function readyOn(table: CoachTable, hand: readonly Tile[]): Ready | null {
  const { seat, players, config } = table;
  const me = players[seat];
  const concealed = hand.filter((t) => !isFlower(t.code));
  // The whole hand is counted as seen by the caller's table; a tile on its way out is still seen once it is in the pond.
  const waits = waitsWithCounts(concealed.map((t) => t.code), me.melds, seenCounts([...hand], [...players]), { sevenPairs: sevenPairsInPlay(config) });
  if (waits.length === 0) return null;
  const barred = sacredDiscardInPlay(config) ? thrownBy(seat, players) : new Set<TileCode>();
  const least = minFaanFor(config, true);
  const scored = (code: TileCode, selfDrawn: boolean) => {
    const score = scoreHand({
      concealed: [...concealed, { id: "coach", code }],
      melds: me.melds as Meld[],
      flowers: me.flowers,
      winningTile: code,
      seat,
      dealer: table.dealer,
      roundWind: table.roundWind,
      selfDrawn,
      robbingKong: false,
      onKongReplacement: false,
      onLastTile: false,
      upgrades: table.upgrades,
      knockedOut: players.filter((p) => p.out).length,
      config,
    });
    return score && score.faan >= least ? score : null;
  };
  let live = 0;
  const faan: number[] = [];
  let thrown: number | null = null;
  let drawn = 0;
  for (const { code, left } of waits) {
    const off = barred.has(code) ? null : scored(code, false);
    const own = scored(code, true);
    if (left === 0 || !own) continue;
    live += left;
    faan.push((off ?? own).scoredFaan);
    if (off) thrown = Math.max(thrown ?? 0, off.value + (othersPayHalfInPlay(config) ? 2 * halfShare(off.value) : 0));
    drawn = Math.max(drawn, own.value * 3);
  }
  return {
    waits,
    live: faan.length > 0 ? live : liveTiles(waits),
    faan: faan.length > 0 ? [Math.min(...faan), Math.max(...faan)] : null,
    chips: faan.length > 0 ? { thrown, drawn } : null,
  };
}

/** The hand once one tile is thrown, with that tile still seen: it goes to the pond. */
export function readyWithout(table: CoachTable, hand: readonly Tile[], tileId: string): Ready | null {
  const gone = hand.find((t) => t.id === tileId);
  if (!gone) return null;
  const players = table.players.map((p) => (p.seat === table.seat ? { ...p, discards: [...p.discards, gone] } : p));
  return readyOn({ ...table, players }, hand.filter((t) => t.id !== tileId));
}

/**
 * On a turn, the throw that leaves the hand ready on the most tiles that would win, and what it is then ready for.
 * One that can win comes before one that cannot; ties go to the dearer hand. Null when no throw leaves it ready.
 */
export function bestThrow(table: CoachTable, hand: readonly Tile[]): { tile: Tile; ready: Ready } | null {
  let best: { tile: Tile; ready: Ready; rank: number[] } | null = null;
  const tried = new Set<TileCode>();
  for (const tile of hand) {
    if (isFlower(tile.code) || tried.has(tile.code)) continue;
    tried.add(tile.code);
    const ready = readyWithout(table, hand, tile.id);
    if (!ready || ready.live === 0) continue;
    const rank = [ready.faan ? 1 : 0, ready.live, ready.faan?.[1] ?? 0];
    const at = best ? rank.findIndex((n, i) => n !== best!.rank[i]) : 0;
    if (!best || (at >= 0 && rank[at] > best.rank[at])) best = { tile, ready, rank };
  }
  return best && { tile: best.tile, ready: best.ready };
}

/** How many tiles the hand is from being ready, at best. */
export function tilesFromReady(hand: readonly Tile[], melds: readonly Meld[]): number {
  return Math.max(0, shantenOfCodes(hand.map((t) => t.code), [...melds]));
}
