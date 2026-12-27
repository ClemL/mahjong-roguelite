"use client";

import { type KeyboardEvent, type ReactNode, useId, useRef, useState } from "react";
import { PLAYER_SEAT, type RoomView, SPEED_LEVELS, type SpeedLevel } from "@/game/room";
import type { RoomApi } from "@/hooks/useRoom";
import type { AppearanceApi } from "@/hooks/useAppearance";
import type { AnnounceSpeed, SpeechLanguage, TabletDensity, TabletDisplay } from "@/hooks/useLocalSetting";
import type { SoundToggle } from "@/hooks/useRoomSound";
import { THEMES, TILE_STYLES } from "@/game/appearance";
import {
  DEAD_WALL_TILES,
  type RuleConfig,
  flowersInPlay,
  liabilityInPlay,
  minFaanFor,
  multipleWinnersInPlay,
  othersPayHalfInPlay,
  playOutWallInPlay,
  sacredDiscardInPlay,
  sevenPairsInPlay,
} from "@/game/rules";
import { type SegmentOption, Segmented, SwitchRow } from "./SettingControls";
import { SplitSetting } from "./SplitSetting";
import { pane } from "@/hooks/oneScreen";
import { AppearancePanel } from "./AppearancePanel";
import { FaanPanel, RulesPanel } from "./SidePanels";
import { positionOf } from "./tableLayout";
import { TEXT_SIZE_OPTIONS, useTextSize } from "@/hooks/textSize";
import { InstallRow } from "./InstallRow";

export const SPEEDS: SegmentOption<`${SpeedLevel}`>[] = SPEED_LEVELS.map((s) => ({
  value: `${s.level}` as `${SpeedLevel}`,
  label: s.label,
  hint: `About ${s.turnMs / 1000} seconds per computer turn, with the animations paced to match`,
}));

/** How large this tablet draws the table, roomiest first. */
const DENSITY_OPTIONS: SegmentOption<TabletDensity>[] = [
  { value: "cosy", label: "Cosy", hint: "Larger discards, thicker racks and bigger buttons, for reading across a table" },
  { value: "normal", label: "Normal", hint: "The usual size" },
  { value: "compact", label: "Compact", hint: "Smaller discards and racks, more room in the middle" },
  {
    value: "extra",
    label: "Extra compact",
    hint: "The smallest tiles and racks, for a small tablet or a long hand",
  },
];

/** Each discard named aloud as it lands, at a speaking pace to suit the table, or not at all. */
export const ANNOUNCE_OPTIONS: SegmentOption<AnnounceSpeed>[] = [
  { value: "off", label: "Off", hint: "Discards land without a word" },
  { value: "slow", label: "Slow", hint: "Every tile named as it is thrown — 五筒, 紅中, 東 — said slowly and clearly" },
  { value: "normal", label: "Normal", hint: "Every tile named as it is thrown — 五筒, 紅中, 東 — at the voice's own pace" },
  {
    value: "fast",
    label: "Fast",
    hint: "Every tile named as it is thrown — 五筒, 紅中, 東 — quickly, to keep up with fast computer players",
  },
];

/** What the tablet speaks in, for the calls, the discards and the win alike. */
export const LANGUAGE_OPTIONS: SegmentOption<SpeechLanguage>[] = [
  {
    value: "cantonese",
    label: "Cantonese",
    sub: "廣東話",
    hint: "碰, 食糊, 五筒, 東 in the tablet's Cantonese voice. A tablet without one can add it in its text-to-speech settings",
  },
  { value: "english", label: "English", hint: "Pung, Mahjong, 5 Dots, East: the calls and tiles by their English names" },
];

const EDGES = ["bottom", "right", "top", "left"];

/** The rules the hands are scored and paid under, a few words each. */
export function rulesInForce(config: RuleConfig): string[] {
  return [
    `Min ${config.minFaan} faan`,
    ...(minFaanFor(config, false) > config.minFaan ? [`Computer min ${minFaanFor(config, false)}`] : []),
    flowersInPlay(config) ? "Flowers in" : "No flowers",
    liabilityInPlay(config) ? "包 Liability" : "No liability",
    othersPayHalfInPlay(config) ? "Others pay half" : "Discarder pays alone",
    multipleWinnersInPlay(config) ? "雙響 Every winner paid" : "截糊 First winner only",
    playOutWallInPlay(config) ? "Every tile played" : `${DEAD_WALL_TILES}-tile dead wall`,
    ...(sacredDiscardInPlay(config) ? ["現打 Sacred discard"] : []),
    ...(sevenPairsInPlay(config) ? ["七對子 Seven Pairs"] : []),
  ];
}

type Section = "pace" | "tablet" | "look" | "reference";

function Card({ title, aside, children, tall = false }: { title: string; aside?: ReactNode; children: ReactNode; tall?: boolean }) {
  return (
    <section className={`tset-card${tall ? " tset-card--tall" : ""}`}>
      <div className="tset-card__head">
        <h3 className="tset-card__title">{title}</h3>
        {aside}
      </div>
      {children}
    </section>
  );
}

const ICONS: Record<Section, ReactNode> = {
  pace: (
    <>
      <circle cx="12" cy="13" r="8" />
      <path d="M12 9v4l2 2M9 2h6" />
    </>
  ),
  tablet: (
    <>
      <rect x="3" y="4" width="18" height="14" rx="2" />
      <path d="M8 21h8" />
    </>
  ),
  look: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 3a9 9 0 0 0 0 18" />
    </>
  ),
  reference: (
    <>
      <path d="M9 9a3 3 0 1 1 3 3v2" />
      <circle cx="12" cy="12" r="10" />
      <path d="M12 17h.01" />
    </>
  ),
};

/**
 * What the table is set to, as opposed to what it is doing: the pace, this
 * tablet's own display, the look, and the rules for reference, one section at a
 * time beside a rail that says what each is set to. The rules a run is played
 * by are fixed, so runs can be compared.
 */
export function TableSettings({
  api,
  view,
  sound,
  appearance,
  display,
}: {
  api: RoomApi;
  view: RoomView;
  sound?: SoundToggle;
  appearance: AppearanceApi;
  /** This tablet's own display choices. */
  display?: TabletDisplay;
}) {
  const [section, setSection] = useState<Section>("pace");
  const [textSize, setTextSize] = useTextSize();
  const ids = useId();
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const config = view.config;
  const speedLabel = SPEED_LEVELS.find((s) => s.level === view.settings.speed)?.label ?? "Normal";
  const themeLabel = THEMES.find((t) => t.value === appearance.appearance.theme)?.label ?? "";
  const facesLabel = TILE_STYLES.find((t) => t.value === appearance.appearance.tiles)?.label ?? "";

  const sections: { key: Section; name: string; summary: string }[] = [
    { key: "pace", name: "Pace & play", summary: `${speedLabel} computers` },
    {
      key: "tablet",
      name: pane() ? "This screen" : "This tablet",
      summary: [
        sound ? (sound.muted ? "Sound off" : "Sound on") : null,
        display && display.announce !== "off" ? "discards announced" : null,
        display ? (display.wall === "on" ? "wall shown" : "wall hidden") : null,
        display ? DENSITY_OPTIONS.find((d) => d.value === display.density)?.label : null,
      ]
        .filter(Boolean)
        .join(" · "),
    },
    { key: "look", name: "Look", summary: `${themeLabel} · ${facesLabel} faces` },
    { key: "reference", name: "Rules & faan", summary: `Min ${config.minFaan} faan · full rules` },
  ];

  // Up and down move between sections, as in any list of tabs.
  const onTabKey = (e: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const step = e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const next = (index + step + sections.length) % sections.length;
    setSection(sections[next].key);
    tabs.current[next]?.focus();
  };

  return (
    <div className="tset">
      <nav className="tset__rail" aria-label="Settings sections">
        <div role="tablist" aria-orientation="vertical" className="tset__tabs">
          {sections.map((s, i) => {
            const on = s.key === section;
            return (
              <button
                key={s.key}
                ref={(el) => {
                  tabs.current[i] = el;
                }}
                type="button"
                role="tab"
                id={`${ids}-tab-${s.key}`}
                aria-selected={on}
                aria-controls={`${ids}-panel`}
                tabIndex={on ? 0 : -1}
                className={`tset__tab${on ? " tset__tab--on" : ""}`}
                onClick={() => setSection(s.key)}
                onKeyDown={(e) => onTabKey(e, i)}
              >
                <svg
                  className="tset__icon"
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  {ICONS[s.key]}
                </svg>
                <span className="tset__tab-text">
                  <span className="tset__tab-name">{s.name}</span>
                  <span className="tset__tab-sum">{s.summary}</span>
                </span>
              </button>
            );
          })}
        </div>

        {/* For a tablet laid down at a different angle to the chairs. */}
        <div className="tset__board">
          <span className="tset__board-label">Board</span>
          <span className="tset__board-text">
            You sit at the {EDGES[positionOf(PLAYER_SEAT, view.settings.rotation)]} edge of this tablet
          </span>
          <button
            type="button"
            className="btn tset__rotate"
            disabled={api.busy}
            onClick={() => void api.control({ type: "rotate" })}
          >
            <span aria-hidden="true">↻</span> Rotate a quarter turn
          </button>
        </div>
      </nav>

      <div className="tset__content" role="tabpanel" id={`${ids}-panel`} aria-labelledby={`${ids}-tab-${section}`}>
        {section === "pace" ? (
          <div className="tset__grid tset__grid--one">
            <Card title="Computer players">
              <Segmented
                label="Speed"
                options={SPEEDS}
                value={`${view.settings.speed}` as `${SpeedLevel}`}
                onChange={(value) => void api.control({ type: "speed", value: Number(value) })}
              />
            </Card>
            <Card title="Your play">
              <SwitchRow
                label="Take back a discard"
                hint="For five seconds after you throw a tile, until someone claims it, with take back on among your phone’s assists. The table waits that long only while it is on"
                checked={view.settings.takeBack !== false}
                disabled={api.busy}
                onChange={(value) => void api.control({ type: "takeBack", value })}
              />
              <SwitchRow
                label="Achievements"
                hint="A small pop-up when you earn one — a self-draw, three pungs, a hat trick of wins — and every one listed when the round ends. Switched off, they still count and still unlock things"
                checked={view.settings.achievements !== false}
                disabled={api.busy}
                onChange={(value) => void api.control({ type: "achievements", value })}
              />
            </Card>
          </div>
        ) : null}

        {section === "tablet" ? (
          <div className="tset__grid tset__grid--one">
            <Card title={pane() ? "On this screen" : "On this tablet"}>
              <SplitSetting />
              {sound ? (
                <SwitchRow
                  label="Sound"
                  hint="Clacks on discards, claims and wins"
                  checked={!sound.muted}
                  onChange={(on) => sound.setMuted(!on)}
                />
              ) : null}
              {display ? (
                <>
                  <SwitchRow
                    label="Table talk"
                    hint="Your opponents’ story, told as each round opens, what they say about a claim or a win, and the chat around the shop"
                    checked={display.tableTalk === "on"}
                    onChange={(on) => display.setTableTalk(on ? "on" : "off")}
                  />
                  <SwitchRow
                    label="Turn light"
                    hint="The discard area of whoever is to play is lit a little"
                    checked={display.turnGlow === "on"}
                    onChange={(on) => display.setTurnGlow(on ? "on" : "off")}
                  />
                  <SwitchRow
                    label="Spoken calls"
                    hint="The tablet says 碰, 上, 槓 and 食糊 aloud, then a winning hand's main pattern and its faan — 清一色，七番; not while the sound is off"
                    checked={display.callouts === "on"}
                    onChange={(on) => display.setCallouts(on ? "on" : "off")}
                  />
                  <Segmented
                    label="Announce discards"
                    options={ANNOUNCE_OPTIONS}
                    value={display.announce}
                    note={
                      sound?.muted && display.announce !== "off"
                        ? "Silent while the sound is off"
                        : undefined
                    }
                    onChange={display.setAnnounce}
                  />
                  <Segmented
                    label="Spoken language"
                    options={LANGUAGE_OPTIONS}
                    value={display.language}
                    onChange={display.setLanguage}
                  />
                  <SwitchRow
                    label="Wall"
                    hint="The tiles still to be drawn, faint under the table; draws leave from it"
                    checked={display.wall === "on"}
                    onChange={(on) => display.setWall(on ? "on" : "off")}
                  />
                  <Segmented
                    label="Size"
                    options={DENSITY_OPTIONS}
                    value={display.density}
                    onChange={display.setDensity}
                  />
                  <Segmented
                    label="Text size"
                    options={TEXT_SIZE_OPTIONS}
                    value={textSize}
                    onChange={setTextSize}
                  />
                </>
              ) : null}
              <InstallRow device="tablet" />
            </Card>
          </div>
        ) : null}

        {section === "look" ? <AppearancePanel api={appearance} /> : null}

        {section === "reference" ? (
          <>
            <div className="tset__force">
              <span className="tset__force-label">In force</span>
              {rulesInForce(config).map((rule) => (
                <span key={rule} className="tset__chip">
                  {rule}
                </span>
              ))}
            </div>
            <RulesPanel config={config} />
            <FaanPanel config={config} />
          </>
        ) : null}
      </div>
    </div>
  );
}
