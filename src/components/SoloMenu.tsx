"use client";

import type { ReactNode } from "react";
import type { RoomView } from "@/game/room";
import { isUnderWay } from "@/game/run";
import { roundName, tileGlyph } from "@/game/tiles";
import type { FullscreenApi } from "@/hooks/useFullscreen";
import type { RoomApi } from "@/hooks/useRoom";
import type { WakeLockState } from "@/hooks/useWakeLock";
import { CodexButton } from "./Codex";
import { BossNote } from "./RunKinds";
import { UpgradeList } from "./Shop";
import { CornerMenu, WakeNote } from "./TableControls";
import { roundLabel } from "./runText";

/**
 * Everything on one screen that is not the hand being played: the run so far,
 * the pages that open over the table, and what a tablet's own menu would hold.
 */
export function SoloMenu({
  view,
  api,
  fullscreen,
  wakeLock,
  discards,
  summary,
  hand,
  children,
}: {
  view: RoomView;
  api: RoomApi;
  fullscreen: FullscreenApi;
  wakeLock: WakeLockState | null;
  /** Everyone's discards, to be sorted and counted. */
  discards: () => void;
  /** The objectives, the chips and the achievements. */
  summary: () => void;
  hand: { hidden: boolean; toggle: () => void };
  /** The settings, behind their own button. */
  children: ReactNode;
}) {
  const live = view.phase === "action" || view.phase === "claiming";
  return (
    <CornerMenu label="Menu" alert={wakeLock === null || wakeLock === "held" ? null : "the screen may sleep"}>
      {(close) => (
        <>
          <div className="corner-menu__head">
            <span className="tableview__code">{roundLabel(view.run)}</span>
            <span className="stat__value">
              {tileGlyph(view.roundWind)} {roundName(view.roundWind)} · hand {view.handNumber}
            </span>
            <span className="seat__meta">{view.wallCount} tiles left</span>
          </div>
          <BossNote run={view.run} />
          {view.run ? <UpgradeList run={view.run} /> : null}
          <div className="actions">
            {live ? (
              <button
                type="button"
                className={`btn btn--sm${view.paused ? " btn--primary" : ""}`}
                disabled={api.busy}
                onClick={() => {
                  void api.control({ type: view.paused ? "resume" : "pause" });
                  close();
                }}
              >
                {view.paused ? "Resume" : "Pause"}
              </button>
            ) : null}
            <button
              type="button"
              className="btn btn--sm btn--ghost"
              onClick={() => {
                close();
                summary();
              }}
            >
              Objectives and chips
            </button>
            <button
              type="button"
              className="btn btn--sm btn--ghost"
              onClick={() => {
                close();
                discards();
              }}
            >
              Sort the discards
            </button>
            <button
              type="button"
              className="btn btn--sm btn--ghost"
              onClick={() => {
                close();
                hand.toggle();
              }}
            >
              {hand.hidden ? "Show hand" : "Hide hand"}
            </button>
            {fullscreen.supported && !fullscreen.active ? (
              <button type="button" className="btn btn--sm btn--ghost" onClick={fullscreen.enter}>
                Full screen
              </button>
            ) : null}
            <CodexButton config={view.config} run={view.run} />
            {children}
            {view.run && isUnderWay(view.run) ? (
              <button
                type="button"
                className="btn btn--sm btn--ghost"
                disabled={api.busy}
                onClick={() => {
                  if (confirm("Give up this run? The rounds you have cleared still count. The one being played does not.")) {
                    void api.control({ type: "giveUp" });
                    close();
                  }
                }}
              >
                Give up run
              </button>
            ) : null}
            <a className="btn btn--sm btn--ghost" href="/">
              Start page
            </a>
          </div>
          {wakeLock === null ? null : <WakeNote state={wakeLock} />}
        </>
      )}
    </CornerMenu>
  );
}
