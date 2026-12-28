"use client";

import { type KeyboardEvent, type ReactNode, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  CAST_NOTES,
  CHARACTER_NOTES,
  EXAMPLE_HAND,
  FORM_NOTES,
  OBJECTIVE_NOTES,
  RARITY_NAMES,
  RUN_NOTES,
  SET_NOTES,
  SYNERGY_NOTES,
  upgradeShelves,
} from "@/game/codex";
import { CHARMS, CHARM_IDS } from "@/game/charms";
import type { Found } from "@/game/achievements";
import { FORMS, FORM_LABELS, OPPONENTS, SIGNS } from "@/game/opponents";
import { NO_PERKS } from "@/game/perks";
import { DEFAULT_RULES, type RuleConfig, ruleNotes } from "@/game/rules";
import type { RunView } from "@/game/run";
import type { TileCode } from "@/game/tiles";
import { UPGRADES, UPGRADE_IDS } from "@/game/upgrades";
import { Modal } from "./Modal";
import { Portrait } from "./Portrait";
import { FaanTable, NoteList } from "./SidePanels";
import { TileFace } from "./TileView";

const TABS = [
  { key: "run", name: "The run" },
  { key: "rules", name: "Rules" },
  { key: "upgrades", name: "Upgrades" },
  { key: "characters", name: "Characters" },
] as const;
type Tab = (typeof TABS)[number]["key"];

/** A run is one round of the winds at a time, whatever the rules say of a longer game. */
const RUN_RULES: RuleConfig = { ...DEFAULT_RULES, rounds: 1 };

function Section({ title, children }: { title: string; children: ReactNode }) {
  const id = useId();
  return (
    <section aria-labelledby={id}>
      <h3 className="modal__section" id={id}>
        {title}
      </h3>
      {children}
    </section>
  );
}

function Tiles({ codes }: { codes: readonly TileCode[] }) {
  return (
    <span className="codex__tiles">
      {codes.map((code, i) => (
        <TileFace key={i} code={code} size="sm" />
      ))}
    </span>
  );
}

function RunTab({ run }: { run: RunView | null }) {
  return (
    <>
      <NoteList notes={RUN_NOTES} />
      <Section title="The perks">
        <ul className="codex__list codex__list--two">
          {CHARM_IDS.map((id) => (
            <li key={id} className="codex__item">
              <strong>
                {CHARMS[id].name} {CHARMS[id].chinese}
              </strong>
              {run?.charm === id ? <span className="codex__price">✓ Yours</span> : null}
              <span className="codex__about">{CHARMS[id].detail}</span>
            </li>
          ))}
        </ul>
      </Section>
      <Section title="What a round may ask">
        <ul className="codex__list">
          {OBJECTIVE_NOTES.map(({ kind, first, last, from, about }) => (
            <li key={kind} className="codex__item">
              <strong>{first}</strong>
              <span className="codex__about">
                {from > 1 ? `From round ${from}. ` : ""}At its hardest: {last.charAt(0).toLowerCase() + last.slice(1)}. {about}
              </span>
            </li>
          ))}
        </ul>
      </Section>
    </>
  );
}

function RulesTab({ config }: { config: RuleConfig }) {
  return (
    <>
      <p className="codex__lead">
        Draw a tile, throw a tile, and be the first to hold four sets and a pair. The rarer the hand, the more faan it
        is worth, and the more chips it pays.
      </p>
      <Section title="Sets">
        <ul className="codex__list codex__list--two">
          {SET_NOTES.map(({ title, chinese, tiles, about }) => (
            <li key={title} className="codex__item">
              <Tiles codes={tiles} />
              <strong>
                {title} {chinese}
              </strong>
              <span className="codex__about">{about}</span>
            </li>
          ))}
        </ul>
      </Section>
      <Section title="A winning hand">
        <Tiles codes={EXAMPLE_HAND} />
      </Section>
      <Section title="In full">
        <NoteList notes={ruleNotes(config)} />
      </Section>
      <Section title="What a hand is worth">
        <FaanTable config={config} />
      </Section>
    </>
  );
}

/** How much of a page is written up, and what fills in the rest. */
function Tally({ of, known, all, unread }: { of: "met" | "bought"; known: number | null; all: number; unread: boolean }) {
  const what = of === "met" ? "characters" : "upgrades";
  const how = of === "met" ? "sat down with them" : "bought them";
  return (
    <p className="codex__lead">
      {known === null
        ? `The ${what} are written up here once you have ${how}. Those you have ${of} so far show once your run has started.`
        : known === all
          ? `You have ${of} all ${all}.`
          : `You have ${of} ${known} of the ${all}. The rest are written up once you have ${how}.`}
      {unread ? " Your record could not be read, so this counts only this run." : ""}
    </p>
  );
}

function UpgradesTab({ run, found }: { run: RunView | null; found: Found | null }) {
  const perks = run?.terms ?? NO_PERKS;
  return (
    <>
      <p className="codex__lead">
        The shop sells these with the chips in your purse. Each adds faan to a win that meets its condition, for the
        rest of the run. An upgrade never wins a hand for you: the hand has to be complete without it.
      </p>
      <Tally of="bought" known={found && found.bought.length} all={UPGRADE_IDS.length} unread={run?.pastUnread ?? false} />
      {upgradeShelves(perks).map(({ rarity, odds, upgrades }) => (
        <Section key={rarity} title={`${RARITY_NAMES[rarity]} · ${odds}% of what the shop puts out`}>
          <ul className="codex__list codex__list--two">
            {upgrades.map(({ id, price }) => {
              const { name, chinese, detail } = UPGRADES[id];
              const known = found?.bought.includes(id);
              return (
                <li key={id} className={known ? "codex__item" : "codex__item codex__item--unknown"}>
                  <strong>{known ? `${name} ${chinese}` : "Not bought yet"}</strong>
                  <span className="codex__price">{run?.upgrades.includes(id) ? "✓ Yours" : `${price} chips`}</span>
                  {known ? <span className="codex__about">{detail}</span> : null}
                </li>
              );
            })}
          </ul>
        </Section>
      ))}
      <Section title="What goes together">
        <NoteList notes={SYNERGY_NOTES} />
      </Section>
      <p className="codex__lead">
        The first upgrade in every shop is a common one, and those odds are for the rest.
        {perks.luck > 0 || perks.discount > 0 ? " Odds and prices here are yours, with what your achievements and your perk do to them." : ""}
      </p>
    </>
  );
}

function CharactersTab({ run, found }: { run: RunView | null; found: Found | null }) {
  return (
    <>
      <NoteList notes={CAST_NOTES} />
      <Tally of="met" known={found && found.met.length} all={SIGNS.length} unread={run?.pastUnread ?? false} />
      <Section title="The twelve">
        <ul className="codex__list codex__list--two">
          {SIGNS.map((sign) => {
            const { name, chinese, title } = OPPONENTS[sign];
            const known = found?.met.includes(sign);
            return (
              <li key={sign} className={`codex__item codex__item--face${known ? "" : " codex__item--unknown"}`}>
                <Portrait sign={sign} size="bust" />
                <strong>{known ? `${name} ${chinese}` : "Not met yet"}</strong>
                {known ? <span className="codex__title">{title}</span> : null}
                {known ? <span className="codex__about">{CHARACTER_NOTES[sign]}</span> : null}
              </li>
            );
          })}
        </ul>
      </Section>
      <Section title="What can become of them">
        <ul className="codex__list">
          {FORMS.map((form) => (
            <li key={form} className="codex__item">
              <strong>{FORM_LABELS[form]}</strong>
              <span className="codex__about">{FORM_NOTES[form]}</span>
            </li>
          ))}
        </ul>
      </Section>
    </>
  );
}

interface CodexProps {
  config?: RuleConfig;
  run?: RunView | null;
  /** What the player has come across, for a page with no run to ask. */
  found?: Found;
}

/** Everything there is to look up, behind one button: how a run goes, the rules, the upgrades and the characters. */
export function CodexDialog({ config = RUN_RULES, run = null, found, onClose }: CodexProps & { onClose: () => void }) {
  const known = run?.found ?? found ?? null;
  const [tab, setTab] = useState<Tab>("run");
  const ids = useId();
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const page = useRef<HTMLDivElement>(null);
  const show = (index: number) => {
    setTab(TABS[index].key);
    tabs.current[index]?.focus();
    // The next page starts at its top, not as far down as the last was read.
    if (page.current) page.current.scrollTop = 0;
  };
  const onKey = (e: KeyboardEvent, index: number) => {
    const last = TABS.length - 1;
    const to = { ArrowRight: index === last ? 0 : index + 1, ArrowLeft: index === 0 ? last : index - 1, Home: 0, End: last }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    show(to);
  };
  return (
    <Modal open title="Codex" onClose={onClose} className="codex">
      <div role="tablist" aria-label="Codex" className="bench__tabs codex__tabs">
        {TABS.map((t, i) => (
          <button
            key={t.key}
            ref={(el) => {
              tabs.current[i] = el;
            }}
            type="button"
            role="tab"
            id={`${ids}-${t.key}`}
            aria-selected={t.key === tab}
            aria-controls={`${ids}-page`}
            tabIndex={t.key === tab ? 0 : -1}
            className="bench__tab"
            onClick={() => show(i)}
            onKeyDown={(e) => onKey(e, i)}
          >
            {t.name}
          </button>
        ))}
      </div>
      {/* Focusable, so the arrow keys scroll it: most pages have nothing in them to tab to. */}
      <div ref={page} className="codex__page" role="tabpanel" id={`${ids}-page`} aria-labelledby={`${ids}-${tab}`} tabIndex={0}>
        {tab === "run" ? <RunTab run={run} /> : null}
        {tab === "rules" ? <RulesTab config={config} /> : null}
        {tab === "upgrades" ? <UpgradesTab run={run} found={known} /> : null}
        {tab === "characters" ? <CharactersTab run={run} found={known} /> : null}
      </div>
    </Modal>
  );
}

/** The button, with the codex behind it. */
export function CodexButton({ className = "btn btn--sm btn--ghost", ...codex }: CodexProps & { className?: string }) {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  return (
    <>
      <button ref={trigger} type="button" className={className} aria-haspopup="dialog" onClick={() => setOpen(true)}>
        Codex
      </button>
      {/* In the screen frame, past anything that would clip it, so it turns with a page held upright. */}
      {open
        ? createPortal(<CodexDialog {...codex} onClose={() => setOpen(false)} />, trigger.current?.closest(".screen") ?? document.body)
        : null}
    </>
  );
}
