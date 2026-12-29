import type { CSSProperties, ReactNode } from "react";
import type { CharmId } from "@/game/charms";
import { UPGRADES, type UpgradeId } from "@/game/upgrades";

/** What has a picture: every perk and upgrade, and the things a run does by itself. */
export type EmblemId = CharmId | UpgradeId | "gem" | "out" | "objective" | "round" | "synergy";

const GOLD = "#e8c468";
const RED = "#d9503f";
const JADE = "#45b884";
const BONE = "#f6f1e0";
const SKY = "#6bb3ea";
const PINK = "#f2a7bb";
const WOOD = "#a8733f";
const INK = "#101c17";

/** How a part of a picture moves, once. The keyframes are in emblems.css. */
type Move = "swing" | "spin" | "stamp" | "rise" | "drop" | "draw" | "grow" | "open" | "left" | "right" | "pop" | "fade" | "away";

/** A part that moves, `at` ms after the picture appears. */
function M({ by, at = 0, children }: { by: Move; at?: number; children: ReactNode }) {
  return (
    <g className={`em em--${by}`} style={{ "--at": `${at}ms` } as CSSProperties}>
      {children}
    </g>
  );
}

const line = (stroke: string, width = 2) => ({ fill: "none", stroke, strokeWidth: width, strokeLinecap: "round", strokeLinejoin: "round" }) as const;
const gem = (x: number, y: number, r = 5, fill = GOLD) => <path d={`M${x} ${y - r}l${r} ${r}l${-r} ${r}l${-r} ${-r}z`} fill={fill} />;
const coin = (x: number, y: number, r = 5) => (
  <>
    <circle cx={x} cy={y} r={r} fill={GOLD} />
    <rect x={x - r / 3} y={y - r / 3} width={r / 1.5} height={r / 1.5} fill={INK} />
  </>
);
const tile = (x: number, y: number, mark?: ReactNode) => (
  <>
    <rect x={x} y={y} width="10" height="14" rx="2" fill={BONE} />
    {mark}
  </>
);
const flower = (x: number, y: number, r = 3, fill = PINK) => (
  <>
    {[0, 72, 144, 216, 288].map((a) => (
      <circle key={a} cx={x + r * 1.25 * Math.sin((a * Math.PI) / 180)} cy={y - r * 1.25 * Math.cos((a * Math.PI) / 180)} r={r} fill={fill} />
    ))}
    <circle cx={x} cy={y} r={r * 0.7} fill={GOLD} />
  </>
);

/** Each drawn in a 40 by 40 square, on a disc of its own so it reads on any theme. */
const PICTURES: Record<EmblemId, ReactNode> = {
  // The run's own.
  gem: (
    <>
      <M by="left" at={250}><path d="M20 8L9 20l11 12z" fill={GOLD} /></M>
      <M by="right" at={250}><path d="M20 8l11 12-11 12z" fill="#c79a37" /></M>
      <M by="pop" at={350}><path d="M20 3v6M20 31v6M3 20h6M31 20h6" {...line(BONE)} /></M>
    </>
  ),
  out: (
    <>
      <M by="swing"><path d="M13 9v22M13 21h13v10M13 21h13" {...line(WOOD, 3)} /></M>
      <M by="pop" at={450}><path d="M23 9l8 8M31 9l-8 8" {...line(RED, 3)} /></M>
    </>
  ),
  objective: <M by="draw"><path pathLength={1} d="M10 21l7 7 14-16" {...line(GOLD, 4)} /></M>,
  round: (
    <>
      <M by="pop"><path d="M12 9h16v6a8 8 0 0 1-16 0zM18 23h4v5h-4zM14 28h12v3H14z" fill={GOLD} /></M>
      <M by="draw" at={350}><path pathLength={1} d="M12 11H8c0 6 3 8 5 8M28 11h4c0 6-3 8-5 8" {...line(GOLD)} /></M>
    </>
  ),
  synergy: (
    <>
      <M by="right"><circle cx="15" cy="20" r="7.5" {...line(GOLD, 3.5)} /></M>
      <M by="left"><path d="M25 12.5a7.5 7.5 0 1 1-5.3 12.8M19.7 14.7a7.5 7.5 0 0 1 5.3-2.2" {...line(JADE, 3.5)} /></M>
      <M by="pop" at={450}><path d="M20 4v5M20 31v5" {...line(BONE)} /></M>
    </>
  ),

  // Perks.
  trade: (
    <>
      <M by="right"><path d="M9 15h20l-5-5M29 15l-5 5" {...line(GOLD, 3)} /></M>
      <M by="left"><path d="M31 26H11l5-5M11 26l5 5" {...line(JADE, 3)} /></M>
    </>
  ),
  thief: (
    <>
      <M by="away" at={350}>{flower(22, 14, 4)}</M>
      <M by="rise"><path d="M12 34v-8c0-3 3-4 5-2l2 2 7-1c3 0 3 3 1 4l-6 5z" fill={BONE} /></M>
    </>
  ),
  jewel: (
    <>
      <M by="rise" at={300}>{gem(20, 13, 6)}</M>
      <rect x="9" y="20" width="22" height="12" rx="2" fill={WOOD} />
      <path d="M9 25h22M20 23v5" {...line(GOLD)} />
      <M by="swing"><path d="M9 19l20-8 1.5 4-20 7z" fill={WOOD} /></M>
    </>
  ),
  redraw: (
    <>
      {tile(15, 13)}
      <M by="spin"><path d="M20 8a12 12 0 1 1-11.3 8M5 20l3.7-4 5 3" {...line(GOLD, 2.5)} /></M>
    </>
  ),
  reach: (
    <>
      <M by="open"><path d="M5 24h18" {...line(SKY, 7)} /></M>
      <M by="right" at={200}><path d="M22 20h9M22 24h11M22 28h8" {...line(BONE, 3)} /></M>
    </>
  ),
  bouquet: (
    <>
      <path d="M20 34V20M20 32l-6-12M20 32l6-12" {...line(JADE)} />
      <M by="pop" at={100}>{flower(20, 12, 3.4)}</M>
      <M by="pop" at={250}>{flower(12, 17, 2.8, BONE)}</M>
      <M by="pop" at={400}>{flower(28, 17, 2.8, RED)}</M>
    </>
  ),
  envelope: (
    <>
      <M by="rise" at={300}>{coin(20, 11, 5)}</M>
      <rect x="11" y="15" width="18" height="18" rx="2" fill={RED} />
      <M by="drop"><path d="M11 16l9 7 9-7" {...line(GOLD)} /></M>
    </>
  ),
  haggler: (
    <>
      <M by="swing"><path d="M20 7l9 8v17H11V15z" fill={GOLD} /><circle cx="20" cy="14" r="2" fill={INK} /></M>
      <M by="draw" at={400}><path pathLength={1} d="M14 28l12-9" {...line(RED, 3)} /></M>
    </>
  ),
  eye: (
    <>
      <M by="grow"><path d="M5 20c8-12 22-12 30 0-8 12-22 12-30 0z" fill={BONE} /><circle cx="20" cy="20" r="6" fill={JADE} /><circle cx="20" cy="20" r="2.5" fill={INK} /></M>
      <M by="pop" at={450}><path d="M30 5v8M26 9h8" {...line(GOLD)} /></M>
    </>
  ),
  cutter: (
    <>
      {gem(20, 23, 9, JADE)}
      <M by="drop"><path d="M28 6l-7 11" {...line(BONE, 3)} /></M>
      <M by="pop" at={350}><path d="M11 12l3 3M20 9v4M8 21h3M29 21h3" {...line(GOLD)} /></M>
    </>
  ),
  spoils: (
    <>
      <M by="drop" at={250}>{gem(20, 11, 5)}</M>
      <path d="M14 18h12c8 8 5 15-6 15s-14-7-6-15z" fill={WOOD} />
      <path d="M13 18h14" {...line(GOLD)} />
    </>
  ),
  umbrella: (
    <>
      <path d="M20 9v21c0 3 5 3 5 0" {...line(WOOD, 2.5)} />
      <M by="open"><path d="M5 21C7 5 33 5 35 21c-3-3-7-3-10 0-3-3-7-3-10 0-3-3-7-3-10 0z" fill={RED} /></M>
      <M by="away" at={450}><path d="M8 4l-2 5M32 4l2 5" {...line(SKY)} /></M>
    </>
  ),
  whisker: (
    <>
      <path d="M15 13l-4-7M21 11l1-7" {...line(BONE, 2.5)} />
      <path d="M8 23c0-9 7-13 14-12l10 6-3 5 2 4-10 3c-7 1-13 0-13-6z" fill={JADE} />
      <circle cx="20" cy="17" r="1.8" fill={INK} />
      <M by="draw" at={150}><path pathLength={1} d="M31 18c7-2 6-9 1-9M29 25c5 2 5 9-2 9" {...line(GOLD)} /></M>
    </>
  ),

  // Upgrades: common.
  redDragon: (
    <M by="swing">
      <path d="M20 5v4M15 29h10M20 29v6" {...line(GOLD)} />
      <ellipse cx="20" cy="19" rx="10" ry="10" fill={RED} />
      <path d="M20 9v20M15 11c-3 5-3 11 0 16M25 11c3 5 3 11 0 16" {...line(GOLD, 1.2)} />
    </M>
  ),
  greenDragon: (
    <>
      <M by="pop" at={300}><rect x="11" y="27" width="18" height="6" rx="1" fill={RED} /></M>
      <M by="stamp"><rect x="12" y="17" width="16" height="10" rx="1.5" fill={JADE} /><circle cx="20" cy="12" r="5" fill={JADE} /></M>
    </>
  ),
  whiteDragon: (
    <>
      <rect x="11" y="8" width="18" height="24" rx="1.5" fill="#cfc8b0" />
      <M by="open"><rect x="11" y="8" width="18" height="24" rx="1.5" fill={BONE} /><rect x="14" y="11" width="12" height="18" {...line(SKY, 1.5)} /></M>
    </>
  ),
  winds: (
    <>
      <path d="M20 20v14M15 34h10" {...line(WOOD, 2.5)} />
      <M by="spin"><path d="M20 5l4 13 11 2-11 3-4 11-4-11-11-3 11-2z" fill={SKY} /><circle cx="20" cy="20" r="2.5" fill={GOLD} /></M>
    </>
  ),
  ends: (
    <>
      <M by="right"><path d="M7 11h5v20H7z" fill={RED} /></M>
      <M by="left"><path d="M28 11h5v20h-5z" fill={RED} /></M>
      <path d="M15 14h4v17h-4z" fill={BONE} />
      <path d="M21 14h4v17h-4z" fill={JADE} />
    </>
  ),
  characters: (
    <>
      <M by="draw" at={150}><path pathLength={1} d="M8 28c6-9 9 5 14-3s5 5 9 2" {...line(BONE, 3)} /></M>
      <M by="right"><path d="M31 5L21 18" {...line(WOOD, 3)} /><path d="M22 15l-4 8 6-5z" fill={RED} /></M>
    </>
  ),
  dots: (
    <>
      <M by="drop">{coin(20, 29, 5)}</M>
      <M by="drop" at={150}>{coin(13, 20, 5)}</M>
      <M by="drop" at={300}>{coin(26, 16, 5)}</M>
    </>
  ),
  bamboo: (
    <>
      <M by="grow"><path d="M13 34V10M13 18h0M13 26h0" {...line(JADE, 4)} /></M>
      <M by="grow" at={150}><path d="M21 34V6" {...line("#2f9a68", 4)} /></M>
      <M by="grow" at={300}><path d="M29 34V14" {...line(JADE, 4)} /></M>
      <M by="pop" at={450}><path d="M21 12c5-5 8-4 10-3-2 4-6 5-10 3z" fill={GOLD} /></M>
    </>
  ),
  allChows: (
    <>
      <M by="draw"><path pathLength={1} d="M4 14c6-5 10 5 16 0s10 5 16 0" {...line(SKY, 3)} /></M>
      <M by="draw" at={150}><path pathLength={1} d="M4 21c6-5 10 5 16 0s10 5 16 0" {...line(BONE, 3)} /></M>
      <M by="draw" at={300}><path pathLength={1} d="M4 28c6-5 10 5 16 0s10 5 16 0" {...line(SKY, 3)} /></M>
    </>
  ),
  kong: (
    <M by="spin">
      <circle cx="20" cy="20" r="12" {...line(WOOD, 4)} />
      <path d="M20 8v24M8 20h24" {...line(GOLD, 2.5)} />
      <circle cx="20" cy="20" r="3" fill={GOLD} />
    </M>
  ),
  selfDraw: (
    <>
      <M by="rise">{tile(15, 9, <circle cx="20" cy="16" r="2.5" fill={RED} />)}</M>
      <path d="M11 34v-8l5-3v5h8v-5l5 3v8z" fill="#e6bf98" />
      <M by="pop" at={400}><path d="M9 9l3 3M31 9l-3 3M20 3v3" {...line(GOLD)} /></M>
    </>
  ),
  concealed: (
    <>
      <M by="open"><path d="M20 32L6 17C13 7 27 7 34 17z" fill={RED} /><path d="M20 32L11 12M20 32V9M20 32l9-20" {...line(GOLD, 1.5)} /></M>
      <circle cx="20" cy="32" r="2.5" fill={GOLD} />
    </>
  ),
  flowers: (
    <>
      <M by="drop" at={100}>{flower(14, 14, 3)}</M>
      <M by="drop" at={300}>{flower(25, 13, 3.2, BONE)}</M>
      <path d="M9 20h22l-4 13H13z" fill={WOOD} />
      <path d="M9 21h22M12 26h16" {...line(GOLD, 1.5)} />
    </>
  ),
  east: (
    <>
      <M by="rise"><circle cx="20" cy="21" r="8" fill={GOLD} /><path d="M20 6v4M9 11l3 3M31 11l-3 3" {...line(GOLD, 2.5)} /></M>
      <path d="M5 24h30v7H5z" fill="#1d5b74" />
      <path d="M8 28h9M22 28h9" {...line(SKY, 1.5)} />
    </>
  ),
  middles: (
    <>
      <path d="M8 34L17 8M32 34L23 8" {...line(WOOD, 2.5)} />
      <M by="rise" at={0}><path d="M20 30v3" {...line(BONE, 3)} /></M>
      <M by="rise" at={200}><path d="M20 21v3" {...line(BONE, 3)} /></M>
      <M by="rise" at={400}><path d="M20 12v3" {...line(GOLD, 3)} /></M>
    </>
  ),
  openHouse: (
    <>
      <rect x="10" y="8" width="20" height="25" fill={GOLD} />
      <M by="left"><path d="M4 11l7-3v25l-7-2z" fill={RED} /></M>
      <M by="right"><path d="M36 11l-7-3v25l7-2z" fill={RED} /></M>
    </>
  ),
  bare: (
    <>
      <M by="grow"><path d="M20 35V17M20 25l-9-9M20 20l8-10M14 19l-5 1M25 14l6 1" {...line(WOOD, 2.5)} /></M>
      <M by="drop" at={300}><path d="M28 24c4 0 5 2 5 4-3 1-5-1-5-4z" fill={GOLD} /></M>
    </>
  ),
  ladder: (
    <>
      <path d="M14 34V7M26 34V7" {...line(WOOD, 2.5)} />
      <M by="pop"><path d="M14 30h12" {...line(GOLD, 3)} /></M>
      <path d="M14 22h12M14 17h12" {...line(WOOD, 2)} />
      <M by="pop" at={350}><path d="M14 10h12" {...line(GOLD, 3)} /></M>
    </>
  ),
  thanks: (
    <>
      <M by="right">{tile(9, 9, <path d="M12 16h4" {...line(JADE)} />)}</M>
      <M by="rise" at={150}><path d="M9 27c7-4 9 1 13 0l8-4c3 0 3 3 0 5l-9 6H9z" fill="#e6bf98" /></M>
    </>
  ),
  threeSuits: (
    <>
      <M by="grow"><path d="M10 34V12l7 3-7 4" {...line(RED, 2.5)} fill={RED} /></M>
      <M by="grow" at={150}><path d="M19 34V6l8 3-8 4" {...line(SKY, 2.5)} fill={SKY} /></M>
      <M by="grow" at={300}><path d="M28 34V14l6 3-6 4" {...line(JADE, 2.5)} fill={JADE} /></M>
    </>
  ),
  // Rare.
  dragons: (
    <>
      <path d="M4 9c10 5 22 5 32 0" {...line(GOLD, 1.5)} />
      <M by="swing"><ellipse cx="10" cy="19" rx="4.5" ry="6" fill={RED} /><path d="M10 11v2M10 25v4" {...line(GOLD, 1.5)} /></M>
      <M by="swing" at={120}><ellipse cx="20" cy="21" rx="4.5" ry="6" fill={JADE} /><path d="M20 13v2M20 27v4" {...line(GOLD, 1.5)} /></M>
      <M by="swing" at={240}><ellipse cx="30" cy="19" rx="4.5" ry="6" fill={BONE} /><path d="M30 11v2M30 25v4" {...line(GOLD, 1.5)} /></M>
    </>
  ),
  stones: (
    <>
      <M by="drop"><ellipse cx="20" cy="30" rx="12" ry="4.5" fill="#8d9a94" /></M>
      <M by="drop" at={180}><ellipse cx="20" cy="22" rx="8.5" ry="4" fill="#aab5af" /></M>
      <M by="drop" at={360}><ellipse cx="20" cy="15" rx="5.5" ry="3.4" fill={BONE} /></M>
    </>
  ),
  oneSuit: (
    <>
      <M by="drop"><path d="M20 4c5 7 6 9 6 12a6 6 0 0 1-12 0c0-3 1-5 6-12z" fill={SKY} /></M>
      <M by="pop" at={350}><ellipse cx="20" cy="30" rx="13" ry="3.5" {...line(SKY)} /><ellipse cx="20" cy="30" rx="7" ry="1.8" {...line(BONE, 1.5)} /></M>
    </>
  ),
  bloom: (
    <>
      <M by="pop">{flower(20, 20, 4.5)}</M>
      <M by="pop" at={150}>{flower(10, 12, 2.5, BONE)}</M>
      <M by="pop" at={250}>{flower(30, 12, 2.5, RED)}</M>
      <M by="pop" at={350}>{flower(11, 30, 2.5, GOLD)}</M>
      <M by="pop" at={450}>{flower(30, 30, 2.5, BONE)}</M>
    </>
  ),
  twins: (
    <>
      <M by="right"><path d="M10 33c-6-9 9-11 3-21l5 2" {...line(JADE, 3.5)} /><circle cx="17" cy="11" r="2.5" fill={JADE} /></M>
      <M by="left"><path d="M30 33c6-9-9-11-3-21l-5 2" {...line(RED, 3.5)} /><circle cx="23" cy="11" r="2.5" fill={RED} /></M>
      <M by="pop" at={400}><circle cx="20" cy="6" r="3" fill={GOLD} /></M>
    </>
  ),
  chairs: (
    <>
      <path d="M8 12v20M8 23h9v9" {...line(WOOD, 2.5)} />
      <M by="swing" at={100}><path d="M23 12v20M23 23h9v9" {...line(GOLD, 2.5)} /></M>
      <M by="away" at={300}><circle cx="28" cy="14" r="3.5" fill={BONE} opacity="0.7" /></M>
    </>
  ),
  // Legendary.
  shrine: (
    <>
      <M by="rise"><path d="M10 33V17h20v16z" fill={WOOD} /><path d="M15 33V21h10v12z" fill={INK} /></M>
      <M by="drop" at={200}><path d="M6 18L20 8l14 10z" fill={RED} /></M>
      <M by="pop" at={500}><circle cx="17" cy="28" r="2" fill={GOLD} /><circle cx="23" cy="28" r="2" fill={GOLD} /></M>
    </>
  ),
  heavyHand: (
    <>
      <M by="stamp"><path d="M12 24V13a2.5 2.5 0 015 0v-2a2.5 2.5 0 015 0v2a2.5 2.5 0 015 0v11a7 7 0 01-7 7h-1a7 7 0 01-7-7z" fill={BONE} /></M>
      <M by="pop" at={300}><path d="M7 33h26M6 20l3 2M34 20l-3 2" {...line(GOLD)} /></M>
    </>
  ),
  crossing: (
    <>
      <M by="draw"><path pathLength={1} d="M5 29q4-4 8 0t8 0 8 0 6-1" {...line(SKY)} /></M>
      <M by="right" at={200}><path d="M9 23h22l-4 5H13z" fill={WOOD} /><path d="M20 22V9l8 11z" fill={BONE} /></M>
    </>
  ),
  abacus: (
    <>
      <path d="M9 9h22v22H9zM9 17h22M9 24h22" {...line(WOOD)} />
      <M by="left" at={150}><circle cx="14" cy="13" r="2.5" fill={RED} /><circle cx="19" cy="13" r="2.5" fill={RED} /></M>
      <M by="right" at={350}><circle cx="21" cy="20.5" r="2.5" fill={GOLD} /><circle cx="26" cy="20.5" r="2.5" fill={GOLD} /></M>
      <M by="left" at={550}><circle cx="14" cy="27.5" r="2.5" fill={JADE} /></M>
    </>
  ),
  goodName: (
    <>
      <M by="open"><path d="M9 12h22v14H9z" fill={RED} /><path d="M9 12h22v14H9z" {...line(GOLD)} /></M>
      <M by="stamp" at={300}><path d="M20 14l1.6 3.4 3.7.4-2.8 2.5.8 3.7-3.3-1.9-3.3 1.9.8-3.7-2.8-2.5 3.7-.4z" fill={GOLD} /></M>
      <M by="swing" at={100}><path d="M13 26v7M27 26v7" {...line(GOLD)} /></M>
    </>
  ),
  pearl: (
    <>
      <M by="draw"><path pathLength={1} d="M8 31c-8-20 26-28 26-8 0 11-16 12-17 3" {...line(JADE, 3)} /></M>
      <M by="pop" at={350}><circle cx="21" cy="21" r="6" fill={BONE} /><circle cx="19" cy="19" r="2" fill="#fff" /></M>
    </>
  ),
  moon: (
    <>
      <M by="rise"><circle cx="20" cy="15" r="8" fill="#f8eebd" /><circle cx="17" cy="13" r="1.6" fill="#dcc983" /></M>
      <path d="M4 26h32v8H4z" fill="#1d5b74" />
      <M by="draw" at={300}><path pathLength={1} d="M7 29c4-3 8 3 13 0s9 3 13 0" {...line("#f8eebd")} /></M>
    </>
  ),
  throne: (
    <>
      <M by="grow"><path d="M12 32V11l4 3 4-7 4 7 4-3v21z" fill={GOLD} /><path d="M15 32V21h10v11z" fill={RED} /></M>
      <M by="pop" at={400}><path d="M7 27h7M26 27h7" {...line(GOLD, 3)} /></M>
    </>
  ),
  grace: (
    <>
      <M by="swing"><path d="M20 9v4M9 14h22" {...line(GOLD)} /><path d="M5 22l4-8 4 8zM27 22l4-8 4 8z" fill={BONE} /></M>
      <M by="rise" at={200}><path d="M20 13v18M13 32h14" {...line(GOLD, 3)} /></M>
      <M by="pop" at={500}>{gem(31, 25, 3, JADE)}</M>
    </>
  ),
  mountain: (
    <>
      <M by="rise"><path d="M3 33l12-21 7 12 5-8 10 17z" fill={JADE} /><path d="M15 12l4 7-4 2-4-2z" fill={BONE} /></M>
      <M by="right" at={250}><path d="M22 11h9M26 8h7" {...line(BONE)} /></M>
    </>
  ),
};

/** A perk's or an upgrade's own small picture. It moves once, when it appears; what it stands for is always said beside it. */
export function Emblem({ id, delay = 0, className = "" }: { id: EmblemId; delay?: number; className?: string }) {
  return (
    <svg className={`emblem ${className}`} viewBox="0 0 40 40" aria-hidden data-emblem={id} style={{ "--delay": `${delay}ms` } as CSSProperties}>
      <circle cx="20" cy="20" r="20" fill="#0f2e24" />
      {PICTURES[id]}
      <circle cx="20" cy="20" r="19" fill="none" stroke={GOLD} strokeWidth="1.5" />
    </svg>
  );
}

/** The upgrade behind a line of the faan breakdown, if one is. */
export function upgradeOf(key: string): UpgradeId | null {
  const id = key.replace(/^upgrade:/, "");
  return id !== key && id in UPGRADES ? (id as UpgradeId) : null;
}

/** The picture for a line of the faan breakdown that the shop's upgrades put there, by themselves or together. */
export const emblemOf = (key: string): EmblemId | null => (key.startsWith("synergy:") ? "synergy" : upgradeOf(key));

/** When this row of the breakdown is counted, from the result coming up. The sound of an upgrade goes by this too. */
export const paysAt = (row: number) => 300 + row * 260;

/** Its picture at the head of that line, which lights up behind it as it pays: one after another down the list. */
export function LineEmblem({ pattern, row }: { pattern: string; row: number }) {
  const id = emblemOf(pattern);
  if (!id) return null;
  const at = paysAt(row);
  return (
    <>
      <span className="pays" style={{ "--at": `${at}ms` } as CSSProperties} aria-hidden />
      <Emblem id={id} delay={at} className="emblem--line" />
    </>
  );
}
