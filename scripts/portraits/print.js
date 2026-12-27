/** One character, in one style, onto a fresh canvas. */
function begin(w, h) { const c = document.createElement("canvas"); c.width = w; c.height = h; g = c.getContext("2d"); return c; }

/** A way of printing, with one of the rebuilds over it. */
function rebuilt(base, E, sign, mini) {
  const s = { ...base, ...E.print, evil: E, sign, mini };
  // Light and shade are worked out from the darkened colour, or the old one shows along every edge.
  for (const k of ["shade", "core", "light", "glint"]) if (base[k]) s[k] = (c) => base[k](s.paint(c));
  return s;
}
/** A head with its rebuild: whatever replaces the face is cut to the face. */
function headWith() {
  const at = SPOTS[S.sign]; S.seen = [];
  layer(K.head, () => S.evil.face(...S.seen.at(at.near ?? -1), at.side ?? 1, S.seen));
  S.evil.crown?.();
}
function figure(sign, style, mini) {
  const E = EVIL[style];
  K = E ? { ...ZODIAC[sign], ...E.lights } : ZODIAC[sign];
  S = E ? rebuilt(STYLES.underworld, E, sign, mini) : { ...STYLES[style], mini };
  if (mini) S.line *= 1.7;
  seed = [...sign].reduce((n, c) => n * 31 + c.charCodeAt(0), 7) | 0;
  const c = begin(1500, 1500);
  g.translate(250, 250);
  const P = POSES[sign];
  E?.back?.(...SPOTS[sign].back); P.back?.(); P.body();
  // What the head throws on the chest, away from the light.
  drop(oval(P.head[0] - 40, P.head[1] + 210 * P.head[2], 190 * P.head[2], 150 * P.head[2]), 0.5);
  if (E) { const [x, y] = SPOTS[sign].chest; at(x, y, SPOTS[sign].k ?? 1, 0, () => E.chest(0, 0)); }
  headOf(P.head, P.turn, P.flip);
  sink();
  P.front?.();
  S.finish?.();
  return stand(c);
}
/** Nothing they hold is cut off at the sides: the figure is brought in until it fits, and stands on the bottom edge. */
function stand(c) {
  const px = c.getContext("2d").getImageData(0, 0, 1500, 1450).data;
  let [x0, y0, x1] = [1500, 1500, 0];
  for (let y = 0; y < 1450; y += 2) for (let x = 0; x < 1500; x += 2) if (px[(y * 1500 + x) * 4 + 3] > 20) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); }
  const k = Math.min(1.05, 972 / (x1 - x0), 1176 / (1450 - y0));
  const out = begin(1000, 1200);
  g.imageSmoothingQuality = "high";
  g.setTransform(k, 0, 0, k, 500 - (k * (x0 + x1)) / 2, 1200 - k * 1450);
  g.drawImage(c, 0, 0);
  g.resetTransform();
  return out;
}
/** The head has more in it than anything else its size, so its lines are kept from thinning with it. */
function headOf([x, y, s, r], turn, flip) {
  const w = S.line; S.line = w / Math.pow(s, 0.45);
  at(x, y, s, r, () => { W = turn ? turning(turn) : null; if (S.evil) headWith(); else K.head(); W = null; }, flip);
  S.line = w;
}
/** The foot of the figure goes into the dark, which leaves the face to look at. */
function sink() {
  const f = g.createLinearGradient(0, 940, 0, 1200);
  f.addColorStop(0, alpha(S.poolHex, 0)); f.addColorStop(1, alpha(S.poolHex, S.sink));
  g.save(); g.globalCompositeOperation = "source-atop"; g.fillStyle = f; g.fillRect(-250, 940, 1500, 260); g.restore();
}
/** The figure again in solid ink, fattened, so it stands off whatever is behind it. */
function halo(c, width, color) {
  const out = begin(1000, 1200);
  if (S.evil) {
    // Spilled light is not part of the shape: only what is nearly solid gets an edge.
    const q = document.createElement("canvas"); q.width = 1000; q.height = 1200; const k = q.getContext("2d"), d = c.getContext("2d").getImageData(0, 0, 1000, 1200);
    for (let i = 3; i < d.data.length; i += 4) d.data[i] = d.data[i] > 235 ? 255 : 0;
    k.putImageData(d, 0, 0); c = q;
  }
  for (let i = 0; i < 24; i++) g.drawImage(c, width * Math.cos((i / 24) * 6.283), width * Math.sin((i / 24) * 6.283));
  g.globalCompositeOperation = "source-in"; g.fillStyle = color; g.fillRect(0, 0, 1000, 1200);
  return out;
}
function bust(sign, style) {
  const f = figure(sign, style, false), edge = halo(f, style === "inkwash" ? 3 : 7, style === "lacquer" ? "#0a0507" : S.poolHex);
  const c = begin(1000, 1200);
  S.backdrop?.(); S.finish?.();
  g.drawImage(edge, 0, 0); g.drawImage(f, 0, 0);
  return c;
}
function file(sign, style) {
  const b = bust(sign, style), c = begin(750, 900);
  g.imageSmoothingQuality = "high"; g.drawImage(b, 0, 0, 750, 900);
  return c.toDataURL("image/webp", 0.86);
}
/** Everything side by side, to look at. */
function sheet(signs, styles, cols, w) {
  const cells = signs.flatMap((s) => styles.map((t) => [s, t])), h = w * 1.2;
  const pics = cells.map(([s, t]) => bust(s, t));
  const c = begin(cols * w, Math.ceil(cells.length / cols) * h);
  g.imageSmoothingQuality = "high";
  g.fillStyle = "#1c2b29"; g.fillRect(0, 0, c.width, c.height);
  pics.forEach((b, i) => { const x = (i % cols) * w, y = Math.floor(i / cols) * h; g.drawImage(b, x, y, w, h); });
  return c.toDataURL("image/png");
}
