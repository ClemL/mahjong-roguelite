import { describe, expect, it } from "vitest";
import type { RoomView } from "@/game/room";
import type { Seat } from "@/game/tiles";
import { HAPTIC_PATTERNS, hapticCue } from "../useHaptics";
import { claimable, dealt, phoneView } from "@/components/__tests__/fixtures";

/** The same view while the computer to the right is playing. */
const waiting = (view: RoomView): RoomView => ({ ...view, turn: 1, actions: null, claim: null });

const won = (view: RoomView, winner: Seat): RoomView => ({
  ...view,
  phase: "handOver",
  result: { type: "win", winner, from: 2, score: null, payments: [0, 0, 0, 0], dealerKeeps: false },
});

describe("phone haptics", () => {
  it("buzzes when the turn arrives, and not again while it stays", () => {
    const mine = phoneView(dealt());
    expect(hapticCue(waiting(mine), mine, 0)).toBe("turn");
    expect(hapticCue(mine, mine, 0)).toBeNull();
  });

  it("buzzes when a claim is offered", () => {
    const offered = phoneView(claimable());
    expect(hapticCue({ ...offered, claim: null }, offered, 0)).toBe("claim");
  });

  it("buzzes for a turn already waiting when the controller opens, but not for a win", () => {
    const mine = phoneView(dealt());
    expect(hapticCue(null, mine, 0)).toBe("turn");
    expect(hapticCue(null, waiting(mine), 0)).toBeNull();
    expect(hapticCue(null, won(mine, 0), 0)).toBeNull();
  });

  it("buzzes for the player's own win only", () => {
    const mine = waiting(phoneView(dealt()));
    expect(hapticCue(mine, won(mine, 0), 0)).toBe("win");
    expect(hapticCue(mine, won(mine, 1), 0)).toBeNull();
  });

  it("tells the three apart by rhythm", () => {
    const shapes = Object.values(HAPTIC_PATTERNS).map((p) => p.length);
    expect(new Set(shapes).size).toBe(3);
  });
});
