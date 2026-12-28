// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CHARMS } from "@/game/charms";
import { startRun } from "@/game/room";
import type { RoomView, Threat } from "@/game/room";
import { CharmPick } from "../Charms";
import { PhoneView } from "../PhoneView";
import { ThreatChoice, threatText } from "../ThreatChoice";
import { dealt, fakeApi, lobby, phoneView, sound } from "./fixtures";

afterEach(cleanup);

const THREAT: Threat = { seat: 2, faan: 3, tile: "dr", from: null, robbing: false, cost: 8 };
const nameOf = (seat: number) => ["Kris", "Rat", "Ox", "Pig"][seat];

describe("an opponent about to win", () => {
  it("says whose tile it is, seen from the player’s chair", () => {
    expect(threatText(THREAT, nameOf)).toBe("Ox is about to win 3 faan on their own draw, Red Dragon.");
    expect(threatText({ ...THREAT, from: 0 }, nameOf)).toBe("Ox is about to win 3 faan on your Red Dragon.");
    expect(threatText({ ...THREAT, from: 3 }, nameOf)).toBe("Ox is about to win 3 faan on Pig’s Red Dragon.");
    expect(threatText({ ...THREAT, from: 0, robbing: true }, nameOf)).toBe("Ox is about to win 3 faan by robbing your kong of Red Dragon.");
  });

  it("says what each answer costs", () => {
    const onAnswer = vi.fn();
    render(<ThreatChoice threat={THREAT} gems={1} busy={false} onAnswer={onAnswer} />);
    expect(screen.getByText(/1 of your 1 gem$/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Turn it away/ }));
    fireEvent.click(screen.getByRole("button", { name: /Let it win.*You pay 8/ }));
    expect(onAnswer.mock.calls).toEqual([[true], [false]]);
  });

  it("takes the place of everything else on the phone", () => {
    const base = phoneView(dealt());
    const view: RoomView = { ...base, threat: THREAT, charmMoves: { trades: [], redraw: true } };
    const api = fakeApi(view);
    render(<PhoneView api={api} view={view} sound={sound} />);
    expect(screen.queryByRole("button", { name: /Draw again/ })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /Turn it away/ }));
    expect(api.act).toHaveBeenCalledWith({ type: "threat", dismiss: true });
  });
});

describe("the perks before round 1", () => {
  it("offers three, and folds them away beside a shop once one is chosen", () => {
    const room = lobby();
    startRun(room, 42, 0);
    const run = phoneView(room).run!;
    const onChoose = vi.fn();
    const { rerender } = render(<CharmPick run={run} busy={false} onChoose={onChoose} />);
    const perks = within(screen.getByRole("region", { name: "Choose a perk" })).getAllByRole("button");
    expect(perks).toHaveLength(3);
    fireEvent.click(perks[1]);
    expect(onChoose).toHaveBeenCalledWith(run.charms[1]);

    rerender(<CharmPick run={{ ...run, charm: run.charms[1], offers: ["kong"] }} busy={false} onChoose={onChoose} />);
    expect(screen.queryByRole("region", { name: "Choose a perk" })).toBeNull();
    expect(screen.getByText(CHARMS[run.charms[1]].name)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Change perk" }));
    expect(screen.getAllByRole("button", { pressed: true })).toHaveLength(1);
  });

  it("puts the redraw on the phone while it may be used", () => {
    const base = phoneView(dealt());
    const view: RoomView = { ...base, charmMoves: { trades: [], redraw: true } };
    const api = fakeApi(view);
    render(<PhoneView api={api} view={view} sound={sound} />);
    fireEvent.click(screen.getByRole("button", { name: /Draw again instead/ }));
    expect(api.act).toHaveBeenCalledWith({ type: "redraw" });
  });
});
