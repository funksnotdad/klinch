// art/sounds/make-tick.mjs — assets/sounds/tick.wav: the last seconds of the «Зоны» decision window
// (M19): a dry wooden tick, ~70 ms. Synthesized from numbers — no source file, no licence
// questions. Run: node art/sounds/make-tick.mjs
// WAV: PCM 16 bit, mono, 22050 Hz, like tools/make-sounds.mjs.
import fs from 'node:fs';
import path from 'node:path';
import url from 'node:url';

const ROOT = path.resolve(path.dirname(url.fileURLToPath(import.meta.url)), '../..');
const RATE = 22050;

// A knock: two damped partials and a short noise burst for the wood.
function tick() {
  const n = Math.round(RATE * 0.07), out = new Float32Array(n);
  let s = 12345;
  for (let i = 0; i < n; i++) {
    const t = i / RATE;
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    const noise = s / 0x80000000 - 1;
    const tone = 0.55 * Math.sin(2 * Math.PI * 1850 * t) * Math.exp(-t * 90) + 0.35 * Math.sin(2 * Math.PI * 920 * t) * Math.exp(-t * 60);
    out[i] = 0.8 * (tone + 0.25 * noise * Math.exp(-t * 400));
  }
  return out;
}

function writeWav(samples) {
  const buf = Buffer.alloc(44 + samples.length * 2);
  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + samples.length * 2, 4);
  buf.write('WAVEfmt ', 8);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(RATE, 24);
  buf.writeUInt32LE(RATE * 2, 28);
  buf.writeUInt16LE(2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36);
  buf.writeUInt32LE(samples.length * 2, 40);
  for (let i = 0; i < samples.length; i++) buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, samples[i])) * 32767), 44 + i * 2);
  return buf;
}

const file = path.join(ROOT, 'assets', 'sounds', 'tick.wav');
fs.writeFileSync(file, writeWav(tick()));
console.log('tick.wav written:', path.relative(ROOT, file));
