"use client";

import { useId, useState } from "react";
import { CHARMS, CUTTER_CHIPS, ENVELOPE_CHIPS, HAGGLER_OFF } from "@/game/charms";
import { objectiveShort } from "@/game/objectives";
import { type RunView, shopIsOpen } from "@/game/run";
import { SYNERGIES, SYNERGY_NEEDS, synergiesOf, synergyStep } from "@/game/synergies";
import { UPGRADES, type UpgradeId, priceOf, salePrice } from "@/game/upgrades";
import type { ShopCommand } from "@/server/runs";
import { Emblem } from "./Emblem";

/** What the run's perk has just done for this shop, where it is one that does. */
export function perkAtShop({ charm, status, gems }: RunView): string | null {
  if (status !== "cleared") return null;
  if (charm === "envelope") return `+${ENVELOPE_CHIPS} chips`;
  if (charm === "cutter") return gems > 0 ? `+${gems * CUTTER_CHIPS} chips` : null;
  if (charm === "haggler") return `${HAGGLER_OFF}% off`;
  return charm === "eye" ? "One more to choose from" : null;
}

/** What an offer would do for its set, if it would do anything. */
export function Together({ id, owned }: { id: UpgradeId; owned: readonly UpgradeId[] }) {
  const step = synergyStep(id, owned);
  if (!step) return null;
  const { name, detail } = SYNERGIES[step.id];
  return step.completes ? (
    <span className="shop__synergy shop__synergy--completes">
      Completes {name}<span className="shop__synergy-detail">: {detail}</span>
    </span>
  ) : (
    <span className="shop__synergy">
      1 of {SYNERGY_NEEDS} for {name}
    </span>
  );
}

/**
 * Which of the objectives just played an offer would have helped with. They only ever
 * go up from there, so the next round asks for the same or more.
 */
export function Helps({ id, run }: { id: UpgradeId; run: RunView }) {
  const { helps } = UPGRADES[id];
  const asked = helps ? run.objectives.filter((o) => helps[o.kind]) : [];
  return asked.length > 0 ? <span className="shop__helps">Helps with: {asked.map((o) => objectiveShort(o).replace(/^./, (c) => c.toLowerCase())).join(", ")}</span> : null;
}

/** What the run owns, each with what the shop gives for it. */
export function SellBack({ id, run, busy, onShop }: { id: string; run: RunView; busy: boolean; onShop: (command: ShopCommand) => void }) {
  const held = synergiesOf(run.upgrades);
  return (
    <ul className="shop__sell" id={id} aria-label="Sell back for half the price">
      {run.upgrades.map((u) => {
        const left = synergiesOf(run.upgrades.filter((other) => other !== u));
        const lost = held.filter((s) => !left.includes(s));
        const chips = salePrice(u, run.terms.discount);
        return (
          <li key={u} className="shop__sale">
            <span className="shop__text">
              <span className="shop__name">{UPGRADES[u].name}</span>
              <span className="shop__detail">
                {lost.length > 0 ? `Ends ${lost.map((s) => SYNERGIES[s].name).join(" and ")}. ` : ""}
                {UPGRADES[u].detail}
              </span>
            </span>
            <button
              type="button"
              className="btn shop__buy"
              disabled={busy}
              aria-label={`Sell ${UPGRADES[u].name} for ${chips} chips`}
              onClick={() => onShop({ type: "sell", upgrade: u })}
            >
              Sell · +{chips}
            </button>
          </li>
        );
      })}
    </ul>
  );
}

interface AtShop {
  run: RunView;
  busy: boolean;
  onShop: (command: ShopCommand) => void;
}

/** Buys an offer, or says how far short of it the purse is. */
export function Buy({ id, run, busy, onShop }: AtShop & { id: UpgradeId }) {
  const price = priceOf(id, run.terms.discount);
  const short = price - run.purse;
  return (
    <button
      type="button"
      className="btn shop__buy"
      disabled={busy || short > 0}
      aria-label={`Buy ${UPGRADES[id].name} for ${price} chips${short > 0 ? `, ${short} more than you have` : ""}`}
      onClick={() => onShop({ type: "buy", upgrade: id })}
    >
      {run.charm === "haggler" && run.status === "cleared" ? <s className="shop__was">{priceOf(id, run.terms.discount - HAGGLER_OFF)}</s> : null}
      {short > 0 ? `${price} · ${short} short` : `Buy · ${price}`}
    </button>
  );
}

/** Pays to see others in their place. */
export function Reroll({ run, busy, onShop }: AtShop) {
  if (run.rerollCost === null) return null;
  return (
    <button
      type="button"
      className="btn btn--ghost btn--sm"
      disabled={busy || run.purse < run.rerollCost}
      aria-label={`See other upgrades for ${run.rerollCost} chips`}
      onClick={() => onShop({ type: "reroll" })}
    >
      <span aria-hidden>↻</span> Others · {run.rerollCost}
    </button>
  );
}

/**
 * The shop between rounds, and before the first: what it has put out, what each does and costs, and
 * the chips there are to spend. The same on both screens, and either may buy,
 * sell back or pay to see others.
 */
export function Shop({ run, busy, onShop }: AtShop) {
  const [selling, setSelling] = useState(false);
  const sellId = useId();
  if (!shopIsOpen(run) || run.offers.length === 0) return null;
  const perk = perkAtShop(run);
  return (
    <section className="shop" aria-labelledby="shop-title">
      <div className="shop__head">
        <h3 id="shop-title" className="shop__title">
          Shop
        </h3>
        {perk && run.charm ? (
          <span className="shop__perk">
            <Emblem id={run.charm} delay={300} />
            <span>
              <span className="sr-only">{CHARMS[run.charm].name}: </span>
              {perk}
            </span>
          </span>
        ) : null}
        <span className="shop__more">
          <Reroll run={run} busy={busy} onShop={onShop} />
          {run.upgrades.length > 0 ? (
            <button type="button" className="btn btn--ghost btn--sm" aria-expanded={selling} aria-controls={sellId} onClick={() => setSelling(!selling)}>
              {selling ? "Done selling" : "Sell…"}
            </button>
          ) : null}
        </span>
        <span className="shop__purse" role="status">
          <strong>{run.purse}</strong> chips to spend
        </span>
      </div>
      {selling && run.upgrades.length > 0 ? <SellBack id={sellId} run={run} busy={busy} onShop={onShop} /> : null}
      <ul className="shop__offers">
        {run.offers.map((id, i) => {
          const { name, chinese, detail, rarity } = UPGRADES[id];
          const owned = run.upgrades.includes(id);
          return (
            <li key={id} className={`shop__offer shop__offer--${rarity}${owned ? " shop__offer--owned" : ""}${perk && run.charm === "eye" && i === run.offers.length - 1 ? " shop__offer--eyed" : ""}`}>
              <span className="shop__text">
                <span className="shop__name">
                  {name} <span className="shop__zh">{chinese}</span>
                  {rarity === "common" ? null : <span className="shop__rarity">{rarity === "rare" ? "Rare" : "Legendary"}</span>}
                </span>
                <span className="shop__detail">
                  {detail} <Together id={id} owned={run.upgrades} />
                  <Helps id={id} run={run} />
                </span>
              </span>
              {owned ? (
                <span className="shop__bought">
                  <Emblem id={id} />✓ Bought
                </span>
              ) : (
                <Buy id={id} run={run} busy={busy} onShop={onShop} />
              )}
            </li>
          );
        })}
      </ul>
      <p className="shop__note">
        {run.status === "opening"
          ? "What you do not spend is kept for the next shop. Upgrades last for the whole run, and every round opens on 100 chips each."
          : "You keep the chips you finish a cleared round with. Upgrades last for the rest of the run, and the next round still opens on 100 chips each."}
      </p>
    </section>
  );
}

/** The perk the run was started with, and what it has bought so far. */
export function UpgradeList({ run, compact = false }: { run: RunView; compact?: boolean }) {
  if (run.upgrades.length === 0 && !run.charm) return null;
  return (
    <ul className={compact ? "upgrades upgrades--compact" : "upgrades"} aria-label="Your perk and upgrades">
      {run.charm ? (
        <li className="upgrade upgrade--charm">
          <span className="upgrade__zh" aria-hidden>
            {CHARMS[run.charm].chinese}
          </span>
          <span className="upgrade__text">
            <span className="upgrade__name">{CHARMS[run.charm].name}</span>{" "}
            <span className="upgrade__detail">Perk · {CHARMS[run.charm].detail}</span>
          </span>
        </li>
      ) : null}
      {run.upgrades.map((id) => {
        const { name, chinese, detail } = UPGRADES[id];
        return (
          <li key={id} className="upgrade">
            <span className="upgrade__zh" aria-hidden>
              {chinese}
            </span>
            <span className="upgrade__text">
              <span className="upgrade__name">{name}</span> <span className="upgrade__detail">{detail}</span>
            </span>
          </li>
        );
      })}
      {synergiesOf(run.upgrades).map((id) => (
        <li key={id} className="upgrade upgrade--synergy">
          <span className="upgrade__zh" aria-hidden>
            {SYNERGIES[id].chinese}
          </span>
          <span className="upgrade__text">
            <span className="upgrade__name">{SYNERGIES[id].name}</span> <span className="upgrade__detail">Synergy · {SYNERGIES[id].detail}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

/** The perk and the upgrades by name alone, on one line, where there is room for no more. */
export function UpgradeNames({ run }: { run: RunView }) {
  const names = [...(run.charm ? [CHARMS[run.charm].name] : []), ...run.upgrades.map((id) => UPGRADES[id].name)];
  if (names.length === 0) return null;
  return (
    <span className="upgrade-names" title={names.join(" · ")}>
      <span className="sr-only">Your perk and upgrades: </span>
      {names.join(" · ")}
    </span>
  );
}
