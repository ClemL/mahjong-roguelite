/**
 * Hong Kong mahjong game engine.
 *
 * The engine is a pure state machine: every exported mutator takes a GameState
 * and returns a new one, so the React layer can keep history and the tests can
 * drive full hands without a UI.
 */
import {
  DRAGONS,
  SEAT_NAMES,
  type Seat,
  type Tile,
  type TileCode,
  WINDS,
  buildTileSet,
  flowerOwner,
  isFlower,
  nextSeat,
  SEATS,
  windName,
  windPosition,
  sortTiles,
  tileName,
} from "./tiles";
import { type Meld, chowPartners, removeTiles, takeTiles } from "./melds";
import { analyzeShape, waitingTiles } from "./winning";
import { thrownBy } from "./waits";
import { type PatternHit, type ScoreResult, type WinContext, faanValue, scoreHand } from "./scoring";
import type { WonHand } from "./tryOn";
import {
  DEFAULT_RULES,
  type RuleConfig,
  deadWallOf,
  describeRounds,
  flowersInPlay,
  halfShare,
  liabilityInPlay,
  minFaanFor,
  multipleWinnersInPlay,
  othersPayHalfInPlay,
  playOutWallInPlay,
  sacredDiscardInPlay,
  sevenPairsInPlay,
  roundsInGame,
} from "./rules";
import { bossHas, bossValue, gemsToDismiss } from "./bosses";
import type { CharmId } from "./charms";
import { type Rng, createRng, shuffle } from "./rng";
import type { UpgradeId } from "./upgrades";

export type Phase = "action" | "claiming" | "handOver" | "gameOver";

export interface PlayerState {
  seat: Seat;
  hand: Tile[];
  melds: Meld[];
  flowers: Tile[];
  discards: Tile[];
  /**
   * Where tiles thrown into this pond were taken by someone else: `at` is how
   * many of the pond's discards lay before the tile, `by` who took it. The
   * table leaves a space there, so the pond still reads in the order thrown.
   */
  taken?: { at: number; by: Seat }[];
  isHuman: boolean;
  /** Knocked out when the wall ran out: no tiles and no turns until the next hand. */
  out?: boolean;
}

export interface ClaimOption {
  id: string;
  type: "chow" | "pung" | "kong" | "win";
  /** Tiles from the claimer's own hand that complete the meld. */
  tileIds: string[];
  /** Codes of the resulting meld, for display. */
  codes: TileCode[];
  /** What a win would score, so the claimant can see why before taking it. */
  score?: ScoreResult;
}

export interface PendingClaim {
  seat: Seat;
  options: ClaimOption[];
}

export interface HandResult {
  type: "win" | "washout";
  winner: Seat | null;
  /** Discarder, or null for a self-drawn win. */
  from: Seat | null;
  score: ScoreResult | null;
  /** Point delta applied to each seat. */
  payments: number[];
  dealerKeeps: boolean;
  /** Who paid a self-drawn win alone under 包, if anyone. */
  liable?: Seat | null;
  /**
   * The other players who won on the same discard, at a table that pays every
   * winner (雙響, 三響); `winner` is the first after the discarder.
   */
  others?: { winner: Seat; score: ScoreResult }[];
}

/** One completed hand, kept for the score history and end-of-round summary. */
export interface HandRecord {
  handNumber: number;
  roundWind: TileCode;
  dealer: Seat;
  type: "win" | "washout";
  winner: Seat | null;
  from: Seat | null;
  faan: number | null;
  value: number | null;
  payments: number[];
  /** Cumulative scores once this hand was settled. */
  scores: number[];
  /** The win's biggest pattern, to name the hand by. Absent from hands recorded before it was kept. */
  pattern?: { name: string; chinese: string } | null;
  /** The other players who won on the same discard, at a table that pays every winner. */
  alsoWon?: { winner: Seat; faan: number; value: number }[];
  /** Never played: won for having met every objective before it. */
  outright?: boolean;
}

/** A move worth showing in a play log, with the tiles it involved. */
export interface PlayNote {
  /**
   * `swap` is a win turned away with a gem, `trade` a chow exchanged for
   * another player's set, and `flower` a bonus tile that a perk brought. `out`
   * is a player knocked out when the wall ran out, and `redraw` a tile sent
   * back unseen for another.
   */
  kind: "discard" | "chow" | "pung" | "kong" | "win" | "swap" | "trade" | "flower" | "out" | "redraw";
  /**
   * The discard, the completed set, the winning tile, the set or flower that
   * changed hands, or the tile swapped away and what lies in the pond instead.
   */
  tiles: TileCode[];
  hand: number;
  /** Whose discard a claim or a win took, whose pond a swap changed, or who a set or flower came from. */
  from?: Seat;
  /** Whose win a swap turned away. */
  denied?: Seat;
  /** The set given for the one a trade brought. */
  given?: TileCode[];
}

export interface LogEntry {
  id: number;
  seat: Seat | null;
  text: string;
  play?: PlayNote;
}

/** The player's perk at the table. */
export interface CharmState {
  id: CharmId;
  /** Spent for this hand, for one that works once a hand. */
  used: boolean;
  /** Which of the player's sets may be traded: the chow they just made, until they discard. */
  trading: number | null;
  /** The player's last discard, while a second like it would steal a flower. */
  thrown: TileCode | null;
}

export interface GameState {
  config: RuleConfig;
  /** What the player has bought on their run. The computer seats never have any. */
  upgrades: UpgradeId[];
  /** The perk the player chose for their run, and how it stands this hand. Missing from a table saved before there were any. */
  charm?: CharmState | null;
  rngSeed: number;
  players: PlayerState[];
  wall: Tile[];
  /** What a mini wall leaves out of the hand. Nobody is told what is in it. Missing where there is none. */
  aside?: Tile[];
  dealer: Seat;
  roundWind: TileCode;
  /** Dealerships completed in this round, 0–3. */
  dealership: number;
  handNumber: number;
  turn: Seat;
  phase: Phase;
  /** Tile most recently drawn by the turn player, if any. */
  drawnTileId: string | null;
  /** True when that draw was a kong replacement (槓上開花 eligibility). */
  drawWasReplacement: boolean;
  /** True once the wall has been emptied — enables 海底 / 河底. */
  lastTileInPlay: boolean;
  lastDiscard: { tile: Tile; from: Seat } | null;
  pendingClaims: PendingClaim[];
  /** Set while an added kong is exposed to being robbed. */
  robbingKongTile: Tile | null;
  /**
   * Who has declared a win on the discard while others who could also win on
   * it are still being asked, at a table that pays every winner.
   */
  claimedWins?: Seat[];
  scores: number[];
  result: HandResult | null;
  /** Completed hands, oldest first. */
  history: HandRecord[];
  /** The player's wins as they were laid down, for the shop to try upgrades on. Missing from a table saved before they were kept. */
  won?: Omit<WonHand, "round">[];
  log: LogEntry[];
  logSeq: number;
}

export interface GameOptions {
  seed?: number;
  config?: RuleConfig;
  /** Upgrades the player brings to it. None unless given. */
  upgrades?: readonly UpgradeId[];
  /** The perk the player brings to it. None unless given. */
  charm?: CharmId | null;
  /** Seat controlled by the player. Defaults to East. */
  humanSeat?: Seat;
  /** The wind the game opens in. Defaults to East. */
  roundWind?: TileCode;
  /**
   * Deal the first hand straight away. A table opens undealt and
   * waits in its lobby until everyone has sat down, so it passes `false`.
   */
  deal?: boolean;
}

// ---------------------------------------------------------------------------
// Internal helpers
// ---------------------------------------------------------------------------

function clone(state: GameState): GameState {
  return structuredClone(state);
}

function log(
  state: GameState,
  seat: Seat | null,
  text: string,
  play?: Omit<PlayNote, "hand">,
): void {
  state.logSeq += 1;
  state.log.push(
    play
      ? { id: state.logSeq, seat, text, play: { ...play, hand: state.handNumber } }
      : { id: state.logSeq, seat, text },
  );
  if (state.log.length > 200) state.log.splice(0, state.log.length - 200);
}

function player(state: GameState, seat: Seat): PlayerState {
  return state.players[seat];
}

function sortHand(p: PlayerState): void {
  p.hand = sortTiles(p.hand);
}

/**
 * Tiles that can still be drawn: the whole wall, or all but the dead wall
 * when the table keeps one back. A replacement taken from the back counts
 * against it too, as though the dead wall were topped up from the live end.
 */
export function liveTiles(state: Pick<GameState, "wall" | "config">): number {
  return Math.max(0, state.wall.length - deadWallOf(state.config));
}

/** Draw from the front of the live wall. */
function drawFront(state: GameState): Tile | null {
  if (liveTiles(state) === 0) return null;
  const tile = state.wall.shift() ?? null;
  if (liveTiles(state) === 0) state.lastTileInPlay = true;
  return tile;
}

/** Draw a kong replacement from the back of the wall. */
function drawBack(state: GameState): Tile | null {
  if (liveTiles(state) === 0) return null;
  const tile = state.wall.pop() ?? null;
  if (liveTiles(state) === 0) state.lastTileInPlay = true;
  return tile;
}

/**
 * Reveal any bonus tiles in a player's hand, replacing each from the back of
 * the wall. Returns false if the wall ran out mid-replacement.
 */
function replaceFlowers(state: GameState, seat: Seat): boolean {
  const p = player(state, seat);
  for (;;) {
    const flower = p.hand.find((t) => isFlower(t.code));
    if (!flower) return true;
    p.hand = p.hand.filter((t) => t.id !== flower.id);
    p.flowers.push(flower);
    log(state, seat, `${windName(seat, state.dealer)} reveals ${tileName(flower.code)}`);
    const replacement = drawBack(state) ?? (knockOut(state) && !p.out ? drawBack(state) : null);
    if (!replacement) return false;
    p.hand.push(replacement);
  }
}

/** Everything a player has face up in front of them: sets and flowers. What they threw is the table's. */
function faceUp(p: Pick<PlayerState, "melds" | "flowers">): number {
  return p.flowers.length + p.melds.reduce((n, m) => n + m.tiles.length, 0);
}

/**
 * Whoever would be knocked out if the wall ran out now: the computer player
 * with the most face up, or every one of them level at the top.
 */
export function atRisk(
  players: readonly Pick<PlayerState, "seat" | "out" | "melds" | "flowers">[],
  player: Seat,
  config: Pick<RuleConfig, "boss">,
): Seat[] {
  const sitting = players.filter((p) => !p.out && p.seat !== player && !bossHas(config, p.seat, "crown"));
  const most = Math.max(0, ...sitting.map(faceUp));
  return sitting.filter((p) => faceUp(p) === most).map((p) => p.seat);
}

/** The next seat round the table that is still in the hand. */
function nextPlaying(state: GameState, seat: Seat): Seat {
  return ([1, 2, 3] as const).map((step) => nextSeat(seat, step)).find((s) => !player(state, s).out) ?? seat;
}

/**
 * The wall is spent: the computer player with the most face up leaves the hand,
 * and all they held goes back into it. On a tie it is whoever would have played
 * first. False once there is nobody left to go, and the hand is a washout.
 */
function knockOut(state: GameState): boolean {
  while (liveTiles(state) === 0) {
    const playing = state.players.filter((p) => !p.out);
    const order = (p: PlayerState) => nextSeat(p.seat, -state.turn - 1);
    const [gone] = playing.filter((p) => !p.isHuman && !bossHas(state.config, p.seat, "crown")).sort((a, b) => faceUp(b) - faceUp(a) || order(a) - order(b));
    if (!gone || playing.length === 1) return false;
    const shown = faceUp(gone);
    const rng = createRng((state.rngSeed ^ Math.imul(state.logSeq + 1, 0x9e3779b9)) >>> 0);
    state.wall = shuffle([...state.wall, ...gone.hand, ...gone.melds.flatMap((m) => m.tiles), ...gone.flowers], rng);
    gone.hand = [];
    gone.melds = [];
    gone.flowers = [];
    gone.out = true;
    state.lastTileInPlay = false;
    log(
      state,
      gone.seat,
      `The wall is spent. ${windName(gone.seat, state.dealer)} has the most face up (${shown}) and is knocked out; their tiles are the new wall`,
      { kind: "out", tiles: [] },
    );
  }
  return true;
}

// ---------------------------------------------------------------------------
// Setup
// ---------------------------------------------------------------------------

/** The upgrades a seat scores with: the player's, and nobody else's. */
function upgradesOf(state: GameState, seat: Seat): readonly UpgradeId[] {
  return player(state, seat).isHuman ? state.upgrades : [];
}

const freshCharm = (id: CharmId): CharmState => ({ id, used: false, trading: null, thrown: null });

/** Whether the perk is one this seat has: the player's, and nobody else's. */
function hasCharm(state: GameState, seat: Seat, id: CharmId): boolean {
  return state.charm?.id === id && player(state, seat).isHuman;
}

/** The least this seat may win with. */
export function minFaanOf(state: GameState, seat: Seat): number {
  return minFaanFor(state.config, player(state, seat).isHuman);
}

/** A flower or season of the seat's own wind, as it stands this hand. */
function isOwnFlower(state: GameState, seat: Seat, tile: Tile): boolean {
  return flowerOwner(tile.code) === windPosition(seat, state.dealer);
}

export function createGame(options: GameOptions = {}): GameState {
  const humanSeat = options.humanSeat ?? 0;
  const state: GameState = {
    config: options.config ?? DEFAULT_RULES,
    upgrades: [...(options.upgrades ?? [])],
    charm: options.charm ? freshCharm(options.charm) : null,
    rngSeed: options.seed ?? Math.floor(Math.random() * 0xffffffff),
    players: ([0, 1, 2, 3] as Seat[]).map((seat) => ({
      seat,
      hand: [],
      melds: [],
      flowers: [],
      discards: [],
      taken: [],
      isHuman: seat === humanSeat,
    })),
    wall: [],
    dealer: 0,
    roundWind: options.roundWind ?? WINDS[0],
    dealership: 0,
    handNumber: 0,
    turn: 0,
    phase: "action",
    drawnTileId: null,
    drawWasReplacement: false,
    lastTileInPlay: false,
    lastDiscard: null,
    pendingClaims: [],
    robbingKongTile: null,
    scores: [0, 0, 0, 0],
    result: null,
    history: [],
    log: [],
    logSeq: 0,
  };
  return options.deal === false ? state : startHand(state);
}

/** The Dragon’s Whisker: a hand with no pair of dragons is given one, for tiles that go into the wall in their place. */
function dealDragons(state: GameState, p: PlayerState, rng: Rng): void {
  const held = (code: TileCode) => p.hand.filter((t) => t.code === code).length;
  if (DRAGONS.some((code) => held(code) >= 2)) return;
  const [dragon] = shuffle(DRAGONS.filter((code) => state.wall.filter((t) => t.code === code).length + held(code) >= 2), rng);
  if (!dragon) return;
  while (held(dragon) < 2) {
    const at = state.wall.findIndex((t) => t.code === dragon);
    const spare = p.hand.filter((t) => t.code !== dragon);
    const given = spare[Math.floor(rng.next() * spare.length)];
    p.hand = p.hand.map((t) => (t.id === given.id ? state.wall[at] : t));
    state.wall[at] = given;
  }
  sortHand(p);
}

/** Deal a fresh hand with the current dealer and round wind. */
export function startHand(previous: GameState): GameState {
  const state = clone(previous);
  const rng = createRng(state.rngSeed ^ (state.handNumber * 0x9e3779b9));

  state.handNumber += 1;
  state.rngSeed = (state.rngSeed ^ (state.handNumber * 0x85ebca6b)) >>> 0;
  state.wall = shuffle(buildTileSet(flowersInPlay(state.config)), rng);
  state.phase = "action";
  state.drawnTileId = null;
  state.drawWasReplacement = false;
  state.lastTileInPlay = false;
  state.lastDiscard = null;
  state.pendingClaims = [];
  state.robbingKongTile = null;
  state.result = null;
  state.turn = state.dealer;
  if (state.charm) state.charm = freshCharm(state.charm.id);
  state.aside = [];

  for (const p of state.players) {
    p.hand = [];
    p.melds = [];
    p.flowers = [];
    p.discards = [];
    p.taken = [];
    p.out = false;
  }

  // Deal 13 tiles to each player, starting with the dealer.
  for (let round = 0; round < 13; round++) {
    for (let i = 0; i < 4; i++) {
      const seat = nextSeat(state.dealer, i);
      const tile = drawFront(state);
      if (tile) player(state, seat).hand.push(tile);
    }
  }
  for (let i = 0; i < 4; i++) {
    const seat = nextSeat(state.dealer, i);
    replaceFlowers(state, seat);
    sortHand(player(state, seat));
  }

  if (hasCharm(state, state.dealer, "bouquet")) {
    const at = state.wall.findIndex((t) => isOwnFlower(state, state.dealer, t));
    if (at >= 0) {
      const [flower] = state.wall.splice(at, 1);
      player(state, state.dealer).flowers.push(flower);
      log(state, state.dealer, `${windName(state.dealer, state.dealer)} opens with ${tileName(flower.code)}`, {
        kind: "flower",
        tiles: [flower.code],
      });
    }
  }

  if (hasCharm(state, state.dealer, "whisker")) dealDragons(state, state.players[state.dealer], rng);
  if (state.config.miniWall !== undefined) state.aside = state.wall.splice(state.config.miniWall);

  log(
    state,
    null,
    `Hand ${state.handNumber} — ${windName(state.dealer, state.dealer)} deals, ${SEAT_NAMES[WINDS.indexOf(state.roundWind) as Seat]} round`,
  );

  // The dealer takes the 14th tile and opens play.
  drawTile(state, state.dealer, false);
  return state;
}

// ---------------------------------------------------------------------------
// Drawing
// ---------------------------------------------------------------------------

/** Mutating draw used internally; `replacement` marks a kong replacement draw. */
function drawTile(state: GameState, seat: Seat, replacement: boolean): void {
  const p = player(state, seat);
  const draw = () => (replacement ? drawBack(state) : drawFront(state));
  const tile = draw() ?? (knockOut(state) && !p.out ? draw() : null);
  if (!tile) {
    if (p.out) drawTile(state, nextPlaying(state, seat), false);
    else endInWashout(state);
    return;
  }
  p.hand.push(tile);
  state.turn = seat;
  state.drawnTileId = tile.id;
  state.drawWasReplacement = replacement;
  state.phase = "action";

  if (isFlower(tile.code)) {
    if (!replaceFlowers(state, seat)) {
      if (p.out) drawTile(state, nextPlaying(state, seat), false);
      else endInWashout(state);
      return;
    }
    // The tile actually held is the last replacement drawn.
    state.drawnTileId = p.hand[p.hand.length - 1]?.id ?? null;
    state.drawWasReplacement = true;
  }
  sortHand(p);
}

/** Advance to the next seat and draw. Exported for the turn loop. */
export function advanceTurn(previous: GameState): GameState {
  const state = clone(previous);
  if (state.phase !== "action" && state.phase !== "claiming") return state;
  if (!knockOut(state)) {
    endInWashout(state);
    return state;
  }
  const seat = nextPlaying(state, state.turn);
  state.lastDiscard = null;
  state.pendingClaims = [];
  drawTile(state, seat, false);
  return state;
}

// ---------------------------------------------------------------------------
// Available actions for the player in turn
// ---------------------------------------------------------------------------

export interface KongOption {
  kind: "concealed" | "added";
  code: TileCode;
  tileIds: string[];
}

export interface TurnActions {
  canDiscard: boolean;
  kongs: KongOption[];
  canWin: boolean;
  winScore: ScoreResult | null;
}

/** Kongs the seat may declare on its own turn. */
export function kongOptions(state: GameState, seat: Seat): KongOption[] {
  const p = player(state, seat);
  const options: KongOption[] = [];
  const counts = new Map<TileCode, Tile[]>();
  for (const t of p.hand) {
    if (isFlower(t.code)) continue;
    const list = counts.get(t.code) ?? [];
    list.push(t);
    counts.set(t.code, list);
  }
  for (const [code, tiles] of counts) {
    if (tiles.length === 4) {
      options.push({ kind: "concealed", code, tileIds: tiles.map((t) => t.id) });
    } else if (tiles.length >= 1 && p.melds.some((m) => m.type === "pung" && m.tiles[0].code === code)) {
      options.push({ kind: "added", code, tileIds: [tiles[0].id] });
    }
  }
  return options;
}

function buildWinContext(
  state: GameState,
  seat: Seat,
  winningTile: TileCode,
  selfDrawn: boolean,
  robbingKong: boolean,
) {
  const p = player(state, seat);
  return {
    concealed: p.hand.filter((t) => !isFlower(t.code)),
    melds: p.melds,
    flowers: p.flowers,
    winningTile,
    seat,
    dealer: state.dealer,
    roundWind: state.roundWind,
    selfDrawn,
    robbingKong,
    onKongReplacement: selfDrawn && state.drawWasReplacement,
    onLastTile: state.lastTileInPlay,
    ...(selfDrawn ? openingWin(state, seat, null) : {}),
    upgrades: upgradesOf(state, seat),
    knockedOut: state.players.filter((p) => p.out).length,
    config: state.config,
  };
}

/**
 * 天糊 and 地糊 belong to the hand's first go-round, before anyone has claimed
 * a set or declared a kong. A claim always leaves a meld behind, and nobody
 * gets a second discard down before the go-round ends, so the table itself
 * says whether it is still untouched.
 */
function openingWin(state: GameState, seat: Seat, from: Seat | null): { heavenly: boolean; earthly: boolean } {
  const untouched = state.players.every((p) => p.melds.length === 0 && p.discards.length <= 1);
  if (!untouched) return { heavenly: false, earthly: false };
  const discarded = state.players.reduce((n, p) => n + p.discards.length, 0);
  if (from === null) {
    if (seat === state.dealer) return { heavenly: discarded === 0, earthly: false };
    return { heavenly: false, earthly: player(state, seat).discards.length === 0 };
  }
  // Off a discard, only the dealer's very first one — still in the pond here.
  return { heavenly: false, earthly: from === state.dealer && seat !== from && discarded === 1 };
}

/** Score a self-drawn win for `seat` as the hand currently stands, or null. */
export function selfDrawScore(state: GameState, seat: Seat): ScoreResult | null {
  const p = player(state, seat);
  const drawn = p.hand.find((t) => t.id === state.drawnTileId);
  if (!drawn) return null;
  const result = scoreHand(buildWinContext(state, seat, drawn.code, true, false));
  if (!result || result.faan < minFaanOf(state, seat)) return null;
  return result;
}

export function turnActions(state: GameState, seat: Seat): TurnActions {
  // A settled discard still sitting on the table means this seat has already
  // acted and the turn has yet to pass on.
  if (state.phase !== "action" || state.turn !== seat || state.lastDiscard !== null) {
    return { canDiscard: false, kongs: [], canWin: false, winScore: null };
  }
  const winScore = selfDrawScore(state, seat);
  return {
    canDiscard: true,
    kongs: kongOptions(state, seat),
    canWin: winScore !== null,
    winScore,
  };
}

/** Tile codes that would complete this seat's hand if it discarded `tileId`. */
export function waitsAfterDiscard(state: GameState, seat: Seat, tileId: string): TileCode[] {
  const p = player(state, seat);
  const remaining = p.hand.filter((t) => t.id !== tileId && !isFlower(t.code)).map((t) => t.code);
  return waitingTiles(remaining, p.melds, { sevenPairs: sevenPairsInPlay(state.config) });
}

/** Every tile code `seat` has thrown this hand, claimed or still in its pond. */
export function thrownCodes(state: GameState, seat: Seat): Set<TileCode> {
  return thrownBy(seat, state.players);
}

/** 現打: at a table that plays it, whether `seat` is barred from winning on `code` off a discard. */
export function sacredDiscardBars(state: GameState, seat: Seat, code: TileCode): boolean {
  return sacredDiscardInPlay(state.config) && thrownCodes(state, seat).has(code);
}

// ---------------------------------------------------------------------------
// Turn actions
// ---------------------------------------------------------------------------

export function discard(previous: GameState, seat: Seat, tileId: string): GameState {
  const state = clone(previous);
  if (state.phase !== "action" || state.turn !== seat || state.lastDiscard !== null)
    return state;
  const p = player(state, seat);
  const tile = p.hand.find((t) => t.id === tileId);
  if (!tile) return state;

  p.hand = p.hand.filter((t) => t.id !== tileId);
  sortHand(p);
  p.discards.push(tile);
  state.lastDiscard = { tile, from: seat };
  state.drawnTileId = null;
  state.drawWasReplacement = false;
  log(state, seat, `${windName(seat, state.dealer)} discards ${tileName(tile.code)}`, {
    kind: "discard",
    tiles: [tile.code],
  });
  if (state.charm && p.isHuman) {
    state.charm.trading = null;
    // A pair thrown pays once: a third like it is the first of the next pair.
    const paired = state.charm.thrown === tile.code;
    state.charm.thrown = paired ? null : tile.code;
    if (paired && hasCharm(state, seat, "thief")) stealFlower(state, seat);
  }

  state.pendingClaims = collectClaims(state, tile, seat);
  state.phase = state.pendingClaims.length > 0 ? "claiming" : "action";
  return state;
}

/** Take one of the seat's own bonus tiles from the first player round the table who has one. */
function stealFlower(state: GameState, seat: Seat): void {
  for (let step = 1; step <= 3; step++) {
    const from = nextSeat(seat, step);
    const flower = player(state, from).flowers.find((t) => isOwnFlower(state, seat, t));
    if (!flower) continue;
    player(state, from).flowers = player(state, from).flowers.filter((t) => t.id !== flower.id);
    player(state, seat).flowers.push(flower);
    log(state, seat, `${windName(seat, state.dealer)} takes ${tileName(flower.code)} from ${windName(from, state.dealer)}`, {
      kind: "flower",
      tiles: [flower.code],
      from,
    });
    return;
  }
}

/** The wall has a tile to give for another. A bonus tile will not do: it cannot stand in a hand or a pond. */
export function canSwap(state: Pick<GameState, "wall" | "aside">): boolean {
  return [...state.wall, ...(state.aside ?? [])].some((t) => !isFlower(t.code));
}

/** Put `tile` into the wall at random, and return the one it took the place of. */
function swapIntoWall(state: GameState, tile: Tile): Tile {
  // With the wall down to nothing that will do, a mini wall still has what was set aside.
  const from = state.wall.some((t) => !isFlower(t.code)) ? state.wall : (state.aside ?? []);
  const places = from.flatMap((t, i) => (isFlower(t.code) ? [] : [i]));
  // Of the state alone, as the deal is, so the engine stays a function of what it is given. The log has moved on by the next.
  const rng = createRng((state.rngSeed ^ Math.imul(state.logSeq + 1, 0x9e3779b9)) >>> 0);
  const at = places[Math.floor(rng.next() * places.length)];
  const [drawn] = from.splice(at, 1, tile);
  return drawn;
}

/** Swap the tile a seat holds for one from the wall, as though it had drawn that instead. */
function swapHeld(state: GameState, seat: Seat, tile: Tile): void {
  const p = player(state, seat);
  const drawn = swapIntoWall(state, tile);
  p.hand = [...p.hand.filter((t) => t.id !== tile.id), drawn];
  sortHand(p);
  state.drawnTileId = drawn.id;
  state.drawWasReplacement = false;
}

/**
 * Turn a win away before it is settled: the tile it would be won on goes back
 * into the wall, and a tile drawn from it at random takes its place. In a hand,
 * its owner plays on with the new one. In a pond, the new one is the discard,
 * and everybody may claim it. Off a robbed kong, the kong is not made.
 */
export function dismissWin(previous: GameState, denied: Seat, by: Seat): GameState {
  if (!canSwap(previous)) return previous;
  const state = clone(previous);
  const gems = gemsToDismiss(state.config, denied);
  const said = (code: TileCode) =>
    `${windName(by, state.dealer)} spends ${gems === 1 ? "a gem" : `${gems} gems`}: ${windName(denied, state.dealer)} does not win on ${tileName(code)}`;
  if (state.phase === "action" && state.turn === denied && state.lastDiscard === null) {
    const drawn = player(state, denied).hand.find((t) => t.id === state.drawnTileId);
    if (!drawn) return previous;
    swapHeld(state, denied, drawn);
    log(state, by, said(drawn.code), { kind: "swap", tiles: [drawn.code], denied });
    return state;
  }
  if (state.phase !== "claiming" || !state.lastDiscard) return previous;
  const { tile, from } = state.lastDiscard;
  state.pendingClaims = [];
  state.claimedWins = [];
  if (state.robbingKongTile) {
    swapHeld(state, from, tile);
    state.robbingKongTile = null;
    state.lastDiscard = null;
    state.phase = "action";
    log(state, by, said(tile.code), { kind: "swap", tiles: [tile.code], denied });
    return state;
  }
  const laid = swapIntoWall(state, tile);
  const pond = player(state, from);
  pond.discards = pond.discards.map((t) => (t.id === tile.id ? laid : t));
  state.lastDiscard = { tile: laid, from };
  log(state, by, `${said(tile.code)}. ${tileName(laid.code)} lies there instead`, {
    kind: "swap",
    tiles: [tile.code, laid.code],
    from,
    denied,
  });
  state.pendingClaims = collectClaims(state, laid, from);
  state.phase = state.pendingClaims.length > 0 ? "claiming" : "action";
  return state;
}

/** The Second Draw: whether the player may still send back the tile they drew. */
export function canRedraw(state: GameState, seat: Seat): boolean {
  return (
    hasCharm(state, seat, "redraw") &&
    !state.charm!.used &&
    state.phase === "action" &&
    state.turn === seat &&
    state.lastDiscard === null &&
    player(state, seat).hand.some((t) => t.id === state.drawnTileId) &&
    canSwap(state)
  );
}

export function redraw(previous: GameState, seat: Seat): GameState {
  if (!canRedraw(previous, seat)) return previous;
  const state = clone(previous);
  swapHeld(state, seat, player(state, seat).hand.find((t) => t.id === state.drawnTileId)!);
  state.charm!.used = true;
  log(state, seat, `${windName(seat, state.dealer)} sends a tile back and draws again`, { kind: "redraw", tiles: [] });
  return state;
}

/** A set on show at another chair that the player's chow could be swapped for. */
export interface TradeOption {
  seat: Seat;
  /** Which of that player's sets it is. */
  index: number;
  meld: Meld;
}

/** Every set the others have on show. A concealed kong was never shown to be taken. */
function setsOnShow(state: GameState, seat: Seat): TradeOption[] {
  return state.players
    .filter((p) => p.seat !== seat)
    .flatMap((p) => p.melds.map((meld, index) => ({ seat: p.seat, index, meld })))
    .filter((o) => !o.meld.concealed);
}

/** The Trading Post: what the chow just made may be swapped for, if anything. */
export function tradeOptions(state: GameState, seat: Seat): TradeOption[] {
  if (state.phase !== "action" || state.turn !== seat) return [];
  return hasCharm(state, seat, "trade") && state.charm!.trading !== null ? setsOnShow(state, seat) : [];
}

export function tradeSet(previous: GameState, seat: Seat, from: Seat, index: number): GameState {
  const option = tradeOptions(previous, seat).find((o) => o.seat === from && o.index === index);
  if (!option) return previous;
  const state = clone(previous);
  const mine = player(state, seat).melds;
  const theirs = player(state, from).melds;
  const at = state.charm!.trading!;
  [mine[at], theirs[index]] = [theirs[index], mine[at]];
  state.charm!.trading = null;
  log(state, seat, `${windName(seat, state.dealer)} swaps a chow for a ${mine[at].type} of ${windName(from, state.dealer)}’s`, {
    kind: "trade",
    tiles: mine[at].tiles.map((t) => t.code),
    given: theirs[index].tiles.map((t) => t.code),
    from,
  });
  return state;
}

export function declareConcealedKong(previous: GameState, seat: Seat, code: TileCode): GameState {
  const state = clone(previous);
  if (state.phase !== "action" || state.turn !== seat || state.lastDiscard !== null)
    return state;
  const p = player(state, seat);
  const tiles = takeTiles(p.hand, code, 4);
  if (!tiles) return state;
  p.hand = removeTiles(p.hand, tiles);
  p.melds.push({ type: "kong", tiles, concealed: true });
  log(state, seat, `${windName(seat, state.dealer)} declares a concealed kong of ${tileName(code)}`, {
    kind: "kong",
    tiles: tiles.map((t) => t.code),
  });
  drawTile(state, seat, true);
  return state;
}

export function declareAddedKong(previous: GameState, seat: Seat, code: TileCode): GameState {
  const state = clone(previous);
  if (state.phase !== "action" || state.turn !== seat || state.lastDiscard !== null)
    return state;
  const p = player(state, seat);
  const pung = p.melds.find((m) => m.type === "pung" && m.tiles[0].code === code);
  const tiles = takeTiles(p.hand, code, 1);
  if (!pung || !tiles) return state;

  // The tile is exposed before the kong completes, so it can be robbed.
  const robbers = collectRobbingClaims(state, tiles[0], seat);
  if (robbers.length > 0) {
    state.robbingKongTile = tiles[0];
    state.lastDiscard = { tile: tiles[0], from: seat };
    state.pendingClaims = robbers;
    state.phase = "claiming";
    log(state, seat, `${windName(seat, state.dealer)} adds to the kong of ${tileName(code)}`);
    return state;
  }

  p.hand = removeTiles(p.hand, tiles);
  pung.type = "kong";
  pung.tiles.push(tiles[0]);
  pung.fromAddedKong = true;
  pung.claimedTileId = tiles[0].id;
  log(state, seat, `${windName(seat, state.dealer)} adds to the kong of ${tileName(code)}`, {
    kind: "kong",
    tiles: pung.tiles.map((t) => t.code),
  });
  drawTile(state, seat, true);
  return state;
}

/** Complete an added kong that nobody robbed. */
function finishAddedKong(state: GameState, seat: Seat, tile: Tile): void {
  const p = player(state, seat);
  const pung = p.melds.find((m) => m.type === "pung" && m.tiles[0].code === tile.code);
  if (!pung) return;
  p.hand = removeTiles(p.hand, [tile]);
  pung.type = "kong";
  pung.tiles.push(tile);
  pung.fromAddedKong = true;
  pung.claimedTileId = tile.id;
  state.robbingKongTile = null;
  state.lastDiscard = null;
  state.pendingClaims = [];
  // Noted as a play, as an unrobbable added kong is, so a replay of the hand has the set.
  log(state, seat, `${windName(seat, state.dealer)} completes the kong of ${tileName(tile.code)}`, {
    kind: "kong",
    tiles: pung.tiles.map((t) => t.code),
  });
  drawTile(state, seat, true);
}

export function declareSelfDraw(previous: GameState, seat: Seat): GameState {
  const state = clone(previous);
  const score = selfDrawScore(state, seat);
  if (!score) return state;
  const drawn = player(state, seat).hand.find((t) => t.id === state.drawnTileId)!;
  keepWin(state, seat, buildWinContext(state, seat, drawn.code, true, false));
  settleWin(state, seat, null, score, true);
  return state;
}

// ---------------------------------------------------------------------------
// Claims
// ---------------------------------------------------------------------------

/** Everything the other three seats could do with `tile` discarded by `from`. */
export function collectClaims(state: GameState, tile: Tile, from: Seat): PendingClaim[] {
  // The wall is spent, so nobody can draw again: a pung or chow would only
  // hand the turn to someone with nothing left to draw, and a kong has no
  // replacement tile. The last discard can only be taken to win.
  const lastTile = liveTiles(state) === 0;
  const claims: PendingClaim[] = [];
  for (let step = 1; step <= 3; step++) {
    const seat = nextSeat(from, step);
    const options = claimOptionsFor(state, seat, tile, from, seat === nextPlaying(state, from)).filter(
      (o) => !lastTile || o.type === "win",
    );
    if (options.length > 0) claims.push({ seat, options });
  }
  return claims;
}

/** Only wins count when an added kong is exposed. */
function collectRobbingClaims(state: GameState, tile: Tile, from: Seat): PendingClaim[] {
  const claims: PendingClaim[] = [];
  for (let step = 1; step <= 3; step++) {
    const seat = nextSeat(from, step);
    const win = winOptionFor(state, seat, tile, from, true);
    if (win) claims.push({ seat, options: [win] });
  }
  return claims;
}

function winOptionFor(
  state: GameState,
  seat: Seat,
  tile: Tile,
  from: Seat,
  robbingKong: boolean,
): ClaimOption | null {
  const p = player(state, seat);
  const concealed = p.hand.filter((t) => !isFlower(t.code));
  const codes = [...concealed.map((t) => t.code), tile.code];
  if (!analyzeShape(codes, p.melds, { sevenPairs: sevenPairsInPlay(state.config) })) return null;
  if (sacredDiscardBars(state, seat, tile.code)) return null;
  const ctx = {
    concealed: [...concealed, tile],
    melds: p.melds,
    flowers: p.flowers,
    winningTile: tile.code,
    seat,
    dealer: state.dealer,
    roundWind: state.roundWind,
    selfDrawn: false,
    robbingKong,
    onKongReplacement: false,
    onLastTile: state.lastTileInPlay,
    ...openingWin(state, seat, from),
    upgrades: upgradesOf(state, seat),
    knockedOut: state.players.filter((p) => p.out).length,
    config: state.config,
  };
  const score = scoreHand(ctx);
  if (!score || score.faan < minFaanOf(state, seat)) return null;
  return { id: `win`, type: "win", tileIds: [], codes: [tile.code], score };
}

/** Claim options for one seat. `isNext` allows chows. */
export function claimOptionsFor(
  state: GameState,
  seat: Seat,
  tile: Tile,
  from: Seat,
  isNext: boolean,
): ClaimOption[] {
  const p = player(state, seat);
  const options: ClaimOption[] = [];

  const win = winOptionFor(state, seat, tile, from, false);
  if (win) options.push(win);

  const matching = p.hand.filter((t) => t.code === tile.code);
  if (matching.length >= 3) {
    options.push({
      id: `kong:${tile.code}`,
      type: "kong",
      tileIds: matching.slice(0, 3).map((t) => t.id),
      codes: [tile.code, tile.code, tile.code, tile.code],
    });
  }
  if (matching.length >= 2) {
    options.push({
      id: `pung:${tile.code}`,
      type: "pung",
      tileIds: matching.slice(0, 2).map((t) => t.id),
      codes: [tile.code, tile.code, tile.code],
    });
  }
  if (isNext || hasCharm(state, seat, "reach")) {
    for (const [a, b] of chowPartners(tile.code)) {
      const ta = p.hand.find((t) => t.code === a);
      const tb = p.hand.find((t) => t.code === b && t.id !== ta?.id);
      if (ta && tb) {
        options.push({
          id: `chow:${a}-${b}`,
          type: "chow",
          tileIds: [ta.id, tb.id],
          codes: [a, b, tile.code].sort(),
        });
      }
    }
  }
  return options;
}

const CLAIM_PRIORITY: Record<ClaimOption["type"], number> = { win: 3, kong: 2, pung: 2, chow: 1 };

/**
 * How strongly a claim holds against the others on the same discard: a win
 * over a pung or kong, those over a chow, and between two wins the seat that
 * plays first after the discarder.
 */
function claimRank(state: GameState, seat: Seat, option: ClaimOption): number {
  const from = state.lastDiscard?.from ?? seat;
  const distance = (((seat - from) % 4) + 4) % 4;
  return CLAIM_PRIORITY[option.type] * 4 - distance;
}

/**
 * Whose answer the discard is waiting on, and what they may claim now.
 *
 * Claims are asked one seat at a time, strongest first, so nobody is offered
 * a chow while someone else could still pung the tile out from under them.
 * A seat is offered every claim of its own that no other seat's remaining
 * claim outranks — a player who can both pung and chow sees both together.
 * Null when there is nothing left to ask.
 */
export function claimTurn(state: GameState): PendingClaim | null {
  if (state.phase !== "claiming") return null;
  let best: { seat: Seat; rank: number } | null = null;
  for (const claim of state.pendingClaims) {
    for (const option of claim.options) {
      const rank = claimRank(state, claim.seat, option);
      if (!best || rank > best.rank) best = { seat: claim.seat, rank };
    }
  }
  if (!best) return null;
  const asked = best.seat;
  const rivals = state.pendingClaims
    .filter((c) => c.seat !== asked)
    .flatMap((c) => c.options.map((o) => claimRank(state, c.seat, o)));
  const ceiling = rivals.length > 0 ? Math.max(...rivals) : -Infinity;
  const mine = state.pendingClaims.find((c) => c.seat === asked)!;
  return { seat: asked, options: mine.options.filter((o) => claimRank(state, asked, o) > ceiling) };
}

/**
 * The seat being asked turns down what it was offered. Anything lower it can
 * still claim waits for its turn to come round again; once nobody is left to
 * ask, the discard stands and play moves on.
 */
export function passClaim(previous: GameState, seat: Seat): GameState {
  const turn = claimTurn(previous);
  if (!turn || turn.seat !== seat) return previous;
  const state = clone(previous);
  const declined = new Set(turn.options.map((o) => o.id));
  state.pendingClaims = state.pendingClaims
    .map((c) => (c.seat === seat ? { ...c, options: c.options.filter((o) => !declined.has(o.id)) } : c))
    .filter((c) => c.options.length > 0);
  return state.pendingClaims.length > 0 ? state : resolveClaims(state, []);
}

/** Take a claim the seat was offered, or pass on all of them with null. */
export function answerClaim(previous: GameState, seat: Seat, optionId: string | null): GameState {
  const turn = claimTurn(previous);
  if (!turn || turn.seat !== seat) return previous;
  if (optionId === null) return passClaim(previous, seat);
  const option = turn.options.find((o) => o.id === optionId);
  if (!option) return previous;
  if (option.type === "win" && multipleWinnersInPlay(previous.config)) {
    // Every win on the tile is paid, so the others who could win on it are
    // still asked; a tile that wins a hand is nobody's for a set.
    const state = clone(previous);
    state.claimedWins = [...(state.claimedWins ?? []), seat];
    state.pendingClaims = state.pendingClaims
      .filter((c) => c.seat !== seat)
      .map((c) => ({ ...c, options: c.options.filter((o) => o.type === "win") }))
      .filter((c) => c.options.length > 0);
    return state.pendingClaims.length > 0 ? state : resolveClaims(state, []);
  }
  return resolveClaims(previous, [{ seat, optionId }]);
}

export interface ClaimDecision {
  seat: Seat;
  optionId: string | null;
}

/**
 * Resolve a round of claims. `decisions` must cover every seat in
 * `state.pendingClaims`; a null optionId is a pass.
 */
export function resolveClaims(previous: GameState, decisions: ClaimDecision[]): GameState {
  const state = clone(previous);
  if (state.phase !== "claiming" || !state.lastDiscard) return state;
  const discarder = state.lastDiscard.from;
  const tile = state.lastDiscard.tile;

  type Taken = { seat: Seat; option: ClaimOption; priority: number; distance: number };
  const taken: Taken[] = [];
  for (const decision of decisions) {
    if (!decision.optionId) continue;
    const pending = state.pendingClaims.find((c) => c.seat === decision.seat);
    const option = pending?.options.find((o) => o.id === decision.optionId);
    if (!option) continue;
    const distance = (((decision.seat - discarder) % 4) + 4) % 4;
    taken.push({ seat: decision.seat, option, priority: CLAIM_PRIORITY[option.type], distance });
  }

  taken.sort((a, b) => b.priority - a.priority || a.distance - b.distance);
  const declared = state.claimedWins ?? [];
  // A win already declared stands even if the table turned the rule off while
  // the others were still being asked.
  const winners = multipleWinnersInPlay(state.config) || declared.length > 0
    ? [...new Set([...declared, ...taken.filter((t) => t.option.type === "win").map((t) => t.seat)])]
    : taken[0]?.option.type === "win"
      ? [taken[0].seat]
      : [];
  state.claimedWins = [];
  if (winners.length > 0) return settleDiscardWins(state, winners, discarder, tile);

  if (taken.length === 0) {
    if (state.robbingKongTile) {
      finishAddedKong(state, discarder, state.robbingKongTile);
      return state;
    }
    state.pendingClaims = [];
    state.phase = "action";
    return advanceTurn(state);
  }

  const winner = taken[0];

  // A meld claim: take the discard out of the discarder's pond.
  takeFromPond(player(state, discarder), tile, winner.seat);

  const claimer = player(state, winner.seat);
  const fromHand = claimer.hand.filter((t) => winner.option.tileIds.includes(t.id));
  claimer.hand = removeTiles(claimer.hand, fromHand);
  const meld: Meld = {
    type: winner.option.type as "chow" | "pung" | "kong",
    tiles: sortTiles([...fromHand, tile]),
    concealed: false,
    claimedFrom: discarder,
    claimedTileId: tile.id,
  };
  claimer.melds.push(meld);
  if (meld.type === "chow" && hasCharm(state, winner.seat, "trade") && !state.charm!.used) {
    // With nothing on show to swap it for, the hand's one trade is kept for a later chow.
    if (setsOnShow(state, winner.seat).length > 0) {
      state.charm!.used = true;
      state.charm!.trading = claimer.melds.length - 1;
    }
  }
  sortHand(claimer);
  log(
    state,
    winner.seat,
    `${windName(winner.seat, state.dealer)} claims ${tileName(tile.code)} for a ${winner.option.type}`,
    { kind: meld.type, tiles: meld.tiles.map((t) => t.code), from: discarder },
  );

  state.lastDiscard = null;
  state.pendingClaims = [];
  state.robbingKongTile = null;
  state.turn = winner.seat;
  state.phase = "action";

  if (meld.type === "kong") {
    drawTile(state, winner.seat, true);
  } else {
    state.drawnTileId = null;
    state.drawWasReplacement = false;
  }
  return state;
}

// ---------------------------------------------------------------------------
// Settlement
// ---------------------------------------------------------------------------

/**
 * Who pays a self-drawn win alone under 包: whoever fed the set that made a
 * third dragon set, or a fourth set of any kind — twelve tiles face up, a
 * fourth wind set included. The latest such feed is the one that counts, and
 * a concealed kong is nobody's feed.
 */
export function liableSeat(melds: Meld[]): Seat | null {
  let liable: Seat | null = null;
  let dragonSets = 0;
  for (const [index, meld] of melds.entries()) {
    const dragonSet = meld.type !== "chow" && DRAGONS.includes(meld.tiles[0].code);
    if (dragonSet) dragonSets += 1;
    if (meld.concealed || meld.claimedFrom === undefined) continue;
    if (index === 3 || (dragonSet && dragonSets === 3)) liable = meld.claimedFrom;
  }
  return liable;
}

/** Take a claimed tile out of its pond, leaving a note of where it lay and who took it. */
function takeFromPond(owner: PlayerState, tile: Tile, by: Seat): void {
  const at = owner.discards.findIndex((t) => t.id === tile.id);
  if (at < 0) return;
  owner.discards = owner.discards.filter((t) => t.id !== tile.id);
  owner.taken = [...(owner.taken ?? []), { at, by }];
}

/**
 * Settle a win, or several, on a discard (or a robbed kong's tile). Each
 * winner is paid by the discarder in full and, where the others pay half, by
 * each player who neither threw the tile nor won on it. The tile itself goes
 * to the first winner after the discarder; anyone else wins on it all the same.
 */
function settleDiscardWins(state: GameState, seats: Seat[], discarder: Seat, tile: Tile): GameState {
  const distance = (seat: Seat) => (((seat - discarder) % 4) + 4) % 4;
  const robbing = state.robbingKongTile !== null;
  const wins: { winner: Seat; score: ScoreResult }[] = [];
  for (const seat of [...seats].sort((a, b) => distance(a) - distance(b))) {
    const p = player(state, seat);
    const ctx: WinContext = {
      concealed: [...p.hand.filter((t) => !isFlower(t.code)), tile],
      melds: p.melds,
      flowers: p.flowers,
      winningTile: tile.code,
      seat,
      dealer: state.dealer,
      roundWind: state.roundWind,
      selfDrawn: false,
      robbingKong: robbing,
      onKongReplacement: false,
      onLastTile: state.lastTileInPlay,
      // Read before the tile leaves the pond, which is what makes it the first discard.
      ...openingWin(state, seat, discarder),
      upgrades: upgradesOf(state, seat),
      knockedOut: state.players.filter((p) => p.out).length,
      config: state.config,
    };
    const score = scoreHand(ctx);
    if (score) keepWin(state, seat, ctx);
    if (score) wins.push({ winner: seat, score: { ...score, value: bossValue(state.config, seat, score.value) } });
  }

  // Out of wherever the tile sits: the discarder's pond, or the declarer's
  // hand when an added kong is being robbed.
  const source = player(state, discarder);
  if (robbing) source.hand = source.hand.filter((t) => t.id !== tile.id);
  else if (wins.length > 0) takeFromPond(source, tile, wins[0].winner);
  else source.discards = source.discards.filter((t) => t.id !== tile.id);
  if (wins.length === 0) {
    state.phase = "action";
    return advanceTurn(state);
  }
  const first = player(state, wins[0].winner);
  first.hand.push(tile);
  sortHand(first);

  const payments = [0, 0, 0, 0];
  const winners = new Set(wins.map((w) => w.winner));
  for (const { winner, score } of wins) {
    payments[discarder] -= score.value;
    payments[winner] += score.value;
    if (!othersPayHalfInPlay(state.config)) continue;
    for (const p of state.players) {
      if (p.seat === discarder || winners.has(p.seat)) continue;
      payments[p.seat] -= halfShare(score.value);
      payments[winner] += halfShare(score.value);
    }
  }
  for (let i = 0; i < 4; i++) state.scores[i] += payments[i];

  state.result = {
    type: "win",
    winner: wins[0].winner,
    from: discarder,
    score: wins[0].score,
    payments,
    dealerKeeps: winners.has(state.dealer),
    liable: null,
    ...(wins.length > 1 ? { others: wins.slice(1) } : {}),
  };
  recordHand(state, wins[0].score);
  state.phase = "handOver";
  state.pendingClaims = [];
  state.robbingKongTile = null;
  for (const { winner, score } of wins) {
    log(state, winner, `${windName(winner, state.dealer)} wins ${score.faan} faan (${score.value} points) off ${windName(discarder, state.dealer)}`, {
      kind: "win",
      tiles: [tile.code],
      from: discarder,
    });
  }
  return state;
}

function settleWin(
  state: GameState,
  winner: Seat,
  from: Seat | null,
  scored: ScoreResult,
  selfDrawn: boolean,
): void {
  const payments = [0, 0, 0, 0];
  const value = bossValue(state.config, winner, scored.value);
  const score = { ...scored, value };
  const liable = selfDrawn && liabilityInPlay(state.config) ? liableSeat(player(state, winner).melds) : null;
  if (liable !== null && liable !== winner) {
    payments[liable] -= value * 3;
    payments[winner] += value * 3;
  } else if (selfDrawn || from === null) {
    for (const p of state.players) {
      if (p.seat !== winner) {
        payments[p.seat] -= value;
        payments[winner] += value;
      }
    }
  } else {
    payments[from] -= value;
    payments[winner] += value;
    if (othersPayHalfInPlay(state.config)) {
      for (const p of state.players) {
        if (p.seat !== winner && p.seat !== from) {
          payments[p.seat] -= halfShare(value);
          payments[winner] += halfShare(value);
        }
      }
    }
  }

  const sheltered = selfDrawn ? state.players.find((p) => p.seat !== winner && hasCharm(state, p.seat, "umbrella")) : undefined;
  if (sheltered) {
    const spared = Math.floor(-payments[sheltered.seat] / 2);
    payments[sheltered.seat] += spared;
    payments[winner] -= spared;
  }

  for (let i = 0; i < 4; i++) state.scores[i] += payments[i];
  state.result = {
    type: "win",
    winner,
    from,
    score,
    payments,
    dealerKeeps: winner === state.dealer,
    liable,
  };
  recordHand(state, score);
  state.phase = "handOver";
  state.pendingClaims = [];
  state.robbingKongTile = null;
  log(
    state,
    winner,
    `${windName(winner, state.dealer)} wins ${score.faan} faan (${value} points) ${selfDrawn ? "self-drawn" : `off ${windName(from!, state.dealer)}`}`,
    {
      kind: "win",
      tiles: !selfDrawn && state.lastDiscard ? [state.lastDiscard.tile.code] : [],
      from: selfDrawn ? undefined : (from ?? undefined),
    },
  );
}

/** Keep a win of the player's. What the computer wins with is not theirs to try anything on. */
function keepWin(state: GameState, seat: Seat, { config: _, upgrades: __, ...won }: WinContext): void {
  if (!player(state, seat).isHuman) return;
  state.won = [...(state.won ?? []), structuredClone({ ...won, handNumber: state.handNumber })];
}

/** Append the settled hand to the history. */
function recordHand(state: GameState, score: ScoreResult | null): void {
  const result = state.result;
  if (!result) return;
  const top = score?.patterns.reduce<PatternHit | null>((best, p) => (best && best.faan >= p.faan ? best : p), null);
  state.history.push({
    handNumber: state.handNumber,
    roundWind: state.roundWind,
    dealer: state.dealer,
    type: result.type,
    winner: result.winner,
    from: result.from,
    faan: score?.faan ?? null,
    value: score?.value ?? null,
    payments: [...result.payments],
    scores: [...state.scores],
    pattern: top ? { name: top.name, chinese: top.chinese } : null,
    ...(result.others
      ? { alsoWon: result.others.map((o) => ({ winner: o.winner, faan: o.score.faan, value: o.score.value })) }
      : {}),
  });
}

function endInWashout(state: GameState): void {
  state.result = {
    type: "washout",
    winner: null,
    from: null,
    score: null,
    payments: [0, 0, 0, 0],
    dealerKeeps: state.config.dealerKeepsOnWashout,
  };
  recordHand(state, null);
  state.phase = "handOver";
  state.pendingClaims = [];
  state.robbingKongTile = null;
  state.drawnTileId = null;
  log(
    state,
    null,
    playOutWallInPlay(state.config)
      ? "The wall is exhausted, with nobody left to knock out — washed-out hand (流局)"
      : "Only the dead wall is left — washed-out hand (流局)",
  );
}

/** Change the table's faan minimum without disturbing the hand in progress. */
export function setMinFaan(previous: GameState, minFaan: number): GameState {
  const state = clone(previous);
  if (state.config.minFaan === minFaan) return previous;
  state.config = { ...state.config, minFaan };
  log(
    state,
    null,
    minFaan <= 0
      ? "Table minimum set to 0 faan — chicken hands may win"
      : `Table minimum set to ${minFaan} faan`,
  );
  return state;
}

/**
 * Play with or without the bonus tiles. The set is chosen as each hand is
 * dealt, so this is only taken between hands — never with flowers already out.
 */
export function setFlowers(previous: GameState, flowers: boolean): GameState {
  if (flowersInPlay(previous.config) === flowers) return previous;
  const state = clone(previous);
  state.config = { ...state.config, flowers };
  log(
    state,
    null,
    flowers ? "Flowers and Seasons are back in the set" : "Flowers and Seasons are taken out of the set",
  );
  return state;
}

/** Play with or without 包. Like the minimum, it is read when a hand is settled. */
export function setLiability(previous: GameState, liability: boolean): GameState {
  if (liabilityInPlay(previous.config) === liability) return previous;
  const state = clone(previous);
  state.config = { ...state.config, liability };
  log(state, null, liability ? "Liability (包) is in play" : "Liability (包) is switched off");
  return state;
}

/**
 * Whether every tile is drawn before a washout, or a dead wall is left
 * standing. Read at every draw, so a change applies from the next one.
 */
export function setPlayOutWall(previous: GameState, playOutWall: boolean): GameState {
  if (playOutWallInPlay(previous.config) === playOutWall) return previous;
  const state = clone(previous);
  state.config = { ...state.config, playOutWall };
  log(
    state,
    null,
    playOutWall ? "Every tile in the wall will be played" : "The last tiles stay in the wall as a dead wall",
  );
  return state;
}

/** Whether the others pay half of a discard win. Read when a hand is settled, like 包. */
export function setOthersPayHalf(previous: GameState, othersPayHalf: boolean): GameState {
  if (othersPayHalfInPlay(previous.config) === othersPayHalf) return previous;
  const state = clone(previous);
  state.config = { ...state.config, othersPayHalf };
  log(
    state,
    null,
    othersPayHalf
      ? "On a discard win the other two now pay half each"
      : "On a discard win the discarder now pays alone (出銃全包)",
  );
  return state;
}

/** 現打. Read whenever a discard is offered, so a change applies from the next one. */
export function setSacredDiscard(previous: GameState, sacredDiscard: boolean): GameState {
  if (sacredDiscardInPlay(previous.config) === sacredDiscard) return previous;
  const state = clone(previous);
  state.config = { ...state.config, sacredDiscard };
  log(
    state,
    null,
    sacredDiscard
      ? "Sacred discard (現打) is in play: nobody may win off a tile they have thrown"
      : "Sacred discard (現打) is switched off",
  );
  return state;
}

/** 七對子. Read whenever a hand is tested for a win, so a change applies at once. */
export function setSevenPairs(previous: GameState, sevenPairs: boolean): GameState {
  if (sevenPairsInPlay(previous.config) === sevenPairs) return previous;
  const state = clone(previous);
  state.config = { ...state.config, sevenPairs };
  log(state, null, sevenPairs ? "Seven Pairs (七對子) now wins" : "Seven Pairs (七對子) no longer wins");
  return state;
}

/** Whether every player who can win on a discard is paid. Read when a discard is claimed. */
export function setMultipleWinners(previous: GameState, multipleWinners: boolean): GameState {
  if (multipleWinnersInPlay(previous.config) === multipleWinners) return previous;
  const state = clone(previous);
  state.config = { ...state.config, multipleWinners };
  log(
    state,
    null,
    multipleWinners
      ? "Everyone who can win on a discard is now paid (雙響)"
      : "Only the first after the discarder can now win on it (截糊)",
  );
  return state;
}

/**
 * Change how many wind rounds the game runs. It takes effect at the end of the
 * current round: a game already in its last round under the new length ends
 * there.
 */
export function setRounds(previous: GameState, rounds: number): GameState {
  if (roundsInGame(previous.config) === rounds) return previous;
  const state = clone(previous);
  state.config = { ...state.config, rounds };
  log(state, null, `The game now runs ${describeRounds(roundsInGame(state.config))}`);
  return state;
}

/**
 * End the game where it stands. A settled hand keeps its result; a hand still
 * being played is abandoned unscored, so the scores so far are the final ones.
 */
export function endGame(previous: GameState): GameState {
  if (previous.phase === "gameOver") return previous;
  const state = clone(previous);
  if (state.phase !== "handOver") {
    state.result = null;
    state.pendingClaims = [];
    state.robbingKongTile = null;
  }
  state.phase = "gameOver";
  log(state, null, "The game was ended early.");
  return state;
}

/** Move to the next hand, rotating the dealership and the round wind when required. */
export function nextHand(previous: GameState): GameState {
  let state = clone(previous);
  if (state.phase !== "handOver") return state;
  const keeps = state.result?.dealerKeeps ?? false;
  if (!keeps) {
    state.dealership += 1;
    state.dealer = nextSeat(state.dealer, 1);
  }
  if (state.dealership >= 4) {
    // Four dealerships brings the deal back to the first dealer, and the
    // round wind moves on — unless that was the game's last round.
    const round = WINDS.indexOf(state.roundWind);
    const name = SEAT_NAMES[round as Seat];
    if (round + 1 >= roundsInGame(state.config)) {
      state.phase = "gameOver";
      log(state, null, `The ${name} round is complete.`);
      return state;
    }
    state.roundWind = WINDS[round + 1];
    state.dealership = 0;
    log(state, null, `The ${name} round is complete; the ${SEAT_NAMES[(round + 1) as Seat]} round begins.`);
  }
  state = startHand(state);
  return state;
}

/** Hands still to be dealt this round after the one just settled, if the deal passes on every one of them. */
export function handsLeft(state: Pick<GameState, "phase" | "dealership" | "result">): number {
  if (state.phase !== "handOver") return 0;
  return 4 - state.dealership - (state.result?.dealerKeeps ? 0 : 1);
}

/**
 * Give a seat the rest of the round: every hand left is its own, undealt, at the
 * most a hand pays and from all three as a self-drawn win is. The deal passes on
 * each, the winner's own included, or a dealer who cannot lose would never finish.
 */
export function winTheRest(previous: GameState, seat: Seat): GameState {
  if (previous.phase !== "handOver") return previous;
  const state = clone(previous);
  const faan = state.config.limitFaan;
  const value = faanValue(faan, state.config);
  const payments = SEATS.map((s) => (s === seat ? value * 3 : -value));
  for (let left = handsLeft(state); left > 0; left -= 1) {
    state.handNumber += 1;
    state.dealer = nextSeat(previous.dealer, 4 - left - previous.dealership);
    state.scores = state.scores.map((s, i) => s + payments[i]);
    state.history.push({
      handNumber: state.handNumber,
      roundWind: state.roundWind,
      dealer: state.dealer,
      type: "win",
      winner: seat,
      from: null,
      faan,
      value,
      payments: [...payments],
      scores: [...state.scores],
      pattern: null,
      outright: true,
    });
  }
  state.dealership = 4;
  state.phase = "gameOver";
  log(state, null, "Every objective is met: the rest of the round is won outright.");
  return state;
}

// ---------------------------------------------------------------------------
// Derived views for the UI
// ---------------------------------------------------------------------------

export function handSizeTarget(p: PlayerState): number {
  return 13 - 3 * p.melds.length;
}

export { log as appendLog };
