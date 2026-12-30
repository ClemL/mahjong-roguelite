"use client";

import { type ReactNode, type RefObject, useEffect, useLayoutEffect, useRef, useState } from "react";
import { type Remark, handRemark, meeting, roundRemark } from "@/game/banter";
import { DEAL_MS, FLOWER_STEP_MS, PLAYER_SEAT, type PublicPlayer, type RoomView } from "@/game/room";
import { type Seat, seatWind, tileGlyph, tileName, windName } from "@/game/tiles";
import { useCallouts } from "@/hooks/useCallouts";
import { useElementSize } from "@/hooks/useElementSize";
import type { TabletDisplay } from "@/hooks/useLocalSetting";
import type { RoomApi } from "@/hooks/useRoom";
import { ArrivalScene, useArrivals } from "./Arrivals";
import type { Effect } from "./effects";
import { GameComplete } from "./GameComplete";
import { HandReplay } from "./HandReplay";
import { MeldRow, bonusClass, isFreshClaim } from "./MeldRow";
import { moodOf, wallIsLow } from "./moods";
import { signatureMoment, winningTileOf } from "./moments";
import { POND_GAP, pondTile } from "./pond";
import { Portrait } from "./Portrait";
import { centreWithin, screenAngle } from "./screenFrame";
import { EffectFlights } from "./SpecialEffects";
import { occupantName } from "./TableControls";
import { DealOverlay, MOMENT_MS, MomentOverlay, WinOverlay, chipsOf, useWindow, winFxMs } from "./TableEffects";
import type { Placement, TableLayout } from "./tableLayout";
import { TableResult, winnersOf } from "./TableResult";
import { ChatBubble, MeetOpponents } from "./TableTalk";
import { Discards, MELD_VERB, type Vars, claimantOf, useClaimFlight, useDrawCount, useOpening, useTileMatch } from "./TableTop";
import { TileFace } from "./TileView";

/** Discards a pond keeps room for from the start, so its tiles seldom shrink as it fills. */
const ROOM_FOR = { open: 12, strip: 7 };
const LARGEST = { open: 50, strip: 38 };

/** Nothing on one screen is turned to face a chair: there is only one reader. */
const upright = () => 0;
/** The seats as they are round the player: play goes on to the right. */
const position = (seat: Seat): number => (seat - PLAYER_SEAT + 4) % 4;
const PLACES = ["mine", "right", "across", "left"] as const;

/** One player's discards, as large as their box lets them be. */
function Pond({
  player,
  view,
  open,
  lit,
  match,
}: {
  player: PublicPlayer;
  view: RoomView;
  open: boolean;
  lit: boolean;
  match: ReturnType<typeof useTileMatch>;
}) {
  const box = useRef<HTMLDivElement>(null);
  const size = useElementSize(box);
  const kind = open ? "open" : "strip";
  const count = Math.max(ROOM_FOR[kind], player.discards.length + (player.taken?.length ?? 0));
  return (
    <div className="solo-pond" ref={box}>
      {size.width > 0 ? (
        <Discards
          player={player}
          dealer={view.dealer}
          place={{ "--tile-md": `${pondTile(size.width, size.height, count, LARGEST[kind])}px`, gap: POND_GAP }}
          centreId={null}
          newestId={view.lastPlayed?.tile.id ?? null}
          landing={!open}
          nameOf={(s) => occupantName(view.players[s])}
          onPick={match.pick}
          lit={lit}
        />
      ) : null}
    </div>
  );
}

/** An opponent, the right way up: who they are, what they hold and have laid open, and what they have thrown. */
function Opponent({
  player,
  view,
  open,
  flowerOrder,
  effects,
  remark,
  match,
}: {
  player: PublicPlayer;
  view: RoomView;
  open: boolean;
  flowerOrder: ReadonlyMap<string, number>;
  effects: readonly Effect[];
  remark: Remark | null;
  match: ReturnType<typeof useTileMatch>;
}) {
  const { seat, occupant } = player;
  const draws = useDrawCount(player.handCount, view.handNumber);
  const active = view.turn === seat && view.phase === "action";
  const name = occupantName(player);
  // Sent face up only once the hand is over.
  const shown = player.hand.some((t) => t.code !== "back");
  const mood = occupant.sign ? moodOf(view, seat, effects) : null;
  const laid = player.melds.reduce((n, m) => n + m.tiles.length, 0) + player.flowers.length + (shown ? player.hand.length : 0);
  return (
    <section
      className={[
        "solo-seat",
        `solo-seat--${PLACES[position(seat)]}`,
        active ? "solo-seat--active" : "",
        player.out ? "solo-seat--out" : "",
        winnersOf(view.result).some((w) => w.winner === seat) ? "solo-seat--winner" : "",
      ]
        .filter(Boolean)
        .join(" ")}
      style={{ "--laid": Math.max(1, laid) } as Vars}
      data-seat={seat}
      data-rack={seat}
      aria-label={`${windName(seat, view.dealer)}: ${name}, ${player.out ? "knocked out of this hand" : `${player.handCount} tiles in hand`}`}
    >
      <header className="solo-seat__head">
        {occupant.sign ? (
          <span className="rack__face" data-mood={mood ?? undefined}>
            <Portrait sign={occupant.sign} form={occupant.form} size="pixel" />
          </span>
        ) : null}
        <span className="solo-seat__who">
          <span className="solo-seat__name">
            <span className="solo-seat__name-text">{name}</span>
            {player.out ? <span className="seat__badge seat__badge--out">Out</span> : null}
            {mood === "risk" ? (
              <span className="seat__badge seat__badge--risk" title="Most tiles face up: out if the wall runs out">
                At risk
              </span>
            ) : null}
          </span>
          <span className="solo-seat__meta">
            <span className="solo-seat__wind" aria-hidden>
              {tileGlyph(seatWind(seat, view.dealer))}
            </span>{" "}
            {view.dealer === seat ? "Dealer · " : ""}
            {chipsOf(view.scores[seat])} chips
          </span>
        </span>
      </header>
      <div className="solo-seat__open">
        {/* A tile back with the count on it, as on the tablet's felt: how close they are to going out. */}
        <span key={draws} className={draws > 0 ? "rack__count rack__count--drew" : "rack__count"} title={`${player.handCount} tiles in hand`}>
          {player.handCount}
        </span>
        <span className="sr-only"> in hand</span>
        {shown ? (
          <span className="meld" aria-label={`${name}'s hand`}>
            {player.hand.map((t) => (
              <TileFace key={t.id} code={t.code} size="sm" />
            ))}
          </span>
        ) : null}
        {player.melds.map((meld, i) => (
          <MeldRow key={i} meld={meld} fresh={isFreshClaim(meld, view.lastPlayed?.tile.id)} />
        ))}
        {player.flowers.length > 0 ? (
          <span className="meld">
            {player.flowers.map((t) => {
              const order = flowerOrder.get(t.id);
              const face = <TileFace key={t.id} code={t.code} size="sm" className={bonusClass(t.code, player, view.dealer)} />;
              return order === undefined ? (
                face
              ) : (
                <span key={t.id} className="flower-in" style={{ animationDelay: `${DEAL_MS + order * FLOWER_STEP_MS}ms` }}>
                  {face}
                </span>
              );
            })}
          </span>
        ) : null}
      </div>
      <Pond player={player} view={view} open={open} lit={active} match={match} />
      <div className="solo-seat__talk" aria-live="polite">
        {remark ? <ChatBubble key={remark.key} remark={remark} /> : null}
      </div>
    </section>
  );
}

/** The middle of the round table: the tile everybody is looking at, and what is left to draw. */
function Middle({ view }: { view: RoomView }) {
  const played = view.lastPlayed;
  const taker = played ? claimantOf(view, played.tile.id) : null;
  const claimed = played !== null && !view.players[played.from].discards.some((t) => t.id === played.tile.id);
  const turn = view.players[view.turn];
  const says = played
    ? taker
      ? `${taker.seat === PLAYER_SEAT ? "You" : occupantName(view.players[taker.seat])} ${MELD_VERB[taker.meld.type]} it`
      : played.from === PLAYER_SEAT
        ? "You threw"
        : `${occupantName(view.players[played.from])} threw`
    : view.turn === PLAYER_SEAT
      ? "You open"
      : `${occupantName(turn)} to play`;
  return (
    <div className="solo-middle">
      <span className="solo-middle__who">{says}</span>
      <span className="solo-middle__tile">
        {played ? (
          <span className="console__spot" key={played.tile.id} title={tileName(played.tile.code)}>
            <TileFace code={played.tile.code} size="lg" entry="toss" tossFrom={(["bottom", "right", "top", "left"] as const)[position(played.from)]} dim={claimed} />
          </span>
        ) : null}
      </span>
      <span className={wallIsLow(view) ? "solo-middle__wall wall-low" : "solo-middle__wall"}>{view.wallCount} left in the wall</span>
    </div>
  );
}

/**
 * Where everybody is on this screen, measured, in the shape the felt's own
 * effects read: chips, a deal and a swapped tile cross between the same places
 * whichever layout is up.
 */
function useSoloLayout(root: RefObject<HTMLElement | null>, open: boolean, view: RoomView): TableLayout | null {
  const [layout, setLayout] = useState<TableLayout | null>(null);
  const size = useElementSize(root);
  useLayoutEffect(() => {
    const box = root.current;
    if (!box || size.width === 0) return;
    const angle = screenAngle(box);
    const place = (selector: string): Placement => {
      const el = box.querySelector<HTMLElement>(selector);
      if (!el) return { cx: size.width / 2, cy: size.height / 2, w: 0, h: 0, rotate: 0 };
      const { x, y } = centreWithin(box, el.getBoundingClientRect(), angle);
      return { cx: Math.round(x), cy: Math.round(y), w: el.offsetWidth, h: el.offsetHeight, rotate: 0 };
    };
    const seat = (s: Seat) => place(`.solo-seat[data-seat="${s}"] > .solo-seat__head`);
    const racks: TableLayout["racks"] = [place(".phone__hand"), seat(1), seat(2), seat(3)];
    const next: TableLayout = {
      tile: LARGEST[open ? "open" : "strip"],
      gap: POND_GAP,
      rack: 0,
      rackTiles: [0, 0, 0, 0],
      across: { rows: 1, cols: 1 },
      side: { rows: 1, cols: 1 },
      racks,
      ponds: racks,
      console: place(open ? ".solo-middle" : ".solo-table"),
    };
    setLayout((current) => (JSON.stringify(current) === JSON.stringify(next) ? current : next));
  }, [root, open, view, size.width, size.height]);
  return layout;
}

/**
 * The table, on a screen that has the hand as well. Drawn from the player's
 * own view, which already carries everything a tablet would show, and all of
 * it the right way up for the one person looking.
 *
 * Opened out it is round: everybody in their place about the tile just thrown.
 * Folded it is a strip: a card each for the other three, in the order they play.
 * What crosses the table, and what covers it, is the same in both.
 */
export function SoloTable({
  root,
  view,
  api,
  open,
  display,
  voiced,
  effects,
  remark,
  corner,
  gems,
  round,
  sheet,
  onHide,
}: {
  /** The whole controller: what crosses the table goes on into the hand. */
  root: RefObject<HTMLDivElement | null>;
  view: RoomView;
  api: RoomApi;
  open: boolean;
  display: TabletDisplay;
  voiced: boolean;
  effects: readonly Effect[];
  remark: Remark | null;
  corner: ReactNode;
  gems: ReactNode;
  round: ReactNode;
  /** Opened out, the full account of a hand or a round. Folded, the controller has its own. */
  sheet: { openedAt: number | null; toShop: ReactNode } | null;
  onHide: () => void;
}) {
  useCallouts(view, {
    calls: voiced && display.callouts === "on",
    announce: voiced ? display.announce : "off",
    language: display.language,
  });
  useClaimFlight(root, view, upright);
  const layout = useSoloLayout(root, open, view);
  const match = useTileMatch(view);
  const opening = useOpening(view);
  const over = view.phase === "handOver" || view.phase === "gameOver";
  const won = over && view.result?.type === "win" ? view.result : null;
  const winKey = won ? `win-${view.handNumber}` : null;
  const [skipped, setSkipped] = useState<string | null>(null);
  const [replaying, setReplaying] = useState<number | null>(null);
  const dealSkipped = opening.dealKey !== null && skipped === opening.dealKey;
  const winSkipped = winKey !== null && skipped === winKey;
  const opened = opening.live && !dealSkipped;
  const dealing = useWindow(opening.dealKey, DEAL_MS + 100) && !dealSkipped;
  const winLive = useWindow(winKey, winFxMs(won?.payments ?? [], won?.winner ?? null)) && !winSkipped;
  const moment = signatureMoment(won);
  const momentLive = useWindow(moment ? winKey : null, MOMENT_MS) && !winSkipped;
  const arrivals = useArrivals(view, opening.dealKey !== null && meeting(view));
  const talking = display.tableTalk === "on";
  const name = (seat: Seat) => occupantName(view.players[seat]);

  const controlRef = useRef(api.control);
  controlRef.current = api.control;
  // A screen that keeps still has no deal to wait for, so the hold the room keeps for it is let go.
  useEffect(() => {
    if (opening.dealKey === null) return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) void controlRef.current({ type: "skipOpening" });
  }, [opening.dealKey]);
  const skip = () => {
    if (arrivals.arrival) arrivals.skip();
    if (opened) {
      setSkipped(opening.dealKey);
      void api.control({ type: "skipOpening" });
    } else if (winKey) {
      setSkipped(winKey);
    }
  };

  const seat = (s: Seat) => (
    <Opponent
      key={s}
      player={view.players[s]}
      view={view}
      open={open}
      flowerOrder={dealSkipped ? new Map() : opening.flowerOrder}
      effects={effects}
      remark={remark?.seat === s ? remark : null}
      match={match}
    />
  );

  return (
    <>
      <div className={match.code ? "solo-table solo-table--matching" : "solo-table"}>
        {/* Only tile codes reach this rule, never anything typed. */}
        {match.code && /^[a-z0-9]+$/.test(match.code) ? (
          <style>{`.solo-table--matching .tile[data-code="${match.code}"] { opacity: 1; outline: 3px solid var(--claim-outline); outline-offset: 1px; z-index: 2; }`}</style>
        ) : null}
        {open ? (
          <>
            <div className="solo-table__corner">
              {corner}
              {round}
            </div>
            <div className="solo-table__gems">{gems}</div>
          </>
        ) : null}
        {([1, 2, 3] as Seat[]).map(seat)}
        {open ? (
          <>
            <Middle view={view} />
            <div className="solo-mine">
              <Pond player={view.players[PLAYER_SEAT]} view={view} open lit={false} match={match} />
            </div>
          </>
        ) : null}
        {match.code ? (
          <div className="solo-table__match" role="status">
            <span>
              {tileName(match.code)}: {match.count} in sight
            </span>
            <button type="button" className="btn btn--sm btn--ghost" onClick={match.clear}>
              Clear
            </button>
          </div>
        ) : null}
      </div>

      {layout ? (
        <div className="solo-fx">
          <DealOverlay live={dealing} layout={layout} dealer={view.dealer} position={position} origin={() => ({ x: layout.console.cx, y: layout.console.cy })} />
          <EffectFlights effects={effects} layout={layout} position={position} />
          {arrivals.arrival ? <ArrivalScene key={arrivals.key} arrival={arrivals.arrival} view={view} /> : null}
          <MeetOpponents view={view} on={talking} hidden={opened || view.paused || arrivals.arrival !== null} />
          {sheet && over && !momentLive ? (
            replaying === view.handNumber && view.phase === "handOver" ? (
              <HandReplay view={view} name={name} onClose={() => setReplaying(null)} />
            ) : view.phase === "gameOver" ? (
              <GameComplete
                view={view}
                name={name}
                onHide={onHide}
                onAdvance={() => void api.act({ type: "advance" })}
                onNewRun={(daily) => void api.act({ type: "start", ...(daily ? { daily } : {}) })}
                onShop={(command) => void api.act(command)}
                toShop={sheet.toShop}
                busy={api.busy}
                remark={talking ? roundRemark(view) : null}
                openedAt={sheet.openedAt}
              />
            ) : (
              <TableResult
                view={view}
                name={name}
                tile={34}
                onHide={onHide}
                onNextHand={() => void api.act({ type: "advance" })}
                onReplay={() => setReplaying(view.handNumber)}
                busy={api.busy}
                remark={talking ? handRemark(view) : null}
              />
            )
          ) : null}
          <WinOverlay live={winLive} layout={layout} winner={won?.winner ?? null} payments={won?.payments ?? []} faan={won?.score?.scoredFaan ?? 0} position={position} />
          <MomentOverlay
            moment={moment}
            live={momentLive}
            layout={layout}
            winner={won?.winner ?? null}
            robbedFrom={moment?.kind === "robbing" ? (won?.from ?? null) : null}
            tile={moment?.kind === "robbing" ? winningTileOf(view.log) : null}
            position={position}
          />
          {opened || arrivals.arrival || winLive || momentLive ? (
            <button
              type="button"
              className="felt__skip"
              // Under the middle of a round table, where nobody sits, and in the middle of a strip.
              style={{ left: layout.console.cx, top: open ? layout.console.cy + layout.console.h / 2 + 30 : layout.console.cy }}
              onClick={skip}
              aria-label={arrivals.arrival ? "Skip the entrance" : opened ? "Skip the deal" : "Skip the celebration"}
            >
              Skip ⏭
            </button>
          ) : null}
        </div>
      ) : null}
    </>
  );
}
