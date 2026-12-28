/**
 * What a run's perks, gems and knockouts just did, read off two views in a row
 * so the screen can show it. Presentation only: the engine knows nothing of it,
 * and a tile nobody has shown is only ever a back.
 */
import { CHARMS, type CharmId } from "@/game/charms";
import { objectiveShort } from "@/game/objectives";
import { PLAYER_SEAT, type RoomView } from "@/game/room";
import { type Seat, type TileCode, tileName } from "@/game/tiles";

/** A place on the felt: somebody's rack, or the wall in the middle. */
export type Place = Seat | "wall";

/** The perks that work in the shop, which shows them itself. The rest work at the table. */
export type ShopCharm = "envelope" | "haggler" | "eye" | "cutter";
export type TableCharm = Exclude<CharmId, ShopCharm>;
/** Everything that can happen at the table, by its picture. Each has a sound in `soundsBetween.ts`. */
export type EffectKind = TableCharm | "gem" | "out" | "objective" | "round";

export interface Flight {
  from: Place;
  to: Place;
  tiles: TileCode[];
}

export interface Effect {
  key: string;
  emblem: EffectKind;
  title: string;
  detail: string;
  flights: Flight[];
  /** Which opponent it happened to, where it was one. */
  about?: Seat;
}

const gems = (n: number) => `+${n} ${n === 1 ? "gem" : "gems"}`;

export function effectsBetween(before: RoomView, after: RoomView, nameOf: (seat: Seat) => string): Effect[] {
  const run = after.run;
  // A screen that has just been handed another run has nothing to compare.
  if (!run || !before.run || before.run.id !== run.id || !after.started) return [];
  const newRound = !before.started || before.run.round !== run.round;
  const newHand = newRound || before.handNumber !== after.handNumber;
  const me = PLAYER_SEAT;
  const all: Effect[] = [];
  const add = (key: string | number, emblem: EffectKind, title: string, detail: string, flights: Flight[] = [], about?: Seat) =>
    all.push({ key: `${run.id}:${run.round}:${key}`, emblem, title, detail, flights, about });
  const perk = (key: string | number, id: TableCharm, detail: string, flights?: Flight[]) => {
    if (run.charm === id) add(key, id, CHARMS[id].name, detail, flights);
  };

  const gained = run.gems - before.run.gems;
  if (gained > 0) {
    if (newRound) perk("jewel", "jewel", `${gems(gained)} for round ${run.round}`);
    else perk(`spoils:${after.handNumber}:${after.phase}`, "spoils", `${gems(gained)} for the empty chairs`);
  }

  const playing = after.phase === "action" || after.phase === "claiming";
  if (newHand && playing && after.dealer === me)
    perk(`whisker:${after.handNumber}`, "whisker", "A pair of dragons in your deal", [{ from: "wall", to: me, tiles: ["back", "back"] }]);

  // The log starts again with each round.
  const heard = newRound ? 0 : (before.log.at(-1)?.id ?? 0);
  for (const { id, seat, play } of after.log) {
    if (id <= heard || !play || seat === null) continue;
    const [tile, laid] = play.tiles;
    if (play.kind === "swap" && play.denied !== undefined) {
      const holder = play.from ?? play.denied;
      add(id, "gem", "Turned away", `${nameOf(play.denied)} does not win on ${tileName(tile)}`, [
        { from: holder, to: "wall", tiles: [tile] },
        { from: "wall", to: holder, tiles: [laid ?? "back"] },
      ], play.denied);
    } else if (play.kind === "out") {
      add(id, "out", "Knocked out", `${nameOf(seat)}’s tiles are the new wall`, [{ from: seat, to: "wall", tiles: Array<TileCode>(6).fill("back") }]);
    } else if (play.kind === "trade" && play.from !== undefined) {
      perk(id, "trade", `Your chow for a set of ${nameOf(play.from)}’s`, [
        { from: play.from, to: seat, tiles: play.tiles },
        { from: seat, to: play.from, tiles: play.given ?? [] },
      ]);
    } else if (play.kind === "redraw") {
      perk(id, "redraw", "One back, another drawn", [
        { from: seat, to: "wall", tiles: ["back"] },
        { from: "wall", to: seat, tiles: ["back"] },
      ]);
    } else if (play.kind === "flower") {
      if (play.from !== undefined) perk(id, "thief", `${tileName(tile)}, from ${nameOf(play.from)}`, [{ from: play.from, to: seat, tiles: [tile] }]);
      else perk(id, "bouquet", `You open with ${tileName(tile)}`, [{ from: "wall", to: seat, tiles: [tile] }]);
    } else if (play.kind === "chow" && seat === me && play.from !== undefined && play.from !== (me + 3) % 4) {
      // The claimed tile already flies into the set, so this only says how it could.
      perk(id, "reach", `A chow from ${nameOf(play.from)}, across the table`);
    }
  }

  const { result } = after;
  if (result && !(before.result && !newHand) && result.type === "win" && result.from === null && result.winner !== me && result.payments[me] < 0)
    perk(`umbrella:${after.handNumber}`, "umbrella", `You pay ${-result.payments[me]}, half of what it was`);

  if (!newRound && after.phase !== "gameOver") {
    const met = new Set(before.run.objectives.filter((o) => o.status === "met").map((o) => o.kind));
    const fresh = run.objectives.filter((o) => o.status === "met" && !met.has(o.kind));
    for (const o of fresh) add(`met:${o.kind}`, "objective", "Objective met", objectiveShort(o));
    if (fresh.length > 0 && run.objectives.every((o) => o.status === "met"))
      add("round", "round", "All objectives met", "The rest of the round is yours");
  }
  return all;
}
