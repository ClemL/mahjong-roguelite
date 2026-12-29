"use client";

import { useEffect, useMemo, useState } from "react";
import { CHARMS } from "@/game/charms";
import { ROUNDS_TO_WIN, type RunSummary, dailyTries } from "@/game/run";
import { SYNERGIES, synergiesOf } from "@/game/synergies";
import { TIERS } from "@/game/tiers";
import { UPGRADES } from "@/game/upgrades";
import { useAppearance } from "@/hooks/useAppearance";
import { useHistory } from "@/hooks/useHistory";
import { Emblem } from "./Emblem";
import { type RunEnd, runEnd, runEndText } from "./runText";

const ENDS: Record<RunEnd, { mark: string; word: string }> = {
  won: { mark: "✓", word: "Won" },
  lost: { mark: "✕", word: "Lost" },
  abandoned: { mark: "–", word: "Given up" },
  playing: { mark: "…", word: "Under way" },
  unfinished: { mark: "–", word: "Unfinished" },
};

const SHOWS = [
  { key: "all", label: "All", of: () => true },
  { key: "won", label: "Won", of: (r: RunSummary) => r.outcome === "won" },
  { key: "daily", label: "Daily", of: (r: RunSummary) => !!r.daily },
  { key: "hard", label: "Harder", of: (r: RunSummary) => !!r.tier },
] as const;
type Shown = (typeof SHOWS)[number]["key"];

/** Runs put out at a time: a long record is a lot of pictures. */
const PAGE = 20;

/** A daily run's day is New York's, whatever the clock here says, so it is read as a date and nothing more. */
const dayText = (day: string) => new Date(`${day}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
const startText = (at: number) =>
  new Date(at).toLocaleString("en-US", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" });

/** How a try at a daily run did among that day's: only the best of several has anything to say. */
function dailyNote(run: RunSummary, runs: readonly RunSummary[]): string | null {
  if (!run.daily) return null;
  const tries = dailyTries(runs, run.daily);
  if (tries.length < 2) return "Only try that day";
  return tries[0].id === run.id ? `Best of ${tries.length} tries` : `Best that day: ${tries[0].roundsCleared} of ${ROUNDS_TO_WIN} rounds`;
}

/** What it was played with, or for a run saved before that was kept, what it had bought by the end. */
function Built({ run }: { run: RunSummary }) {
  const upgrades = (run.upgrades ?? run.found?.bought ?? []).filter((id) => id in UPGRADES);
  const parts = [
    ...(run.charm && run.charm in CHARMS ? [{ id: run.charm, name: CHARMS[run.charm].name, kind: "perk" }] : []),
    ...upgrades.map((id) => ({ id, name: UPGRADES[id].name, kind: "upgrade" })),
    ...synergiesOf(upgrades).map((id) => ({ id: "synergy" as const, name: SYNERGIES[id].name, kind: "synergy" })),
  ];
  if (parts.length === 0) return <p className="past-run__none">No upgrades bought.</p>;
  return (
    <ul className="ending__built past-run__built" aria-label="Perk, upgrades and synergies">
      {parts.map(({ id, name, kind }) => (
        <li key={`${kind}:${name}`}>
          <Emblem id={id} />
          <span>
            {name}
            {kind === "upgrade" ? null : <span className="past-run__part"> {kind}</span>}
          </span>
        </li>
      ))}
    </ul>
  );
}

export function PastRun({ run, runs, now }: { run: RunSummary; runs: readonly RunSummary[]; now: number }) {
  const end = runEnd(run, now);
  const { mark, word } = ENDS[end];
  const note = dailyNote(run, runs);
  const facts: [string, string][] = [
    ["Rounds cleared", `${run.roundsCleared} of ${ROUNDS_TO_WIN}`],
    ["Objectives met", String(run.objectivesMet)],
    ["Hands won", `${run.handsWon} of ${run.handsPlayed}`],
    ["Best hand", run.bestFaan > 0 ? `${run.bestFaan} faan` : "—"],
    ...(run.chips === undefined ? [] : ([["Final chips", String(run.chips)]] as [string, string][])),
  ];
  return (
    <li className={`past-run past-run--${end}`}>
      <div className="past-run__head">
        <h2 className="past-run__end">
          <span aria-hidden>{mark}</span> {word}
        </h2>
        <span className="past-run__kind">{run.daily ? `Daily run · ${dayText(run.daily)}` : (TIERS[run.tier ?? 0]?.name ?? TIERS[0].name)}</span>
        {note ? <span className="past-run__note">{note}</span> : null}
        <time className="past-run__when" dateTime={new Date(run.startedAt).toISOString()}>
          {startText(run.startedAt)}
        </time>
      </div>
      <p className="past-run__how">{runEndText(run, now)}</p>
      <dl className="past-run__facts">
        {facts.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <Built run={run} />
    </li>
  );
}

/**
 * Every run this device's player has on record: how hard it was, how it ended,
 * what it was built from and, for a daily run, how it did among that day's tries.
 */
export function RunHistoryPage() {
  useAppearance();
  const { state, retry } = useHistory();
  const [shown, setShown] = useState<Shown>("all");
  const [count, setCount] = useState(PAGE);
  // The server cannot say what time it is here, and has no runs to time.
  const [now, setNow] = useState(0);
  useEffect(() => setNow(Date.now()), []);
  const runs = state.status === "ready" ? state.history.runs : [];
  const listed = useMemo(() => runs.filter(SHOWS.find((s) => s.key === shown)!.of), [runs, shown]);

  return (
    <main className="app past">
      <header className="past__head">
        <h1 className="past__title">Run history</h1>
        {runs.length > 0 ? (
          <div className="past__shows" role="group" aria-label="Which runs">
            {SHOWS.map(({ key, label, of }) => (
              <button
                key={key}
                type="button"
                className="past__show"
                aria-pressed={shown === key}
                onClick={() => {
                  setShown(key);
                  setCount(PAGE);
                }}
              >
                {label} <span className="past__count">{runs.filter(of).length}</span>
              </button>
            ))}
          </div>
        ) : null}
        <a className="btn btn--ghost btn--sm past__back" href="/">
          Start page
        </a>
      </header>
      {state.status === "loading" ? <p role="status">Finding your runs…</p> : null}
      {state.status === "failed" ? (
        <div className="past__empty">
          <p role="alert">Your runs could not be read just now.</p>
          <button type="button" className="btn btn--primary" onClick={retry}>
            Try again
          </button>
        </div>
      ) : null}
      {state.status === "none" || (state.status === "ready" && runs.length === 0) ? (
        <p className="past__empty">No runs on record on this device yet. They are kept by the phone that plays the hand.</p>
      ) : null}
      {runs.length > 0 && listed.length === 0 ? <p className="past__empty">None of your runs are of this sort yet.</p> : null}
      {listed.length > 0 ? (
        <ol className="past__runs">
          {listed.slice(0, count).map((run) => (
            <PastRun key={run.id} run={run} runs={runs} now={now} />
          ))}
        </ol>
      ) : null}
      {listed.length > count ? (
        <button type="button" className="btn btn--ghost past__more" onClick={() => setCount(count + PAGE)}>
          Show {Math.min(PAGE, listed.length - count)} more
        </button>
      ) : null}
      {state.status === "ready" && !state.history.kept ? (
        <p className="progress__none">This server has no database for progress, so it is forgotten when the server restarts.</p>
      ) : null}
    </main>
  );
}
