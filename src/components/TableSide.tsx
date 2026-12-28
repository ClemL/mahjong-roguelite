"use client";

import { type ReactNode, useId } from "react";
import type { PublicPlayer, RoomView, SpeedLevel } from "@/game/room";
import { Portrait } from "./Portrait";
import { type RuleConfig, othersPayHalfInPlay } from "@/game/rules";
import { type Seat, roundName, seatWind, tileGlyph } from "@/game/tiles";
import type { RoomApi } from "@/hooks/useRoom";
import type { AppearanceApi } from "@/hooks/useAppearance";
import type { FullscreenApi } from "@/hooks/useFullscreen";
import { SIDE_PANES, type SidePane, type TabletDisplay, useFoldedPanes, useHiddenPanes } from "@/hooks/useLocalSetting";
import type { SoundToggle } from "@/hooks/useRoomSound";
import type { WakeLockState } from "@/hooks/useWakeLock";
import { MetCount, ObjectiveList, RoundWon, RunTrack } from "./Objectives";
import { BossNote } from "./RunKinds";
import { wallIsLow } from "./moods";
import { Gems } from "./Charms";
import { UpgradeList } from "./Shop";
import { roundLabel } from "./runText";
import { Segmented, SwitchRow } from "./SettingControls";
import { TableActions, TableMenu, WakeNote, occupantName } from "./TableControls";
import { SPEEDS, rulesInForce } from "./TableSettings";
import { chipsOf } from "./TableEffects";
import { joinNames, winnersOf } from "./TableResult";

const SEATS: Seat[] = [0, 1, 2, 3];

const ORDINALS = ["1st", "2nd", "3rd", "4th"];

/** A change in chips, signed, with a true minus. */
function signed(n: number): string {
  return n > 0 ? `+${n}` : n < 0 ? `−${-n}` : "0";
}

/**
 * Who is ahead: each seat's place, shared on a tie, so two players level on
 * chips are both second rather than one of them arbitrarily third.
 */
export function standings(scores: readonly number[]): number[] {
  return scores.map((score) => scores.filter((other) => other > score).length);
}

/** Dealerships in a round: one for each seat, the player's first. */
const DEALERSHIPS = 4;

const PANE_TITLES: Record<SidePane, string> = {
  round: "Round",
  scores: "Scores",
  scoring: "Scoring",
  objectives: "Objectives",
  settings: "Settings",
};

/** How each pane is folded and closed: shared by every card, so each says only what it holds. */
type PaneControls = {
  onHide: (pane: SidePane) => void;
  folded: SidePane[];
  onFold: (pane: SidePane) => void;
};

/**
 * A pane, with a chevron before its title that folds it down to that one line
 * and back, and a way to close it for anyone who would rather not see it at all.
 */
function Card({
  pane,
  controls,
  children,
}: {
  pane: SidePane;
  controls: PaneControls;
  children: ReactNode;
}) {
  const id = useId();
  const title = PANE_TITLES[pane];
  const folded = controls.folded.includes(pane);
  return (
    <section className={`side__card side__${pane}${folded ? " side__card--folded" : ""}`} aria-labelledby={id}>
      <div className="side__cardhead">
        <button
          type="button"
          className="side__fold"
          aria-label={`${folded ? "Unfold" : "Fold"} ${title}`}
          aria-expanded={!folded}
          onClick={() => controls.onFold(pane)}
        >
          <svg
            className="side__fold-icon"
            aria-hidden="true"
            width="12"
            height="12"
            viewBox="0 0 12 12"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M2.5 4.5 6 8l3.5-3.5" />
          </svg>
        </button>
        <h3 className="side__title" id={id}>
          {title}
        </h3>
        <button
          type="button"
          className="side__hide"
          aria-label={`Hide ${title}`}
          onClick={() => controls.onHide(pane)}
        >
          <span aria-hidden="true">×</span>
        </button>
      </div>
      {folded ? null : children}
    </section>
  );
}

/** The round, the dealership, the wall, and who the table is waiting on. */
function RoundCard({ view, controls }: { view: RoomView; controls: PaneControls }) {
  const name = (seat: Seat) => occupantName(view.players[seat]);
  const deal = Math.min(view.dealership + 1, DEALERSHIPS);
  const doing =
    view.phase === "gameOver"
      ? "The round is over"
      : view.phase === "handOver"
        ? view.result?.type === "win" && view.result.winner !== null
          ? `${joinNames(winnersOf(view.result).map((w) => name(w.winner)))} won the hand`
          : "The hand washed out"
        : view.awaitingClaimSeats.length > 0
          ? `Waiting on ${view.awaitingClaimSeats.map(name).join(" and ")}`
          : `${name(view.turn)} to play`;

  return (
    <Card pane="round" controls={controls}>
      <div className="side__roundline">
        <span className="side__roundwind" aria-hidden>
          {tileGlyph(view.roundWind)}
        </span>
        <span className="side__roundtext">
          <strong>
            {roundLabel(view.run)} · hand {view.handNumber}
          </strong>
          <span className="seat__meta">
            {roundName(view.roundWind)} wind · {name(view.dealer)} deals, {deal} of {DEALERSHIPS}
          </span>
          <span className="side__now">
            <span className={wallIsLow(view) ? "wall-low" : undefined}>{view.wallCount} tiles left</span> · <strong>{doing}</strong>
          </span>
        </span>
      </div>
      {/* One pip per dealership: done, this one, still to come. The round ends
          when the deal has been past all four. Told apart by shape as well as
          fill, and said in words above. */}
      <div className="side__dealsrow">
        <ol className="side__deals" aria-hidden>
          {Array.from({ length: DEALERSHIPS }, (_, i) => (
            <li
              key={i}
              className={i + 1 < deal ? "side__deal side__deal--done" : i + 1 === deal ? "side__deal side__deal--now" : "side__deal"}
            />
          ))}
        </ol>
        <Gems run={view.run} />
      </div>
    </Card>
  );
}

/** What the round asks for, how each stands, and how far the run has got. */
function ObjectivesCard({ view, controls }: { view: RoomView; controls: PaneControls }) {
  if (!view.run) return null;
  return (
    <Card pane="objectives" controls={controls}>
      <div className="side__run">
        <RunTrack run={view.run} />
        <MetCount run={view.run} />
      </div>
      <BossNote run={view.run} />
      <RoundWon run={view.run} />
      <ObjectiveList objectives={view.run.objectives} />
      <UpgradeList run={view.run} />
    </Card>
  );
}

/** The opponent in a seat, small; the player has no picture. */
function SeatFace({ player }: { player: PublicPlayer }) {
  return player.occupant.sign ? <Portrait sign={player.occupant.sign} form={player.occupant.form} size="pixel" /> : null;
}

/** Everyone's chips, their place, and what the last hand did to them. */
function ScoreCard({ view, controls }: { view: RoomView; controls: PaneControls }) {
  const name = (seat: Seat) => occupantName(view.players[seat]);
  const place = standings(view.scores);
  const last = view.history.at(-1) ?? null;
  const lastLine = last
    ? last.type === "win" && last.winner !== null
      ? `Hand ${last.handNumber}: ${name(last.winner)} won ${last.faan ?? 0} faan${last.pattern ? `, ${last.pattern.name}` : ""}${
          last.from !== null && last.from !== last.winner ? `, off ${name(last.from)}` : ", self-drawn"
        }`
      : `Hand ${last.handNumber}: washed out`
    : null;

  return (
    <Card pane="scores" controls={controls}>
      <table className="side__board">
        <thead>
          <tr>
            <th scope="col">Seat</th>
            <th scope="col" className="side__num">
              Chips
            </th>
            {/* Before anything is scored everyone is level: nothing to rank. */}
            {last ? (
              <>
                <th scope="col" className="side__num">
                  Last hand
                </th>
                <th scope="col" className="side__num">
                  Place
                </th>
              </>
            ) : null}
          </tr>
        </thead>
        <tbody>
          {SEATS.map((seat) => {
            const change = last ? (last.payments[seat] ?? 0) : null;
            return (
              <tr key={seat} className={place[seat] === 0 ? "side__row side__row--lead" : "side__row"}>
                <th scope="row">
                  <span className="side__who">
                    <span className="side__wind" aria-hidden>
                      {tileGlyph(seatWind(seat, view.dealer))}
                    </span>
                    <SeatFace player={view.players[seat]} />
                    <span className="side__name">{name(seat)}</span>
                    {view.dealer === seat ? <span className="seat__badge">Dealer</span> : null}
                    {view.players[seat].out ? <span className="seat__badge seat__badge--out">Out</span> : null}
                  </span>
                </th>
                <td className="side__num side__chips">{chipsOf(view.scores[seat])}</td>
                {change !== null ? (
                  <>
                    <td className={change > 0 ? "side__num side__change side__change--up" : "side__num side__change"}>
                      {signed(change)}
                    </td>
                    <td className="side__num side__place">{ORDINALS[place[seat]]}</td>
                  </>
                ) : null}
              </tr>
            );
          })}
        </tbody>
      </table>
      {lastLine ? <p className="side__note">{lastLine}</p> : null}
    </Card>
  );
}

/** The rules a win is paid under: what is in force, and points for each faan. */
function RulesCard({ config, controls }: { config: RuleConfig; controls: PaneControls }) {
  const from = Math.max(0, config.minFaan);
  const faans = Array.from({ length: Math.max(0, config.limitFaan - from + 1) }, (_, i) => from + i);
  return (
    <Card pane="scoring" controls={controls}>
      <div className="side__chips-row">
        {rulesInForce(config).map((rule) => (
          <span key={rule} className="tset__chip">
            {rule}
          </span>
        ))}
      </div>
      <table className="side__payout">
        <caption className="sr-only">Points owed by each payer, by faan</caption>
        <tbody>
          <tr>
            <th scope="row">Faan</th>
            {faans.map((f) => (
              <td key={f}>{f === config.limitFaan ? `${f}+` : f}</td>
            ))}
          </tr>
          <tr>
            <th scope="row">Points</th>
            {faans.map((f) => (
              <td key={f}>{config.payoutTable[f] ?? 0}</td>
            ))}
          </tr>
        </tbody>
      </table>
      <p className="side__note">
        Self-drawn, each of the other three pays that. Off a discard the thrower pays it
        {othersPayHalfInPlay(config) ? ", and the other two half each" : " alone"}.
      </p>
    </Card>
  );
}

/** The settings touched mid-game; the rest stay behind the Settings button. */
function SettingsCard({
  api,
  view,
  sound,
  display,
  controls,
}: {
  api: RoomApi;
  view: RoomView;
  sound?: SoundToggle;
  display: TabletDisplay;
  controls: PaneControls;
}) {
  return (
    <Card pane="settings" controls={controls}>
      {sound ? (
        <SwitchRow
          label="Sound"
          hint="How loud is under Settings"
          checked={!sound.muted}
          onChange={(on) => sound.setMuted(!on)}
        />
      ) : null}
      <SwitchRow
        label="Turn light"
        hint="The discard area of whoever is to play is lit a little"
        checked={display.turnGlow === "on"}
        onChange={(on) => display.setTurnGlow(on ? "on" : "off")}
      />
      <Segmented
        label="Computer speed"
        options={SPEEDS}
        value={`${view.settings.speed}` as `${SpeedLevel}`}
        onChange={(value) => void api.control({ type: "speed", value: Number(value) })}
      />
    </Card>
  );
}

/**
 * Beside the squared felt on a widescreen tablet: the bar's controls, and
 * what there was no room for — the round's objectives, where it stands, the
 * chips, the rules a win is paid under, and the settings reached for mid-game.
 */
export function TableSide({
  api,
  view,
  sound,
  sheet,
  wakeLock,
  appearance,
  display,
  fullscreen,
}: {
  api: RoomApi;
  view: RoomView;
  sound?: SoundToggle;
  sheet: { aside: boolean; show: () => void };
  wakeLock: WakeLockState;
  appearance: AppearanceApi;
  display: TabletDisplay;
  fullscreen: FullscreenApi;
}) {
  const panes = useHiddenPanes();
  const folds = useFoldedPanes();
  const shown = (pane: SidePane) => !panes.hidden.includes(pane);
  const controls: PaneControls = { onHide: panes.hide, folded: folds.folded, onFold: folds.toggle };

  return (
    <aside className="side" aria-label="The run">
      <header className="side__head">
        <span className="tableview__code">{roundLabel(view.run)}</span>
        <span className="topbar__spacer" />
        <div className="actions">
          <TableActions api={api} view={view} sheet={sheet} />
          <TableMenu
            api={api}
            view={view}
            sound={sound}
            appearance={appearance}
            display={display}
            fullscreen={fullscreen}
          />
        </div>
        <WakeNote state={wakeLock} />
      </header>
      <div className="side__body">
        <div className="side__cols">
          <div className="side__col">
            {shown("objectives") ? <ObjectivesCard view={view} controls={controls} /> : null}
            {shown("round") ? <RoundCard view={view} controls={controls} /> : null}
            {shown("scores") ? <ScoreCard view={view} controls={controls} /> : null}
          </div>
          <div className="side__col">
            {shown("scoring") ? <RulesCard config={view.config} controls={controls} /> : null}
            {shown("settings") ? (
              <SettingsCard api={api} view={view} sound={sound} display={display} controls={controls} />
            ) : null}
          </div>
        </div>
        {panes.hidden.length > 0 ? (
          <button type="button" className="btn btn--sm btn--ghost side__restore" onClick={panes.showAll}>
            Show hidden panes ({SIDE_PANES.filter((p) => panes.hidden.includes(p)).map((p) => PANE_TITLES[p]).join(", ")})
          </button>
        ) : null}
      </div>
    </aside>
  );
}
