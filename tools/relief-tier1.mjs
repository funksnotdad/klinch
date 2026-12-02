// ============================================================================
//  Klinch: the relief of tier 1 (2026-12-02, the author's list of 29.11, point 8)
// ----------------------------------------------------------------------------
//  reliefTier1(level, runs), used by make-tier1.mjs on every variant once it is dressed:
//   - rise: rooms and stretches of tunnel a step (60 or 120 px) above or below the rest of the floor;
//     the ground climbs to the west, to the cemetery's hill and the gravediggers' stair, and falls to
//     the east, to the fissure; platforms in the halls;
//   - treads: steps on the edges between places of different height (a room and its tunnel, two
//     stretches of tunnel); inside a hall only where the plan says — elsewhere a platform's edge is a
//     ledge: up only by its steps, down by a jump anywhere (the author, 2.12);
//   - channel: in the collectors (',' and ':') the water runs by one wall, not down the middle; it cuts
//     a side way on its side: a footbridge over it, or a bank (no bridge — a dead end: the other side
//     is seen, not reached); the ring's runs by its inner wall;
//   - the water's flow: down to the wells (and the chamber under the square, the well in its middle),
//     never up a step; where it goes down one, it falls.
//  checkRelief(level): no step higher than 120, no step on a seam, a bridge or a grate, the ring flat,
//  and every floor cell leads to the entrance by ways there and back in every state of the seams.
// ============================================================================

const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]];
const key = (i, j) => i + ',' + j;
const edgeKey = (a, b) => key(...a) + '>' + key(...b);

/** Whole rooms a step up or down (px). */
export const ROOM_RISE = {
  // west and north-west: the hill of the cemetery — the gravediggers' stair, their cellars, the slope chamber
  H: 120, SN5: 120, C3: 60, Z: 60, YD: 60, ML: 60,
  // north: the town hall stands higher
  HL: 60,
  // east: the steps of the Пролом come down into the main collector
  A: 60,
  // south and south-east: down toward the fissure — the campfire chamber in its hollow, Veda's, the cliff cellars
  D: -60, VD: -60, K1: -60, K2: -60, K3: -60
};

/** Tunnel cells a step up or down: the tunnels climb and fall (the steps are where the height changes). */
export const CELL_RISE = {
  // the slope chamber up to the gravediggers' stair: two flights
  '17,10': 60, '17,9': 120, '17,8': 120,
  // the crawl from the slope chamber to the gravediggers' cellars, at its height; down again toward the Осыпь
  '16,12': 60, '15,12': 60, '14,12': 60, '13,13': 60,
  // from the gravediggers' stair down to the convoy yard's cellar
  '19,6': 120, '20,6': 60, '20,5': 60, '19,4': 60,
  // the collector up to the town hall
  '26,7': 60, '26,6': 60,
  // down to the campfire chamber, Veda's cellar and toward the store
  '26,22': -60, '27,23': -60, '26,25': -60, '26,26': -60
};

/** Platforms in the halls: cells a step up (px, from the floor), their steps from the cells beside them. */
export const PLATFORMS = [
  { room: 'R1', cells: [[38, 11], [38, 12]], rise: 60, treads: [[[37, 12], [38, 12]]] },
  { room: 'R2', cells: [[39, 19], [39, 20]], rise: 60, treads: [[[38, 20], [39, 20]]] },
  { room: 'F', cells: [[29, 24], [30, 24]], rise: 60, treads: [[[29, 23], [29, 24]]] },
  { room: 'G', cells: [[39, 6], [39, 7]], rise: 60, treads: [[[38, 7], [39, 7]]] },
  { room: 'E', cells: [[22, 8], [23, 8]], rise: 60, treads: [[[23, 9], [23, 8]]] }
];

/** Side ways a channel cuts with no bridge: the west and east spokes of the chamber under the square end on the
 *  ring's bank (the ring is seen across the water; the chamber is reached by its north and south spokes). */
export const BANKS = ['22,16>21,16', '30,16>31,16'];

const COLLECTOR = new Set([':', ',']);

export function reliefTier1(level, runs) {
  const grid = level.map, H = grid.length, W = grid[0].length;
  const floor = (i, j) => i >= 0 && j >= 0 && i < W && j < H && grid[j][i] !== '#';
  const roomAt = {};
  for (const r of level.rooms) for (let j = r.j; j < r.j + r.h; j++) for (let i = r.i; i < r.i + r.w; i++) roomAt[key(i, j)] = r.id;
  const errors = [];

  // --- heights ---------------------------------------------------------------------------------
  /** @type {Record<string, number>} */
  const rise = {};
  for (const r of level.rooms) {
    const v = ROOM_RISE[r.id];
    if (v) for (let j = r.j; j < r.j + r.h; j++) for (let i = r.i; i < r.i + r.w; i++) rise[key(i, j)] = v;
  }
  for (const [k, v] of Object.entries(CELL_RISE)) {
    const [i, j] = k.split(',').map(Number);
    if (!floor(i, j) || roomAt[k]) errors.push('подъём не на ходу: ' + k);
    rise[k] = v;
  }
  const inside = new Set();
  for (const p of PLATFORMS) {
    for (const [i, j] of p.cells) { if (roomAt[key(i, j)] !== p.room) errors.push('площадка ' + p.room + ' не в зале: ' + key(i, j)); rise[key(i, j)] = p.rise; }
    for (const [a, b] of p.treads) { inside.add(edgeKey(a, b)); inside.add(edgeKey(b, a)); }
  }
  // the dead ends dressed in later (level-kit's spurs: no room, no run) take the height of what they hang off
  const runAt = {};
  for (const t of runs) for (const c of t.cells) runAt[key(...c)] = t;
  const spur = (i, j) => floor(i, j) && !roomAt[key(i, j)] && !runAt[key(i, j)];
  const queue = [];
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) if (floor(i, j) && !spur(i, j)) queue.push([i, j]);
  const seen = new Set(queue.map(c => key(...c)));
  while (queue.length) {
    const [i, j] = queue.shift();
    for (const [dx, dy] of DIRS) {
      const ni = i + dx, nj = j + dy, k = key(ni, nj);
      if (seen.has(k) || !spur(ni, nj)) continue;
      seen.add(k);
      if (rise[key(i, j)]) rise[k] = rise[key(i, j)];
      queue.push([ni, nj]);
    }
  }

  // --- steps -----------------------------------------------------------------------------------
  const treads = [];
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    if (!floor(i, j)) continue;
    for (const [dx, dy] of [[1, 0], [0, 1]]) {
      const ni = i + dx, nj = j + dy;
      if (!floor(ni, nj)) continue;
      const a = rise[key(i, j)] || 0, b = rise[key(ni, nj)] || 0, k = edgeKey([i, j], [ni, nj]);
      if (a === b) continue;
      if (Math.abs(a - b) > 120) errors.push('ступень выше 120: ' + k);
      const sameRoom = roomAt[key(i, j)] && roomAt[key(i, j)] === roomAt[key(ni, nj)];
      if (!sameRoom || inside.has(k)) treads.push(k);
    }
  }

  // --- the channel -----------------------------------------------------------------------------
  /** @type {Record<string, { side?: number, corner?: number[], flow: number }>} */
  const channel = {};
  const crossings = [];
  const dirOf = (a, b) => DIRS.findIndex(([dx, dy]) => a[0] + dx === b[0] && a[1] + dy === b[1]);
  for (const t of runs) {
    if (!COLLECTOR.has(t.ch)) continue;
    const n = t.cells.length;
    // each cell's ways along its run (a one-cell run: the two places it joins)
    const along = t.cells.map((c, k) => {
      const out = [];
      const prev = k > 0 ? t.cells[k - 1] : t.loop ? t.cells[n - 1] : null, next = k < n - 1 ? t.cells[k + 1] : t.loop ? t.cells[0] : null;
      for (const o of [prev, next]) if (o) out.push(dirOf(c, o));
      if (out.length < 2 && !t.loop) {
        // an end: the way on into the room or the run it joins
        for (let d = 0; d < 4; d++) {
          const [dx, dy] = DIRS[d], o = [c[0] + dx, c[1] + dy];
          if (out.includes(d) || !floor(...o)) continue;
          if (n === 1 || out.length === 1 && (d + 2) % 4 === out[0]) out.push(d);
        }
      }
      return out;
    });
    const straight = along.map(a => a.length !== 2 || a[0] % 2 === a[1] % 2);
    // the side: the ring's — its inner wall; another run's — the side with fewer ways off it (N or E on a tie)
    const sideOf = (c, a) => {
      if (t.loop) {
        const ring = t.cells, ci = ring.reduce((x, q) => x + q[0], 0) / ring.length, cj = ring.reduce((x, q) => x + q[1], 0) / ring.length;
        const axis = a[0] % 2;          // 0 — north-south, 1 — east-west
        return axis === 1 ? (cj > c[1] ? 2 : 0) : (ci > c[0] ? 1 : 3);
      }
      return null;
    };
    let runSide = null;
    if (!t.loop) {
      const axis = along[0][0] % 2, sides = axis === 1 ? [0, 2] : [1, 3];
      const cost = sides.map(d => t.cells.filter((c, k) => { const [dx, dy] = DIRS[d]; return floor(c[0] + dx, c[1] + dy) && !along[k].includes(d); }).length);
      runSide = cost[1] < cost[0] ? sides[1] : sides[0];
    }
    t.cells.forEach((c, k) => {
      const a = along[k];
      if (!straight[k]) { channel[key(...c)] = { corner: a.slice().sort((x, y) => x - y), flow: -1 }; return; }
      const side = t.loop ? sideOf(c, a) : runSide;
      channel[key(...c)] = { side, flow: -1 };
      const [dx, dy] = DIRS[side], o = [c[0] + dx, c[1] + dy];
      if (floor(...o) && !a.includes(side)) crossings.push(edgeKey(c, o));
    });
  }
  const banks = [], footbridges = [];
  const flip = (k) => k.split('>').reverse().join('>');
  for (const k of crossings) (BANKS.includes(k) || BANKS.includes(flip(k)) ? banks : footbridges).push(k);
  for (const b of BANKS) if (!crossings.includes(b) && !crossings.includes(flip(b))) errors.push('берег не на канале: ' + b);

  // --- the flow --------------------------------------------------------------------------------
  // down to the wells first (and the chamber under the square: its well); what does not reach one runs into
  // the cellar its run ends at (a culvert under the threshold); a cell lower than the next never feeds it
  const coll = (i, j) => !!channel[key(i, j)];
  // the lowest room beside a cell (a well's only, or any); flat: none higher than the cell
  const sinkRoom = (i, j, wells, flat) => {
    let best = -1, low = Infinity;
    DIRS.forEach(([dx, dy], d) => {
      const k = key(i + dx, j + dy), r = roomAt[k], rec = r && level.rooms.find(x => x.id === r);
      if (!rec || (wells && rec.own !== 'well' && rec.id !== 'B')) return;
      const h = rise[k] || 0;
      if (flat && h > (rise[key(i, j)] || 0)) return;
      if (h < low) { low = h; best = d; }
    });
    return best;
  };
  for (const [wells, flat] of [[true, true], [false, true], [false, false]]) {
    const q = [];
    for (const k of Object.keys(channel)) {
      const [i, j] = k.split(',').map(Number), d = sinkRoom(i, j, wells, flat);
      if (channel[k].flow < 0 && d >= 0) { channel[k].flow = d; q.push([i, j]); }
    }
    while (q.length) {
      const [i, j] = q.shift();
      DIRS.forEach(([dx, dy], d) => {
        const ni = i + dx, nj = j + dy, k = key(ni, nj);
        if (!coll(ni, nj) || channel[k].flow >= 0 || (rise[k] || 0) < (rise[key(i, j)] || 0)) return;
        channel[k].flow = (d + 2) % 4;
        q.push([ni, nj]);
      });
    }
  }

  // a step down along the water: it falls there (whatever way the flat stretches run)
  for (const k of Object.keys(channel)) {
    const [i, j] = k.split(',').map(Number);
    const d = DIRS.findIndex(([dx, dy]) => coll(i + dx, j + dy) && (rise[key(i + dx, j + dy)] || 0) < (rise[k] || 0));
    if (d >= 0) channel[k].flow = d;
  }

  level.rise = rise;
  level.treads = treads.sort();
  level.banks = banks.sort();
  level.footbridges = footbridges.sort();
  level.channel = channel;
  return errors;
}

// No step higher than 120 px, none on a seam, a bridge or a grate; the ring flat; every floor cell leads to the
// entrance by ways there and back (a ledge only down, a bank never) in both states of the seams, the other gates open.
export function checkRelief(level) {
  const errors = [], grid = level.map, H = grid.length, W = grid[0].length, rise = level.rise || {};
  const floor = (i, j) => i >= 0 && j >= 0 && i < W && j < H && grid[j][i] !== '#';
  const r = (k) => rise[k] || 0;
  const treads = new Set(), banks = new Set();
  for (const e of level.treads || []) { treads.add(e); treads.add(e.split('>').reverse().join('>')); }
  for (const e of level.banks || []) { banks.add(e); banks.add(e.split('>').reverse().join('>')); }
  for (const g of level.gates || []) if (r(key(g.i, g.j)) !== r(key(g.ni, g.nj))) errors.push(level.name + ': ступень на проходе ' + g.id);
  for (const [i, j] of level.ring || []) if (r(key(i, j))) errors.push(level.name + ': кольцо не ровное в ' + key(i, j));
  // a way there and back between neighbours
  const both = (a, b) => {
    if (banks.has(a + '>' + b)) return false;
    return r(a) === r(b) || treads.has(a + '>' + b);
  };
  const seams = (level.gates || []).filter(g => !g.kind);
  for (const flip of [false, true]) {
    const sealed = new Set();
    for (const g of seams) if (flip ? g.open : !g.open) { sealed.add(key(g.i, g.j) + '>' + key(g.ni, g.nj)); sealed.add(key(g.ni, g.nj) + '>' + key(g.i, g.j)); }
    const start = key(level.start.i, level.start.j), seen = new Set([start]), q = [[level.start.i, level.start.j]];
    while (q.length) {
      const [i, j] = q.shift();
      for (const [dx, dy] of DIRS) {
        const ni = i + dx, nj = j + dy, a = key(i, j), b = key(ni, nj);
        if (seen.has(b) || !floor(ni, nj) || sealed.has(a + '>' + b) || !both(a, b)) continue;
        seen.add(b);
        q.push([ni, nj]);
      }
    }
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) if (floor(i, j) && !seen.has(key(i, j))) errors.push(level.name + (flip ? ' (пара сменилась)' : '') + ': ' + key(i, j) + ' не ведёт ко входу по рельефу');
  }
  return errors;
}
