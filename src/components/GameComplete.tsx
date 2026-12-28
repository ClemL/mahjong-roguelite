"use client";

import { type CSSProperties, useState } from "react";
import type { Remark } from "@/game/banter";
import type { RoomView } from "@/game/room";
import { STARTING_CHIPS } from "@/game/rules";
import { summarizeGame } from "@/game/summary";
import type { Seat } from "@/game/tiles";
import { ChipsChart, ChipsTable, LineKey } from "./ChipsChart";
import { pane } from "@/hooks/oneScreen";
import { signed } from "./TableResult";
import { scoreCard } from "./scoreCard";
import { ShareScores } from "./ShareScores";
import { PlayerStats } from "./GameStats";
import { MetCount, ObjectiveList, RunTrack } from "./Objectives";
import { Shop, UpgradeList } from "./Shop";
import { Parlor } from "./Parlor";
import { BossNote } from "./RunKinds";
import { RunEnding } from "./RunEnding";
import { Quote } from "./TableTalk";
import { runHeadline } from "./runText";
import type { ShopCommand } from "@/server/runs";

function Stat({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <div className="game-stat">
      <span className="game-stat__label">{label}</span>
      <span className="game-stat__value">{value}</span>
      <span className="game-stat__note">{note}</span>
    </div>
  );
}

/**
 * The end of a round, laid over the felt: whether it was cleared, objective by
 * objective, where everyone finished, how the chips moved hand by hand, and the
 * way on — the next round, or another run.
 */
export function GameComplete({
  view,
  name,
  onHide,
  onAdvance,
  onNewRun,
  onShop,
  busy,
  remark = null,
  openedAt = null,
}: {
  view: RoomView;
  name: (seat: Seat) => string;
  onHide: () => void;
  onAdvance: () => void;
  onNewRun: (daily?: boolean) => void;
  onShop: (command: ShopCommand) => void;
  busy: boolean;
  /** An opponent's last word on the round. */
  remark?: Remark | null;
  /** When the shop opened by this screen's clock, or null to keep the parlor quiet. */
  openedAt?: number | null;
}) {
  const [mode, setMode] = useState<"chart" | "table" | "players">("chart");
  const summary = summarizeGame(view.history);
  const { standings, place, chips, wins } = summary;
  const outright = view.history.filter((h) => h.outright).length;
  const final = (seat: Seat) => chips[seat][chips[seat].length - 1];
  const card = scoreCard(view, name);
  const run = view.run;
  if (!run) return null;
  const headline = runHeadline(run);
  const cleared = run.status === "cleared";
  // On one screen the shop, the parlor and the way on are in the hand below, at the thumb: here there is room to read.
  const alone = pane() !== null;

  return (
    <div className="result-sheet">
      <section
        className="result-sheet__card game-over"
        role="dialog"
        aria-modal="false"
        aria-label="Round summary"
      >
        <header className="result-sheet__head">
          <div className="result-sheet__heading-block">
            <span className="result-sheet__kicker">{card.kicker}</span>
            <h2 className="result-sheet__title">{headline.title}</h2>
            <p className="result-sheet__subtitle">{headline.detail}</p>
          </div>
          <Quote remark={remark} />
          <div className="result-sheet__head-actions">
            <button type="button" className="btn btn--ghost" onClick={onHide}>
              See the table
            </button>
            <ShareScores view={view} name={name} className="btn btn--ghost" />
            {alone || cleared ? null : (
              <button type="button" className="btn btn--ghost" disabled={busy || !view.seated} onClick={() => onNewRun(true)}>
                Daily run
              </button>
            )}
            {alone ? null : (
              <button
                type="button"
                className="btn btn--primary"
                disabled={busy || !view.seated}
                onClick={() => (cleared ? onAdvance() : onNewRun())}
              >
                {cleared ? `Start round ${run.round + 1}` : "New run"}
              </button>
            )}
          </div>
        </header>

        <div className="game-over__body">
          <RunEnding run={run} />
          {alone ? null : <BossNote run={run} />}
          {alone ? null : <Shop run={run} busy={busy || !view.seated} onShop={onShop} />}
          <div className="game-over__side">
            <section className="result-sheet__panel" aria-labelledby="game-objectives">
              <div className="result-sheet__panel-head">
                <h3 id="game-objectives" className="result-sheet__heading">
                  Objectives
                </h3>
                <MetCount run={run} />
              </div>
              {outright > 0 ? (
                <p className="result-sheet__note">
                  {outright === 1 ? "The last hand was" : `The last ${outright} hands were`} yours outright, for meeting every objective early.
                </p>
              ) : null}
              <ObjectiveList objectives={run.objectives} />
              <RunTrack run={run} />
              <UpgradeList run={run} />
              {view.progressSaved ? null : (
                <p className="result-sheet__note" role="status">
                  This round could not be saved to your progress. It is tried again when you go on.
                </p>
              )}
            </section>

            <section className="result-sheet__panel" aria-labelledby="game-standings">
              <h3 id="game-standings" className="result-sheet__heading">
                Final chips
              </h3>
              <ol className="standings">
                {standings.map((seat) => (
                  <li key={seat} className={`standings__row${place[seat] === 1 ? " standings__row--top" : ""}`}>
                    <span className="standings__place">{place[seat]}</span>
                    <LineKey seat={seat} />
                    <span className="standings__who">
                      <span className="standings__name">{name(seat)}</span>
                      <span className="standings__meta">
                        {wins[seat]} {wins[seat] === 1 ? "win" : "wins"}
                      </span>
                    </span>
                    <span className="standings__chips">
                      <span className="standings__count">{final(seat)}</span>
                      <span className="standings__delta">{signed(final(seat) - STARTING_CHIPS)}</span>
                    </span>
                  </li>
                ))}
              </ol>
            </section>

            <div className="game-over__stats">
              {card.facts.map((fact) => (
                <Stat key={fact.label} {...fact} />
              ))}
            </div>
          </div>

          <div className="game-over__side">
          {alone ? null : <Parlor run={run} openedAt={openedAt} keep={7} />}
          <section className="result-sheet__panel game-over__chart" aria-labelledby="game-chart">
            <div className="result-sheet__panel-head">
              <h3 id="game-chart" className="result-sheet__heading">
                {mode === "players" ? "How everyone played" : "Chips after each hand"}
              </h3>
              <div
                className="seg seg--inline"
                role="group"
                aria-label="View"
                style={{ "--seg-count": 3 } as CSSProperties}
              >
                {(
                  [
                    ["chart", "Chart"],
                    ["table", "Hand by hand"],
                    ["players", "Players"],
                  ] as const
                ).map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    className={`seg__btn${mode === value ? " seg__btn--on" : ""}`}
                    aria-pressed={mode === value}
                    onClick={() => setMode(value)}
                  >
                    <span className="seg__label">{label}</span>
                  </button>
                ))}
              </div>
            </div>
            {mode === "players" ? (
              <PlayerStats view={view} name={name} />
            ) : summary.hands === 0 ? (
              <p className="game-over__empty">
                The run was given up before a hand of this round was finished, so nobody’s chips have moved.
              </p>
            ) : mode === "chart" ? (
              <ChipsChart history={view.history} chips={chips} name={name} />
            ) : (
              <ChipsTable history={view.history} chips={chips} name={name} />
            )}
          </section>
          </div>
        </div>
      </section>
    </div>
  );
}
