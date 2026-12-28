import { describe, expect, it } from "vitest";
import { DEFAULT_VOLUME, SOUND_NAMES, TILE_SOUNDS, gainFor, groupOf } from "../sound";

describe("the volume of a sound", () => {
  it("is as written in the middle, nothing at the bottom, and louder all the way up", () => {
    expect(gainFor(0)).toBe(0);
    expect(gainFor(DEFAULT_VOLUME)).toBe(1);
    for (let v = 5; v <= 100; v += 5) expect(gainFor(v)).toBeGreaterThan(gainFor(v - 5));
  });

  it("is set by the kind of sound it is", () => {
    for (const name of SOUND_NAMES) expect(groupOf(name), name).toBe((TILE_SOUNDS as readonly string[]).includes(name) ? "tiles" : "effects");
    expect([groupOf("discard"), groupOf("win"), groupOf("gem"), groupOf("pays"), groupOf("buy")]).toEqual(["tiles", "tiles", "effects", "effects", "effects"]);
  });
});
