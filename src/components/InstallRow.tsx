"use client";

import { useSyncExternalStore } from "react";
import { INSTALL_EVENT, installHelp, promptInstall, readInstallStatus } from "./install";

/** The head script announces a new offer or an install; Chrome can also hand the tab over to the app. */
function subscribe(onChange: () => void) {
  window.addEventListener(INSTALL_EVENT, onChange);
  const standalone = window.matchMedia?.("(display-mode: standalone)");
  standalone?.addEventListener?.("change", onChange);
  return () => {
    window.removeEventListener(INSTALL_EVENT, onChange);
    standalone?.removeEventListener?.("change", onChange);
  };
}
const noSubscription = () => () => {};

/**
 * An iPhone keeps an installed app's storage apart from Safari's, and the app cannot open a scanned
 * code: a phone installed there could never sit down, so it is not offered.
 */
const isIphone = () => /iPhone|iPod/.test(navigator.userAgent);

async function install() {
  await promptInstall(window);
  // The outcome is on window now; tell the row to read it again.
  window.dispatchEvent(new Event(INSTALL_EVENT));
}

/**
 * Puts Mahjong on this device's home screen, where it opens as an app of its own: no address bar
 * to tap by accident mid-hand, and the room for it given back to the table. The browser's own
 * dialog does the installing; where the browser has not offered one, the row says where its menu
 * keeps the option. Android shares the browser's storage with the installed app, so the seat and
 * the settings carry over.
 *
 * In settings it says so once it is installed. `offer` is for the pages a
 * player passes through on the way in, where there is then nothing to say.
 */
export function InstallRow({ device, offer = false }: { device: "tablet" | "phone" | "device"; offer?: boolean }) {
  // Null on the server and before hydration: only the browser knows how the page is being viewed.
  const status = useSyncExternalStore(subscribe, () => readInstallStatus(window), () => null);
  const help = useSyncExternalStore(noSubscription, () => installHelp(navigator.userAgent), () => "");
  const iphone = useSyncExternalStore(noSubscription, isIphone, () => false);
  if (status === null || (device !== "tablet" && iphone) || (offer && status === "installed")) return null;

  const hint =
    status === "installed"
      ? "Running as an installed app."
      : status === "done"
        ? "Installed. Open Mahjong from the home screen or app drawer."
        : status === "available"
          ? `Puts Mahjong on this ${device}'s home screen. It opens on its own, without the browser's bars.`
          : help;
  return (
    <div className={`switch-row${offer ? " install-offer" : ""}`} role="group" aria-label="Install as an app">
      <span className="switch-row__text">
        <span className="switch-row__label">Install as an app</span>
        <span className="switch-row__hint" role={status === "done" ? "status" : undefined}>
          {hint}
        </span>
      </span>
      {status === "available" ? (
        <button type="button" className="btn btn--sm" onClick={() => void install()}>
          Install
        </button>
      ) : null}
    </div>
  );
}
