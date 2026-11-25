// ============================================================================
//  Klinch: the ways up from the cellars into the houses (2026-11-25, the user: the tier is the cellars of
//  real houses, so each leads up into its house: a ladder to a hatch, a stair along the wall, a corner stair,
//  steps to a house door, most of them fallen; a room of the house seen through the hole in the vault).
// ----------------------------------------------------------------------------
//  houseWays(level, opts) — the last pass of make-tier1.mjs, after the dressing: every house cellar (room.own
//  of HOUSES) gets one prop of js/HouseWays3D.js against a solid wall, where it stands clear of the chests,
//  the candles, the doors and the hand-edited props (opts.edits, LEVEL_EDITS of the tier). The props the
//  stair would stand in go (flat ones on the floor stay); the stair's own choice is by the room's id, not by
//  the dressing's dice, so the rest of the level stays exactly where it was.
//  mirrorRooms(A, B) — the other layout's rooms take this one's furniture (a tier is dressed by hand once).
// ============================================================================
import fs from 'node:fs';
import path from 'node:path';
import url from 'node:url';
import vm from 'node:vm';

const ROOT = path.resolve(path.dirname(url.fileURLToPath(import.meta.url)), '..');
const loadScript = (file, name) => {
  const ctx = vm.createContext({});
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'js', file), 'utf8').replace(new RegExp('^const ' + name + ' =', 'm'), 'globalThis.' + name + ' ='), ctx);
  return ctx[name];
};
export const HouseWays3D = loadScript('HouseWays3D.js', 'HouseWays3D');
/** The hand edits of the levels (js/LevelEditsData.js): what a person moved is never in the way of a stair. */
export const handEdits = () => loadScript('LevelEditsData.js', 'LEVEL_EDITS');

const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]];
const CELL = 800;
/** Whose cellars lead up into a house (a room's `own`), and the ways that suit it, the first first. */
export const HOUSES = {
  home: ['house_stair', 'house_ladder', 'house_corner', 'house_door', 'house_hatch'],
  tavern: ['house_stair', 'house_corner', 'house_ladder', 'house_door', 'house_hatch'],
  bakery: ['house_stair', 'house_corner', 'house_ladder', 'house_door', 'house_hatch'],
  merchant: ['house_corner', 'house_stair', 'house_ladder', 'house_door', 'house_hatch'],
  herbs: ['house_ladder', 'house_stair', 'house_corner', 'house_door', 'house_hatch'],
  watch: ['house_ladder', 'house_stair', 'house_corner', 'house_door', 'house_hatch'],
  hall: ['house_corner', 'house_stair', 'house_ladder', 'house_door', 'house_hatch'],
  yard: ['house_ladder', 'house_stair', 'house_corner', 'house_door', 'house_hatch'],
  forge: ['house_stair', 'house_ladder', 'house_corner', 'house_door', 'house_hatch']
};
/** Flat on the floor or hung under the vault: stays under a stair (beams and board ceilings open round it themselves). */
const KEEP = new Set(['mud', 'puddle', 'straw', 'leaves', 'boards', 'beam', 'timber_arch', 'chalk', 'flour_trail', 'grate_floor']);
/** Stands by itself, not against a wall: valid in the other layout whatever its walls. */
const FREE = new Set(['beam', 'timber_arch', 'boards', 'lantern_hang', 'skyhole', 'shaft', 'vines', 'roots', 'herbs', 'post', 'mud', 'puddle', 'straw', 'leaves', 'bricks']);
/** Where a way stands on the floor, local rects [x0, z0, x1, z1] (m = its mirror). */
const footprint = (t, m) => {
  const f = (r) => (m > 0 ? r : [-r[2], r[1], -r[0], r[3]]);
  return {
    house_ladder: [[-95, -180, 95, 80]],
    house_stair: [f([-262, -66, 268, 80])],
    house_corner: [f([0, -50, 402, 80]), f([266, -350, 402, 80])],
    house_door: [f([-290, -66, 160, 80])],
    house_hatch: [[-100, -100, 100, 80]]
  }[t];
};
const inRects = (rects, x, z, pad) => rects.some(([x0, z0, x1, z1]) => x > x0 - pad && x < x1 + pad && z > z0 - pad && z < z1 + pad);
const hash = (s) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; return h; };
const propKey = (p) => p.t + '@' + p.i + ',' + p.j + ':' + (p.dx || 0) + ',' + (p.dy || 0) + ':' + (p.r || 0);
const px = (p) => [(p.i + 0.5 + (p.dx || 0)) * CELL, (p.j + 0.5 + (p.dy || 0)) * CELL];
const isFloor = (level) => (i, j) => !!(level.map[j] && level.map[j][i] && level.map[j][i] !== '#');
const isHouse = (p) => p.t.startsWith('house_');
const roomHas = (room) => (q) => q.i >= room.i && q.i < room.i + room.w && q.j >= room.j && q.j < room.j + room.h;

/** Adds the ways up to the level's props (changes level.props and, for a candle a stair takes, level.lights);
 *  opts.edits — the hand edits; opts.prefer — { room id: the record to take if it fits (the other layout's) }. */
export function houseWays(level, opts = {}) {
  const floor = isFloor(level);
  const ed = opts.edits || {}, protectedKeys = new Set([...Object.keys(ed.mod || {}), ...(ed.del || [])]);
  // where the hand-edited props stand: as generated and as they were moved
  const touched = [];
  for (const p of level.props) if (protectedKeys.has(propKey(p))) touched.push(p);
  for (const p of Object.values(ed.mod || {})) touched.push(p);
  for (const p of ed.add || []) touched.push(p);
  const lightKey = (l) => 'L@' + l.i + ',' + l.j + ':' + (l.dx || 0) + ',' + (l.dy || 0) + ':' + (l.h == null ? '' : l.h);
  const lightKeys = new Set([...Object.keys(ed.lightMod || {}), ...(ed.lightDel || [])]);
  const report = [], placed = {};
  let way = 0;

  // Does this record stand well in the room: null, or { rec, rects, hole, local, candles }.
  const fits = (room, rec, m) => {
    const t = rec.t, d = rec.r, [dx, dy] = DIRS[d], i = rec.i, j = rec.j;
    if (!roomHas(room)(rec) || floor(i + dx, j + dy)) return null;
    // the corner stair needs the next wall solid too: local +x runs along (dy, -dx) on the map
    const ex = m * dy, ey = -m * dx;
    if (t === 'house_corner' && floor(i + ex, j + ey)) return null;
    const rects = footprint(t, m), hole = HouseWays3D.hole(rec);
    const [ox, oy] = px(rec), th = Math.atan2(dx, dy), c = Math.cos(th), s = Math.sin(th);
    const local = (x, y) => { const X = x - ox, Y = y - oy; return [X * c - Y * s, X * s + Y * c]; };
    const free = (x, y, pad) => { const [lx, lz] = local(x, y); return !inRects(rects, lx, lz, pad) && !(hole && lx > hole[0] - pad && lx < hole[2] + pad && lz > hole[1] - pad && lz < hole[3] + pad); };
    // clear of the chests and the spots, the candles (a low light on the wall), what a person moved
    const near = (q, pad) => { const [x, y] = px(q); return Math.abs(q.i - i) <= 1 && Math.abs(q.j - j) <= 1 && !free(x, y, pad); };
    if ((level.loot || []).some(q => near(q, 60)) || (level.spots || []).some(q => near(q, 60)) || touched.some(q => near(q, 120))) return null;
    // a candle on the wall it takes goes with its bracket (the way has its own light), unless a person set it
    const candles = (level.lights || []).filter(l => l.color == null && l.h != null && l.h < 300 && Math.abs(l.i - i) <= 1 && Math.abs(l.j - j) <= 1
      && !free((l.i + 0.5) * CELL + (l.dx || 0), (l.j + 0.5) * CELL + (l.dy || 0), 60));
    if (candles.some(l => lightKeys.has(lightKey(l))) || candles.length > 1) return null;
    return { rec, rects, hole, local, candles };
  };

  for (const room of level.rooms) {
    const list = HOUSES[room.own];
    if (!list || room.kind === 'exit' || room.kind === 'stairs' || room.secret || level.props.some(p => isHouse(p) && roomHas(room)(p))) continue;
    const seed = hash(room.id);
    const rank = (t, k) => (['house_stair', 'house_corner', 'house_ladder'].includes(t) ? 0 : t === 'house_door' ? 100 : 200) + (k * 7 + seed) % 11;
    const kinds = list.slice().sort((a, b) => rank(a, list.indexOf(a)) - rank(b, list.indexOf(b)));
    // for variety: here and there the house is reached by a door or only by a shut hatch
    if (seed % 7 === 3) { kinds.splice(kinds.indexOf('house_door'), 1); kinds.unshift('house_door'); }
    if (seed % 9 === 4) { kinds.splice(kinds.indexOf('house_hatch'), 1); kinds.unshift('house_hatch'); }
    const vault = room.vault || level.ceiling || 600;
    let best = null;
    const wanted = opts.prefer && opts.prefer[room.id];
    if (wanted) { const f = fits(room, wanted, HouseWays3D.mirror(wanted)); if (f) best = Object.assign({ score: 99 }, f); }
    if (!best) {
      for (const t of kinds) {
        for (let j = room.j; j < room.j + room.h; j++) for (let i = room.i; i < room.i + room.w; i++) for (let d = 0; d < 4; d++) for (const m of [1, -1]) {
          const [dx, dy] = DIRS[d];
          const v = m > 0 ? 0.6 + (seed % 37) / 100 : 0.1 + (seed % 37) / 100, n = seed % 5 === 0 && t !== 'house_hatch' ? 0 : 1;
          const f = fits(room, { t, i, j, dx: dx * 0.4, dy: dy * 0.4, r: d, h: vault, n, v: Math.round(v * 1000) / 1000 }, m);
          if (!f) continue;
          // seen from the doorway it faces; the fewer candles it takes the better
          let score = 10 - kinds.indexOf(t) * 1.5 + ((seed >> (i + j + d)) % 5) * 0.05 - f.candles.length * 1.2;
          DIRS.forEach(([ax, ay], a) => { if (floor(i + ax, j + ay)) score += a === (d + 2) % 4 ? 3 : 0.5; });
          if (!best || score > best.score) best = Object.assign({ score }, f);
        }
        if (best && best.rec.t === t) break;                              // the first kind that fits the room
      }
    }
    if (!best) { report.push(room.id + ': —'); continue; }
    const { rec, rects, hole, local, candles } = best;
    if (candles.length) {
      const gone = new Set(candles);
      level.lights = level.lights.filter(l => !gone.has(l));
      for (const l of candles) level.props = level.props.filter(p => !(p.t === 'sconce' && p.i === l.i && p.j === l.j && Math.abs(p.dx * CELL + 54 * DIRS[p.r][0] - l.dx) < 30 && Math.abs(p.dy * CELL + 54 * DIRS[p.r][1] - l.dy) < 30));
    }
    // what stands where the way goes: out (flat things stay), hand-edited things never
    const drop = new Set();
    for (const p of level.props) {
      if (Math.abs(p.i - rec.i) > 1 || Math.abs(p.j - rec.j) > 1 || KEEP.has(p.t) || isHouse(p) || protectedKeys.has(propKey(p))) continue;
      const [x, y] = px(p), [lx, lz] = local(x, y);
      if (inRects(rects, lx, lz, 34) || (hole && lx > hole[0] - 20 && lx < hole[2] + 20 && lz > hole[1] - 20 && lz < hole[3] + 20)) drop.add(p);
    }
    level.props = level.props.filter(p => !drop.has(p));
    level.props.push(rec);
    placed[room.id] = rec;
    way++;
    report.push(room.id + ': ' + rec.t.replace('house_', '') + (rec.n ? ' обрушена' : '') + ' ' + rec.i + ',' + rec.j + ' стена ' + rec.r);
  }
  return { ways: way, report, placed };
}

/** The other layout's rooms take this one's furniture (2026-11-25): a tier is dressed by hand once, so layout
 *  B stands in the rooms as A does — the same props and lights (the same keys, which the hand edits hold
 *  on to) wherever B's walls allow: a thing against a wall that is a way out in B, or on a chest, is left
 *  out; a room whose floor is cut differently (a channel) keeps its own. Corridors are each layout's own.
 *  Houses' ways (houseWays with prefer) are not taken here. Returns what was done. */
export function mirrorRooms(from, to) {
  const floor = isFloor(to);
  const cuts = (lv, r) => JSON.stringify((lv.floorCuts || []).filter(([x0, y0, x1, y1]) => x1 > r.i * CELL && x0 < (r.i + r.w) * CELL && y1 > r.j * CELL && y0 < (r.j + r.h) * CELL));
  // the walls a thing off the middle by (dx, dy) stands at (a corner thing at either of its two)
  const wallsOf = (dx, dy, k) => [Math.abs(dx) >= k ? (dx > 0 ? 1 : 3) : -1, Math.abs(dy) >= k ? (dy > 0 ? 2 : 0) : -1].filter(d => d >= 0);
  let rooms = 0, kept = 0, left = 0;
  for (const room of to.rooms) {
    const same = from.rooms.find(r => r.id === room.id && r.i === room.i && r.j === room.j && r.w === room.w && r.h === room.h);
    if (!same || cuts(from, room) !== cuts(to, room)) continue;
    const inRoom = roomHas(room), solid = (i, j, d) => !floor(i + DIRS[d][0], j + DIRS[d][1]);
    const things = (to.loot || []).concat(to.spots || []).filter(inRoom);
    const onThing = (p) => { const [x, y] = px(p); return things.some(q => { const [a, b] = px(q); return Math.hypot(a - x, b - y) < 90; }); };
    const ok = (p) => {
      if (isHouse(p) || onThing(p)) return false;
      if (FREE.has(p.t)) return true;
      const dx = p.dx || 0, dy = p.dy || 0;
      const at = wallsOf(dx, dy, 0.33);
      return !at.length || (p.r == null ? at.some(d => solid(p.i, p.j, d)) : solid(p.i, p.j, p.r) || at.some(d => d === p.r && solid(p.i, p.j, d)));
    };
    const all = from.props.filter(inRoom), take = all.filter(ok);
    const lights = from.lights.filter(inRoom).filter(l => { const at = wallsOf(l.dx || 0, l.dy || 0, 250); return !at.length || at.some(d => solid(l.i, l.j, d)); });
    to.props = to.props.filter(p => !inRoom(p)).concat(take.map(p => Object.assign({}, p)));
    to.lights = to.lights.filter(l => !inRoom(l)).concat(lights.map(l => Object.assign({}, l)));
    rooms++;
    kept += take.length;
    left += all.length - take.length;
  }
  return { rooms, kept, left };
}
