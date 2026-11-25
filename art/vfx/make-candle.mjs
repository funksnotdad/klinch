// A candle's flame, from the user's packs to the game's sheet (2026-11-25):
//   node art/vfx/make-candle.mjs effect   the Brackeys VFX textures (CC0) -> Arcadia Effects library/Candle.json
//   ... in Arcadia Effects (http://localhost:5179/?open=Candle.json&fresh=1): tune, then Download PNG
//   node art/vfx/make-candle.mjs sheet <atlas.png>   the atlas -> assets/vfx/candle.webp (FLIPBOOKS, js/Flipbook3D.js)
// "effect" writes the effect anew: after tuning it by hand only "sheet" is needed. Needs ImageMagick (magick).
import path from 'node:path';
import { PACK, dataUrl, keys, magick, r2, run, save, tmp } from './vfx-lib.mjs';

const P = 2, W = 128, H = 144, FOOT = 44;   // s: the loop; the composition; the foot of the flame

// The pack's white tongue coloured, orange to a pale tip; the foot rounded off.
function tongue(name) {
  const out = path.join(tmp, name + '.png'), a = path.join(tmp, name + '-a.png'), g = path.join(tmp, name + '-g.png');
  magick(path.join(PACK, 'particles/alpha/flame_05_a.png'), '-alpha', 'extract', '-crop', '140x310+189+92', '+repage', a);
  magick(a, '(', '-size', '140x310', 'xc:black', '-fill', 'white', '-draw', 'roundrectangle 20,-200 124,282 50,64', '-blur', '0x6', ')', '-compose', 'Multiply', '-composite', a);
  magick('-size', '140x310', 'xc:', '-sparse-color', 'bilinear', ['0,0 #ffb85a', '139,0 #ffb85a', '0,309 #ff8a2a', '139,309 #ff8a2a'].join(' '), g);
  magick(g, a, '-alpha', 'off', '-compose', 'CopyOpacity', '-composite', out);
  return dataUrl(out);
}

function halo() {
  const out = path.join(tmp, 'halo.png'), a = path.join(tmp, 'halo-a.png');
  magick(path.join(PACK, 'particles/alpha/spotlight_01_a.png'), '-alpha', 'extract', '-resize', '256x256!', a);
  magick('-size', '256x256', 'xc:#ff9a3c', a, '-alpha', 'off', '-compose', 'CopyOpacity', '-composite', out);
  return dataUrl(out);
}

function effect() {
  const layers = [], T = (id) => ({ kind: 'tex', texId: id }), soft = { kind: 'shape', id: 'soft', p: {} };
  const sprite = (id, name, tex, opacity, sp) => layers.push({ id: 'lr_candle_' + id, name, type: 'sprite', blend: 'screen', start: 0, end: P, opacity, sp: Object.assign({ sprite: tex, x: 0, scale: 1, aspect: 1, rot: 0 }, sp) });
  // the pale core, low in the flame
  sprite('core', 'Core', soft, keys([[0, 0.8], [0.4, 0.95], [0.9, 0.75], [1.3, 0.95], [P, 0.8]], 'ease'),
    { size: 38, y: keys([[0, FOOT - 20], [0.6, FOOT - 22], [1.2, FOOT - 19], [P, FOOT - 20]], 'ease'), aspect: 0.52, color: [255, 238, 196] });
  // the pack's tongue is the flame: it bends, stretches and leans, its foot stays on the wick
  const lean = [[0, 2, 1], [0.3, -3, 1.07], [0.62, 4, 0.95], [0.95, -2, 1.09], [1.25, 5, 0.97], [1.6, -1, 1.05], [P, 2, 1]], SZ = 84;
  sprite('tongue', 'Tongue', T('tex_candle_tongue'), 1,
    { size: SZ, x: keys(lean.map(([t, a]) => [t, r2(a * 0.45)]), 'ease'), y: keys(lean.map(([t, , k]) => [t, r2(FOOT + 4 - SZ * 0.44 * k)]), 'ease'), aspect: 0.86, scale: keys(lean.map(([t, , k]) => [t, k]), 'ease'), rot: keys(lean.map(([t, a]) => [t, a]), 'ease') });
  // the warm air close round it
  sprite('aura', 'Aura', soft, keys([[0, 0.5], [0.5, 0.62], [1.1, 0.46], [1.6, 0.6], [P, 0.5]], 'ease'), { size: 96, y: FOOT - 32, aspect: 0.62, color: [255, 120, 36] });
  // the blue at the wick, the halo round it all
  sprite('wick', 'Wick', soft, 0.35, { size: 26, y: FOOT - 11, aspect: 0.8, color: [80, 120, 255] });
  sprite('halo', 'Halo', T('tex_candle_halo'), keys([[0, 0.62], [0.35, 0.74], [0.7, 0.58], [1.1, 0.72], [1.5, 0.6], [P, 0.62]], 'ease'), { size: 126, y: FOOT - 36 });
  const doc = {
    id: 'fx_candle', name: 'Candle', comp: { w: W, h: H, dur: P, fps: 60 }, cam: { comp: 0 },
    exp: { cols: 8, rows: 5, frames: 40, cellW: 112, cellH: 126, t0: 0, t1: P, mode: 'rgba', thr: 0, ss: 2 },
    textures: [{ id: 'tex_candle_tongue', name: 'brackeys_flame_05', sheet: null }, { id: 'tex_candle_halo', name: 'brackeys_spotlight_01', sheet: null }], layers
  };
  save(doc, { tex_candle_tongue: tongue('tongue'), tex_candle_halo: halo() });
}

run('candle', effect, { R: [0.05, 0.95], G: [0.25, 0.78], B: [0.35, 0.65] });
