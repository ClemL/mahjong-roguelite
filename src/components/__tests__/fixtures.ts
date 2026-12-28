import { vi } from "vitest";
import { claimTurn } from "@/game/engine";
import {
  PLAYER_SEAT,
  type Room,
  type RoomView,
  advance,
  chooseCharm,
  drain,
  newRoom,
  nextMoveAt,
  play,
  sitDown,
  skipOpening,
  startRun,
  viewFor,
} from "@/game/room";
import { OPPONENTS } from "@/game/opponents";
import { tableOf } from "@/game/story";
import type { RoomApi } from "@/hooks/useRoom";
import type { SoundToggle } from "@/hooks/useRoomSound";

/** Everyone at the first round of `dealt()`, the player first. */
export const NAMES = ["Kris", ...tableOf({ seed: 42, round: 1, rounds: [] }).map(({ sign }) => OPPONENTS[sign].name)];

export const MEMORY = { source: "memory", label: "memory", expires: null } as const;

/** A table nobody has sat down at. */
export function empty(seed = 42, now = Date.now()): Room {
  return newRoom("test-table", { ...MEMORY }, now, seed);
}

export function sit(room: Room, name = "Kris", now = Date.now()): void {
  sitDown(room, { device: "device-1", name, profile: "profile-secret" }, now);
}

/** Seated, with no run dealt yet. */
export function lobby(seed = 42): Room {
  const room = empty(seed);
  sit(room);
  return room;
}

/** Past the perks, with the one that changes nothing at the table, so a seed deals what it deals. */
export function begin(room: Room, now: number): void {
  room.run!.charms = ["envelope", "jewel", "redraw"];
  chooseCharm(room, "envelope");
  advance(room, now);
}

/** The first hand of a run, dealt and shown, with East — the player — to throw. */
export function dealt(seed = 42, now = Date.now()): Room {
  const room = empty(seed, now);
  sit(room, "Kris", now);
  startRun(room, seed, now);
  begin(room, now);
  skipOpening(room, now);
  drain(room, now);
  return room;
}

/** Play the computer's turns until the table waits on the player or the hand is over. Returns the time it got to. */
export function runOn(room: Room, now: number): number {
  let at = now;
  for (let guard = 0; guard < 500; guard += 1) {
    drain(room, at);
    const next = nextMoveAt(room);
    if (next === 0) return at;
    at = Math.max(at + 1, next);
  }
  throw new Error("the table never came back to the player");
}

/** Play a hand out for the player, throwing the drawn tile, passing on everything and letting every win stand. */
export function playOut(room: Room, now: number): number {
  let at = now;
  for (let guard = 0; guard < 500; guard += 1) {
    at = runOn(room, at);
    const { state } = room;
    if (state.phase === "handOver" || state.phase === "gameOver") return at;
    if (room.threat) play(room, { type: "threat", dismiss: false }, at);
    else if (state.phase === "claiming") play(room, { type: "claim", optionId: null }, at);
    else play(room, { type: "discard", tileId: state.drawnTileId ?? state.players[PLAYER_SEAT].hand[0].id }, at);
  }
  throw new Error("the hand never ended");
}

/** Play whole hands, moving on after each, until the round is settled. */
export function playRound(room: Room, now: number): number {
  let at = now;
  for (let guard = 0; guard < 60; guard += 1) {
    at = playOut(room, at);
    advance(room, at);
    if (room.state.phase === "gameOver") return at;
  }
  throw new Error("the round never ended");
}

/** The first hand in which a computer's throw leaves the player a claim to answer. */
export function claimable(): Room {
  for (let seed = 1; seed < 200; seed += 1) {
    const now = Date.now();
    const room = dealt(seed, now);
    play(room, { type: "discard", tileId: room.state.players[PLAYER_SEAT].hand[0].id }, now);
    runOn(room, now);
    if (claimTurn(room.state)?.seat === PLAYER_SEAT) return room;
  }
  throw new Error("no claimable deal in the first 200 seeds");
}

export function tableView(room: Room, now = Date.now()): RoomView {
  return viewFor(room, "table", now);
}

export function phoneView(room: Room, now = Date.now()): RoomView {
  return viewFor(room, "player", now);
}

export function fakeApi(view: RoomView | null, change: Partial<RoomApi> = {}): RoomApi {
  return {
    view,
    error: null,
    busy: false,
    ended: null,
    act: vi.fn(async () => {}),
    control: vi.fn(async () => true),
    leave: vi.fn(async () => {}),
    ...change,
  } as RoomApi;
}

export const sound: SoundToggle = {
  muted: false,
  setMuted: () => {},
  volume: { tiles: 50, effects: 50 },
  setVolume: () => {},
};

