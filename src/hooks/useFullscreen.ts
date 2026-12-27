"use client";

import { useCallback, useEffect, useState } from "react";
import { pane, screenDocument } from "./oneScreen";

/** `lock` is missing from the DOM typings: only Chromium on Android honours it. */
type LockableOrientation = ScreenOrientation & { lock?: (orientation: string) => Promise<void> };

export interface FullscreenApi {
  /** False on iPhone, which only goes full screen from the home screen. */
  supported: boolean;
  active: boolean;
  /** Must be called from inside a tap or click — browsers refuse it otherwise. */
  enter: () => void;
  exit: () => void;
}

/**
 * Full screen, optionally pinned to landscape.
 *
 * Android only lets a page lock its orientation while it is full screen, so
 * the two are requested together. Where either is refused the caller's own
 * layout has to cope — the phone controller rotates itself with CSS.
 */
export function useFullscreen(orientation?: "landscape"): FullscreenApi {
  const [supported, setSupported] = useState(false);
  const [active, setActive] = useState(false);

  useEffect(() => {
    const doc = screenDocument();
    setSupported(
      doc.fullscreenEnabled === true &&
        typeof doc.documentElement.requestFullscreen === "function",
    );
    const update = () => setActive(doc.fullscreenElement !== null);
    update();
    doc.addEventListener("fullscreenchange", update);
    return () => doc.removeEventListener("fullscreenchange", update);
  }, []);

  const enter = useCallback(() => {
    const doc = screenDocument();
    const root = doc.documentElement;
    if (doc.fullscreenElement || typeof root.requestFullscreen !== "function") return;
    root
      .requestFullscreen({ navigationUI: "hide" })
      .then(() => {
        // One screen for both halves works either way up.
        if (orientation && !pane()) return (screen.orientation as LockableOrientation).lock?.(orientation);
      })
      .catch(() => {
        // Refused, or no orientation lock on this device. Not an error.
      });
  }, [orientation]);

  const exit = useCallback(() => {
    const doc = screenDocument();
    if (!doc.fullscreenElement) return;
    void doc.exitFullscreen().catch(() => {
      // Already on its way out.
    });
  }, []);

  return { supported, active, enter, exit };
}
