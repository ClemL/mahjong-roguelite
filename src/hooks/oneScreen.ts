/**
 * Playing on one screen: a foldable or a tablet that is both the table and the
 * hand, at `/solo`. One page draws both from the player's own view, which
 * already carries everything the table shows. This is what the components it
 * shares with the two-device game ask, where having no other device matters.
 */
import { SEAT_HANDLE, TABLE_HANDLE } from "./device";

export const SOLO_PATH = "/solo";

/** Whether this screen is the whole game, with no tablet to look at and no phone to hold. */
export function alone(): boolean {
  return typeof window !== "undefined" && window.location.pathname === SOLO_PATH;
}

/**
 * Kept apart from the handles of a device that is only one of the two, so a
 * phone that has played alone can still sit down at a tablet and come back.
 */
export const SOLO_TABLE = `${TABLE_HANDLE}.solo`;
export const SOLO_SEAT = `${SEAT_HANDLE}.solo`;
