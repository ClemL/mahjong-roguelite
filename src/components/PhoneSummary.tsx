"use client";

import { Portrait } from "./Portrait";
import { useRef } from "react";
import { ACHIEVEMENTS, NO_PAST } from "@/game/achievements";
import { useFrameScroll } from "@/hooks/useFrameScroll";
import type { RoomView } from "@/game/room";
import { type Seat, seatWind, tileGlyph } from "@/game/tiles";
import { chipsOf } from "./TableEffects";
import { standings } from "./TableSide";
import { AchievementBoard, PerkList } from "./Achievements";
import { MetCount, ObjectiveList, RoundWon, RunTrack } from "./Objectives";
import { BossNote } from "./RunKinds";
import { Gems } from "./Charms";
import { UpgradeList } from "./Shop";
import { roundLabel } from "./runText";

const ORDINALS = ["1st", "2nd", "3rd", "4th"];

/** A change in chips, signed, with a true minus. */
function signed(n: number): string {
  return n > 0 ? `+${n}` : n < 0 ? `−${-n}` : "0";
}

/** How many of the latest hands the phone lists, newest first. */
const RECENT_HANDS = 8;

/**
 * The screen past everyone's discards: the round's objectives, where the chips
 * stand, what each hand did to yours, and the achievements earned and still to
 * earn. Nothing here is a decision, so it can take the whole screen under the
 * header; the move coming to you brings the hand straight back.
 */
export function PhoneSummary({
  view,
  you,
  nameOf,
  onClose,
}: {
  view: RoomView;
  you: Seat;
  nameOf: (seat: Seat) => string;
  onClose: () => void;
}) {
  const seats = [0, 1, 2, 3].map((step) => ((you + step) % 4) as Seat);
  const place = standings(view.scores);
  const last = view.history.at(-1) ?? null;
  const mine = view.history.map((h) => ({ hand: h.handNumber, change: h.payments[you] ?? 0, won: h.winner === you }));
  const wins = mine.filter((h) => h.won).length;
  const best = mine.reduce((top, h) => Math.max(top, h.change), 0);
  const recent = mine.slice(-RECENT_HANDS).reverse();

  const on = view.settings.achievements !== false;
  const past = view.run?.past ?? NO_PAST;
  const earnedIn = new Map(view.achievements.map((a) => [a.id, `Earned in round ${a.round}, hand ${a.hand}`]));
  const got = new Set([...past.earned, ...earnedIn.keys()]);
  // Longer than a phone is tall once the badges are in; the sheet keeps every
  // touch for the swipe, so a finger scrolls it through this.
  const sheet = useRef<HTMLElement>(null);
  const scroll = useFrameScroll(sheet);

  return (
    <section
      ref={sheet}
      className="minipond minipond--sheet phone-summary"
      aria-label="Objectives, chips and achievements"
      {...scroll}
    >
      <header className="minipond__head">
        <h2 className="minipond__title">{roundLabel(view.run)}</h2>
        <span className="phone-summary__round">
          Hand {view.handNumber}
        </span>
        <button type="button" className="minipond__close" aria-label="Close the round’s objectives" onClick={onClose}>
          ×
        </button>
      </header>
      <div className="phone-summary__body">
        <div className="phone-summary__col">
          {view.run ? (
            <>
              <div className="phone-summary__run">
                <RunTrack run={view.run} />
                <MetCount run={view.run} />
                <Gems run={view.run} />
              </div>
              <BossNote run={view.run} />
              <RoundWon run={view.run} />
              <ObjectiveList objectives={view.run.objectives} />
              <UpgradeList run={view.run} />
            </>
          ) : null}
          <table className="phone-summary__board">
            <caption className="sr-only">Chips, starting with you and going round in the order of play</caption>
            <thead>
              <tr>
                <th scope="col">Seat</th>
                <th scope="col" className="phone-summary__num">
                  Chips
                </th>
                {last ? (
                  <>
                    <th scope="col" className="phone-summary__num">
                      Last hand
                    </th>
                    <th scope="col" className="phone-summary__num">
                      Place
                    </th>
                  </>
                ) : null}
              </tr>
            </thead>
            <tbody>
              {seats.map((seat) => {
                const change = last ? (last.payments[seat] ?? 0) : null;
                return (
                  <tr key={seat} className={seat === you ? "phone-summary__row--you" : undefined}>
                    <th scope="row">
                      <span className="phone-summary__wind" aria-hidden>
                        {tileGlyph(seatWind(seat, view.dealer))}
                      </span>{" "}
                      {view.players[seat].occupant.sign ? (
                        <Portrait sign={view.players[seat].occupant.sign} form={view.players[seat].occupant.form} size="pixel" className="phone-summary__face" />
                      ) : null}
                      {seat === you ? "You" : nameOf(seat)}
                    </th>
                    <td className="phone-summary__num phone-summary__chips">{chipsOf(view.scores[seat])}</td>
                    {change !== null ? (
                      <>
                        <td
                          className={`phone-summary__num${change > 0 ? " phone-summary__up" : change < 0 ? " phone-summary__down" : ""}`}
                        >
                          {signed(change)}
                        </td>
                        <td className="phone-summary__num">{ORDINALS[place[seat]]}</td>
                      </>
                    ) : null}
                  </tr>
                );
              })}
            </tbody>
          </table>
          {mine.length > 0 ? (
            <>
              <p className="phone-summary__line">
                You have won {wins} of {mine.length} {mine.length === 1 ? "hand" : "hands"}
                {best > 0 ? `; your best took ${signed(best)}` : ""}.
              </p>
              <ol className="phone-summary__hands" aria-label="Your chips, hand by hand, newest first">
                {recent.map((h) => (
                  <li
                    key={h.hand}
                    className={`phone-summary__hand${h.change > 0 ? " phone-summary__up" : h.change < 0 ? " phone-summary__down" : ""}`}
                  >
                    <span className="phone-summary__hand-no">Hand {h.hand}</span>
                    <span className="phone-summary__hand-change">
                      {signed(h.change)}
                      {h.won ? " · won" : ""}
                    </span>
                  </li>
                ))}
              </ol>
            </>
          ) : (
            <p className="phone-summary__line">No hand has been settled yet.</p>
          )}
        </div>

        <div className="phone-summary__col">
          {on ? (
            <>
              {view.run ? <PerkList perks={view.run.perks} title="This run started with" /> : null}
              {view.run?.pastUnread ? (
                <p className="phone-summary__line">
                  Your record could not be read when this run started, so it began without what you have unlocked. Nothing
                  is lost: the next run has it.
                </p>
              ) : null}
              <h3 className="phone-summary__title">
                Your achievements · {got.size} of {ACHIEVEMENTS.length}
              </h3>
              <AchievementBoard past={past} notes={earnedIn} />
            </>
          ) : (
            <p className="phone-summary__line">Achievements are switched off on the tablet.</p>
          )}
        </div>
      </div>
    </section>
  );
}
