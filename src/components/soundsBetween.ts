/**
 * What a screen should be heard to do, read off two views in a row: at most one
 * cue for play itself, then one for each thing a gem, a perk or an upgrade did.
 */
import { PLAYER_SEAT, type RoomView } from "@/game/room";
import type { SoundName } from "@/game/sound";
import { arrivalMs, arrivalsOf } from "./arrivals";
import { type EffectKind, effectsBetween } from "./effects";
import { emblemOf, paysAt } from "./Emblem";
import { signatureMoment } from "./moments";
import { wallIsLow } from "./moods";
import { runEnding } from "./RunEnding";
import { perkAtShop } from "./Shop";
import { winnersOf } from "./TableResult";

export interface Cue {
  name: SoundName;
  /** Milliseconds from now. */
  at: number;
  /** Which of a climbing row it is. */
  step?: number;
}

const SOUND_OF: Record<EffectKind, SoundName> = {
  gem: "gem",
  out: "out",
  objective: "objective",
  round: "round",
  trade: "trade",
  thief: "thief",
  redraw: "redraw",
  reach: "reach",
  bouquet: "bouquet",
  umbrella: "umbrella",
  whisker: "whisker",
  // Both are gems handed over.
  jewel: "gems",
  spoils: "gems",
};

/** Long enough to tell one from the next. */
const APART_MS = 450;
/** How long each of these is left to itself before anything else sounds. */
const HEARD_MS: Partial<Record<SoundName, number>> = { win: 700, flourish: 1500, washout: 500 };

/** The cue for play itself, where there is one. */
function playCue(before: RoomView, view: RoomView): SoundName | null {
  // A fresh deal is not an event anyone needs announced.
  if (view.handNumber !== before.handNumber) return null;
  const melds = (v: RoomView) => v.players.reduce((n, p) => n + p.melds.length, 0);
  const kongs = (v: RoomView) => v.players.reduce((n, p) => n + p.melds.filter((m) => m.type === "kong").length, 0);
  if (view.phase === "handOver" && before.phase !== "handOver")
    return view.result?.type !== "win" ? "washout" : signatureMoment(view.result) ? "flourish" : "win";
  // Something to answer, so it sounds like it.
  if (view.threat && !before.threat) return "claim";
  if (kongs(view) > kongs(before)) return "kong";
  if (melds(view) > melds(before)) return "claim";
  if (view.lastDiscard && view.lastDiscard.tile.id !== before.lastDiscard?.tile.id) return "discard";
  if (view.drawnTileId && view.drawnTileId !== before.drawnTileId) return "draw";
  return null;
}

export function soundsBetween(before: RoomView, view: RoomView): Cue[] {
  const cues: Cue[] = [];
  const main = playCue(before, view);
  if (main) cues.push({ name: main, at: 0 });
  let next = main ? (HEARD_MS[main] ?? 200) : 0;

  if ((main === "win" || main === "flourish") && view.result) {
    const mine = winnersOf(view.result).find((w) => w.winner === PLAYER_SEAT)?.score?.patterns ?? [];
    const rows = mine.flatMap((p, row) => (emblemOf(p.key) ? [row] : []));
    // Each with its line of the breakdown lighting up, whatever else is sounding.
    rows.forEach((row, step) => cues.push({ name: "pays", at: paysAt(row), step }));
    if (rows.length > 0) next = Math.max(next, paysAt(rows.at(-1)!) + 300);
  }

  const was = before.run;
  const run = view.run;
  if (was && run && was.id === run.id) {
    const then = (name: SoundName) => {
      cues.push({ name, at: next });
      next += APART_MS;
    };
    if (run.charm && run.charm !== was.charm) then("perk");
    if (run.upgrades.length > was.upgrades.length) then("buy");
    if (run.upgrades.length < was.upgrades.length) then("sell");
    if (run.rerollCost !== null && was.rerollCost !== null && run.rerollCost > was.rerollCost) then("reroll");
    if (runEnding(run) && !runEnding(was)) then(runEnding(run) === "won" ? "triumph" : "curtain");
    if (was.status !== run.status && perkAtShop(run)) then("shop");
    for (const { emblem } of effectsBetween(before, view, () => "")) then(SOUND_OF[emblem]);
    if (view.gameId !== before.gameId) {
      // Each as it comes on: the table shows them one after another from the moment the round is dealt.
      let at = 0;
      for (const arrival of arrivalsOf(run)) {
        cues.push({ name: arrival.boss ? "boss" : "rebuilt", at: at + 150 });
        at += arrivalMs(arrival);
      }
    } else if (wallIsLow(view) && !wallIsLow(before) && view.handNumber === before.handNumber) then("low");
  }
  return cues;
}
