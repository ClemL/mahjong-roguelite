/**
 * Who comes to the table changed as a round opens: somebody met earlier in the
 * run and since rebuilt, and in the last round the boss. Read off the story
 * alone, so the screen that shows it and the one that sounds it agree.
 */
import type { Form, Sign } from "@/game/opponents";
import type { RunView } from "@/game/run";
import { type Chapter, sceneOf } from "@/game/story";

export type Arrival = { sign: Sign; form: Form; was?: Form; boss: boolean };

/** How long each has the table to themselves. The wall is still being built, so nothing waits on it. */
export const ARRIVAL_MS = 2600;
export const BOSS_MS = 4200;

/** How this one last looked, or null for somebody not met yet. The scenes already told give nothing away. */
function lastSeen(chapter: Chapter, sign: Sign): { form?: Form } | null {
  for (let round = chapter.round - 1; round > 0; round -= 1) {
    const rival = sceneOf({ ...chapter, round }).table.find((r) => r.sign === sign);
    if (rival) return { form: rival.form };
  }
  return null;
}

export function arrivalsOf(run: Pick<RunView, "chapter" | "status"> | null): Arrival[] {
  if (!run?.chapter || run.status !== "playing") return [];
  const chapter = run.chapter;
  return sceneOf(chapter).table.flatMap(({ sign, form }): Arrival[] => {
    if (!form) return [];
    const before = lastSeen(chapter, sign);
    if (form === "demon") return [{ sign, form, was: before?.form, boss: true }];
    return before && before.form !== form ? [{ sign, form, was: before.form, boss: false }] : [];
  });
}

export const arrivalMs = (arrival: Arrival): number => (arrival.boss ? BOSS_MS : ARRIVAL_MS);
