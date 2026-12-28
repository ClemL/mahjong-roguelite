// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { dealt, tableView } from "@/components/__tests__/fixtures";
import type { RoomView } from "@/game/room";
import { playSound, setVolume } from "@/game/sound";
import { pane } from "../oneScreen";
import { useRoomSound } from "../useRoomSound";

vi.mock("@/game/sound", async (original) => ({
  ...(await original<typeof import("@/game/sound")>()),
  playSound: vi.fn(),
  primeAudio: vi.fn(),
  setVolume: vi.fn(),
}));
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

  it("sets the two volumes apart, remembers them, and plays one sample once the slider rests", () => {
    vi.useFakeTimers();
    const { result, unmount } = renderHook(() => useRoomSound(null));
    expect(result.current.volume).toEqual({ tiles: 50, effects: 50 });
    act(() => result.current.setVolume("effects", 70));
    act(() => result.current.setVolume("effects", 80));
    expect(setVolume).toHaveBeenLastCalledWith("effects", 80);
    expect(result.current.volume).toEqual({ tiles: 50, effects: 80 });
    expect(playSound).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(1000));
    expect(vi.mocked(playSound).mock.calls).toEqual([["gem"]]);
    unmount();
    vi.useRealTimers();
    localStorage.setItem("hk-mahjong.volume-tiles", "loud");
    expect(renderHook(() => useRoomSound(null)).result.current.volume).toEqual({ tiles: 50, effects: 80 });
  });

  it("turns both all the way down while muted, and back to where they were", () => {
    localStorage.setItem("hk-mahjong.volume-tiles", "20");
    const { result } = renderHook(() => useRoomSound(null));
    vi.mocked(setVolume).mockClear();
    act(() => result.current.setMuted(true));
    expect(vi.mocked(setVolume).mock.calls).toEqual([["tiles", 0], ["effects", 0]]);
    act(() => result.current.setMuted(false));
    expect(vi.mocked(setVolume).mock.calls.slice(2)).toEqual([["tiles", 20], ["effects", 50]]);
  });

  it("follows the other half of one screen", () => {
    vi.mocked(pane).mockReturnValue("hand");
    const { result } = renderHook(() => useRoomSound(null));
    act(() => void window.dispatchEvent(new StorageEvent("storage", { key: "hk-mahjong.volume-effects", newValue: "15" })));
    expect(result.current.volume).toEqual({ tiles: 50, effects: 15 });
    vi.mocked(pane).mockReturnValue(null);
  });
});
