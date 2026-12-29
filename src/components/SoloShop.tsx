"use client";

import { type CSSProperties, type ReactNode, useId, useState } from "react";
import { CHARMS } from "@/game/charms";
import { type RuleConfig, limitFaanFor } from "@/game/rules";
import type { RunView } from "@/game/run";
import { type TryOnRules, type WonHand, tryOn, worthWith } from "@/game/tryOn";
import { sortTiles } from "@/game/tiles";
import { UPGRADES, type UpgradeId } from "@/game/upgrades";
import type { ShopCommand } from "@/server/runs";
import { Emblem } from "./Emblem";
import { MeldRow } from "./MeldRow";
import { Parlor } from "./Parlor";
import { BossNote } from "./RunKinds";
import { Buy, Helps, Reroll, SellBack, Together, perkAtShop } from "./Shop";
import { TileFace } from "./TileView";

/** What it is paid as, and what it comes to where that is more. */
function worthText({ faan, paid, short }: { faan: number; paid: number; short: boolean }): string {
  if (short) return `${faan} faan, too little to win with`;
  return faan > paid ? `${faan} faan, paid at the limit of ${paid}` : `${faan} faan`;
}

/** Which of the hands won this run is laid out, and what it is worth as things stand. */
function WonHandPicker({ run, rules, hand, onPick }: { run: RunView; rules: TryOnRules; hand: WonHand; onPick: (hand: WonHand) => void }) {
  const worth = worthWith(hand, run.upgrades, rules);
  const tiles = hand.concealed.length + hand.flowers.length + hand.melds.reduce((n, m) => n + m.tiles.length, 0);
  return (
    <section className="solo-shop__hand" aria-label="A hand you won">
      <div className="solo-shop__picks" role="group" aria-label="Hands you have won this run">
        {[...run.wonHands].reverse().map((won) => (
          <button key={`${won.round}-${won.handNumber}`} type="button" className="solo-shop__pick" aria-pressed={won === hand} onClick={() => onPick(won)}>
            Round {won.round}, hand {won.handNumber}
          </button>
        ))}
      </div>
      <div className="solo-shop__laid" style={{ "--tiles": tiles, "--groups": hand.melds.length + (hand.flowers.length ? 1 : 0) } as CSSProperties}>
        <span className="solo-shop__tiles">
          {hand.melds.map((meld, i) => (
            <MeldRow key={i} meld={meld} />
          ))}
          <span className="meld">
            {sortTiles(hand.concealed).map((t) => (
              <TileFace key={t.id} code={t.code} size="sm" />
            ))}
          </span>
          {hand.flowers.length > 0 ? (
            <span className="meld">
              {hand.flowers.map((t) => (
                <TileFace key={t.id} code={t.code} size="sm" />
              ))}
            </span>
          ) : null}
        </span>
        <span className="solo-shop__worth">
          <strong>{worth.paid} faan</strong>
          <span>with what you own</span>
        </span>
      </div>
    </section>
  );
}

/** What an offer would make of the hand laid out: before, after, and why. */
function Fitting({ id, run, rules, hand }: { id: UpgradeId; run: RunView; rules: TryOnRules; hand: WonHand }) {
  const { before, after, gains } = tryOn(hand, id, run.upgrades, rules);
  const more = after.paid > before.paid;
  return (
    <div className={more ? "fitting fitting--more" : "fitting"}>
      <span className="fitting__faan">
        <span className="sr-only">
          This hand would go from {before.paid} faan to {after.paid}.
        </span>
        <span aria-hidden className="fitting__before">{before.paid}</span>
        <span aria-hidden className="fitting__arrow">→</span>
        <strong aria-hidden className="fitting__after">{after.paid}</strong>
      </span>
      <span className="fitting__meter" aria-hidden>
        {Array.from({ length: rules.limitFaan }, (_, i) => (
          <span key={i} className={i < before.paid ? "fitting__had" : i < after.paid ? "fitting__new" : ""} />
        ))}
      </span>
      <span className="fitting__sum">{after.faan === before.faan ? `${worthText(after)}, no change` : worthText(after)}</span>
      {gains.length > 0 ? <span className="fitting__why">{gains.map((p) => `+${p.faan} ${p.name.replace(/ \((upgrade|synergy)\)$/, "")}`).join(", ")}</span> : null}
    </div>
  );
}

/**
 * The shop, on the one screen there is, with the page to itself. Opened out,
 * every offer is tried on a hand the player has won this run, scored for the
 * round to come. Folded there is no room for that, and the parlor talks beside
 * a list instead.
 */
export function SoloShop({
  run,
  config,
  open,
  saved,
  busy,
  onShop,
  menu,
  onSummary,
  onward,
  openedAt,
}: {
  run: RunView;
  config: RuleConfig;
  open: boolean;
  /** The round is in the player's progress. */
  saved: boolean;
  busy: boolean;
  onShop: (command: ShopCommand) => void;
  menu: ReactNode;
  onSummary: () => void;
  onward: ReactNode;
  /** When the shop opened by this screen's clock, or null to keep the parlor quiet. */
  openedAt: number | null;
}) {
  const [selling, setSelling] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);
  const sellId = useId();
  const titleId = useId();
  const key = (won: WonHand) => `${won.round}-${won.handNumber}`;
  // The newest until another is asked for.
  const hand = run.wonHands.find((won) => key(won) === picked) ?? run.wonHands.at(-1) ?? null;
  const rules: TryOnRules = { config, limitFaan: limitFaanFor(run.round + 1) };
  const perk = perkAtShop(run);
  const sale = selling && run.upgrades.length > 0;
  return (
    <section className={`solo-shop solo-shop--${open ? "open" : "strip"}`} aria-labelledby={titleId}>
      <header className="solo-shop__head">
        <h2 className="solo-shop__title">
          <span id={titleId}>Shop</span>
          <span className="solo-shop__round">
            Round {run.round} cleared{run.rounds.at(-1)?.spared ? `, one short: ${UPGRADES.grace.name} is used up` : ""}
          </span>
        </h2>
        {perk && run.charm ? (
          <span className="shop__perk">
            <Emblem id={run.charm} delay={300} />
            <span>
              <span className="sr-only">{CHARMS[run.charm].name}: </span>
              {perk}
            </span>
          </span>
        ) : null}
        <span className="shop__purse" role="status">
          <strong>{run.purse}</strong> chips to spend
        </span>
        {menu}
      </header>
      {/* After the page's own heading in the tree, before it on the screen where the layout says so. */}
      <aside className="solo-shop__aside">
        <BossNote run={run} />
        <Parlor run={run} openedAt={openedAt} keep={open ? 4 : 6} />
      </aside>
      {!open ? null : hand ? (
        <WonHandPicker run={run} rules={rules} hand={hand} onPick={(won) => setPicked(key(won))} />
      ) : (
        <p className="solo-shop__none">Win a hand, and the next shop shows what each upgrade would have made it worth.</p>
      )}
      {sale ? (
        <div className="solo-shop__goods">
          <SellBack id={sellId} run={run} busy={busy} onShop={onShop} />
        </div>
      ) : (
        <ul className="solo-shop__goods solo-shop__offers" data-offers={run.offers.length}>
          {run.offers.map((id, i) => {
            const { name, chinese, detail, rarity } = UPGRADES[id];
            const owned = run.upgrades.includes(id);
            const eyed = run.charm === "eye" && i === run.offers.length - 1;
            return (
              <li key={id} className={`offer shop__offer--${rarity}${owned ? " shop__offer--owned" : ""}${eyed ? " shop__offer--eyed" : ""}`}>
                <span className="offer__zh" lang="zh-Hant" aria-hidden>
                  {chinese}
                </span>
                <span className="offer__text">
                  <span className="offer__name">
                    {name} <span className="offer__rarity">{rarity.replace(/^./, (c) => c.toUpperCase())}</span>
                  </span>{" "}
                  <span className="offer__detail">
                    {detail} {owned ? null : <Together id={id} owned={run.upgrades} />} <Helps id={id} run={run} />
                  </span>
                </span>
                {open && hand ? <Fitting id={id} run={run} rules={rules} hand={hand} /> : null}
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
      )}
      <footer className="solo-shop__foot">
        <Reroll
          run={run}
          busy={busy}
          onShop={(command) => {
            // What was just paid for is where the sale is being held.
            setSelling(false);
            onShop(command);
          }}
        />
        {run.upgrades.length > 0 ? (
          <button type="button" className="btn btn--ghost btn--sm" aria-expanded={selling} aria-controls={sale ? sellId : undefined} onClick={() => setSelling(!selling)}>
            {selling ? "Done selling" : "Sell…"}
          </button>
        ) : null}
        <button type="button" className="btn btn--ghost btn--sm" onClick={onSummary}>
          Round summary
        </button>
        {saved ? null : (
          <span className="solo-shop__unsaved" role="status">
            This round is not saved yet. It is tried again when you go on.
          </span>
        )}
        {onward}
      </footer>
    </section>
  );
}
