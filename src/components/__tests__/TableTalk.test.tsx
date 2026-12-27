// @vitest-environment jsdom
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { STORY_ROUNDS } from "@/game/story";
import { chatter, handRemark, openingLines } from "@/game/banter";
import { OPPONENTS } from "@/game/opponents";
import { drain, nextMoveAt, play } from "@/game/room";
import type { RoomView } from "@/game/room";
import { remarkMs } from "@/hooks/useRemarks";
import { PhoneView } from "../PhoneView";
import { MeetOpponents } from "../TableTalk";
import { TableResult } from "../TableResult";
import { NAMES, dealt, fakeApi, phoneView, playOut, sound, tableView } from "./fixtures";

describe("meeting the opponents", () => {
  it("tells the round's part of the story line by line, with each speaker's picture, and leaves when the player is ready", () => {
    const view = tableView(dealt());
    const { container } = render(<MeetOpponents view={view} on hidden={false} />);
    const said = openingLines(view);
    const sides = new Map<string, string>();
    said.forEach((r, i) => {
      const dialog = within(screen.getByRole("dialog", { name: /, part 1$/ }));
      expect(dialog.getByText(OPPONENTS[r.sign].name)).toBeTruthy();
      expect(dialog.getByText(r.text)).toBeTruthy();
      const bust = container.querySelector(".meet__bust")!;
      expect(bust.getAttribute("data-sign")).toBe(r.sign);
      // Nobody changes sides halfway through a conversation.
      const side = bust.className.includes("--right") ? "right" : "left";
      expect(sides.get(r.sign) ?? side).toBe(side);
      sides.set(r.sign, side);
      fireEvent.click(dialog.getByRole("button", { name: i < said.length - 1 ? "Next" : "Play" }));
    });
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("says what each has become, not only by color, and shows the rebuilt picture", () => {
    const room = dealt();
    room.run!.round = STORY_ROUNDS + 1;
    const { container } = render(<MeetOpponents view={tableView(room)} on hidden={false} />);
    // Past the story they introduce themselves.
    expect(screen.getByRole("dialog", { name: "Meet your opponents" })).toBeTruthy();
    for (const [form, label, button] of [["neon", "Upgrade 2 · Neon", "Next"], ["neon", "Upgrade 2 · Neon", "Next"], ["demon", "Boss · Demon", "Play"]]) {
      expect(screen.getByText(label)).toBeTruthy();
      expect(container.querySelector(".meet__bust")!.getAttribute("style")).toContain(`/opponents/${form}/`);
      fireEvent.click(screen.getByRole("button", { name: button }));
    }
  });

  it("can be skipped, gives way to the first tile thrown, comes back for a new round, and can be switched off", () => {
    const room = dealt();
    const view = tableView(room);
    const { rerender } = render(<MeetOpponents view={view} on hidden={false} />);
    fireEvent.click(screen.getByRole("button", { name: "Skip" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    const next: RoomView = { ...view, gameId: view.gameId + 1 };
    rerender(<MeetOpponents view={next} on hidden={false} />);
    expect(screen.getByRole("dialog")).toBeTruthy();
    rerender(<MeetOpponents view={next} on={false} hidden={false} />);
    expect(screen.queryByRole("dialog")).toBeNull();
    rerender(<MeetOpponents view={next} on hidden={false} />);
    play(room, { type: "discard", tileId: room.state.players[0].hand[0].id }, Date.now());
    rerender(<MeetOpponents view={{ ...tableView(room), gameId: next.gameId }} on hidden={false} />);
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});

describe("remarks", () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => {
    vi.useRealTimers();
    window.localStorage.clear();
  });

  /** Two views with something said between them. */
  function remarked(): [RoomView, RoomView] {
    for (let seed = 1; seed < 60; seed += 1) {
      const now = Date.now();
      const room = dealt(seed, now);
      play(room, { type: "discard", tileId: room.state.players[0].hand[0].id }, now);
      let before = phoneView(room, now);
      for (let at = now, i = 0; i < 40 && nextMoveAt(room) !== 0; i += 1) {
        at = Math.max(at + 1, nextMoveAt(room));
        drain(room, at);
        const view = phoneView(room, at);
        if (chatter(before, view)) return [before, view];
        before = view;
      }
    }
    throw new Error("nobody said anything");
  }

  it("pop up on the phone beside the speaker's picture, then go", () => {
    const [before, view] = remarked();
    const said = chatter(before, view)!;
    const { rerender } = render(<PhoneView api={fakeApi(before)} view={before} sound={sound} />);
    expect(screen.queryByText(said.text)).toBeNull();
    rerender(<PhoneView api={fakeApi(view)} view={view} sound={sound} />);
    const bubble = screen.getByText(said.text).closest(".chat")!;
    expect(bubble.textContent).toContain(OPPONENTS[said.sign].name);
    expect(bubble.querySelector(".portrait")!.getAttribute("data-sign")).toBe(said.sign);
    act(() => void vi.advanceTimersByTime(remarkMs(said.text) + 10));
    expect(screen.queryByText(said.text)).toBeNull();
  });

  it("stay away once table talk is switched off", () => {
    window.localStorage.setItem("hk-mahjong.table-talk", "off");
    const [before, view] = remarked();
    const { rerender, container } = render(<PhoneView api={fakeApi(before)} view={before} sound={sound} />);
    rerender(<PhoneView api={fakeApi(view)} view={view} sound={sound} />);
    expect(container.querySelector(".chat")).toBeNull();
  });

  it("are printed with a hand's result on the tablet", () => {
    const room = dealt();
    const view = tableView(room, playOut(room, Date.now()));
    const said = handRemark(view)!;
    render(<TableResult view={view} name={(s) => NAMES[s]} tile={30} onHide={() => {}} onNextHand={() => {}} busy={false} remark={said} />);
    expect(screen.getByText(said.text)).toBeTruthy();
  });
});
