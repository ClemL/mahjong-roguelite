/** What the figures are built from: limbs, hands, cloth and the things they hold. */

/** A repeating motif, printed on cloth. The caller has clipped to the cloth. */
function cloth(kind, color, step = 84) {
  if (S.mini) return;
  g.strokeStyle = g.fillStyle = S.paint(color); g.lineWidth = 4; g.lineCap = "round";
  for (let row = 0, y = 200; y < 1240; y += step * 0.72, row++) for (let x = 40 + (row % 2) * step * 0.5; x < 1000; x += step) {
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

const cord = (pts, w, c) => { const l = curve(pts, false); pen(l, () => w + 7 * S.line, S.ink); pen(l, () => w, S.paint(c)); if (!S.mini) for (let i = 4; i < l.length - 3; i += 5) { g.strokeStyle = S.ink; g.lineWidth = 2; g.beginPath(); g.moveTo(l[i][0] - w * 0.4, l[i][1] - w * 0.3); g.lineTo(l[i][0] + w * 0.4, l[i][1] + w * 0.3); g.stroke(); } };
const bead = (x, y, r, c) => { part(oval(x, y, r, r), c, { depth: r * 0.5, line: 5, feather: 0 }); g.fillStyle = alpha("#ffffff", 0.7); g.beginPath(); g.arc(...on(x + r * 0.35, y - r * 0.4), r * 0.18, 0, 7); g.fill(); };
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

/**
 * A limb: a line through its joints, with a width at each, swelling between
 * them. An arm, a leg, a finger, a sleeve, a tail or a whole snake.
 */
function limbOf(joints, widths, o = {}) {
  const turned = W; W = null;
  const l = curve(joints, false), n = normals(l, false), m = widths.length - 1;
  W = turned;
  const w = (i) => { const t = (i / (l.length - 1)) * m, k = Math.min(m - 1, Math.floor(t)), f = t - k, e = f * f * (3 - 2 * f); return (widths[k] + (widths[k + 1] - widths[k]) * e) / 2; };
  const side = (d) => l.map(([x, y], i) => [x + n[i][0] * w(i) * d, y + n[i][1] * w(i) * d]);
  const cap = (i, back) => { if ((o.open && !back) || w(i) < 3) return []; const a = Math.atan2(n[i][1], n[i][0]) + (back ? Math.PI : 0), r = w(i); return Array.from({ length: 7 }, (_, k) => { const t = a + ((k + 1) * Math.PI) / 8; return [l[i][0] + r * Math.cos(t), l[i][1] + r * Math.sin(t)]; }); };
  const end = l.length - 1;
  return [...side(1), ...cap(end, false), ...side(-1).reverse(), ...cap(0, true)];
}
const limb = (joints, widths, color, o = {}) => part(limbOf(joints, widths, o), color, { raw: true, depth: Math.max(...widths) * 0.3, ...o });
/** A sleeve, open at the wrist, with the dark of its inside showing. */
function sleeve(joints, widths, color, lining, o = {}) {
  limb(joints, widths, color, { open: true, ...o });
  const [a, b] = joints.slice(-2), w = widths[widths.length - 1] / 2, r = Math.atan2(b[1] - a[1], b[0] - a[0]);
  part(oval(b[0], b[1], w * 0.42, w * 1.04, r), lining, { depth: w * 0.3, line: 7, black: 0.9 });
}
/** Muscle and cloth, said with a line that dies away. */
const cuts = (w, ...ls) => ls.forEach((l) => line(l, w, { tail: true }));

/**
 * A hand, its wrist at (0, 0), pointing up the page. `held` is drawn between
 * the palm and the fingers.
 */
function hand(x, y, s, r, how, skin, o = {}) {
  const digit = (j, w, claw = true) => {
    limb(j, [w, w * 1.05, w * 0.82], skin, { line: 6, feather: 0, depth: 10 });
    if (o.claws && claw) { const [a, b] = j.slice(-2), t = Math.atan2(b[1] - a[1], b[0] - a[0]) + Math.PI / 2; part(lock(b[0], b[1], w * 0.62, w * 1.5, t, 0.22), o.claws, { depth: 6, line: 5, feather: 0 }); }
  };
  at(x, y, s, r, () => {
    const palm = (k = 1) => part([[-40, 14], [-58, -44], [-60 * k, -112], [-20, -130], [34, -128], [62 * k, -104], [56, -40], [38, 14]], skin, { depth: 24, line: 8 });
    if (how === "open") {
      digit([[-42, -100], [-86, -146], [-116, -186]], 45); digit([[-18, -116], [-34, -178], [-46, -228]], 48); digit([[18, -116], [28, -178], [32, -226]], 48); digit([[46, -100], [80, -146], [104, -184]], 43);
      palm(); digit([[36, -34], [94, -58], [138, -96]], 48); if (o.pads) { part([[-30, -60], [-2, -88], [30, -62], [26, -26], [0, -16], [-26, -26]], o.pads, { depth: 12, line: 6 }); for (const [a, b] of [[-88, -150], [-36, -186], [28, -184], [84, -152]]) part(oval(a, b, 15, 21, a * 0.005), o.pads, { depth: 6, line: 5, feather: 0 }); } else cuts(6, [[-34, -96], [4, -84], [40, -96]], [[36, -78], [10, -44], [6, 0]]);
      o.held?.();
    } else if (how === "point") {
      digit([[-40, -96], [-56, -170], [-62, -250]], 46); palm();
      for (const [a, b] of [[-8, -124], [26, -120], [54, -104]]) digit([[a, b], [a + 6, b - 34], [a - 2, b + 22]], 36, false);
      digit([[-50, -20], [-20, -58], [34, -74]], 36, false);
    } else if (how === "pinch") {
      digit([[14, -108], [36, -168], [62, -214]], 42); digit([[42, -96], [88, -140], [128, -172]], 39); digit([[-10, -112], [-6, -180], [-18, -236]], 43);
      palm(0.9); o.held?.();
      digit([[-38, -98], [-84, -140], [-88, -196]], 43); digit([[-40, -24], [-100, -64], [-112, -132]], 45);
    } else if (how === "fist") {
      palm(1.1); o.held?.();
      for (const [a, b, w] of [[-46, -96, 40], [-14, -106, 42], [20, -104, 42], [50, -92, 38]]) limb([[a, b - 26], [a - 1, b + 10], [a + 2, b + 40]], [w, w * 1.05, w * 0.9], skin, { line: 7, feather: 0, depth: 14 });
      digit([[62, -20], [40, -44], [-14, -40]], 42, false);
    } else {
      // A grip, seen from the front: whatever is held stands up out of it.
      palm(); o.held?.();
      for (const [a, b] of [[-44, -72], [-14, -84], [18, -84], [48, -72]]) digit([[a + 4, b + 34], [a - 2, b], [a, b - 36]], 36);
      digit([[52, -10], [78, -64], [48, -116]], 38, false);
    }
    if (o.cuff) { part([[-58, -6], [-66, 40], [0, 58], [66, 40], [58, -6], [0, 8]], o.cuff, { depth: 14, line: 8 }); }
  }, o.flip);
}
/** A straight thing through two points: a staff, a spear, a handle. */
const pole = (x0, y0, x1, y1, w, c, o = {}) => limb([[x0, y0], [x1, y1]], [w, w], c, { depth: w * 0.4, line: 8, ...o });
/** Smoke, steam and cloud: a coil that thins as it goes. */
const smoke = (pts, w, c) => limb(pts, [w * 0.2, w, w * 0.7, w * 0.45, 2], c, { depth: w * 0.3, black: 0.15, feather: 0, line: 6 });
const puff = (x, y, r, c, n = 7) => part(Array.from({ length: n * 2 }, (_, i) => { const a = (i / (n * 2)) * 6.283, k = i % 2 ? 1.12 : 0.86; return [x + r * k * Math.cos(a) * 1.35, y + r * k * Math.sin(a) * 0.72, i % 2 ? 0 : 1]; }), c, { depth: r * 0.34, black: 0.25, feather: 0.4 });
