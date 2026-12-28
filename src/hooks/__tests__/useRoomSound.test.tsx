// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { dealt, tableView } from "@/components/__tests__/fixtures";
import type { RoomView } from "@/game/room";
import { playSound } from "@/game/sound";
import { pane } from "../oneScreen";
import { useRoomSound } from "../useRoomSound";

vi.mock("@/game/sound", () => ({ playSound: vi.fn(), primeAudio: vi.fn() }));
vi.mock("../oneScreen", () => ({ pane: vi.fn(() => null) }));

const before = tableView(dealt(3, 1_000_000), 1_000_000);
const after: RoomView = {
  ...before,
  log: [...before.log, { id: before.log.at(-1)!.id + 1, seat: 1, text: "", play: { kind: "out", tiles: [], hand: before.handNumber } }],
};

describe("the sound of a table", () => {
  beforeEach(() => {
    vi.mocked(playSound).mockClear();
    localStorage.clear();
  });

  it("plays what just happened once, and nothing a screen that has just opened missed", () => {
    const { rerender } = renderHook(({ v }) => useRoomSound(v), { initialProps: { v: after } });
    expect(playSound).not.toHaveBeenCalled();
    rerender({ v: before });
    vi.mocked(playSound).mockClear();
    rerender({ v: after });
    rerender({ v: after });
    expect(vi.mocked(playSound).mock.calls).toEqual([["out", 0, undefined]]);
  });

  it("plays none of it muted, or in the table's half of one screen", () => {
    const { result, rerender } = renderHook(({ v }) => useRoomSound(v), { initialProps: { v: before } });
    act(() => result.current.setMuted(true));
    rerender({ v: after });
    act(() => result.current.setMuted(false));
    rerender({ v: before });
    vi.mocked(playSound).mockClear();
    vi.mocked(pane).mockReturnValue("table");
    rerender({ v: after });
    expect(playSound).not.toHaveBeenCalled();
    vi.mocked(pane).mockReturnValue(null);
  });
});
