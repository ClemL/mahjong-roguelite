/** The run in words, said the same way on the tablet, the phone and the picture of the scores. */
import { handsLeft } from "@/game/engine";
import type { RoomView } from "@/game/room";
import { faanValue } from "@/game/scoring";
import { objectiveTitle } from "@/game/objectives";
import type { DailyBest, RunSummary, RunView } from "@/game/run";
import { ROUNDS_TO_WIN } from "@/game/run";
import { UPGRADES } from "@/game/upgrades";
import { TIERS } from "@/game/tiers";

/** What sort of run it is, where it is not the usual one. */
export function runKind({ daily, tier }: Pick<RunView, "daily" | "tier">): string | null {
  return daily ? "Daily run" : tier > 0 ? TIERS[tier].name : null;
}

/** "Round 2 of 4", or "Round 5" for a won run carried on past its last. */
export function roundLabel(run: RunView | null): string {
  if (!run) return "No run yet";
  const round = run.round <= run.roundsToWin ? `Round ${run.round} of ${run.roundsToWin}` : `Round ${run.round}`;
  const kind = runKind(run);
  return kind ? `${round} · ${kind}` : round;
}

/** How today's daily run stands: "5 rounds, best of 3". */
export function dailyText({ won, roundsCleared, tries }: DailyBest): string {
  const best = won ? "Won" : `${roundsCleared} ${roundsCleared === 1 ? "round" : "rounds"}`;
  return tries > 1 ? `${best}, best of ${tries}` : best;
}

/** A table and its run are gone three days after they were made, so an older run cannot be gone back to. */
const TABLE_LASTS_MS = 3 * 24 * 60 * 60 * 1000;

export type RunEnd = "won" | "lost" | "abandoned" | "playing" | "unfinished";

/** How a run on record ended, or that it never did. */
export function runEnd({ outcome, startedAt }: Pick<RunSummary, "outcome" | "startedAt">, now: number): RunEnd {
  return outcome === "playing" && now - startedAt > TABLE_LASTS_MS ? "unfinished" : outcome;
}

/** The same in a sentence: which round, and what it came down to. */
export function runEndText(run: RunSummary, now: number): string {
  // Runs saved before the round was kept ended in the one after the last they cleared.
  const round = run.round ?? run.roundsCleared + 1;
  switch (runEnd(run, now)) {
    case "won":
      return run.roundsCleared > ROUNDS_TO_WIN
        ? `Every round cleared, and ${run.roundsCleared - ROUNDS_TO_WIN} more after that.`
        : `All ${ROUNDS_TO_WIN} rounds cleared.`;
    case "lost":
      return run.missed?.length
        ? `Lost in round ${round}. Missed: ${run.missed.map((o) => objectiveTitle(o).replace(/^./, (c) => c.toLowerCase())).join("; ")}.`
        : `Lost in round ${round}.`;
    case "abandoned":
      return `Given up in round ${round}.`;
    case "unfinished":
      return `Left unfinished in round ${round}.`;
    case "playing":
      return `Still going, in round ${round}.`;
  }
}

/** Why there is a shop before anything has been played. */
export function givenLine(run: RunView): string {
  return `Your achievements gave you ${run.perks.chips} chips to start with.`;
}

export function objectivesMet(run: RunView): number {
  return run.objectives.filter((o) => o.status === "met").length;
}

export interface RunHeadline {
  title: string;
  detail: string;
}

/** What the end of a round comes to: cleared, won, missed or given up. */
export function runHeadline(run: RunView): RunHeadline {
  const missed = run.objectives.filter((o) => o.status !== "met");
  const beyond = run.round > run.roundsToWin;
  if (run.status === "cleared") {
    if (run.rounds.at(-1)?.spared) {
      return {
        title: run.round === run.roundsToWin ? "Run won" : `Round ${run.round} cleared`,
        detail: `One objective short, but ${UPGRADES.grace.name} let it pass. It is used up now.`,
      };
    }
    if (run.round === run.roundsToWin) {
      return { title: "Run won", detail: "Every round cleared, and the story told. You can carry on for as long as you last, or stop here." };
    }
    return {
      title: `Round ${run.round} cleared`,
      detail: beyond
        ? "The run is already won. The next round asks for more."
        : `${run.roundsToWin - run.round} to go. The next round raises two objectives, or adds one and raises another.`,
    };
  }
  if (run.status === "abandoned") {
    return {
      title: run.won ? "Run won" : "Run given up",
      detail: run.won ? "Stopped with every round cleared." : `You stopped in round ${run.round}.`,
    };
  }
  return {
    title: run.won ? "Run won" : "Run over",
    detail:
      missed.length === 1
        ? `Round ${run.round} ended with one objective missed.`
        : `Round ${run.round} ended with ${missed.length} objectives missed.`,
  };
}

/** What pressing on from a settled hand brings up. */
export function nextStep(view: RoomView, last: boolean): { label: string; note: string } {
  const left = handsLeft(view);
  if (view.run && left > 0 && objectivesMet(view.run) === view.run.objectives.length) {
    const faan = view.config.limitFaan;
    return {
      label: "Win the rest",
      note: `Every objective is met, so the ${left === 1 ? "last hand is" : `last ${left} hands are`} yours at ${faan} faan: +${left * 3 * faanValue(faan, view.config)} chips.`,
    };
  }
  if (view.run?.roundLost) {
    return {
      label: last ? "Finish the round" : "Next hand",
      note: "An objective can no longer be met. The round plays on, and the run ends with it.",
    };
  }
  if (last) return { label: "Finish the round", note: "The deal is back with you. That was the last hand of the round." };
  return { label: "Next hand", note: "" };
}
