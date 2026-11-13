// make-sounds.mjs — the kit's sample sounds in assets/sounds/, synthesized from numbers:
//   step.wav — a footstep: a short thump with a gritty tail (Game.js, while the character runs).
//   chain.wav — «Рвануть цепь» (M02): a rattle of links, then the iron lamp's clank.
//   potion.wav — the healing potion (M02): a cork pop and three glugs.
//   door.wav — a heavy door (M03): a low wooden creak and the thud of it swinging open.
//   rumble.wav — the vault shifts (M04): a deep stone grind that swells and settles.
//   coins.wav — the bag of the sortie rings (M12): a short cluster of bright coin clinks.
// Generated — no source file, no licence questions; replace it with a recording. Other files in
// assets/sounds are ordinary assets — this tool does not touch them.
// An effect of your own is a few lines here: an oscillator or noise() × an envelope -> writeWav.
// A LOOPED sound must not click at the seam: make the noise and the envelope periodic over the
// loop and run the filter one loop ahead of the part you keep (see loopedNoise).
//
//   node tools/make-sounds.mjs          # writes the files
//   node tools/make-sounds.mjs --check  # exit 1 if a file on disk differs
//
// WAV: PCM 16 bit, mono, 22050 Hz — small files, plenty for effects.
import fs from 'node:fs';
import path from 'node:path';
import url from 'node:url';

const ROOT = path.resolve(path.dirname(url.fileURLToPath(import.meta.url)), '..');
const OUT_DIR = path.join(ROOT, 'assets', 'sounds');
const RATE = 22050;

// White noise −1..1 from a seed: the same bytes on every run (a plain LCG, 32 bit).
function noise(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 0x80000000 - 1;
  };
}

// One-pole low-pass: k 0..1, smaller — duller.
function lowpass(k) {
  let y = 0;
  return (x) => (y += k * (x - y));
}

// A footstep, 0.14 s: a sine thump sliding 110 -> 55 Hz plus dull noise, both dying fast.
function step() {
  const n = Math.round(RATE * 0.14), out = new Float64Array(n);
  const rnd = noise(7), lp = lowpass(0.25);
  let phase = 0;
  for (let i = 0; i < n; i++) {
    const t = i / RATE;
    phase += 2 * Math.PI * (55 + 55 * Math.exp(-t * 40)) / RATE;
    const attack = Math.min(1, t / 0.004);
    out[i] = attack * (0.8 * Math.sin(phase) * Math.exp(-t * 38) + 0.5 * lp(rnd()) * Math.exp(-t * 55));
  }
  return out;
}

// A looped ambience (wind, blades, a machine), seconds long: dull noise that swells twice per
// loop. The noise sequence and the swell are periodic over the loop, and the filter runs one
// loop ahead of the part that is kept — its state at the end equals its state at the start,
// so the loop point is inaudible.
export function loopedNoise(seconds = 2, seed = 11, cutoff = 0.06, gain = 3.2) {
  const n = Math.round(RATE * seconds), out = new Float64Array(n), seq = new Float64Array(n);
  const rnd = noise(seed), lp = lowpass(cutoff);
  for (let i = 0; i < n; i++) seq[i] = rnd();
  for (let i = 0; i < 2 * n; i++) {
    const v = lp(seq[i % n]);
    if (i < n) continue;
    const swell = Math.sin(2 * Math.PI * (i - n) / n);
    out[i - n] = v * (0.35 + 0.65 * swell * swell) * gain;
  }
  return out;
}

// A struck piece of iron: a few inharmonic partials with their own decays (a bell-ish clank).
function clank(out, at, gain, base, seed) {
  const parts = [[1, 1.0, 9], [2.76, 0.6, 14], [5.4, 0.35, 22], [8.9, 0.2, 30]];
  const rnd = noise(seed), hp = lowpass(0.6);
  const i0 = Math.round(at * RATE);
  for (let i = i0; i < out.length; i++) {
    const t = (i - i0) / RATE;
    let v = 0;
    for (const [m, a, d] of parts) v += a * Math.sin(2 * Math.PI * base * m * t) * Math.exp(-t * d);
    const n = rnd() - hp(rnd());                       // a bright noise click on the hit
    out[i] += gain * (Math.min(1, t / 0.002) * v * 0.45 + n * 0.5 * Math.exp(-t * 90));
  }
}

// «Рвануть цепь», 0.9 s: the yank rattles the links (short bright ticks), the lamp hits iron at
// 0.38 s (the gym's impact beat) and rattles once more on the floor.
function chain() {
  const out = new Float64Array(Math.round(RATE * 0.9)), r = noise(23);
  for (let k = 0; k < 9; k++) clank(out, 0.012 + k * 0.032 + 0.008 * r(), 0.18, 1400 + 500 * r(), 31 + k);
  clank(out, 0.38, 0.9, 210, 5);
  clank(out, 0.385, 0.5, 330, 6);
  for (let k = 0; k < 5; k++) clank(out, 0.62 + k * 0.045, 0.14, 1200 + 400 * r(), 61 + k);
  return out;
}

// The potion, 0.75 s: a cork pop, then three glugs — a sine whose pitch rises inside a bubble.
function potion() {
  const out = new Float64Array(Math.round(RATE * 0.75)), rnd = noise(5), lp = lowpass(0.3);
  for (let i = 0; i < Math.round(RATE * 0.05); i++) {
    const t = i / RATE;
    out[i] += 0.6 * Math.sin(2 * Math.PI * 520 * t * (1 - 3 * t)) * Math.exp(-t * 80) + 0.3 * lp(rnd()) * Math.exp(-t * 120);
  }
  [[0.2, 170], [0.36, 150], [0.52, 190]].forEach(([at, f]) => {
    let phase = 0;
    const i0 = Math.round(at * RATE), n = Math.round(RATE * 0.11);
    for (let i = 0; i < n; i++) {
      const t = i / RATE;
      phase += 2 * Math.PI * f * (1 + 2.2 * t / 0.11) / RATE;
      out[i0 + i] += 0.55 * Math.sin(phase) * Math.sin(Math.PI * t / 0.11);
    }
  });
  return out;
}

// A heavy door, 0.6 s: a creak — a buzzy tone sliding down with a slow wobble — then a dull thud.
function door() {
  const out = new Float64Array(Math.round(RATE * 0.6)), rnd = noise(41), lp = lowpass(0.08);
  let phase = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / RATE;
    phase += 2 * Math.PI * (180 - 90 * t + 18 * Math.sin(t * 31)) / RATE;
    const env = Math.min(1, t / 0.03) * Math.exp(-t * 3.5) * (t < 0.42 ? 1 : 0);
    const buzz = Math.sign(Math.sin(phase)) * 0.25 + Math.sin(phase * 2) * 0.2;
    out[i] = env * buzz * (0.6 + 0.4 * lp(rnd()) * 4);
    if (t >= 0.42) { const u = t - 0.42; out[i] += 0.7 * Math.sin(2 * Math.PI * 70 * u) * Math.exp(-u * 30) + 0.3 * lp(rnd()) * Math.exp(-u * 40); }
  }
  return out;
}

// The vault shifts, 1.6 s: low filtered noise with a slow swell and a grinding wobble.
function rumble() {
  const out = new Float64Array(Math.round(RATE * 1.6)), rnd = noise(77), lp1 = lowpass(0.02), lp2 = lowpass(0.05);
  let phase = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / RATE;
    phase += 2 * Math.PI * (38 + 6 * Math.sin(t * 7)) / RATE;
    const env = Math.min(1, t / 0.25) * Math.exp(-Math.max(0, t - 0.6) * 2.4);
    const grind = lp2(rnd()) * (0.6 + 0.4 * Math.sin(t * 23));
    out[i] = env * (6 * lp1(rnd()) + 0.35 * Math.sin(phase) + 1.6 * grind);
  }
  return out;
}

// Coins in a bag, 0.35 s: a few small bright clinks (high inharmonic pings), tiny and fast.
function coins() {
  const out = new Float64Array(Math.round(RATE * 0.35)), r = noise(91);
  for (let k = 0; k < 6; k++) clank(out, 0.01 + k * 0.045 + 0.02 * r(), 0.22 - k * 0.02, 2600 + 900 * r(), 120 + k);
  return out;
}

// Samples −1..1 -> the bytes of a WAV file.
function writeWav(samples) {
  const data = Buffer.alloc(samples.length * 2);
  for (let i = 0; i < samples.length; i++) {
    data.writeInt16LE(Math.round(Math.max(-1, Math.min(1, samples[i])) * 32767), i * 2);
  }
  const head = Buffer.alloc(44);
  head.write('RIFF', 0, 'latin1');
  head.writeUInt32LE(36 + data.length, 4);
  head.write('WAVEfmt ', 8, 'latin1');
  head.writeUInt32LE(16, 16);          // fmt chunk size
  head.writeUInt16LE(1, 20);           // PCM
  head.writeUInt16LE(1, 22);           // mono
  head.writeUInt32LE(RATE, 24);
  head.writeUInt32LE(RATE * 2, 28);    // bytes per second
  head.writeUInt16LE(2, 32);           // bytes per sample frame
  head.writeUInt16LE(16, 34);          // bits
  head.write('data', 36, 'latin1');
  head.writeUInt32LE(data.length, 40);
  return Buffer.concat([head, data]);
}

// File name -> bytes. Only what this tool owns: other files in assets/sounds are left alone.
function buildSounds() {
  return { 'step.wav': writeWav(step()), 'chain.wav': writeWav(chain()), 'potion.wav': writeWav(potion()), 'door.wav': writeWav(door()), 'rumble.wav': writeWav(rumble()), 'coins.wav': writeWav(coins()) };
}

export { buildSounds, OUT_DIR, RATE };

if (process.argv[1] && path.resolve(process.argv[1]) === url.fileURLToPath(import.meta.url)) {
  const sounds = buildSounds(), check = process.argv.includes('--check');
  let differs = false;
  fs.mkdirSync(OUT_DIR, { recursive: true });
  for (const [name, bytes] of Object.entries(sounds)) {
    const file = path.join(OUT_DIR, name);
    if (check) {
      const same = fs.existsSync(file) && fs.readFileSync(file).equals(bytes);
      console.log(name + (same ? ' is up to date' : ' differs from the generator'));
      differs = differs || !same;
    } else {
      fs.writeFileSync(file, bytes);
      console.log(`${path.relative(ROOT, file).split(path.sep).join('/')}: ${bytes.length} bytes, ${((bytes.length - 44) / 2 / RATE).toFixed(2)} s`);
    }
  }
  if (check) process.exit(differs ? 1 : 0);
}
