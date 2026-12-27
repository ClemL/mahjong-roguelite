/**
 * What this browser remembers between visits: the table it is, the seat it
 * holds, and who plays on it. Handles are sealed by the server, so nothing
 * here says where a game is kept.
 */

/** The tablet's handle to the table it set up. */
export const TABLE_HANDLE = "hk-mahjong.run-table";
/** The phone's handle to the seat it sat down in. */
export const SEAT_HANDLE = "hk-mahjong.run-seat";
/** The name last played under, offered again next time. */
export const PLAYER_NAME = "hk-mahjong.player-name";
/** Whose progress this phone adds to. A random id, so it names nobody. */
const PROFILE = "hk-mahjong.profile";

export function recall(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    // Storage blocked: every visit is the first.
    return null;
  }
}

export function remember(key: string, value: string | null): void {
  try {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, value);
  } catch {
    // Kept in memory by whoever holds it, for this visit only.
  }
}

/** A version 4 UUID. `crypto.randomUUID` is missing on a plain http address, which is how a laptop serves a phone. */
function uuid(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

let unsaved: string | null = null;

/** Whether anybody has played on this device. Asking makes nobody up, so a tablet that is only ever the table stays nobody. */
export function hasProfile(): boolean {
  return (recall(PROFILE) ?? unsaved) !== null;
}

/** This phone's player, made up the first time it is asked for. */
export function profileId(): string {
  const stored = recall(PROFILE) ?? unsaved;
  if (stored) return stored;
  unsaved = uuid();
  remember(PROFILE, unsaved);
  return unsaved;
}
