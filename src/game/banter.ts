/**
 * What the opponents say, read off the table's view: a change between two
 * views for the chatter during a hand, and one settled view for the rest.
 *
 * The tablet and the phone poll apart and may each miss versions the other
 * saw, so nothing here is random: what is said about a log entry is decided by
 * the run and that entry's number, and both screens come to the same line.
 */
import type { LogEntry } from "./engine";
import { type Form, type Moment, OPPONENTS, type Sign } from "./opponents";
import type { RoomView } from "./room";
import { type Line, type Scene, sceneOf } from "./story";
import { type Seat, isHonor } from "./tiles";

export interface Remark {
  /** The same for the same words on both screens. */
  key: string;
  seat: Seat;
  sign: Sign;
  form?: Form;
  /** What it is about, or `story` for a line of the run's own. */
  moment: Moment | "story";
  text: string;
}

/** How often each is remarked on: enough to know who is there, not so much that it is noise. */
const CHANCE: Partial<Record<Moment, number>> = { claim: 0.65, playerClaim: 0.45, discard: 0.05 };

/** A number from 0 up to 1 that depends on nothing but the words given. */
function chance(...of: (string | number)[]): number {
  let h = 2166136261;
  for (const c of of.join(":")) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}

const RIVALS: Seat[] = [1, 2, 3];

function say(view: RoomView, seat: Seat, moment: Moment, about: string | number): Remark | null {
  const { sign, form } = view.players[seat].occupant;
  if (!sign || !view.run) return null;
  const key = `${view.run.id}:${view.run.round}:${moment}:${about}:${seat}`;
  const lines = OPPONENTS[sign].lines[moment];
  return { key, seat, sign, form, moment, text: lines[Math.floor(chance(key, "line") * lines.length)] };
}

/** One of them, for something none of them did. */
const anyone = (view: RoomView, about: string | number): Seat =>
  RIVALS[Math.floor(chance(view.run?.id ?? "", view.run?.round ?? 0, about, "who") * RIVALS.length)];

function aboutPlay(view: RoomView, entry: LogEntry): Remark | null {
  const { play, seat } = entry;
  if (!play || seat === null) return null;
  // How a hand ended is `handRemark`'s to talk about.
  if (play.kind === "win") return null;
  if (play.kind === "out") return entry.seat === null ? null : say(view, entry.seat, "out", entry.id);
  if (play.kind === "swap") return play.denied === undefined ? null : say(view, play.denied, "denied", entry.id);
  // A perk at work is told by the table, and a flower or a chow gone is not worth a word.
  if (play.kind === "trade" || play.kind === "flower" || play.kind === "redraw") return null;
  const theirs = seat !== 0;
  const moment: Moment | null =
    play.kind === "discard"
      ? theirs
        ? "discard"
        : null
      : !theirs
        ? "playerClaim"
        : play.kind === "kong"
          ? "kong"
          : "claim";
  if (!moment) return null;
  // An honor thrown is worth a word more often than another middle tile.
  const often = (CHANCE[moment] ?? 1) * (moment === "discard" && isHonor(play.tiles[0]) ? 2 : 1);
  if (chance(view.run?.id ?? "", view.run?.round ?? 0, entry.id, moment) >= often) return null;
  return say(view, theirs ? seat : anyone(view, entry.id), moment, entry.id);
}

/** Said during a hand, about what has happened since `before`: the newest thing worth it, or nothing. */
export function chatter(before: RoomView, view: RoomView): Remark | null {
  if (view.gameId !== before.gameId || view.handNumber !== before.handNumber) return null;
  const from = before.log.at(-1)?.id ?? 0;
  for (let i = view.log.length - 1; i >= 0 && view.log[i].id > from; i -= 1) {
    const said = aboutPlay(view, view.log[i]);
    if (said) return said;
  }
  return null;
}

/** Said over a finished hand: by its winner, or by whoever it was won from. */
export function handRemark(view: RoomView): Remark | null {
  const { result } = view;
  if (!result || view.phase !== "handOver") return null;
  const about = `hand${view.handNumber}`;
  if (result.type !== "win" || result.winner === null) return say(view, anyone(view, about), "washout", about);
  if (result.winner !== 0) return say(view, result.winner, result.from === 0 ? "winOffPlayer" : "win", about);
  return result.from !== null && result.from !== 0
    ? say(view, result.from, "playerWinOffMe", about)
    : say(view, anyone(view, about), "playerWin", about);
}

/** A line of the story, from whoever at the table has it. */
function tell(view: RoomView, { sign, text }: Line, about: string | number): Remark[] {
  const seat = RIVALS.find((s) => view.players[s].occupant.sign === sign);
  if (seat === undefined || !view.run) return [];
  const key = `${view.run.id}:${view.run.round}:story:${about}`;
  return [{ key, seat, sign, form: view.players[seat].occupant.form, moment: "story", text }];
}

const sceneNow = (view: RoomView): Scene | null => (view.run?.chapter ? sceneOf(view.run.chapter) : null);

/** The best placed of the three has the last word on the round, unless it was the last of a story. A run given up gets none. */
export function roundRemark(view: RoomView): Remark | null {
  const { run } = view;
  if (!run || view.phase !== "gameOver" || (run.status !== "cleared" && run.status !== "lost")) return null;
  const epilogue = run.status === "cleared" ? sceneNow(view)?.epilogue : undefined;
  const [ending] = epilogue ? tell(view, epilogue, "epilogue") : [];
  if (ending) return ending;
  const best = RIVALS.reduce((a, b) => (view.scores[b] > view.scores[a] ? b : a));
  return say(view, best, run.status === "cleared" ? "roundCleared" : "roundLost", "round");
}

/**
 * What is said as a round opens: the story's next scene, between the three of
 * them, or once it is told each introducing themselves in the order they play.
 */
export function openingLines(view: RoomView): Remark[] {
  const scene = sceneNow(view);
  if (scene) return scene.lines.flatMap((line, i) => tell(view, line, i));
  return RIVALS.flatMap((seat) => say(view, seat, "hello", "round") ?? []);
}

/** The round has been dealt and the player has yet to touch it. */
export function meeting(view: RoomView): boolean {
  return (
    view.run?.status === "playing" &&
    view.phase === "action" &&
    view.handNumber === 1 &&
    view.players.every((p) => p.discards.length === 0 && p.melds.length === 0)
  );
}
