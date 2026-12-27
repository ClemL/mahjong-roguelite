// @vitest-environment jsdom
import { act, render, renderHook, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { EXCHANGES, parlorAt } from "@/game/parlor";
import type { RunView } from "@/game/run";
import { useParlorClock } from "@/hooks/useParlorClock";
import { Parlor } from "../Parlor";

const run = (openFor = 0) => ({ id: "r", round: 2, parlor: { talk: [0, 1], rebuilt: {}, openFor } }) as unknown as RunView;

describe("the parlor beside the shop", () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  it("goes on by itself, a line at a time, without announcing each one", () => {
    render(<Parlor run={run()} openedAt={Date.now()} keep={4} />);
    const [first, second] = EXCHANGES[0].lines;
    expect(screen.getByText(first.text)).toBeTruthy();
    expect(screen.queryByText(second.text)).toBeNull();
    expect(screen.getByRole("log").getAttribute("aria-live")).toBe("off");
    act(() => void vi.advanceTimersByTime(parlorAt(run().parlor!, 0, 4).next + 5));
    expect(screen.getByText(second.text)).toBeTruthy();
    expect(screen.getByText(first.text)).toBeTruthy();
  });

  it("is quiet when table talk is off or the shop is shut", () => {
    const { container, rerender } = render(<Parlor run={run()} openedAt={null} keep={4} />);
    expect(container.innerHTML).toBe("");
    rerender(<Parlor run={{ ...run(), parlor: null }} openedAt={5} keep={4} />);
    expect(container.innerHTML).toBe("");
  });

  it("keeps its place through a stale view, and takes it up again on a screen that was reloaded", () => {
    const start = Date.now();
    const { result, rerender } = renderHook(({ r }) => useParlorClock(r), { initialProps: { r: run(0) } });
    vi.advanceTimersByTime(20_000);
    rerender({ r: run(0) });
    expect(result.current).toBe(start);
    expect(renderHook(() => useParlorClock(run(20_000))).result.current).toBe(start);
  });
});
