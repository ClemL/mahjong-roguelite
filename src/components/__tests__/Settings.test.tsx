// @vitest-environment jsdom
import { act, fireEvent, render, renderHook, screen, within } from "@testing-library/react";
import { describe, expect, it, onTestFinished, vi } from "vitest";
import { DEFAULT_APPEARANCE } from "@/game/appearance";
import type { AppearanceApi } from "@/hooks/useAppearance";
import { type PhoneDisplay, type TabletDisplay, usePhoneDisplay } from "@/hooks/useLocalSetting";
import { TableSettings } from "../TableSettings";
import { PhoneSettings } from "../PhoneSettings";
import { fakeApi, lobby, sound, tableView } from "./fixtures";

const appearance: AppearanceApi = { appearance: DEFAULT_APPEARANCE, set: vi.fn(), replace: vi.fn(), reset: vi.fn() };

function tabletDisplay(): TabletDisplay {
  return {
    turnGlow: "on",
    setTurnGlow: vi.fn(),
    wall: "on",
    setWall: vi.fn(),
    density: "normal",
    setDensity: vi.fn(),
    callouts: "on",
    setCallouts: vi.fn(),
    announce: "off",
    setAnnounce: vi.fn(),
    language: "cantonese",
    setLanguage: vi.fn(),
  };
}

function phoneDisplay(): PhoneDisplay {
  return {
    playLog: "on",
    setPlayLog: vi.fn(),
    size: "standard",
    setSize: vi.fn(),
    zoomOut: "0",
    setZoomOut: vi.fn(),
    stretch: "off",
    setStretch: vi.fn(),
    vibrate: "on",
    setVibrate: vi.fn(),
    keepAwake: "off",
    setKeepAwake: vi.fn(),
    setHints: "on",
    setSetHints: vi.fn(),
    helper: "on",
    setHelper: vi.fn(),
    takeBack: "off",
    setTakeBack: vi.fn(),
    takeBackLocked: false,
    ponds: "off",
    setPonds: vi.fn(),
    pondOrder: "thrown",
    setPondOrder: vi.fn(),
  };
}

describe("the table's settings", () => {
  it("moves between sections from the rail, by tap or by arrow key", () => {
    const view = tableView(lobby());
    const api = fakeApi(view);
    const display = tabletDisplay();
    render(<TableSettings api={api} view={view} sound={sound} appearance={appearance} display={display} />);

    const pace = screen.getByRole("tab", { name: /^Pace & play/ });
    expect(pace.getAttribute("aria-selected")).toBe("true");
    fireEvent.click(within(screen.getByRole("group", { name: "Speed" })).getByRole("button", { name: "Fast" }));
    expect(api.control).toHaveBeenCalledWith({ type: "speed", value: 4 });
    fireEvent.click(screen.getByRole("switch", { name: "Take back a discard" }));
    expect(api.control).toHaveBeenCalledWith({ type: "takeBack", value: false });
    fireEvent.click(screen.getByRole("switch", { name: "Achievements" }));
    expect(api.control).toHaveBeenCalledWith({ type: "achievements", value: false });

    fireEvent.keyDown(pace, { key: "ArrowDown" });
    const tablet = screen.getByRole("tab", { name: /This tablet/ });
    expect(tablet.getAttribute("aria-selected")).toBe("true");
    expect(document.activeElement).toBe(tablet);
    fireEvent.click(screen.getByRole("switch", { name: "Wall" }));
    expect(display.setWall).toHaveBeenCalledWith("off");
    fireEvent.click(screen.getByRole("switch", { name: "Spoken calls" }));
    expect(display.setCallouts).toHaveBeenCalledWith("off");
  });

  it("shows the rules a run is played by, with nothing to change", () => {
    const view = tableView(lobby());
    render(<TableSettings api={fakeApi(view)} view={view} sound={sound} appearance={appearance} display={tabletDisplay()} />);
    fireEvent.click(screen.getByRole("tab", { name: /^Rules & faan/ }));
    const panel = within(screen.getByRole("tabpanel"));
    expect(panel.getAllByText(/faan/).length).toBeGreaterThan(0);
    expect(panel.queryAllByRole("switch")).toEqual([]);
    expect(panel.queryByRole("group", { name: "Minimum faan" })).toBeNull();
  });
});

describe("announcing discards", () => {
  it("offers no announcement or three speaking speeds, Cantonese or English, and says when the sound has silenced it", () => {
    const view = tableView(lobby());
    const display = tabletDisplay();
    const { unmount } = render(
      <TableSettings api={fakeApi(view)} view={view} sound={sound} appearance={appearance} display={display} />,
    );
    fireEvent.click(screen.getByRole("tab", { name: /This tablet/ }));
    const announce = screen.getByRole("group", { name: "Announce discards" });
    expect(within(announce).getAllByRole("button").map((b) => b.textContent)).toEqual(["Off", "Slow", "Normal", "Fast"]);
    expect(within(announce).getByRole("button", { name: "Off" }).getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(within(announce).getByRole("button", { name: "Fast" }));
    expect(display.setAnnounce).toHaveBeenCalledWith("fast");
    // Cantonese unless English is chosen, for the calls and the discards alike.
    const language = screen.getByRole("group", { name: "Spoken language" });
    expect(within(language).getByRole("button", { name: /^Cantonese/ }).getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(within(language).getByRole("button", { name: "English" }));
    expect(display.setLanguage).toHaveBeenCalledWith("english");
    unmount();

    // Chosen, but the tablet is muted: the setting says why nothing is heard.
    render(
      <TableSettings
        api={fakeApi(view)}
        view={view}
        sound={{ muted: true, setMuted: vi.fn() }}
        appearance={appearance}
        display={{ ...display, announce: "slow" }}
      />,
    );
    fireEvent.click(screen.getByRole("tab", { name: /This tablet/ }));
    expect(screen.getByText("Silent while the sound is off")).toBeTruthy();
    expect(screen.getByRole("tab", { name: /This tablet/ }).textContent).toContain("discards announced");
  });
});

describe("this tablet's size", () => {
  it("offers cosy, normal, compact and extra compact, and says which is in use", () => {
    const view = tableView(lobby());
    const display = tabletDisplay();
    render(<TableSettings api={fakeApi(view)} view={view} sound={sound} appearance={appearance} display={display} />);
    fireEvent.click(screen.getByRole("tab", { name: /This tablet/ }));
    const size = screen.getByRole("group", { name: "Size" });
    expect(within(size).getAllByRole("button").map((b) => b.textContent)).toEqual([
      "Cosy",
      "Normal",
      "Compact",
      "Extra compact",
    ]);
    fireEvent.click(within(size).getByRole("button", { name: "Extra compact" }));
    expect(display.setDensity).toHaveBeenCalledWith("extra");
    expect(screen.getByRole("tab", { name: /This tablet/ }).textContent).toContain("Normal");
  });
});

describe("a phone's settings", () => {
  it("offers the discards beside the hand only where the screen has room, and their order wherever the helper is on", () => {
    const config = tableView(lobby()).config;
    const display = phoneDisplay();
    const height = window.innerHeight;
    onTestFinished(() => {
      Object.defineProperty(window, "innerHeight", { configurable: true, value: height });
    });

    Object.defineProperty(window, "innerHeight", { configurable: true, value: 390 });
    const { unmount } = render(<PhoneSettings sound={sound} config={config} appearance={appearance} display={display} />);
    expect(screen.getByRole("switch", { name: "Discards beside your hand" })).toHaveProperty("disabled", true);
    expect(screen.getByText(/Swipe right across the middle of the screen to see them/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "By suit" }));
    expect(display.setPondOrder).toHaveBeenCalledWith("sorted");
    fireEvent.click(screen.getByRole("button", { name: "By tile" }));
    expect(display.setPondOrder).toHaveBeenCalledWith("pooled");
    unmount();

    // Without the helper the discards stay as thrown, and the setting says how to sort them.
    const { unmount: away } = render(
      <PhoneSettings sound={sound} config={config} appearance={appearance} display={{ ...display, helper: "off", pondOrder: "pooled" }} />,
    );
    const order = screen.getByRole("group", { name: "Discard order" });
    expect(within(order).getByRole("button", { name: "As thrown" }).getAttribute("aria-pressed")).toBe("true");
    expect(within(order).getByRole("button", { name: "By tile" })).toHaveProperty("disabled", true);
    expect(screen.getByText(/Turn on the helper, under Assists, to sort them/)).toBeTruthy();
    away();

    Object.defineProperty(window, "innerHeight", { configurable: true, value: 780 });
    render(<PhoneSettings sound={sound} config={config} appearance={appearance} display={display} />);
    const beside = screen.getByRole("switch", { name: "Discards beside your hand" });
    expect(beside).toHaveProperty("disabled", false);
    fireEvent.click(beside);
    expect(display.setPonds).toHaveBeenCalledWith("on");
  });

  it("groups the phone's own settings, each a switch or a choice", () => {
    const display = phoneDisplay();
    const layout = { layout: "rail" as const, setLayout: vi.fn() };
    render(
      <PhoneSettings
        sound={sound}
        config={tableView(lobby()).config}
        appearance={appearance}
        display={display}
        layout={layout}
      />,
    );
    for (const group of ["On this phone", "Your hand", "Assists"]) {
      expect(screen.getByRole("heading", { name: group })).toBeTruthy();
    }
    fireEvent.click(screen.getByRole("switch", { name: "Helper" }));
    expect(display.setHelper).toHaveBeenCalledWith("off");
    fireEvent.click(within(screen.getByRole("group", { name: "Button size" })).getByRole("button", { name: "Comfy" }));
    expect(display.setSize).toHaveBeenCalledWith("comfy");
    fireEvent.click(within(screen.getByRole("group", { name: "Zoom out" })).getByRole("button", { name: "10%" }));
    expect(display.setZoomOut).toHaveBeenCalledWith("10");
    fireEvent.click(within(screen.getByRole("group", { name: "Layout" })).getByRole("button", { name: "Shelves" }));
    expect(layout.setLayout).toHaveBeenCalledWith("shelves");
    fireEvent.click(screen.getByRole("switch", { name: "Stretch to the edges" }));
    expect(display.setStretch).toHaveBeenCalledWith("on");
    // Set hints are one of the assists now.
    const assists = screen.getByRole("heading", { name: "Assists" }).parentElement!;
    expect(within(assists).getByRole("switch", { name: "Set hints" })).toBeTruthy();
  });

  it("changes the player's name at any point, keeping what was typed if the room refuses it", async () => {
    const config = tableView(lobby()).config;
    const onRename = vi.fn(async () => false);
    const { rerender } = render(
      <PhoneSettings sound={sound} config={config} appearance={appearance} name="Srnii" onRename={onRename} />,
    );
    const you = screen.getByRole("heading", { name: "You" }).parentElement!;
    const box = within(you).getByRole("textbox", { name: "Your name" });
    const save = within(you).getByRole("button", { name: "Save" });
    expect(box).toHaveProperty("value", "Srnii");
    // Nothing to save until the name is changed, and never a blank one.
    expect(save).toHaveProperty("disabled", true);
    fireEvent.change(box, { target: { value: "   " } });
    expect(save).toHaveProperty("disabled", true);
    fireEvent.change(box, { target: { value: "  Srini " } });
    expect(save).toHaveProperty("disabled", false);

    // Refused: the typed name stays to send again, and the reason is said beside it.
    await act(async () => fireEvent.click(save));
    expect(onRename).toHaveBeenCalledWith("Srini");
    rerender(
      <PhoneSettings
        sound={sound}
        config={config}
        appearance={appearance}
        name="Srnii"
        onRename={onRename}
        error="Could not reach the table"
      />,
    );
    expect(box).toHaveProperty("value", "  Srini ");
    expect(within(you).getByRole("alert").textContent).toContain("Could not reach the table");

    // Taken: the box shows the name the room gave back, number and all.
    onRename.mockResolvedValueOnce(true);
    await act(async () => fireEvent.submit(box));
    rerender(<PhoneSettings sound={sound} config={config} appearance={appearance} name="Srini 2" onRename={onRename} />);
    expect(box).toHaveProperty("value", "Srini 2");
    expect(within(you).queryByRole("alert")).toBeNull();
  });

  it("has no name to change where nobody is seated", () => {
    render(<PhoneSettings sound={sound} config={tableView(lobby()).config} appearance={appearance} />);
    expect(screen.queryByRole("heading", { name: "You" })).toBeNull();
  });

  it("keeps the screen awake and goes full screen from the settings, not the bar", () => {
    const display = phoneDisplay();
    const fullscreen = { supported: true, active: false, enter: vi.fn(), exit: vi.fn() };
    const { rerender } = render(
      <PhoneSettings sound={sound} config={tableView(lobby()).config} appearance={appearance} display={display} fullscreen={fullscreen} />,
    );
    fireEvent.click(screen.getByRole("switch", { name: "Keep awake" }));
    expect(display.setKeepAwake).toHaveBeenCalledWith("on");
    fireEvent.click(screen.getByRole("switch", { name: "Full screen" }));
    expect(fullscreen.enter).toHaveBeenCalled();

    const on = { ...fullscreen, active: true };
    rerender(
      <PhoneSettings
        sound={sound}
        config={tableView(lobby()).config}
        appearance={appearance}
        display={{ ...display, keepAwake: "on" }}
        fullscreen={on}
        wakeLock="unsupported"
      />,
    );
    fireEvent.click(screen.getByRole("switch", { name: "Full screen" }));
    expect(on.exit).toHaveBeenCalled();
    // A browser that cannot hold the screen on says so rather than pretending.
    const awake = screen.getByRole("switch", { name: "Keep awake" });
    expect(awake).toHaveProperty("disabled", true);
    expect(screen.getByText("This browser cannot keep the screen on")).toBeTruthy();
  });

  it("offers take back as an assist, always on for Louis, and off when the table says so", () => {
    const display = phoneDisplay();
    const config = tableView(lobby()).config;
    const { rerender } = render(<PhoneSettings sound={sound} config={config} appearance={appearance} display={display} />);
    const assists = () => screen.getByRole("heading", { name: "Assists" }).parentElement!;
    fireEvent.click(within(assists()).getByRole("switch", { name: "Take back" }));
    expect(display.setTakeBack).toHaveBeenCalledWith("on");

    rerender(
      <PhoneSettings sound={sound} config={config} appearance={appearance} display={{ ...display, takeBack: "on", takeBackLocked: true }} />,
    );
    const louis = within(assists()).getByRole("switch", { name: "Take back" });
    expect(louis.getAttribute("aria-checked")).toBe("true");
    expect(louis).toHaveProperty("disabled", true);
    expect(screen.getByText("Always on for Louis")).toBeTruthy();

    rerender(<PhoneSettings sound={sound} config={config} appearance={appearance} display={display} tableTakeBack={false} />);
    expect(within(assists()).getByRole("switch", { name: "Take back" })).toHaveProperty("disabled", true);
    expect(screen.getByText("Take back is switched off on the tablet")).toBeTruthy();
  });

  it("starts every assist off, but on for the players who get them, until a choice is made", () => {
    const plain = renderHook(() => usePhoneDisplay("Kris")).result.current;
    expect([plain.setHints, plain.helper, plain.takeBack]).toEqual(["off", "off", "off"]);
    const lucy = renderHook(() => usePhoneDisplay(" lucy ")).result.current;
    expect([lucy.setHints, lucy.helper, lucy.takeBack]).toEqual(["on", "on", "on"]);
    // Louis has take back whatever has been chosen, and only take back.
    window.localStorage.setItem("hk-mahjong.take-back", "off");
    try {
      const louis = renderHook(() => usePhoneDisplay("Louis")).result.current;
      expect([louis.takeBack, louis.takeBackLocked, louis.helper]).toEqual(["on", true, "off"]);
      expect(renderHook(() => usePhoneDisplay("Kris")).result.current.takeBack).toBe("off");
    } finally {
      window.localStorage.removeItem("hk-mahjong.take-back");
    }
    window.localStorage.setItem("hk-mahjong.set-hints", "on");
    try {
      expect(renderHook(() => usePhoneDisplay("Kris")).result.current.setHints).toBe("on");
    } finally {
      window.localStorage.removeItem("hk-mahjong.set-hints");
    }
  });

  it("says so when the browser cannot vibrate, rather than offering a switch that does nothing", () => {
    // jsdom, like an iPhone, has no navigator.vibrate.
    render(<PhoneSettings sound={sound} config={tableView(lobby()).config} appearance={appearance} display={phoneDisplay()} />);
    const vibrate = screen.getByRole("switch", { name: "Vibrate" });
    expect(vibrate).toHaveProperty("disabled", true);
    expect(vibrate.getAttribute("aria-checked")).toBe("false");
    expect(screen.getByText(/iPhones never can/)).toBeTruthy();
  });
});

describe("text size", () => {
  const html = () => document.documentElement;
  const sizes = (group: HTMLElement) => within(group).getAllByRole("button").map((b) => b.textContent);

  it("is a choice on the tablet, from 70% to 130%, kept on <html> and in this device's storage", () => {
    onTestFinished(() => {
      localStorage.clear();
      html().removeAttribute("data-text");
    });
    const view = tableView(lobby());
    render(<TableSettings api={fakeApi(view)} view={view} sound={sound} appearance={appearance} display={tabletDisplay()} />);
    fireEvent.click(screen.getByRole("tab", { name: /This tablet/ }));
    const group = screen.getByRole("group", { name: "Text size" });
    expect(sizes(group)).toEqual(["70%", "80%", "90%", "100%", "115%", "130%"]);
    fireEvent.click(within(group).getByRole("button", { name: "70%" }));
    expect(html().getAttribute("data-text")).toBe("70");
    expect(localStorage.getItem("hk-mahjong.text-size")).toBe("70");
    fireEvent.click(within(group).getByRole("button", { name: "100%" }));
    expect(html().hasAttribute("data-text")).toBe(false);
  });

  it("is a choice on a phone, beside the button size", () => {
    onTestFinished(() => {
      localStorage.clear();
      html().removeAttribute("data-text");
    });
    const config = tableView(lobby()).config;
    render(<PhoneSettings sound={sound} config={config} appearance={appearance} display={phoneDisplay()} />);
    const group = screen.getByRole("group", { name: "Text size" });
    expect(sizes(group)).toEqual(["70%", "80%", "90%", "100%", "115%", "130%"]);
    fireEvent.click(within(group).getByRole("button", { name: "130%" }));
    expect(html().getAttribute("data-text")).toBe("130");
  });

  it("applies a saved size before first paint, and only a listed one", async () => {
    const { TEXT_SIZE_INIT_SCRIPT } = await import("@/hooks/textSize");
    onTestFinished(() => {
      localStorage.clear();
      html().removeAttribute("data-text");
    });
    const run = (stored: string | null) => {
      html().removeAttribute("data-text");
      if (stored === null) localStorage.removeItem("hk-mahjong.text-size");
      else localStorage.setItem("hk-mahjong.text-size", stored);
      new Function(TEXT_SIZE_INIT_SCRIPT)();
      return html().getAttribute("data-text");
    };
    expect(run("80")).toBe("80");
    expect(run("100")).toBeNull();
    expect(run("75")).toBeNull();
    expect(run("<script>")).toBeNull();
    expect(run(null)).toBeNull();
  });
});
