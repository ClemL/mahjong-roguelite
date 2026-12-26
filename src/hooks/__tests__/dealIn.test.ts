import { describe, expect, it } from "vitest";
import { DEAL_FLIGHT_MS, DEAL_MS, DEAL_STEP_MS, FLOWER_STEP_MS, WALL_BUILD_MS } from "@/game/room";
import { flowerLanding, stackLandings, stackOf } from "../useDealIn";

describe("the deal on a phone", () => {
  it("fills the hand four, four, four, then the rest", () => {
    expect([0, 3, 4, 7, 8, 11, 12, 13].map(stackOf)).toEqual([0, 0, 1, 1, 2, 2, 3, 3]);
  });

  it("lands each stack when the table's deal reaches this seat's rack", () => {
    // The dealer's stacks are the first of each round of four; the next seat's a step after.
    const dealer = stackLandings(0, 0);
    expect(dealer[0]).toBe(WALL_BUILD_MS + DEAL_FLIGHT_MS);
    expect(dealer[1] - dealer[0]).toBe(4 * DEAL_STEP_MS);
    expect(stackLandings(1, 0)[0] - dealer[0]).toBe(DEAL_STEP_MS);
    // Seats count round from the dealer, whoever deals.
    expect(stackLandings(0, 3)).toEqual(stackLandings(1, 0));
    // The last stack lands before the table is done dealing.
    expect(Math.max(...stackLandings(3, 0))).toBeLessThanOrEqual(DEAL_MS);
  });

  it("lays opening flowers in the table's order, after the deal", () => {
    expect(flowerLanding(0)).toBe(DEAL_MS);
    expect(flowerLanding(3)).toBe(DEAL_MS + 3 * FLOWER_STEP_MS);
  });
});
