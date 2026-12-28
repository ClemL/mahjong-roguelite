/**
 * Table sounds, synthesised with the Web Audio API.
 *
 * Everything is generated at runtime rather than loaded as audio files: the
 * cues are short and percussive, so synthesis costs a few lines and keeps the
 * deployment a single static bundle with no media to fetch.
 *
 * Browsers refuse to start audio before a user gesture, so the context is
 * created lazily on the first sound and resumed on demand; every call is a
 * no-op until then, and any failure is swallowed — sound is never load-bearing.
 */

/** Every cue there is. The first line is play itself; the rest are what gems, perks and upgrades do to it. */
export const SOUND_NAMES = [
  "discard", "draw", "claim", "kong", "win", "flourish", "washout",
  "gem", "out", "trade", "redraw", "reach", "thief", "bouquet", "gems", "whisker", "umbrella",
  "objective", "round", "pays", "buy", "perk", "shop",
] as const;

export type SoundName = (typeof SOUND_NAMES)[number];

let context: AudioContext | null = null;

function audio(): AudioContext | null {
  if (typeof window === "undefined") return null;
  try {
    if (!context) {
      const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return null;
      context = new Ctor();
    }
    return context;
  } catch {
    return null;
  }
}

/** A short filtered noise burst — the clack of a tile hitting the table. */
function clack(ctx: BaseAudioContext, at: number, gain: number, brightness: number): void {
  const length = Math.floor(ctx.sampleRate * 0.06);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) {
    // White noise under a steep exponential decay.
    data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, 7);
  }
  const source = ctx.createBufferSource();
  source.buffer = buffer;

  const band = ctx.createBiquadFilter();
  band.type = "bandpass";
  band.frequency.value = brightness;
  band.Q.value = 1.1;

  const amp = ctx.createGain();
  amp.gain.value = gain;

  source.connect(band).connect(amp).connect(ctx.destination);
  source.start(at);
  source.stop(at + 0.08);
}

/** A short pitched blip, used for the claim and win cues. */
function blip(ctx: BaseAudioContext, at: number, freq: number, seconds: number, gain: number): void {
  const osc = ctx.createOscillator();
  osc.type = "triangle";
  osc.frequency.setValueAtTime(freq, at);

  const amp = ctx.createGain();
  amp.gain.setValueAtTime(0.0001, at);
  amp.gain.exponentialRampToValueAtTime(gain, at + 0.012);
  amp.gain.exponentialRampToValueAtTime(0.0001, at + seconds);

  osc.connect(amp).connect(ctx.destination);
  osc.start(at);
  osc.stop(at + seconds + 0.02);
}

/** A tone that slides from one pitch to another. */
function glide(ctx: BaseAudioContext, at: number, from: number, to: number, seconds: number, gain: number, type: OscillatorType = "sine"): void {
  const osc = ctx.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(from, at);
  osc.frequency.exponentialRampToValueAtTime(to, at + seconds * 0.8);
  const amp = ctx.createGain();
  amp.gain.setValueAtTime(0.0001, at);
  amp.gain.exponentialRampToValueAtTime(gain, at + 0.015);
  amp.gain.exponentialRampToValueAtTime(0.0001, at + seconds);
  osc.connect(amp).connect(ctx.destination);
  osc.start(at);
  osc.stop(at + seconds + 0.02);
}

/** A struck bell: a pure note, and an overtone out of tune with it that dies sooner. */
function bell(ctx: BaseAudioContext, at: number, freq: number, seconds: number, gain: number): void {
  glide(ctx, at, freq, freq, seconds, gain);
  glide(ctx, at, freq * 2.76, freq * 2.76, seconds * 0.4, gain * 0.35);
}

/** Air moving past: noise swept from one brightness to another. */
function whoosh(ctx: BaseAudioContext, at: number, from: number, to: number, seconds: number, gain: number): void {
  const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * seconds), ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * Math.sin((Math.PI * i) / data.length);
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const band = ctx.createBiquadFilter();
  band.type = "bandpass";
  band.Q.value = 2.5;
  band.frequency.setValueAtTime(from, at);
  band.frequency.exponentialRampToValueAtTime(to, at + seconds);
  const amp = ctx.createGain();
  amp.gain.value = gain;
  source.connect(band).connect(amp).connect(ctx.destination);
  source.start(at);
}

/** In the key of the win's own run, since it is heard over the end of it. */
const PAY_NOTES = [1046.5, 1174.66, 1318.51, 1567.98, 1760, 2093, 2349.32, 2637.02];

/** How stale a cue may be. Past this the browser was waiting for a touch, and a pile of old cues would sound at once. */
const STALE_MS = 500;

/** Play a cue, `delay` milliseconds from now. `step` is which of a row it is, for one that climbs. */
export function playSound(name: SoundName, delay = 0, step = 0): void {
  const ctx = audio();
  if (!ctx) return;
  const play = () => soundOn(ctx, name, ctx.currentTime + delay / 1000, step);
  if (ctx.state !== "suspended") return play();
  const asked = Date.now();
  ctx.resume().then(
    () => {
      if (Date.now() - asked < STALE_MS) play();
    },
    () => {},
  );
}

/** Put a cue on any audio context, at a time of its own. */
export function soundOn(ctx: BaseAudioContext, name: SoundName, now: number, step = 0): void {
  try {
    switch (name) {
      case "discard":
        clack(ctx, now, 0.5, 1750);
        break;
      case "draw":
        clack(ctx, now, 0.16, 2600);
        break;
      case "claim":
        // A tile pulled back off the table, then a rising two-tone confirmation.
        clack(ctx, now, 0.34, 1500);
        blip(ctx, now + 0.05, 523.25, 0.1, 0.1);
        blip(ctx, now + 0.13, 784.0, 0.14, 0.1);
        break;
      case "kong":
        clack(ctx, now, 0.4, 1300);
        blip(ctx, now + 0.05, 392.0, 0.12, 0.11);
        blip(ctx, now + 0.15, 587.33, 0.18, 0.11);
        break;
      case "win": {
        // A pentatonic run — unmistakably different from a claim.
        const notes = [523.25, 659.25, 783.99, 1046.5];
        notes.forEach((f, i) => blip(ctx, now + i * 0.1, f, 0.34, 0.13));
        break;
      }
      case "flourish": {
        // A retold win: the win's run carried up another octave, then a held
        // chord under it, long enough to turn heads.
        const run = [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98, 2093.0];
        run.forEach((f, i) => blip(ctx, now + i * 0.08, f, 0.42, 0.12));
        [523.25, 659.25, 783.99].forEach((f) => blip(ctx, now + 0.6, f, 1.1, 0.07));
        break;
      }
      case "washout":
        blip(ctx, now, 349.23, 0.2, 0.1);
        blip(ctx, now + 0.16, 261.63, 0.34, 0.09);
        break;
      case "gem":
        // Glass rings, and the tile it turned away is knocked back.
        bell(ctx, now, 1567.98, 0.7, 0.12);
        bell(ctx, now + 0.09, 2349.32, 0.6, 0.09);
        clack(ctx, now + 0.32, 0.4, 1100);
        break;
      case "out":
        // Somebody's chair goes over, and their tiles after it.
        glide(ctx, now, 260, 85, 0.45, 0.2, "triangle");
        [0.12, 0.19, 0.24, 0.33, 0.37, 0.47].forEach((t, i) => clack(ctx, now + t, 0.34 - i * 0.04, 850 + (i % 3) * 350));
        break;
      case "trade":
        // Two voices change places.
        glide(ctx, now, 392, 784, 0.4, 0.1, "triangle");
        glide(ctx, now, 784, 392, 0.4, 0.1, "triangle");
        clack(ctx, now + 0.34, 0.34, 1500);
        clack(ctx, now + 0.42, 0.34, 1900);
        break;
      case "redraw":
        whoosh(ctx, now, 2600, 500, 0.22, 0.45);
        whoosh(ctx, now + 0.24, 500, 2600, 0.22, 0.45);
        clack(ctx, now + 0.46, 0.3, 2400);
        break;
      case "reach":
        // An arm all the way across, and the tile dragged home.
        whoosh(ctx, now, 350, 1500, 0.34, 0.5);
        glide(ctx, now + 0.05, 220, 660, 0.32, 0.09, "triangle");
        clack(ctx, now + 0.34, 0.4, 1300);
        break;
      case "thief":
        // Tiptoe, tiptoe, snatch.
        [329.63, 311.13, 293.66].forEach((f, i) => blip(ctx, now + i * 0.13, f, 0.07, 0.16));
        glide(ctx, now + 0.42, 600, 1900, 0.16, 0.1);
        break;
      case "bouquet":
        [698.46, 880, 1046.5, 1318.51, 1760].forEach((f, i) => glide(ctx, now + i * 0.07, f, f, 0.6, 0.07));
        break;
      case "gems":
        // A handful poured out.
        [2093, 2793.83, 2349.32, 3135.96, 2637.02].forEach((f, i) => bell(ctx, now + i * 0.065, f, 0.28, 0.07));
        break;
      case "whisker":
        // Something large stirs under the table.
        glide(ctx, now, 73.42, 110, 1, 0.22, "sawtooth");
        glide(ctx, now, 146.83, 220, 1, 0.12, "triangle");
        bell(ctx, now + 0.45, 440, 0.7, 0.08);
        break;
      case "umbrella":
        // It opens, and the rain drips off it.
        whoosh(ctx, now, 500, 1100, 0.14, 0.5);
        [1150, 860, 1010, 740].forEach((f, i) => glide(ctx, now + 0.2 + i * 0.11, f * 0.7, f * 1.3, 0.07, 0.13));
        break;
      case "objective":
        bell(ctx, now, 880, 0.5, 0.14);
        bell(ctx, now + 0.16, 1318.51, 0.8, 0.14);
        break;
      case "round":
        // Three short and one long, as trumpets do it.
        [392, 392, 392].forEach((f, i) => blip(ctx, now + i * 0.11, f, 0.1, 0.13));
        [523.25, 659.25, 783.99].forEach((f) => blip(ctx, now + 0.35, f, 0.95, 0.1));
        break;
      case "pays":
        // A coin flicked up, each upgrade a note above the last.
        blip(ctx, now, PAY_NOTES[Math.min(step, PAY_NOTES.length - 1)] * 0.75, 0.06, 0.1);
        blip(ctx, now + 0.05, PAY_NOTES[Math.min(step, PAY_NOTES.length - 1)] * 1.5, 0.22, 0.12);
        break;
      case "buy":
        // The drawer, then the till.
        clack(ctx, now, 0.4, 700);
        clack(ctx, now + 0.07, 0.3, 1000);
        bell(ctx, now + 0.13, 1975.53, 0.7, 0.12);
        break;
      case "perk":
        [293.66, 440, 587.33, 880].forEach((f, i) => blip(ctx, now + i * 0.05, f, 0.7, 0.08));
        break;
      case "shop":
        // Coins dropped on the counter, the last one settling.
        [1864.66, 1661.22, 1479.98, 1396.91, 1396.91, 1396.91].forEach((f, i) => bell(ctx, now + [0, 0.12, 0.21, 0.28, 0.33, 0.37][i], f, 0.12, 0.1));
        break;
    }
  } catch {
    // A failed cue must never interrupt play.
  }
}

/** Nudge the audio context awake from a user gesture. */
export function primeAudio(): void {
  const ctx = audio();
  if (ctx?.state === "suspended") ctx.resume().catch(() => {});
}
