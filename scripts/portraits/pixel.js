/**
 * The twelve as pixel sprites, for a chat bubble or a name plate. Each head is
 * printed once more in flat colour and one shade, then every cell of the grid
 * takes the colour that fills most of it; the outline and the eyes, which that
 * would blur, are placed a pixel at a time.
 */
const GRID = 40;
const CELL = 16;
const DARK = "#160c18";
const PIXEL = {
  line: 1.25, wobble: 0, black: 0, plane: 0, sink: 0, feather: false, rimWidth: 0, slip: 0, even: true, mini: true, tension: 0.8,
  ink: DARK, mark: DARK, pool: DARK, poolHex: DARK,
  paint: (c) => c, shade: (c) => mix(c, K.shade, 0.42), light: (c) => mix(c, "#fff4d0", 0.4), rim: null, glow: (c) => c,
};
/** How each head sits in its square, and what shows of the shoulders. */
const SPRITES = {
  rat: { turn: 0, wear: ["#1d7560", "#e0a435"] }, ox: { turn: 0.25, wear: ["#7a3f2a", "#a0602e"] }, tiger: { turn: -0.3, wear: ["#8e1b22", "#f4e3c2"] },
  rabbit: { turn: 0.3, wear: ["#b9a6e8", "#fff6f0"] }, dragon: { turn: 0, wear: ["#2450c4", "#ffcf4a"] }, snake: { turn: 0.25, wear: ["#17121f", "#e02bd0"] },
  horse: { turn: 0, flip: true, wear: ["#d9622a", "#fff1d6"] }, goat: { turn: 0.3, wear: ["#8fb8a4", "#fbf5e8"] }, monkey: { turn: -0.25, wear: ["#ffb81f", "#d8262c"] },
  rooster: { turn: 0, wear: ["#d4145a", "#ffab2e"] }, dog: { turn: 0.25, wear: ["#2f7fc4", "#eef4f8"] }, pig: { turn: -0.25, wear: ["#263a8c", "#d8322a"] },
};
/** `form` is one of the rebuilds, or nothing for the character as they were. */
function sprite(sign, blink, form) {
  const E = EVIL[form];
  K = E ? { ...ZODIAC[sign], ...E.lights } : ZODIAC[sign]; seed = 5;
  const print = (o) => (E ? rebuilt({ ...PIXEL, ...o }, E, sign, true) : { ...PIXEL, ...o });
  const { turn, flip, wear } = SPRITES[sign], N = GRID * CELL;
  // Once to see how big it is, once to size.
  const draw = (s, x, y) => {
    S = print({ line: PIXEL.line / Math.sqrt(s), eyes: [] });
    const c = begin(N, N);
    part([[0, N + 60, 1], [N * 0.08, N * 0.93], [N * 0.3, N * 0.84], [N * 0.7, N * 0.84], [N * 0.92, N * 0.93], [N, N + 60, 1]], wear[0], { depth: 34 });
    part([[N * 0.28, N * 0.84], [N * 0.4, N * 0.76], [N * 0.6, N * 0.76], [N * 0.72, N * 0.84], [N * 0.62, N + 60], [N * 0.38, N + 60]], wear[1], { depth: 26 });
    at(x, y, s, 0, () => { W = turn ? turning({ yaw: turn, muzzle: [0, 100, 90, 80, 60], R: 210 }) : null; E ? headWith() : K.head(); W = null; }, flip);
    return c;
  };
  const probe = () => { S = print({ eyes: [] }); const c = begin(1000, 1000); at(500, 520, 1, 0, () => { W = turn ? turning({ yaw: turn, muzzle: [0, 100, 90, 80, 60], R: 210 }) : null; E ? headWith() : K.head(); W = null; }, flip); const d = g.getImageData(0, 0, 1000, 1000).data; const b = [1e4, 1e4, 0, 0]; for (let j = 0; j < 1000; j += 2) for (let i = 0; i < 1000; i += 2) if (d[(j * 1000 + i) * 4 + 3] > 40) { b[0] = Math.min(b[0], i); b[1] = Math.min(b[1], j); b[2] = Math.max(b[2], i); b[3] = Math.max(b[3], j); } return b; };
  const [x0, y0, x1, y1] = probe(), pad = 1.5 * CELL;
  // A long mane or beard may leave the square; a face may not be made small for it.
  const s = Math.max(0.78, Math.min((N - 2 * pad) / (x1 - x0), (N * 0.93 - pad) / (y1 - y0), 1.4));
  const x = Math.max(pad - (x0 - 500) * s, Math.min(N / 2, N - pad - (x1 - 500) * s)) , y = pad - (y0 - 520) * s;
  const cx = (x1 - x0) * s > N - 2 * pad ? N / 2 : x;
  const big = draw(s, cx, y).getContext("2d").getImageData(0, 0, N, N).data, eyes = S.eyes;
  const cells = Array.from({ length: GRID * GRID }, (_, i) => {
    const seen = new Map(); let none = 0;
    for (let b = 0; b < CELL; b++) for (let a = 0; a < CELL; a++) { const o = ((Math.floor(i / GRID) * CELL + b) * N + (i % GRID) * CELL + a) * 4; if (big[o + 3] < 200) { none++; continue; } const k = (big[o] << 16) | (big[o + 1] << 8) | big[o + 2]; seen.set(k, (seen.get(k) ?? 0) + 1); }
    if (none > (CELL * CELL) / 2) return null;
    const dark = parseInt(DARK.slice(1), 16), most = [...seen].sort((p, q) => q[1] - p[1])[0][0];
    return (seen.get(dark) ?? 0) > CELL * CELL * 0.4 ? dark : most;
  }).map((v) => (v === null ? null : "#" + v.toString(16).padStart(6, "0")));
  const get = (i, j) => (i < 0 || j < 0 || i >= GRID || j >= GRID ? null : cells[j * GRID + i]);
  // A lone dark cell is the end of a line, not a mark.
  const around = (i, j) => [-1, 0, 1].flatMap((q) => [-1, 0, 1].map((p) => (p || q ? get(i + p, j + q) : null))).filter(Boolean);
  const clean = cells.map((v, n) => { if (v !== DARK) return v; const near = around(n % GRID, Math.floor(n / GRID)); if (near.length < 7 || near.filter((k) => k === DARK).length > 1) return v; return near.filter((k) => k !== DARK).sort((p, q) => near.filter((k) => k === q).length - near.filter((k) => k === p).length)[0] ?? v; });
  const edged = clean.map((c, i) => { const [a, b] = [i % GRID, Math.floor(i / GRID)]; return c ?? ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([p, q]) => get(a + p, b + q)) ? DARK : null); });
  const c = begin(GRID, GRID), dot = (i, j, v) => { g.fillStyle = v; g.fillRect(i, j, 1, 1); };
  edged.forEach((v, i) => v && dot(i % GRID, Math.floor(i / GRID), v));
  if (E) { E.pixels(dot, eyes.map(([x, y, side]) => [Math.round(x / CELL), Math.round(y / CELL), side]), blink, SPOTS[sign]); return c; }
  for (const [ex, ey, , iris] of eyes) {
    const i = Math.round(ex / CELL) - 2, j = Math.round(ey / CELL) - 1;
    for (let a = 0; a < 4; a++) dot(i + a, j + (blink ? 1 : -1), DARK);
    if (blink) { const skin = get(i + 1, j + 3) ?? DARK; for (let b = -1; b < 3; b++) for (let a = 0; a < 4; a++) if (b !== 1) dot(i + a, j + b, skin); continue; }
    for (let b = 0; b < 2; b++) { dot(i, j + b, "#fff6e0"); dot(i + 1, j + b, iris); dot(i + 2, j + b, DARK); dot(i + 3, j + b, "#fff6e0"); }
    dot(i + 1, j, "#ffffff");
    for (let a = 0; a < 4; a++) dot(i + a, j + 2, DARK);
  }
  return c;
}
/** Eyes open, then shut, side by side. */
function strip(sign, form) {
  const frames = [sprite(sign, false, form), sprite(sign, true, form)], c = begin(GRID * 2, GRID);
  frames.forEach((f, i) => g.drawImage(f, i * GRID, 0));
  return c.toDataURL("image/png");
}
function pixelSheet(signs, zoom, form) {
  const pics = signs.map((s) => [sprite(s, false, form), sprite(s, true, form)]), w = GRID * zoom;
  const c = begin(w * 6, w * 2 + GRID * 3); g.fillStyle = "#1c2b29"; g.fillRect(0, 0, c.width, c.height); g.imageSmoothingEnabled = false;
  pics.forEach(([a, b], i) => { g.drawImage(a, (i % 6) * w, Math.floor(i / 6) * w, w, w); g.drawImage(i % 2 ? b : a, i * GRID * 2.4, w * 2 + 10, GRID * 2, GRID * 2); });
  return c.toDataURL("image/png");
}
