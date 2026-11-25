// The campfire's VFX, from the user's packs to the game's sheet (2026-11-25):
//   node art/vfx/make-campfire.mjs effect   the Brackeys VFX flipbooks (CC0) -> Arcadia Effects library/Campfire.json
//   ... in Arcadia Effects (its run.bat, http://localhost:5179/?open=Campfire.json&fresh=1): tune, then Download PNG
//   node art/vfx/make-campfire.mjs sheet <atlas.png>   the atlas -> assets/vfx/campfire.webp (FLIPBOOKS, js/Flipbook3D.js)
// "effect" writes the effect anew: after tuning it by hand only "sheet" is needed. Needs ImageMagick (magick).
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '../..'), dc = path.resolve(root, '..');
const PACK = path.join(dc, 'Assets/VFX/brackeys_vfx_bundle/flipbooks'), LIB = path.join(dc, 'Arcadia-Effects-main/Arcada Effects/library');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'campfire-'));
const magick = (...a) => execFileSync('magick', a.map(String), { stdio: 'inherit' });

const P = 2, L = 2.5;                       // s: the loop; a tongue's footage (60 frames, it does not loop: cross-faded)
const W = 224, H = 312, BASE = H / 2 - 18;  // the composition, the foot of the fire

// The sheets: whole-pixel cells, the yellow of the footage turned to orange.
function sheet(file, size, g, b) {
  const out = path.join(tmp, file + '.webp');
  magick(path.join(PACK, file + '.tga'), '-filter', 'Lanczos', '-resize', size + '!', '-channel', 'G', '-evaluate', 'multiply', g, '-channel', 'B', '-evaluate', 'multiply', b, '+channel', '-quality', 92, out);
  return 'data:image/webp;base64,' + fs.readFileSync(out).toString('base64');
}

function effect() {
  const lin = { i: { m: 'lin' }, o: { m: 'lin' } }, ease = { i: { m: 'ease' }, o: { m: 'ease' } };
  const layers = [];
  const r = (x) => Math.round(x * 100) / 100;
  // a tongue: the footage twice, a loop apart, each end fading into the other's start
  const tongue = (name, x, size, phase, op, aspect, rot, dy) => [phase, phase - P].forEach((st, n) => layers.push({
    id: 'lr_campfire_' + name.toLowerCase().replace(' ', '_') + '_' + n, name: name + (n ? ' loop' : ''), type: 'atlas', blend: 'screen', start: st, end: st + L,
    opacity: { keys: [[0, 0], [L - P, op], [P, op], [L, 0]].map(([t, v]) => ({ t, v, ...lin })) },
    fadeOn: true, fadeX: 0, fadeY: r(BASE - 114), fadeR: 136, fadeSoft: 0.3,
    sp: { sprite: { kind: 'tex', texId: 'tex_campfire_tongues_v2' }, size, x, y: r(BASE + dy - size * 0.455), scale: 1, aspect, rot, fps: 24 }
  }));
  // sparks: short bursts, all of them dead before the loop ends
  layers.push({
    id: 'lr_campfire_sparks', name: 'Sparks', type: 'emitter', blend: 'add', start: 0, end: 1.4,
    em: {
      x: 0, y: BASE - 46, shape: 'box', sx: 34, sy: 26, dir: 'dir', angle: -90, spread: 34, speed: 150, speedRnd: 0.5, rate: 0, seed: 7,
      bursts: [[0.02, 3], [0.22, 2], [0.48, 6], [0.7, 2], [0.92, 3], [1.12, 2]].map(([t, n]) => ({ t, n }))
    },
    pt: {
      life: 0.62, lifeRnd: 0.4, sprite: { kind: 'shape', id: 'ember', p: {} }, size: 6, sizeRnd: 0.5, sizeOL: { pts: [{ t: 0, v: 1 }, { t: 1, v: 0.35 }] },
      opacityOL: { pts: [{ t: 0, v: 0 }, { t: 0.08, v: 1 }, { t: 0.6, v: 0.8 }, { t: 1, v: 0 }] },
      grad: { stops: [{ t: 0, c: [255, 244, 210] }, { t: 0.3, c: [255, 206, 110] }, { t: 0.7, c: [255, 124, 36] }, { t: 1, c: [176, 46, 12] }] },
      alignVel: true, stretch: 0.5, spin: 0, spinRnd: 0, gravY: -60, drag: 0.7, turbMode: 'curl', turbAmp: 120, turbWind: 110, turbFreq: 1.4, turbScale: 40,
      turbOct: 2, turbRise: 100, turbSeed: 4, turbRamp: 0.2, glow: 0.8, glowSize: 2.2, glowBlur: 0.28
    }
  });
  tongue('Tongue front', 2, 218, 0, 0.9, 1, 0, 4);
  tongue('Tongue left', -20, 170, 0.6667, 0.8, 1.15, -13, -3);
  tongue('Tongue right', 21, 184, 1.3333, 0.8, -1.15, 12, -2);
  tongue('Tongue back', -3, 262, 1, 0.5, -1.2, 0, -8);
  // the soft body: its wisps go up over the tongues
  layers.push({
    id: 'lr_campfire_body', name: 'Body', type: 'atlas', blend: 'screen', start: -0.5, end: P, opacity: 0.34, fadeOn: true, fadeX: 0, fadeY: r(BASE - 116), fadeR: 132, fadeSoft: 0.4,
    sp: { sprite: { kind: 'tex', texId: 'tex_campfire_body_v2' }, size: 262, x: 0, y: r(BASE + 4 - 262 * 0.455), scale: 1, aspect: 1.35, fps: 32 }
  });
  // the heat over the coals, it breathes
  layers.push({
    id: 'lr_campfire_heat', name: 'Heat', type: 'sprite', blend: 'screen', start: 0, end: P,
    opacity: { keys: [[0, 0.34], [0.3, 0.46], [0.55, 0.32], [0.9, 0.42], [1.25, 0.3], [1.6, 0.44], [P, 0.34]].map(([t, v]) => ({ t, v, ...ease })) },
    sp: { sprite: { kind: 'shape', id: 'soft', p: {} }, size: 128, x: 0, y: BASE - 46, scale: 1, aspect: 1.2, color: [255, 108, 30] }
  });
  const doc = {
    id: 'fx_campfire', name: 'Campfire', comp: { w: W, h: H, dur: P, fps: 60 }, cam: { comp: 0 },
    exp: { cols: 8, rows: 6, frames: 48, cellW: 168, cellH: 234, t0: 0, t1: P, mode: 'rgba', thr: 0, ss: 2 },
    textures: [
      { id: 'tex_campfire_tongues_v2', name: 'brackeys_flame_02', sheet: { cols: 15, rows: 4, fps: 24 } },
      { id: 'tex_campfire_body_v2', name: 'brackeys_flame_01', sheet: { cols: 16, rows: 4, fps: 32 } }
    ],
    layers
  };
  const tex = { tex_campfire_tongues_v2: sheet('flame_02_15x4', '2040x1024', 0.8, 0.5), tex_campfire_body_v2: sheet('flame_01_16x4', '2048x1024', 0.74, 0.42) };
  fs.writeFileSync(path.join(LIB, 'Campfire.json'), JSON.stringify({ app: 'arcadia-effects', v: 2, doc, tex }));
  console.log('library/Campfire.json: ' + layers.length + ' layers');
}

// The thin parts go dark orange (they came out pale over the dungeon), then webp.
function bake(atlas) {
  const out = path.join(root, 'assets/vfx/campfire.webp'), A = path.join(tmp, 'a.png');
  magick(atlas, '-alpha', 'extract', A);
  const channel = (c, k, b) => {                        // the channel times (b + k * alpha)
    const src = path.join(tmp, c + '.png'), ramp = path.join(tmp, c + '-ramp.png'), res = path.join(tmp, c + '-out.png');
    magick(atlas, '-alpha', 'off', '-channel', c, '-separate', src);
    magick(A, '-evaluate', 'multiply', k, '-evaluate', 'add', b * 100 + '%', ramp);
    magick(src, ramp, '-compose', 'Multiply', '-composite', res);
    return res;
  };
  const rgb = path.join(tmp, 'rgb.png');
  magick(channel('R', 0.15, 0.85), channel('G', 0.52, 0.4), channel('B', 0.7, 0.2), '-combine', '-set', 'colorspace', 'sRGB', rgb);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  magick(rgb, A, '-alpha', 'off', '-compose', 'CopyOpacity', '-composite', '-quality', 90, '-define', 'webp:alpha-quality=95', '-define', 'webp:method=6', out);
  console.log('assets/vfx/campfire.webp: ' + Math.round(fs.statSync(out).size / 1024) + ' KB');
}

const [cmd, file] = process.argv.slice(2);
if (cmd === 'effect') effect();
else if (cmd === 'sheet' && file) bake(file);
else console.log('node art/vfx/make-campfire.mjs effect | sheet <atlas.png>');
fs.rmSync(tmp, { recursive: true, force: true });
