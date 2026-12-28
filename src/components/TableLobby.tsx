"use client";

import { useEffect, useMemo, useState } from "react";
import type { RoomApi } from "@/hooks/useRoom";
import type { SoundToggle } from "@/hooks/useRoomSound";
import { useAppearance } from "@/hooks/useAppearance";
import { useTabletDisplay } from "@/hooks/useLocalSetting";
import { pane } from "@/hooks/oneScreen";
import { useParlorClock } from "@/hooks/useParlorClock";
import { useSendLook } from "@/hooks/useTableLook";
import type { DeviceView } from "@/server/runs";
import { ROUNDS_TO_WIN } from "@/game/run";
import { AchievementToasts } from "./AchievementToasts";
import { ObjectiveList } from "./Objectives";
import { CodexButton } from "./Codex";
import { Parlor } from "./Parlor";
import { QrCode } from "./QrCode";
import { givenLine } from "./runText";
import { SettingsMenu } from "./SettingsMenu";
import { CharmPick } from "./Charms";
import { Shop } from "./Shop";
import { SkipLink, SkipTarget } from "./SkipLink";
import { TableSettings } from "./TableSettings";
import { DAILY_ABOUT, TierPick } from "./RunKinds";
import { TutorialButton } from "./Tutorial";

/** The address the phone opens: the ticket goes in the fragment, which is never sent to a server. */
function useJoinUrl(view: DeviceView): string | null {
  // Built in the browser: the page has no idea what host it is served from.
  const [origin, setOrigin] = useState<string | null>(null);
  useEffect(() => setOrigin(window.location.origin), []);
  return useMemo(
    () => (origin && view.ticket ? `${origin}/play#t=${view.ticket}` : null),
    [origin, view.ticket],
  );
}

function Code({ view }: { view: DeviceView }) {
  const url = useJoinUrl(view);
  return url ? (
    <QrCode value={url} label="Scan with your phone to sit down" className="qr--join" />
  ) : (
    <span className="qr qr--join qr--pending" aria-hidden />
  );
}

/** Laid over a table whose seat is empty, mid-run: the hand waits for a phone to pick it up. */
export function JoinCode({ view }: { view: DeviceView }) {
  return (
    <div className="join-cover" role="dialog" aria-label="Scan to sit down">
      <div className="join-cover__card">
        <h2 className="join-cover__title">Your seat is empty</h2>
        <Code view={view} />
        <p className="join-cover__note">
          Scan this with your phone to pick the hand up where it was. Nothing moves until you do.
        </p>
      </div>
    </div>
  );
}

const STEPS = [
  "A run is rounds of one wind each. You open every round as East, and it ends when the deal comes back to you.",
  "Round 1 sets three objectives. Every round after raises two, or adds one and raises another. Meet all of them to go on.",
  "Choose one of three perks for the run. Every round brings two gems, and each turns one opponent’s win away.",
  `Miss one and the run is over. Clear ${ROUNDS_TO_WIN} rounds to win it.`,
];

/**
 * Before anything is dealt: the code that seats the phone, how a run goes, and
 * the button that starts one. For a player whose achievements gave them chips
 * to spend, that button opens the shop here first.
 */
export function TableLobby({ api, view, sound }: { api: RoomApi; view: DeviceView; sound: SoundToggle }) {
  const appearance = useAppearance();
  const display = useTabletDisplay();
  useSendLook(view, api, appearance.appearance);
  const name = view.players[0].occupant.name;
  const run = view.run?.status === "opening" ? view.run : null;
  const openedAt = useParlorClock(run);
  const alone = pane() !== null;
  return (
    <div className={run ? "gather gather--shop" : "gather"}>
      <SkipLink />
      <AchievementToasts view={view} />
      {run && view.seated ? (
        <div className="gather__round">
          <section className="result-sheet__panel" aria-labelledby="round-1">
            <h2 className="result-sheet__heading" id="round-1">
              Round 1 asks for
            </h2>
            <ObjectiveList objectives={run.objectives} />
          </section>
          <Parlor run={run} openedAt={display.tableTalk === "on" ? openedAt : null} keep={6} />
        </div>
      ) : (
        <section className="gather__join" aria-labelledby="join-title">
          <h2 className="gather__join-title" id="join-title">
            {view.seated ? `${name} is seated` : "Scan with your phone"}
          </h2>
          {view.seated ? (
            <span className="gather__seated" aria-hidden>
              ✓
            </span>
          ) : (
            <Code view={view} />
          )}
          <p className="gather__note" role="status">
            {view.seated
              ? alone
                ? "Your hand is below."
                : "Your hand is on your phone. This tablet goes in the middle."
              : "Your phone holds your hand. One phone, one player: the other three seats are the computer’s."}
          </p>
        </section>
      )}

      <div className="gather__side">
        <header className="gather__head">
          <a href="/" target="_top" className="btn btn--ghost btn--sm gather__home">
            ‹ Start page
          </a>
          <span className="topbar__spacer" />
          <TutorialButton run={run} />
          <CodexButton config={view.config} run={view.run} />
          <SettingsMenu sheet={{ title: "Table settings", subtitle: "Before the first round" }}>
            <TableSettings api={api} view={view} sound={sound} appearance={appearance} display={display} />
          </SettingsMenu>
        </header>
        <SkipTarget />
        {run ? (
          <>
            <h1 className="gather__title">{run.daily ? "The daily run, before round 1" : "Before round 1"}</h1>
            {run.perks.chips > 0 ? <p className="gather__given">{givenLine(run)}</p> : null}
            {alone ? (
              <p className="gather__given">
                {run.offers.length > 0 ? "Your perks and the shop are in your hand, below." : "Your perks are in your hand, below."}
              </p>
            ) : (
              <>
                <CharmPick
                  run={run}
                  busy={api.busy || !view.seated}
                  onChoose={(charm) => void api.control({ type: "charm", charm })}
                />
                <TierPick run={run} busy={api.busy || !view.seated} onChoose={(tier) => void api.control({ type: "tier", tier })} />
                <Shop
                  run={run}
                  busy={api.busy || !view.seated}
                  onShop={(command) => void api.control(command)}
                />
              </>
            )}
          </>
        ) : (
          <>
            <h1 className="gather__title">A new run</h1>
            <ol className="gather__steps">
              {STEPS.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
          </>
        )}
        <footer className="gather__foot">
          <span className="gather__count" id="start-note">
            {view.seated ? null : "Opens once your phone has scanned the code"}
          </span>
          {view.seated && !alone ? (
            <button
              type="button"
              className="btn btn--ghost"
              disabled={api.busy}
              onClick={() => void api.control({ type: "changePhone" })}
            >
              Change phone
            </button>
          ) : null}
          {run ? null : (
            <button
              type="button"
              className="btn btn--ghost"
              title={DAILY_ABOUT}
              disabled={api.busy || !view.seated}
              onClick={() => void api.control({ type: "start", daily: true })}
            >
              Daily run
            </button>
          )}
          <button
            type="button"
            className="btn btn--primary btn--deal"
            disabled={api.busy || !view.seated || (run !== null && !run.charm)}
            aria-describedby={view.seated ? undefined : "start-note"}
            onClick={() => void api.control({ type: run ? "advance" : "start" })}
          >
            {run ? (run.charm ? "Start round 1" : "Choose a perk to start") : "Start the run"}
          </button>
        </footer>
        {view.db ? (
          <p className="gather__db">
            {view.db.source === "start-redis"
              ? "This table is kept in a temporary database of its own."
              : view.db.source === "env"
                ? "This table is kept in the regular database: a temporary one could not be had."
                : "This table is kept in the server’s memory, and is lost if it restarts."}
          </p>
        ) : null}
      </div>
    </div>
  );
}
