// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { dealt, empty, lobby, phoneView, tableView } from "@/components/__tests__/fixtures";
import { type RoomView, giveUp, pauseTable } from "@/game/room";
import { CALM_POLL_MS, IDLE_AFTER_MS, IDLE_POLL_MS, POLL_MS, pollDelay, useRoom } from "../useRoom";

describe("pollDelay", () => {
  it("keeps a hand being played up to the second, on both screens", () => {
    expect(pollDelay(phoneView(dealt()), 0)).toBe(POLL_MS);
    expect(pollDelay(tableView(dealt()), 0)).toBe(POLL_MS);
  });

  it("calms down where nothing moves on its own", () => {
    const paused = dealt();
    pauseTable(paused, Date.now());
    const over = dealt();
    giveUp(over, Date.now());
    for (const room of [empty(), lobby(), paused, over]) expect(pollDelay(tableView(room), 0)).toBe(CALM_POLL_MS);
  });

  it("idles once nothing has changed and nobody has touched the device for a while", () => {
    expect(pollDelay(phoneView(dealt()), IDLE_AFTER_MS - 1)).toBe(POLL_MS);
    expect(pollDelay(phoneView(dealt()), IDLE_AFTER_MS)).toBe(IDLE_POLL_MS);
  });
});

describe("useRoom", () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  const answers = (reply: (url: string, init?: RequestInit) => [number, unknown]) => {
    const fetch = vi.fn(async (url: string, init?: RequestInit) => {
      const [status, body] = reply(url, init);
      return new Response(JSON.stringify(body), { status });
    });
    vi.stubGlobal("fetch", fetch);
    return fetch;
  };
  const tick = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

  it("asks with its handle, calmly while waiting, slows right down when left alone, and wakes on a touch", async () => {
    const view = tableView(empty());
    let polls = 0;
    const fetch = answers(() => {
      polls += 1;
      // Only the first answer is a change; after that the table sits still.
      return [200, polls === 1 ? view : { unchanged: true, version: view.version }];
    });
    renderHook(() => useRoom("sealed"));
    await tick(10_000);
    expect(fetch.mock.calls[0]).toEqual(["/api/runs/state", expect.objectContaining({ headers: { Authorization: "Bearer sealed" } })]);
    expect(fetch.mock.calls[1][0]).toBe(`/api/runs/state?since=${view.version}`);
    expect(polls).toBe(1 + Math.floor(10_000 / CALM_POLL_MS));

    await tick(IDLE_AFTER_MS);
    const before = polls;
    await tick(60_000);
    expect(polls - before).toBeLessThanOrEqual(Math.ceil(60_000 / IDLE_POLL_MS));

    const woken = polls;
    await act(async () => {
      window.dispatchEvent(new Event("pointerdown"));
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(polls).toBe(woken + 1);
  });

  it("says why it is no longer at the table, and stops asking", async () => {
    const fetch = answers(() => [403, { error: "The tablet freed the seat." }]);
    const { result } = renderHook(() => useRoom("sealed"));
    await tick(60_000);
    expect(result.current.ended).toBe("The tablet freed the seat.");
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("keeps asking through a dropped connection", async () => {
    let calls = 0;
    vi.stubGlobal("fetch", async () => {
      calls += 1;
      if (calls === 1) throw new TypeError("offline");
      return new Response(JSON.stringify(tableView(dealt())), { status: 200 });
    });
    const { result } = renderHook(() => useRoom("sealed"));
    await tick(0);
    expect(result.current.error).toMatch(/Connection lost/);
    await tick(POLL_MS);
    expect(result.current).toMatchObject({ error: null, ended: null, view: { started: true } });
  });

  it("takes the newest table, whichever answer arrives last, and reports a refused move", async () => {
    const newer: RoomView = { ...phoneView(dealt()), version: 9 };
    let refuse = false;
    answers((url) => {
      if (url === "/api/runs/action") return refuse ? [409, { error: "It is not your turn" }] : [200, newer];
      return [200, { ...newer, version: 4 }];
    });
    const { result } = renderHook(() => useRoom("sealed"));
    await tick(0);
    expect(result.current.view!.version).toBe(4);
    await act(async () => void (await result.current.act({ type: "win" })));
    await tick(POLL_MS);
    expect(result.current.view!.version).toBe(9);
    refuse = true;
    await act(async () => expect(await result.current.act({ type: "win" })).toBe(false));
    expect(result.current.error).toBe("It is not your turn");
  });
});
