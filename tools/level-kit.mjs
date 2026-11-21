// ============================================================================
//  Klinch: what a tier gets after its rooms and corridors are laid (PT 2026-11-20)
// ----------------------------------------------------------------------------
//  dressLevel(level, opts), used by make-tier1.mjs and make-tiers.mjs on every variant:
//   - dead ends: short blind spurs off the corridors, some with a prop or a chest at the end;
//   - grates: a spur shut by an iron grate, opened by a hidden button in the corridor's wall,
//     a rich chest behind it;
//   - pits with bridges: a raised bridge over a pit cuts a corridor that has a way round; a lever
//     in its wall lowers it (a shortcut, Jaquays);
//   - props from the art guide (Lore vizualnyy-gid-yarusov.md, the "реквизит" of each tier) along the
//     walls of the rooms, as greybox;
//   - spots for loot containers: the crates and barrels among the props, rich chests at the ends of
//     spurs and in room corners; whether one stands there is rolled every Moon (ITEM_DB.containers).
//  checkDressed(level): every floor cell still leads to the entrance in every state of the seams,
//  once the levers that can be reached are pulled; every lever can be reached with all of them shut.
// ============================================================================

import { dressTier1 } from './dress-tier1.mjs';

const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]];
const key = (i, j) => i + ',' + j;

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Props by tier (the art guide's "реквизит"); crate and barrel props are loot spots too. */
export const PROPS = {
  1: ['barrel', 'barrel', 'barrel_small', 'barrel_broken', 'crate', 'crate', 'crate_broken', 'shelf', 'jugs', 'basket', 'sack', 'table', 'mug'],
  2: ['brazier', 'bones', 'bones', 'cage', 'bench', 'lectern', 'bucket', 'crate', 'barrel_broken'],
  3: ['planks', 'candles', 'bowl', 'boat', 'rope', 'barrel_broken', 'basket', 'crate_broken'],
  4: ['desk', 'desk', 'books', 'books', 'paper', 'scales', 'wax', 'shelf', 'crate', 'stool'],
  5: ['bench', 'bench', 'candlestick', 'candlestick', 'block', 'basket', 'urn', 'crate']
};
const LOOTABLE = { crate: 'crate', barrel: 'barrel', barrel_small: 'barrel' };

export function dressLevel(level, o) {
  const r = rng(o.seed), H = level.map.length, W = level.map[0].length, tier = o.tier || 1;
  const grid = level.map.map(row => [...row]);
  const roomAt = {};
  for (const x of level.rooms) for (let j = x.j; j < x.j + x.h; j++) for (let i = x.i; i < x.i + x.w; i++) roomAt[key(i, j)] = x;
  const floor = (i, j) => i >= 0 && j >= 0 && i < W && j < H && grid[j][i] !== '#';
  const corridor = (i, j) => floor(i, j) && !roomAt[key(i, j)];
  const shuffle = (a) => { for (let k = a.length - 1; k > 0; k--) { const m = Math.floor(r() * (k + 1)); [a[k], a[m]] = [a[m], a[k]]; } return a; };
  const nbs = (i, j) => DIRS.filter(([dx, dy]) => floor(i + dx, j + dy));
  // a straight corridor cell: exactly two floor neighbours, opposite each other
  const straight = (i, j) => { const n = nbs(i, j); return corridor(i, j) && n.length === 2 && n[0][0] === -n[1][0] && n[0][1] === -n[1][1]; };
  const used = new Set();
  for (const l of level.loot || []) used.add(key(l.i, l.j));
  for (const d of level.dummies || []) used.add(key(d.i, d.j));
  for (const g of level.gates || []) { used.add(key(g.i, g.j)); used.add(key(g.ni, g.nj)); }
  // 2026-11-21 the ring (tier 1, Тибо's round): never a pit, a bridge or a grate on it
  const ring = new Set((level.ring || []).map(([i, j]) => key(i, j)));
  const props = [], spots = [], gates = [];
  let spotN = 0;
  const round = (x) => Math.round(x * 100) / 100;
  const spot = (type, i, j, dx, dy, facing, sure) => {
    const sp = { source: level.name.replace(/\W/g, '') + '_' + type + '_' + (++spotN), type, look: type === 'rich_chest' ? 'chest' : type === 'crate' ? 'box' : 'barrel',
      i, j, dx: round(dx), dy: round(dy), facing };
    if (sure) sp.sure = true;
    spots.push(sp);
    used.add(key(i, j));
  };

  // --- dead ends -------------------------------------------------------------------------------
  const spurs = [];
  const cells = level.map.flatMap((row, j) => [...row].map((ch, i) => [i, j]));
  for (const [ci, cj] of shuffle(cells.filter(([i, j]) => straight(i, j) && !used.has(key(i, j))))) {
    if (spurs.length >= (o.spurs || 8)) break;
    if (spurs.some(s => Math.abs(s.ci - ci) + Math.abs(s.cj - cj) < 7)) continue;
    for (const [dx, dy] of shuffle(DIRS.slice())) {
      if (floor(ci + dx, cj + dy)) continue;
      const len = 2 + Math.floor(r() * 2), cells = [];
      let ok = true;
      for (let k = 1; k <= len && ok; k++) {
        const i = ci + dx * k, j = cj + dy * k;
        if (i < 2 || j < 2 || i > W - 3 || j > H - 3 || grid[j][i] !== '#') { ok = false; break; }
        for (const [ex, ey] of DIRS) { if (ex === -dx && ey === -dy) continue; if (grid[j + ey][i + ex] !== '#') ok = false; }
        cells.push([i, j]);
      }
      if (!ok) continue;
      for (const [i, j] of cells) grid[j][i] = ';';
      spurs.push({ ci, cj, dx, dy, cells });
      used.add(key(ci, cj));
      for (const [i, j] of cells) used.add(key(i, j));
      break;
    }
  }

  // --- grates with hidden buttons: the first spurs, a rich chest behind each -----------------------
  let gn = 0;
  for (const s of spurs) {
    const end = s.cells[s.cells.length - 1];
    if (gn < (o.grates || 2)) {
      const side = DIRS.find(([dx, dy]) => !floor(s.ci + dx, s.cj + dy) && !(dx === s.dx && dy === s.dy));
      if (side) {
        const id = level.name.replace(/\W/g, '') + 'R' + (++gn);
        gates.push({ id, kind: 'grate', i: s.ci, j: s.cj, ni: s.cells[0][0], nj: s.cells[0][1], open: false, rooms: [],
          lever: { i: s.ci, j: s.cj, dir: DIRS.indexOf(side), hidden: true } });
        spot('rich_chest', end[0], end[1], 0, 0, DIRS.findIndex(([ex, ey]) => ex === -s.dx && ey === -s.dy), true);
        s.grate = true;
        continue;
      }
    }
    // an open dead end: now and then a rich chest, else a crate or a barrel, or nothing
    const roll = r(), back = DIRS.findIndex(([ex, ey]) => ex === -s.dx && ey === -s.dy);
    if (roll < 0.3) spot('rich_chest', end[0], end[1], 0, 0, back);
    else if (roll < 0.75) spot(r() < 0.5 ? 'crate' : 'barrel', end[0], end[1], s.dx * 0.2, s.dy * 0.2, back);
  }

  // --- pits with bridges and levers: on corridors with a way round ---------------------------------
  const seamStates = (() => {
    const seams = (level.gates || []).filter(g => !g.kind);
    return [seams.map(g => g.open), seams.map(g => !g.open)].map(st => seams.filter((g, k) => !st[k]));
  })();
  const behindGrates = () => new Set(spurs.filter(s => s.grate).flatMap(s => s.cells.map(([i, j]) => key(i, j))));
  const reachAll = (extra) => {
    const skip = behindGrates();
    for (const shut of seamStates) {
      const sealed = new Set();
      for (const g of [...shut, ...gates, ...extra]) { sealed.add(key(g.i, g.j) + '>' + key(g.ni, g.nj)); sealed.add(key(g.ni, g.nj) + '>' + key(g.i, g.j)); }
      const seen = new Set([key(level.start.i, level.start.j)]), q = [[level.start.i, level.start.j]];
      while (q.length) {
        const [i, j] = q.shift();
        for (const [dx, dy] of DIRS) { const ni = i + dx, nj = j + dy, k = key(ni, nj); if (seen.has(k) || !floor(ni, nj) || sealed.has(key(i, j) + '>' + k)) continue; seen.add(k); q.push([ni, nj]); }
      }
      for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) if (floor(i, j) && !seen.has(key(i, j)) && !skip.has(key(i, j))) return false;
    }
    return true;
  };
  let bn = 0;
  const cand = shuffle(cells.filter(([i, j]) => straight(i, j) && !used.has(key(i, j)) && !ring.has(key(i, j))));
  for (const [ci, cj] of cand) {
    if (bn >= (o.bridges || 2)) break;
    const along = nbs(ci, cj).find(([dx, dy]) => straight(ci + dx, cj + dy) && !used.has(key(ci + dx, cj + dy)) && !ring.has(key(ci + dx, cj + dy)));
    if (!along) continue;
    if (gates.some(g => Math.abs(g.i - ci) + Math.abs(g.j - cj) < 8)) continue;
    const [dx, dy] = along, side = DIRS.find(([ex, ey]) => !floor(ci + ex, cj + ey));
    const g = { id: level.name.replace(/\W/g, '') + 'Q' + (bn + 1), kind: 'bridge', i: ci, j: cj, ni: ci + dx, nj: cj + dy, open: false, rooms: [],
      lever: { i: ci, j: cj, dir: DIRS.indexOf(side), hidden: false } };
    if (!reachAll([g])) continue;
    gates.push(g);
    used.add(key(ci, cj)); used.add(key(ci + dx, cj + dy));
    bn++;
  }

  // --- props along the walls of the rooms; crates and barrels among them are loot spots ------------
  // A room cell's walls are slots: a prop stands against one; a thing in a corner (a level's chest, a
  // rich chest) takes both walls of its corner; a cell with a door takes all but the wall facing it
  // (the leaf swings into the room).
  const slots = {};
  const take = (i, j, d) => (slots[key(i, j)] = slots[key(i, j)] || new Set()).add(d);
  const free = (i, j, d) => !(slots[key(i, j)] && slots[key(i, j)].has(d));
  const corner = (i, j, sx, sy) => { if (sx) take(i, j, sx > 0 ? 1 : 3); if (sy) take(i, j, sy > 0 ? 2 : 0); };
  for (const l of level.loot || []) if (roomAt[key(l.i, l.j)]) corner(l.i, l.j, Math.sign(l.dx || 0), Math.sign(l.dy || 0));
  for (const d of (level.doorsAt || []).concat(level.secretAt || [])) {
    const [ri, rj] = d.split('>')[0].split(',').map(Number), [ci, cj] = d.split('>')[1].split(',').map(Number);
    const dir = DIRS.findIndex(([dx, dy]) => ri + dx === ci && rj + dy === cj);
    // dense (tier 1): only the door's own wall; the side walls' things stand back from it (dress-tier1)
    if (o.dense) { take(ri, rj, dir); (level.doorDirs = level.doorDirs || {})[key(ri, rj)] = dir; }
    else for (let k = 0; k < 4; k++) if (k !== (dir + 2) % 4) take(ri, rj, k);
  }
  const roomsFor = level.rooms.filter(x => !['exit', 'up', 'stairs', 'door'].includes(x.kind) && !x.secret);
  // rich chests in room corners, until the level has its share of them (with the dead ends')
  for (const x of shuffle(roomsFor.filter(z => z.kind !== 'rest' && !z.boss))) {
    if (spots.filter(z => z.type === 'rich_chest' && !z.sure).length >= (o.rich || 5)) break;
    if (spots.some(z => z.type === 'rich_chest' && roomAt[key(z.i, z.j)] === x)) continue;
    let done = false;
    for (let j = x.j; j < x.j + x.h && !done; j++) for (let i = x.i; i < x.i + x.w && !done; i++) {
      for (const [sx, sy] of shuffle([[1, 1], [-1, 1], [1, -1], [-1, -1]])) {
        if (floor(i + sx, j) || floor(i, j + sy) || !free(i, j, sx > 0 ? 1 : 3) || !free(i, j, sy > 0 ? 2 : 0)) continue;
        corner(i, j, sx, sy);
        spot('rich_chest', i, j, sx * 0.3, sy * 0.3, sx > 0 ? 3 : 1);
        done = true;
        break;
      }
    }
  }
  // 2026-11-21 tier 1: the dense dressing from the user's reference frames (tools/dress-tier1.mjs)
  if (tier === 1 && o.dense) dressTier1(level, { r, grid, roomAt, floor, free, take, spot, spots, props, shuffle });
  const set = PROPS[tier] || PROPS[1];
  for (const x of tier === 1 && o.dense ? [] : roomsFor) {
    const area = x.w * x.h;
    let n = area <= 1 ? 1 + (r() < 0.35 ? 1 : 0) : area <= 4 ? 2 + Math.floor(r() * 2) : 3 + Math.floor(r() * 3);
    if (x.kind === 'rest' || x.boss) n = Math.min(n, 2);
    const places = [];
    for (let j = x.j; j < x.j + x.h; j++) for (let i = x.i; i < x.i + x.w; i++) DIRS.forEach(([dx, dy], d) => { if (!floor(i + dx, j + dy)) places.push([i, j, d]); });
    shuffle(places);
    let k = 0, lootable = 0;
    for (const [i, j, d] of places) {
      if (k >= n) break;
      if (!free(i, j, d) || (slots[key(i, j)] && slots[key(i, j)].size >= 3)) continue;
      take(i, j, d);
      const [dx, dy] = DIRS[d], t = set[Math.floor(r() * set.length)], jit = (r() - 0.5) * 0.3;
      const px = dx * 0.36 + (dy ? jit : 0), py = dy * 0.36 + (dx ? jit : 0);
      // a crate or a barrel: a loot spot, one a room (whether it holds anything, the Moon decides)
      if (LOOTABLE[t] && !lootable) { spot(LOOTABLE[t], i, j, px, py, (d + 2) % 4); lootable++; }
      else props.push({ t, i, j, dx: Math.round(px * 100) / 100, dy: Math.round(py * 100) / 100, r: d });
      k++;
    }
  }

  delete level.doorDirs;
  level.map = grid.map(row => row.join(''));
  level.gates = (level.gates || []).concat(gates);
  level.props = props;
  level.spots = spots;
  return level;
}

// Every floor cell leads to the entrance in both states of the seams once the reachable levers are
// pulled; every lever is reached with all the lever gates shut. Errors in words, [] if fine.
export function checkDressed(level) {
  const errors = [], H = level.map.length, W = level.map[0].length;
  const floor = (i, j) => i >= 0 && j >= 0 && i < W && j < H && level.map[j][i] !== '#';
  const seams = (level.gates || []).filter(g => !g.kind), levers = (level.gates || []).filter(g => g.lever);
  let total = 0;
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) if (floor(i, j)) total++;
  for (const st of [seams.map(g => g.open), seams.map(g => !g.open)]) {
    const open = new Set(), shutSeams = seams.filter((g, k) => !st[k]);
    for (let pass = 0; pass <= levers.length; pass++) {
      const sealed = new Set();
      for (const g of [...shutSeams, ...levers.filter(g => !open.has(g.id))]) { sealed.add(key(g.i, g.j) + '>' + key(g.ni, g.nj)); sealed.add(key(g.ni, g.nj) + '>' + key(g.i, g.j)); }
      const seen = new Set([key(level.start.i, level.start.j)]), q = [[level.start.i, level.start.j]];
      while (q.length) {
        const [i, j] = q.shift();
        for (const [dx, dy] of DIRS) { const ni = i + dx, nj = j + dy, k = key(ni, nj); if (seen.has(k) || !floor(ni, nj) || sealed.has(key(i, j) + '>' + k)) continue; seen.add(k); q.push([ni, nj]); }
      }
      if (pass === 0) for (const g of levers) if (!seen.has(key(g.lever.i, g.lever.j))) errors.push(level.name + ': рычаг ' + g.id + ' не достать');
      const more = levers.filter(g => !open.has(g.id) && seen.has(key(g.lever.i, g.lever.j)));
      if (!more.length) { if (seen.size !== total) errors.push(level.name + ': ко входу ведут ' + seen.size + ' из ' + total + ' клеток'); break; }
      for (const g of more) open.add(g.id);
    }
  }
  return [...new Set(errors)];
}
