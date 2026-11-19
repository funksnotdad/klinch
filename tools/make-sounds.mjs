// make-sounds.mjs — the kit's sample sounds in assets/sounds/, synthesized from numbers:
//   step.wav — a footstep: a short thump with a gritty tail (Game.js, while the character runs).
//   chain.wav — «Рвануть цепь» (M02): a rattle of links, then the iron lamp's clank.
//   potion.wav — the healing potion (M02): a cork pop and three glugs.
//   door.wav — a heavy door (M03): a low wooden creak and the thud of it swinging open.
//   rumble.wav — the vault shifts (M04): a deep stone grind that swells and settles.
//   coins.wav — the bag of the sortie rings (M12): a short cluster of bright coin clinks.
//   amb_town.wav, amb_t1.wav … amb_t5.wav — #82 the ambiences (the 'music' channel, looped 12 s):
//   Кромка's wind; the sewers' drips; the ossuary's cold draught and far chains; the black water
//   of the Topi with a slow eerie drone; the Offices' dry room tone, a clock and paper; the
//   Judgment Hall's deep organ drone and a slow heartbeat. Every part is periodic over the loop.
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

// --- #82 the ambiences: 12 s loops, every part periodic over the loop ---------------------------

const AMB_SEC = 12;
// A frequency that completes whole cycles in the loop (no click at the seam).
const per = (f) => Math.max(1, Math.round(f * AMB_SEC)) / AMB_SEC;

// Dull wind: looped noise through two low-passes, its swell periodic (loopedNoise's trick).
function wind(out, seed, cutoff, gain, swells) {
  const n = out.length, seq = new Float64Array(n), rnd = noise(seed), lp1 = lowpass(cutoff), lp2 = lowpass(cutoff * 0.5);
  for (let i = 0; i < n; i++) seq[i] = rnd();
  for (let i = 0; i < 2 * n; i++) {
    const v = lp2(lp1(seq[i % n]));
    if (i < n) continue;
    const k = i - n, sw = 0.55 + 0.45 * Math.sin(2 * Math.PI * swells * k / n);
    out[k] += v * sw * gain;
  }
}

// A drone: partials [ratio, amp] over a base, a slow periodic vibrato and swell.
function drone(out, base, partials, gain, vib) {
  const n = out.length;
  const phases = partials.map(() => 0);
  for (let i = 0; i < n; i++) {
    const t = i / RATE, lfo = Math.sin(2 * Math.PI * per(0.25) * t), sw = 0.7 + 0.3 * Math.sin(2 * Math.PI * per(0.083) * t);
    let v = 0;
    partials.forEach(([r, a], k) => {
      const f = per(base * r);
      v += a * Math.sin(2 * Math.PI * f * t + (vib || 0) * lfo * (k + 1));
    });
    out[i] += v * sw * gain;
    void phases;
  }
}

// A one-shot added at time `at` (seconds), its tail wrapping round the loop's end.
function addWrapped(out, at, len, fn) {
  const n = out.length, i0 = Math.round(at * RATE), m = Math.round(len * RATE);
  for (let i = 0; i < m; i++) out[(i0 + i) % n] += fn(i / RATE);
}

// A drip: a short falling blip with a soft echo.
function drip(out, at, gain, f) {
  addWrapped(out, at, 0.5, (t) => {
    const blip = Math.sin(2 * Math.PI * (f + 900 * Math.exp(-t * 60)) * t) * Math.exp(-t * 45);
    const echo = t > 0.12 ? 0.35 * Math.sin(2 * Math.PI * f * (t - 0.12)) * Math.exp(-(t - 0.12) * 30) : 0;
    return gain * (blip + echo);
  });
}

function ambience(build) {
  const out = new Float64Array(RATE * AMB_SEC);
  build(out);
  let peak = 0;
  for (const v of out) peak = Math.max(peak, Math.abs(v));
  const k = peak > 0 ? 0.7 / peak : 1;
  for (let i = 0; i < out.length; i++) out[i] *= k;
  return out;
}

const ambTown = () => ambience((o) => { wind(o, 301, 0.03, 4, 2); wind(o, 302, 0.12, 0.6, 3); drone(o, 55, [[1, 0.05], [1.5, 0.03]], 1, 0); });
const ambT1 = () => ambience((o) => {
  wind(o, 311, 0.02, 2.2, 1); drone(o, 49, [[1, 0.06], [2, 0.02]], 1, 0.2);
  const r = noise(313);
  for (let k = 0; k < 14; k++) drip(o, (k * AMB_SEC / 14 + r() * 0.6 + AMB_SEC) % AMB_SEC, 0.12 + 0.06 * r(), 700 + 500 * r());
});
const ambT2 = () => ambience((o) => {
  wind(o, 321, 0.05, 3.2, 2); drone(o, 41, [[1, 0.07], [1.498, 0.03], [3, 0.012]], 1, 0.15);
  const r = noise(323);
  for (let k = 0; k < 4; k++) { const at = k * 3 + r() * 1.2; for (let c = 0; c < 4; c++) clankWrapped(o, at + c * 0.05, 0.05, 1500 + 700 * r(), 330 + k * 4 + c); }
});
const ambT3 = () => ambience((o) => {
  wind(o, 331, 0.015, 3, 3); drone(o, 110, [[1, 0.035], [1.0055, 0.035], [1.5, 0.015]], 1, 0.6);
  const r = noise(333);
  for (let k = 0; k < 7; k++) drip(o, (k * AMB_SEC / 7 + r() * 0.8) % AMB_SEC, 0.08, 420 + 260 * r());
});
const ambT4 = () => ambience((o) => {
  wind(o, 341, 0.04, 0.9, 1);
  for (let k = 0; k < AMB_SEC; k++) addWrapped(o, k + 0.5, 0.05, (t) => 0.09 * Math.sin(2 * Math.PI * 2400 * t) * Math.exp(-t * 160));     // a clock
  const r = noise(343), hp = lowpass(0.5);
  for (let k = 0; k < 5; k++) addWrapped(o, k * 2.4 + r() * 1.5, 0.35, (t) => 0.05 * (r() - hp(r())) * Math.sin(Math.PI * t / 0.35));     // paper
  drone(o, 60, [[1, 0.012]], 1, 0);
});
const ambT5 = () => ambience((o) => {
  drone(o, 41, [[1, 0.08], [1.5, 0.05], [2, 0.03], [3, 0.012]], 1, 0.1); wind(o, 351, 0.025, 1.6, 2);
  for (let k = 0; k < 3; k++) {
    const at = k * 4 + 1;
    addWrapped(o, at, 0.3, (t) => 0.35 * Math.sin(2 * Math.PI * 48 * t) * Math.exp(-t * 18));
    addWrapped(o, at + 0.28, 0.3, (t) => 0.25 * Math.sin(2 * Math.PI * 44 * t) * Math.exp(-t * 20));
  }
});

// A clank whose ring wraps round the loop (the ossuary's far chains).
function clankWrapped(out, at, gain, base, seed) {
  const parts = [[1, 1.0, 9], [2.76, 0.6, 14], [5.4, 0.35, 22]];
  const rnd = noise(seed);
  addWrapped(out, at, 0.6, (t) => {
    let v = 0;
    for (const [m, a, d] of parts) v += a * Math.sin(2 * Math.PI * base * m * t) * Math.exp(-t * d);
    return gain * (Math.min(1, t / 0.002) * v * 0.45 + (rnd() - 0.5) * 0.2 * Math.exp(-t * 90));
  });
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
  return { 'step.wav': writeWav(step()), 'chain.wav': writeWav(chain()), 'potion.wav': writeWav(potion()), 'door.wav': writeWav(door()), 'rumble.wav': writeWav(rumble()), 'coins.wav': writeWav(coins()),
    'amb_town.wav': writeWav(ambTown()), 'amb_t1.wav': writeWav(ambT1()), 'amb_t2.wav': writeWav(ambT2()), 'amb_t3.wav': writeWav(ambT3()), 'amb_t4.wav': writeWav(ambT4()), 'amb_t5.wav': writeWav(ambT5()) };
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
