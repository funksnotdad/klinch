// What the VFX scripts share (make-campfire.mjs, make-candle.mjs): the packs, Arcadia Effects' library, ImageMagick.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export const root = path.resolve(import.meta.dirname, '../..'), dc = path.resolve(root, '..');
export const PACK = path.join(dc, 'Assets/VFX/brackeys_vfx_bundle'), LIB = path.join(dc, 'Arcadia-Effects-main/Arcada Effects/library');
export const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'klinch-vfx-'));
process.on('exit', () => fs.rmSync(tmp, { recursive: true, force: true }));
export const magick = (...a) => execFileSync('magick', a.map(String), { stdio: 'inherit' });
export const r2 = (x) => Math.round(x * 100) / 100;
export const keys = (list, mode) => ({ keys: list.map(([t, v]) => ({ t, v, i: { m: mode }, o: { m: mode } })) });
export const dataUrl = (f) => 'data:image/' + path.extname(f).slice(1) + ';base64,' + fs.readFileSync(f).toString('base64');

// An effect into the library of Arcadia Effects (a new file, or its own anew).
export function save(doc, tex) {
  fs.writeFileSync(path.join(LIB, doc.name + '.json'), JSON.stringify({ app: 'arcadia-effects', v: 2, doc, tex }));
  console.log('library/' + doc.name + '.json: ' + doc.layers.length + ' layers');
}

// The atlas (Download PNG) -> a webp of the game. ramps { R, G, B: [k, b] }: a channel times (b + k * alpha) — the
// thin parts go dark orange, they came out pale over the dungeon.
export function bake(atlas, name, ramps) {
  const out = path.join(root, 'assets/vfx', name + '.webp'), A = path.join(tmp, 'a.png');
  magick(atlas, '-alpha', 'extract', A);
  const channel = (c) => {
    const src = path.join(tmp, c + '.png'), ramp = path.join(tmp, c + '-ramp.png'), res = path.join(tmp, c + '-out.png'), [k, b] = ramps[c];
    magick(atlas, '-alpha', 'off', '-channel', c, '-separate', src);
    magick(A, '-evaluate', 'multiply', k, '-evaluate', 'add', b * 100 + '%', ramp);
    magick(src, ramp, '-compose', 'Multiply', '-composite', res);
    return res;
  };
  const rgb = path.join(tmp, 'rgb.png');
  magick(channel('R'), channel('G'), channel('B'), '-combine', '-set', 'colorspace', 'sRGB', rgb);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  magick(rgb, A, '-alpha', 'off', '-compose', 'CopyOpacity', '-composite', '-quality', 90, '-define', 'webp:alpha-quality=95', '-define', 'webp:method=6', out);
  console.log('assets/vfx/' + name + '.webp: ' + Math.round(fs.statSync(out).size / 1024) + ' KB');
}

// node art/vfx/make-<name>.mjs effect | sheet <atlas.png>
export function run(name, effect, ramps) {
  const [cmd, file] = process.argv.slice(2);
  if (cmd === 'effect') effect();
  else if (cmd === 'sheet' && file) bake(file, name, ramps);
  else console.log('node art/vfx/make-' + name + '.mjs effect | sheet <atlas.png>');
}
