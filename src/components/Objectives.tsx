"use client";

import { ACHIEVEMENTS, perksOf } from "@/game/achievements";
import { type ObjectiveProgress, objectiveShort } from "@/game/objectives";
import { UPGRADES, mayMiss } from "@/game/upgrades";
import type { RunView } from "@/game/run";
import { TIERS } from "@/game/tiers";
import type { Progress } from "@/server/progress";
import { dailyText, objectivesMet } from "./runText";
import { PerkList } from "./Achievements";

const STATE: Record<ObjectiveProgress["status"], { mark: string; word: string }> = {
  met: { mark: "✓", word: "Met" },
  failed: { mark: "✕", word: "Missed" },
  open: { mark: "", word: "To do" },
};

/** What the round did to one, said until it is settled. */
const CHANGE = { new: "New", up: "Raised" };

/**
 * The round's objectives and where each one stands. The state is a mark and a
 * word as well as a colour, so it reads the same to anyone who cannot tell the
 * colours apart.
 */
export function ObjectiveList({
  objectives,
  compact = false,
}: {
  objectives: readonly ObjectiveProgress[];
  /** In a few words each, side by side, for the space over a phone's hand. */
  compact?: boolean;
}) {
  return (
    <ul className={compact ? "objectives objectives--compact" : "objectives"} aria-label="Objectives">
      {objectives.map((o) => (
        <li key={o.kind} className={`objective objective--${o.status}`}>
          <span className="objective__mark" aria-hidden>
            {STATE[o.status].mark}
          </span>
          <span className="objective__text">
            <span className="objective__title">
              {compact ? objectiveShort(o) : o.title}
              {o.change && o.status === "open" ? <span className="objective__change">{CHANGE[o.change]}</span> : null}
            </span>
            <span className="objective__progress">
              {o.progress}
              {o.by?.length ? <span className="objective__by"> · {o.by.map((id) => UPGRADES[id].name).join(", ")}</span> : null}
            </span>
          </span>
          <span className="objective__state">{STATE[o.status].word}</span>
        </li>
      ))}
    </ul>
  );
}

/** The rounds of the run, one mark each: cleared, being played, missed, still to come. */
export function RunTrack({ run }: { run: RunView }) {
  const count = Math.max(run.roundsToWin, run.round);
  return (
    <ol className="run-track" aria-label="Rounds of this run">
      {Array.from({ length: count }, (_, i) => {
        const round = i + 1;
        const done = run.rounds.find((r) => r.round === round);
        const state = done ? (done.cleared ? "cleared" : "missed") : round === run.round ? "now" : "ahead";
        const word = { cleared: "cleared", missed: "not cleared", now: "being played", ahead: "to come" }[state];
        return (
          <li key={round} className={`run-track__round run-track__round--${state}`}>
            <span aria-hidden>{state === "cleared" ? "✓" : state === "missed" ? "✕" : round}</span>
            <span className="sr-only">
              Round {round}: {word}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

/** "1 of 2 met", for a heading beside the list. */
export function MetCount({ run }: { run: RunView }) {
  return (
    <span className="objectives__count">
      {objectivesMet(run)} of {run.objectives.length} met
      {run.status === "playing" && mayMiss(run.upgrades) > 0 ? " · one may be missed" : null}
    </span>
  );
}

/** Said while a hand is still being played with nothing left to meet. */
export function RoundWon({ run }: { run: RunView }) {
  if (run.status !== "playing" || objectivesMet(run) < run.objectives.length) return null;
  return (
    <p className="objectives__won" role="status">
      All met. After this hand, the rest of the round is yours.
    </p>
  );
}

/** What the player has done over every run on record. */
export function ProgressTotals({ progress }: { progress: Progress | null }) {
  if (!progress) return null;
  const { totals, past } = progress;
  if (totals.runs === 0) {
    return <p className="progress__none">No runs on record yet. Your progress is kept from the first round you finish.</p>;
  }
  const facts: [string, string | number][] = [
    ["Runs", totals.runs],
    ["Runs won", totals.runsWon],
    ["Most rounds cleared", totals.bestRound],
    ["Objectives met", totals.objectivesMet],
    ["Hands won", `${totals.handsWon} of ${totals.handsPlayed}`],
    ["Achievements", `${past.earned.length} of ${ACHIEVEMENTS.length}`],
    ...(totals.hardestWon ? ([["Hardest run won", TIERS[totals.hardestWon].name]] as [string, string][]) : []),
    ...(progress.daily ? ([["Today’s daily run", dailyText(progress.daily)]] as [string, string][]) : []),
    ["Best hand", totals.bestFaan > 0 ? `${totals.bestFaan} faan` : "—"],
  ];
  return (
    <>
      <dl className="progress">
        {facts.map(([label, value]) => (
          <div key={label} className="progress__fact">
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <PerkList perks={perksOf(past.earned)} title="Your next run starts with" />
      {progress.kept ? null : (
        <p className="progress__none">This server has no database for progress, so it is forgotten when the server restarts.</p>
      )}
    </>
  );
}
