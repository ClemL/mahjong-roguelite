import { test } from "vitest";
import assert from "node:assert/strict";
import { runInNewContext } from "node:vm";
import {
  INSTALL_CAPTURE_SCRIPT,
  INSTALL_EVENT,
  installHelp,
  isStandalone,
  promptInstall,
  readInstallStatus,
  type InstallPromptEvent,
  type InstallWindow,
} from "../install";

const UA = {
  chromeAndroid:
    "Mozilla/5.0 (Linux; Android 14; CPH2551) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36",
  samsung:
    "Mozilla/5.0 (Linux; Android 14; SM-X910) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/26.0 Chrome/122.0.0.0 Safari/537.36",
  firefoxAndroid: "Mozilla/5.0 (Android 14; Mobile; rv:132.0) Gecko/132.0 Firefox/132.0",
  edge: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0",
  chrome: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  firefox: "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:132.0) Gecko/20100101 Firefox/132.0",
};

type Fake = Window & InstallWindow;

/** A stand-in window: matchMedia answers for one display mode, events go to listeners. */
function fakeWindow(display?: string): Fake {
  const listeners: Record<string, ((e: { type: string }) => void)[]> = {};
  return {
    matchMedia: (query: string) => ({ matches: display !== undefined && query === `(display-mode: ${display})` }),
    navigator: {},
    addEventListener(type: string, fn: (e: { type: string }) => void) {
      (listeners[type] ??= []).push(fn);
    },
    dispatchEvent(e: { type: string }) {
      (listeners[e.type] ?? []).forEach((fn) => fn(e));
      return true;
    },
  } as unknown as Fake;
}

function offer(outcome: "accepted" | "dismissed", shown: { count: number }) {
  return {
    type: "beforeinstallprompt",
    prevented: false,
    preventDefault() {
      this.prevented = true;
    },
    prompt: async () => {
      shown.count++;
    },
    userChoice: Promise.resolve({ outcome }),
  };
}

test("each browser is told where its own install option is", () => {
  assert.match(installHelp(UA.chromeAndroid), /Chrome's menu \(⋮\), tap Add to Home screen, then Install/);
  assert.match(installHelp(UA.samsung), /Add page to, then Home screen/);
  assert.match(installHelp(UA.firefoxAndroid), /Firefox's menu/);
  assert.match(installHelp(UA.edge), /Edge's menu/);
  assert.match(installHelp(UA.chrome), /address bar/);
  assert.match(installHelp(UA.firefox), /Chrome or Edge/);
});

test("the head script keeps the browser's offer and holds back its banner", () => {
  const win = fakeWindow();
  runInNewContext(INSTALL_CAPTURE_SCRIPT, {
    window: win,
    Event: class {
      type: string;
      constructor(type: string) {
        this.type = type;
      }
    },
  });
  let announced = 0;
  win.addEventListener(INSTALL_EVENT, () => announced++);
  const event = offer("accepted", { count: 0 });
  win.dispatchEvent(event as unknown as Event);
  assert.equal(event.prevented, true);
  assert.equal(win.__installPrompt, event);
  assert.equal(announced, 1);
  assert.equal(readInstallStatus(win), "available");

  win.dispatchEvent({ type: "appinstalled" } as Event);
  assert.equal(win.__installPrompt, null);
  assert.equal(readInstallStatus(win), "done");
  assert.equal(announced, 2);
});

test("an installed app is recognised, and a full-screen tab is not mistaken for one", () => {
  assert.equal(isStandalone(fakeWindow("standalone")), true);
  assert.equal(isStandalone(fakeWindow("minimal-ui")), true);
  assert.equal(isStandalone(fakeWindow("fullscreen")), false);
  assert.equal(isStandalone(fakeWindow()), false);
  assert.equal(readInstallStatus(fakeWindow("standalone")), "installed");
});

test("accepting the browser's dialog marks the app installed", async () => {
  const win = fakeWindow();
  const shown = { count: 0 };
  win.__installPrompt = offer("accepted", shown) as unknown as InstallPromptEvent;
  assert.equal(await promptInstall(win), "done");
  assert.equal(shown.count, 1);
});

test("a prompt is shown once, and declining it leaves the written steps", async () => {
  const win = fakeWindow();
  const shown = { count: 0 };
  win.__installPrompt = offer("dismissed", shown) as unknown as InstallPromptEvent;
  assert.equal(await promptInstall(win), "manual");
  assert.equal(win.__installPrompt, null);
  assert.equal(await promptInstall(win), "manual");
  assert.equal(shown.count, 1);
});
