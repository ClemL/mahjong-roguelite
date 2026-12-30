"use client";

import type { CSSProperties, ReactNode } from "react";
import type { RoomView } from "@/game/room";
import type { ScoreResult } from "@/game/scoring";
import { LineEmblem, paysAt } from "./Emblem";
import { useTally } from "./useTally";
import { BossNote } from "./RunKinds";
import { RunEnding } from "./RunEnding";
import { type Seat, tileName } from "@/game/tiles";
import { chipsOf } from "./TableEffects";
import { WinningHand, isLastHand, joinNames, signed, winnersOf, winningTile, youFirst } from "./TableResult";
import { MetCount, ObjectiveList, ProgressTotals, RunTrack } from "./Objectives";
import { Parlor } from "./Parlor";
import { Shop, UpgradeList } from "./Shop";
import type { ShopCommand } from "@/server/runs";
import { nextStep, roundLabel, runHeadline } from "./runText";
import { useProgress } from "@/hooks/useProgress";
import { YourGame } from "./GameStats";

const SEATS: Seat[] = [0, 1, 2, 3];

/** Why this hand cost you what it did, or paid you what it did, in one sentence. */
function yourShare(view: RoomView, seat: Seat, nameOf: (s: Seat) => string): string {
  const result = view.result!;
  if (result.type !== "win" || result.winner === null) {
    return "The wall ran out before anyone went out. Nobody pays.";
  }
  const { winner, from, liable } = result;
  const paid = -(result.payments[seat] ?? 0);
  const winners = winnersOf(result).map((w) => w.winner);
  if (winners.length > 1 && from !== null) {
    const both = winners.length === 2 ? "both" : "all";
    if (winners.includes(seat)) {
      return `Off ${nameOf(from)}'s discard, which ${joinNames(winners.filter((w) => w !== seat).map(nameOf))} won on too.`;
    }
    if (from === seat) return `You threw the tile ${joinNames(winners.map(nameOf))} ${both} won on, so you pay each of them.`;
    return paid > 0
      ? `${nameOf(from)} threw it; you pay half to each winner at this table.`
      : `${nameOf(from)} threw it and pays them ${both}.`;
  }
  if (winner === seat) {
    if (liable != null) return `${nameOf(liable)} fed the set that made it, so they pay it all 包.`;
    if (from === null) return "You drew it yourself, so everyone pays you.";
    return result.payments.filter((p) => p < 0).length > 1
      ? `Off ${nameOf(from)}'s discard; the other two pay half.`
      : `Off ${nameOf(from)}'s discard, and ${nameOf(from)} pays.`;
  }
  if (liable != null) {
    return seat === liable
      ? `You fed ${nameOf(winner)} the set that made it, so you pay it all 包.`
      : `${nameOf(liable)} pays it all 包, so you pay nothing.`;
  }
  if (from === null) return `${nameOf(winner)} drew it, so everyone pays the full share.`;
  if (from === seat) return "You threw the winning tile, so you pay the full share.";
  return paid > 0
    ? `${nameOf(from)} threw it; you pay half at this table.`
    : `${nameOf(from)} threw it and pays alone.`;
}

/** The hand's faan, going up as its patterns land. */
function CountedFaan({ score }: { score: ScoreResult }) {
  return <>{useTally(score).faan} faan</>;
}

/**
 * The end of a hand on a phone, in the space above the hand: what it cost or
 * paid you and why, the winner's hand with the tile it went out on ringed,
 * the faan it scored, and where everyone's chips now stand. At the end of a
 * round, its objectives and the shop instead, over the hand too: there is
 * nothing left in it to play.
 */
export function PhoneResult({
  view,
  seat,
  nameOf,
  onHide,
  onward,
  busy,
  onShop,
  toShop = null,
  openedAt = null,
}: {
  view: RoomView;
  seat: Seat;
  nameOf: (s: Seat) => string;
  onHide: () => void;
  /** The button to whatever comes next. */
  onward: ReactNode;
  busy: boolean;
  onShop: (command: ShopCommand) => void;
  /** The way back to a shop with a page of its own, which then has no place in here. */
  toShop?: ReactNode;
  /** When the shop opened by this screen's clock, or null to keep the parlor quiet. */
  openedAt?: number | null;
}) {
  const result = view.result;
  const hide = (
    <button type="button" className="btn btn--sm btn--ghost phone-result__hide" onClick={onHide}>
      Hide
    </button>
  );

  // Read once the round is over, and again as each one ends.
  const progress = useProgress(view.phase === "gameOver", `${view.gameId}:${view.run?.status}`);
  if (view.phase === "gameOver" && view.run) {
    const headline = runHeadline(view.run);
    return (
      <section className="phone-result phone-result--game" aria-label="Round summary">
        <div className="phone-result__you">
          <span className="phone-result__kicker">{roundLabel(view.run)}</span>
          <span className="phone-result__big">{headline.title}</span>
          <span className="phone-result__why">{headline.detail}</span>
          <RunEnding run={view.run} />
          {/* Before the objectives: they are all met, and this is what there is left to decide. */}
          {toShop ?? <Shop run={view.run} busy={busy} onShop={onShop} />}
          <div className="phone-summary__run">
            <RunTrack run={view.run} />
            <MetCount run={view.run} />
          </div>
          <ObjectiveList objectives={view.run.objectives} />
          <UpgradeList run={view.run} />
        </div>
        <div className="phone-result__table">
          {onward}
          <BossNote run={view.run} />
          <Parlor run={view.run} openedAt={openedAt} keep={4} />
          <div className="phone-result__head">
            <h2 className="phone-result__title">This round</h2>
            {hide}
          </div>
          <span className="phone-result__chips">
            {chipsOf(view.scores[seat])} chips · {signed(view.scores[seat])}
          </span>
          <YourGame view={view} seat={seat} />
          <h2 className="phone-result__title">Your progress</h2>
          {view.progressSaved ? null : (
            <span className="phone-result__note" role="status">
              This round is not saved yet. It is tried again when you go on.
            </span>
          )}
          <ProgressTotals progress={progress} />
        </div>
      </section>
    );
  }

  if (!result) return null;
  const won = result.type === "win" && result.winner !== null ? result : null;
  const winners = winnersOf(result);
  // Your own hand, if it was one of several that won on the tile; else the first.
  const shown = winners.find((w) => w.winner === seat) ?? winners[0];
  const delta = result.payments[seat] ?? 0;
  const code = won ? winningTile(view) : null;
  const next = nextStep(view, isLastHand(view));
  const nextDealer = (result.dealerKeeps ? view.dealer : (view.dealer + 1) % 4) as Seat;
  const ringNote =
    won && code
      ? won.from === null
        ? `The ringed tile is the ${tileName(code)} ${shown.winner === seat ? "you" : nameOf(shown.winner)} drew.`
        : `The ringed tile is the ${tileName(code)} ${won.from === seat ? "you" : nameOf(won.from)} threw.`
      : null;
  return (
    <section className="phone-result" aria-label="Hand result">
      <div className="phone-result__you">
        <span className="phone-result__kicker">Hand {view.handNumber} · your result</span>
        <span className="phone-result__line">
          <span className="phone-result__big">{signed(delta)}</span>
          <span className="phone-result__chips">
            Your chips {chipsOf(view.scores[seat] - delta)} → {chipsOf(view.scores[seat])}
          </span>
        </span>
        <span className="phone-result__why">{yourShare(view, seat, nameOf)}</span>
      </div>

      {won ? (
        <div className="phone-result__winner">
          <div className="phone-result__head">
            <h2 className="phone-result__title">
              {winners.length > 1
                ? `${joinNames(youFirst(winners, seat).map((w) => (w.winner === seat ? "You" : nameOf(w.winner))))} win`
                : won.winner === seat
                  ? "You win"
                  : `${nameOf(won.winner!)} wins`}{" "}
              <span className="phone-result__zh">食糊</span>
            </h2>
            {shown.score ? (
              <span className="phone-result__faan">
                {winners.length > 1 ? `${shown.winner === seat ? "Yours" : nameOf(shown.winner)}: ` : ""}
                <CountedFaan key={view.handNumber} score={shown.score} />
              </span>
            ) : null}
          </div>
          <WinningHand
            player={view.players[shown.winner]}
            dealer={view.dealer}
            score={shown.score}
            winning={code ? { code, note: "" } : null}
            labels={false}
            shared={shown.winner !== won.winner}
          />
          {ringNote ? <span className="phone-result__note">{ringNote}</span> : null}
          {winners
            .filter((w) => w.winner !== shown.winner)
            .map((w) => (
              <span key={w.winner} className="phone-result__note">
                {w.winner === seat ? "You" : nameOf(w.winner)} won on it too
                {w.score ? ` · ${w.score.scoredFaan} faan` : ""}
              </span>
            ))}
          {shown.score ? (
            <ul className="phone-result__patterns" aria-label="Faan breakdown">
              {shown.score.patterns.map((p, i) => (
                <li key={i} className="phone-result__pattern tally" style={{ "--at": `${paysAt(i)}ms` } as CSSProperties}>
                  <LineEmblem pattern={p.key} row={i} />
                  {p.name} <strong>{p.faan}</strong>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}

      <div className="phone-result__table">
        {/* First in its column, where it is seen without scrolling. */}
        {onward}
        {view.run ? <ObjectiveList objectives={view.run.objectives} compact /> : null}
        <div className="phone-result__head">
          <h2 className="phone-result__title">The table</h2>
          {hide}
        </div>
        <ul className="phone-result__rows">
          {[...SEATS]
            .sort((a, b) => (result.payments[b] ?? 0) - (result.payments[a] ?? 0) || a - b)
            .map((s) => (
              <li key={s} className={`phone-result__row${s === seat ? " phone-result__row--you" : ""}`}>
                <span className="phone-result__name">
                  {nameOf(s)}
                  {s === seat ? <span className="phone-result__tag">You</span> : null}
                </span>
                <span className="phone-result__delta">{signed(result.payments[s] ?? 0)}</span>
                <span className="phone-result__count">{chipsOf(view.scores[s])}</span>
              </li>
            ))}
        </ul>
        <span className="phone-result__next">
          {next.note || `${nextDealer === seat ? "You deal" : `${nameOf(nextDealer)} deals`} hand ${view.handNumber + 1}.`}
        </span>
      </div>
    </section>
  );
}
