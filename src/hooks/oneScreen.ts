/**
 * Playing on one screen: a foldable opened out, or a tablet, as both the table
 * and the hand. `/solo` holds the table's own page and the hand's own page, one
 * above the other, each in a frame. Every measurement either page makes is of
 * its own viewport, so each lays itself out in its half exactly as it would on
 * a device of that size, and what either may see is still settled by the server.
 *
 * This is what the two pages ask when being next to each other matters.
 */
import { SEAT_HANDLE, TABLE_HANDLE } from "./device";

export type Pane = "table" | "hand";
export const PANE_NAMES: Record<Pane, string> = { table: "mahjong-table", hand: "mahjong-hand" };

/** Which half of one screen this page is, or null for a device that is only the one thing. */
export function pane(): Pane | null {
  if (typeof window === "undefined" || window.parent === window) return null;
  return (Object.keys(PANE_NAMES) as Pane[]).find((p) => PANE_NAMES[p] === window.name) ?? null;
}

/**
 * Kept apart from the handles of a device that is only one of the two, so a
 * phone that has played alone can still sit down at a tablet and come back.
 */
export const SOLO_TABLE = `${TABLE_HANDLE}.solo`;
export const SOLO_SEAT = `${SEAT_HANDLE}.solo`;
export const tableKey = () => (pane() ? SOLO_TABLE : TABLE_HANDLE);
export const seatKey = () => (pane() ? SOLO_SEAT : SEAT_HANDLE);

/** The document the whole screen belongs to, which is the one to make full screen. */
export function screenDocument(): Document {
  return pane() ? window.parent.document : document;
}

/** What a half tells the page around it: its table is no good any more, so both halves need another. */
export interface EndedMessage {
  mahjong: "ended";
  reason: string;
}

export function tellEnded(reason: string): void {
  window.parent.postMessage({ mahjong: "ended", reason } satisfies EndedMessage, window.location.origin);
}

export function isEnded(data: unknown): data is EndedMessage {
  return typeof data === "object" && data !== null && (data as EndedMessage).mahjong === "ended" && typeof (data as EndedMessage).reason === "string";
}

/** Where one half says which version of the table it has, for the other to catch up at once rather than at its next poll. */
export const VERSIONS_CHANNEL = "hk-mahjong.solo-version";

/** Which half has the larger share of the screen. */
export type Split = "table" | "even" | "hand";
export const SPLITS: readonly Split[] = ["table", "even", "hand"];
export const SPLIT_KEY = "hk-mahjong.solo-split";
