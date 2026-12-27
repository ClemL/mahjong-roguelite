/** Drawn a little small and standing on the bottom edge, so fans, banners and manes have room at the sides. */
const FIT = { k: 0.84, x: 80, y: 192 };
const fit = () => g.setTransform(FIT.k, 0, 0, FIT.k, FIT.x, FIT.y);

/** One character, in one style, onto a fresh canvas. */
function begin(w, h) { const c = document.createElement("canvas"); c.width = w; c.height = h; g = c.getContext("2d"); return c; }

function figure(sign, style, mini) {
  K = ZODIAC[sign];
  S = { ...STYLES[style], mini };
  if (mini) S.line *= 1.7;
  seed = [...sign].reduce((n, c) => n * 31 + c.charCodeAt(0), 7) | 0;
  const c = begin(1000, 1200);
  fit();
  K.back?.();
  K.body();
  // The jaw's shadow, falling away from the light.
  if (K.jaw !== 0) drop(K.jaw ?? [[330, 600], [350, 760], [440, 850], [520, 870], [610, 800], [670, 660], [500, 560]], 0.55);
  at(...K.at, K.head);
  sink();
  K.front?.();
  S.finish?.();
  return c;
}
/** The foot of the figure goes into the dark, which leaves the face to look at. */
function sink() {
  const f = g.createLinearGradient(0, 860, 0, 1200);
  f.addColorStop(0, alpha(S.poolHex, 0)); f.addColorStop(1, alpha(S.poolHex, S.sink));
  g.save(); g.globalCompositeOperation = "source-atop"; g.fillStyle = f; g.fillRect(-200, 860, 1400, 340); g.restore();
}
/** The figure again in solid ink, fattened, so it stands off whatever is behind it. */
function halo(c, width, color) {
  const out = begin(1000, 1200);
  for (let i = 0; i < 24; i++) g.drawImage(c, width * Math.cos((i / 24) * 6.283), width * Math.sin((i / 24) * 6.283));
  g.globalCompositeOperation = "source-in"; g.fillStyle = color; g.fillRect(0, 0, 1000, 1200);
  return out;
}
function bust(sign, style) {
  const f = figure(sign, style, false), edge = halo(f, style === "inkwash" ? 3 : 7, style === "lacquer" ? "#0a0507" : S.poolHex);
  const c = begin(1000, 1200);
  fit(); S.backdrop(); S.finish?.(); g.resetTransform();
  g.drawImage(edge, 0, 0); g.drawImage(f, 0, 0);
  return c;
}
/** The head alone in a medallion, drawn with a heavier line so it holds at 40 pixels. */
function mini(sign, style, size = 192) {
  const f = figure(sign, style, true), edge = halo(f, 10, style === "lacquer" ? "#0a0507" : S.poolHex);
  const back = begin(1000, 1200); S.backdrop();
  const [x, y, r] = (K.mini ?? [K.at[0], K.at[1] - 10, 330]).map((v, i) => v * FIT.k + [FIT.x, FIT.y, 0][i]);
  const c = begin(size, size), k = size / 2 / (r * 1.06);
  g.beginPath(); g.arc(size / 2, size / 2, size / 2 - 5, 0, 7); g.save(); g.clip();
  g.imageSmoothingQuality = "high";
  g.drawImage(back, size / 2 - 500 * (size / 760), size / 2 - 470 * (size / 760), 1000 * (size / 760), 1200 * (size / 760));
  g.setTransform(k, 0, 0, k, size / 2 - x * k, size / 2 - y * k); g.drawImage(edge, 0, 0); g.drawImage(f, 0, 0);
  g.restore();
  g.lineWidth = 9; g.strokeStyle = S.poolHex; g.beginPath(); g.arc(size / 2, size / 2, size / 2 - 5, 0, 7); g.stroke();
  g.lineWidth = 4; g.strokeStyle = style === "lacquer" ? S.ink : style === "inkwash" ? "#b3261e" : K.acc; g.stroke();
  return c;
}
function files(sign, style) {
  const b = bust(sign, style), c = begin(750, 900);
  g.imageSmoothingQuality = "high"; g.drawImage(b, 0, 0, 750, 900);
  return { bust: c.toDataURL("image/webp", 0.86), mini: mini(sign, style).toDataURL("image/webp", 0.9) };
}
/** Everything side by side, to look at. */
function sheet(signs, styles, cols, w) {
  const cells = signs.flatMap((s) => styles.map((t) => [s, t])), h = w * 1.2;
  const pics = cells.map(([s, t]) => [bust(s, t), mini(s, t, 192)]);
  const c = begin(cols * w, Math.ceil(cells.length / cols) * h);
  g.imageSmoothingQuality = "high";
  g.fillStyle = "#1c2b29"; g.fillRect(0, 0, c.width, c.height);
  pics.forEach(([b, m], i) => { const x = (i % cols) * w, y = Math.floor(i / cols) * h; g.drawImage(b, x, y, w, h); g.drawImage(m, x + 6, y + 6, w * 0.17, w * 0.17); });
  return c.toDataURL("image/png");
}
