// ============================================================================
//  Klinch — the artbook into the game (#82, 2026-11-19)
// ----------------------------------------------------------------------------
//  node tools/make-art.mjs      write assets/art/*.jpg from ../Артбук/Lore-2026-11-15 (ImageMagick)
//
//  The artbook's sheets (the user's own art direction, Arcane × Dishonored; manifest.json there) are
//  big PNGs. The game takes a few of them, smaller: PORTRAITS (the tall sheets) stand at the left of
//  the talk window instead of the silhouette; SCENES (the wide sheets) lie behind the talk, dimmed —
//  a memory, a master of a tier, the forge, the Door — and the TIER CARDS open each tier. Talk.js
//  and SortieScene name them (TALK_ART in TalkData.js, literal 'assets/art/…' paths for the build).
// ============================================================================
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import url from 'node:url';

const ROOT = path.resolve(path.dirname(url.fileURLToPath(import.meta.url)), '..');
const SRC = path.join(ROOT, '..', 'Артбук', 'Lore-2026-11-15');
const OUT = path.join(ROOT, 'assets', 'art');

// [sheet, kind]: portrait — 560 × 840; scene — 1280 wide
const SHEETS = [
  ['18-karma', 'portrait'], ['51-ulrikh', 'portrait'], ['26-mey-echo', 'portrait'], ['31-renye-drowned', 'portrait'],
  ['06a-ratmir', 'portrait'], ['06c-veda', 'portrait'], ['38-executioner', 'portrait'], ['40-witness', 'portrait'],
  ['20-senna', 'portrait'], ['24-son-karma', 'portrait'], ['23-orsa', 'portrait'],
  ['06b-kaspar', 'portrait'], ['22-borislav', 'portrait'], ['47-beppo', 'portrait'], ['48-ida', 'portrait'],
  ['49-marten-foss', 'portrait'], ['50-tilda', 'portrait'], ['52-yoost', 'portrait'], ['53-kornelis', 'portrait'],
  ['02-zhdan-echo', 'scene'], ['11-radim-forge', 'scene'], ['11c-radim-forge-quench', 'scene'], ['08-gatekeeper', 'scene'],
  ['09-collector', 'scene'], ['32-hunger-absence', 'scene'], ['04-three-keys', 'scene'], ['01-kromka', 'scene'], ['13-awakening', 'scene'],
  ['05a-stoki-pogreba', 'scene'], ['05b-ossuary', 'scene'], ['05c-topi', 'scene'], ['05d-offices', 'scene'], ['05e-judgment-hall', 'scene']
];

const magick = process.platform === 'win32' ? 'magick' : 'magick';
fs.mkdirSync(OUT, { recursive: true });
let bytes = 0;
for (const [name, kind] of SHEETS) {
  const src = path.join(SRC, name + '.png'), dst = path.join(OUT, name + '.jpg');
  if (!fs.existsSync(src)) { console.error('нет листа ' + src); process.exit(1); }
  const size = kind === 'portrait' ? '560x840' : '1280x1280';
  execFileSync(magick, [src, '-resize', size, '-strip', '-interlace', 'Plane', '-quality', '80', dst]);
  bytes += fs.statSync(dst).size;
}
// The map of Кромка (TownMap.js): the author's clean picture; the north letter and the captions of what
// is no place (the roads out, the fissure) are cut from his labelled one, pixel for pixel.
const CANON = path.join(ROOT, '..', 'Артбук', 'Canon', 'Gaolin-Kromka');
const labelled = path.join(CANON, 'kromka-map.png'), mapDst = path.join(OUT, 'kromka-map.jpg');
const patches = [[60, 32, 1468, 14], [150, 34, 512, 8], [186, 36, 30, 904], [124, 36, 1278, 592]];
execFileSync(magick, [path.join(CANON, 'kromka-layout-reference.png'),
  ...patches.flatMap(([w, h, x, y]) => ['(', labelled, '-crop', `${w}x${h}+${x}+${y}`, '+repage', ')', '-geometry', `+${x}+${y}`, '-composite']),
  '-strip', '-interlace', 'Plane', '-quality', '86', mapDst]);
bytes += fs.statSync(mapDst).size;
console.log('assets/art: ' + SHEETS.length + ' картин, ' + Math.round(bytes / 1024) + ' КБ');
