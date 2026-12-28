"use client";

import type { CSSProperties } from "react";
import { CHARMS } from "@/game/charms";
import type { RoundRecord, RunView } from "@/game/run";
import { SYNERGIES, synergiesOf } from "@/game/synergies";
import { UPGRADES } from "@/game/upgrades";
import { Emblem } from "./Emblem";
import { runKind } from "./runText";
import { Confetti } from "./TableEffects";

/** The run is at its end: every round cleared, just now, or it has stopped for good. */
export function runEnding(run: RunView | null): "won" | "over" | null {
  if (!run) return null;
  if (run.status === "cleared") return run.round === run.roundsToWin ? "won" : null;
  return run.status === "lost" || run.status === "abandoned" ? "over" : null;
}

/**
 * What the run came to, at the head of its last summary: a celebration for one
 * that was won, and something quieter for one that was not. The rounds, the
 * chips and the best hand, then everything it was built from, one by one.
 */
export function RunEnding({ run }: { run: RunView }) {
  const ending = runEnding(run);
  if (!ending) return null;
  const cleared = run.rounds.filter((r) => r.cleared).length;
  const last = run.rounds.at(-1);
  const best = run.rounds.reduce<RoundRecord | null>((top, r) => (r.bestFaan > (top?.bestFaan ?? 0) ? r : top), null);
  const facts: [string, string, string][] = [
    ["Rounds cleared", String(cleared), `of ${run.roundsToWin}`],
    ["Final chips", last ? String(last.chips) : "—", last ? `in round ${last.round}` : "no round finished"],
    ["Best hand", best ? `${best.bestFaan} faan` : "—", best ? `in round ${best.round}` : "no hand won"],
  ];
  const built = [
    ...(run.charm ? [{ id: run.charm, name: CHARMS[run.charm].name }] : []),
    ...run.upgrades.map((id) => ({ id, name: UPGRADES[id].name })),
    ...synergiesOf(run.upgrades).map((id) => ({ id: "synergy" as const, name: SYNERGIES[id].name })),
  ];
  const kind = runKind(run);
  return (
    <section className={`ending ending--${ending}`} aria-label={ending === "won" ? "The run, won" : "The run, at its end"}>
      <span className="ending__light" aria-hidden />
      {ending === "won" ? <Confetti count={70} seed={run.round * 97 + run.purse} spread={300} delay={250} style={{ left: "50%", top: "30%" }} /> : null}
      <p className="ending__title">
        <span aria-hidden className="ending__zh">
          {ending === "won" ? "大勝" : "曲終"}
        </span>
        {ending === "won" ? "The table is yours" : "The lights go down"}
        {kind ? <span className="ending__kind">{kind}</span> : null}
      </p>
      <dl className="ending__facts">
        {facts.map(([label, value, note], i) => (
          <div key={label} className="ending__fact" style={{ "--at": `${300 + i * 220}ms` } as CSSProperties}>
            <dt>{label}</dt>
            <dd>
              <strong>{value}</strong> <span>{note}</span>
            </dd>
          </div>
        ))}
      </dl>
      {built.length > 0 ? (
        <ul className="ending__built" aria-label="What the run was built from">
          {built.map(({ id, name }, i) => (
            <li key={`${id}:${name}`} style={{ "--at": `${1000 + i * 120}ms` } as CSSProperties}>
              <Emblem id={id} delay={1000 + i * 120} />
              <span>{name}</span>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}
