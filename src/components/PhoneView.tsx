"use client";

import {
  type CSSProperties,
  Fragment,
  type KeyboardEvent,
  type PointerEvent,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { ClaimOption } from "@/game/engine";
import { PLAYER_SEAT, TAKE_BACK_MS, type RoomView } from "@/game/room";
import { findSets } from "@/game/sets";
import type { RoomApi } from "@/hooks/useRoom";
import { SEAT_NAMES, type Seat, type Tile, type TileCode, roundName, seatWind, suitOf, tileGlyph, tileName, windName } from "@/game/tiles";
import { useAppearance } from "@/hooks/useAppearance";
import { useCoarsePointer } from "@/hooks/useCoarsePointer";
import { usePhoneLayout } from "@/hooks/usePhoneLayout";
import { useParlorClock } from "@/hooks/useParlorClock";
import { useCountdown } from "@/hooks/useCountdown";
import { useFullscreen } from "@/hooks/useFullscreen";
import { useHandOrder } from "@/hooks/useHandOrder";
import { useFlip } from "@/hooks/useFlip";
import { useHaptics } from "@/hooks/useHaptics";
import { useDealIn } from "@/hooks/useDealIn";
import { useWakeLock } from "@/hooks/useWakeLock";
import { useTableLook } from "@/hooks/useTableLook";
import { HelperButton, HelperPanel, sacredWaits } from "./HelperPanel";
import { standingWaits } from "@/game/waits";
import { sacredDiscardInPlay, sevenPairsInPlay } from "@/game/rules";
import { TileBack, TileButton, TileFace } from "./TileView";
import { MeldRow, bonusClass } from "./MeldRow";
import { ChipStack, Confetti, chipsOf, confettiCount } from "./TableEffects";
import type { SoundToggle } from "@/hooks/useRoomSound";
import { CodexButton } from "./Codex";
import { SettingsMenu } from "./SettingsMenu";
import { PhoneSettings } from "./PhoneSettings";
import { PlayLog } from "./PlayLog";
import { PhoneResult } from "./PhoneResult";
import { runEnding } from "./RunEnding";
import { SoloShop } from "./SoloShop";
import { ObjectiveList, RoundWon } from "./Objectives";
import { wallIsLow } from "./moods";
import { nextStep, objectivesMet, runHeadline } from "./runText";
import { FormingMeld, useFormingMeld } from "./FormingMeld";
import { useTakeBackAssist } from "@/hooks/useTakeBackAssist";
import { FaanPreview, FaanToggle } from "./FaanPreview";
import { isLastHand, joinNames, winnersOf, youFirst } from "./TableResult";
import { usePhoneDisplay, useTabletDisplay } from "@/hooks/useLocalSetting";
import { ClaimChoices } from "./ClaimChoices";
import { intoFrame, screenAngle } from "./screenFrame";
import { MiniPonds } from "./MiniPonds";
import { PhoneSummary } from "./PhoneSummary";
import { AchievementToasts } from "./AchievementToasts";
import { ChatBubble } from "./TableTalk";
import { useRemarks } from "@/hooks/useRemarks";
import { useRoomyScreen } from "@/hooks/useRoomyScreen";
import { Gems } from "./Charms";
import { EffectBadges, useEffects } from "./SpecialEffects";
import { ThreatChoice, threatText } from "./ThreatChoice";
import { SkipLink, SkipTarget } from "./SkipLink";
import { CoachLine, useCoach, useReadyWithout } from "./SoloCoach";
import { SoloMenu } from "./SoloMenu";
import { SoloTable } from "./SoloTable";
import { SoloSettings } from "./SoloSettings";
import { UpgradeNames } from "./Shop";

/** How far a finger has to travel before a press on a tile becomes a drag. */
const DRAG_THRESHOLD = 10;
/** A tile pulled this far up and let go is thrown, as a share of its height. */
const FLICK_REACH = 0.9;
/** Or one let go moving up at least this fast, in pixels a millisecond: a quick flick travels less. */
const FLICK_SPEED = 0.45;

/**
 * How many tiles the hand row holds, and whether the drawn one stands apart,
 * so a stretched hand can size its tiles to fill the width exactly. Shelves
 * size theirs by the longer of their two rows.
 */
function handFill(tiles: number, apart: boolean, shelf = 0): CSSProperties {
  return {
    "--hand-count": Math.max(1, tiles),
    "--hand-apart": apart ? 1 : 0,
    "--shelf-count": Math.max(1, shelf),
  } as CSSProperties;
}

/** Where whoever threw a tile sits, said from your chair: play passes to your right. */
const RELATIVE = ["you", "your right", "across", "your left"] as const;

const shelfKind = (code: TileCode) => suitOf(code) ?? "honor";

/**
 * Where the shelves layout starts the hand's second row: at the change of suit
 * that leaves the two rows closest in length, so a suit stays on one shelf.
 * Halved instead when the hand is one suit, or splitting by suit would leave
 * one row much the longer. `after` is the room the drawn tile takes at the end
 * of the second row.
 */
export function shelfBreak(codes: readonly TileCode[], after = 0): number {
  const n = codes.length;
  const even = Math.min(n, Math.ceil((n + after) / 2));
  let best = -1;
  let longest = Infinity;
  for (let i = 1; i < n; i++) {
    if (shelfKind(codes[i]) === shelfKind(codes[i - 1])) continue;
    const rows = Math.max(i, n - i + after);
    if (rows < longest) {
      longest = rows;
      best = i;
    }
  }
  return best < 0 || longest > even + 2 ? even : best;
}

/** The controller's screens, in the order a swipe right moves through them. */
type Page = "hand" | "discards" | "summary";

/** How far a finger travels sideways across the middle before it counts as a swipe. */
const SWIPE_REACH = 48;

/** An eye, open to turn the hand up, struck through to turn it down. */
function EyeIcon({ open }: { open: boolean }) {
  return (
    <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
      <path d="M2.5 12s3.5-6.5 9.5-6.5 9.5 6.5 9.5 6.5-3.5 6.5-9.5 6.5S2.5 12 2.5 12z" />
      <circle cx="12" cy="12" r="2.8" />
      {open ? null : <path d="M4 20 20 4" />}
    </svg>
  );
}

/** A flag: the round's objectives, on the button that brings them in. */
function ObjectivesIcon() {
  return (
    <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M5 21V4" />
      <path d="M5 4h12l-2.5 4L17 12H5" />
    </svg>
  );
}

/** Three small tiles: the discards, on the button that brings them in. */
function PondsIcon() {
  return (
    <svg aria-hidden="true" width="16" height="14" viewBox="0 0 16 14" fill="none" stroke="currentColor" strokeWidth="1.5">
      <rect x="1" y="1" width="4" height="5.5" rx="1" />
      <rect x="6" y="1" width="4" height="5.5" rx="1" />
      <rect x="11" y="1" width="4" height="5.5" rx="1" />
      <rect x="1" y="7.5" width="4" height="5.5" rx="1" />
      <rect x="6" y="7.5" width="4" height="5.5" rx="1" />
    </svg>
  );
}

/**
 * Where an element sits inside a box, in the box's own frame. The controller
 * can be turned on its side with a transform, so screen rectangles would point
 * the wrong way; offsets are measured before any transform.
 */
function offsetWithin(el: HTMLElement, box: HTMLElement): { x: number; y: number } | null {
  let x = 0;
  let y = 0;
  let node: HTMLElement | null = el;
  while (node && node !== box) {
    x += node.offsetLeft;
    y += node.offsetTop;
    const parent = node.offsetParent as HTMLElement | null;
    // Offsets ignore scrolling, so a scrolled hand would put the tile elsewhere.
    for (let a: HTMLElement | null = node.parentElement; a; a = a.parentElement) {
      x -= a.scrollLeft;
      y -= a.scrollTop;
      if (a === parent) break;
    }
    node = parent;
  }
  return node === box ? { x, y } : null;
}

/** How a tile already in a set is marked: the kind of set, and the faan an honor set scores. */
type SetMark = { kind: "run" | "set" | "score"; faan: number; set: number };

const SET_SPOKEN: Record<SetMark["kind"], string> = {
  run: "part of a run",
  set: "part of three of a kind",
  score: "part of three of a kind that scores",
};

/** A discard on its way from this phone up to the table. */
type Sent = { id: string; code: TileCode; x: number; y: number; w: number; h: number; rise: number };

/**
 * The player's own view: their hand and the decisions that are theirs, on a
 * phone held sideways. The pond, the scores and everyone's melds are on the
 * tablet in the middle, so the phone gives its whole width to the hand and the
 * choices, full screen where the browser allows it.
 *
 * With `solo` there is no tablet: the table is drawn over the same hand, round
 * on a screen opened out and as a strip of three on a folded one. It is one
 * controller either way, so a tile picked up on one is still picked up on the
 * other when the phone is folded in the middle of a turn.
 */
export function PhoneView({
  api,
  view,
  sound,
  solo = false,
}: {
  api: RoomApi;
  view: RoomView;
  sound?: SoundToggle;
  /** This screen is the table as well. */
  solo?: boolean;
}) {
  const seat = PLAYER_SEAT;
  const me = view.players[seat];
  const coarse = useCoarsePointer();
  const appearance = useAppearance();
  const fullscreen = useFullscreen("landscape");
  const layout = usePhoneLayout();
  const display = usePhoneDisplay(me.occupant.name);
  const tableDisplay = useTabletDisplay();
  const roomy = useRoomyScreen();
  const open = solo && roomy;
  // The full account of a hand, opened out, quotes what was said about it.
  const remark = useRemarks(view, { on: display.tableTalk === "on", settled: !open });
  const shopOpenedAt = useParlorClock(view.run);
  useHaptics(view, display.vibrate === "on");
  const wakeLock = useWakeLock(display.keepAwake === "on");
  useTableLook(view, appearance, !solo);
  useTakeBackAssist(view, api, display.takeBack === "on");
  const [helperOpen, setHelperOpen] = useState(false);
  const takeBackLeft = useCountdown(view.takeBackIn > 0 ? view.takeBackIn : null, true, view.version);
  const order = useHandOrder(me.hand, view.drawnTileId, `${view.roomId}:${view.gameId}:${view.handNumber}`);
  const shelves = !solo && layout.layout === "shelves";
  // A tile is armed by the first tap or click and thrown by the second, so a
  // double-click or double-tap discards and a single stray touch never does.
  const [armed, setArmed] = useState<string | null>(null);
  // A flicked tile stays out of sight until the table takes it from the hand —
  // or, if the throw never arrives, comes back after a moment.
  const [flung, setFlung] = useState<string | null>(null);
  useEffect(() => {
    if (flung === null) return;
    const timer = window.setTimeout(() => setFlung(null), 3000);
    return () => window.clearTimeout(timer);
  }, [flung]);
  // Face down for when the phone is set on the table or someone is looking
  // over — and at every deal, so a hand is turned up by its owner, not
  // shown to whoever is next to the phone when the tiles arrive. Playing
  // alone there is nobody else, and it stays up.
  const [hidden, setHidden] = useState(!solo);
  useEffect(() => {
    setHidden(!solo);
  }, [view.handNumber, solo]);
  const rootRef = useRef<HTMLDivElement>(null);
  const dealIn = useDealIn(view, seat, rootRef, hidden);
  // A set just made from this hand: shown forming in the middle of the
  // screen, then marked where it lands among the open sets.
  const forming = useFormingMeld(me.melds, view.handNumber);
  const [sent, setSent] = useState<Sent | null>(null);
  // The claim being pressed or hovered, whose tiles the hand lifts.
  const [preview, setPreview] = useState<ClaimOption | null>(null);
  // Your open sets and flowers drawn large, for reading across a table.
  const [zoomed, setZoomed] = useState(false);
  // Everyone's discards: kept in the middle right where the screen has room
  // and the player asked for them, otherwise a screen of their own under the header.
  const docked = !solo && roomy && display.ponds === "on";
  // The screens a swipe right moves through: the hand, everyone's discards
  // (unless they are already kept beside it), then the objectives, chips and achievements.
  // A swipe left goes back one.
  const [page, setPage] = useState<Page>("hand");
  const pages: Page[] = docked ? ["hand", "summary"] : ["hand", "discards", "summary"];
  const turnPage = (by: 1 | -1) =>
    setPage((current) => {
      const at = Math.max(0, pages.indexOf(current));
      return pages[Math.min(pages.length - 1, Math.max(0, at + by))];
    });
  const pondsOpen = page === "discards";
  const summaryOpen = page === "summary";
  // The hand's result, put aside to look at the table, by the hand and phase it was for.
  const [resultAside, setResultAside] = useState<string | null>(null);
  /** The end of a round has two pages on one screen: which was asked for, and of which round. */
  const [pageAsked, setPageAsked] = useState<{ round: string; page: "shop" | "summary" } | null>(null);
  // The patterns behind a win on offer, opened from the faan beside Win.
  const [faanOpen, setFaanOpen] = useState(false);
  useEffect(() => {
    // Never leave a tile armed, or a claim previewed, across a turn or a deal.
    setArmed(null);
    setPreview(null);
    setFlung(null);
    setFaanOpen(false);
    // A move to make should not open under the enlarged sets.
    setZoomed(false);
  }, [view.turn, view.handNumber, view.phase]);

  // Whenever the move comes to you — your turn to throw, a call on a discard,
  // a win or a kong — the screen comes back to the hand and its buttons. Once
  // a move: swiped away again, the other screens stay while it is weighed up.
  const myTurn = view.turn === seat && view.phase === "action" && Boolean(view.actions?.canDiscard);
  const decision = view.threat
    ? `threat:${view.version}`
    : view.claim
    ? `claim:${view.lastDiscard?.tile.id}`
    : myTurn || view.actions?.canWin || (view.actions?.kongs?.length ?? 0) > 0
      ? `move:${view.handNumber}:${view.turn}:${view.drawnTileId}`
      : null;
  useEffect(() => {
    if (decision !== null) setPage("hand");
  }, [decision]);
  useEffect(() => setPage("hand"), [view.handNumber]);
  // The discards are kept beside the hand now: there is no screen of them to be on.
  useEffect(() => {
    if (docked) setPage((current) => (current === "discards" ? "hand" : current));
  }, [docked]);
  useEffect(() => {
    if (page === "hand") return;
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === "Escape") setPage("hand");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [page]);

  // A swipe right across the middle of the controller moves on a screen, a
  // swipe left comes back one. Read in the controller's own frame: held
  // upright it is turned on its side, and right is along the glass.
  const swipe = useRef<{ id: number; x: number; y: number; angle: number } | null>(null);
  const onSwipeStart = (e: PointerEvent<HTMLDivElement>) => {
    swipe.current = null;
    const target = e.target as Element;
    if (!target.closest(".phone__controls, .phone__status, .minipond--sheet")) return;
    if (target.closest("button, a, input, select, textarea")) return;
    swipe.current = { id: e.pointerId, x: e.clientX, y: e.clientY, angle: screenAngle(rootRef.current) };
  };
  const onSwipeMove = (e: PointerEvent<HTMLDivElement>) => {
    const start = swipe.current;
    if (!start || start.id !== e.pointerId) return;
    const moved = intoFrame(e.clientX - start.x, e.clientY - start.y, start.angle);
    if (Math.abs(moved.x) < SWIPE_REACH || Math.abs(moved.x) < 1.5 * Math.abs(moved.y)) return;
    swipe.current = null;
    turnPage(moved.x > 0 ? 1 : -1);
  };
  const onSwipeEnd = (e: PointerEvent<HTMLDivElement>) => {
    if (swipe.current?.id === e.pointerId) swipe.current = null;
  };

  // The first touch asks for full screen. It cannot be asked for without one,
  // and once is enough: someone who backs out of it meant to.
  const askedFullscreen = useRef(false);
  const onFirstTouch = () => {
    if (askedFullscreen.current || !coarse || !fullscreen.supported || fullscreen.active) return;
    askedFullscreen.current = true;
    fullscreen.enter();
  };

  // Paused, the turn is still yours, but nothing can be played until the
  // table picks the hand up.
  const yourTurn = view.turn === seat && view.phase === "action" && view.actions?.canDiscard && !view.paused;

  // ---- dragging tiles into your own order, or flicking one away ---------
  const handRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{
    id: string;
    x: number;
    y: number;
    pointerId: number;
    /** Undecided until the finger has travelled; then sideways rearranges, upwards throws. */
    mode: "press" | "reorder" | "flick";
    angle: number;
    el: HTMLElement;
    /** Where the tile has been pulled to, newest last, for how fast it was let go. */
    trail: { x: number; y: number; t: number }[];
    /** A rearrangement: the hand as it was picked up, where each tile sat, and where this one would land. */
    ids: string[];
    els: HTMLElement[];
    slots: { x: number; y: number }[];
    from: number;
    to: number;
    lift: { x: number; y: number };
  } | null>(null);
  // A drag ends with the finger lifting over a tile; that must not also count
  // as a tap on it.
  const justDragged = useRef(false);
  const [dragging, setDragging] = useState<string | null>(null);
  const [flicking, setFlicking] = useState<string | null>(null);
  // The tile under a finger, enlarged so it can be read past the finger.
  const [pressed, setPressed] = useState<string | null>(null);
  // A dragged tile just let go: where it was, by the finger, from where it now sits.
  const [settle, setSettle] = useState<{ id: string; x: number; y: number } | null>(null);
  const canThrow = Boolean(yourTurn) && !api.busy;
  // Tiles slide into a new sort or round a closing gap. Not while a finger
  // places them, nor as a drop lands: the rest are already where they belong.
  useFlip(handRef, dragging === null && flicking === null && settle === null);

  // A dropped tile is let go where the finger left it and settles into its
  // new place; the tiles that parted for it are already in theirs.
  useLayoutEffect(() => {
    if (!settle) return;
    const hand = handRef.current;
    for (const el of hand?.querySelectorAll<HTMLElement>("[data-tile-id]") ?? []) {
      for (const v of ["--part-x", "--part-y", "--drag-x", "--drag-y"]) el.style.removeProperty(v);
    }
    const el = hand?.querySelector<HTMLElement>(`[data-tile-id="${settle.id}"]`);
    const still = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (el && !still && typeof el.animate === "function") {
      const x = settle.x - (el.offsetLeft + el.offsetWidth / 2);
      const y = settle.y - (el.offsetTop + el.offsetHeight / 2);
      el.animate([{ translate: `${x}px ${y}px` }, { translate: "0px 0px" }], {
        duration: 200,
        easing: "cubic-bezier(0.2, 0.8, 0.3, 1)",
      });
    }
    setSettle(null);
  }, [settle]);

  const displayIds = () => [...order.tiles.map((t) => t.id), ...(order.drawn ? [order.drawn.id] : [])];

  const onHandPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    // A touch on a hand still being dealt brings the rest of it straight in.
    dealIn.finish();
    justDragged.current = false;
    const el = (e.target as Element).closest<HTMLElement>("[data-tile-id]");
    if (!el?.dataset.tileId) return;
    drag.current = {
      id: el.dataset.tileId,
      x: e.clientX,
      y: e.clientY,
      pointerId: e.pointerId,
      mode: "press",
      angle: screenAngle(handRef.current),
      el,
      trail: [],
      ids: [],
      els: [],
      slots: [],
      from: 0,
      to: 0,
      lift: { x: 0, y: 0 },
    };
    setPressed(el.dataset.tileId);
  };

  /**
   * Opens the gap where the dragged tile would land: every tile between its
   * old place and that one moves one place along, toward the hole it left.
   * Places are the ones taken when the tile was picked up, so a row that wraps
   * still parts along itself.
   */
  const part = (d: NonNullable<typeof drag.current>) => {
    d.els.forEach((el, i) => {
      if (i === d.from) return;
      let j = i;
      if (d.from < d.to && i > d.from && i <= d.to) j = i - 1;
      else if (d.to < d.from && i >= d.to && i < d.from) j = i + 1;
      el.style.setProperty("--part-x", `${d.slots[j].x - d.slots[i].x}px`);
      el.style.setProperty("--part-y", `${d.slots[j].y - d.slots[i].y}px`);
    });
  };

  const onHandPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.pointerId !== e.pointerId) return;
    const moved = intoFrame(e.clientX - d.x, e.clientY - d.y, d.angle);
    if (d.mode === "press") {
      if (Math.hypot(moved.x, moved.y) < DRAG_THRESHOLD) return;
      // Mostly upwards on your turn is a throw at the table; any other way,
      // or when it is not yours to throw, is moving the tile along the rack.
      d.mode = canThrow && -moved.y > Math.abs(moved.x) ? "flick" : "reorder";
      setArmed(null);
      setPressed(null);
      handRef.current?.setPointerCapture?.(e.pointerId);
      if (d.mode === "flick") setFlicking(d.id);
      else {
        // Where every tile sits now, in the hand's own frame, before anything moves.
        d.els = [...(handRef.current?.querySelectorAll<HTMLElement>("[data-tile-id]") ?? [])];
        d.ids = d.els.map((el) => el.dataset.tileId!);
        d.slots = d.els.map((el) => ({
          x: el.offsetLeft + el.offsetWidth / 2,
          y: el.offsetTop + el.offsetHeight / 2,
        }));
        d.from = d.to = Math.max(0, d.ids.indexOf(d.id));
        setDragging(d.id);
      }
    }
    if (d.mode === "flick") {
      // The tile follows the finger up, and only a little sideways.
      const at = { x: moved.x * 0.35, y: Math.min(0, moved.y) };
      d.trail = [...d.trail.slice(-5), { ...at, t: e.timeStamp }];
      d.el.style.setProperty("--flick-x", `${at.x}px`);
      d.el.style.setProperty("--flick-y", `${at.y}px`);
      return;
    }
    // The tile rides on the finger, never far from the row; the place it
    // would land is whichever of the places taken at pick-up is nearest.
    const h = d.el.offsetHeight;
    d.lift = { x: moved.x, y: Math.max(-h, Math.min(h * 0.4, moved.y)) };
    d.el.style.setProperty("--drag-x", `${d.lift.x}px`);
    d.el.style.setProperty("--drag-y", `${d.lift.y}px`);
    const at = { x: d.slots[d.from].x + moved.x, y: d.slots[d.from].y + moved.y };
    let to = d.from;
    let best = Infinity;
    d.slots.forEach((slot, i) => {
      const distance = Math.hypot(at.x - slot.x, at.y - slot.y);
      if (distance < best) {
        best = distance;
        to = i;
      }
    });
    if (to !== d.to) {
      d.to = to;
      part(d);
    }
  };

  const endDrag = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.pointerId !== e.pointerId) return;
    if (d.mode !== "press") {
      justDragged.current = true;
      handRef.current?.releasePointerCapture?.(e.pointerId);
    }
    if (d.mode === "flick") {
      const last = d.trail[d.trail.length - 1] ?? { x: 0, y: 0, t: e.timeStamp };
      const first = d.trail.find((p) => last.t - p.t <= 120) ?? last;
      const speed = last.t > first.t ? (first.y - last.y) / (last.t - first.t) : 0;
      const reach = Math.max(36, d.el.offsetHeight * FLICK_REACH);
      const thrown =
        e.type === "pointerup" && canThrow && (-last.y >= reach || (speed >= FLICK_SPEED && -last.y >= 16));
      d.el.style.removeProperty("--flick-x");
      d.el.style.removeProperty("--flick-y");
      if (thrown) {
        discard(d.id, last);
      } else if (last.x !== 0 || last.y !== 0) {
        // Not far or fast enough: it settles back into the rack.
        d.el.animate?.([{ translate: `${last.x}px ${last.y}px` }, { translate: "0px 0px" }], {
          duration: 180,
          easing: "ease-out",
        });
      }
    }
    if (d.mode === "reorder") {
      // The hand may have changed under the finger — a tile drawn, a claim —
      // and then the places taken at pick-up no longer describe it.
      const same = d.ids.join() === displayIds().join();
      if (e.type === "pointerup" && same && d.to !== d.from) {
        const next = d.ids.filter((id) => id !== d.id);
        next.splice(d.to, 0, d.id);
        order.arrange(next);
      }
      const from = d.slots[d.from];
      setSettle({ id: d.id, x: from.x + d.lift.x, y: from.y + d.lift.y });
    }
    drag.current = null;
    setDragging(null);
    setFlicking(null);
    setPressed(null);
  };

  // With a tablet on the table the discard is seen leaving the phone, thrown
  // up off the top edge towards the table, where it lands a moment later. A
  // flicked tile leaves from wherever the finger let it go.
  const discard = (tileId: string, from: { x: number; y: number } = { x: 0, y: 0 }) => {
    setArmed(null);
    const root = rootRef.current;
    const el = handRef.current?.querySelector<HTMLElement>(`[data-tile-id="${tileId}"]`);
    const tile = me.hand.find((t) => t.id === tileId);
    const at = root && el ? offsetWithin(el, root) : null;
    const still = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    // Off the top edge to the tablet, or as far as the middle of a table that is on this screen.
    const middle = root?.querySelector<HTMLElement>(".solo-middle__tile");
    const landing = root && middle ? offsetWithin(middle, root) : null;
    if (tile && el && at && !still) {
      setSent({
        id: tileId,
        code: tile.code,
        x: at.x + from.x,
        y: at.y + from.y,
        w: el.offsetWidth,
        h: el.offsetHeight,
        rise: at.y + from.y - (landing?.y ?? -el.offsetHeight - 24),
      });
    }
    if (from.x !== 0 || from.y !== 0) setFlung(tileId);
    void api.act({ type: "discard", tileId });
  };

  // Alt and an arrow move the focused tile one place along the hand: the way
  // to arrange it without a finger or a mouse. The tile is focused again once
  // it has moved, since moving a focused element drops its focus.
  const keysHint = useId();
  const [refocus, setRefocus] = useState<string | null>(null);
  useLayoutEffect(() => {
    if (refocus === null) return;
    handRef.current?.querySelector<HTMLElement>(`[data-tile-id="${refocus}"]`)?.focus();
    setRefocus(null);
  }, [refocus]);
  const onHandKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (!e.altKey || (e.key !== "ArrowLeft" && e.key !== "ArrowRight")) return;
    const id = (e.target as Element).closest<HTMLElement>("[data-tile-id]")?.dataset.tileId;
    if (!id) return;
    e.preventDefault();
    const ids = displayIds();
    const from = ids.indexOf(id);
    const to = from + (e.key === "ArrowLeft" ? -1 : 1);
    if (from < 0 || to < 0 || to >= ids.length) return;
    [ids[from], ids[to]] = [ids[to], ids[from]];
    order.arrange(ids);
    setRefocus(id);
  };

  const tapTile = (tileId: string) => {
    if (justDragged.current || !yourTurn || api.busy) return;
    if (armed === tileId) {
      discard(tileId);
    } else {
      setArmed(tileId);
    }
  };
  // Sets the hand already holds, for the line under their tiles.
  const marks = useMemo(() => {
    const byTile = new Map<string, SetMark>();
    if (display.setHints !== "on") return byTile;
    findSets(me.hand, seatWind(seat, view.dealer), view.roundWind, view.config, view.run?.upgrades).forEach((found, set) => {
      const kind = found.type === "chow" ? "run" : found.faan > 0 ? "score" : "set";
      for (const id of found.tileIds) byTile.set(id, { kind, faan: found.faan, set });
    });
    return byTile;
  }, [me.hand, seat, view.roundWind, view.config, view.run?.upgrades, display.setHints]);
  // A scoring set says what it is worth once, on whichever of its tiles is leftmost.
  const badged = new Set<string>();
  {
    const seen = new Set<number>();
    for (const id of displayIds()) {
      const mark = marks.get(id);
      if (mark?.kind === "score" && !seen.has(mark.set)) {
        seen.add(mark.set);
        badged.add(id);
      }
    }
  }
  const armedTile = me.hand.find((t) => t.id === armed);
  const coached = solo && display.helper === "on" && !hidden;
  const coaching = useCoach(view, seat, coached, Boolean(yourTurn));
  const withoutPicked = useReadyWithout(view, seat, coached, armedTile?.id ?? null);
  const previewed = view.claim?.options.find((o) => o.id === preview?.id);
  const using = new Set(previewed?.tileIds ?? []);

  const tileClass = (tileId: string) =>
    [
      armed === tileId ? "tile--armed" : "",
      using.has(tileId) ? "tile--uses" : "",
      dragging === tileId ? "tile--dragging" : "",
      pressed === tileId ? "tile--peek" : "",
      flicking === tileId ? "tile--flicking" : "",
      flung === tileId ? "tile--flung" : "",
    ]
      .filter(Boolean)
      .join(" ");

  const result = view.result;
  const over = view.phase === "handOver" || view.phase === "gameOver";
  // What this hand paid or cost you, shown beside the chips once it is settled.
  const settled = over && result ? (result.payments[seat] ?? 0) : null;
  const winners = winnersOf(result);
  const yourWin = over ? (winners.find((w) => w.winner === seat && w.score)?.score ?? null) : null;
  const nameOf = (s: Seat) => view.players[s].occupant.name ?? SEAT_NAMES[s];
  const effects = useEffects(view, nameOf);
  const winText =
    winners.length > 1
      ? `${joinNames(youFirst(winners, seat).map((w) => (w.winner === seat ? "You" : nameOf(w.winner))))} win on the same tile.`
      : result?.type === "win" && result.winner !== null && result.score
        ? `${result.winner === seat ? "You win" : `${nameOf(result.winner)} wins`} with ${result.score.scoredFaan} faan.`
        : "Washed-out hand.";
  let prompt: string;
  if (view.phase === "gameOver") prompt = view.run ? `${runHeadline(view.run).title}. ${runHeadline(view.run).detail}` : "The round is over.";
  else if (view.phase === "handOver") prompt = winText;
  else if (view.paused) prompt = solo ? "Paused. The hand waits as it is." : "Paused. Press Resume on the tablet to carry on.";
  else if (view.threat) prompt = threatText(view.threat, nameOf);
  else if (view.claim && view.claim.declared.length > 0)
    prompt = `${joinNames(view.claim.declared.map(nameOf))} won on ${tileName(view.lastDiscard!.tile.code)} — you can win on it too`;
  else if (view.claim) prompt = `${nameOf(view.lastDiscard!.from)} discarded ${tileName(view.lastDiscard!.tile.code)}`;
  else if (view.actions?.canWin) prompt = `You can win for ${view.actions.winScore?.scoredFaan} faan.`;
  else if (yourTurn) prompt = "Your turn — discard a tile.";
  // The beat after your own throw, while it can still be taken back.
  else if (view.turn === seat && view.lastDiscard?.from === seat) prompt = `You threw ${tileName(view.lastDiscard.tile.code)}.`;
  else prompt = `Waiting for ${nameOf(view.turn)}…`;
  // The newest discard at the table, who threw it and where they sit from
  // here, and how many of it this seat can already see — enough to decide on
  // it without looking up at the shared screen.
  const played = view.lastPlayed;
  const seenOf = (code: TileCode, id: string) => {
    const ids = new Set([id]);
    for (const t of me.hand) if (t.code === code) ids.add(t.id);
    for (const p of view.players) {
      for (const t of p.discards) if (t.code === code) ids.add(t.id);
      for (const m of p.melds) {
        // Another seat's concealed kong shows its ends face down, as the table draws it.
        const faceUp = m.type === "kong" && m.concealed && p.seat !== seat ? m.tiles.slice(1, 3) : m.tiles;
        for (const t of faceUp) if (t.code === code) ids.add(t.id);
      }
    }
    return ids.size;
  };
  const lastPlayed = played ? (
    <span
      className="phone__last"
      title={`Last played: ${tileName(played.tile.code)} from ${nameOf(played.from)}`}
    >
      <TileFace key={played.tile.id} code={played.tile.code} size="sm" entry="toss" tossFrom="top" />
      <span className="phone__last-text">
        <span className="phone__last-who">
          <span className="phone__last-from" aria-hidden>
            {tileGlyph(seatWind(played.from, view.dealer))}
          </span>
          <span className="sr-only">from </span>
          {played.from === seat ? "You" : nameOf(played.from)}
        </span>
        {played.from === seat ? null : (
          <span className="phone__last-where">{RELATIVE[(played.from - seat + 4) % 4]}</span>
        )}
        {/* Counting what is gone is the helper's job, so the count is one of its assists. */}
        {display.helper === "on" ? (
          <span className="phone__last-seen">{seenOf(played.tile.code, played.tile.id)} of 4 seen</span>
        ) : null}
      </span>
    </span>
  ) : null;

  // A win on offer, off the discard or self-drawn, with what it would score.
  const winOnOffer = view.claim?.options.find((o) => o.type === "win")?.score ?? view.actions?.winScore ?? null;
  const faanToggle = winOnOffer ? (
    <FaanToggle score={winOnOffer} open={faanOpen} onToggle={() => setFaanOpen((o) => !o)} />
  ) : null;

  // Gone once the moment has passed, without waiting for the next poll to say so.
  const takeBackButton =
    takeBackLeft !== null && takeBackLeft > 0 ? (
      <button
        type="button"
        className="btn btn--sm phone__take-back"
        style={{ "--left": Math.min(1, takeBackLeft / TAKE_BACK_MS) } as CSSProperties}
        disabled={api.busy}
        aria-label={`Take back ${view.lastDiscard ? tileName(view.lastDiscard.tile.code) : "your discard"}`}
        onClick={() => void api.act({ type: "takeBack" })}
      >
        Take back
      </button>
    ) : null;

  // Only while a hand is live and turned up: the helper reads the tiles in it.
  const helperAvailable =
    display.helper === "on" && (view.phase === "action" || view.phase === "claiming");
  const showHelper = helperAvailable && helperOpen && !hidden;
  // Worked out even with the helper closed, so its button can warn of a wait
  // that will not win off a discard — but not while the hand is turned down,
  // when it would tell anyone looking on that the hand is ready.
  const sacredWait = useMemo(() => {
    if (!helperAvailable || hidden || !sacredDiscardInPlay(view.config)) return false;
    const waits = standingWaits(me.hand, me.melds, view.players, { sevenPairs: sevenPairsInPlay(view.config) });
    return sacredWaits(waits, seat, view.players, view.config).size > 0;
  }, [helperAvailable, hidden, view.config, view.players, me.hand, me.melds, seat]);

  // The way on from a settled hand or a finished round, here as well as on the tablet.
  const cleared = view.run?.status === "cleared";
  const onward = over ? (
    <button
      type="button"
      className="btn btn--primary phone__onward"
      disabled={api.busy}
      onClick={() => void api.act({ type: view.phase === "handOver" || cleared ? "advance" : "start" })}
    >
      {view.phase === "handOver"
        ? nextStep(view, isLastHand(view)).label
        : cleared
          ? `Start round ${view.run!.round + 1}`
          : "New run"}
    </button>
  ) : null;
  const daily =
    view.phase === "gameOver" && !cleared ? (
      <button type="button" className="btn btn--ghost btn--sm" disabled={api.busy} onClick={() => void api.act({ type: "start", daily: true })}>
        Daily run
      </button>
    ) : null;

  const resultKey = `${view.handNumber}-${view.phase}`;
  // The end of the game has its standings to show even when it was ended mid-hand.
  const showResult = over && (result !== null || view.phase === "gameOver") && resultAside !== resultKey;
  // On one screen the shop has it to itself. A run just won is celebrated first, which the summary does.
  const roundOver = solo && view.phase === "gameOver" && cleared && view.run!.offers.length > 0;
  const roundPage = pageAsked?.round === resultKey ? pageAsked.page : runEnding(view.run) === "won" ? "summary" : "shop";
  const shopping = roundOver && showResult && roundPage === "shop";
  const toShop = roundOver ? (
    <button type="button" className="btn btn--primary" onClick={() => setPageAsked({ round: resultKey, page: "shop" })}>
      Go to the shop
    </button>
  ) : null;
  const promptLine = (
    <p className={`phone__prompt${yourTurn || view.claim || view.threat ? " phone__prompt--live" : ""}`}>
      {prompt}
      {over && (result || view.phase === "gameOver") && !showResult ? (
        <button type="button" className="btn btn--sm phone__result-open" onClick={() => setResultAside(null)}>
          Result
        </button>
      ) : null}
    </p>
  );

  const sets = (
    <>
      {me.melds.map((m, i) => (
        <MeldRow
          key={`m${i}`}
          meld={m}
          fresh={forming?.index === i && forming.landed}
          arriving={forming?.index === i && !forming.landed}
        />
      ))}
      {me.flowers.length > 0 ? (
        <span className="meld phone__flowers">
          {me.flowers.map((t) => (
            <TileFace key={t.id} code={t.code} size="sm" className={bonusClass(t.code, me, view.dealer)} />
          ))}
        </span>
      ) : null}
    </>
  );
  const hasSets = me.melds.length > 0 || me.flowers.length > 0;
  const exposed =
    hasSets || (takeBackButton && !solo) ? (
      <div className="seat__row phone__melds">
        {hasSets ? (
          <button
            type="button"
            className="phone__sets"
            aria-label="Enlarge your open sets and flowers"
            onClick={() => setZoomed(true)}
          >
            {sets}
          </button>
        ) : null}
        {/* To the right of the flowers: up out of the way of the hand and the
            buttons for the next move, where a hurried tap cannot find it. */}
        {solo ? null : takeBackButton}
      </div>
    ) : null;
  // Recent plays fill the space the buttons use, only while nothing there is
  // waiting on a decision.
  const trades = view.charmMoves?.trades ?? [];
  // The tile the perk would send back, while it still may.
  const redrawn = view.charmMoves?.redraw ? me.hand.find((t) => t.id === view.drawnTileId) : undefined;
  const idle =
    !view.claim &&
    !view.threat &&
    trades.length === 0 &&
    !redrawn &&
    !view.actions?.canWin &&
    (view.actions?.kongs?.length ?? 0) === 0 &&
    view.phase !== "handOver" &&
    view.phase !== "gameOver";

  // Shelves split the hand in two rows by suit; the face-down hand is halved,
  // so its split says nothing about the suits in it.
  const shelfAt = shelves ? shelfBreak(order.tiles.map((t) => t.code), order.drawn ? 1 : 0) : 0;
  const shelfLong = Math.max(shelfAt, order.tiles.length - shelfAt + (order.drawn ? 1.3 : 0));
  const hiddenAt = Math.ceil(me.hand.length / 2);
  const shelfGap = (i: number, at: number, of: number) =>
    shelves && i === at && i > 0 && i < of ? <span className="hand__shelf" aria-hidden /> : null;

  const handTile = (t: Tile, drawn: boolean) => {
    const mark = marks.get(t.id);
    return (
      <TileButton
        key={t.id}
        tileId={t.id}
        code={t.code}
        size="lg"
        drawn={drawn}
        entry={drawn ? "draw" : null}
        className={tileClass(t.id)}
        inactive={!yourTurn || api.busy}
        onClick={() => tapTile(t.id)}
        // "Discard" only when a press would throw it; otherwise the tile is
        // just a tile, there to be read or moved along the hand.
        ariaLabel={`${yourTurn ? "Discard " : ""}${tileName(t.code)}${
          mark ? `, ${SET_SPOKEN[mark.kind]}${mark.faan > 0 ? ` ${mark.faan} faan` : ""}` : ""
        }`}
      >
        {mark ? (
          <span
            className={`tile__set tile__set--${mark.kind}${mark.faan >= 2 ? " tile__set--double" : ""}`}
            aria-hidden
          />
        ) : null}
        {badged.has(t.id) ? (
          <span className="tile__set-faan" aria-hidden>
            +{mark!.faan}
          </span>
        ) : null}
      </TileButton>
    );
  };

  const settings = sound ? (
    <PhoneSettings
      sound={sound}
      config={view.config}
      appearance={appearance}
      fullscreen={fullscreen}
      wakeLock={display.keepAwake === "on" ? wakeLock : undefined}
      tableTakeBack={view.settings.takeBack !== false}
      layout={layout}
      display={display}
      sort={order}
      name={me.occupant.name ?? ""}
      onRename={(next) => api.act({ type: "rename", name: next })}
      busy={api.busy}
      error={api.error}
      onLeave={solo ? undefined : () => void api.leave()}
      solo={solo ? <SoloSettings api={api} view={view} sound={sound} display={tableDisplay} /> : undefined}
    />
  ) : null;

  const ponds =
    docked || pondsOpen ? (
      <MiniPonds
        players={view.players}
        dealer={view.dealer}
        you={seat}
        newestId={view.lastPlayed?.tile.id ?? null}
        order={display.pondOrder}
        // Sorting the discards counts what has gone for you, so it is one of the helper's assists.
        onOrder={display.helper === "on" ? display.setPondOrder : undefined}
        nameOf={nameOf}
        onClose={docked ? undefined : () => setPage("hand")}
      />
    ) : null;

  const summary = summaryOpen ? (
    <PhoneSummary view={view} you={seat} nameOf={nameOf} onClose={() => setPage("hand")} />
  ) : null;

  // Everything there is to decide but which tile to throw.
  const choices = view.threat ? (
    <ThreatChoice
      threat={view.threat}
      gems={view.run?.gems ?? 0}
      busy={api.busy || view.paused}
      onAnswer={(dismiss) => void api.act({ type: "threat", dismiss })}
    />
  ) : view.claim && view.lastDiscard ? (
    <ClaimChoices
      options={view.claim.options}
      discard={view.lastDiscard.tile.code}
      busy={api.busy || view.paused}
      onClaim={(optionId) => {
        setPreview(null);
        void api.act({ type: "claim", optionId });
      }}
      onPreview={setPreview}
      faan={faanToggle}
      concealed={hidden}
    />
  ) : (
    <>
      {onward}
      {view.actions?.canWin ? (
        <button
          type="button"
          className="btn btn--win phone__win"
          disabled={api.busy || view.paused}
          onClick={() => void api.act({ type: "win" })}
        >
          Win 自摸
        </button>
      ) : null}
      {faanToggle}
      {trades.length > 0 ? (
        <div className="claims trades" role="group" aria-label="Swap your chow for a set on show, or just discard">
          {trades.map(({ seat: from, index, meld }) => (
            <button
              key={`${from}-${index}`}
              type="button"
              className="claim"
              disabled={api.busy || view.paused}
              aria-label={`Swap your chow for ${nameOf(from)}’s ${meld.type} of ${meld.tiles.map((t) => tileName(t.code)).join(", ")}`}
              onClick={() => void api.act({ type: "trade", seat: from, index })}
            >
              <span className="claim__label">Swap · {nameOf(from)}</span>
              <span className="claim__meld" aria-hidden>
                {meld.tiles.map((t) => (
                  <TileFace key={t.id} code={t.code} size="sm" />
                ))}
              </span>
            </button>
          ))}
        </div>
      ) : null}
      {redrawn && !armed ? (
        <button
          type="button"
          className="btn"
          disabled={api.busy || view.paused}
          onClick={() => void api.act({ type: "redraw" })}
        >
          Draw again instead
          {hidden ? null : (
            <span className="btn__preview">
              <TileFace code={redrawn.code} size="sm" />
            </span>
          )}
        </button>
      ) : null}
      {(view.actions?.kongs ?? []).map((kong) => (
        <button
          key={`${kong.kind}-${kong.code}`}
          type="button"
          className="btn btn--primary"
          disabled={api.busy || view.paused}
          onClick={() => void api.act({ type: "kong", kind: kong.kind, code: kong.code })}
        >
          {kong.kind === "concealed" ? "Kong" : "Add to kong"}
          {/* Which four you hold is the hand's business while it is face down. */}
          {hidden ? null : (
            <span className="btn__preview">
              <TileFace code={kong.code} size="sm" />
            </span>
          )}
        </button>
      ))}
    </>
  );

  const helper = showHelper ? (
          <HelperPanel
            seat={seat}
            hand={me.hand}
            melds={me.melds}
            seats={view.players}
            seatWind={seatWind(seat, view.dealer)}
            roundWind={view.roundWind}
            config={view.config}
          />
        ) : null;

  const hint = (
    <span id={keysHint} className="sr-only">
      Alt and the left or right arrow move a tile along your hand.
    </span>
  );
  const handRow = hidden ? (
    <button
      type="button"
      className="phone__hand phone__hand--hidden"
      style={handFill(me.hand.length, false, hiddenAt)}
      aria-label={`Hand hidden, ${me.hand.length} tiles. Show hand`}
      onClick={() => setHidden(false)}
    >
      {me.hand.map((t, i) => (
        <Fragment key={t.id}>
          {shelfGap(i, hiddenAt, me.hand.length)}
          <TileBack size="lg" />
        </Fragment>
      ))}
      <span className="phone__hidden-label" aria-hidden>
        Tap to show
      </span>
    </button>
  ) : (
    <div
      ref={handRef}
      className={[
        "phone__hand",
        dragging ? "phone__hand--dragging" : "",
        canThrow ? "phone__hand--throw" : "",
      ]
        .filter(Boolean)
        .join(" ")}
      style={handFill(order.tiles.length + (order.drawn ? 1 : 0), order.drawn !== undefined, shelfLong)}
      role="group"
      aria-label="Your hand"
      aria-describedby={keysHint}
      onPointerDown={onHandPointerDown}
      onPointerMove={onHandPointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      onKeyDown={onHandKeyDown}
    >
      {order.tiles.map((t, i) => (
        <Fragment key={t.id}>
          {shelfGap(i, shelfAt, order.tiles.length)}
          {handTile(t, t.id === view.drawnTileId)}
        </Fragment>
      ))}
      {order.drawn ? (
        <>
          <span className="hand__gap" aria-hidden />
          {handTile(order.drawn, true)}
        </>
      ) : null}
    </div>
  );

  const phoneResult = showResult && !open && !shopping ? (
    <PhoneResult
      view={view}
      seat={seat}
      nameOf={nameOf}
      onHide={() => setResultAside(resultKey)}
      onward={
        <>
          {onward}
          {daily}
        </>
      }
      busy={api.busy}
      onShop={(command) => void api.act(command)}
      toShop={toShop}
      openedAt={display.tableTalk === "on" ? shopOpenedAt : null}
    />
  ) : null;

  const overlays = (
    <>
      {zoomed && hasSets ? (
        <button
          type="button"
          className="phone__zoom"
          aria-label="Close the enlarged sets"
          onClick={() => setZoomed(false)}
        >
          <span className="phone__zoom-sets">{sets}</span>
          {me.flowers.some((t) => bonusClass(t.code, me, view.dealer)) ? (
            <span className="phone__zoom-note">Faded flowers score nothing for your seat.</span>
          ) : null}
        </button>
      ) : null}
      {yourWin ? (
        <Confetti
          key={`confetti-${view.handNumber}`}
          count={confettiCount(yourWin.scoredFaan)}
          seed={view.handNumber * 7919 + seat}
          spread={260}
          style={{ left: "50%", top: "45%" }}
        />
      ) : null}
      <AchievementToasts view={view}>
        <EffectBadges effects={effects} />
        {/* With the table on this screen it comes from their place at it, unless a result is over that. */}
        {remark && (!solo || phoneResult) ? <ChatBubble key={remark.key} remark={remark} /> : null}
      </AchievementToasts>
      {forming && !forming.landed ? (
        <FormingMeld key={forming.key} meld={forming.meld} onDone={forming.land} />
      ) : null}
      {sent ? (
        <span
          key={sent.id}
          className="phone__sent"
          aria-hidden
          style={
            {
              left: sent.x,
              top: sent.y,
              "--tile-lg": `${sent.w}px`,
              "--send-rise": `${sent.rise}px`,
            } as CSSProperties
          }
          onAnimationEnd={(e) => {
            if (e.target === e.currentTarget) setSent(null);
          }}
        >
          <TileFace code={sent.code} size="lg" />
          {solo ? null : <span className="phone__sent-label">To the table</span>}
        </span>
      ) : null}
    </>
  );


  if (solo) {
    const picked = armedTile && yourTurn ? armedTile : null;
    const live = view.phase === "action" || view.phase === "claiming";
    // Something other than a throw to decide: it takes the whole of the coach's line, and what is being asked is said
    // where the objectives were, so nothing on the screen moves to make room.
    const asked = !view.paused && Boolean(view.threat || view.claim || view.actions?.canWin || trades.length > 0);
    const upgrades = view.run ? <UpgradeNames run={view.run} /> : null;
    const gems = <Gems run={view.run} />;
    const menu = (
      <SoloMenu
        view={view}
        api={api}
        fullscreen={fullscreen}
        wakeLock={display.keepAwake === "on" ? wakeLock : null}
        discards={() => setPage("discards")}
        summary={() => setPage("summary")}
        hand={{
          hidden,
          toggle: () => {
            setArmed(null);
            setHidden((h) => !h);
          },
        }}
      >
        <SettingsMenu>{settings}</SettingsMenu>
      </SoloMenu>
    );
    const helperButton = helperAvailable ? (
      <HelperButton open={helperOpen} onToggle={() => setHelperOpen((o) => !o)} className="btn btn--sm btn--ghost phone__toggle" sacred={sacredWait} />
    ) : null;
    const chips = (
      <span className="phone__chips">
        {chipsOf(view.scores[seat])} chips
        {settled !== null && settled !== 0 ? (
          <span key={`delta-${view.handNumber}`} className={`chip-delta ${settled > 0 ? "chip-delta--up" : "chip-delta--down"}`}>
            {settled > 0 ? ` +${settled}` : ` ${settled}`}
          </span>
        ) : null}
      </span>
    );
    return (
      <div
        className={["phone phone--landscape phone--solo", open ? "phone--open" : "phone--strip", showResult && !open ? "phone--result" : "", shopping ? "phone--shopping" : ""].filter(Boolean).join(" ")}
        style={{ "--held": me.hand.length, "--laid": me.melds.reduce((n, m) => n + m.tiles.length, 0) + me.flowers.length } as CSSProperties}
        onPointerDownCapture={onFirstTouch}
        onPointerDown={onSwipeStart}
        onPointerMove={onSwipeMove}
        onPointerUp={onSwipeEnd}
        onPointerCancel={onSwipeEnd}
        ref={rootRef}
      >
        <SkipLink />
        <SoloTable
          root={rootRef}
          view={view}
          api={api}
          open={open}
          display={tableDisplay}
          voiced={sound?.muted !== true}
          effects={effects}
          remark={phoneResult ? null : remark}
          corner={menu}
          round={
            <span className="solo-round">
              <strong>{view.run ? `Round ${view.run.round} of ${view.run.roundsToWin}` : ""}</strong>
              <span>
                Hand {view.handNumber} · {roundName(view.roundWind)} wind
              </span>
            </span>
          }
          gems={gems}
          sheet={showResult && open && !shopping ? { openedAt: display.tableTalk === "on" ? shopOpenedAt : null, toShop } : null}
          onHide={() => setResultAside(resultKey)}
        />
        <div className="solo-info">
          {asked ? (
            <p className="phone__prompt phone__prompt--live solo-info__asked">{prompt}</p>
          ) : view.run && objectivesMet(view.run) === view.run.objectives.length && view.run.status === "playing" ? (
            <RoundWon run={view.run} />
          ) : view.run ? (
            <ObjectiveList objectives={view.run.objectives} compact />
          ) : null}
          {open ? null : (
            <span className="solo-info__side">
              <span className="solo-info__counts">
                {chips}
                <span>
                  {gems} · <span className={wallIsLow(view) ? "phone__wall wall-low" : "phone__wall"}>{view.wallCount} left</span>
                </span>
              </span>
              {helperButton}
              <button
                type="button"
                className="btn btn--sm btn--ghost phone__toggle phone__ponds-btn"
                aria-pressed={pondsOpen}
                aria-label={pondsOpen ? "Put away everyone's discards" : "Show everyone's discards"}
                onClick={() => setPage((current) => (current === "discards" ? "hand" : "discards"))}
              >
                <PondsIcon />
              </button>
              {menu}
            </span>
          )}
        </div>
        {exposed}
        {ponds}
        {summary}
        <div className="phone__dock">
          <SkipTarget />
          <div className={`phone__controls solo-coach${yourTurn || view.claim || view.threat ? " solo-coach--live" : ""}`}>
            {faanOpen && winOnOffer ? <FaanPreview score={winOnOffer} /> : null}
            {asked && !picked ? (
              <div className="actions phone__actions">{choices}</div>
            ) : (
              <>
                <CoachLine
                  view={view}
                  seat={seat}
                  coaching={live && !view.paused ? coaching : null}
                  prompt={prompt}
                  picked={picked ? { tile: picked, ready: withoutPicked } : null}
                />
                <span className="solo-coach__buttons">
                  {picked ? (
                    <>
                      <button type="button" className="btn btn--ghost" onClick={() => setArmed(null)}>
                        Keep
                      </button>
                      <button type="button" className="btn btn--win" disabled={api.busy} onClick={() => discard(picked.id)}>
                        Discard
                      </button>
                    </>
                  ) : view.paused ? (
                    <button type="button" className="btn btn--primary" disabled={api.busy} onClick={() => void api.control({ type: "resume" })}>
                      Resume
                    </button>
                  ) : over ? (
                    <>
                      {showResult ? null : (
                        <button type="button" className="btn btn--ghost phone__result-open" onClick={() => setResultAside(null)}>
                          {view.phase !== "gameOver" ? "Result" : roundOver && roundPage === "shop" ? "Shop" : "Round summary"}
                        </button>
                      )}
                      {onward}
                    </>
                  ) : yourTurn ? (
                    <>
                      {/* A kong, or the perk's second draw: offered beside the throw, which is as good an answer. */}
                      {choices}
                      {coaching?.best ? (
                        // Picks the tile rather than throwing it, as a tap on it would: this appears under a finger
                        // that may still be answering the last thing asked here.
                        <button type="button" className="btn btn--primary" disabled={api.busy} onClick={() => setArmed(coaching.best!.tile.id)}>
                          Throw {tileName(coaching.best.tile.code)}
                        </button>
                      ) : null}
                    </>
                  ) : (
                    takeBackButton
                  )}
                </span>
              </>
            )}
          </div>
            {hint}
          {helper}
          {handRow}
        </div>
        {open ? (
          <footer className="solo-foot">
            <span className="solo-foot__me">
              <span className="phone__wind" aria-hidden>
                {tileGlyph(seatWind(seat, view.dealer))}
              </span>
              <span className="phone__name">{nameOf(seat)}</span>
              <span className="sr-only">, {windName(seat, view.dealer)}</span>
            </span>
            {chips}
            {view.dealer === seat ? <span>· dealer</span> : null}
            {upgrades}
            {helperButton}
          </footer>
        ) : null}
        {phoneResult}
        {shopping ? (
          <SoloShop
            run={view.run!}
            config={view.config}
            open={open}
            saved={view.progressSaved}
            busy={api.busy}
            onShop={(command) => void api.act(command)}
            menu={menu}
            onSummary={() => setPageAsked({ round: resultKey, page: "summary" })}
            onward={onward}
            openedAt={display.tableTalk === "on" ? shopOpenedAt : null}
          />
        ) : null}
        {overlays}
      </div>
    );
  }

  return (
    <div
      className={[
        "phone",
        "phone--landscape",
        shelves ? "phone--shelves" : "phone--rail",
        `phone--size-${display.size}`,
        display.zoomOut !== "0" ? `phone--out-${display.zoomOut}` : "",
        // Your move — your turn or your call on a discard — lit in the same
        // colour the table lights your rack with.
        yourTurn || view.claim || view.threat ? "phone--acting" : "",
        showResult ? "phone--result" : "",
        display.stretch === "on" && !shelves ? "phone--stretch" : "",
        docked ? "phone--ponds" : "",
      ]
        .filter(Boolean)
        .join(" ")}
      onPointerDownCapture={onFirstTouch}
      onPointerDown={onSwipeStart}
      onPointerMove={onSwipeMove}
      onPointerUp={onSwipeEnd}
      onPointerCancel={onSwipeEnd}
      ref={rootRef}
    >
      <SkipLink />
      <header className="phone__bar">
        <span className="phone__seat">
          <span className="phone__wind" aria-hidden>
            {tileGlyph(seatWind(seat, view.dealer))}
          </span>
          <span className="phone__name">{nameOf(seat)}</span>
          <span> · {windName(seat, view.dealer)}</span>
          {view.dealer === seat ? " · dealer" : ""}
        </span>
        <span className="phone__score phone__chips">
          <ChipStack count={chipsOf(view.scores[seat])} label="Your chips" />
          {settled !== null && settled !== 0 ? (
            <span
              key={`delta-${view.handNumber}`}
              className={`chip-delta ${settled > 0 ? "chip-delta--up" : "chip-delta--down"}`}
            >
              {settled > 0 ? `+${settled}` : settled}
            </span>
          ) : null}
        </span>
        <span className={wallIsLow(view) ? "phone__wall wall-low" : "phone__wall"}>{view.wallCount} left</span>
        <Gems run={view.run} />
        <span className="phone__bar-gap" />
        {/* Which screen this is, of the ones a swipe moves through. */}
        <span className="phone__pages" aria-hidden>
          {pages.map((p) => (
            <span key={p} className={p === page ? "phone__page phone__page--on" : "phone__page"} />
          ))}
        </span>
        {helperAvailable ? (
          <HelperButton
            open={helperOpen}
            onToggle={() => setHelperOpen((o) => !o)}
            className="btn btn--sm btn--ghost phone__toggle"
            sacred={sacredWait}
          />
        ) : null}
        {docked ? null : (
          <button
            type="button"
            className="btn btn--sm btn--ghost phone__toggle phone__ponds-btn"
            aria-pressed={pondsOpen}
            aria-label={pondsOpen ? "Put away everyone's discards" : "Show everyone's discards"}
            title="Everyone's discards — or swipe right across the middle"
            onClick={() => setPage((current) => (current === "discards" ? "hand" : "discards"))}
          >
            <PondsIcon />
          </button>
        )}
        <button
          type="button"
          className="btn btn--sm btn--ghost phone__toggle phone__summary-btn"
          aria-pressed={summaryOpen}
          aria-label={
            view.run
              ? `${summaryOpen ? "Put away" : "Show"} objectives: ${objectivesMet(view.run)} of ${view.run.objectives.length} met`
              : "Objectives"
          }
          title="Objectives, chips and achievements — or swipe right past the discards"
          onClick={() => setPage((current) => (current === "summary" ? "hand" : "summary"))}
        >
          <ObjectivesIcon />
          {view.run ? (
            <span className="phone__objectives-count" aria-hidden>
              {objectivesMet(view.run)}/{view.run.objectives.length}
            </span>
          ) : null}
        </button>
        <button
          type="button"
          className="btn btn--sm btn--ghost phone__toggle"
          aria-pressed={hidden}
          aria-label={hidden ? "Show hand" : "Hide hand"}
          onClick={() => {
            setArmed(null);
            setHidden((h) => !h);
          }}
        >
          <EyeIcon open={hidden} />
        </button>
        {sound ? (
          <SettingsMenu codex={<CodexButton className="btn btn--sm" config={view.config} run={view.run} />}>
            {settings}
          </SettingsMenu>
        ) : null}
      </header>

      {/* The play: the tile in question, and what to do. */}
      <div className="phone__status phone__now">
        {lastPlayed}
        {promptLine}
      </div>

      {exposed}

      {ponds}
      {summary}

      {/* The hand is always last, with the choices and the helper above it, so
          nothing that comes and goes can push it off the bottom or cover it. */}
      <div className="phone__dock">
        {/* The skip link's target: past the bar, to the moves and the hand. */}
        <SkipTarget />
        <div className="phone__controls">
          {/* What the round asks for, in the space the buttons use while there is nothing to decide. */}
          {idle && !armed && view.run ? (
            <>
              <RoundWon run={view.run} />
              <ObjectiveList objectives={view.run.objectives} compact />
            </>
          ) : null}
          {display.playLog === "on" && idle ? (
            <PlayLog log={view.log} hand={view.handNumber} players={view.players} />
          ) : null}
          {faanOpen && winOnOffer ? <FaanPreview score={winOnOffer} /> : null}
          {view.paused ? (
            <div className="confirm-bar confirm-bar--note phone__paused" role="status">
              <span className="confirm-bar__text">Paused on the tablet. The hand waits as it is.</span>
            </div>
          ) : null}
          {armedTile && yourTurn ? (
            <div className="confirm-bar" role="status">
              <span className="confirm-bar__text">Discard {tileName(armedTile.code)}?</span>
              <button
                type="button"
                className="btn btn--win"
                disabled={api.busy}
                onClick={() => discard(armedTile.id)}
              >
                Discard
              </button>
              <button type="button" className="btn btn--ghost" onClick={() => setArmed(null)}>
                Keep
              </button>
            </div>
          ) : null}

          <div className="actions phone__actions">
            {choices}
          </div>
        </div>

          {hint}
          {helper}

        {handRow}
      </div>
      {phoneResult}
      {overlays}
    </div>
  );
}
