import "server-only";

import { deflateRawSync, inflateRawSync } from "node:zlib";
import { type Room, nextMoveAt } from "@/game/room";
import { type RedisCreds, command } from "./redis";

/**
 * Where a table's state is kept: one key in the table's own database.
 *
 *   mahjong:table:<id>  "v<version>;d<nextMoveAt>;<deflated JSON of the room>"
 *
 * The version and the time the computer next moves sit in plain text in front,
 * so the poll both devices run every second or so can read them with a
 * GETRANGE of a few dozen bytes and stop there, which is nearly always. The
 * room behind them is deflated: late in a round it is tens of kilobytes of
 * JSON and about five packed. Writes are a compare-and-set on the version, in
 * Lua, because the REST API has no WATCH across calls.
 */
export interface Peek {
  version: number;
  dueAt: number;
}

export interface TableStore {
  /** Fails when the id is already taken. */
  create(room: Room): Promise<boolean>;
  peek(id: string): Promise<Peek | null>;
  load(id: string): Promise<Room | null>;
  /** Writes only if the stored version is still `expected`. */
  compareAndSet(room: Room, expected: number): Promise<boolean>;
}

/** A table is forgotten a day after its last move, whichever database it is in. */
export const TABLE_TTL_SECONDS = 24 * 60 * 60;

export const tableKey = (id: string) => `mahjong:table:${id}`;

const PREFIX = /^v(\d+);d(\d+);/;
/** Covers the longest prefix: two 15-digit numbers and their markers. */
const PEEK_BYTES = 40;

export function encodeRoom(room: Room): string {
  const packed = deflateRawSync(JSON.stringify(room)).toString("base64");
  return `v${room.version};d${Math.max(0, Math.floor(nextMoveAt(room)))};${packed}`;
}

export function decodeRoom(raw: string): Room {
  const prefix = PREFIX.exec(raw);
  if (!prefix) throw new Error("Not a stored table");
  return JSON.parse(inflateRawSync(Buffer.from(raw.slice(prefix[0].length), "base64")).toString("utf8")) as Room;
}

export function peekPrefix(raw: string): Peek | null {
  const prefix = PREFIX.exec(raw);
  return prefix ? { version: Number(prefix[1]), dueAt: Number(prefix[2]) } : null;
}

export const CAS_SCRIPT = `
local current = redis.call('GET', KEYS[1])
if current == false then return 0 end
local version = string.match(current, '^v(%d+);')
if version == nil or tonumber(version) ~= tonumber(ARGV[1]) then return 0 end
redis.call('SET', KEYS[1], ARGV[2], 'EX', tonumber(ARGV[3]))
return 1
`.trim();

export class RedisStore implements TableStore {
  constructor(private creds: RedisCreds) {}

  async create(room: Room): Promise<boolean> {
    return (await command(this.creds, ["SET", tableKey(room.id), encodeRoom(room), "NX", "EX", TABLE_TTL_SECONDS])) === "OK";
  }

  async peek(id: string): Promise<Peek | null> {
    const raw = await command(this.creds, ["GETRANGE", tableKey(id), 0, PEEK_BYTES - 1]);
    return typeof raw === "string" && raw ? peekPrefix(raw) : null;
  }

  async load(id: string): Promise<Room | null> {
    const raw = await command(this.creds, ["GET", tableKey(id)]);
    return typeof raw === "string" ? decodeRoom(raw) : null;
  }

  async compareAndSet(room: Room, expected: number): Promise<boolean> {
    const args = ["EVAL", CAS_SCRIPT, 1, tableKey(room.id), expected, encodeRoom(room), TABLE_TTL_SECONDS];
    return Number(await command(this.creds, args)) === 1;
  }
}

/**
 * Process memory, for local runs and the unit tests. On a deployment each
 * function instance would hold its own copy, so the service only falls back to
 * it outside production. Kept on globalThis because Next bundles each route
 * separately, and they must all see the same tables.
 */
export class MemoryStore implements TableStore {
  private get data(): Map<string, string> {
    const holder = globalThis as { __mahjongTables?: Map<string, string> };
    return (holder.__mahjongTables ??= new Map());
  }

  async create(room: Room): Promise<boolean> {
    if (this.data.has(room.id)) return false;
    this.data.set(room.id, encodeRoom(room));
    return true;
  }

  async peek(id: string): Promise<Peek | null> {
    const raw = this.data.get(id);
    return raw ? peekPrefix(raw) : null;
  }

  async load(id: string): Promise<Room | null> {
    const raw = this.data.get(id);
    return raw ? decodeRoom(raw) : null;
  }

  async compareAndSet(room: Room, expected: number): Promise<boolean> {
    const raw = this.data.get(room.id);
    if (!raw || peekPrefix(raw)?.version !== expected) return false;
    this.data.set(room.id, encodeRoom(room));
    return true;
  }
}
