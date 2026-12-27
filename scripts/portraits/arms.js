/**
 * Arms and hands. An arm is given by its shoulder, elbow and wrist and nothing
 * else decides where the hand goes, so the two cannot come apart; each animal
 * has hands of its own.
 */

/** What each has at the end of an arm. Lengths are for a palm about 120 across. */
const HANDS = {
  // Bony, pink, too long, all knuckle.
  rat: { n: 4, len: 124, w: 30, spread: 0.3, palm: [96, 92], tip: "needle", color: "#e3a0a2", knuckles: true, claw: "#f4e0c8" },
  // Two fingers and a thumb, each the size of a horseshoe.
  ox: { n: 2, len: 78, w: 74, spread: 0.24, palm: [150, 116], tip: "hoof", color: "#7a3f2a", claw: "#241a1e" },
  tiger: { n: 4, len: 62, w: 54, spread: 0.3, palm: [150, 104], tip: "hook", color: "#ef8a24", claw: "#fff5dc", pads: "#5b2028", stripes: true, tuft: "#fbeed2" },
  // A mitten of fur with toes only hinted at.
  rabbit: { n: 3, len: 34, w: 46, spread: 0.12, palm: [104, 112], tip: "none", color: "#f7eff2", tuft: "#ffffff", mitten: true },
  // A bird of prey's foot, in scale.
  dragon: { n: 3, len: 104, w: 46, spread: 0.46, palm: [112, 88], tip: "talon", color: "#1f9a74", claw: "#ffcf4a", scutes: "#57c79b" },
  snake: { n: 4, len: 122, w: 29, spread: 0.17, palm: [94, 98], tip: "nail", color: "#3aa357", claw: "#e02bd0", scales: true },
  // One great hoof for fingers, feathered at the fetlock.
  horse: { n: 1, len: 92, w: 128, spread: 0, palm: [124, 84], tip: "horseshoe", color: "#4a5aa0", claw: "#1b2140", tuft: "#e9fbff" },
  // Cloven, and used like tongs.
  goat: { n: 2, len: 112, w: 46, spread: 0.3, palm: [96, 88], tip: "cloven", color: "#e9dcc3", claw: "#4a3530", tuft: "#fbf5e8", nothumb: true },
  monkey: { n: 4, len: 112, w: 38, spread: 0.2, palm: [104, 112], tip: "flat", color: "#c98f66", claw: "#f0d8b8", knuckles: true, back: "#8a4f26" },
  // Feathers for fingers.
  rooster: { n: 5, len: 142, w: 46, spread: 0.23, palm: [92, 90], tip: "feather", color: "#ffd970", claw: "#ff7a1f", nothumb: true },
  dog: { n: 4, len: 44, w: 48, spread: 0.2, palm: [126, 100], tip: "blunt", color: "#dc9a50", claw: "#38242a", pads: "#38242a", tuft: "#ffffff" },
  // A trotter: two fat halves, and two dewclaws too short to reach.
  pig: { n: 2, len: 62, w: 62, spread: 0.12, palm: [136, 104], tip: "trotter", color: "#ffa3b4", claw: "#7a3a4c", dew: true },
};

/** One finger, by its joints, with whatever that animal has on the end. */
function digit(H, j, w, o = {}) {
  const [a, b] = j.slice(-2), r = Math.atan2(b[1] - a[1], b[0] - a[0]) + Math.PI / 2, tip = o.bare ? "none" : H.tip;
  if (tip === "feather") {
    const l = Math.hypot(b[0] - j[0][0], b[1] - j[0][1]);
    at(j[0][0], j[0][1], 1, Math.atan2(b[1] - j[0][1], b[0] - j[0][0]) + Math.PI / 2, () => {
      part([[-w * 0.3, 12], [-w * 0.62, -l * 0.4], [-w * 0.56, -l * 0.82], [w * 0.1, -l * 1.12, 1], [w * 0.52, -l * 0.8], [w * 0.5, -l * 0.35], [w * 0.3, 12]], H.color, { depth: 12, line: 7, on: () => part([[-w, -l * 0.8], [w, -l * 0.72], [w, -l * 1.3], [-w, -l * 1.3]], H.claw, { flat: true, line: 0 }) });
      line([[0, 0], [0, -l * 1.0]], 5); line([[-w * 0.5, -l * 0.5], [0, -l * 0.42]], 4, { fine: true }); line([[w * 0.45, -l * 0.56], [0, -l * 0.46]], 4, { fine: true });
    });
    return;
  }
  const claw = () => at(b[0], b[1], 1, r, () => {
    if (tip === "needle") part([[-w * 0.4, 0], [-w * 0.36, -w * 0.9], [w * 0.1, -w * 2.1, 1], [w * 0.42, -w * 0.7], [w * 0.4, 0]], H.claw, { depth: 6, line: 5, feather: 0 });
    if (tip === "hook") part([[-w * 0.3, -w * 0.14], [-w * 0.3, -w * 0.7], [w * 0.2, -w * 1.36, 1], [w * 0.26, -w * 0.6], [w * 0.3, -w * 0.14]], H.claw, { depth: 8, line: 6, feather: 0 });
    if (tip === "talon") { part([[-w * 0.56, w * 0.1], [-w * 0.66, -w * 0.8], [-w * 0.1, -w * 1.9], [w * 0.7, -w * 2.3, 1], [w * 0.34, -w * 1.2], [w * 0.56, w * 0.1]], H.claw, { depth: 9, line: 7, feather: 0 }); }
    if (tip === "nail") part([[-w * 0.36, w * 0.3], [-w * 0.4, -w * 0.9], [0, -w * 2.2, 1], [w * 0.4, -w * 0.9], [w * 0.36, w * 0.3]], H.claw, { depth: 6, line: 5, feather: 0 });
    if (tip === "blunt") part([[-w * 0.2, -w * 0.2], [-w * 0.18, -w * 0.62], [w * 0.18, -w * 0.62], [w * 0.2, -w * 0.2]], H.claw, { depth: 5, line: 5, feather: 0 });
    if (tip === "flat") part([[-w * 0.3, w * 0.18], [-w * 0.32, -w * 0.3], [0, -w * 0.5], [w * 0.32, -w * 0.3], [w * 0.3, w * 0.18]], H.claw, { depth: 4, line: 4, feather: 0 });
    if (tip === "hoof") part([[-w * 0.56, w * 0.3, 1], [-w * 0.62, -w * 0.36], [-w * 0.3, -w * 0.62], [w * 0.36, -w * 0.62], [w * 0.62, -w * 0.3], [w * 0.56, w * 0.3, 1], [0, w * 0.18]], H.claw, { depth: 18, line: 8 });
    if (tip === "cloven") part([[-w * 0.54, w * 0.5, 1], [-w * 0.6, -w * 0.5], [w * 0.1, -w * 1.5, 1], [w * 0.62, -w * 0.4], [w * 0.54, w * 0.5, 1], [0, w * 0.34]], H.claw, { depth: 13, line: 7 });
    if (tip === "trotter") part([[-w * 0.54, w * 0.34, 1], [-w * 0.6, -w * 0.4], [-w * 0.1, -w * 0.86, 1], [w * 0.54, -w * 0.44], [w * 0.54, w * 0.34, 1], [0, w * 0.22]], H.claw, { depth: 12, line: 8 });
    if (tip === "horseshoe") part([[-w * 0.5, w * 0.12, 1], [-w * 0.66, -w * 0.5], [-w * 0.42, -w * 0.78], [w * 0.42, -w * 0.78], [w * 0.66, -w * 0.5], [w * 0.5, w * 0.12, 1], [0, w * 0.02]], H.claw, { depth: 26, line: 9, on: () => { cuts(6, [[-w * 0.3, -w * 0.04], [-w * 0.38, -w * 0.6]], [[w * 0.3, -w * 0.04], [w * 0.38, -w * 0.6]]); } });
  });
  // A claw grows out from under the fur; a hoof is worn over the end.
  const over = ["hoof", "cloven", "trotter", "horseshoe", "nail", "flat"].includes(tip);
  if (!over) claw();
  limb(j, H.knuckles ? [w * 1.05, w * 1.3, w * 0.86] : [w * 1.05, w * 1.1, w * 0.9], o.color ?? H.color, { line: 7, feather: 0.4, depth: w * 0.34, on: () => {
    if (H.scutes) { const [p, q] = [j[0], b]; for (let i = 1; i < 6; i++) { const x = p[0] + ((q[0] - p[0]) * i) / 6, y = p[1] + ((q[1] - p[1]) * i) / 6; line([[x - w * 0.5 * Math.cos(r), y - w * 0.5 * Math.sin(r)], [x + 6 * Math.sin(r), y - 6 * Math.cos(r)], [x + w * 0.5 * Math.cos(r), y + w * 0.5 * Math.sin(r)]], 5, { color: H.scutes }); } }
  } });
  if (H.knuckles && j.length > 2) { const [x, y] = j[1]; line([[x - w * 0.4 * Math.cos(r), y - w * 0.4 * Math.sin(r)], [x + 5 * Math.sin(r), y - 5 * Math.cos(r)], [x + w * 0.4 * Math.cos(r), y + w * 0.4 * Math.sin(r)]], 5, { fine: true }); }
  if (over) claw();
}

/**
 * The hand at a wrist, reaching up the page. `open` shows the palm, `grip` is
 * closed on a bar that crosses it from side to side, `pinch` holds something
 * small between thumb and finger, `rest` lies on whatever is under it.
 */
function handOf(sign, how, o = {}) {
  const H = { ...HANDS[sign], ...S.evil?.hand }; if (S.evil?.hoof && HOOVES.includes(H.tip)) H.claw = S.evil.hoof;
  const [pw, ph] = H.palm, n = H.n, top = -ph;
  const base = (i) => (n === 1 ? 0 : (i / (n - 1) - 0.5) * (pw - H.w * 0.95));
  const palm = (color = H.back ?? H.color) => {
    const pts = [[-pw * 0.32, 20], [-pw * 0.5, -ph * 0.42], [-pw * 0.48, -ph * 0.92], [0, -ph * 1.12], [pw * 0.48, -ph * 0.92], [pw * 0.5, -ph * 0.4], [pw * 0.32, 20]];
    part(H.tuft && !H.mitten ? tufts(pts, 9, 24, { sweep: 0.5 }) : pts, color, { raw: !!H.tuft && !H.mitten, depth: 24, line: 8, on: () => {
      if (H.scales) for (let r = 0; r < 3; r++) for (let i = -1; i < 2; i++) line([[i * 24 - 10 + (r % 2) * 12, -70 + r * 22], [i * 24 + (r % 2) * 12, -62 + r * 22], [i * 24 + 10 + (r % 2) * 12, -70 + r * 22]], 4);
      if (H.stripes && how !== "open") for (const m of [-1, 1]) for (const y of [-30, -62]) stripe([[pw * 0.52 * m, y - 8], [pw * 0.3 * m, y], [pw * 0.12 * m, y + 2]], 13);
    } });
  };
  const feathered = () => { if (H.tuft) part(tufts([[-pw * 0.42, -4], [-pw * 0.4, 34], [0, 46], [pw * 0.4, 34], [pw * 0.42, -4], [0, -14]], H.n === 1 ? 26 : 15, 26, { sweep: 0.3 }), H.tuft, { raw: true, depth: 12, line: 7 }); };
  const thumb = (tip) => { if (H.nothumb) return; const w = Math.min(60, H.w * 1.08), tw = { ...H, tip: H.tip === "horseshoe" ? "hoof" : H.tip }; digit(tw, [[pw * 0.34, -ph * 0.3], [pw * 0.62, -ph * 0.62], tip ?? [pw * 0.78, -ph * 0.62 - H.len * 0.42]], w * (H.n < 3 ? 0.8 : 1)); };

  if (how === "open") {
    for (let i = 0; i < n; i++) { const a = H.spread * (i - (n - 1) / 2), l = H.len * (n > 2 && (i === 0 || i === n - 1) ? 0.86 : 1), x = base(i), y = top + Math.abs(i - (n - 1) / 2) * 9 + 10; digit(H, [[x, y], [x + l * 0.52 * Math.sin(a), y - l * 0.52 * Math.cos(a)], [x + l * Math.sin(a * 1.25), y - l * Math.cos(a * 1.25)]], H.w); }
    thumb(); palm(H.color);
    if (H.pads) {
      part([[-pw * 0.26, -ph * 0.34], [-pw * 0.14, -ph * 0.72], [0, -ph * 0.82], [pw * 0.14, -ph * 0.72], [pw * 0.26, -ph * 0.34], [0, -ph * 0.22]], H.pads, { depth: 13, line: 6 });
      for (let i = 0; i < n; i++) { const a = H.spread * (i - (n - 1) / 2) * 1.1, x = base(i), y = top + Math.abs(i - (n - 1) / 2) * 9 + 10; part(oval(x + H.len * 0.72 * Math.sin(a), y - H.len * 0.72 * Math.cos(a), H.w * 0.26, H.w * 0.36, a), H.pads, { depth: 7, line: 5, feather: 0 }); }
    } else if (n > 2) cuts(6, [[-pw * 0.3, -ph * 0.8], [0, -ph * 0.7], [pw * 0.32, -ph * 0.8]], [[pw * 0.3, -ph * 0.6], [0, -ph * 0.36], [0, 0]]);
    feathered(); o.held?.();
  } else if (how === "grip" && H.tip === "feather") {
    // Feathers fold over what they hold.
    o.held?.();
    for (const i of [0, 4, 1, 3, 2]) { const a = 0.17 * (i - 2), x = base(i) * 0.8; digit(H, [[x, top + 34], [x + 60 * Math.sin(a), top - 50], [x + H.len * 1.0 * Math.sin(a), top + 24 - H.len * Math.cos(a)]], H.w * 0.96); }
    palm();
  } else if (how === "grip") {
    palm(); o.held?.();
    if (H.mitten) { part([[-pw * 0.5, -ph * 0.5], [-pw * 0.5, -ph * 1.0], [0, -ph * 1.22], [pw * 0.5, -ph * 1.0], [pw * 0.46, -ph * 0.46], [0, -ph * 0.34]], H.color, { depth: 18, line: 8 }); for (const x of [-0.17, 0.17]) line([[pw * x, -ph * 0.4], [pw * x * 1.1, -ph * 0.72]], 7, { tail: true }); }
    else if (n === 1) { digit(H, [[0, top - 6], [0, top + 6], [0, -ph * 0.62]], H.w * 0.9); }
    else for (let i = 0; i < n; i++) { const x = base(i) * 1.04, up = top - H.w * 0.3 - (i === 0 || i === n - 1 ? 0 : 7), l = Math.min(H.len * 0.62, ph * 0.72); digit(H, [[x, up + H.w * 0.2], [x - 3, up + l * 0.5], [x - 2, up + l]], n > 2 ? (pw / n) * 1.08 : H.w); }
    if (!H.nothumb && n > 1) digit({ ...H, len: H.len * 0.6 }, [[pw * 0.44, -ph * 0.06], [pw * 0.3, -ph * 0.3], [-pw * 0.02, -ph * 0.3]], Math.min(48, H.w * (n > 2 ? 1 : 0.7)), { bare: n > 2 && H.tip !== "flat" });
    feathered();
  } else if (how === "pinch") {
    for (let i = n - 1; i > 0; i--) { const a = 0.12 + i * H.spread * 1.15, x = base(i), l = H.len * (1 - i * 0.05); digit(H, [[x, top + 12], [x + l * 0.5 * Math.sin(a), top + 12 - l * 0.55 * Math.cos(a)], [x + l * 0.78 * Math.sin(a * 1.6), top - l * 0.92 * Math.cos(a)]], H.w); }
    palm(H.color); o.held?.();
    digit(H, [[base(0), top + 14], [base(0) - H.len * 0.42, top - H.len * 0.34], [base(0) - H.len * 0.62, top - H.len * 0.74]], H.w);
    if (!H.nothumb) digit(H, [[-pw * 0.34, -ph * 0.2], [-pw * 0.86, -ph * 0.6], [-pw * 0.5 - H.len * 0.5, -ph - H.len * 0.24]], H.w * 1.1);
  } else {
    // Resting: knuckles up, fingers falling forward.
    thumb([-pw * 0.7, -ph * 0.7 - H.len * 0.2]);
    for (let i = 0; i < n; i++) { const x = base(i); digit(H, [[x, top + 16], [x * 1.12, top - H.len * 0.42], [x * 1.16, top - H.len * 0.74]], H.w); }
    palm(); if (n > 2) for (let i = 0; i < n; i++) line([[base(i) - 9, top + 20], [base(i), top + 12], [base(i) + 9, top + 20]], 6); feathered();
  }
  if (H.dew) for (const m of [-1, 1]) part([[pw * 0.42 * m, -8], [pw * 0.6 * m, 6], [pw * 0.58 * m, 40, 1], [pw * 0.36 * m, 26]], H.claw, { depth: 8, line: 7 });
}

/** Draw on a sheet of its own, then lay it down: what `after` rubs out shows what was there. */
function layer(draw, after, mode = "source-over") {
  const under = g, m = g.getTransform(), c = document.createElement("canvas");
  c.width = under.canvas.width; c.height = under.canvas.height; g = c.getContext("2d"); g.setTransform(m);
  draw(); after?.();
  g = under; g.save(); g.resetTransform(); g.globalCompositeOperation = mode; g.drawImage(c, 0, 0); g.restore();
}
const toward = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const angle = (a, b) => Math.atan2(b[1] - a[1], b[0] - a[0]);

/**
 * The outline of a bent arm. The elbow is a point outside and a crease inside,
 * the muscle sits above it and below it, and `drop` lets cloth hang.
 */
function bent(A, B, C, [wa, wb, wc], { drop = 0, muscle = 0.12 } = {}) {
  const r1 = angle(A, B), r2 = angle(B, C), n1 = [Math.sin(r1), -Math.cos(r1)], n2 = [Math.sin(r2), -Math.cos(r2)];
  const turn = Math.sign(Math.sin(r2 - r1)) || 1; // which side the crease is on
  const mid = [n1[0] + n2[0], n1[1] + n2[1]], ml = Math.hypot(...mid) || 1, nb = [mid[0] / ml, mid[1] / ml];
  const put = (p, n, w, side, sag, k) => { const x = n[0] * side, y = n[1] * side; return [p[0] + x * w * 0.5, p[1] + y * w * 0.5 + drop * sag * Math.max(0, y), k]; };
  const ua = (wa * 0.6 + wb * 0.4) * (1 + muscle), fa = (wb * 0.72 + wc * 0.28) * (1 + muscle);
  const outer = [put(A, n1, wa, -turn, 0), put(toward(A, B, 0.42), n1, ua, -turn, 0.15), put(B, nb, wb * 1.24, -turn, 1), put(toward(B, C, 0.34), n2, fa, -turn, 0.9), put(C, n2, wc, -turn, 0.8, 1)];
  // The inside edges meet where they cross, however tightly the arm is folded.
  const a0 = put(A, n1, wa, turn, 0), a1 = put(B, n1, wb, turn, 0), c0 = put(B, n2, wb, turn, 0), c1 = put(C, n2, wc, turn, 0.4, 1);
  const d1 = [a1[0] - a0[0], a1[1] - a0[1]], d2 = [c1[0] - c0[0], c1[1] - c0[1]], den = d1[0] * d2[1] - d1[1] * d2[0];
  let t = 1, u = 0;
  if (Math.abs(den) > 1) { t = ((c0[0] - a0[0]) * d2[1] - (c0[1] - a0[1]) * d2[0]) / den; u = ((c0[0] - a0[0]) * d1[1] - (c0[1] - a0[1]) * d1[0]) / den; }
  const crease = t > 0.15 && t < 1.2 && u > -0.2 && u < 0.85 ? [a0[0] + d1[0] * t, a0[1] + d1[1] * t, 1] : [(a1[0] + c0[0]) / 2, (a1[1] + c0[1]) / 2, 1];
  const inner = [a0, ...(t > 0.6 ? [put(toward(A, B, 0.4), n1, ua, turn, 0)] : []), crease, ...(u < 0.2 ? [put(toward(B, C, 0.4), n2, fa, turn, 0.4)] : []), c1];
  const cap = [A[0] - Math.cos(r1) * wa * 0.44, A[1] - Math.sin(r1) * wa * 0.44];
  return { points: [cap, ...outer, ...inner.reverse()], wrist: [outer[4], c1] };
}

function shoulder(A, B, C, w, color) {
  const m = Math.sign(Math.sin(angle(B, C) - angle(A, B))) || 1, d = angle(A, B), r = w * 0.64, nx = Math.sin(d), ny = -Math.cos(d);
  g.save(); g.globalCompositeOperation = "source-atop"; g.fillStyle = S.paint(color); g.fill(pathOf(curve(oval(A[0] - Math.cos(d) * w * 0.1, A[1] - Math.sin(d) * w * 0.1, r, r), true))); g.restore();
  // The armpit is on the lower side, whichever way the arm bends.
  const k = ny > 0.15 ? 1 : ny < -0.15 ? -1 : m, q = (t, u) => [A[0] + Math.cos(d) * w * t + nx * k * w * u, A[1] + Math.sin(d) * w * t + ny * k * w * u];
  line([q(0.62, 0.5), q(0.2, 0.44), q(-0.12, 0.16)], 10, { tail: true });
}

/**
 * A whole arm. The top of it is painted plain, with no ink round it, so it
 * grows out of the shoulder it starts in; one fold runs up from the armpit.
 */
function arm(sign, A, B, C, o) {
  if (S.evil?.arm && !o.hideHand) return S.evil.arm(sign, A, B, C, o);
  const H = { ...HANDS[sign], ...S.evil?.hand }, skin = o.skin ?? H.back ?? H.color, w = o.w ?? [120, 92, 66], hs = o.size ?? (w[2] * 1.5) / H.palm[0];
  const r = angle(B, C) + Math.PI / 2, cuffAt = o.sleeve ? toward(B, C, o.sleeve.to ?? 0.62) : null;
  layer(() => {
    if (!o.sleeve || !o.hideHand) part(bent(A, B, C, w, { muscle: o.muscle ?? 0.14 }).points, skin, { fold: true, depth: w[0] * 0.26, black: 0.5, line: 9, on: () => o.on?.() });
    if (!o.sleeve && !o.cap) shoulder(A, B, C, w[0], skin);
    if (!o.sleeve) { const e = angle(A, B); cuts(8, [toward(A, B, 0.45), toward(A, B, 0.7), toward(B, C, 0.06)].map(([x, y]) => [x + w[1] * 0.1 * Math.sin(e), y - w[1] * 0.1 * Math.cos(e)])); }
    if (o.sleeve) {
      const v = o.sleeve, sw = v.w ?? [w[0] * 1.35, w[1] * 1.7, w[2] * 2.3], { points, wrist } = bent(A, B, cuffAt, sw, { drop: v.drop ?? 40, muscle: 0.04 });
      part(points, v.color, { fold: true, depth: sw[0] * 0.24, black: 0.5, line: 10, on: () => v.print && cloth(v.print, v.printColor, 92) });
      if (!o.cap) shoulder(A, B, C, sw[0], v.color);
      // Cloth gathers in the bend and pulls from the shoulder.
      const m = Math.sign(Math.sin(angle(B, C) - angle(A, B))) || 1, e = angle(A, B), nx = Math.sin(e) * m, ny = -Math.cos(e) * m;
      cuts(9, [[B[0] - nx * sw[1] * 0.3, B[1] - ny * sw[1] * 0.3], toward(A, B, 0.7), toward(A, B, 0.4)], [[B[0] - nx * sw[1] * 0.2, B[1] - ny * sw[1] * 0.2], toward(B, cuffAt, 0.4), toward(B, cuffAt, 0.75)], [[B[0] - nx * sw[1] * 0.34, B[1] - ny * sw[1] * 0.34], [B[0] + nx * sw[1] * 0.1, B[1] + ny * sw[1] * 0.1]]);
      const [p, q] = wrist, mouth = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], ha = angle(p, q), hw = Math.hypot(q[0] - p[0], q[1] - p[1]) / 2;
      part(oval(mouth[0], mouth[1], hw * 1.02, hw * 0.3, ha), v.lining, { depth: hw * 0.2, line: 8, black: 0.9, feather: 0 });
      if (!o.hideHand) limb([toward(B, C, (v.to ?? 0.62) - 0.02), C], [w[2] * 1.12, w[2]], skin, { depth: 16, line: 8 });
    }
  }, () => {
    // A collar lies over the shoulder: where it is, the arm is not.
    if (o.under) { g.globalCompositeOperation = "destination-out"; g.fillStyle = "#000"; g.fill(pathOf(curve(o.under, true))); g.globalCompositeOperation = "source-over"; }
  });
  if (o.hideHand) return;
  at(C[0], C[1], hs, o.r ?? r, () => handOf(sign, o.hand, o), o.flip);
  if (o.bracer) { const [c1, trim] = o.bracer, a = toward(B, C, 0.42), b = toward(B, C, 0.96); part(limbOf([a, b], [w[1] * 1.16, w[2] * 1.3], { open: true }).slice(0), c1, { raw: true, depth: 22, line: 9 }); for (const t of [0.46, 0.9]) { const c = toward(B, C, t), k = (t < 0.6 ? w[1] : w[2]) * 0.6, q = r; line([[c[0] - k * Math.cos(q), c[1] - k * Math.sin(q)], [c[0] + k * Math.cos(q), c[1] + k * Math.sin(q)]], 13, { color: trim }); } }
}
/** Where the middle of a closed hand comes out: a pole through here is held. */
const held = (sign, B, C, o = {}) => { const H = HANDS[sign], r = o.r ?? angle(B, C) + Math.PI / 2, d = H.palm[1] * 0.72 * o.size; return [C[0] + d * Math.sin(r), C[1] - d * Math.cos(r)]; };
