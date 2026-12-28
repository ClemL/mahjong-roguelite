"use client";

import { type ReactNode, useState } from "react";
import { createPortal } from "react-dom";
import { CHARMS, CHARM_OFFERS } from "@/game/charms";
import type { ObjectiveProgress } from "@/game/objectives";
import { GEMS_PER_ROUND } from "@/game/rules";
import type { RunView } from "@/game/run";
import { UPGRADES } from "@/game/upgrades";
import { useLocalSetting } from "@/hooks/useLocalSetting";
import { Modal } from "./Modal";
import { ObjectiveList } from "./Objectives";
import { TileFace } from "./TileView";

const SAMPLE_OBJECTIVES: ObjectiveProgress[] = [
  { kind: "winHands", target: 1, title: "Win a hand", progress: "1 of 1", status: "met" },
  { kind: "chips", target: 104, title: "Reach 104 chips", progress: "100 now", status: "open" },
];

/** What a run adds to mahjong, each shown as it looks in play. */
const PAGES: readonly { title: string; picture: ReactNode; text: string }[] = [
  {
    title: "Objectives",
    picture: <ObjectiveList objectives={SAMPLE_OBJECTIVES} />,
    text:
      "Every round lists what you must do before the deal comes back to you. Once met, an objective stays met. " +
      "Meet them all and the rest of the round is yours. Miss one and the run ends.",
  },
  {
    title: "Perks",
    picture: (
      <div className="charm charm--mine tutorial__card">
        <span className="charm__name">
          ✓ {CHARMS.jewel.name} <span className="shop__zh">{CHARMS.jewel.chinese}</span>
        </span>
        <span className="shop__detail">{CHARMS.jewel.detail}</span>
      </div>
    ),
    text:
      `Before round 1 you choose one of ${CHARM_OFFERS} perks. It helps you for the whole run. ` +
      "You can change your mind until the first deal.",
  },
  {
    title: "Gems",
    picture: (
      <div className="tutorial__swap" role="img" aria-label="A gem swaps the winning tile for another">
        <span className="gems">◆</span>
        <TileFace code="dr" size="md" />
        <span aria-hidden>→</span>
        <TileFace code="s3" size="md" />
      </div>
    ),
    text:
      `Every round brings you ${GEMS_PER_ROUND}. When an opponent is about to win, the table waits for you: spend a gem to swap ` +
      "the winning tile for one at random, or keep it for later.",
  },
  {
    title: "The shop",
    picture: (
      <div className="shop__offer tutorial__card">
        <span className="shop__text">
          <span className="shop__name">
            {UPGRADES.redDragon.name} <span className="shop__zh">{UPGRADES.redDragon.chinese}</span>
          </span>
          <span className="shop__detail">{UPGRADES.redDragon.detail}</span>
        </span>
        <span className="shop__bought">{UPGRADES.redDragon.price} chips</span>
      </div>
    ),
    text:
      "Clear a round and the chips you finish it with are yours to spend. Upgrades make your winning hands worth more, " +
      "and last for the rest of the run. Some go together for a bonus, and the shop says which. What you do not spend is kept.",
  },
];

function TutorialDialog({ onClose }: { onClose: () => void }) {
  const [at, setAt] = useState(0);
  const { title, picture, text } = PAGES[at];
  const last = at === PAGES.length - 1;
  return (
    <Modal open title={title} onClose={onClose} className="tutorial" closeLabel="Skip tutorial">
      <div className="tutorial__page" aria-live="polite">
        <div className="tutorial__picture">{picture}</div>
        <p className="tutorial__text">{text}</p>
      </div>
      <footer className="tutorial__foot">
        <span className="tutorial__at">
          {at + 1} of {PAGES.length}
        </span>
        <button type="button" className="btn btn--ghost" disabled={at === 0} onClick={() => setAt(at - 1)}>
          Back
        </button>
        <button type="button" className="btn btn--primary" onClick={() => (last ? onClose() : setAt(at + 1))}>
          {last ? "Done" : "Next"}
        </button>
      </footer>
    </Modal>
  );
}

/**
 * The tutorial behind its button. On the phone, which is where the player
 * decides things, it opens by itself before their first run. Finished or
 * skipped, it only comes back when asked for.
 */
export function TutorialButton({ run, opens = false }: { run: RunView | null; opens?: boolean }) {
  const [seen, setSeen] = useLocalSetting<"no" | "yes">("hk-mahjong.tutorial", "no", ["no", "yes"]);
  const [asked, setAsked] = useState(false);
  const [trigger, setTrigger] = useState<HTMLButtonElement | null>(null);
  const open = asked || (opens && seen === "no" && run?.status === "opening");
  return (
    <>
      <button
        ref={setTrigger}
        type="button"
        className="btn btn--sm btn--ghost"
        aria-haspopup="dialog"
        onClick={() => setAsked(true)}
      >
        Tutorial
      </button>
      {/* In the screen frame, so it turns with a page held upright. */}
      {open && trigger
        ? createPortal(
            <TutorialDialog
              onClose={() => {
                setAsked(false);
                setSeen("yes");
                trigger.focus();
              }}
            />,
            trigger.closest(".screen") ?? document.body,
          )
        : null}
    </>
  );
}
