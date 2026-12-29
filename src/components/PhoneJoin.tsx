"use client";

import { type FormEvent, useEffect, useId, useState } from "react";
import { NO_PAST } from "@/game/achievements";
import { DEFAULT_PLAYER_NAME, NAME_LENGTH } from "@/game/room";
import { primeAudio } from "@/game/sound";
import { PLAYER_NAME, SEAT_HANDLE, profileId, recall, remember } from "@/hooks/device";
import { useAppearance } from "@/hooks/useAppearance";
import { useFullscreen } from "@/hooks/useFullscreen";
import { usePhoneDisplay, useTabletDisplay } from "@/hooks/useLocalSetting";
import { alone } from "@/hooks/oneScreen";
import { useParlorClock } from "@/hooks/useParlorClock";
import { usePhoneLayout } from "@/hooks/usePhoneLayout";
import { useProgress } from "@/hooks/useProgress";
import type { RoomApi } from "@/hooks/useRoom";
import type { SoundToggle } from "@/hooks/useRoomSound";
import { useTableLook } from "@/hooks/useTableLook";
import { useWakeLock } from "@/hooks/useWakeLock";
import type { Progress } from "@/server/progress";
import type { DeviceView } from "@/server/runs";
import { AchievementBoard, PerkList } from "./Achievements";
import { AchievementToasts } from "./AchievementToasts";
import { CharmPick } from "./Charms";
import { CodexButton } from "./Codex";
import { InstallRow } from "./InstallRow";
import { ObjectiveList, ProgressTotals } from "./Objectives";
import { Parlor } from "./Parlor";
import { PhoneSettings } from "./PhoneSettings";
import { SettingsMenu } from "./SettingsMenu";
import { Shop } from "./Shop";
import { SoloSettings } from "./SoloSettings";
import { DAILY_ABOUT, DailyRecord, TierPick } from "./RunKinds";
import { TutorialButton } from "./Tutorial";

/** Every achievement and what it unlocks, across the page under everything else. */
function Achievements({ progress }: { progress: Progress | null }) {
  const past = progress?.past ?? NO_PAST;
  return (
    <section className="phone-join__progress phone-join__achievements" aria-labelledby="join-achievements">
      <h2 className="phone-join__heading" id="join-achievements">
        Achievements
      </h2>
      <p className="phone-join__note">The first time you earn one, it unlocks something for every run after.</p>
      <AchievementBoard past={past} />
    </section>
  );
}

/** Sitting down: a name, already filled in for anyone who has played before, and their record so far. */
export function PhoneJoin({
  ticket,
  why,
  onSeated,
}: {
  /** Out of the code just scanned; without one there is no table to sit at. */
  ticket: string | null;
  /** Why this phone is no longer in its seat, if it was in one. */
  why: string | null;
  onSeated: (handle: string) => void;
}) {
  const id = useId();
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const progress = useProgress(true);
  useEffect(() => setName(recall(PLAYER_NAME) ?? ""), []);

  const sit = async (e: FormEvent) => {
    e.preventDefault();
    if (!ticket || busy) return;
    setBusy(true);
    setError(null);
    // The tap that sits down is the one that may start sound.
    primeAudio();
    try {
      const response = await fetch("/api/runs/join", {
        method: "POST",
        headers: { "content-type": "application/json", Authorization: `Bearer ${ticket}` },
        body: JSON.stringify({ name: name.trim(), profile: profileId(), current: recall(SEAT_HANDLE) }),
      });
      const body = (await response.json()) as { handle?: string; error?: string };
      if (!response.ok || !body.handle) throw new Error(body.error ?? "Could not sit down");
      remember(PLAYER_NAME, name.trim() || null);
      onSeated(body.handle);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not reach the table");
      setBusy(false);
    }
  };

  return (
    <div className="phone-join">
      <section className="phone-join__form">
        <h1 className="phone-join__title">{ticket ? "Sit down" : "Scan the tablet’s code"}</h1>
        {why ? <p className="lobby__warn">{why}</p> : null}
        {ticket ? (
          <form onSubmit={(e) => void sit(e)} className="phone-join__fields">
            <label className="field" htmlFor={id}>
              <span className="field__label">Your name</span>
            </label>
            <input
              id={id}
              className="field__input"
              value={name}
              maxLength={NAME_LENGTH}
              placeholder={DEFAULT_PLAYER_NAME}
              autoComplete="off"
              spellCheck={false}
              enterKeyHint="go"
              onChange={(e) => setName(e.target.value)}
            />
            <button type="submit" className="btn btn--primary btn--deal" disabled={busy}>
              {busy ? "Sitting down…" : "Sit down"}
            </button>
          </form>
        ) : (
          <p className="notice__text">
            Open this site on a tablet, press “Be the table”, and point this phone’s camera at the code it
            shows. Your hand comes up here. <a href="/">Start page</a>
          </p>
        )}
        {error ? <p className="lobby__error">{error}</p> : null}
        <InstallRow device="phone" offer />
      </section>
      <section className="phone-join__progress" aria-labelledby={`${id}-progress`}>
        <h2 className="phone-join__heading" id={`${id}-progress`}>
          Your progress
        </h2>
        <ProgressTotals progress={progress} />
        {progress && progress.totals.runs > 0 ? (
          <a className="btn btn--ghost btn--sm progress__history" href="/history">
            Run history
          </a>
        ) : null}
      </section>
      <Achievements progress={progress} />
    </div>
  );
}

/**
 * Seated, with nothing dealt yet: either screen can start a run, and shop
 * before its first round if there are chips to spend.
 */
export function PhoneWaiting({ api, view, sound }: { api: RoomApi; view: DeviceView; sound: SoundToggle }) {
  const appearance = useAppearance();
  const layout = usePhoneLayout();
  const fullscreen = useFullscreen("landscape");
  const name = view.players[0].occupant.name ?? DEFAULT_PLAYER_NAME;
  const display = usePhoneDisplay(name);
  const tableDisplay = useTabletDisplay();
  const wakeLock = useWakeLock(display.keepAwake === "on");
  const progress = useProgress(true);
  useTableLook(view, appearance, !alone());
  const run = view.run?.status === "opening" ? view.run : null;
  const openedAt = useParlorClock(run);
  return (
    <div className={run ? "phone-join phone-join--shop" : "phone-join"}>
      <AchievementToasts view={view} />
      <section className="phone-join__form">
        <div className="phone-join__bar">
          <h1 className="phone-join__title">{run ? (run.daily ? "Daily run" : "Before round 1") : `Seated as ${name}`}</h1>
          <TutorialButton run={run} opens />
          <CodexButton config={view.config} run={view.run} found={progress?.past.found} />
          <SettingsMenu>
            <PhoneSettings
              sound={sound}
              config={view.config}
              appearance={appearance}
              layout={layout}
              display={display}
              fullscreen={fullscreen}
              wakeLock={display.keepAwake === "on" ? wakeLock : undefined}
              tableTakeBack={view.settings.takeBack !== false}
              name={name}
              onRename={(next) => api.act({ type: "rename", name: next })}
              busy={api.busy}
              error={api.error}
              onLeave={alone() ? undefined : () => void api.leave()}
              solo={alone() ? <SoloSettings api={api} view={view} sound={sound} display={tableDisplay} /> : undefined}
            />
          </SettingsMenu>
        </div>
        {run ? (
          <>
            <CharmPick run={run} busy={api.busy} onChoose={(charm) => void api.act({ type: "charm", charm })} />
            {/* One thing to decide at a time: there is not the height for both. */}
            {run.charm ? <Shop run={run} busy={api.busy} onShop={(command) => void api.act(command)} /> : null}
            <TierPick run={run} busy={api.busy} onChoose={(tier) => void api.act({ type: "tier", tier })} />
          </>
        ) : (
          <>
            <p className="notice__text">
              {alone()
                ? "You are East. Start when you are ready."
                : "You are East. Set the tablet in the middle, hold this phone sideways, and start when you are ready."}
            </p>
            <button
              type="button"
              className="btn btn--primary btn--deal"
              disabled={api.busy}
              onClick={() => void api.act({ type: "start" })}
            >
              Start the run
            </button>
            <div className="daily">
              <button type="button" className="btn btn--ghost" disabled={api.busy} onClick={() => void api.act({ type: "start", daily: true })}>
                Daily run
              </button>
              <span className="daily__note">
                {DAILY_ABOUT} <DailyRecord best={progress?.daily ?? null} />
              </span>
            </div>
          </>
        )}
      </section>
      {run ? (
        <section className="phone-join__beside">
          <button
            type="button"
            className="btn btn--primary btn--deal"
            disabled={api.busy || !run.charm}
            onClick={() => void api.act({ type: "advance" })}
          >
            {run.charm ? "Start round 1" : "Choose a perk to start"}
          </button>
          <Parlor run={run} openedAt={display.tableTalk === "on" ? openedAt : null} keep={4} />
          <h2 className="phone-join__heading">Round 1 asks for</h2>
          <ObjectiveList objectives={run.objectives} />
          <PerkList perks={run.perks} title="Your achievements gave you" />
        </section>
      ) : (
        <>
          <section className="phone-join__progress" aria-labelledby="waiting-progress">
            <h2 className="phone-join__heading" id="waiting-progress">
              Your progress
            </h2>
            <ProgressTotals progress={progress} />
          </section>
          <Achievements progress={progress} />
        </>
      )}
    </div>
  );
}
