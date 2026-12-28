// @vitest-environment jsdom
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { INSTALL_EVENT, type InstallWindow } from "../install";
import { InstallRow } from "../InstallRow";

const win = window as Window & InstallWindow;

function offer(outcome: "accepted" | "dismissed") {
  const prompt = vi.fn(() => Promise.resolve());
  act(() => {
    win.__installPrompt = Object.assign(new Event("beforeinstallprompt"), {
      prompt,
      userChoice: Promise.resolve({ outcome }),
    });
    window.dispatchEvent(new Event(INSTALL_EVENT));
  });
  return prompt;
}

afterEach(() => {
  win.__installPrompt = null;
  win.__appInstalled = false;
});

describe("InstallRow", () => {
  it("names the browser's menu option when no install has been offered", () => {
    render(<InstallRow device="tablet" />);
    const row = screen.getByRole("group", { name: "Install as an app" });
    expect(within(row).queryByRole("button")).toBeNull();
    expect(row.textContent).toMatch(/Chrome or Edge|address bar|Add to Home screen/);
  });

  it("opens the browser's dialog when one is offered, and says when it worked", async () => {
    render(<InstallRow device="phone" />);
    const prompt = offer("accepted");
    const row = screen.getByRole("group", { name: "Install as an app" });
    expect(row.textContent).toContain("this phone's home screen");
    await act(async () => fireEvent.click(within(row).getByRole("button", { name: "Install" })));
    expect(prompt).toHaveBeenCalledTimes(1);
    expect(within(row).getByRole("status").textContent).toContain("Installed.");
  });

  it("goes back to the written steps when the dialog is declined", async () => {
    render(<InstallRow device="tablet" />);
    offer("dismissed");
    const row = screen.getByRole("group", { name: "Install as an app" });
    await act(async () => fireEvent.click(within(row).getByRole("button", { name: "Install" })));
    expect(within(row).queryByRole("button")).toBeNull();
  });

  it("is not offered on an iPhone in the player's hand, which could not scan the table's code from the app", () => {
    vi.spyOn(window.navigator, "userAgent", "get").mockReturnValue("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)");
    const { unmount } = render(<InstallRow device="phone" />);
    expect(screen.queryByRole("group", { name: "Install as an app" })).toBeNull();
    unmount();
    const start = render(<InstallRow device="device" offer />);
    expect(screen.queryByRole("group", { name: "Install as an app" })).toBeNull();
    start.unmount();
    render(<InstallRow device="tablet" />);
    expect(screen.getByRole("group", { name: "Install as an app" })).toBeTruthy();
  });

  it("offers itself on the way in, until it is the app that is running", () => {
    vi.restoreAllMocks();
    const { unmount } = render(<InstallRow device="device" offer />);
    offer("accepted");
    expect(screen.getByRole("group", { name: "Install as an app" }).textContent).toContain("this device's home screen");
    unmount();
    const before = window.matchMedia;
    window.matchMedia = ((query: string) => ({ matches: query.includes("standalone") })) as unknown as typeof window.matchMedia;
    render(<InstallRow device="device" offer />);
    expect(screen.queryByRole("group", { name: "Install as an app" })).toBeNull();
    window.matchMedia = before;
  });
});
