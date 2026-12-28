// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { TutorialButton } from "../Tutorial";
import { lobby, phoneView } from "./fixtures";
import { startRun } from "@/game/room";

const opening = () => {
  const room = lobby();
  startRun(room, 42, 0);
  return phoneView(room).run!;
};
const button = (name: string) => screen.getByRole("button", { name });

describe("the tutorial", () => {
  beforeEach(() => window.localStorage.clear());

  it("opens by itself before a first run and goes through all four", () => {
    render(<TutorialButton run={opening()} opens />);
    for (const title of ["Objectives", "Perks", "Gems"]) {
      expect(screen.getByRole("dialog", { name: title })).toBeTruthy();
      fireEvent.click(button("Next"));
    }
    expect(screen.getByRole("dialog", { name: "The shop" })).toBeTruthy();
    fireEvent.click(button("Back"));
    expect(screen.getByRole("dialog", { name: "Gems" })).toBeTruthy();
    fireEvent.click(button("Next"));
    fireEvent.click(button("Done"));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("can be skipped at once, stays away after that, and comes back when asked for", () => {
    const first = render(<TutorialButton run={opening()} opens />);
    fireEvent.click(button("Skip tutorial"));
    expect(screen.queryByRole("dialog")).toBeNull();
    first.unmount();
    render(<TutorialButton run={opening()} opens />);
    expect(screen.queryByRole("dialog")).toBeNull();
    fireEvent.click(button("Tutorial"));
    expect(screen.getByRole("dialog", { name: "Objectives" })).toBeTruthy();
  });

  it("waits to be asked where there is no run about to begin", () => {
    render(<TutorialButton run={null} opens />);
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});
