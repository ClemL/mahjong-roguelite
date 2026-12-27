/** What they wear and hold. Canvas space: the neck at (500, 660), shoulders at 800, cut off at 1200. */

/** A repeating motif, printed on cloth. The caller has clipped to the cloth. */
function cloth(kind, color, step = 84) {
  if (S.mini) return;
  g.strokeStyle = g.fillStyle = S.paint(color); g.lineWidth = 4; g.lineCap = "round";
  for (let row = 0, y = 640; y < 1240; y += step * 0.72, row++) for (let x = 40 + (row % 2) * step * 0.5; x < 1000; x += step) {
    g.beginPath();
    if (kind === "coin") { g.arc(x, y, step * 0.24, 0, 7); g.stroke(); g.strokeRect(x - step * 0.07, y - step * 0.07, step * 0.14, step * 0.14); }
    if (kind === "wave") for (const r of [0.48, 0.32, 0.16]) { g.beginPath(); g.arc(x, y, step * r, Math.PI, 0); g.stroke(); }
    if (kind === "cloud") { g.arc(x - 12, y, 11, 1.6, 4.9); g.arc(x + 4, y - 8, 14, 3.4, 6.2); g.arc(x + 20, y, 10, 4.6, 1.5); g.closePath(); g.stroke(); }
    if (kind === "scale") { g.arc(x, y, step * 0.5, 0.15, Math.PI - 0.15); g.stroke(); }
    if (kind === "flower") for (let i = 0; i < 5; i++) { const a = (i / 5) * 6.283 - 1.57; g.beginPath(); g.arc(x + 11 * Math.cos(a), y + 11 * Math.sin(a), 7.5, 0, 7); g.fill(); }
    if (kind === "leaf") { g.ellipse(x, y, 7, 24, 0.7, 0, 7); g.fill(); }
    if (kind === "dot") { g.arc(x, y, 8, 0, 7); g.fill(); }
  }
}
const folds = (...ls) => ls.forEach((l) => line(l, 7, { tail: true }));

/** A wrapped robe, its bands crossing at the chest. */
function robe(c, band, o = {}) {
  const w = o.wide ?? 0, t = o.drop ?? 0;
  part([[360, 690 + t], [270 - w, 740 + t], [160 - w, 800 + t], [92 - w, 930], [40 - w, 1210, 1], [960 + w, 1210, 1], [908 + w, 930], [840 + w, 800 + t], [730 + w, 740 + t], [640, 690 + t]], c, { depth: 64, black: 0.55, line: 9, on: () => o.print && cloth(o.print, o.printColor) });
  // Sleeves: the arm's line, and the cloth hanging from it.
  folds([[214 - w, 850 + t], [250 - w, 980], [236, 1200]], [[788 + w, 850 + t], [752 + w, 980], [768, 1200]], [[180 - w, 900], [160 - w, 1010], [168, 1130]], [[330, 1010], [350, 1100], [340, 1190]], [[690, 990], [668, 1090], [686, 1190]]);
  if (o.under) part([[400, 670], [500, 910], [600, 670]], o.under, { depth: 20 });
  part([[618, 640, 1], [668, 690], [600, 850], [440, 1050], [330, 1210, 1], [236, 1210, 1], [372, 1000], [530, 820], [590, 700]], band, { depth: 18, line: 7 });
  part([[382, 640, 1], [332, 690], [400, 850], [560, 1050], [668, 1210, 1], [766, 1210, 1], [630, 1000], [470, 820], [410, 700]], band, { depth: 18, line: 7 });
  line([[366, 700], [436, 850], [600, 1056], [700, 1190]], 4, { color: o.piping ?? c });
  line([[640, 706], [596, 806], [530, 890]], 4, { color: o.piping ?? c });
}
/** Lamellar plates over the shoulder, each row lapping the last. */
function pauldron(side, c, trim, o = {}) {
  const f = (pts) => (side < 0 ? pts : mirror(pts, 500));
  const y = o.y ?? 0;
  for (let i = 3; i >= 0; i--) {
    const d = i * 58, x = i * 20;
    part(f([[356, 716 + d + y], [250, 720 + d + y], [140 - x, 790 + d + y], [70 - x, 880 + d + y, 1], [84 - x, 940 + d + y, 1], [190 - x, 880 + d + y], [300, 832 + d + y], [372, 826 + d + y, 1]]), i % 2 ? mix(c, "#000000", 0.18) : c, { depth: 20, black: 0.6, line: 8 });
    line(f([[84 - x, 922 + d + y], [190 - x, 862 + d + y], [300, 814 + d + y], [368, 808 + d + y]]), 6, { color: trim });
    if (!S.mini) for (let k = 0; k < 5; k++) { const [[bx, by]] = f([[126 - x + k * 52, 868 + d + y - k * 17 + (k > 3 ? 8 : 0)]]); g.fillStyle = S.paint(trim); g.beginPath(); g.arc(bx, by, 6, 0, 7); g.fill(); }
  }
}
/** A cuirass with a mirror plate. */
function cuirass(c, trim, o = {}) {
  part([[350, 700], [250, 780], [226, 960], [250, 1210, 1], [750, 1210, 1], [774, 960], [750, 780], [650, 700], [500, 760]], c, { depth: 50, black: 0.6, line: 9, on: () => cloth(o.print ?? "scale", o.printColor ?? trim, 70) });
  part([[352, 690], [330, 740], [420, 830], [500, 850], [580, 830], [670, 740], [648, 690], [500, 780]], trim, { depth: 16 });
  part(oval(500, 985, 98, 98), trim, { depth: 16 });
  part(oval(500, 985, 72, 72), mix(c, "#ffffff", 0.16), { depth: 26 });
}
const cord = (pts, w, c) => { const l = curve(pts, false); pen(l, () => w + 7 * S.line, S.ink); pen(l, () => w, S.paint(c)); if (!S.mini) for (let i = 4; i < l.length - 3; i += 5) { g.strokeStyle = S.ink; g.lineWidth = 2; g.beginPath(); g.moveTo(l[i][0] - w * 0.4, l[i][1] - w * 0.3); g.lineTo(l[i][0] + w * 0.4, l[i][1] + w * 0.3); g.stroke(); } };
const bead = (x, y, r, c) => { part(oval(x, y, r, r), c, { depth: r * 0.5, line: 5, feather: 0 }); g.fillStyle = alpha("#ffffff", 0.7); g.beginPath(); g.arc(x + r * 0.35, y - r * 0.4, r * 0.18, 0, 7); g.fill(); };
const coin = (x, y, r, c = "#e8b640") => { part(oval(x, y, r, r), c, { depth: 8, line: 6, feather: 0 }); g.strokeStyle = S.ink; g.lineWidth = 3; g.beginPath(); g.arc(x, y, r * 0.76, 0, 7); g.stroke(); g.fillStyle = S.pool; g.fillRect(x - r * 0.26, y - r * 0.26, r * 0.52, r * 0.52); };
const tassel = (x, y, len, c) => { part([[x - 9, y], [x - 16, y + len * 0.4], [x - 20, y + len, 1], [x - 6, y + len * 0.94], [x + 4, y + len * 1.03, 1], [x + 20, y + len * 0.95, 1], [x + 15, y + len * 0.4], [x + 9, y]], c, { depth: 10, line: 5 }); bead(x, y - 4, 14, "#e8b640"); };

/** A mahjong tile, face on: ivory over a coloured back. */
function tile(pip) {
  part([[-46, -66, 1], [58, -66, 1], [58, 76, 1], [-46, 76, 1]], "#2f8f63", { depth: 10, line: 7 });
  part([[-58, -72, 1], [46, -72, 1], [46, 68, 1], [-58, 68, 1]], "#f8efd8", { depth: 9, line: 6, black: 0 });
  const dot = (x, y, r, c) => { g.fillStyle = S.paint(c); g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.fillStyle = S.paint("#f8efd8"); g.beginPath(); g.arc(x, y, r * 0.62, 0, 7); g.fill(); g.fillStyle = S.paint(c); g.beginPath(); g.arc(x, y, r * 0.32, 0, 7); g.fill(); };
  if (pip === 1) dot(-6, -2, 34, "#c22a2a");
  else if (pip === 3) { dot(-32, -42, 15, "#27569b"); dot(-6, -2, 15, "#c22a2a"); dot(20, 38, 15, "#2f8f63"); }
  else if (pip === "red") { g.strokeStyle = S.paint("#c22a2a"); g.lineWidth = 9; g.lineCap = "round"; g.strokeRect(-32, -26, 52, 34); g.beginPath(); g.moveTo(-6, -52); g.lineTo(-6, 48); g.stroke(); }
  else for (const y of [-36, 32]) for (const x of [-32, -6, 20]) { g.strokeStyle = S.paint(x === -6 ? "#c22a2a" : "#2f8f63"); g.lineWidth = 11; g.lineCap = "round"; g.beginPath(); g.moveTo(x, y - 18); g.lineTo(x, y + 18); g.stroke(); }
}
/** A hand coming out of a cuff, holding something up between thumb and fingers. */
function hand(x, y, s, r, skin, cuff, held, o = {}) {
  at(x, y, s, r, () => {
    part([[-86, 120], [-118, 330, 1], [112, 330, 1], [84, 120], [0, 100]], cuff, { depth: 30, line: 9 });
    part([[-92, 96], [-98, 142], [0, 160], [96, 142], [90, 96], [0, 112]], o.trim ?? "#e8b640", { depth: 12 });
    part([[-66, 20], [-74, 110], [70, 110], [78, 10], [40, -30], [-30, -30]], skin, { depth: 22 });
    at(-4, -78, 1.05, 0.06, held);
    for (let i = 0; i < 4; i++) {
      const fx = -60 + i * 38, fy = 4 - (i === 1 || i === 2 ? 12 : 0);
      part([[fx - 19, fy + 44], [fx - 20, fy], [fx - 12, fy - 26], [fx + 8, fy - 28], [fx + 18, fy - 4], [fx + 18, fy + 44], [fx, fy + 58]], skin, { depth: 12, line: 6, feather: 0 });
      if (o.claws) part([[fx - 9, fy - 20], [fx - 5, fy - 52, 1], [fx + 9, fy - 20]], o.claws, { depth: 6, line: 5, feather: 0 });
    }
    part([[52, 74], [78, 30], [74, -20], [54, -44], [36, -30], [42, 10], [24, 56]], skin, { depth: 12, line: 6 });
  });
}
/** A folding fan, open, from its pivot. */
function fan(x, y, s, r, c, rib, print) {
  at(x, y, s, r, () => {
    const arc = (rad, a0, a1, n) => Array.from({ length: n }, (_, i) => { const a = a0 + ((a1 - a0) * i) / (n - 1); return [rad * Math.cos(a), rad * Math.sin(a)]; });
    const A = -2.75, B = -0.4, n = 15;
    for (let i = 0; i < 9; i++) { const a = A + ((B - A) * i) / 8; part([[-6, 0], [150 * Math.cos(a) - 5, 150 * Math.sin(a)], [150 * Math.cos(a) + 5, 150 * Math.sin(a)], [6, 0]], rib, { depth: 4, line: 4, flat: true }); }
    const edge = Array.from({ length: n * 2 - 1 }, (_, i) => { const a = A + ((B - A) * i) / (n * 2 - 2), k = i % 2 ? 338 : 350; return [k * Math.cos(a), k * Math.sin(a), 1]; });
    part([...edge, ...arc(140, B, A, 14)], c, { depth: 18, line: 7, on: () => {
      print?.();
      edge.forEach(([px, py], i) => { if (!(i % 2)) return; g.strokeStyle = alpha(S.poolHex, 0.42); g.lineWidth = 5; g.beginPath(); g.moveTo(px * 0.4, py * 0.4); g.lineTo(px, py); g.stroke(); });
    } });
  });
}
