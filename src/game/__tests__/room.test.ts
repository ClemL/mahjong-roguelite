import { describe, expect, it } from "vitest";
import { MEMORY, begin, claimable, dealt, empty, lobby, phoneView, playOut, playRound, runOn, sit, tableView } from "@/components/__tests__/fixtures";
import { claimTurn, createGame, handsLeft } from "../engine";
import { ACHIEVEMENTS } from "../achievements";
import { STARTING_CHIPS } from "../rules";
import {
  CLAIM_BEAT_MS,
  PLAYER_SEAT,
  PLAYS_SENT_TO_PHONES,
  type Room,
  RoomError,
  TAKE_BACK_MS,
  advance,
  buy,
  dealShowMs,
  drain,
  giveUp,
  newRoom,
  nextMoveAt,
  pauseTable,
  play,
  resumeTable,
  sitDown,
  skipOpening,
  standUp,
  startRun,
  turnMs,
  viewFor,
} from "../room";

const T0 = 1_000_000;
/** Somebody with everything achievements give. */
const RICH = { earned: ACHIEVEMENTS.map((a) => a.id), roundsCleared: 90, handsWon: 90 };

/** Throw the player's first tile. */
function throwOne(room: Room, now: number): string {
  const tile = room.state.players[PLAYER_SEAT].hand[0];
  play(room, { type: "discard", tileId: tile.id }, now);
  return tile.id;
}

describe("the one seat", () => {
  it("takes one phone and refuses a second while the first holds it", () => {
    const room = empty(1, T0);
    expect(tableView(room).seated).toBe(false);
    sit(room, "Kris", T0);
    expect(() => sitDown(room, { device: "device-2", name: "Srini", profile: null }, T0)).toThrow(/already playing/);
    expect(tableView(room).players[0].occupant).toEqual({ kind: "human", name: "Kris" });
    expect(tableView(room).players.slice(1).every((p) => p.occupant.kind === "ai")).toBe(true);
  });

  it("stands still while it is empty, and hands the same hand to the next phone", () => {
    const room = dealt(4, T0);
    const hand = phoneView(room, T0).players[0].hand;
    throwOne(room, T0);
    standUp(room);
    expect(nextMoveAt(room)).toBe(0);
    expect(drain(room, T0 + 600_000)).toBe(false);
    const later = T0 + 600_000;
    sitDown(room, { device: "device-2", name: "Kris", profile: null }, later);
    // Nothing is owed from the time away: the computer waits its usual beat.
    expect(nextMoveAt(room)).toBe(0 + later + turnMs(room.settings.speed));
    expect(phoneView(room, later).players[0].hand).toHaveLength(hand.length - 1);
  });

  it("gives a nameless player a name, and keeps a long one short", () => {
    const room = empty();
    sit(room, "   ");
    expect(room.player!.name).not.toBe("");
    standUp(room);
    sit(room, "x".repeat(200));
    expect(room.player!.name.length).toBeLessThan(40);
  });
});

describe("the run at the table", () => {
  it("deals nothing until a phone is seated and somebody starts it", () => {
    const room = empty(1, T0);
    expect(() => startRun(room, 1, T0)).toThrow(RoomError);
    sit(room, "Kris", T0);
    expect(tableView(room)).toMatchObject({ started: false, run: null });
    expect(drain(room, T0 + 60_000)).toBe(false);
    startRun(room, 1, T0);
    // A perk comes first, whoever is playing.
    expect(tableView(room)).toMatchObject({ started: false, run: { status: "opening", offers: [], charm: null, gems: 0 } });
    expect(() => advance(room, T0)).toThrow(/Choose a perk/);
    begin(room, T0);
    expect(tableView(room)).toMatchObject({ started: true, dealer: PLAYER_SEAT, turn: PLAYER_SEAT, handNumber: 1 });
    expect(tableView(room).players.map((p) => p.handCount)).toEqual([14, 13, 13, 13]);
  });

  it("opens the shop before anything is dealt for a player with chips to spend, and deals round 1 after it", () => {
    const room = lobby(1);
    startRun(room, 1, T0, RICH);
    const before = room.gameId;
    expect(tableView(room)).toMatchObject({ started: false, run: { status: "opening", round: 1, purse: 170 } });
    expect(tableView(room).run!.offers).toHaveLength(4);
    expect(tableView(room).run!.objectives).toHaveLength(3);
    expect(room.state.players.every((p) => p.hand.length === 0)).toBe(true);
    // Nothing moves, nothing can be played, and it is a run all the same.
    expect(drain(room, T0 + 600_000)).toBe(false);
    expect(() => play(room, { type: "win" }, T0)).toThrow(/Nothing has been dealt/);
    expect(() => pauseTable(room, T0)).toThrow(RoomError);
    expect(() => startRun(room, 2, T0)).toThrow(/still going/);
    const [first] = room.run!.offers;
    buy(room, first);
    begin(room, T0 + 1000);
    expect(room.run).toMatchObject({ status: "playing", round: 1, offers: [], upgrades: [first] });
    expect(room.gameId).toBeGreaterThan(before);
    expect(room.state.players[0].hand).toHaveLength(14);
    expect(room.state.upgrades).toEqual([first]);
    expect(tableView(room)).toMatchObject({ started: true, scores: [0, 0, 0, 0] });
  });

  it("clears the last run off the table for it, and can be given up in it", () => {
    const room = dealt(1, T0);
    giveUp(room, T0);
    startRun(room, 2, T0, RICH);
    expect(tableView(room)).toMatchObject({ started: false, history: [], phase: createGame({ seed: 2, deal: false }).phase });
    giveUp(room, T0);
    expect(room.run).toMatchObject({ status: "abandoned", rounds: [] });
  });

  it("refuses another run while one is being played or waiting for its next round", () => {
    const room = dealt(1, T0);
    expect(() => startRun(room, 2, T0)).toThrow(/still going/);
    room.run!.status = "cleared";
    expect(() => startRun(room, 2, T0)).toThrow(/still going/);
    giveUp(room, T0);
    startRun(room, 2, T0);
    expect(room.run).toMatchObject({ round: 1, status: "opening" });
  });

  it("plays a round until the deal is back with the player, then settles it", () => {
    for (const seed of [1, 2, 3, 4]) {
      const room = dealt(seed, T0);
      // Out of reach, so no hand is won outright and the deal goes all the way round.
      room.run!.objectives = [{ kind: "chips", target: 9_999 }];
      const at = playRound(room, T0);
      const { history } = room.state;
      const dealers = history.map((h) => h.dealer).filter((d, i, all) => d !== all[i - 1]);
      expect(dealers).toEqual([0, 1, 2, 3]);
      expect(room.run!.status).toBe("lost");
      expect(room.run!.rounds[0].chips).toBe(STARTING_CHIPS + room.state.scores[0]);
      expect(() => advance(room, at)).toThrow(/over/);
    }
  });

  it("gives the player every hand left once their objectives are met, at the most a hand pays, and clears the round", () => {
    for (const seed of [1, 2, 3, 4]) {
      const room = dealt(seed, T0);
      room.run!.objectives = [{ kind: "claims", target: 0 }];
      // The hand being played is still played.
      const at = playOut(room, T0);
      expect(room.state.phase).toBe("handOver");
      const [played] = room.state.history;
      const left = handsLeft(tableView(room, at));
      expect(left).toBe(room.state.result!.dealerKeeps ? 4 : 3);
      advance(room, at);
      const given = room.state.history.slice(1);
      expect(given).toHaveLength(left);
      // Round 1 pays at most 3 faan: 8 from each of the three.
      for (const h of given) expect(h).toMatchObject({ outright: true, winner: 0, from: null, faan: 3, payments: [24, -8, -8, -8] });
      expect([played, ...given].map((h) => h.dealer)).toEqual(left === 4 ? [0, 0, 1, 2, 3] : [0, 1, 2, 3]);
      expect(room.state.scores[0]).toBe(played.scores[0] + 24 * left);
      expect(room.state.scores.reduce((a, b) => a + b, 0)).toBe(0);
      expect(room.run!.status).toBe("cleared");
      // Paid for, but no feat: nothing is counted that was not played.
      expect(room.run!.rounds[0]).toMatchObject({ hands: 1, chips: STARTING_CHIPS + room.state.scores[0], playedTo: STARTING_CHIPS + played.scores[0] });
      expect(room.run!.rounds[0].wins).toBe(played.winner === 0 ? 1 : 0);
      const last = room.gameId;
      advance(room, at);
      expect(room.run).toMatchObject({ round: 2, status: "playing" });
      expect(room.run!.objectives.length).toBeGreaterThan(0);
      expect(room.state).toMatchObject({ dealer: PLAYER_SEAT, handNumber: 1, scores: [0, 0, 0, 0] });
      expect(room.gameId).toBeGreaterThan(last);
    }
  });

  it("sells from the shop between rounds only, and what was bought scores from the next deal", () => {
    const room = dealt(1, T0);
    room.run!.objectives = [{ kind: "claims", target: 0 }];
    expect(() => buy(room, "dots")).toThrow(/only open between rounds/);
    const at = playRound(room, T0);
    room.run!.purse = 100;
    const [first] = phoneView(room, at).run!.offers;
    expect(() => buy(room, "constructor")).toThrow(/does not have/);
    expect(() => buy(room, undefined)).toThrow(/does not have/);
    buy(room, first);
    expect(() => buy(room, first)).toThrow(/already have/);
    const bought = tableView(room, at).run!;
    expect(bought.upgrades).toEqual([first]);
    expect(bought.purse).toBeLessThan(100);
    advance(room, at);
    expect(room.state.upgrades).toEqual([first]);
    expect(tableView(room, at).run!.offers).toEqual([]);
  });

  it("plays the round out when an objective can no longer be met, and only then ends the run", () => {
    const room = dealt(1, T0);
    room.run!.objectives = [{ kind: "eastWin", target: 1 }];
    let at = playOut(room, T0);
    while (room.state.result!.dealerKeeps) {
      advance(room, at);
      at = playOut(room, at);
    }
    room.state.history = room.state.history.map((h) => ({ ...h, type: "washout", winner: null, from: null }));
    expect(tableView(room, at).run!.roundLost).toBe(true);
    advance(room, at);
    expect(room.run!.status).toBe("playing");
    expect(room.state.phase).not.toBe("gameOver");
    at = playRound(room, at);
    expect(room.run!.status).toBe("lost");
    expect(() => advance(room, at)).toThrow(/over/);
  });

  it("will not move on from a hand still being played", () => {
    expect(() => advance(dealt(), Date.now())).toThrow(/still being played/);
  });

  it("gives up without settling the hand or showing anyone's tiles", () => {
    const room = dealt(3, T0);
    giveUp(room, T0);
    expect(room.run!.status).toBe("abandoned");
    const wire = JSON.stringify(viewFor(room, "table", T0));
    for (const p of room.state.players) for (const t of p.hand) expect(wire).not.toContain(`"${t.id}"`);
    expect(() => giveUp(room, T0)).toThrow(RoomError);
  });

  it("carries achievements over the run and starts them again with the next", () => {
    const room = dealt(1, T0);
    room.stats.kongs[0] = 1;
    throwOne(room, T0);
    drain(room, T0 + 60_000);
    expect(room.achievements.map((a) => a.id)).toContain("kongGong");
    giveUp(room, T0);
    startRun(room, 9, T0);
    expect(room.achievements).toEqual([]);
  });
});

describe("redaction", () => {
  const idsOf = (room: Room, seat: number) => room.state.players[seat].hand.map((t) => `"${t.id}"`);

  it("shows the phone its own tiles and nobody else's, and the table nobody's", () => {
    const room = dealt(7, T0);
    const phone = JSON.stringify(phoneView(room, T0));
    const table = JSON.stringify(tableView(room, T0));
    for (const id of idsOf(room, 0)) {
      expect(phone).toContain(id);
      expect(table).not.toContain(id);
    }
    for (const seat of [1, 2, 3]) {
      for (const id of idsOf(room, seat)) {
        expect(phone).not.toContain(id);
        expect(table).not.toContain(id);
      }
    }
    expect(tableView(room, T0)).toMatchObject({ actions: null, claim: null, drawnTileId: null });
  });

  it("never sends the wall, the seeds, the profile, or which phone is seated", () => {
    const room = newRoom("t", { ...MEMORY }, T0, 111_222_333);
    sit(room, "Kris", T0);
    startRun(room, 444_555_666, T0);
    for (const viewer of ["table", "player"] as const) {
      const view = viewFor(room, viewer, T0);
      const wire = JSON.stringify(view);
      for (const t of room.state.wall) expect(wire).not.toContain(`"${t.id}"`);
      for (const secret of ["444555666", String(room.rngSeed), "profile-secret", "device-1"]) {
        expect(wire).not.toContain(secret);
      }
      expect(wire).not.toMatch(/seed|"wall":|profile|"device/i);
    }
    expect(phoneView(room).db).toBeNull();
  });

  it("shows every hand once the hand is over, and never before", () => {
    const room = dealt(5, T0);
    const at = playOut(room, T0);
    const wire = JSON.stringify(tableView(room, at));
    for (const seat of [0, 1, 2, 3]) for (const id of idsOf(room, seat)) expect(wire).toContain(id);
  });

  it("sends the phone only the newest plays, and the table the whole log", () => {
    const room = dealt(5, T0);
    const at = playOut(room, T0);
    expect(tableView(room, at).log).toEqual(room.state.log);
    expect(phoneView(room, at).log.length).toBeLessThanOrEqual(PLAYS_SENT_TO_PHONES);
    expect(phoneView(room, at).log.at(-1)).toEqual(room.state.log.filter((e) => e.seat !== null && e.play).at(-1));
  });

  it("asks only the phone about a claim, and tells the table who is being asked", () => {
    const room = claimable();
    expect(phoneView(room).claim!.options.length).toBeGreaterThan(0);
    expect(tableView(room).claim).toBeNull();
    expect(tableView(room).awaitingClaimSeats).toEqual([PLAYER_SEAT]);
  });
});

describe("pacing", () => {
  it("holds play while the tablet shows the deal, until it is skipped", () => {
    const room = empty(1, T0);
    sit(room, "Kris", T0);
    startRun(room, 1, T0);
    begin(room, T0);
    expect(tableView(room, T0).openingLeft).toBe(dealShowMs(room.state));
    expect(tableView(room, T0 + 1_000).openingLeft).toBe(dealShowMs(room.state) - 1_000);
    skipOpening(room, T0 + 1_000);
    expect(tableView(room, T0 + 1_000).openingLeft).toBe(0);
  });

  it("waits the table's pace before each computer turn, and plays a backlog out at the same pace", () => {
    const room = dealt(2, T0);
    throwOne(room, T0);
    drain(room, T0);
    const due = nextMoveAt(room);
    if (due === 0) return; // The player is asked about their neighbour's reply first.
    expect(due).toBe(T0 + turnMs(room.settings.speed));
    const before = room.state.logSeq;
    expect(drain(room, due - 1)).toBe(false);
    expect(room.state.logSeq).toBe(before);
    expect(drain(room, due)).toBe(true);
    expect(room.state.logSeq).toBeGreaterThan(before);
  });

  it("waits for the player as long as they take, for a turn or a claim", () => {
    const turn = dealt(2, T0);
    expect(nextMoveAt(turn)).toBe(0);
    expect(drain(turn, T0 + 3_600_000)).toBe(false);
    const claim = claimable();
    expect(nextMoveAt(claim)).toBe(0);
    expect(drain(claim, Date.now() + 3_600_000)).toBe(false);
  });

  it("carries on once a claim is answered, and gives a claimed set a beat of its own", () => {
    const room = claimable();
    const now = Date.now() + 600_000;
    const { options } = claimTurn(room.state)!;
    expect(() => play(room, { type: "claim", optionId: "made-up" }, now)).toThrow(/not available/);
    play(room, { type: "claim", optionId: options[0].id }, now);
    drain(room, now);
    if (options[0].type !== "win") {
      expect(room.state.players[PLAYER_SEAT].melds).toHaveLength(1);
      expect(room.state.turn).toBe(PLAYER_SEAT);
      expect(room.lastStepAt).toBeGreaterThanOrEqual(now + CLAIM_BEAT_MS);
    } else {
      expect(room.state.phase).toBe("handOver");
    }
  });

  it("does not take an answer to one discard for an answer to the next", () => {
    const room = claimable();
    const now = Date.now();
    play(room, { type: "claim", optionId: null }, now);
    drain(room, now);
    expect(room.claimAnswer).toBeNull();
    expect(() => {
      if (claimTurn(room.state)?.seat !== PLAYER_SEAT) play(room, { type: "claim", optionId: null }, now);
      else throw new RoomError("asked again");
    }).toThrow(RoomError);
  });

  it("refuses a move that is not the player's to make", () => {
    const room = dealt(2, T0);
    throwOne(room, T0);
    drain(room, T0);
    expect(() => throwOne(room, T0)).toThrow(/not your turn/);
  });

  it("finishes whole hands whatever was dealt", () => {
    for (let seed = 20; seed < 40; seed += 1) {
      const room = dealt(seed, T0);
      playOut(room, T0);
      expect(room.state.phase).toBe("handOver");
      expect(room.state.scores.reduce((a, b) => a + b, 0)).toBe(0);
    }
  });

});

describe("taking back a discard", () => {
  function assisted(): Room {
    const room = dealt(2, T0);
    play(room, { type: "assist", takeBack: true }, T0);
    return room;
  }

  it("puts the tile back and the table as it was", () => {
    const room = assisted();
    const before = structuredClone(room.state);
    throwOne(room, T0);
    drain(room, T0);
    expect(phoneView(room, T0 + 500).takeBackIn).toBe(TAKE_BACK_MS - 500);
    expect(tableView(room, T0 + 500).takeBackIn).toBe(0);
    play(room, { type: "takeBack" }, T0 + 500);
    expect(room.state).toEqual(before);
  });

  it("holds the table until the moment has passed, and is refused after", () => {
    const room = assisted();
    throwOne(room, T0);
    expect(nextMoveAt(room)).toBe(T0 + TAKE_BACK_MS);
    expect(room.state.phase === "claiming" || room.state.lastDiscard !== null).toBe(true);
    expect(() => play(room, { type: "takeBack" }, T0 + TAKE_BACK_MS)).toThrow(/Too late/);
    expect(drain(room, T0 + TAKE_BACK_MS)).toBe(true);
    expect(room.takeBack).toBeNull();
  });

  it("is not offered without the assist, or at a table that has it off", () => {
    const plain = dealt(2, T0);
    throwOne(plain, T0);
    expect(() => play(plain, { type: "takeBack" }, T0)).toThrow(/not on/);
    const off = assisted();
    off.settings.takeBack = false;
    throwOne(off, T0);
    expect(off.takeBack).toBeNull();
  });

  it("lets go of a held throw when the assist is turned off", () => {
    const room = assisted();
    throwOne(room, T0);
    play(room, { type: "assist", takeBack: false }, T0);
    expect(room.takeBack).toBeNull();
  });
});

describe("pausing the table", () => {
  it("is only for a hand in play", () => {
    expect(() => pauseTable(lobby(), T0)).toThrow(/no hand in play/);
    const room = dealt(2, T0);
    pauseTable(room, T0);
    expect(() => pauseTable(room, T0)).toThrow(/already/);
  });

  it("stops everything, and picks up with the time that was left", () => {
    const room = dealt(2, T0);
    throwOne(room, T0);
    drain(room, T0);
    const due = nextMoveAt(room);
    pauseTable(room, T0 + 100);
    expect(nextMoveAt(room)).toBe(0);
    expect(drain(room, T0 + 900_000)).toBe(false);
    expect(() => play(room, { type: "claim", optionId: null }, T0 + 200)).toThrow(/paused/);
    resumeTable(room, T0 + 900_100);
    if (due > 0) expect(nextMoveAt(room)).toBe(due + 900_000);
    runOn(room, T0 + 900_100);
  });
});
