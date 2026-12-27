/**
 * The pen the portraits are drawn with: shapes from a handful of points, filled
 * and shaded in hard steps, then lined in ink that swells on the shadow side.
 *
 * Everything a style changes goes through `S`, so one drawing of a character
 * can be printed in any of them. Runs in the browser page `render.mjs` opens.
 */
let g; // the canvas being drawn on
let S; // the style
let K; // the character
let seed = 1;
let W = null; // how the head is turned, while one is being drawn
/** Towards the light, in canvas space: high and to the right. */
const LIGHT = [0.62, -0.78];

const rnd = () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

// ------------------------------------------------------------------- colour --
const rgb = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
const hex = (v) => "#" + v.map((x) => Math.max(0, Math.min(255, Math.round(x))).toString(16).padStart(2, "0")).join("");
const mix = (a, b, t) => { const x = rgb(a), y = rgb(b); return hex(x.map((v, i) => v + (y[i] - v) * t)); };
const lum = (c) => { const [r, gg, b] = rgb(c); return (0.3 * r + 0.59 * gg + 0.11 * b) / 255; };
const sat = (c) => { const v = rgb(c), m = Math.max(...v); return m ? (m - Math.min(...v)) / m : 0; };
const alpha = (c, a) => `rgba(${rgb(c).join()},${a})`;

// ------------------------------------------------------------------- curves --
/** A smooth line through the points; a third value of 1 makes a point a corner. */
function curve(pts, closed) {
  if (W) pts = pts.map(W);
  const T = S.tension ?? 1;
  const n = pts.length, out = [];
  const at = (i) => pts[(i + n) % n];
  const dir = (a, b) => { const x = b[0] - a[0], y = b[1] - a[1], l = Math.hypot(x, y) || 1; return [x / l, y / l]; };
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const a = at(i), b = at(i + 1);
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const endA = a[2] || (!closed && i === 0), endB = b[2] || (!closed && i === n - 2);
    const ta = endA ? dir(a, b) : dir(at(i - 1), b), tb = endB ? dir(a, b) : dir(a, at(i + 2));
    const steps = Math.max(3, Math.ceil(len / 5));
    for (let s = 0; s < steps; s++) {
      const t = s / steps, t2 = t * t, t3 = t2 * t;
      const h1 = 2 * t3 - 3 * t2 + 1, h2 = t3 - 2 * t2 + t, h3 = -2 * t3 + 3 * t2, h4 = t3 - t2;
      out.push([0, 1].map((k) => h1 * a[k] + h2 * T * len * ta[k] + h3 * b[k] + h4 * T * len * tb[k]));
    }
  }
  if (!closed) out.push(pts[n - 1].slice(0, 2));
  return out;
}
function pathOf(line, closed = true) {
  const p = new Path2D();
  line.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y)));
  if (closed) p.closePath();
  return p;
}
const move = (pts, x, y, s = 1, r = 0) => {
  const c = Math.cos(r), n = Math.sin(r);
  return pts.map(([a, b, k]) => [x + s * (a * c - b * n), y + s * (a * n + b * c), k]);
};
const mirror = (pts, cx = 0) => pts.map(([x, y, k]) => [2 * cx - x, y, k]).reverse();
/** Work in a space of its own: a head, a hand. */
function at(x, y, s, r, draw, flip) {
  // Something small on a turned head moves with it, and is flat enough not to turn itself.
  const turned = W;
  if (W) [x, y] = W([x, y]);
  W = null;
  g.save(); g.translate(x, y); g.rotate(r); g.scale(flip ? -s : s, s); draw(); g.restore();
  W = turned;
}
/**
 * A head drawn face on, seen from somewhere else: its points are laid over an
 * egg with a muzzle on it, the egg is turned, and what is nearer comes out larger.
 */
function turning({ yaw = 0, pitch = 0, muzzle = [0, 100, 90, 80, 90], R = 200 }) {
  if (!yaw && !pitch) return null;
  const [ca, sa, cb, sb] = [Math.cos(yaw), Math.sin(yaw), Math.cos(pitch), Math.sin(pitch)];
  const [mx, my, mw, mh, out] = muzzle;
  return ([x, y, k]) => {
    const q = Math.max(0, 1 - (x / R) ** 2 - (y / (R * 1.15)) ** 2);
    const z = R * 0.95 * Math.pow(q, 0.75) + out * Math.exp(-(((x - mx) / mw) ** 2) - ((y - my) / mh) ** 2);
    const x1 = x * ca + z * sa, z1 = z * ca - x * sa, y1 = y * cb + z1 * sb, z2 = z1 * cb - y * sb;
    const f = 1 / (1 - z2 / 1500);
    return [x1 * f, y1 * f, k];
  };
}
/** Where a point of the head is now, for marks made without a curve. */
const on = (x, y) => (W ? W([x, y]).slice(0, 2) : [x, y]);
/** The light as this space sees it, however it has been turned. */
function light() {
  const m = g.getTransform(), l = Math.hypot(m.a, m.b) || 1;
  const x = (LIGHT[0] * m.a + LIGHT[1] * m.b) / l, y = (LIGHT[0] * m.c + LIGHT[1] * m.d) / l;
  const k = Math.hypot(x, y) || 1;
  return [x / k, y / k];
}
/** Which way round the points run, so a normal always points out. */
const winding = (l) => Math.sign(l.reduce((a, p, i) => { const q = l[(i + 1) % l.length]; return a + p[0] * q[1] - q[0] * p[1]; }, 0)) || 1;
function normals(l, closed) {
  const n = l.length, w = closed ? winding(l) : 1;
  return l.map((_, i) => {
    const a = l[closed ? (i - 1 + n) % n : Math.max(0, i - 1)], b = l[closed ? (i + 1) % n : Math.min(n - 1, i + 1)];
    const x = b[0] - a[0], y = b[1] - a[1], k = Math.hypot(x, y) || 1;
    return [(w * y) / k, (-w * x) / k];
  });
}

// --------------------------------------------------------------------- pen --
/** A line whose width is a function of how far along it is, and which way it faces. */
function pen(l, width, color, closed) {
  g.strokeStyle = g.fillStyle = color;
  g.lineCap = "round"; g.lineJoin = "round";
  const n = l.length;
  const wobble = rnd() * 9;
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const w = width(i / (n - 1), i) * (1 + S.wobble * Math.sin(i * 0.21 + wobble) * Math.sin(i * 0.083 + wobble * 2));
    if (w < 0.25) continue;
    g.lineWidth = w;
    g.beginPath(); g.moveTo(...l[i]); g.lineTo(...l[(i + 1) % n]); g.stroke();
  }
}
/** An inked detail: thin at both ends, or only at the far one. */
function line(pts, w = 5, o = {}) {
  if (o.fine && S.mini) return;
  const l = curve(pts, false);
  const taper = o.tail ? (t) => Math.pow(1 - t, 0.7) : (t) => Math.pow(Math.sin(Math.PI * Math.min(0.97, Math.max(0.03, t))), 0.6);
  pen(l, (t) => w * S.line * (o.fine ? 0.8 : 1) * taper(t), o.color ? S.paint(o.color) : S.ink, false);
}
/** A marking, a crack, a stripe: solid, and pointed at its ends. */
const stripe = (pts, w, color) => {
  const l = curve(pts, false);
  pen(l, (t) => w * Math.pow(Math.sin(Math.PI * (0.06 + 0.9 * t)), 0.8), color ? S.paint(color) : S.mark, false);
};

/**
 * One piece of the figure. Shade falls away from the light, ink pools beyond
 * it with a feathered edge, and a rim of the character's own colour comes
 * round from behind.
 */
function part(pts, color, o = {}) {
  const l = o.raw ? (W ? pts.map(W) : pts) : curve(pts, true);
  const p = pathOf(l), n = normals(l, true), [lx, ly] = light();
  const d = o.depth ?? 26;
  const all = new Path2D(); all.rect(-3000, -3000, 6000, 6000);
  // A folded outline crosses itself, and even-odd would light the overlap: rub the moved shape out of a full sheet instead.
  const beyond = (dx, dy, clip) => layer(() => clip(all), () => { g.globalCompositeOperation = "destination-out"; g.fillStyle = "#000"; g.fill(pathOf(l.map(([x, y]) => [x + dx, y + dy]))); g.globalCompositeOperation = "source-over"; });
  const cast = (k, clip) => { if (o.fold) return beyond(lx * k, ly * k, clip); const h = new Path2D(); h.rect(-3000, -3000, 6000, 6000); h.addPath(pathOf(l.map(([x, y]) => [x + lx * k, y + ly * k]))); clip(h); };
  g.save();
  g.translate(S.slip, S.slip * 0.7);
  g.fillStyle = S.paint(color); g.fill(p);
  g.clip(p);
  if (S.grade) {
    const b = l.reduce((m, [x, y]) => [Math.min(m[0], x), Math.min(m[1], y), Math.max(m[2], x), Math.max(m[3], y)], [1e9, 1e9, -1e9, -1e9]);
    const cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2, r = Math.hypot(b[2] - b[0], b[3] - b[1]) / 2;
    const f = g.createLinearGradient(cx + lx * r, cy + ly * r, cx - lx * r, cy - ly * r);
    S.grade(f, color); g.fillStyle = f; g.fill(p);
  }
  if (o.under) o.under();
  if (!o.flat) {
    if (S.shade) cast(d, (h) => { g.fillStyle = S.shade(color); g.fill(h, "evenodd"); });
    // A second step, narrower and hotter, so a big form turns in facets.
    if (S.core) cast(d * 0.62, (h) => { g.fillStyle = S.core(color); g.fill(h, "evenodd"); });
    if (S.light && !o.dull) {
      // The lit edge, broken where the form turns.
      cast(-d * 0.42, (h) => { g.fillStyle = S.light(color); g.fill(h, "evenodd"); });
      if (S.glint && d > 14) cast(-d * 0.15, (h) => { g.fillStyle = S.glint(color); g.fill(h, "evenodd"); });
    }
    const b = (o.black ?? 0.42) * d * S.black;
    if (b > 0) {
      cast(b, (h) => { g.fillStyle = S.pool; g.fill(h, "evenodd"); });
      if (S.feather) feather(l, n, lx, ly, b, o.feather ?? 1);
    }
  }
  if (o.on) o.on();
  if (S.rim && !o.flat && !o.norim) {
    // From behind and below, on the side the light does not reach.
    if (o.fold) beyond(S.rimWidth, S.rimWidth * 0.25, (h) => { g.fillStyle = S.rim(); g.fill(h); });
    else {
      const h = new Path2D(); h.rect(-3000, -3000, 6000, 6000);
      h.addPath(pathOf(l.map(([x, y]) => [x + S.rimWidth, y + S.rimWidth * 0.25])));
      g.fillStyle = S.rim(); g.fill(h, "evenodd");
    }
  }
  g.restore();
  if (o.line === 0) return;
  const w = (o.line ?? 7) * S.line;
  pen(l, (_, i) => w * (S.even ? 0.8 : 0.42 + 0.75 * Math.max(0, -(n[i][0] * lx + n[i][1] * ly)) + 0.12), S.ink, true);
}
/** Ticks of ink running from the pooled shadow towards the light. */
function feather(l, n, lx, ly, b, much) {
  if (S.mini) return;
  g.fillStyle = S.pool;
  let gap = 0;
  l.forEach(([x, y], i) => {
    const away = -(n[i][0] * lx + n[i][1] * ly);
    gap -= 5;
    if (away < 0.35 || gap > 0) return;
    gap = 11 + rnd() * 12;
    const k = (b * 0.9 + 6 + rnd() * 20 * away) * much, w = 2.4 + rnd() * 2.6;
    const sx = x + lx * b * 0.8, sy = y + ly * b * 0.8;
    // Along the inward normal more than the light, so the ticks follow the form.
    const ix = -n[i][0] * 0.75 + lx * 0.4, iy = -n[i][1] * 0.75 + ly * 0.4;
    g.beginPath(); g.moveTo(sx - iy * w, sy + ix * w); g.lineTo(sx + ix * k, sy + iy * k); g.lineTo(sx + iy * w, sy - ix * w); g.fill();
  });
}

/** A plane of the form turned from the light, inked flat. Called with the piece already clipped. */
function plane(pts, much = 1) {
  g.fillStyle = alpha(S.poolHex, S.plane * much); g.fill(pathOf(curve(pts, true)));
}
/** What the head, or a hand, throws onto what is already drawn. */
function drop(pts, much = 1) {
  g.save(); g.globalCompositeOperation = "source-atop"; plane(pts, much); g.restore();
}

/** An outline broken into tufts: swept points for fur and feathers, round ones for wool. */
function tufts(pts, size, step, o = {}) {
  const turned = W; W = null; // the piece is turned when it is drawn
  const l = curve(pts, true), n = normals(l, true), out = [];
  let run = 0, k = 0;
  for (let i = 0; i < l.length; i++) {
    const j = (i + 1) % l.length;
    run += Math.hypot(l[j][0] - l[i][0], l[j][1] - l[i][1]);
    if (run < step * (k % 2 ? 0.5 : 0.5)) continue;
    run = 0; k++;
    const [nx, ny] = n[i], a = size * (0.7 + rnd() * 0.6);
    const sw = o.sweep ?? 0.8;
    if (o.round) out.push(k % 2 ? [l[i][0] + nx * a, l[i][1] + ny * a] : [l[i][0], l[i][1], 1]);
    else out.push(k % 2 ? [l[i][0] + nx * a - ny * a * sw, l[i][1] + ny * a + nx * a * sw, 1] : [l[i][0], l[i][1]]);
  }
  W = turned;
  return out;
}
const oval = (x, y, rx, ry, r = 0) => move(Array.from({ length: 10 }, (_, i) => [rx * Math.cos((i * Math.PI) / 5), ry * Math.sin((i * Math.PI) / 5)]), x, y, 1, r);
/** A pointed lock, from a base to a tip. */
const lock = (x, y, w, len, r, bend = 0.3) => move([[-w / 2, 0], [-w * 0.45 + len * bend * 0.35, -len * 0.5], [len * bend, -len, 1], [w * 0.5 + len * bend * 0.25, -len * 0.45], [w / 2, 0]], x, y, 1, r);

/** A lock that bends one way and flicks back the other: manes, flames, tail feathers. */
const wisp = (x, y, w, len, r, bend = 0.3) => move([[-w * 0.5, 8], [-w * 0.52 + len * bend * 0.16, -len * 0.32], [-w * 0.16 + len * bend * 0.62, -len * 0.68], [len * bend * 0.55, -len, 1], [w * 0.3 + len * bend * 0.92, -len * 0.62], [w * 0.52 + len * bend * 0.42, -len * 0.26], [w * 0.5, 8]], x, y, 1, r);
const wisps = (list, o = {}) => list.forEach(([x, y, w, len, r, bend, c]) => part(wisp(x, y, w, len, r, bend), c, { depth: 16, line: 7, ...o, on: () => line(wisp(x, y, w, len, r, bend).slice(1, 4).map(([a, b]) => [a + w * 0.3 * Math.cos(r), b + w * 0.3 * Math.sin(r)]), 5, { fine: true }) }));

/** Where on the canvas a point of the head comes out. */
const eyeAt = (x, y) => { const [a, b] = on(x, y), m = g.getTransform(); return [m.a * a + m.c * b + m.e, m.b * a + m.d * b + m.f]; };
/** An eye under a heavy lid. `tilt` lowers the inner corner; `side` is -1 for the one on the left. */
function eye(x, y, w, h, side, o = {}) {
  if (S.evil?.eye && !S.eyes) { S.seen?.push([x, y, w, h, side]); if (S.evil.eye(x, y, w, h, side, o)) return; }
  if (S.eyes) return void S.eyes.push([...eyeAt(x, y), side, o.iris ?? K.acc]);
  const r = (o.tilt ?? 0.25) * -side;
  // The far eye is narrower.
  const wide = W ? Math.max(0.5, Math.min(1.1, (W([x + 12, y])[0] - W([x - 12, y])[0]) / 24)) : 1;
  at(x, y, 1, r, () => {
    g.scale(wide, 1);
    const almond = [[-w, h * 0.1, 1], [-w * 0.45, -h * 0.8], [w * 0.2, -h * 0.85], [w, 0, 1], [w * 0.35, h * 0.75], [-w * 0.4, h * 0.7]];
    // The socket goes in first, black, and does most of the work.
    g.fillStyle = S.pool; g.fill(pathOf(curve(almond.map(([a, b, k]) => [a * 1.32, b * (b < 0 ? 1.75 : 1.35), k]), true)));
    const p = pathOf(curve(almond, true));
    g.fillStyle = S.paint(o.white ?? "#fff1cf"); g.fill(p);
    g.save(); g.clip(p);
    const ix = (o.look ?? -0.15) * w, rad = h * (o.big ?? 0.92);
    g.fillStyle = S.glow(o.iris ?? K.acc); g.beginPath(); g.arc(ix, -h * 0.05, rad, 0, 7); g.fill();
    g.fillStyle = S.pool; g.beginPath();
    if (o.pupil === "slit") g.ellipse(ix, -h * 0.05, rad * 0.2, rad * 0.95, -r, 0, 7);
    else if (o.pupil === "bar") g.ellipse(ix, -h * 0.05, rad * 0.8, rad * 0.27, -r, 0, 7);
    else g.arc(ix, -h * 0.05, rad * 0.45, 0, 7);
    g.fill();
    g.fillStyle = alpha(S.poolHex, 0.55); g.fillRect(-w * 1.2, -h * 1.1, w * 2.4, h * (o.lid ?? 0.55));
    g.fillStyle = "#ffffff"; g.beginPath(); g.arc(ix + rad * 0.4, -h * 0.35, rad * 0.22, 0, 7); g.fill();
    g.restore();
    pen(curve([[-w * 1.12, h * 0.2], [-w * 0.45, -h * 0.85], [w * 0.25, -h * 0.9], [w * 1.2, -h * 0.05]], false), (t) => (o.lash ?? 9) * S.line * Math.sin(Math.PI * (0.12 + 0.76 * t)), S.ink, false);
  });
}
