import "server-only";

import { createHash, randomBytes } from "node:crypto";
import type { Past } from "@/game/achievements";
import { validAppearance } from "@/game/appearance";
import {
  type DbInfo,
  type PlayerAction,
  type Room,
  RoomError,
  type RoomView,
  SPEED_LEVELS,
  type SpeedLevel,
  advance,
  buy,
  chooseCharm,
  chooseTier,
  drain,
  giveUp,
  newRoom,
  pauseTable,
  play,
  playerName,
  rerollShop,
  resumeTable,
  sell,
  sitDown,
  skipOpening,
  standUp,
  startRun,
  viewFor,
} from "@/game/room";
import { summarize } from "@/game/run";
import { dailySeed, today } from "./daily";
import { progressIsKept, readPast, saveRun, validProfile } from "./progress";
import { provisionDatabase } from "./provision";
import { regularCreds, waitUntilReachable } from "./redis";
import { type DbRef, type Handle, open, seal } from "./seal";
import { MemoryStore, RedisStore, type TableStore } from "./store";

export { RoomError };

const token = (bytes: number) => randomBytes(bytes).toString("base64url");
const newSeed = () => randomBytes(4).readUInt32LE(0);

function storeFor(ref: DbRef): TableStore {
  return "m" in ref ? new MemoryStore() : new RedisStore({ url: ref.u, token: ref.t });
}

export type StoreMode = "start-redis" | "env" | "memory";

/** MAHJONG_STORE picks where tables are kept: `start-redis` unless it says otherwise. */
export function storeMode(): StoreMode {
  const mode = process.env.MAHJONG_STORE;
  return mode === "env" || mode === "memory" ? mode : "start-redis";
}

/** Process memory is a trap on a deployment, where every function instance has its own. */
function memoryAllowed(): boolean {
  return process.env.NODE_ENV !== "production" || process.env.MAHJONG_STORE === "memory";
}

/** Tells one database from another in a log or on the tablet, without naming either. */
function fingerprint(value: string): string {
  return createHash("sha256").update(value).digest("hex").slice(0, 8);
}

/**
 * Finds the new table a home: a database of its own from start-redis, or — if
 * that cannot be reached — the deployment's regular one, or, on a laptop, this
 * process's memory.
 */
async function newDatabase(): Promise<{ ref: DbRef; info: DbInfo }> {
  const mode = storeMode();
  if (mode === "start-redis") {
    try {
      const db = await provisionDatabase();
      await waitUntilReachable(db);
      return {
        ref: { u: db.url, t: db.token },
        info: { source: "start-redis", label: fingerprint(db.id), expires: db.expires },
      };
    } catch (error) {
      console.error(`[runs] could not get a database from start-redis: ${error instanceof Error ? error.message : error}`);
    }
  }
  const creds = mode === "memory" ? null : regularCreds();
  if (creds) {
    return {
      ref: { u: creds.url, t: creds.token },
      info: { source: "env", label: fingerprint(creds.url), expires: null },
    };
  }
  if (memoryAllowed()) return { ref: { m: 1 }, info: { source: "memory", label: "local", expires: null } };
  throw new RoomError("Could not get a database for the table. Try again in a minute.", 503);
}

async function load(store: TableStore, id: string): Promise<Room> {
  const room = await store.load(id);
  if (!room) throw new RoomError("This table has expired. Set up a new one on the tablet.", 410);
  return room;
}

/** Checks the phone still holds the seat, and says why when it does not. */
function checkSeat(room: Room, handle: Handle): void {
  if (handle.k !== "p" || room.player?.device === handle.n) return;
  throw new RoomError(
    room.player
      ? "Another phone has taken the seat."
      : "The tablet freed the seat. Scan its code to sit down again.",
    403,
  );
}

/** What the table's progress would be saved as, and under whom; null while there is nothing to keep. */
function savedAs(room: Room): string | null {
  return room.run && room.run.profile ? JSON.stringify(summaryOf(room)) : null;
}

function summaryOf(room: Room) {
  return summarize(room.run!, room.achievements.map((a) => a.id));
}

/** Write the run to its player's progress, and have the table remember whether that worked. It never throws. */
async function save(room: Room): Promise<void> {
  room.unsaved = !(await saveRun(room.run!.profile!, summaryOf(room)).then(
    () => true,
    (error) => {
      console.error(`[runs] progress not saved: ${error instanceof Error ? error.message : error}`);
      return false;
    },
  ));
}

/**
 * What the seated player brings to a run about to start: undefined for one who
 * keeps no record, null when it cannot be read. The run starts all the same,
 * without what it would have been given, and says so.
 */
async function pastFor(room: Room): Promise<Past | null | undefined> {
  const profile = room.player?.profile;
  if (!profile) return undefined;
  // The last run's final chance: the new one is about to take its place.
  if (room.unsaved && room.run?.profile) await save(room);
  return readPast(profile).catch((error) => {
    console.error(`[runs] progress not read: ${error instanceof Error ? error.message : error}`);
    return null;
  });
}

/**
 * Apply a change and write it back, starting again from fresh state if the
 * other device's write landed first.
 *
 * Progress is saved before the table is: saving the same run twice is
 * harmless, and this way the table itself remembers whether it worked. A save
 * that fails never fails the move; it is tried again with the next change that
 * is worth keeping, or whenever the run is moved on.
 */
async function mutate(
  handle: Handle,
  apply: (room: Room, now: number, past?: Past | null) => void,
  { settles = false, starts = false, attempts = 5 } = {},
): Promise<{ room: Room; now: number }> {
  const store = storeFor(handle.d);
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    const room = await load(store, handle.g);
    checkSeat(room, handle);
    const expected = room.version;
    const past = starts ? await pastFor(room) : undefined;
    // After the read, or the deal would be a moment old before anybody saw it.
    const now = Date.now();
    const before = savedAs(room);
    apply(room, now, past);
    drain(room, now);
    const after = savedAs(room);
    if (after !== null && (after !== before || (settles && room.unsaved))) await save(room);
    room.version = expected + 1;
    room.updatedAt = now;
    if (await store.compareAndSet(room, expected)) return { room, now };
  }
  throw new RoomError("The table changed while you were acting. Try again.");
}

function requireHandle<K extends Handle["k"]>(sealed: string | null, ...kinds: K[]): Extract<Handle, { k: K }> {
  const handle = open(sealed);
  if (!handle || !(kinds as string[]).includes(handle.k)) {
    throw new RoomError("That code is not good here any more. Set up a new table on the tablet.", 401);
  }
  return handle as Extract<Handle, { k: K }>;
}

/** A view with what only the tablet is given: the ticket its QR code carries. */
export type DeviceView = RoomView & { ticket: string | null; progressKept: boolean };

function viewOf(room: Room, handle: Handle, now: number): DeviceView {
  const table = handle.k === "h";
  return {
    ...viewFor(room, table ? "table" : "player", now),
    ticket: table ? seal({ k: "t", g: room.id, d: handle.d }) : null,
    progressKept: progressIsKept(),
  };
}

/** The look a tablet sent, with anything unknown put right; `id` tells one look from the next. */
function setLook(room: Room, look: unknown, now: number): void {
  if (typeof look !== "object" || look === null) return;
  room.look = { ...validAppearance(look as Record<string, unknown>), id: now };
}

/** A tablet setting up a table: its own database, and the handle to it. */
export async function createTable(input: { look?: unknown }): Promise<{ handle: string; view: DeviceView }> {
  const { ref, info } = await newDatabase();
  const now = Date.now();
  const room = newRoom(token(6), info, now, newSeed());
  setLook(room, input.look, now);
  if (!(await storeFor(ref).create(room))) throw new RoomError("Could not set up the table. Try again.", 503);
  const handle: Handle = { k: "h", g: room.id, d: ref };
  return { handle: seal(handle), view: viewOf(room, handle, now) };
}

export type PollResult = DeviceView | { version: number; unchanged: true };

/**
 * The poll. When the caller already holds the latest version and no computer
 * move has come due, the answer is one short read. Otherwise the table is
 * loaded, any moves now due are played, and the result written back.
 */
export async function readTable(sealed: string | null, since?: number): Promise<PollResult> {
  const handle = requireHandle(sealed, "h", "p");
  const store = storeFor(handle.d);
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const now = Date.now();
    const peek = await store.peek(handle.g);
    if (!peek) throw new RoomError("This table has expired. Set up a new one on the tablet.", 410);
    const due = peek.dueAt > 0 && now >= peek.dueAt;
    if (since === peek.version && !due) return { version: peek.version, unchanged: true };
    const room = await load(store, handle.g);
    checkSeat(room, handle);
    const expected = room.version;
    const before = savedAs(room);
    if (!drain(room, now)) return viewOf(room, handle, now);
    // An achievement can be earned on a poll: a flower drawn, say.
    if (savedAs(room) !== before) await save(room);
    room.version = expected + 1;
    room.updatedAt = now;
    // Losing this race is fine: whoever won played the same moves, so read theirs.
    if (await store.compareAndSet(room, expected)) return viewOf(room, handle, now);
  }
  throw new RoomError("The table is busy. Trying again.", 409);
}

/**
 * The phone that scanned the tablet's code sits down, and gets a handle of its
 * own. A phone already in the seat that scans it again — a closed tab, a second
 * look at the tablet — says so with `current`, and simply carries on.
 */
export async function joinTable(
  ticket: string | null,
  input: { name?: unknown; profile?: unknown; current?: unknown },
): Promise<{ handle: string; view: DeviceView }> {
  const scanned = requireHandle(ticket, "t");
  const held = typeof input.current === "string" ? open(input.current) : null;
  if (held?.k === "p" && held.g === scanned.g) {
    const room = await load(storeFor(scanned.d), scanned.g);
    if (room.player?.device === held.n) return { handle: seal(held), view: viewOf(room, held, Date.now()) };
  }
  const mine: Handle = { k: "p", g: scanned.g, d: scanned.d, n: token(9) };
  const { room, now } = await mutate(scanned, (r, at) =>
    sitDown(r, { device: mine.n, name: input.name, profile: validProfile(input.profile) }, at),
  );
  return { handle: seal(mine), view: viewOf(room, mine, now) };
}

/** Moving the run along, which either device may do. */
export type RunCommand =
  /** Deal a new run, once the last one is over: today's daily run, if it says so. */
  | { type: "start"; daily?: boolean }
  /** The next hand, the round's summary, or the next round, whichever comes next. */
  | { type: "advance" }
  | { type: "giveUp" };

function command(room: Room, wanted: RunCommand, now: number, past?: Past | null): void {
  switch (wanted.type) {
    case "start": {
      if (wanted.daily !== true) return startRun(room, newSeed(), now, past);
      const day = today(now);
      return startRun(room, dailySeed(day), now, past, day);
    }
    case "advance":
      return advance(room, now);
    case "giveUp":
      return giveUp(room, now);
  }
}

const RUN_COMMANDS = ["start", "advance", "giveUp"];

function isRunCommand(value: { type?: unknown }): value is RunCommand {
  return RUN_COMMANDS.includes(value.type as string);
}

/** Spending the purse between rounds, or choosing a perk and a tier before the first, which either device may do too. */
export type ShopCommand =
  | { type: "buy"; upgrade: string }
  | { type: "sell"; upgrade: string }
  | { type: "reroll" }
  | { type: "charm"; charm: string }
  | { type: "tier"; tier: number };

const SHOP_COMMANDS = ["buy", "sell", "reroll", "charm", "tier"];

function isShopCommand(value: { type?: unknown }): value is ShopCommand {
  return SHOP_COMMANDS.includes(value.type as string);
}

function atShop(room: Room, wanted: ShopCommand): void {
  switch (wanted.type) {
    case "buy":
      return buy(room, wanted.upgrade);
    case "sell":
      return sell(room, wanted.upgrade);
    case "reroll":
      return rerollShop(room);
    case "charm":
      return chooseCharm(room, wanted.charm);
    case "tier":
      return chooseTier(room, wanted.tier);
  }
}

export type PhoneAction = PlayerAction | RunCommand | ShopCommand | { type: "rename"; name: string } | { type: "leave" };

export async function act(sealed: string | null, action: PhoneAction): Promise<DeviceView | null> {
  const handle = requireHandle(sealed, "p");
  const { room, now } = await mutate(
    handle,
    (r, at, past) => {
      if (isRunCommand(action)) return command(r, action, at, past);
      if (isShopCommand(action)) return atShop(r, action);
      if (action.type === "leave") return standUp(r);
      if (action.type === "rename") {
        r.player!.name = playerName(action.name);
        return;
      }
      play(r, action, at);
    },
    { settles: isRunCommand(action), starts: action.type === "start" },
  );
  return action.type === "leave" ? null : viewOf(room, handle, now);
}

export type TableCommand =
  | RunCommand
  | ShopCommand
  | { type: "look"; look: unknown }
  | { type: "speed"; value: number }
  | { type: "takeBack"; value: boolean }
  | { type: "achievements"; value: boolean }
  | { type: "rotate" }
  | { type: "skipOpening" }
  | { type: "pause" }
  | { type: "resume" }
  /** Free the seat so another phone can scan in and pick up the same hand. */
  | { type: "changePhone" };

export async function control(sealed: string | null, wanted: TableCommand): Promise<DeviceView> {
  const handle = requireHandle(sealed, "h");
  const { room, now } = await mutate(
    handle,
    (r, at, past) => {
      if (isRunCommand(wanted)) return command(r, wanted, at, past);
      if (isShopCommand(wanted)) return atShop(r, wanted);
      switch (wanted.type) {
        case "look":
          return setLook(r, wanted.look, at);
        case "speed": {
          if (!SPEED_LEVELS.some((s) => s.level === wanted.value)) throw new RoomError("No such speed", 400);
          r.settings.speed = wanted.value as SpeedLevel;
          return;
        }
        case "takeBack":
          r.settings.takeBack = wanted.value === true;
          return;
        case "achievements":
          r.settings.achievements = wanted.value === true;
          return;
        case "rotate":
          r.settings.rotation = ((r.settings.rotation + 1) % 4) as Room["settings"]["rotation"];
          return;
        case "skipOpening":
          return skipOpening(r, at);
        case "pause":
          return pauseTable(r, at);
        case "resume":
          return resumeTable(r, at);
        case "changePhone":
          return standUp(r);
        default:
          throw new RoomError("Unknown command", 400);
      }
    },
    { settles: isRunCommand(wanted), starts: wanted.type === "start" },
  );
  return viewOf(room, handle, now);
}
