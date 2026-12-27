/** The four ways of printing a portrait. A character is drawn once; these decide what that looks like. */
const PAPER = "#ecdcb9";
const STYLES = {
  // Saturated flats, hard shade, spotted blacks and a burning rim.
  underworld: {
    line: 1.2, wobble: 0.18, black: 1.35, plane: 0.8, sink: 0.8, feather: true, rimWidth: 9, slip: 0,
    ink: "#0d0710", mark: "#120912", pool: "#140a16", poolHex: "#140a16",
    paint: (c) => c,
    shade: (c) => mix(mix(c, K.shade, 0.5), "#1a0a20", 0.24),
    light: (c) => mix(c, "#fff0c8", 0.34),
    rim: () => K.rim, glow: (c) => c,
    backdrop() {
      const f = g.createRadialGradient(500, 470, 40, 500, 470, 470);
      f.addColorStop(0, mix(K.bg, "#ffffff", 0.18)); f.addColorStop(0.62, K.bg); f.addColorStop(1, mix(K.bg, "#0d0710", 0.55));
      disc(f, "#0d0710"); rays(alpha("#0d0710", 0.26)); flames(K.rim, "#0d0710");
    },
  },
  // Black and vermilion lacquer, everything drawn in gold leaf.
  lacquer: {
    line: 0.72, wobble: 0.1, black: 0.6, plane: 0.5, sink: 0.6, feather: false, rimWidth: 5, slip: 0,
    ink: "#e2b04a", mark: "#c98f2c", pool: "#0a0507", poolHex: "#0a0507",
    paint: (c) => { const l = lum(c); const dark = mix("#12080a", mix("#5b1013", c, 0.22), Math.min(1, l * 1.05)); return sat(c) > 0.62 && l > 0.2 ? mix(dark, "#a3171a", 0.6) : l > 0.72 ? mix("#d8b878", "#f4e3b4", (l - 0.72) * 3) : dark; },
    shade: (c) => mix(S.paint(c), "#080305", 0.5),
    light: (c) => mix(S.paint(c), "#f1c564", 0.34),
    rim: () => "#d2451f", glow: () => "#ffcf5a",
    backdrop() {
      const f = g.createLinearGradient(0, 60, 0, 900);
      f.addColorStop(0, "#b01c1a"); f.addColorStop(1, "#4d0a0f");
      disc(f, "#e2b04a"); waves("#e2b04a"); 
    },
  },
  // A keyline and a few pigments, printed a hair out of register on paper.
  woodblock: {
    line: 0.86, wobble: 0.08, black: 0, plane: 0.24, sink: 0.25, feather: false, rimWidth: 0, slip: 3.5, even: true,
    ink: "#22253a", mark: "#2b2c42", pool: "#22253a", poolHex: "#22253a",
    paint: (c) => mix(mix(c, "#8a7a5e", 0.3), PAPER, 0.2),
    shade: null, light: null, rim: null, glow: (c) => mix(c, "#8a4a2e", 0.2),
    grade: (f, c) => { f.addColorStop(0, alpha(PAPER, 0.42)); f.addColorStop(0.42, alpha(PAPER, 0)); f.addColorStop(0.62, alpha("#22304f", 0)); f.addColorStop(1, alpha("#22304f", 0.55)); },
    backdrop() {
      const f = g.createLinearGradient(0, 60, 0, 880);
      f.addColorStop(0, mix(K.bg, "#b9462f", 0.62)); f.addColorStop(0.75, PAPER);
      disc(f, "#22253a", 4); waves("#22253a", 0.55);
    },
    finish() { grain("#3a2a1c", 0.13); },
  },
  // Ink and water, with one colour left in.
  inkwash: {
    line: 1.2, wobble: 0.42, black: 0.8, plane: 0.42, sink: 0, feather: true, rimWidth: 0, slip: 0,
    ink: "#17171b", mark: "#1c1c21", pool: "#1b1b20", poolHex: "#1b1b20",
    paint: (c) => { const v = lum(c); const grey = mix("#34353b", "#f4f0e6", Math.min(1, 0.16 + v * 1.05)); return sat(c) > 0.7 && rgb(c)[0] > 3 * rgb(c)[1] && v > 0.27 ? "#b3261e" : mix(grey, c, 0.1); },
    shade: (c) => alpha("#26272d", 0.34), light: (c) => alpha("#fffdf6", 0.55), rim: null, glow: () => "#d8321f",
    grade: (f) => { f.addColorStop(0, alpha("#fffdf6", 0.5)); f.addColorStop(0.5, alpha("#26272d", 0)); f.addColorStop(1, alpha("#26272d", 0.5)); },
    backdrop() {
      g.save(); g.filter = "blur(5px)";
      for (let i = 0; i < 5; i++) { g.strokeStyle = alpha("#26272d", 0.12 + rnd() * 0.16); g.lineWidth = 20 + rnd() * 46; g.beginPath(); g.arc(500 + rnd() * 14, 470 + rnd() * 14, 390 - i * 9, rnd() * 6, rnd() * 6 + 5); g.stroke(); }
      g.restore();
      g.fillStyle = "#f1ebdd"; g.beginPath(); g.arc(500, 470, 372, 0, 7); g.fill();
      g.save(); g.filter = "blur(16px)"; g.fillStyle = alpha("#b3261e", 0.85); g.beginPath(); g.arc(690, 250, 84, 0, 7); g.fill(); g.restore();
    },
    finish() { grain("#17171b", 0.1); },
  },
};

function disc(fill, edge, w = 12) {
  g.fillStyle = fill; g.beginPath(); g.arc(500, 470, 418, 0, 7); g.fill();
  g.strokeStyle = edge; g.lineWidth = w; g.stroke();
}
function rays(c) {
  g.save(); g.beginPath(); g.arc(500, 470, 412, 0, 7); g.clip(); g.fillStyle = c;
  for (let i = 0; i < 22; i++) { const a = (i / 22) * 6.283 + 0.1, w = 0.055 + rnd() * 0.05; g.beginPath(); g.moveTo(500, 470); g.lineTo(500 + 600 * Math.cos(a - w), 470 + 600 * Math.sin(a - w)); g.lineTo(500 + 600 * Math.cos(a + w), 470 + 600 * Math.sin(a + w)); g.fill(); }
  g.restore();
}
/** Tongues of flame licking off the disc, all leaning one way. */
function flames(c, edge) {
  for (let i = 0; i < 30; i++) {
    const a = Math.PI * (0.92 + (i / 29) * 1.2) , r = 412, len = 30 + rnd() * 52;
    const l = curve(lock(500 + r * Math.cos(a), 470 + r * Math.sin(a), 46, len, a + Math.PI / 2, 0.55), true);
    g.fillStyle = c; g.fill(pathOf(l)); g.strokeStyle = edge; g.lineWidth = 6; g.lineJoin = "round"; g.stroke(pathOf(l));
  }
  g.strokeStyle = c; g.lineWidth = 9; g.beginPath(); g.arc(500, 470, 408, 0, 7); g.stroke();
}
/** Seigaiha: rows of overlapping waves. */
function waves(c, a = 0.5) {
  g.save(); g.beginPath(); g.arc(500, 470, 408, 0, 7); g.clip(); g.strokeStyle = alpha(c, a); g.lineWidth = 3;
  const bg = g.fillStyle;
  for (let row = 0; row < 14; row++) for (let i = -1; i < 11; i++) for (const r of [48, 33, 18]) { g.beginPath(); g.arc(60 + i * 96 + (row % 2) * 48, 470 + row * 32, r, Math.PI, 0); g.stroke(); }
  g.restore();
}
/** Wood or paper fibre, over whatever has been painted and nothing else. */
function grain(c, a) {
  g.save(); g.globalCompositeOperation = "source-atop";
  for (let i = 0; i < 900; i++) { const y = rnd() * 1200, x = rnd() * 1000, l = 40 + rnd() * 240; g.strokeStyle = alpha(rnd() < 0.5 ? c : PAPER, a * rnd() * 1.6); g.lineWidth = 0.6 + rnd() * 2.2; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + l / 2, y + rnd() * 8 - 4, x + l, y + rnd() * 6 - 3); g.stroke(); }
  g.restore();
}
