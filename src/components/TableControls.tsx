"use client";

/**
 * The table's own controls, shared by the bar above the felt and, on a
 * widescreen tablet, the side panel beside it — so the two can never offer
 * different buttons.
 */

import { isUnderWay } from "@/game/run";
import { type ReactNode, useEffect, useRef, useState } from "react";
import type { PublicPlayer, RoomView } from "@/game/room";
import { SEAT_NAMES, roundName } from "@/game/tiles";
import type { RoomApi } from "@/hooks/useRoom";
import type { AppearanceApi } from "@/hooks/useAppearance";
import type { FullscreenApi } from "@/hooks/useFullscreen";
import type { TabletDisplay } from "@/hooks/useLocalSetting";
import type { SoundToggle } from "@/hooks/useRoomSound";
import type { WakeLockState } from "@/hooks/useWakeLock";
import { isLastHand } from "./TableResult";
import { CodexButton } from "./Codex";
import { SettingsMenu } from "./SettingsMenu";
import { TableSettings } from "./TableSettings";
import { nextStep, roundLabel } from "./runText";
import { useBackToClose } from "./backToClose";

/** Who sits in a chair: the player's name, the opponent's name, or nobody while no phone is in it. */
export function occupantName(player: PublicPlayer): string {
  return player.occupant.name ?? (player.occupant.kind === "open" ? "Your seat" : SEAT_NAMES[player.seat]);
}

/** Said only when the screen may go dark mid-hand. */
export function WakeNote({ state }: { state: WakeLockState }) {
  if (state === "held") return null;
  return (
    <span className="tableview__wake" title="This device may sleep during a hand">
      {state === "unsupported"
        ? "Screen may sleep — this browser cannot keep it awake"
        : state === "denied"
          ? "Screen may sleep — the browser refused to keep it awake"
          : "Screen lock pending…"}
    </span>
  );
}

/** What the table reaches for between and during hands. */
export function TableActions({
  api,
  view,
  sheet,
}: {
  api: RoomApi;
  view: RoomView;
  sheet: { aside: boolean; show: () => void };
}) {
  const live = view.started && (view.phase === "action" || view.phase === "claiming");
  const running = view.run !== null && isUnderWay(view.run);
  return (
    <>
      {live ? (
        <button
          type="button"
          className={`btn btn--sm${view.paused ? " btn--primary" : ""}`}
          disabled={api.busy}
          onClick={() => void api.control({ type: view.paused ? "resume" : "pause" })}
        >
          {view.paused ? "Resume" : "Pause"}
        </button>
      ) : null}
      {sheet.aside ? (
        <button type="button" className="btn btn--sm" onClick={sheet.show}>
          {view.phase === "gameOver" ? "Round summary" : "Result"}
        </button>
      ) : null}
      {view.phase === "handOver" ? (
        <button
          type="button"
          className="btn btn--sm btn--primary"
          disabled={api.busy}
          onClick={() => void api.control({ type: "advance" })}
        >
          {nextStep(view, isLastHand(view)).label}
        </button>
      ) : null}
      {running ? (
        <button
          type="button"
          className="btn btn--sm btn--ghost"
          disabled={api.busy}
          onClick={() => {
            if (confirm("Give up this run? The rounds you have cleared still count. The one being played does not.")) {
              void api.control({ type: "giveUp" });
            }
          }}
        >
          Give up run
        </button>
      ) : null}
      {view.seated ? (
        <button
          type="button"
          className="btn btn--sm btn--ghost"
          disabled={api.busy}
          onClick={() => {
            if (confirm("Change phone? This frees your seat and shows the code again. The hand waits as it is.")) {
              void api.control({ type: "changePhone" });
            }
          }}
        >
          Change phone
        </button>
      ) : null}
    </>
  );
}

/** Full screen, and every setting behind the hamburger. */
export function TableMenu({
  api,
  view,
  sound,
  appearance,
  display,
  fullscreen,
}: {
  api: RoomApi;
  view: RoomView;
  sound?: SoundToggle;
  appearance: AppearanceApi;
  display: TabletDisplay;
  fullscreen: FullscreenApi;
}) {
  return (
    <>
      {fullscreen.supported && !fullscreen.active ? (
        <button type="button" className="btn btn--sm btn--ghost" onClick={fullscreen.enter}>
          Full screen
        </button>
      ) : null}
      <CodexButton config={view.config} run={view.run} />
      <SettingsMenu
        sheet={{
          title: "Table settings",
          subtitle: `${roundLabel(view.run)} · ${roundName(view.roundWind)} wind · hand ${view.handNumber}`,
        }}
      >
        <TableSettings api={api} view={view} sound={sound} appearance={appearance} display={display} />
      </SettingsMenu>
    </>
  );
}

/** Three dots, for the menu that holds the table's own controls. */
function MoreIcon() {
  return (
    <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="currentColor">
      <circle cx="5" cy="12" r="2" />
      <circle cx="12" cy="12" r="2" />
      <circle cx="19" cy="12" r="2" />
    </svg>
  );
}

/**
 * The table's controls folded into a corner of the felt: a button that opens
 * them over the cloth, and closes on Escape or a touch anywhere else. A corner
 * sits between two chairs and belongs to neither, and the controls are used a
 * few times a game, so they need not hold a bar across every hand.
 */
export function CornerMenu({
  label,
  alert,
  children,
}: {
  label: string;
  /** Something in the menu wants attention: marked on the button, and said in its name. */
  alert?: string | null;
  /** Given a way to close it, for what opens over the table in its place. */
  children: ReactNode | ((close: () => void) => ReactNode);
}) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useBackToClose(open, () => setOpen(false));
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    const onDown = (e: PointerEvent) => {
      const target = e.target as Element | null;
      if (!target || box.current?.contains(target)) return;
      // A sheet or dialog opened from the menu covers the screen; touching it
      // is not touching the felt.
      if (target.closest?.(".sheet__backdrop, .modal__backdrop, .drawer__backdrop, .film__backdrop")) return;
      setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", onDown);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", onDown);
    };
  }, [open]);
  return (
    <div className="corner-menu" ref={box}>
      <button
        type="button"
        className="felt__corner-btn"
        aria-label={alert ? `${label}: ${alert}` : label}
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        <MoreIcon />
        {alert ? <span className="felt__corner-alert" aria-hidden /> : null}
      </button>
      {open ? (
        <div className="corner-menu__panel" role="group" aria-label={label}>
          {typeof children === "function" ? children(() => setOpen(false)) : children}
        </div>
      ) : null}
    </div>
  );
}
