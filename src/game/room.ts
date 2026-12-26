/**
 * The table: one person, three computer seats, and the run they are playing.
 *
 * A room owns one `GameState` for the round in hand and the run it belongs to.
 * The tablet is the table and the phone holds the player's hand; there is no
 * third device. Everything here is pure: the HTTP layer loads a room, calls
 * into this module, and writes the result back, which keeps the run's rules
 * and the redaction testable without a network or a store.
 */
import {
  type ClaimOption,
  type GameState,
  type HandRecord,
  type HandResult,
  type LogEntry,
  type Phase,
  type TurnActions,
  advanceTurn,
  answerClaim,
  claimTurn,
  createGame,
  declareAddedKong,
  declareConcealedKong,
  declareSelfDraw,
  discard,
  liveTiles,
  nextHand,
  resolveClaims,
  turnActions,
} from "./engine";
import { needsTurnAdvance, stepAiTurn } from "./controller";
import { type Difficulty, strategyFor } from "./ai";
import type { Seat, Tile, TileCode } from "./tiles";
import type { Meld } from "./melds";
import type { RuleConfig } from "./rules";
import { createRng } from "./rng";
import { type GameStats, type PublicStats, addTurn, countPlays, emptyStats, publicStats, uncountTurn } from "./gameStats";
import { type Earned, newlyEarned } from "./achievements";
import {
  type Run,
  type RunView,
  abandonRun,
  createRound,
  newRun,
  nextRound,
  roundIsLost,
  runView,
  settleRound,
} from "./run";

/** The player's chair: first to deal in every round, which is what makes them East. */
export const PLAYER_SEAT: Seat = 0;

/** How well the computer plays. A run gets harder by asking for more, not by the opponents changing. */
export const OPPONENTS: Difficulty = "normal";

/** The least a claimed set is left on show before its owner plays on. */
export const CLAIM_BEAT_MS = 2_500;

/**
 * How long each computer turn takes, slowest first. A whole round of three
 * computer seats at the slowest pace is twelve seconds — long enough to watch
 * every tile land.
 */
export const SPEED_LEVELS = [
  { level: 1, label: "Very slow", turnMs: 4000 },
  { level: 2, label: "Slow", turnMs: 2500 },
  { level: 3, label: "Normal", turnMs: 1500 },
  { level: 4, label: "Fast", turnMs: 800 },
  { level: 5, label: "Very fast", turnMs: 400 },
] as const;

export type SpeedLevel = (typeof SPEED_LEVELS)[number]["level"];

/**
 * The tablet opens each hand on screen: the tiles are pushed out of the middle
 * into the four walls, then dealt from the wall — 13 tiles to every seat in
 * cubes of four — and the opening flowers are laid down one at a time. Play
 * holds until it has finished, so nobody's first move lands on top of it.
 */
export const WALL_BUILD_MS = 2400;
export const DEAL_STEP_MS = 300;
/** Sixteen stacks: three rounds of four tiles to each seat, then one each. */
export const DEAL_STACKS = 16;
/** How long one stack takes to reach its rack. */
export const DEAL_FLIGHT_MS = 850;
/** When the last stack of the deal lands, counted from the moment the hand is dealt. */
export const DEAL_MS = WALL_BUILD_MS + DEAL_STEP_MS * (DEAL_STACKS - 1) + DEAL_FLIGHT_MS;
export const FLOWER_STEP_MS = 700;

/** Who the computer plays as in each chair; the first is never used, since the player sits there. */
export const DEFAULT_NAMES = ["Calvin", "Louis", "Hanna", "Clem"] as const;

/** A computer seat goes by a name, so it reads as an opponent and not a slot. */
export function robotName(seat: Seat): string {
  return `Robot ${DEFAULT_NAMES[seat]}`;
}

/** What the player goes by when they typed nothing. */
export const DEFAULT_PLAYER_NAME = "Player";
export const NAME_LENGTH = 16;

export function playerName(typed: unknown): string {
  const name = typeof typed === "string" ? typed.replace(/\s+/g, " ").trim().slice(0, NAME_LENGTH).trim() : "";
  return name || DEFAULT_PLAYER_NAME;
}

/**
 * How long the player has to take back the tile they just threw. The table
 * waits it out before anyone draws or a claim is settled, which is why it is
 * held only when they have take back on.
 */
export const TAKE_BACK_MS = 5_000;

/**
 * Take back is one of the phone's assists, off unless the phone turns it on —
 * but always on for anyone sitting as Louis, whatever their assists say.
 */
export function alwaysTakesBack(name: string | null | undefined): boolean {
  return name?.trim().toLowerCase() === "louis";
}

export interface RoomSettings {
  speed: SpeedLevel;
  /** Quarter turns clockwise the table screen is drawn at. */
  rotation: 0 | 1 | 2 | 3;
  /** Whether the player may take back a discard in the moment after throwing it. */
  takeBack: boolean;
  /** Whether the player earns achievements, and sees them pop up. */
  achievements: boolean;
}

export const DEFAULT_ROOM_SETTINGS: RoomSettings = {
  speed: 3,
  rotation: 0,
  takeBack: true,
  achievements: true,
};

export function turnMs(speed: SpeedLevel): number {
  return SPEED_LEVELS.find((s) => s.level === speed)?.turnMs ?? 1500;
}

/** The one person at the table. */
export interface Player {
  name: string;
  /** Names the phone holding the seat; a handle carrying another is no longer the player. */
  device: string;
  /** Where this player's progress is kept. Never sent to either screen. */
  profile: string | null;
  /** Take back switched on among this person's assists, as their phone last said. */
  takeBack?: boolean;
}

/**
 * The table's appearance as the room carries it. Kept as plain strings here:
 * the appearance module owns which values are allowed, and the service checks
 * them before they are stored.
 */
export interface TableLook {
  theme: string;
  suits: string;
  tiles: string;
  body: string;
  backs: string;
}

/** Where this table's state is kept, as the tablet may be told: never an address or a token. */
export interface DbInfo {
  source: "start-redis" | "env" | "memory";
  label: string;
  expires: string | null;
}

export interface Room {
  id: string;
  /** Bumped on every mutation; clients poll against it. */
  version: number;
  createdAt: number;
  updatedAt: number;
  db: DbInfo;
  player: Player | null;
  /** Null until the first run is dealt. */
  run: Run | null;
  state: GameState;
  /** The player's answer to the discard on the table, once given. */
  claimAnswer: { discard: string; optionId: string | null } | null;
  rngSeed: number;
  rngCalls: number;
  settings: RoomSettings;
  /**
   * When the table last moved, which the computer's turns are paced from. It
   * is the time a move was due rather than when a poll happened to notice, so
   * a backlog plays out at the same pace however often the table is asked.
   */
  lastStepAt: number;
  /**
   * The newest discard, kept after the engine has moved on: the engine clears
   * its own copy the moment the next player draws, which with the computer
   * playing is before anyone could have seen it.
   */
  lastPlayed: { tile: Tile; from: Seat; hand: number } | null;
  /** When the table started waiting on the player's current move, and for which move. */
  acting: { key: string; since: number } | null;
  /** The tablet's felt, tile faces, body, backs and suit colours, which the phone takes on. */
  look: (TableLook & { id: number }) | null;
  /**
   * When this round was dealt, 0 before the first. Hand numbers start again at
   * 1 every round, so this is what tells one round's hand 1 from the last one's.
   */
  gameId: number;
  /** This round's turn times and claimed sets. */
  stats: GameStats;
  /** The achievements earned this run, oldest first. */
  achievements: Earned[];
  /**
   * A discard that can still be taken back: the table as it was before the
   * throw, kept here on the server and never sent to anyone.
   */
  takeBack: {
    tileId: string;
    until: number;
    before: GameState;
    lastStepAt: number;
    lastPlayed: Room["lastPlayed"];
  } | null;
  /** When the hand was paused, if it is. Nothing moves while it is set. */
  paused: { at: number } | null;
  /** Finished rounds the regular database has not taken yet; see the service. */
  unsaved: boolean;
}

/** Who is looking: the screen everyone can see, or the phone in the player's hand. */
export type Viewer = "table" | "player";

export interface PublicPlayer {
  seat: Seat;
  /** Concealed tiles are a count for everyone but their owner. */
  handCount: number;
  hand: Tile[];
  melds: Meld[];
  flowers: Tile[];
  discards: Tile[];
  /** Where a tile thrown into this pond was taken by someone else, and by whom: the table leaves a space. */
  taken: { at: number; by: Seat }[];
  /** The player's chair is `open` while no phone holds it. */
  occupant: { kind: "open" | "ai" | "human"; name: string | null };
}

export interface RoomView {
  roomId: string;
  version: number;
  viewer: Viewer;
  /** False until the first run is dealt. */
  started: boolean;
  /** A phone holds the player's seat. Without one nothing moves. */
  seated: boolean;
  run: RunView | null;
  phase: Phase;
  turn: Seat;
  dealer: Seat;
  roundWind: TileCode;
  handNumber: number;
  dealership: number;
  wallCount: number;
  lastDiscard: { tile: Tile; from: Seat } | null;
  drawnTileId: string | null;
  players: PublicPlayer[];
  scores: number[];
  result: HandResult | null;
  history: HandRecord[];
  log: LogEntry[];
  config: RuleConfig;
  /** The player's seat while they are being asked about the discard on the table. */
  awaitingClaimSeats: Seat[];
  claim: {
    options: ClaimOption[];
    /** Who has already declared a win on this tile, at a table that pays every winner. */
    declared: Seat[];
  } | null;
  actions: TurnActions | null;
  settings: RoomSettings;
  /** The newest discard this hand, still shown after the next player draws. */
  lastPlayed: { tile: Tile; from: Seat } | null;
  /**
   * How much longer the table screen is showing this hand's deal, in ms; 0
   * once it has finished or been skipped. The phone deals its own hand in time
   * with it.
   */
  openingLeft: number;
  /** How long the player has left to take back the tile they just threw, in ms; 0 when they cannot. */
  takeBackIn: number;
  paused: boolean;
  /**
   * Whether the table holds the player's throws for a take back, and what
   * their phone last said about the assist (null until it has said anything).
   */
  takeBack: { on: boolean; assist: boolean | null };
  /** The look the table is drawn with, for the phone to take on. */
  look: (TableLook & { id: number }) | null;
  /** Which round this is, for what a phone keeps per hand: hand numbers repeat from round to round. */
  gameId: number;
  stats: PublicStats;
  /** Achievements earned this run, oldest first; each device pops up the new ones. */
  achievements: Earned[];
  /** False while the last finished round could not be saved to the player's progress. */
  progressSaved: boolean;
  /** Where this table is kept, for the tablet only. */
  db: DbInfo | null;
}

const HIDDEN: TileCode = "back";

/** Why a request was refused, in words for the person who made it, and the status to send it with. */
export class RoomError extends Error {
  constructor(
    message: string,
    readonly status = 409,
  ) {
    super(message);
    this.name = "RoomError";
  }
}

export function newRoom(id: string, db: DbInfo, now: number, seed: number): Room {
  return {
    id,
    version: 1,
    createdAt: now,
    updatedAt: now,
    db,
    player: null,
    run: null,
    // Nothing is dealt until a phone is in the seat and somebody says so.
    state: createGame({ seed, humanSeat: PLAYER_SEAT, deal: false }),
    claimAnswer: null,
    rngSeed: (seed ^ 0x5bf03635) >>> 0,
    rngCalls: 0,
    settings: { ...DEFAULT_ROOM_SETTINGS },
    lastStepAt: now,
    lastPlayed: null,
    acting: null,
    look: null,
    gameId: 0,
    stats: emptyStats(),
    achievements: [],
    takeBack: null,
    paused: null,
    unsaved: false,
  };
}

/** Remember the discard on the table, if it is a new one. */
function notePlayed(room: Room): void {
  const thrown = room.state.lastDiscard;
  if (thrown && thrown.tile.id !== room.lastPlayed?.tile.id) {
    room.lastPlayed = { ...thrown, hand: room.state.handNumber };
  }
}

/** How long the felt takes to build the wall, deal this hand and lay down its opening flowers. */
export function dealShowMs(state: GameState): number {
  const flowers = state.players.reduce((n, p) => n + p.flowers.length, 0);
  return DEAL_MS + flowers * FLOWER_STEP_MS;
}

/** A hand has just been dealt: the clock starts once the table has shown it. */
function beginHand(room: Room, now: number): void {
  room.claimAnswer = null;
  room.takeBack = null;
  room.lastStepAt = now + dealShowMs(room.state);
}

/** Deal the round the run is on, from its first hand. */
function dealRound(room: Room, now: number): void {
  room.state = createRound(room.run!, PLAYER_SEAT);
  // Never the same as the round before, even dealt within the same millisecond.
  room.gameId = Math.max(now, room.gameId + 1);
  room.stats = emptyStats();
  room.lastPlayed = null;
  room.acting = null;
  room.paused = null;
  beginHand(room, now);
}

/** Start a run from round 1, dropping whatever run was over. */
export function startRun(room: Room, seed: number, now: number): void {
  if (!room.player) throw new RoomError("Scan the code with your phone to sit down first");
  if (room.run && (room.run.status === "playing" || room.run.status === "cleared")) {
    throw new RoomError("This run is still going. Give it up first to start another.");
  }
  room.run = newRun(seed, room.player.profile, now);
  room.achievements = [];
  dealRound(room, now);
}

/**
 * On to whatever comes next: the next hand, the round's summary once the deal
 * has gone all the way round, or the next round once one has been cleared.
 */
export function advance(room: Room, now: number): void {
  const { run, state } = room;
  if (!room.player) throw new RoomError("Scan the code with your phone to carry on");
  if (!run) throw new RoomError("Start a run first");
  if (state.phase === "handOver") {
    // An objective that can no longer be met ends the round where it stands:
    // there is nothing left to play it for.
    if (roundIsLost(run, PLAYER_SEAT, state, room.stats)) {
      room.state = { ...state, phase: "gameOver" };
    } else {
      room.state = nextHand(state);
    }
    if (room.state.phase === "gameOver") {
      settleRound(run, PLAYER_SEAT, room.state, room.stats, now);
      noteGame(room);
    } else {
      beginHand(room, now);
    }
    return;
  }
  if (state.phase === "gameOver" && run.status === "cleared") {
    nextRound(run);
    dealRound(room, now);
    return;
  }
  throw new RoomError(state.phase === "gameOver" ? "This run is over" : "The hand is still being played");
}

/** Give the run up where it stands. The rounds already cleared still count. */
export function giveUp(room: Room, now: number): void {
  if (!room.run || (room.run.status !== "playing" && room.run.status !== "cleared")) {
    throw new RoomError("There is no run to give up");
  }
  abandonRun(room.run, PLAYER_SEAT, room.state, room.stats, now);
  room.state = { ...room.state, phase: "gameOver" };
  room.claimAnswer = null;
  room.takeBack = null;
  room.paused = null;
}

/** Put the player in their seat. One phone at a time: a second is refused while the first holds it. */
export function sitDown(
  room: Room,
  input: { device: string; name?: unknown; profile: string | null },
  now: number,
): void {
  if (room.player) {
    throw new RoomError("Somebody is already playing. To change phones, press Change phone on the tablet first.");
  }
  room.player = { name: playerName(input.name), device: input.device, profile: input.profile };
  room.state.players[PLAYER_SEAT].isHuman = true;
  // Nothing moved while the seat was empty, so nothing is owed from that time.
  room.lastStepAt = Math.max(room.lastStepAt, now);
  room.acting = null;
}

/** Empty the seat: the player got up, or the tablet is letting another phone in. The hand waits as it is. */
export function standUp(room: Room): void {
  room.player = null;
  room.takeBack = null;
  room.acting = null;
}

/** No tile has been thrown yet this hand: the dealer's first turn. */
export function isOpeningTurn(state: GameState): boolean {
  return (
    state.phase === "action" &&
    state.turn === state.dealer &&
    state.players.every((p) => p.discards.length === 0 && p.melds.every((m) => m.concealed))
  );
}

/** The table is waiting on the player: for their answer to a discard, or for their turn. */
export function waitingOnPlayer(room: Room): boolean {
  if (!room.run) return false;
  const { state } = room;
  if (state.phase === "claiming") return askedPlayer(room);
  // A discard waiting to be passed on is not the next person's move yet.
  return state.phase === "action" && state.lastDiscard === null && state.turn === PLAYER_SEAT;
}

/** The discard is being put to the player, and they have not answered. */
function askedPlayer(room: Room): boolean {
  if (claimTurn(room.state)?.seat !== PLAYER_SEAT) return false;
  return room.claimAnswer?.discard !== room.state.lastDiscard?.tile.id;
}

/**
 * One move: every turn follows a logged move — a discard, a claim, a kong — so
 * the log's count tells one turn from the next.
 */
function actingKey(state: GameState): string {
  return `${state.handNumber}:${state.phase}:${state.logSeq}`;
}

/** Stamp the moment the table starts waiting on a new move; true when it has. */
function noteActing(room: Room, now: number): boolean {
  const key = waitingOnPlayer(room) ? actingKey(room.state) : null;
  if ((room.acting?.key ?? null) === key) return false;
  room.acting = key === null ? null : { key, since: now };
  return true;
}

/**
 * Time the player's move: from when the table started waiting on them — or the
 * deal, or a claimed tile crossing the table, finished — to now. Called before
 * the move, while the turn is still the one the stamp was taken for.
 */
function noteTurnTime(room: Room, endsTurn: boolean, now: number): void {
  const since = room.acting?.key === actingKey(room.state) ? room.acting.since : now;
  addTurn(room.stats, PLAYER_SEAT, now - Math.max(since, room.lastStepAt), endsTurn);
}

/** What the player can do from their phone, besides sitting down and moving the run on. */
export type PlayerAction =
  | { type: "discard"; tileId: string }
  | { type: "claim"; optionId: string | null }
  | { type: "kong"; kind: "concealed" | "added"; code: TileCode }
  | { type: "win" }
  | { type: "takeBack" }
  /** The phone saying which assists it has on. */
  | { type: "assist"; takeBack: boolean };

/** Play the player's move, or refuse it in words. */
export function play(room: Room, action: PlayerAction, now: number): void {
  if (action.type === "assist") {
    if (room.player) room.player.takeBack = action.takeBack === true;
    // Switched off mid-throw, the tile it was holding goes on its way.
    if (!takesBack(room)) room.takeBack = null;
    return;
  }
  if (!room.run) throw new RoomError("Nothing has been dealt yet");
  if (room.paused) throw new RoomError("The table is paused");

  if (action.type === "claim") {
    const turn = claimTurn(room.state);
    if (turn?.seat !== PLAYER_SEAT) throw new RoomError("There is nothing for you to claim");
    if (action.optionId && !turn.options.some((o) => o.id === action.optionId)) {
      throw new RoomError("That claim is not available");
    }
    room.claimAnswer = { discard: room.state.lastDiscard!.tile.id, optionId: action.optionId ?? null };
    room.lastStepAt = Math.max(room.lastStepAt, now);
    return;
  }
  if (action.type === "takeBack") return takeBackDiscard(room, now);

  if (room.state.turn !== PLAYER_SEAT || room.state.phase !== "action" || room.state.lastDiscard !== null) {
    throw new RoomError("It is not your turn");
  }
  const before = room.state;
  // Timed while the turn is still the one the table has been waiting on.
  noteTurnTime(room, action.type !== "kong", now);
  switch (action.type) {
    case "discard":
      room.state = discard(before, PLAYER_SEAT, action.tileId);
      noteDiscard(room, before, now);
      break;
    case "kong":
      room.state =
        action.kind === "concealed"
          ? declareConcealedKong(before, PLAYER_SEAT, action.code)
          : declareAddedKong(before, PLAYER_SEAT, action.code);
      break;
    case "win":
      room.state = declareSelfDraw(before, PLAYER_SEAT);
      break;
    default:
      throw new RoomError("That is not a move", 400);
  }
  // The computer's reply is paced from now.
  room.lastStepAt = now;
}

/**
 * Advance the table as far as it can go without the player: settle a claim once
 * it has been answered, pass the turn on, and play the computer's seats one at
 * a time at the table's pace. Moves that are not due yet wait for a later call —
 * every poll is one. True when anything moved.
 */
export function drain(room: Room, now: number): boolean {
  const moved = step(room, now);
  return noteGame(room) || moved;
}

/** Bring the round's counts up to date with what has been played, and award what it has earned. */
function noteGame(room: Room): boolean {
  if (!room.run) return false;
  countPlays(room.stats, room.state.log);
  if (!room.settings.achievements || !room.player) return false;
  const fresh = newlyEarned(room.state, room.stats, room.achievements, {
    seat: PLAYER_SEAT,
    name: room.player.name,
    round: room.run.round,
  });
  room.achievements = [...room.achievements, ...fresh];
  return fresh.length > 0;
}

/** Nothing moves on its own: no run, no player, a pause, or a hand already settled. */
function standsStill(room: Room): boolean {
  const { phase } = room.state;
  return !room.run || !room.player || room.paused !== null || phase === "handOver" || phase === "gameOver";
}

/**
 * When the table next moves without the player, 0 if it is waiting on them or
 * on nobody. A poll before then can be answered without loading the room.
 */
export function nextMoveAt(room: Room): number {
  if (standsStill(room)) return 0;
  if (room.takeBack && room.state.lastDiscard?.tile.id === room.takeBack.tileId) return room.takeBack.until;
  if (waitingOnPlayer(room)) return 0;
  return Math.max(1, room.lastStepAt + turnMs(room.settings.speed));
}

function step(room: Room, now: number): boolean {
  if (room.player) room.state.players[PLAYER_SEAT].isHuman = true;
  notePlayed(room);
  if (standsStill(room)) return false;
  const rng = createRng(room.rngSeed);
  for (let i = 0; i < room.rngCalls; i++) rng.next();

  let changed = false;
  const move = (next: GameState) => {
    room.state = next;
    notePlayed(room);
    changed = true;
  };
  const pace = turnMs(room.settings.speed);
  const strategy = strategyFor(OPPONENTS);

  for (let guard = 0; guard < 400; guard += 1) {
    const state = room.state;
    if (state.phase === "handOver" || state.phase === "gameOver") break;

    // Nobody draws and no claim is settled while the tile can still be taken
    // back; after that the table moves on as if it had been thrown then.
    const hold = room.takeBack;
    if (hold) {
      const live = state.lastDiscard?.tile.id === hold.tileId;
      if (live && now < hold.until) break;
      if (live) room.lastStepAt = Math.max(room.lastStepAt, hold.until);
      room.takeBack = null;
      changed = true;
    }

    if (state.phase === "claiming") {
      if (askedPlayer(room)) break;
      const turn = claimTurn(state);
      const taken = state.lastDiscard?.tile.id;
      if (!turn) {
        move(resolveClaims(state, []));
      } else if (turn.seat === PLAYER_SEAT) {
        move(answerClaim(state, turn.seat, room.claimAnswer?.optionId ?? null));
        // Spent: the same discard can come back to them, once a stronger claim has been passed.
        room.claimAnswer = null;
      } else {
        move(answerClaim(state, turn.seat, strategy.chooseClaim(state, turn.seat, turn.options, rng)?.id ?? null));
      }
      // A claim is a move of its own: the table shows the discard landing and
      // then crossing to its new set, so the claimant's next discard waits a
      // further beat rather than arriving on top of it — never less than the
      // table needs to show it, however fast the table is set.
      if (taken && room.state.players.some((p) => p.melds.some((m) => m.claimedTileId === taken))) {
        room.lastStepAt += Math.max(pace, CLAIM_BEAT_MS);
      }
      continue;
    }

    if (needsTurnAdvance(state)) {
      move(advanceTurn(state));
      continue;
    }
    if (state.turn === PLAYER_SEAT) break;

    // The computer's turn, at the table's pace.
    const due = room.lastStepAt + pace;
    if (now < due) break;
    const next = stepAiTurn(state, rng, strategy);
    if (next === state) break;
    move(next);
    room.lastStepAt = due;
  }

  if (noteActing(room, now)) changed = true;
  // Counted only when something was played, so a poll that finds nothing due writes nothing.
  if (changed) room.rngCalls += 1;
  return changed;
}

/** Opaque stand-ins for tiles the viewer is not entitled to see. */
function hiddenTiles(seat: number, count: number): Tile[] {
  return Array.from({ length: count }, (_, i) => ({ id: `hidden:${seat}:${i}`, code: HIDDEN }));
}

/**
 * How many of the hand's plays a phone is sent. It shows the last few and
 * reads the winning tile off the newest; the whole log, the table's for its
 * replay, was three quarters of every update a phone downloaded.
 */
export const PLAYS_SENT_TO_PHONES = 8;

function recentPlays(state: GameState): LogEntry[] {
  return state.log
    .filter((e) => e.play?.hand === state.handNumber && e.seat !== null)
    .slice(-PLAYS_SENT_TO_PHONES);
}

/**
 * The room as one of its two screens is allowed to see it. Concealed hands and
 * the wall never leave the server while a hand is live: the phone sees only its
 * own tiles, and the tablet — a screen everyone can see — sees none of them.
 * When the hand is over, every hand is shown.
 */
export function viewFor(room: Room, viewer: Viewer, now: number): RoomView {
  const { state } = room;
  const phone = viewer === "player";
  // Every clock a screen counts down reads as it stood when the table paused.
  const clock = room.paused?.at ?? now;
  // Once a hand is settled every hand goes face up, as at a real table. A run
  // given up mid-hand has no result, and shows nothing it was not showing.
  const settled = (state.phase === "handOver" || state.phase === "gameOver") && state.result !== null;
  const players: PublicPlayer[] = state.players.map((p) => ({
    seat: p.seat,
    handCount: p.hand.length,
    hand: settled || (phone && p.seat === PLAYER_SEAT) ? p.hand : hiddenTiles(p.seat, p.hand.length),
    melds: p.melds,
    flowers: p.flowers,
    discards: p.discards,
    taken: p.taken ?? [],
    occupant:
      p.seat !== PLAYER_SEAT
        ? { kind: "ai", name: robotName(p.seat) }
        : room.player
          ? { kind: "human", name: room.player.name }
          : { kind: "open", name: null },
  }));
  const asked = room.run !== null && state.phase === "claiming" && askedPlayer(room);

  return {
    roomId: room.id,
    version: room.version,
    viewer,
    started: room.run !== null,
    seated: room.player !== null,
    run: room.run ? runView(room.run, PLAYER_SEAT, state, room.stats) : null,
    phase: state.phase,
    turn: state.turn,
    dealer: state.dealer,
    roundWind: state.roundWind,
    handNumber: state.handNumber,
    dealership: state.dealership,
    // What can still be drawn: a dead wall left standing is not counted.
    wallCount: liveTiles(state),
    lastDiscard: state.lastDiscard,
    // Settled, every hand is face up: the drawn tile is the self-drawn winner, shown to all.
    drawnTileId: settled || (phone && state.turn === PLAYER_SEAT) ? state.drawnTileId : null,
    players,
    scores: state.scores,
    result: state.result,
    history: state.history,
    log: phone ? recentPlays(state) : state.log,
    config: state.config,
    awaitingClaimSeats: asked ? [PLAYER_SEAT] : [],
    claim: phone && asked ? { options: claimTurn(state)!.options, declared: state.claimedWins ?? [] } : null,
    actions: phone ? turnActions(state, PLAYER_SEAT) : null,
    settings: room.settings,
    lastPlayed:
      room.lastPlayed && room.lastPlayed.hand === state.handNumber
        ? { tile: room.lastPlayed.tile, from: room.lastPlayed.from }
        : null,
    openingLeft: room.run && isOpeningTurn(state) ? Math.max(0, room.lastStepAt - clock) : 0,
    takeBackIn: phone && takeBackRefusal(room, now) === null ? room.takeBack!.until - now : 0,
    paused: room.paused !== null,
    takeBack: { on: takesBack(room), assist: room.player?.takeBack ?? null },
    look: room.look,
    gameId: room.gameId,
    stats: publicStats(room.stats),
    achievements: room.achievements,
    progressSaved: !room.unsaved,
    db: phone ? null : room.db,
  };
}

/**
 * Whether the table holds the player's throws for a take back: the table
 * allows it, and they have it on among their assists or are Louis, who always
 * has it.
 */
function takesBack(room: Room): boolean {
  if (!room.settings.takeBack || !room.player) return false;
  return room.player.takeBack === true || alwaysTakesBack(room.player.name);
}

/** Stop the hand where it stands. Only a hand in play can be paused. */
export function pauseTable(room: Room, now: number): void {
  if (room.paused) throw new RoomError("The table is already paused");
  const { phase } = room.state;
  if (!room.run || (phase !== "action" && phase !== "claiming")) throw new RoomError("There is no hand in play to pause");
  room.paused = { at: now };
}

/** Pick the hand up where it was paused. Every clock moves on by however long the pause lasted. */
export function resumeTable(room: Room, now: number): void {
  if (!room.paused) return;
  const away = Math.max(0, now - room.paused.at);
  room.paused = null;
  room.lastStepAt += away;
  if (room.takeBack) {
    room.takeBack = { ...room.takeBack, until: room.takeBack.until + away, lastStepAt: room.takeBack.lastStepAt + away };
  }
  if (room.acting) room.acting = { ...room.acting, since: room.acting.since + away };
}

/** The deal has been skipped on the tablet: play starts now. */
export function skipOpening(room: Room, now: number): void {
  if (room.run && isOpeningTurn(room.state)) room.lastStepAt = Math.min(room.lastStepAt, room.paused?.at ?? now);
}

/**
 * Why the player cannot take their discard back right now, or null if they
 * can: their own tile, still the last thing to happen, and in time.
 */
export function takeBackRefusal(room: Room, now: number): string | null {
  const hold = room.takeBack;
  if (room.paused) return "The table is paused";
  if (!takesBack(room)) return "Take back is not on";
  if (!hold || room.state.lastDiscard?.tile.id !== hold.tileId) return "There is no discard of yours to take back";
  return now >= hold.until ? "Too late to take it back" : null;
}

/** Remember the player's discard for the moment it can be taken back. */
function noteDiscard(room: Room, before: GameState, now: number): void {
  const thrown = room.state.lastDiscard;
  room.takeBack =
    takesBack(room) && thrown?.from === PLAYER_SEAT
      ? { tileId: thrown.tile.id, until: now + TAKE_BACK_MS, before, lastStepAt: room.lastStepAt, lastPlayed: room.lastPlayed }
      : null;
}

/** Put the tile back in the hand and the table back as it was before it was thrown. */
function takeBackDiscard(room: Room, now: number): void {
  const refused = takeBackRefusal(room, now);
  if (refused) throw new RoomError(refused);
  const hold = room.takeBack!;
  // The turn is not over after all: it is counted again when the tile goes out.
  uncountTurn(room.stats, PLAYER_SEAT);
  room.state = hold.before;
  room.lastStepAt = hold.lastStepAt;
  room.lastPlayed = hold.lastPlayed;
  room.claimAnswer = null;
  room.takeBack = null;
}

export { HIDDEN as HIDDEN_TILE_CODE };
