// ============================================================================
//  Klinch: the dense dressing of tier 1 «Стоки и погреба» (2026-11-21)
// ----------------------------------------------------------------------------
//  dressTier1(level, ctx), called by tools/level-kit.mjs for tier 1 instead of the sparse props.
//  From the user's three reference frames and Lore vizualnyy-gid-yarusov.md «Ярус 1» (wood, barrels,
//  warm mud; brick collectors with a channel; ravines with roots and a strip of sky; a plank bridge):
//   - every room: ceiling beams, timber posts, a lantern on a chain in the big ones, its walls lined by
//     its trade (the tavern's racks of barrels, the bakery's oven and trough, the forge's anvil and
//     shackles, the watch's spears, the gravediggers' coffins...), the floor strewn (puddles, straw,
//     bricks, pots, a child's shoe);
//   - the chambers: a water channel along a wall with plank footbridges at its doorways and a culvert;
//     the chamber under the square: a hole in the vault with a shaft of cold light;
//   - the wells: the shaft of light from the street grate, rungs; the ravines: collapsed walls, roots,
//     rubble, leaves; the cellars by the cliff: a wall broken into the earth;
//   - the corridors: brick ribs of the collectors, mine frames in the crawls, puddles, rubble, roots,
//     drain grates, chalk arrows of Карма's son; the ring: lanterns on nails and Тибо's flour.
//  Props are records { t, i, j, dx, dy, r, h?, l?, w?, n?, v? } (js/Props3D.js builds them); a light
//  that belongs to a prop (a lantern, a bench's candle, a hole in the vault) goes into level.lights.
// ============================================================================

const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]];
const key = (i, j) => i + ',' + j;

/** Wall dressing by whose cellar it is; a crate or a barrel among them may be a loot spot. */
const THEMES = {
  home: ['shelf_full', 'rack', 'bench', 'cabinet', 'sacks', 'pots', 'basket', 'crate_open', 'barrel', 'shelf_full'],
  tavern: ['rack', 'vat', 'rack', 'shelf_full', 'bench', 'barrel', 'sacks'],
  bakery: ['oven', 'trough', 'flour', 'loaves', 'peel', 'shelf_full', 'sacks'],
  merchant: ['crate', 'crate_open', 'sacks', 'rack', 'shelf_full', 'barrel', 'crate'],
  herbs: ['shelf_full', 'herbs', 'bench', 'jars', 'basket', 'pots'],
  watch: ['spears', 'bench', 'cabinet', 'barrel', 'sacks'],
  hall: ['shelf_full', 'cabinet', 'bench', 'crate', 'sacks'],
  forge: ['anvil', 'shackles', 'coal', 'barrel', 'bench', 'rack'],
  yard: ['hay', 'wheel', 'sacks', 'crate', 'barrel'],
  grave: ['coffin', 'shovel', 'coffin', 'pots', 'sacks'],
  lair: ['nest', 'barrel_broken', 'crate_broken', 'sacks'],
  chamber: ['rack', 'vat', 'shelf_full', 'alcove', 'sacks', 'crate', 'barrel', 'rack'],
  ravine: ['collapse', 'rubble', 'collapse', 'planks'],
  well: ['rungs', 'bucket', 'barrel_small'],
  niche: ['barrel', 'pots', 'bones'],
  entry: ['rubble', 'sacks', 'crate_broken']
};
const LOOTABLE = { crate: 'crate', barrel: 'barrel', barrel_small: 'barrel' };
/** Groups on the floor, in the quarters of a cell off the ways through it. */
const GROUPS = {
  home: ['barrels', 'crates', 'table_set', 'sack_pile'], tavern: ['barrels', 'table_set', 'barrels'], bakery: ['flour', 'table_set', 'sack_pile'],
  merchant: ['crates', 'crates', 'sack_pile', 'barrels'], herbs: ['table_set', 'sack_pile', 'jars'], watch: ['table_set', 'barrels', 'crates'],
  hall: ['crates', 'table_set', 'crates'], forge: ['coal', 'barrels', 'crates'], yard: ['hay', 'crates', 'sack_pile'], grave: ['coffin', 'crates', 'coffin'],
  lair: ['nest', 'bones', 'crate_broken'], chamber: ['barrels', 'crates', 'sack_pile', 'rubble', 'table_set'], ravine: ['rubble', 'rubble'],
  well: ['bucket', 'bricks', 'sack_pile'], niche: [], entry: ['rubble', 'crates']
};
/** Rooms laid out by hand after a reference frame of the author's: [type, i, j, dx, dy, wall, params]. C3 «Камера у
 *  склона» is reference 2: shelves of crockery and barrels on racks in timber bays at the left, the wall broken
 *  into the earth with daylight above, the sunk channel with a plank bridge to the doorway; on the floor a
 *  basket, a stool, a tipped bucket, an old shoe, straw, a puddle, sacks, an open crate. (Its channel, bridge,
 *  culvert, collapse and hole in the vault are placed by the rules above, the same as in any chamber.) */
const AUTHORED = {
  C3: [
    // the walls: shelves of crockery and barrels on racks in timber bays (east and south), the vat in the west
    ['shelf_full', 18, 11, 0.4, 0.05, 1], ['bay', 18, 11, 0.4, 0, 1],
    ['rack', 18, 12, 0.05, 0.4, 2, { n: 2 }], ['bay', 18, 12, 0, 0.4, 2],
    ['shelf_full', 17, 12, 0.05, 0.4, 2], ['bay', 17, 12, 0, 0.4, 2],
    ['vat', 17, 12, -0.4, 0.05, 3], ['cabinet', 18, 11, 0.4, -0.3, 1],
    // the floor, the near half crowded as in the reference's foreground
    ['barrels', 17, 12, -0.27, -0.2, 0], ['basket', 17, 12, -0.22, 0.22, 0], ['stool', 17, 12, -0.05, 0.3, 1],
    ['bucket_spill', 17, 12, 0.12, -0.05, 1], ['shoe', 17, 12, -0.08, 0.12, 2], ['straw', 17, 12, 0.05, 0.05, 0],
    ['sack_pile', 18, 12, 0.27, 0.22, 0], ['crate_open', 18, 12, 0.3, -0.18, 1], ['crates', 18, 11, 0.27, 0.25, 0],
    ['sacks', 18, 11, 0.12, 0.3, 1, { n: 2 }], ['table_set', 18, 12, -0.2, -0.3, 0],
    ['puddle', 18, 12, -0.05, 0.1, 0, { w: 220 }], ['straw', 18, 12, 0.1, 0.25, 0], ['mud', 17, 12, 0.1, 0.1, 0], ['mud', 18, 12, 0, -0.05, 0],
    ['leaves', 17, 11, 0.05, 0.28, 0], ['bricks', 17, 11, -0.2, 0.25, 0], ['pots', 17, 12, -0.3, 0.05, 3],
    // a lantern on a chain over the shelves, as in the reference
    ['lantern_hang', 18, 12, 0.2, 0.15, 0]
  ]
};
/** Wall furniture framed by a timber bay. */
const BAYED = ['shelf_full', 'rack', 'vat', 'bench', 'cabinet', 'spears', 'coffin', 'shackles', 'herbs', 'loaves'];
/** Small things set beside a big one along the wall. */
const BESIDE = ['pots', 'sacks', 'basket', 'barrel_small', 'jugs', 'bucket', 'crate_open'];
const CLUTTER = ['puddle', 'straw', 'bricks', 'pots', 'puddle', 'stool', 'basket', 'bucket_spill', 'leaves', 'straw'];
const CELL = 800;
/** A tunnel's inner width and vault by its map character (Dungeon3D: DUNGEON_WIDE / NARROW / CRAWL). */
const TUNNEL = { ':': { w: 600, h: 500 }, ',': { w: 400, h: 420 }, ';': { w: 240, h: 290 } };

export function dressTier1(level, x) {
  const { r, grid, roomAt, floor, free, take, spot, props, shuffle } = x;
  const H = grid.length, W = grid[0].length, ceiling = level.ceiling || 600;
  const round = (v) => Math.round(v * 1000) / 1000;
  const lights = level.lights;
  const ring = new Set((level.ring || []).map(([i, j]) => key(i, j)));
  // a local point of a prop turned to wall d -> map px offset (Arch3D: rotation.y = atan2(wx, wy))
  const local = (d, lx, lz) => { const [wx, wy] = DIRS[d]; return [lx * wy + lz * wx, -lx * wx + lz * wy]; };
  const put = (t, i, j, dx, dy, d, extra) => props.push(Object.assign({ t, i, j, dx: round(dx), dy: round(dy), r: d }, extra || {}));
  const sky = new Set((level.sky || []).map(([i, j]) => key(i, j)));
  let shoes = 0;
  const bays = {};                        // timber bays a cell has
  // a room's wall sides on rock, without its doors
  const slotsFor = (room) => {
    const out = [];
    for (let j = room.j; j < room.j + room.h; j++) for (let i = room.i; i < room.i + room.w; i++) {
      DIRS.forEach(([dx, dy], d) => { const dd = level.doorDirs && level.doorDirs[key(i, j)]; if (!floor(i + dx, j + dy) && dd !== d) out.push([i, j, d]); });
    }
    return out;
  };
  const used = new Set();                 // wall slots dressed here: 'i,j:d'
  // the quarters of a cell already taken: a container or a rich chest in its corner (level.loot, the spots)
  const taken = new Set();
  for (const l of (level.loot || []).concat(x.spots || [])) if (l.dx && l.dy) taken.add(key(l.i, l.j) + ':' + Math.sign(l.dx) + ',' + Math.sign(l.dy));
  const quarterTaken = (i, j, sx, sy) => taken.has(key(i, j) + ':' + sx + ',' + sy);

  for (const room of level.rooms) {
    if (room.secret) continue;
    const vault = room.vault || ceiling, open = sky.has(key(room.i, room.j));
    const Wpx = room.w * CELL, Hpx = room.h * CELL;
    // the room's middle as a cell and an offset (an even side: on the line between two cells)
    const i0 = room.i + Math.floor((room.w - 1) / 2), j0 = room.j + Math.floor((room.h - 1) / 2);
    const mx = (room.w - 1) / 2 - Math.floor((room.w - 1) / 2), my = (room.h - 1) / 2 - Math.floor((room.h - 1) / 2);
    const mid = (t, ox, oy, d, extra) => put(t, i0, j0, mx + ox / CELL, my + oy / CELL, d, extra);
    const own = room.own, kind = room.kind, big = room.w * room.h >= 2, chamber = own === 'chamber';
    const v = () => round(r());

    // --- the vault: beams across the short side, posts --------------------------------------------
    if (!open && kind !== 'exit') {
      const alongX = Wpx >= Hpx, long = alongX ? Wpx : Hpx, short = alongX ? Hpx : Wpx;
      const n = Math.max(2, Math.round(long / 320));
      if (vault < 400) mid('boards', 0, 0, alongX ? 1 : 0, { w: short - 10, l: long - 10, h: vault });
      for (let k = 0; k < n; k++) {
        const o = -long / 2 + long * (k + 0.5) / n;
        // every other one a curved timber arch from wall to wall (reference 1), clear of the walls' middles
        const arch = (k % 2 === 0) && Math.abs(((o + long / 2) % CELL) - CELL / 2) > 150;
        mid(arch ? 'timber_arch' : 'beam', alongX ? o : 0, alongX ? 0 : o, alongX ? 1 : 0, { l: short - (arch ? 10 : 40), h: vault });
      }
      if (chamber || big) {
        const ox = Wpx / 2 - 90, oy = Hpx / 2 - 90;
        for (const [sx, sy] of [[-1, -1], [1, 1], [1, -1], [-1, 1]].slice(0, chamber ? 4 : 2)) mid('post', sx * ox, sy * oy, alongX ? 1 : 0, { h: vault });
      }
      // the timber frame of the walls: a post where two cells of a wall meet (reference 2), and in a big
      // room a post at every inner corner of its cells, off the ways through it
      for (let j = room.j; j < room.j + room.h; j++) for (let i = room.i; i < room.i + room.w; i++) {
        if (i < room.i + room.w - 1) for (const [d, sy] of [[0, -1], [2, 1]]) {
          const wall = (jj) => !floor(i, jj) && !floor(i + 1, jj);
          if ((sy < 0 && j === room.j && wall(j - 1)) || (sy > 0 && j === room.j + room.h - 1 && wall(j + 1))) put('post', i, j, 0.5, sy * 0.44, d, { h: vault, n: 0 });
        }
        if (j < room.j + room.h - 1) for (const [d, sx] of [[3, -1], [1, 1]]) {
          const wall = (ii) => !floor(ii, j) && !floor(ii, j + 1);
          if ((sx < 0 && i === room.i && wall(i - 1)) || (sx > 0 && i === room.i + room.w - 1 && wall(i + 1))) put('post', i, j, sx * 0.44, 0.5, d, { h: vault, n: 0 });
        }
        if (i < room.i + room.w - 1 && j < room.j + room.h - 1) put('post', i, j, 0.5, 0.5, 0, { h: vault });
      }
    }

    // --- the room's own: lights, the channel, the hole in the vault ----------------------------------
    const roomLight = lights.find(l => l.i >= room.i && l.i < room.i + room.w && l.j >= room.j && l.j < room.j + room.h && Math.abs(l.h - 330) < 2);
    if (room.id === 'B') {
      // the chamber under the square: the market's grate gave way — a hole with cold light in the middle
      mid('skyhole', 0, 0, 0, { h: vault, v: v() });
      if (roomLight) Object.assign(roomLight, { h: vault - 80, color: 0x9fb2c2, scale: 1.3 });
      for (const sx of [-1, 1]) {
        mid('lantern_hang', sx * 560, -560, 0, { h: vault });
        lights.push({ i: i0, j: j0, dx: round((mx * CELL + sx * 560)), dy: round(my * CELL - 560), h: vault - 150, scale: 0.8 });
      }
    } else if (!open && (chamber || (big && kind !== 'exit'))) {
      mid('lantern_hang', 0, 0, 0, { h: vault });
      if (roomLight) roomLight.h = vault - 150;
      else lights.push({ i: i0, j: j0, dx: round(mx * CELL), dy: round(my * CELL), h: vault - 150, scale: 0.8 });
    }
    if (own === 'well') {
      mid('shaft', 0, 0, 0, { h: vault });
    }
    if (open) {
      mid('shaft', 0, 0, 0, { h: 1500 });
      for (const [sx, sy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) mid('roots', sx * (Wpx / 2 - 60), sy * (Hpx / 2 - 60), 0, { h: 700 + Math.round(r() * 300), v: v() });
    }
    // the chamber by the slope (C3): the wall gave way into the earth, daylight through the vault above it
    if (room.id === 'C3') {
      const wall = slotsFor(room).find(([i, j, d]) => d === 0 || d === 3);
      if (wall) {
        const [i, j, d] = wall, [dx, dy] = DIRS[d];
        used.add(key(i, j) + ':' + d);
        put('collapse', i, j, dx * 0.4, dy * 0.4, d, { h: vault, v: v() });
        put('skyhole', i, j, dx * 0.15, dy * 0.15, d, { h: vault, v: v() });
        put('vines', i, j, dx * 0.25, dy * 0.25, d, { h: vault, v: v() });
        lights.push({ i, j, dx: round(dx * 0.15 * CELL), dy: round(dy * 0.15 * CELL), h: vault - 80, color: 0x9fb2c2, scale: 1 });
      }
    }

    // the wall slots: cells' sides on rock (an arch or a doorway never gets a prop)
    const slots = [];
    for (let j = room.j; j < room.j + room.h; j++) for (let i = room.i; i < room.i + room.w; i++) {
      DIRS.forEach(([dx, dy], d) => {
        const dd = level.doorDirs && level.doorDirs[key(i, j)];
        if (!floor(i + dx, j + dy) && dd !== d && !used.has(key(i, j) + ':' + d)) slots.push([i, j, d]);
      });
    }
    const arches = [];
    for (let j = room.j; j < room.j + room.h; j++) for (let i = room.i; i < room.i + room.w; i++) {
      DIRS.forEach(([dx, dy], d) => { if (floor(i + dx, j + dy) && !roomAt[key(i + dx, j + dy)]) arches.push([i, j, d]); });
    }

    // a channel along one wall of a chamber (C3, C4, D), plank bridges at its doorways, a culvert
    if (chamber && room.id !== 'B' && room.id !== 'D') {
      const sides = [0, 1, 2, 3].map(d => ({ d, arches: arches.filter(a => a[2] === d), cells: [] }));
      for (const s of sides) {
        for (let j = room.j; j < room.j + room.h; j++) for (let i = room.i; i < room.i + room.w; i++) {
          const [dx, dy] = DIRS[s.d], edge = (dx > 0 && i === room.i + room.w - 1) || (dx < 0 && i === room.i) || (dy > 0 && j === room.j + room.h - 1) || (dy < 0 && j === room.j);
          if (edge) s.cells.push([i, j]);
        }
      }
      // a side whose corners hold no chest (the channel is sunk in the floor along it)
      const clear = (sd) => sd.cells.every(([i, j]) => [[1, 1], [-1, 1], [1, -1], [-1, -1]].every(([sx, sy]) =>
        !quarterTaken(i, j, sx, sy) || !((DIRS[sd.d][0] && sx === DIRS[sd.d][0]) || (DIRS[sd.d][1] && sy === DIRS[sd.d][1]))));
      const ok = sides.filter(clear);
      const best = ok.filter(s => s.arches.length && s.arches.length < s.cells.length).sort((a, b) => b.arches.length - a.arches.length)[0]
        || ok.filter(s => s.arches.length).sort((a, b) => a.arches.length - b.arches.length)[0];
      if (best) {
        const d = best.d, [dx, dy] = DIRS[d];
        for (const [i, j] of best.cells) {
          take(i, j, d);
          used.add(key(i, j) + ':' + d);
          // the floor is cut where the channel runs; nothing else stands on that side of the cell
          const cx = (i + 0.5) * CELL + dx * 0.36 * CELL, cy = (j + 0.5) * CELL + dy * 0.36 * CELL;
          (level.floorCuts = level.floorCuts || []).push(dx ? [cx - 101, cy - CELL / 2, cx + 101, cy + CELL / 2] : [cx - CELL / 2, cy - 101, cx + CELL / 2, cy + 101]);
          for (const [sx, sy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) if ((dx && sx === dx) || (dy && sy === dy)) taken.add(key(i, j) + ':' + sx + ',' + sy);
          put('channel', i, j, dx * 0.36, dy * 0.36, d, { l: CELL });
          if (best.arches.some(a => a[0] === i && a[1] === j)) put('footbridge', i, j, dx * 0.36, dy * 0.36, d);
        }
        const dry = best.cells.find(([i, j]) => !best.arches.some(a => a[0] === i && a[1] === j));
        if (dry) put('culvert', dry[0], dry[1], dx * 0.4, dy * 0.4, d);
      }
    }

    // a room laid out by hand after a reference frame: its walls and floor are its own list
    const authored = AUTHORED[room.id];
    if (authored) for (const a of authored) {
      put(a[0], a[1], a[2], a[3], a[4], a[5], Object.assign({ h: vault, v: v() }, a[6] || {}));
      // its own lights: a lantern hangs, a table's candle burns
      if (a[0] === 'lantern_hang') lights.push({ i: a[1], j: a[2], dx: round(a[3] * CELL), dy: round(a[4] * CELL), h: vault - 150, scale: 0.9 });
      if (a[0] === 'table_set') lights.push({ i: a[1], j: a[2], dx: round(a[3] * CELL), dy: round(a[4] * CELL), h: 90, scale: 0.5 });
    }

    // --- the walls by the room's trade ---------------------------------------------------------------
    const theme = THEMES[own] || THEMES.home;
    let lootable = 0, k = 0;
    const cliff = ['N6', 'K1', 'R1', 'R2'].includes(room.id);
    for (const [i, j, d] of authored ? [] : shuffle(slots.slice())) {
      if (used.has(key(i, j) + ':' + d)) continue;
      used.add(key(i, j) + ':' + d);
      take(i, j, d);
      const [dx, dy] = DIRS[d];
      let t = theme[k % theme.length];
      if (k === 0 && cliff) t = 'collapse';
      if (own === 'well' && k === 0) t = 'rungs';
      k++;
      if (k > 4 * room.w * room.h) break;
      let jit = (r() - 0.5) * 0.2;
      // a side wall of a cell with a door: the thing stands back from the doorway (the leaf swings there)
      const dd = level.doorDirs && level.doorDirs[key(i, j)];
      if (dd != null && dd !== d && (dd + 2) % 4 !== d) jit = -(DIRS[dd][0] || DIRS[dd][1]) * 0.18;
      // a chest in a corner of this wall: the thing stands at the wall's other end
      for (const [sx, sy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
        if (!quarterTaken(i, j, sx, sy)) continue;
        if ((dx && Math.sign(dx) === sx) || (dy && Math.sign(dy) === sy)) jit = -(dx ? sy : sx) * 0.2;
      }
      const px = dx * 0.4 + (dy ? jit : 0), py = dy * 0.4 + (dx ? jit : 0);
      if (LOOTABLE[t] && !lootable && room.kind !== 'exit') { spot(LOOTABLE[t], i, j, dx * 0.36, dy * 0.36, (d + 2) % 4); lootable++; continue; }
      put(t, i, j, px, py, d, { h: open ? 900 : vault, n: t === 'rack' && (vault > 400 || r() < 0.4) ? 2 : 1, v: v() });
      // a timber bay frames the big ones, two at most a cell (reference 2's left side)
      if (BAYED.includes(t) && !open && own !== 'well' && (bays[key(i, j)] || 0) < 2 && r() < 0.85) {
        bays[key(i, j)] = (bays[key(i, j)] || 0) + 1;
        put('bay', i, j, dx * 0.4, dy * 0.4, d, { h: vault });
      }
      // a smaller thing beside it, along the wall
      if (!['collapse', 'rungs', 'channel', 'alcove', 'oven'].includes(t) && r() < 0.75) {
        const side = r() < 0.5 ? -1 : 1, [ax, ay] = local(d, side * 250, 0);
        put(BESIDE[Math.floor(r() * BESIDE.length)], i, j, px + ax / CELL, py + ay / CELL, d, { v: v() });
      }
      // the workbench's candle is a light
      if (t === 'bench') { const [lx, ly] = local(d, 52, 30); lights.push({ i, j, dx: round(px * CELL + lx), dy: round(py * CELL + ly), h: 102, scale: 0.55 }); }
    }
    // the trade's extra: the bakery's flour on the floor, the forge's coal, the yard's hay
    if (own === 'herbs') mid('herbs', 0, -Hpx / 2 + 120, 0, { h: vault });

    for (const l of lights) {
      if (l.color != null || (l.h !== 150 && l.h !== 170) || l.i < room.i || l.i >= room.i + room.w || l.j < room.j || l.j >= room.j + room.h) continue;
      const d = DIRS.findIndex(([dx, dy]) => (dx && Math.sign(l.dx) === dx && Math.abs(l.dx) > 200) || (dy && Math.sign(l.dy) === dy && Math.abs(l.dy) > 200));
      if (d < 0) continue;
      const [wx, wy] = DIRS[d];
      put('sconce', l.i, l.j, (l.dx - wx * 54) / CELL, (l.dy - wy * 54) / CELL, d, { h: l.h });
    }
    if (!open && vault < 400 && own !== 'well') {
      for (let j = room.j; j < room.j + room.h; j++) for (let i = room.i; i < room.i + room.w; i++) if (r() < 0.7) put('mud', i, j, (r() - 0.5) * 0.3, (r() - 0.5) * 0.3, 0, { v: v() });
    }
    if (room.id === 'B') mid('vines', 0, 0, 0, { h: vault, v: v() });
    if (open) for (const [sx, sy] of [[1, 1], [-1, -1]]) mid('vines', sx * (Wpx / 2 - 120), sy * (Hpx / 2 - 120), 0, { h: 900, v: v() });

    // --- the floor ----------------------------------------------------------------------------------
    const groups = GROUPS[own] || GROUPS.home;
    let g = Math.floor(r() * groups.length);
    for (let j = room.j; j < (authored ? room.j : room.j + room.h); j++) for (let i = room.i; i < room.i + room.w; i++) {
      // a quarter is taken by the room's container or a rich chest in its corner, or the guard
      const corners = shuffle([[1, 1], [-1, 1], [1, -1], [-1, -1]]).filter(([sx, sy]) => !quarterTaken(i, j, sx, sy));
      const nGroups = !groups.length || kind === 'exit' || room.id === 'B' && i === i0 && j === j0 ? 0 : room.w * room.h === 1 ? 3 : 2;
      for (let q = 0; q < nGroups && corners.length; q++) {
        const [sx, sy] = corners.shift(), t = groups[g++ % groups.length];
        put(t, i, j, sx * 0.27, sy * 0.27, Math.floor(r() * 4), { v: v() });
        if (t === 'table_set') lights.push({ i, j, dx: round(sx * 0.27 * CELL), dy: round(sy * 0.27 * CELL), h: 90, scale: 0.5 });
      }
      const n = open ? 3 : chamber ? 2 + (r() < 0.5 ? 1 : 0) : 1 + (r() < 0.6 ? 1 : 0);
      for (let q = 0; q < n && corners.length; q++) {
        const [sx, sy] = corners.shift();
        let t = open ? ['rubble', 'leaves', 'bricks'][q % 3] : CLUTTER[Math.floor(r() * CLUTTER.length)];
        if (!open && shoes < 3 && own === 'home' && r() < 0.25) { t = 'shoe'; shoes++; }
        put(t, i, j, sx * (0.18 + r() * 0.1), sy * (0.18 + r() * 0.1), Math.floor(r() * 4), { v: v(), w: 120 + Math.round(r() * 80) });
      }
    }
  }

  // --- the corridors ------------------------------------------------------------------------------------
  const corridorCells = [];
  for (let j = 1; j < H - 1; j++) for (let i = 1; i < W - 1; i++) if (TUNNEL[grid[j][i]] && !roomAt[key(i, j)]) corridorCells.push([i, j]);
  let n = 0;
  for (const [i, j] of corridorCells) {
    const ch = grid[j][i], T = TUNNEL[ch], nb = DIRS.map(([dx, dy]) => floor(i + dx, j + dy));
    const ew = nb[1] && nb[3] && !nb[0] && !nb[2], ns = nb[0] && nb[2] && !nb[1] && !nb[3];
    const across = ew ? 1 : 0;                   // a rib's x runs across the way: an E-W way -> a N-S rib (r 1)
    n++;
    if (ew || ns) put(ch === ';' ? 'frame' : 'rib', i, j, 0, 0, across, { w: T.w, h: T.h });
    const sideDirs = DIRS.map((dd, d) => d).filter(d => !nb[d]);
    const side = sideDirs[Math.floor(r() * sideDirs.length)];
    const edge = (T.w / 2 - 70) / CELL;
    if (ring.has(key(i, j)) && n % 3 === 0) put('flour_trail', i, j, 0, 0, 0, { v: round(r()) });
    const roll = r();
    if (side == null) { if (roll < 0.5) put('puddle', i, j, 0, 0, 0, { w: 160 }); continue; }
    const [sx, sy] = DIRS[side];
    if (ch === ';') {
      if (roll < 0.35) put('roots', i, j, sx * 0.05, sy * 0.05, side, { h: T.h, v: round(r()) });
      else if (roll < 0.55) put('rubble', i, j, sx * edge * 0.7, sy * edge * 0.7, side, { v: round(r()) });
      continue;
    }
    const things = ['bricks', 'sacks', 'barrel_small', 'roots', 'crate_broken', 'rubble', 'pots', 'basket'];
    if (roll < 0.3) put('puddle', i, j, sx * 0.05, sy * 0.05, 0, { w: 150 + Math.round(r() * 80) });
    else if (roll < 0.38) put('grate_floor', i, j, 0, 0, 0);
    if (r() < 0.12) put('chalk', i, j, sx * (T.w / 2 - 78) / CELL, sy * (T.w / 2 - 78) / CELL, side, { v: round(r()) });
    // one thing at a wall, often a second at the other
    for (const sd of [side, (side + 2) % 4]) {
      if (nb[sd] || r() > (sd === side ? 0.85 : 0.4)) continue;
      const t = things[Math.floor(r() * things.length)], [ex, ey] = DIRS[sd];
      put(t, i, j, ex * edge, ey * edge, sd, { h: T.h, n: 2, v: round(r()) });
    }
  }
  // the ring under the square: a lantern on a nail every third cell of its outer wall
  let rk = 0;
  for (const [i, j] of level.ring || []) {
    if (rk++ % 3) continue;
    const d = DIRS.findIndex(([dx, dy]) => !floor(i + dx, j + dy));
    if (d < 0 || lights.some(l => l.i === i && l.j === j)) continue;
    lights.push({ i, j, dx: DIRS[d][0] * 280, dy: DIRS[d][1] * 280, h: 250, scale: 1.2 });
  }
  for (const l of lights) if (ring.has(key(l.i, l.j)) && l.h === 250) l.scale = 1.2;
  // the lanterns on nails (the level's own lights in the collectors) get their iron and glass
  for (const l of lights) {
    const ch = grid[l.j] && grid[l.j][l.i];
    if (!TUNNEL[ch] || roomAt[key(l.i, l.j)] || l.color != null || l.h !== 250) continue;
    const d = DIRS.findIndex(([dx, dy]) => Math.sign(l.dx) === dx && Math.sign(l.dy) === dy);
    if (d < 0) continue;
    const [dx, dy] = DIRS[d], back = 50;
    put('lantern_wall', l.i, l.j, (l.dx - dx * back) / CELL, (l.dy - dy * back) / CELL, d);
    l.h = 236;
  }
}
