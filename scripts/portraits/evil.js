/**
 * The evil versions. Each is a rebuild of the same twelve figures: how the arm
 * and hand are made, what has happened to the face, what stands behind, and
 * darker pigments all round. Six are drawn to choose from and none is in the
 * game: `render.mjs --sheet out.png --styles demon` shows one.
 */

/** Where, on each figure, a back rig stands and a chest opens; `side` is the half of the face turned to us. */
const SPOTS = {
  rat: { back: [560, 470], chest: [610, 800] }, ox: { back: [500, 470], chest: [510, 600] }, tiger: { back: [600, 560], chest: [600, 790] },
  rabbit: { back: [500, 640], chest: null }, dragon: { back: [600, 640], chest: [600, 900] }, snake: { back: [500, 640], chest: [500, 720] },
  horse: { back: [580, 600], chest: [560, 850], side: -1 }, goat: { back: [480, 620], chest: [470, 800] }, monkey: { back: [500, 560], chest: [510, 790] },
  rooster: { back: [560, 560], chest: [560, 850] }, dog: { back: [500, 640], chest: [500, 740] }, pig: { back: [540, 640], chest: [540, 860] },
};

/** Light that spills: the same line laid down wide and faint, then narrow and white. */
function glow(pts, w, c, closed) {
  const p = pathOf(curve(pts, closed)); if (closed) p.closePath();
  g.save(); g.lineCap = g.lineJoin = "round";
  for (const [k, a] of [[5, 0.1], [3, 0.2], [1.7, 0.5], [1, 1]]) { g.strokeStyle = alpha(c, a); g.lineWidth = w * k; g.stroke(p); }
  g.strokeStyle = mix(c, "#ffffff", 0.75); g.lineWidth = w * 0.4; g.stroke(p); g.restore();
}
function spill(x, y, r, c, a = 0.7) {
  if (W) [x, y] = W([x, y]);
  const f = g.createRadialGradient(x, y, 0, x, y, r); f.addColorStop(0, alpha(c, a)); f.addColorStop(0.35, alpha(c, a * 0.45)); f.addColorStop(1, alpha(c, 0));
  g.save(); g.globalCompositeOperation = "lighter"; g.fillStyle = f; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.restore();
}
/** Over what is there already, and nowhere else. */
function onto(draw) { layer(draw, null, "source-atop"); }
/** A burning eye with no pupil, or a lens where the eye was. */
function ember(x, y, w, h, side, c, tilt = 0.42) {
  at(...(W ? W([x, y]) : [x, y]).slice(0, 2), 1, 0, () => { const was = W; W = null;
    at(0, 0, 1, -tilt * side, () => {
      part([[-w * 1.35, 0, 1], [-w * 0.4, -h * 1.7], [w * 1.2, -h * 1.0], [w * 1.4, h * 0.3, 1], [w * 0.2, h * 1.5], [-w * 0.8, h * 1.0]], S.poolHex, { flat: true, line: 0 });
      part([[-w, h * 0.1, 1], [-w * 0.2, -h * 0.62], [w, -h * 0.3, 1], [w * 0.4, h * 0.66], [-w * 0.4, h * 0.6]], c, { flat: true, line: 0 });
      part([[-w * 0.62, h * 0.1, 1], [-w * 0.1, -h * 0.3], [w * 0.66, -h * 0.12, 1], [w * 0.2, h * 0.34]], "#fffbe6", { flat: true, line: 0 });
    });
    spill(0, 0, w * 2.3, c, 0.6); W = was; });
}
function lens(x, y, r, c, metal) {
  part(oval(x, y, r * 1.5, r * 1.5), metal, { depth: r * 0.4, line: 8, feather: 0 });
  for (let i = 0; i < 6; i++) { const a = i * 1.047 + 0.3; bead(x + r * 1.24 * Math.cos(a), y + r * 1.24 * Math.sin(a), r * 0.12, "#0c0a10"); }
  part(oval(x, y, r, r), "#0a070d", { flat: true, line: 6 }); part(oval(x, y, r * 0.66, r * 0.66), c, { flat: true, line: 0 }); part(oval(x - r * 0.1, y - r * 0.1, r * 0.3, r * 0.3), "#fffbe6", { flat: true, line: 0 });
  spill(x, y, r * 3, c, 0.6);
}
const bolt = (x, y, r = 10) => bead(x, y, r, "#8d8f98");
/** Points along and across a bone, for hanging machinery on it. */
const frame = (a, b) => { const r = angle(a, b), l = Math.hypot(b[0] - a[0], b[1] - a[1]); return { r, l, q: (t, u) => [a[0] + Math.cos(r) * l * t - Math.sin(r) * u, a[1] + Math.sin(r) * l * t + Math.cos(r) * u] }; };
const plate = (f, t0, t1, w0, w1, c, o = {}) => part([[...f.q(t0, -w0 / 2), 1], [...f.q((t0 + t1) / 2, -(w0 + w1) * 0.27)], [...f.q(t1, -w1 / 2), 1], [...f.q(t1, w1 / 2), 1], [...f.q((t0 + t1) / 2, (w0 + w1) * 0.27)], [...f.q(t0, w0 / 2), 1]], c, { depth: w0 * 0.28, line: 9, ...o });
/** Every built arm ends the same way: this animal's own hand, at the wrist. */
function finishArm(sign, B, C, o, w) {
  const H = HANDS[sign], metal = S.paint, was = o.held;
  // The hand is metal, but what it holds is darkened with everything else.
  if (was) o = { ...o, held: () => { S.paint = S.evil.print.paint; was(); S.paint = metal; } };
  at(C[0], C[1], o.size ?? (w[2] * 1.5) / H.palm[0], o.r ?? angle(B, C) + Math.PI / 2, () => handOf(sign, o.hand, o), o.flip);
}
/** What is left of the sleeve or the coat, torn off at the shoulder. */
function torn(A, B, w, c) {
  const f = frame(A, B), k = Math.min(0.5, (w * 0.62) / f.l), pts = [f.q(-0.24, 0), f.q(-0.1, -w * 0.56), f.q(k * 0.5, -w * 0.62)];
  for (let i = 0; i < 7; i++) { const u = -w * 0.62 + (i / 6) * w * 1.24; pts.push([...f.q(i % 2 ? k * 0.72 : k * 1.25, u), 1]); }
  pts.push(f.q(k * 0.4, w * 0.62), f.q(-0.1, w * 0.52)); part(pts, c, { depth: w * 0.22, line: 9 });
}
const widths = (o) => o.w ?? [120, 92, 66];
/** The half of the face from beside the eye outwards, brow to jaw. */
const half = (x, y, m, k = 1) => [[x - 58 * m, y - 300, 1], [x - 30 * m, y - 120, 1], [x - 66 * m, y - 52, 1], [x - 58 * m, y + 40, 1], [x - 12 * m, y + 78, 1], [x + 8 * m, y + 190 * k, 1], [x + 46 * m, y + 320, 1], [x + 420 * m, y + 320, 1], [x + 420 * m, y - 300, 1]];

/** A hoof is mostly claw: in a lit colour it would be a lamp. */
const HOOVES = ["hoof", "horseshoe", "trotter", "cloven"];
const EVIL = {
  // CYBORG. Boilerplate, rivets and a fire inside.
  iron: {
    hoof: "#8a5a3a",
    lights: { acc: "#ff7a1a", rim: "#ff5a14", shade: "#160a10" },
    print: { paint: (c) => mix(mix(c, "#1c1416", 0.52), "#5a2410", 0.14) },
    hand: { color: "#4b464c", back: "#3a363c", claw: "#a89a8a", tuft: null, stripes: false, scutes: null, scales: false, pads: "#ff7a1a", knuckles: true, mitten: false },
    arm(sign, A, B, C, o) {
      const w = widths(o), u = frame(A, B), f = frame(B, C), M = "#6a6068", D = "#3e3840";
      const raw = S.paint; S.paint = (c) => c;
      for (const s of [-1, 1]) limb([u.q(0.3, s * w[1] * 0.34), f.q(0.45, s * w[1] * 0.36)], [w[1] * 0.2, w[1] * 0.16], "#8a4a2a", { depth: 6, line: 7 });
      plate(u, 0, 0.8, w[0] * 0.92, w[1] * 0.98, M, { on: () => glow([u.q(0.2, w[0] * 0.1), u.q(0.72, w[1] * 0.06)], 9, "#ff7a1a") });
      plate(f, 0.12, 0.98, w[1] * 1.12, w[2] * 1.12, D, { on: () => { for (const t of [0.34, 0.5, 0.66]) glow([f.q(t, -w[2] * 0.3), f.q(t, w[2] * 0.3)], 8, "#ff7a1a"); } });
      for (const t of [0.2, 0.9]) for (const s of [-1, 1]) bolt(...f.q(t, s * w[2] * 0.36), 8);
      part(oval(...B, w[1] * 0.56, w[1] * 0.56), M, { depth: 18, line: 10 }); part(oval(...B, w[1] * 0.3, w[1] * 0.3), "#1a1216", { depth: 8, line: 6 }); spill(...B, w[1] * 0.7, "#ff7a1a", 0.6);
      part(oval(...A, w[0] * 0.66, w[0] * 0.6), M, { depth: w[0] * 0.24, line: 11, on: () => line([[A[0] - w[0] * 0.5, A[1] + w[0] * 0.24], [A[0], A[1] + w[0] * 0.38], [A[0] + w[0] * 0.5, A[1] + w[0] * 0.24]], 9) });
      for (let i = 0; i < 5; i++) { const a = Math.PI * (1.1 + i * 0.2); bolt(A[0] + w[0] * 0.48 * Math.cos(a), A[1] + w[0] * 0.44 * Math.sin(a), 9); }
      finishArm(sign, B, C, o, w); S.paint = raw;
    },
    eye(x, y, w, h, side) { ember(x, y, w, h, side, "#ff8a1a"); return true; },
    face(x, y, w, h, s, m) {
      const raw = S.paint; S.paint = (c) => c;
      onto(() => { part(half(x, y, m), "#625860", { depth: 30, line: 11, on: () => { line([[x + 70 * m, y - 260], [x + 90 * m, y - 80], [x + 80 * m, y + 60], [x + 100 * m, y + 240]], 8); for (const k of [0, 1, 2]) glow([[x + 24 * m, y + 104 + k * 26], [x + 92 * m, y + 90 + k * 26]], 8, "#ff7a1a"); } }); });
      onto(() => { for (const [a, b] of [[-14, -110], [30, -150], [-34, 54], [22, 180]]) bolt(x + a * m, y + b, 9); }); lens(x, y, 40, "#ff8a1a", "#8a8088"); S.paint = raw;
    },
    back(x, y) {
      const raw = S.paint; S.paint = (c) => c;
      for (const [dx, h, r] of [[-250, 330, -0.3], [-130, 410, -0.12], [140, 420, 0.12], [260, 340, 0.3]]) at(x + dx, y + 120, 1, r, () => { part(wisp(0, -h - 20, 74, 210, 0.2, 0.4), "#2c2426", { depth: 16, line: 8 }); part([[-42, 0, 1], [-38, -h, 1], [38, -h, 1], [42, 0, 1]], "#4a4248", { depth: 24, line: 11 }); part([[-54, -h + 10, 1], [-54, -h - 34, 1], [54, -h - 34, 1], [54, -h + 10, 1]], "#7a4a34", { depth: 16, line: 10 }); part(oval(0, -h - 34, 46, 13), "#ff8a1a", { flat: true, line: 7 }); spill(0, -h - 40, 110, "#ff7a1a", 0.7); });
      S.paint = raw;
    },
    chest(x, y) { const raw = S.paint; S.paint = (c) => c; part(oval(x, y, 88, 88), "#5a5056", { depth: 20, line: 11 }); part(oval(x, y, 62, 62), "#ff6a10", { flat: true, line: 9, on: () => { spill(x, y + 20, 60, "#ffe08a", 1); for (let i = -2; i < 3; i++) line([[x + i * 24, y - 64], [x + i * 24, y + 64]], 11); } }); for (let i = 0; i < 8; i++) bolt(x + 75 * Math.cos(i * 0.785), y + 75 * Math.sin(i * 0.785), 8); spill(x, y, 170, "#ff6a10", 0.5); S.paint = raw; },
  },

  // CYBORG. A matt black chassis with the current showing.
  neon: {
    hoof: "#1b5f86",
    lights: { acc: "#19e6ff", rim: "#ff2bd0", shade: "#0a0a2c" },
    print: { paint: (c) => mix(mix(c, "#12122a", 0.62), "#3a1a6a", 0.12) },
    hand: { color: "#23233c", back: "#1a1a2e", claw: "#19e6ff", tuft: null, stripes: false, scutes: "#19e6ff", scales: false, pads: "#19e6ff", mitten: false },
    arm(sign, A, B, C, o) {
      const w = widths(o), u = frame(A, B), f = frame(B, C), raw = S.paint; torn(A, B, w[0] * 0.98, o.sleeve?.color ?? o.skin ?? HANDS[sign].back ?? HANDS[sign].color); S.paint = (c) => c;
      plate(u, 0.34, 0.86, w[0] * 0.66, w[1] * 0.8, "#26263f", { on: () => glow([u.q(0.36, 0), u.q(0.56, 0), u.q(0.66, w[1] * 0.2), u.q(0.86, w[1] * 0.2)], 7, "#19e6ff") });
      part([[...f.q(0.02, -w[1] * 0.42), 1], [...f.q(0.4, -w[1] * 0.62), 1], [...f.q(0.98, -w[2] * 0.42), 1], [...f.q(0.98, w[2] * 0.42), 1], [...f.q(0.4, w[1] * 0.5), 1], [...f.q(0.02, w[1] * 0.4), 1]], "#1d1d33", { depth: 20, line: 9, on: () => { glow([f.q(0.08, -w[1] * 0.1), f.q(0.42, -w[1] * 0.3), f.q(0.96, -w[2] * 0.2)], 7, "#ff2bd0"); glow([f.q(0.1, w[1] * 0.16), f.q(0.5, w[1] * 0.2), f.q(0.96, w[2] * 0.16)], 5, "#19e6ff"); } });
      part(oval(...B, w[1] * 0.42, w[1] * 0.42), "#12121f", { depth: 10, line: 8 }); glow(oval(...B, w[1] * 0.25, w[1] * 0.25), 7, "#19e6ff", true);
      finishArm(sign, B, C, o, w); S.paint = raw;
    },
    eye: () => true, // behind the visor
    face(x, y, w, h, s, m, all) {
      const raw = S.paint; S.paint = (c) => c; const far = all.length > 1 ? all[0] : [x - 90 * m, y];
      onto(() => part(half(x + 34 * m, y, m), "#20203a", { depth: 24, line: 9, on: () => { glow([[x + 70 * m, y - 280], [x + 60 * m, y - 130], [x + 110 * m, y - 80], [x + 110 * m, y + 60], [x + 60 * m, y + 110], [x + 76 * m, y + 260]], 7, "#ff2bd0"); glow([[x + 110 * m, y - 10], [x + 170 * m, y - 10], [x + 200 * m, y - 60]], 5, "#19e6ff"); } }));
      // One band of light where the eyes were.
      const e = Math.min(far[0], x) - 54, k = Math.max(far[0], x) + 60;
      part([[e, y - 40, 1], [(e + k) / 2, y - 30], [k, y - 46, 1], [k + 8, y + 22, 1], [(e + k) / 2, y + 34], [e + 4, y + 20, 1]], "#0b0b18", { depth: 10, line: 10, feather: 0 });
      glow([[e + 22, y - 8], [(e + k) / 2, y + 4], [k - 16, y - 12]], 17, "#ff2bd0"); spill((e + k) / 2, y, 190, "#ff2bd0", 0.35); S.paint = raw;
    },
    back(x, y) {
      const raw = S.paint; S.paint = (c) => c;
      for (const [m, a, b, c] of [[-1, 330, 250, "#19e6ff"], [1, 330, 250, "#ff2bd0"], [-1, 420, 20, "#ff2bd0"], [1, 420, 20, "#19e6ff"]]) { const pts = [[x + 60 * m, y + 90], [x + a * 0.62 * m, y - b - 60], [x + a * m, y - b + 60], [x + (a + 40) * m, y - b + 230]]; limb(pts, [46, 40, 34, 26], "#1a1a2c", { depth: 12, line: 9 }); glow(pts, 6, c); at(...pts[3], 1, 0, () => { part([[-26, -10, 1], [26, -10, 1], [18, 40, 1], [0, 96, 1], [-18, 40, 1]], "#2c2c4a", { depth: 10, line: 8 }); glow([[0, 10], [0, 70]], 7, c); }); }
      S.paint = raw;
    },
    chest(x, y) { glow([[x, y - 66], [x + 58, y - 32], [x + 58, y + 34], [x, y + 68], [x - 58, y + 34], [x - 58, y - 32]].map((p) => [...p, 1]), 9, "#19e6ff", true); glow([[x - 58, y], [x - 150, y + 30], [x - 180, y + 120]], 6, "#ff2bd0"); glow([[x + 58, y], [x + 140, y + 30], [x + 160, y + 130]], 6, "#ff2bd0"); glow([[x, y - 24], [x + 20, y], [x, y + 24], [x - 20, y]].map((p) => [...p, 1]), 8, "#ff2bd0", true); spill(x, y, 150, "#19e6ff", 0.35); },
  },

  // CYBORG. The skin is off one side, and it is chrome under there.
  chrome: {
    hoof: "#8f9baa",
    lights: { acc: "#ff2a2a", rim: "#e02838", shade: "#0c1020" },
    print: { paint: (c) => mix(mix(c, "#191c24", 0.5), "#808898", 0.05) },
    hand: { color: "#aab4c0", back: "#8792a0", claw: "#e6edf2", tuft: null, stripes: false, scutes: null, scales: false, pads: "#2a2e38", knuckles: true, mitten: false },
    arm(sign, A, B, C, o) {
      const w = widths(o), u = frame(A, B), f = frame(B, C), raw = S.paint, M = "#aab4c0"; torn(A, B, w[0], o.sleeve?.color ?? o.skin ?? HANDS[sign].back ?? HANDS[sign].color); S.paint = (c) => c;
      limb([u.q(0.3, w[1] * 0.28), u.q(0.7, w[1] * 0.5), f.q(0.25, w[1] * 0.4)], [14, 14, 14], "#a01c24", { depth: 4, line: 6 });
      limb([u.q(0.3, 0), u.q(0.55, 0), B], [w[1] * 0.42, w[1] * 0.32, w[1] * 0.44], M, { depth: 16, line: 9 }); limb([u.q(0.36, -w[1] * 0.3), u.q(0.86, -w[1] * 0.26)], [w[1] * 0.24, w[1] * 0.2], "#5a6472", { depth: 8, line: 7 }); limb([u.q(0.6, -w[1] * 0.29), f.q(0.2, -w[1] * 0.24)], [w[1] * 0.1, w[1] * 0.1], "#e6edf2", { depth: 3, line: 6 });
      for (const s of [-1, 1]) limb([f.q(0, s * w[1] * 0.16), f.q(0.5, s * w[1] * 0.27), f.q(0.98, s * w[2] * 0.2)], [w[1] * 0.3, w[1] * 0.21, w[2] * 0.3], M, { depth: 11, line: 8 });
      limb([f.q(0.24, 0), f.q(0.8, 0)], [w[1] * 0.13, w[1] * 0.08], "#a01c24", { depth: 4, line: 6 });
      part(oval(...B, w[1] * 0.42, w[1] * 0.42), "#8792a0", { depth: 14, line: 9 }); part(oval(...B, w[1] * 0.2, w[1] * 0.2), "#22262e", { depth: 5, line: 6 }); part(oval(...C, w[2] * 0.4, w[2] * 0.36), "#8792a0", { depth: 10, line: 8 });
      finishArm(sign, B, C, o, w); S.paint = raw;
    },
    eye(x, y, w, h, side) { ember(x, y, w, h * 0.8, side, "#ff3a2a"); return true; },
    face(x, y, w, h, s, m) {
      const raw = S.paint; S.paint = (c) => c;
      onto(() => part(tufts(half(x + 4 * m, y, m), 12, 30), "#7a1a22", { raw: true, flat: true, line: 8 }));
      onto(() => part(half(x + 26 * m, y, m), "#a6b0bc", { depth: 34, line: 9, on: () => {
        part([[x - 40 * m, y - 44], [x + 26 * m, y - 62], [x + 62 * m, y - 10], [x + 40 * m, y + 50], [x - 40 * m, y + 44]], "#14161c", { flat: true, line: 0 });
        part([[x + 20 * m, y + 78], [x + 90 * m, y + 58], [x + 74 * m, y + 116], [x + 34 * m, y + 124]], "#14161c", { flat: true, line: 0 });
        for (let i = 0; i < 7; i++) line([[x + (10 + i * 18) * m, y + 142 - i * 5], [x + (12 + i * 18) * m, y + 196 - i * 7]], 7);
        line([[x, y + 168], [x + 140 * m, y + 128]], 8); line([[x + 70 * m, y - 240], [x + 96 * m, y - 130], [x + 150 * m, y - 100]], 7); } }));
      part(oval(x + 4 * m, y - 4, 25, 25), "#ff2a1a", { flat: true, line: 7 }); part(oval(x + 4 * m, y - 4, 10, 10), "#fff0e0", { flat: true, line: 0 }); spill(x + 4 * m, y - 4, 130, "#ff2a1a", 0.8); S.paint = raw;
    },
    back(x, y) {
      const raw = S.paint; S.paint = (c) => c;
      // Four blades on jointed struts, spider-fashion.
      for (const [m, ex, ey, tx, ty] of [[-1, 330, -190, 440, 60], [1, 330, -190, 440, 60], [-1, 230, -330, 400, -330], [1, 230, -330, 400, -330]]) { const E = [x + ex * m, y + ey], T = [x + tx * m, y + ty], k = angle(E, T) + Math.PI / 2; limb([[x + 60 * m, y + 100], E], [34, 26], "#77828f", { depth: 10, line: 9 }); limb([E, T], [26, 20], "#aab4c0", { depth: 8, line: 9 }); part(oval(...E, 26, 26), "#4a525e", { depth: 8, line: 8 }); at(...T, 1, k, () => part([[-20, 14, 1], [-30, -50], [6, -170, 1], [28, -46], [20, 14, 1]], "#dfe6ec", { depth: 14, line: 9, on: () => line([[2, -150], [0, 0]], 6) })); }
      S.paint = raw;
    },
    chest(x, y) { const raw = S.paint; S.paint = (c) => c; part([[x - 96, y - 70, 1], [x - 20, y - 86], [x + 70, y - 64, 1], [x + 98, y + 10], [x + 50, y + 84, 1], [x - 40, y + 72], [x - 104, y + 20, 1]], "#1a1216", { flat: true, line: 11, on: () => { for (let i = 0; i < 4; i++) for (const m of [-1, 1]) limb([[x + 8 * m, y - 54 + i * 34], [x + 60 * m, y - 66 + i * 34], [x + 104 * m, y - 40 + i * 34]], [16, 18, 14], "#aab4c0", { depth: 6, line: 6 }); limb([[x, y - 90], [x, y + 90]], [22, 22], "#8792a0", { depth: 7, line: 6 }); } }); part(oval(x, y, 20, 20), "#ff2a1a", { flat: true, line: 6 }); spill(x, y, 120, "#ff2a1a", 0.7); S.paint = raw; },
  },

  // EVIL. Horned, cracked and burning from inside.
  demon: {
    lights: { acc: "#ffb21a", rim: "#ff3a1a", shade: "#1c0210" },
    print: { paint: (c) => mix(mix(c, "#1a0a10", 0.5), "#8a0c14", 0.3) },
    hand: { claw: "#0e080c", pads: "#ff5a1a" },
    eye(x, y, w, h, side) { ember(x, y, w * 1.1, h, side, "#ffb21a", 0.5); return true; },
    face(x, y, w, h, s, m, all) {
      onto(() => { for (const [ex, ey] of all) { glow([[ex, ey + 34], [ex + 10, ey + 84, 1], [ex - 6, ey + 120, 1], [ex + 12, ey + 176]], 6, "#ff5a1a"); } glow([[x + 40 * m, y - 180], [x + 20 * m, y - 130, 1], [x + 56 * m, y - 96, 1], [x + 40 * m, y - 56]], 6, "#ff5a1a"); glow([[x + 60 * m, y + 20], [x + 100 * m, y + 40, 1], [x + 90 * m, y + 90, 1], [x + 140 * m, y + 130]], 6, "#ff5a1a"); });
      // Brows like a mask's, down hard over the nose.
      for (const [ex, ey, ew, , sd] of all) part([[ex - ew * 1.3 * sd, ey - 4, 1], [ex - ew * 0.4 * sd, ey - 46], [ex + ew * 1.5 * sd, ey - 84, 1], [ex + ew * 0.6 * sd, ey - 36]], "#120608", { depth: 8, line: 6 });
    },
    crown() {
      if (["ox", "goat", "dragon"].includes(S.sign)) return; // these have their own
      const raw = S.paint; S.paint = (c) => c; W = null;
      for (const m of [-1, 1]) { part([[70 * m, -128], [130 * m, -210], [232 * m, -262], [250 * m, -400], [196 * m, -510, 1], [330 * m, -400], [326 * m, -232], [220 * m, -130], [140 * m, -76]], "#2a1218", { depth: 26, line: 11, on: () => { for (let i = 0; i < 5; i++) line([[(150 + i * 28) * m, -230 - i * 34], [(190 + i * 30) * m, -150 - i * 44]], 7); } }); spill(200 * m, -490, 80, "#ff5a1a", 0.8); }
      S.paint = raw;
    },
    back(x, y) {
      const raw = S.paint; S.paint = (c) => c;
      for (const [c, k] of [["#7a0c12", 1.2], ["#e0320e", 0.92], ["#ffa21a", 0.6]]) for (let i = 0; i < 11; i++) { const t = i / 10 - 0.5; part(wisp(x + t * 700, y + 260, 150 * k, (400 + 190 * Math.cos(t * 5) + (i % 2) * 90) * k, t * 0.9, i % 2 ? 0.28 : -0.28), c, { flat: true, line: k > 1 ? 9 : 0 }); }
      S.paint = raw;
    },
    chest(x, y) { onto(() => { for (const q of [[[0, -90], [-14, -40], [20, 0], [-10, 50], [14, 120]], [[20, 0], [90, -20], [120, 40], [180, 40]], [[-10, 50], [-80, 30], [-120, 90], [-190, 80]], [[-14, -40], [-70, -80], [-130, -60]]]) glow(q.map(([a, b]) => [x + a, y + b, 1]), 9, "#ff5a1a"); spill(x, y, 200, "#ff5a1a", 0.5); }); },
  },

  // EVIL. Dead a long time, sealed with a charm that is no longer holding.
  ghost: {
    lights: { acc: "#7dffb0", rim: "#4dffa0", shade: "#04121c" },
    print: { paint: (c) => { const v = lum(c); return mix(mix("#16242a", "#a9bdb0", Math.min(1, v * 1.05)), c, 0.26); } },
    hand: { claw: "#1a1420" },
    eye(x, y, w, h, side) {
      part([[x - w * 1.3, y, 1], [x - w * 0.5, y - h * 1.9], [x + w * 0.7, y - h * 1.8], [x + w * 1.35, y + 2], [x + w * 0.5, y + h * 1.7], [x - w * 0.6, y + h * 1.6]], "#06080c", { flat: true, line: 0 });
      part(oval(x, y, h * 0.42, h * 0.42), "#e8fff0", { flat: true, line: 0 }); spill(x, y, w * 2.2, "#4dffa0", 0.8); return true;
    },
    face(x, y, w, h, s, m, all) {
      onto(() => { for (const [ex, ey] of all) for (const d of [-14, 4, 20]) line([[ex + d, ey + 30], [ex + d * 1.3, ey + 90 + d]], 7, { tail: true });
        // Cheek gone to the teeth.
        part(tufts([[x + 6 * m, y + 104], [x + 80 * m, y + 78], [x + 120 * m, y + 120], [x + 84 * m, y + 172], [x + 14 * m, y + 168]], 9, 26), "#0c0a10", { raw: true, flat: true, line: 6, on: () => { for (let i = 0; i < 6; i++) part([[x + (12 + i * 18) * m, y + 112 - i * 2, 1], [x + (26 + i * 18) * m, y + 110 - i * 2, 1], [x + (25 + i * 18) * m, y + 142], [x + (14 + i * 18) * m, y + 142]], "#d8d8c0", { depth: 4, line: 4 }); } });
        cuts(8, [[x + 40 * m, y - 150], [x + 70 * m, y - 60]]); for (let i = 0; i < 4; i++) line([[x + (28 + i * 9) * m, y - 128 + i * 20], [x + (62 + i * 6) * m, y - 138 + i * 20]], 6); });
      // The charm, over the brow.
      const c = all.length > 1 ? (all[0][0] + all[1][0]) / 2 : x - 62 * m, raw = S.paint; S.paint = (q) => q;
      part([[c - 42, y - 190, 1], [c + 42, y - 190, 1], [c + 46, y - 20], [c + 36, y + 84, 1], [c + 8, y + 66, 1], [c - 14, y + 90, 1], [c - 40, y + 70, 1], [c - 38, y - 40]], "#e0b83a", { depth: 12, line: 8, on: () => { const R = "#a3121a"; line([[c - 22, y - 160], [c + 24, y - 160]], 9, { color: R }); line([[c, y - 176], [c, y - 100]], 9, { color: R }); line([[c - 24, y - 128], [c + 24, y - 128]], 8, { color: R }); line([[c - 20, y - 96], [c + 18, y - 84], [c - 18, y - 56], [c + 20, y - 40], [c - 12, y - 12], [c + 4, y + 40]], 8, { color: R }); } }); S.paint = raw;
    },
    back(x, y) {
      const raw = S.paint; S.paint = (c) => c;
      for (const [dx, dy, s, r] of [[-330, -120, 1.1, -0.3], [320, -160, 1.2, 0.3], [-210, -350, 0.8, -0.1], [230, -390, 0.8, 0.2], [-400, 150, 0.8, -0.3], [410, 130, 0.9, 0.3]]) at(x + dx, y + dy, s, r, () => { spill(0, -20, 170, "#4dffa0", 0.35); part([[0, 60], [-56, 20], [-50, -50], [-20, -90], [-34, -150, 1], [30, -90], [30, -130, 1], [60, -30], [48, 34]], "#1d8a5c", { flat: true, line: 9 }); part([[0, 44], [-32, 14], [-26, -36], [4, -80, 1], [32, -20], [28, 24]], "#c8ffdc", { flat: true, line: 0 }); for (const m of [-1, 1]) part(oval(m * 13, -4, 7, 11), "#0b3a2a", { flat: true, line: 0 }); part(oval(0, 20, 7, 9), "#0b3a2a", { flat: true, line: 0 }); });
      S.paint = raw;
    },
    chest(x, y) { onto(() => part(tufts([[x - 100, y - 80], [x, y - 104], [x + 96, y - 76], [x + 110, y + 40], [x + 20, y + 100], [x - 96, y + 60]], 16, 40), "#0a0c12", { raw: true, flat: true, line: 8, on: () => { spill(x, y, 110, "#4dffa0", 0.7); const raw = S.paint; S.paint = (c) => c; for (let i = 0; i < 4; i++) for (const m of [-1, 1]) limb([[x + 6 * m, y - 74 + i * 38], [x + 62 * m, y - 84 + i * 38], [x + 110 * m, y - 44 + i * 38]], [15, 19, 13], "#cfd2ba", { depth: 6, line: 6 }); limb([[x, y - 110], [x, y + 100]], [24, 22], "#cfd2ba", { depth: 7, line: 6 }); S.paint = raw; } })); },
  },

  // EVIL. The night has got in: ink for flesh, and it is looking at you.
  void: {
    hoof: "#7a5cc0",
    lights: { acc: "#c08cff", rim: "#9a4dff", shade: "#04020c" },
    print: { paint: (c) => { const v = lum(c), q = sat(c); return mix(mix("#0c0818", "#5a4a86", Math.min(1, v * 0.9)), c, q > 0.6 ? 0.2 : 0.08); } },
    hand: { claw: "#d8c0ff", pads: "#c08cff" },
    eye(x, y, w, h, side) { ember(x, y, w * 1.1, h * 0.9, side, "#c08cff", 0.46); return true; },
    face(x, y, w, h, s, m, all) {
      // More of them than there were.
      const c = all.length > 1 ? (all[0][0] + all[1][0]) / 2 : x - 20 * m;
      onto(() => { for (const [dx, dy, k, r] of [[0, -104, 1, 1.57], [86 * m, -84, 0.6, 0.6], [104 * m, 34, 0.62, -0.3], [60 * m, 92, 0.5, 0.2]]) watch(x * (dx ? 1 : 0) + (dx ? dx : c), y + dy, 34 * k, r); });
    },
    crown() { W = null; const raw = S.paint; S.paint = (c) => c; for (let i = 0; i < 7; i++) { const a = -Math.PI / 2 + (i - 3) * 0.32, r = 330 - Math.abs(i - 3) * 10; at(r * Math.cos(a), r * Math.sin(a) + 10, 1 - Math.abs(i - 3) * 0.1, a + Math.PI / 2, () => { spill(0, -40, 90, "#9a4dff", 0.3); part([[-24, 26, 1], [-30, -20, 1], [0, -120, 1], [30, -20, 1], [24, 26, 1], [0, 44, 1]], "#1b1230", { depth: 12, line: 9, on: () => {} }); glow([[0, -84], [0, 20]], 6, "#c08cff"); }); } S.paint = raw; },
    back(x, y) {
      const raw = S.paint; S.paint = (c) => c;
      for (const [m, a, l] of [[-1, 0.55, 620], [1, 0.55, 620], [-1, 1.0, 540], [1, 1.0, 540], [-1, 1.5, 480], [1, 1.5, 480]]) { const p = [0, 0.3, 0.6, 0.85, 1].map((t, i) => { const q = a + Math.sin(t * 5 + a * 3) * 0.24; return [x + m * l * t * Math.sin(q), y + 140 - l * t * Math.cos(q)]; }); limb(p, [96, 78, 54, 32, 6], "#140d26", { depth: 20, line: 10 }); for (const i of [1, 2]) watch(...p[i], 19 - i * 3, m * a); }
      S.paint = raw;
    },
    chest(x, y) { onto(() => { spill(x, y, 210, "#9a4dff", 0.5); watch(x, y, 74, 0); for (const [a, b, k] of [[-140, 60, 26], [130, 70, 30], [-60, 130, 20], [70, -110, 18]]) watch(x + a, y + b, k, a); }); },
  },
};
/** An eye where there should not be one. */
function watch(x, y, r, a) {
  if (W) [x, y] = W([x, y]); const was = W, raw = S.paint; W = null; S.paint = (c) => c;
  at(x, y, 1, a % 1.6, () => { part([[-r * 1.4, 0, 1], [-r * 0.5, -r * 0.8], [r * 0.5, -r * 0.8], [r * 1.4, 0, 1], [r * 0.5, r * 0.8], [-r * 0.5, r * 0.8]], "#efe2ff", { depth: r * 0.2, line: 8, feather: 0 }); part(oval(0, 0, r * 0.62, r * 0.66), "#8a3dff", { flat: true, line: 0 }); part(oval(0, 0, r * 0.16, r * 0.58), "#0a0414", { flat: true, line: 0 }); spill(0, 0, r * 2.2, "#9a4dff", 0.45); });
  W = was; S.paint = raw;
}
