// ============================================================================
//  Klinch — tiers 2–5 of the Vault (#82, 2026-11-19)
// ----------------------------------------------------------------------------
//  node tools/make-tiers.mjs           write js/LevelsDeep.js (LEVEL_TIER2_A … LEVEL_TIER5_B,
//                                      LEVEL_TIERS, SORTIE_DEEP_SOURCES)
//  node tools/make-tiers.mjs --print   also print every map as text
//
//  Lore: Lore/worldbuilding/locations/khranilishche.md (what each tier eats), ossuariy, topi,
//  kontory, zal-prigovora; Lore/worldbuilding/systems/vizualnyy-gid-yarusov.md (spaces, palette,
//  light); bestiariy.md (who lives where). Tier 1 is hand-planned under the town (make-tier1.mjs);
//  the deep tiers are not under anything — they are laid out on a lattice of SLOTS (10 × 10 cells):
//  one room per slot (the tier's named spaces, the rest — small junction chambers), the slots joined
//  by corridors along a seeded spanning tree plus extra edges (loops — Jaquays: several ways round,
//  research/tier1-layout.md). The way down lies BEHIND the tier's master (the stairs' slot joins
//  only the boss's). Corridors come in the three widths of tier 1 (':' 6 m, ',' 4 m, ';' 2.4 m);
//  a straight run longer than LONG gets a small chamber in its middle (a well, a niche); a few
//  niches open off the corridors behind SECRET masonry.
//  Vdokh: the rooms stay; the corridors are re-dug — variant A and B are two seeds of the edges,
//  and the Шевеление pair (two seams on loop edges) differs too.
//  Checks (the script stops on a failure): every adjacency of floor cells is one we meant, every
//  floor cell leads to the entrance in both states of the pair, no bare straight run over LONG.
// ============================================================================
import fs from 'node:fs';
import path from 'node:path';
import url from 'node:url';
import { dressLevel, checkDressed } from './level-kit.mjs';

const ROOT = path.resolve(path.dirname(url.fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'js', 'LevelsDeep.js');
const CELL = 800, SLOT = 10, LONG = 8;
const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]];
const key = (i, j) => i + ',' + j;
const TUNNEL = new Set([':', ',', ';']);

// --- The tiers ----------------------------------------------------------------------------------
// rooms: id, name, kind (up — the stair from above, the start; exit — the Order's lift to the town;
// stairs — the way down, behind the boss; rest — Привал; fight — a guard; stash — a container
// only; empty; door — tier 5's Door of the Hunger), size [w, h], guard (enemy id), loot (coins,
// extra items, a rare weapon), echo (a memory to read: SortieScene shows it), sky (open to a shaft
// of light), boss, lair (where the Shade with your bag waits on this tier).
// look: the stone, the air, the light (Dungeon3D reads the level's own fields).
const TIERS = [
  {
    n: 2, id: '2', name: 'Оссуарий и Врата', short: 'Ограда', cols: 6, rows: 4, seeds: [21, 57],
    look: { wallColor: 0x8c826e, wallPattern: 'bones', floorColor: 0x46443f, ceilingColor: 0x3e3d39, mortarColor: 0x2a2622, brickColor: 0x9a8e74, brickPattern: 'bones',
      gutterColor: 0x2c2724, fogColor: 0x0e1316, fogDensity: 0.00038, fillColor: 0x465c68, fillIntensity: 0.26, torchColor: 0xe0a35a, ceiling: 620 },
    widths: { main: 0.3, col: 0.45, crawl: 0.25 }, nodes: ['Ниша с черепами', 'Развилка галерей', 'Каменный мешок', 'Пост у решётки', 'Звонница цепей'],
    lightColor: null, nodeKind: 'empty',
    patrols: ['warden', 'shnyr', 'communicant', 'warden', 'chained'],
    rooms: [
      { id: 'A', name: 'Лестница из Стоков', kind: 'up', size: [2, 2] },
      { id: 'X', name: 'Подъёмник Ордена', kind: 'exit', size: [2, 2], out: 'Подъёмник Ордена — в Кромку · расчёт' },
      { id: 'D', name: 'Караульня у жаровни', kind: 'rest', size: [2, 2] },
      { id: 'B', name: 'Зал Врат', kind: 'fight', size: [3, 3], guard: 'gatekeeper', boss: true, vault: 760, loot: { coins: 45, items: ['draught'], rare: 'shield' } },
      { id: 'H', name: 'Врата — спуск в Топи', kind: 'stairs', size: [2, 2] },
      { id: 'G', name: 'Галерея черепов', kind: 'fight', size: [4, 2], guard: 'shnyr', lair: true, loot: { coins: 20 } },
      { id: 'C1', name: 'Тюремный пояс', kind: 'fight', size: [4, 2], guard: 'chained', loot: { coins: 18, items: ['bandage'] } },
      { id: 'C2', name: 'Клетки десятины', kind: 'fight', size: [3, 3], guard: 'warden', echo: 'cages' },
      { id: 'K', name: 'Обвал Церкви Ключа', kind: 'empty', size: [3, 3], sky: true, echo: 'church' },
      { id: 'W1', name: 'Караульня Надзирателей', kind: 'fight', size: [3, 2], guard: 'warden', loot: { coins: 26, items: ['bandage'] } },
      { id: 'P', name: 'Процессионный путь', kind: 'empty', size: [5, 2] },
      { id: 'S1', name: 'Склад цепей', kind: 'stash', size: [2, 2], loot: { coins: 16, rare: 'axe' } },
      { id: 'S2', name: 'Пюпитр с журналом', kind: 'stash', size: [2, 2], loot: { coins: 12, items: ['draught'] } },
      { id: 'E1', name: 'Келья Земляных', kind: 'fight', size: [2, 2], guard: 'shnyr', loot: { coins: 14 } }
    ],
    secrets: [{ coins: 30, items: ['draught'] }, { coins: 22, rare: 'old_sword2h' }]
  },
  {
    n: 3, id: '3', name: 'Затопленные Топи', short: 'Забвение', cols: 6, rows: 4, seeds: [33, 81],
    look: { wallColor: 0x343c32, wallPattern: 'moss', floorColor: 0x101618, floorPattern: 'water', floorSpecular: 0.55, ceilingColor: 0x262c28, mortarColor: 0x121612,
      brickColor: 0x2e3a2a, brickPattern: 'moss', gutterColor: 0x0f1416, fogColor: 0x0c1312, fogDensity: 0.0006, fillColor: 0x3e5a4e, fillIntensity: 0.2, torchColor: 0xd9a35e, ceiling: 640 },
    widths: { main: 0.2, col: 0.5, crawl: 0.3 }, nodes: ['Островок', 'Гать', 'Затопленная арка', 'Обломок лестницы', 'Колодец забвения'],
    lightColor: 0x6f9a7e, nodeKind: 'empty',
    patrols: ['drowned', 'faceless', 'communicant', 'drowned', 'faceless'],
    rooms: [
      { id: 'A', name: 'Гать из Ограды', kind: 'up', size: [2, 2] },
      { id: 'X', name: 'Плот подъёмника', kind: 'exit', size: [2, 2], out: 'Подъёмник Ордена — в Кромку · расчёт' },
      { id: 'D', name: 'Сухой островок', kind: 'rest', size: [2, 2] },
      { id: 'B', name: 'Логово Ренье', kind: 'fight', size: [3, 3], guard: 'renye', boss: true, vault: 760, loot: { coins: 50, items: ['draught', 'draught'], rare: 'axe2h' } },
      { id: 'H', name: 'Сточный водопад — спуск в Конторы', kind: 'stairs', size: [2, 2] },
      { id: 'G', name: 'Затопленные камеры', kind: 'fight', size: [4, 2], guard: 'drowned', lair: true, loot: { coins: 24 } },
      { id: 'C1', name: 'Колоннада', kind: 'fight', size: [4, 3], guard: 'drowned', echo: 'funeral' },
      { id: 'C2', name: 'Колоннада у провала', kind: 'fight', size: [3, 3], guard: 'faceless', loot: { coins: 22, items: ['bandage'] } },
      { id: 'K', name: 'Край Топей', kind: 'fight', size: [3, 2], guard: 'communicant', echo: 'edge' },
      { id: 'W1', name: 'Свидетели у стены', kind: 'empty', size: [2, 2], echo: 'witnesses' },
      { id: 'P', name: 'Затопленный процессионный путь', kind: 'empty', size: [5, 2] },
      { id: 'S1', name: 'Обоз на мели', kind: 'stash', size: [2, 2], loot: { coins: 20, items: ['bandage', 'bandage'] } },
      { id: 'S2', name: 'Лодка Ренье', kind: 'stash', size: [2, 2], loot: { coins: 18, rare: 'knife' } },
      { id: 'E1', name: 'Камера в водорослях', kind: 'fight', size: [2, 2], guard: 'faceless', loot: { coins: 16 } }
    ],
    secrets: [{ coins: 34, items: ['draught'] }, { coins: 28, items: ['bandage', 'bandage'] }]
  },
  {
    n: 4, id: '4', name: 'Конторы Хранилища', short: 'Учёт', cols: 6, rows: 4, seeds: [45, 99],
    look: { wallColor: 0x6a5238, wallPattern: 'shelves', floorColor: 0x4a4036, ceilingColor: 0x2e241c, mortarColor: 0x1e1812, brickColor: 0x7a5e40, brickPattern: 'shelves',
      gutterColor: 0x3a3028, fogColor: 0x15120f, fogDensity: 0.0004, fillColor: 0x5a5040, fillIntensity: 0.24, torchColor: 0xf0c27a, ceiling: 640 },
    widths: { main: 0.35, col: 0.45, crawl: 0.2 }, nodes: ['Конторка', 'Желоб для свитков', 'Стремянка', 'Картотека', 'Песочница писаря'],
    lightColor: null, nodeKind: 'empty',
    patrols: ['scribe', 'warden', 'faceless', 'scribe', 'warden'],
    rooms: [
      { id: 'A', name: 'Лестница из Топей', kind: 'up', size: [2, 2] },
      { id: 'X', name: 'Подъёмник Ордена', kind: 'exit', size: [2, 2], out: 'Подъёмник Ордена — в Кромку · расчёт' },
      { id: 'D', name: 'Восковая', kind: 'rest', size: [2, 2] },
      { id: 'B', name: 'Весовая', kind: 'fight', size: [3, 3], guard: 'collector', boss: true, vault: 760, loot: { coins: 70, items: ['draught'], rare: 'iron_sword' } },
      { id: 'H', name: 'Лестница в Зал Приговора', kind: 'stairs', size: [2, 2] },
      { id: 'G', name: 'Скрипторий', kind: 'fight', size: [4, 3], guard: 'scribe', lair: true, loot: { coins: 30 } },
      { id: 'C1', name: 'Архивная галерея', kind: 'fight', size: [5, 2], guard: 'warden', loot: { coins: 34, items: ['bandage'] } },
      { id: 'C2', name: 'Хранилище Книги Десятины', kind: 'fight', size: [2, 2], guard: 'scribe', echo: 'book', loot: { coins: 40 } },
      { id: 'K', name: 'Желоба для свитков', kind: 'empty', size: [3, 2], echo: 'chutes' },
      { id: 'W1', name: 'Картотека имён', kind: 'fight', size: [3, 2], guard: 'faceless', echo: 'names' },
      { id: 'P', name: 'Коридор квитанций', kind: 'empty', size: [5, 2] },
      { id: 'S1', name: 'Касса', kind: 'stash', size: [2, 2], loot: { coins: 45 } },
      { id: 'S2', name: 'Шкаф с печатями', kind: 'stash', size: [2, 2], loot: { coins: 22, items: ['draught'] } },
      { id: 'E1', name: 'Комната подшивки', kind: 'fight', size: [2, 2], guard: 'warden', loot: { coins: 26 } }
    ],
    secrets: [{ coins: 50, items: ['draught'] }, { coins: 38, rare: 'shield' }]
  },
  {
    n: 5, id: '5', name: 'Зал Приговора', short: 'Суд', cols: 5, rows: 3, seeds: [7, 63],
    look: { wallColor: 0x4a4b4e, wallPattern: 'blocks', floorColor: 0x6e6a62, floorPattern: 'faces', ceilingColor: 0x26282c, mortarColor: 0x171b22, brickColor: 0x3a3b3e, brickPattern: 'blocks',
      gutterColor: 0x171b22, fogColor: 0x0d0f13, fogDensity: 0.00042, fillColor: 0x3a4250, fillIntensity: 0.22, torchColor: 0xe0a35a, ceiling: 700 },
    widths: { main: 0.45, col: 0.4, crawl: 0.15 }, nodes: ['Площадка лестницы', 'Ниша с барельефом', 'Пост стражи', 'Скамья ожидания'],
    lightColor: null, nodeKind: 'empty',
    patrols: ['warden', 'faceless', 'scribe'],
    rooms: [
      { id: 'A', name: 'Подход', kind: 'up', size: [2, 2], echo: 'keys' },
      { id: 'X', name: 'Подъёмник Ордена', kind: 'exit', size: [2, 2], out: 'Подъёмник Ордена — в Кромку · расчёт' },
      { id: 'D', name: 'Комната ожидания', kind: 'rest', size: [2, 2] },
      { id: 'E2', name: 'Плаха Палача', kind: 'fight', size: [3, 3], guard: 'executioner', echo: 'block', loot: { coins: 40, items: ['draught'], rare: 'axe2h' } },
      { id: 'B', name: 'Зал Приговора', kind: 'fight', size: [4, 3], guard: 'judge', boss: true, vault: 900, loot: { coins: 60 } },
      { id: 'H', name: 'Дверь Голода', kind: 'door', size: [2, 2] },
      { id: 'G', name: 'Скамьи трибунала', kind: 'fight', size: [4, 2], guard: 'warden', lair: true, loot: { coins: 30 } },
      { id: 'C1', name: 'Камера подсудимых', kind: 'fight', size: [2, 2], guard: 'faceless', loot: { coins: 26, items: ['bandage'] } },
      { id: 'K', name: 'Галерея лиц', kind: 'empty', size: [4, 2], echo: 'faces' },
      { id: 'S1', name: 'Архив приговоров', kind: 'stash', size: [2, 2], loot: { coins: 32, items: ['draught'] } }
    ],
    secrets: [{ coins: 44, items: ['draught', 'bandage'] }]
  }
];

// --- Building ----------------------------------------------------------------------------------

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const int = (r, lo, hi) => lo + Math.floor(r() * (hi - lo + 1));
const pickW = (r, w) => { let x = r() * Object.values(w).reduce((a, b) => a + b, 0); for (const [k, v] of Object.entries(w)) if ((x -= v) < 0) return k; return Object.keys(w)[0]; };

// The plan of a tier (the same in A and B): which room stands in which slot, and where in it.
function planRooms(T) {
  const r = rng(T.n * 1000 + 7), C = T.cols, R = T.rows;
  const slots = [];
  for (let y = 0; y < R; y++) for (let x = 0; x < C; x++) slots.push({ x, y });
  const at = (x, y) => slots.find(s => s.x === x && s.y === y);
  const nb = (s) => DIRS.map(([dx, dy]) => at(s.x + dx, s.y + dy)).filter(Boolean);
  const dist = (from) => { const d = new Map([[from, 0]]), q = [from]; while (q.length) { const s = q.shift(); for (const n of nb(s)) if (!d.has(n)) { d.set(n, d.get(s) + 1); q.push(n); } } return d; };
  // the entrance on the west edge, the stairs as far as the lattice goes, the boss next to them on the
  // way back, the lift halfway; the rest of the named rooms shuffled over the free slots
  const up = at(0, int(r, 0, R - 1)), dUp = dist(up);
  const far = slots.slice().sort((a, b) => dUp.get(b) - dUp.get(a) || r() - 0.5)[0];
  const boss = nb(far).sort((a, b) => dUp.get(a) - dUp.get(b) || r() - 0.5)[0];
  const half = Math.round(dUp.get(far) / 2);
  const lift = slots.filter(s => ![up, far, boss].includes(s) && dUp.get(s) === half).sort(() => r() - 0.5)[0] || slots.find(s => ![up, far, boss].includes(s));
  const placed = new Map([[up, 'A'], [far, 'H'], [boss, 'B'], [lift, 'X']]);
  const rest = T.rooms.filter(x => !['A', 'H', 'B', 'X'].includes(x.id));
  const free = slots.filter(s => !placed.has(s)).sort(() => r() - 0.5);
  if (free.length < rest.length) throw new Error('ярус ' + T.n + ': комнат больше, чем мест');
  rest.forEach((x, k) => placed.set(free[k], x.id));
  const rooms = [];
  let node = 0;
  for (const s of slots) {
    const id = placed.get(s);
    const spec = id ? T.rooms.find(x => x.id === id) : { id: 'N' + (++node), name: T.nodes[(node - 1) % T.nodes.length], kind: T.nodeKind, size: [int(r, 1, 2), int(r, 1, 2)] };
    const [w, h] = spec.size;
    const x0 = 1 + s.x * SLOT, y0 = 1 + s.y * SLOT;
    const i = int(r, x0 + 2, x0 + SLOT - 2 - w), j = int(r, y0 + 2, y0 + SLOT - 2 - h);
    rooms.push(Object.assign({}, spec, { id: T.id + spec.id, i, j, w, h, slot: s }));
  }
  return { rooms, slots, at, nb, stairs: far, boss };
}

// One variant's corridors: a spanning tree over the slots (the stairs' slot joins only the boss's)
// plus loops; every edge a corridor of a seeded width, shaped as an L or a Z between the two rooms.
function build(T, plan, seed) {
  const r = rng(seed), W = 2 + T.cols * SLOT, H = 2 + T.rows * SLOT;
  const grid = Array.from({ length: H }, () => new Array(W).fill('#'));
  const roomAt = {};
  const rooms = plan.rooms.map(x => Object.assign({}, x));
  const put = (room) => { for (let j = room.j; j < room.j + room.h; j++) for (let i = room.i; i < room.i + room.w; i++) { roomAt[key(i, j)] = room.id; grid[j][i] = '.'; } };
  rooms.forEach(put);
  const bySlot = (s) => rooms.find(x => x.slot === s);
  // edges of the lattice
  const edges = [];
  for (const s of plan.slots) for (const n of plan.nb(s)) if (n.x > s.x || n.y > s.y) edges.push({ a: s, b: n, w: r() });
  const stairsOK = (e) => (e.a !== plan.stairs && e.b !== plan.stairs) || ((e.a === plan.stairs && e.b === plan.boss) || (e.b === plan.stairs && e.a === plan.boss));
  const parent = new Map();
  const find = (x) => { while (parent.get(x) !== undefined && parent.get(x) !== x) x = parent.get(x); return x; };
  const chosen = [], loops = [];
  for (const e of edges.filter(stairsOK).sort((a, b) => a.w - b.w)) {
    const ra = find(e.a), rb = find(e.b);
    if (ra !== rb) { parent.set(ra, rb); chosen.push(e); } else if (e.a !== plan.stairs && e.b !== plan.stairs) loops.push(e);
  }
  // Jaquays: loops — at least three, about a third of the rest
  const extra = loops.filter((e, k) => k < 3 || r() < 0.3);
  const all = chosen.concat(extra);
  const runs = [], problems = [], nodes = [];
  const used = new Set();
  for (const e of all) {
    const A = bySlot(e.a), B = bySlot(e.b), horiz = e.a.y === e.b.y;
    // a door cell on each room's facing side; the bend between them, a cell off each room
    const [P, Q] = horiz ? (A.i < B.i ? [A, B] : [B, A]) : (A.j < B.j ? [A, B] : [B, A]);
    let pts;
    if (horiz) {
      const ya = int(r, P.j, P.j + P.h - 1), yb = int(r, Q.j, Q.j + Q.h - 1), x0 = P.i + P.w, x1 = Q.i - 1;
      if (ya === yb) pts = [[x0, ya], [x1, yb]];
      else { const xm = int(r, x0 + 1, x1 - 1); pts = [[x0, ya], [xm, ya], [xm, yb], [x1, yb]]; }
    } else {
      const xa = int(r, P.i, P.i + P.w - 1), xb = int(r, Q.i, Q.i + Q.w - 1), y0 = P.j + P.h, y1 = Q.j - 1;
      if (xa === xb) pts = [[xa, y0], [xb, y1]];
      else { const ym = int(r, y0 + 1, y1 - 1); pts = [[xa, y0], [xa, ym], [xb, ym], [xb, y1]]; }
    }
    const cells = [];
    for (let k = 0; k < pts.length - 1; k++) {
      const [i0, j0] = pts[k], [i1, j1] = pts[k + 1], n = Math.abs(i1 - i0) + Math.abs(j1 - j0), di = Math.sign(i1 - i0), dj = Math.sign(j1 - j0);
      for (let s = k ? 1 : 0; s <= n; s++) cells.push([i0 + di * s, j0 + dj * s]);
    }
    if (pts.length === 1) cells.push(pts[0]);
    // the spine (the way from the entrance to the boss) is wide more often; the rest by the tier's mix
    const w = pickW(r, T.widths), ch = w === 'main' ? ':' : w === 'col' ? ',' : ';';
    // a straight bare stretch longer than LONG: a small chamber in its middle splits it
    const pieces = [[]];
    let straight = 0, dir = '';
    cells.forEach((c, k) => {
      const prev = cells[k - 1], d = prev ? (c[0] - prev[0]) + ',' + (c[1] - prev[1]) : '';
      straight = d && d === dir ? straight + 1 : 1;
      dir = d;
      if (straight > 5 && k < cells.length - 3 && k > 2) {
        const id = T.id + 'M' + (nodes.length + 1), name = T.nodes[(nodes.length + 2) % T.nodes.length];
        nodes.push({ id, name, kind: T.nodeKind, i: c[0], j: c[1], w: 1, h: 1, inline: true });
        pieces.push([]);
        straight = 0;
        dir = '';
        return;
      }
      pieces[pieces.length - 1].push(c);
    });
    pieces.forEach((p, k) => { if (p.length) runs.push({ id: A.id + '-' + B.id + (pieces.length > 1 ? '/' + k : ''), cells: p, ch: pieces.length > 1 && k ? (ch === ':' ? ',' : ch) : ch, a: A.id, b: B.id, edge: e }); });
    used.add(e);
  }
  for (const n of nodes) { rooms.push(n); put(n); }
  const tunAt = {};
  runs.forEach((t, n) => {
    for (const [i, j] of t.cells) {
      const k = key(i, j);
      if (roomAt[k]) { problems.push(t.id + ': ход по комнате ' + roomAt[k] + ' в ' + k); continue; }
      if (tunAt[k] !== undefined) { problems.push(t.id + ': ход по ходу ' + runs[tunAt[k]].id + ' в ' + k); continue; }
      tunAt[k] = n;
      grid[j][i] = t.ch;
    }
  });
  // secret niches: a rock cell beside a corridor cell, walled on its three other sides
  const secretAt = [], allowed = new Set();
  const allow = (a, b) => { allowed.add(a + '|' + b); allowed.add(b + '|' + a); };
  const niches = [];
  const cand = Object.keys(tunAt).map(k => k.split(',').map(Number)).sort(() => r() - 0.5);
  for (const sec of T.secrets) {
    let done = false;
    for (const [ti, tj] of cand) {
      for (const [dx, dy] of DIRS.slice().sort(() => r() - 0.5)) {
        const ni = ti + dx, nj = tj + dy;
        if (ni < 2 || nj < 2 || ni >= W - 2 || nj >= H - 2 || grid[nj][ni] !== '#') continue;
        const around = DIRS.map(([ex, ey]) => [ni + ex, nj + ey]).filter(([ai, aj]) => !(ai === ti && aj === tj));
        if (!around.every(([ai, aj]) => grid[aj][ai] === '#')) continue;
        if (niches.some(n => Math.abs(n.i - ni) + Math.abs(n.j - nj) < 6)) continue;
        const id = T.id + 'SN' + (niches.length + 1);
        const room = { id, name: 'Тайник за кладкой', kind: 'stash', i: ni, j: nj, w: 1, h: 1, secret: true, loot: sec, tap: [ti, tj] };
        niches.push(room);
        rooms.push(room);
        put(room);
        allow(key(ni, nj), key(ti, tj));
        secretAt.push(key(ni, nj) + '>' + key(ti, tj));
        done = true;
        break;
      }
      if (done) break;
    }
    if (!done) problems.push('ярус ' + T.n + ': негде спрятать тайник');
  }
  // every adjacency must be meant: inside a room, along a run, a run's end at its room or chamber
  const doorsAt = [];
  for (const t of runs) {
    for (let k = 0; k < t.cells.length - 1; k++) allow(key(...t.cells[k]), key(...t.cells[k + 1]));
    for (const [i, j] of [t.cells[0], t.cells[t.cells.length - 1]]) {
      const touch = DIRS.map(([dx, dy]) => [i + dx, j + dy]).filter(([ni, nj]) => roomAt[key(ni, nj)] && !niches.some(n => n.i === ni && n.j === nj));
      if (touch.length !== 1) { problems.push(t.id + ': конец хода ' + key(i, j) + ' касается ' + touch.length + ' комнат'); continue; }
      const [oi, oj] = touch[0];
      allow(key(i, j), key(oi, oj));
      const room = rooms.find(x => x.id === roomAt[key(oi, oj)]);
      // doors: the master's hall, the Привал, the stairs and the lift; some others at random
      if (!room.inline && (room.boss || ['rest', 'stairs', 'door'].includes(room.kind) || r() < 0.2)) doorsAt.push(key(oi, oj) + '>' + key(i, j));
    }
  }
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    if (grid[j][i] === '#') continue;
    for (const [dx, dy] of [[1, 0], [0, 1]]) {
      const ni = i + dx, nj = j + dy;
      if (ni >= W || nj >= H || grid[nj][ni] === '#') continue;
      const a = key(i, j), b = key(ni, nj);
      if (roomAt[a] && roomAt[a] === roomAt[b]) continue;
      if (!allowed.has(a + '|' + b)) problems.push('лишний проём ' + a + ' — ' + b);
    }
  }
  return { W, H, grid, rooms, runs, roomAt, tunAt, doorsAt: [...new Set(doorsAt)], secretAt, problems, loops: extra };
}

function reach(grid, start, sealed) {
  const seen = new Set([key(...start)]), queue = [start];
  while (queue.length) {
    const [i, j] = queue.shift();
    for (const [dx, dy] of DIRS) {
      const ni = i + dx, nj = j + dy, k = key(ni, nj);
      if (seen.has(k) || !grid[nj] || grid[nj][ni] === undefined || grid[nj][ni] === '#') continue;
      if (sealed.has(key(i, j) + '>' + k)) continue;
      seen.add(k);
      queue.push([ni, nj]);
    }
  }
  return seen;
}

// The level record of one variant.
function levelOf(T, v, b, plan, r) {
  const map = b.grid.map(row => row.join(''));
  const rooms = [], dummies = [], loot = [], lights = [], sky = [], sources = {};
  const arch = (room) => b.runs.flatMap(t => [t.cells[0], t.cells[t.cells.length - 1]]).map(([i, j]) => {
    for (let d = 0; d < 4; d++) { const [dx, dy] = DIRS[d]; const ri = i - dx, rj = j - dy; if (b.roomAt[key(ri, rj)] === room.id) return { i: ri, j: rj, ci: i, cj: j, dir: d }; }
    return null;
  }).filter(Boolean);
  let chest = 0;
  for (const x of b.rooms) {
    const rec = { id: x.id, name: x.name, short: x.name.split(' ')[0], kind: x.kind };
    if (x.out) rec.out = x.out;
    if (x.kind === 'exit') rec.to = 'descent';     // the Order's lift comes up at the Пролом
    if (x.echo) rec.echo = x.echo;
    if (x.boss) rec.boss = true;
    if (x.lair) rec.lair = true;
    Object.assign(rec, { i: x.i, j: x.j, w: x.w, h: x.h, own: x.inline ? 'well' : x.kind === 'rest' ? 'rest' : x.sky ? 'shaft' : 'hall' });
    if (x.vault) rec.vault = x.vault;
    else if (x.inline || x.secret || (x.w <= 2 && x.h <= 2 && !['up', 'stairs', 'exit'].includes(x.kind))) rec.vault = 380;
    rooms.push(rec);
    const cx = (x.w / 2 - 0.5) * CELL, cy = (x.h / 2 - 0.5) * CELL, ar = arch(x);
    if (x.kind === 'rest') lights.push({ i: x.i, j: x.j, dx: cx, dy: cy, h: 45 });
    else if (x.sky) { lights.push({ i: x.i, j: x.j, dx: cx, dy: cy, h: 900, scale: 1.3, color: 0x9fb2c2 }); for (let j = x.j; j < x.j + x.h; j++) for (let i = x.i; i < x.i + x.w; i++) sky.push([i, j]); }
    else if (x.boss || x.kind === 'door') lights.push({ i: x.i, j: x.j, dx: cx, dy: cy, h: 520, scale: 1.4, color: x.kind === 'door' ? 0x8e1f1f : 0xe0b070 });
    else if (x.inline) { if (T.lightColor) lights.push({ i: x.i, j: x.j, dx: 0, dy: 0, h: 300, scale: 0.6, color: T.lightColor }); else lights.push({ i: x.i, j: x.j, dx: 0, dy: 0, h: 200, scale: 0.5 }); }
    else if (!x.secret) {
      // a candle on a wall of the room without an arch
      const walls = DIRS.map(([dx, dy], dir) => {
        const ci = dx > 0 ? x.i + x.w - 1 : x.i + Math.floor((x.w - 1) / 2), cj = dy > 0 ? x.j + x.h - 1 : x.j + Math.floor((x.h - 1) / 2);
        const bi = dx < 0 ? x.i : ci, bj = dy < 0 ? x.j : cj;
        return { dir, i: bi, j: bj, dx, dy, arch: ar.some(a => a.dir === dir && a.i === bi && a.j === bj) };
      });
      const w = walls.find(z => !z.arch) || walls[0];
      const ex = w.dy ? (x.w % 2 ? 0 : CELL / 2) : 0, ey = w.dx ? (x.h % 2 ? 0 : CELL / 2) : 0;
      lights.push({ i: w.i, j: w.j, dx: ex + w.dx * 330, dy: ey + w.dy * 330, h: 170, scale: 1 });
      if (T.lightColor && x.w * x.h >= 6) lights.push({ i: x.i, j: x.j, dx: cx, dy: cy, h: 360, scale: 0.8, color: T.lightColor });
    }
    if (x.guard) {
      // facing the way the hero comes from (the tier's stair up): the same in A and B, whatever the corridors
      const gi = x.i + Math.floor((x.w - 1) / 2), gj = x.j + Math.floor((x.h - 1) / 2), up = b.rooms.find(z => z.kind === 'up');
      const ux = up.i - gi, uy = up.j - gj;
      const facing = Math.abs(ux) >= Math.abs(uy) ? (ux > 0 ? 1 : 3) : (uy > 0 ? 2 : 0);
      dummies.push({ i: gi, j: gj, facing, kind: x.guard, pose: 'neutral', room: x.id });
    }
    if (x.loot) {
      const src = 't' + T.n + '_' + (x.secret ? 'secret' : 'chest') + '_' + (++chest);
      let best = null;
      for (const [sx, sy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
        const ci = sx > 0 ? x.i + x.w - 1 : x.i, cj = sy > 0 ? x.j + x.h - 1 : x.j;
        const score = ar.filter(a => a.i === ci && a.j === cj).length;
        if (!best || score < best.score) best = { score, ci, cj, sx, sy };
      }
      const g = x.guard && dummies[dummies.length - 1];
      const off = g && g.i === best.ci && g.j === best.cj ? 0.34 : x.w * x.h === 1 ? 0.2 : 0.3;
      loot.push({ source: src, look: 'chest', i: best.ci, j: best.cj, dx: best.sx * off, dy: best.sy * off, facing: best.sx > 0 ? 3 : 1 });
      const items = [{ id: 'silver_pouch', coins: x.loot.coins }].concat((x.loot.items || []).map(id => ({ id })));
      sources[src] = { room: x.id, name: x.secret ? 'Тайник за кладкой' : x.boss ? 'Сундук ' + (x.name.split(' ')[0] === 'Зал' ? 'Зала' : 'хозяина') : 'Сундук', look: 'chest', w: 6, h: 4, items };
      if (x.loot.rare) sources[src].boss = x.loot.rare;
    }
  }
  // walkers (PT 2026-11-20 waypoints): each patrols a chain — a long corridor and the three nearest
  // rooms it may walk into (not the stairs up, the lift, the way down, the master's hall, a niche)
  const long = b.runs.filter(t => t.cells.length >= 5).sort((a, c) => c.cells.length - a.cells.length);
  const walkable = b.rooms.filter(x => !['up', 'exit', 'stairs', 'door'].includes(x.kind) && !x.boss && !x.secret);
  const center = (x) => [x.i + Math.floor((x.w - 1) / 2), x.j + Math.floor((x.h - 1) / 2)];
  const patrols = T.patrols.slice(0, long.length).map((kind, k) => {
    const t = long[k], anchor = t.cells[Math.floor(t.cells.length / 2)];
    const near = walkable.map(x => ({ c: center(x), d: Math.hypot(center(x)[0] - anchor[0], center(x)[1] - anchor[1]) })).sort((x, y) => x.d - y.d).slice(0, 3);
    return { id: T.id + 'P' + (k + 1), kind, pose: 'neutral', via: [anchor, near[0].c, near[1].c, near[2].c], route: [anchor] };
  });
  // the Шевеление pair: two seams on loop edges (each on a cycle — sealing one keeps every cell reachable)
  const loopRuns = b.runs.filter(t => b.loops.includes(t.edge));
  const gates = [];
  for (const t of loopRuns) {
    if (gates.length === 2) break;
    if (gates.some(g => g.edge === t.edge)) continue;
    const end = t.cells[0], room = DIRS.map(([dx, dy]) => [end[0] + dx, end[1] + dy]).find(([i, j]) => b.roomAt[key(i, j)] && !b.rooms.find(x => x.id === b.roomAt[key(i, j)]).secret);
    if (!room || b.doorsAt.includes(key(...room) + '>' + key(...end))) continue;
    gates.push({ id: T.id + 'Z' + (gates.length + 1), i: room[0], j: room[1], ni: end[0], nj: end[1], open: gates.length === 0, rooms: [b.roomAt[key(...room)]], edge: t.edge });
  }
  const up = b.rooms.find(x => x.kind === 'up'), down = b.rooms.find(x => x.kind === 'stairs' || x.kind === 'door');
  const upArch = arch(up)[0], downArch = arch(down)[0];
  const faceOf = (a) => (a ? (a.dir + 0) % 4 : 1);
  const level = {
    name: 'tier' + T.n + '-' + v.toLowerCase(), tier: T.n, title: T.name, cell: CELL, torchRange: 1800,
    ...T.look,
    map, start: { i: up.i + (up.w > 1 ? 1 : 0), j: up.j + (up.h > 1 ? 1 : 0), facing: faceOf(upArch) },
    landing: { i: down.i, j: down.j, facing: faceOf(downArch) },
    rooms, doorsAt: b.doorsAt, secretAt: b.secretAt,
    gates: gates.map(({ edge, ...g }) => g),
    shift: gates.length === 2 ? { warnAt: 3, countdown: 3, pair: gates.map(g => g.id) } : null,
    dummies, patrols, loot, lights, sky
  };
  return { level, sources };
}

function checkLevel(level, W, H) {
  const errors = [];
  const states = [Object.fromEntries(level.gates.map(g => [g.id, g.open]))];
  states.push(Object.fromEntries(level.gates.map(g => [g.id, !g.open])));
  let floor = 0;
  for (const row of level.map) for (const ch of row) if (ch !== '#') floor++;
  const grid = level.map.map(r => [...r]);
  for (const st of states) {
    const sealed = new Set();
    for (const g of level.gates) if (!st[g.id]) { sealed.add(key(g.i, g.j) + '>' + key(g.ni, g.nj)); sealed.add(key(g.ni, g.nj) + '>' + key(g.i, g.j)); }
    const seen = reach(grid, [level.start.i, level.start.j], sealed);
    if (seen.size !== floor) errors.push(level.name + ' ' + JSON.stringify(st) + ': ко входу ведут ' + seen.size + ' из ' + floor + ' клеток');
  }
  for (const [dx, dy] of [[1, 0], [0, 1]]) {
    const lines = dx ? H : W, len = dx ? W : H;
    for (let l = 0; l < lines; l++) {
      let n = 0, from = '';
      for (let p = 0; p < len; p++) {
        const i = dx ? p : l, j = dx ? l : p;
        const bare = TUNNEL.has(grid[j][i]) && (dx ? grid[j - 1][i] === '#' && grid[j + 1][i] === '#' : grid[j][i - 1] === '#' && grid[j][i + 1] === '#');
        if (bare) { if (!n) from = key(i, j); n++; } else n = 0;
        if (n === LONG + 1) errors.push(level.name + ': пустой прямой ход длиннее ' + LONG + ' клеток от ' + from);
      }
    }
  }
  if (!level.shift) errors.push(level.name + ': нет пары Шевеления');
  return errors;
}

// --- Main ------------------------------------------------------------------------------------

const out = [], allSources = {}, report = [];
for (const T of TIERS) {
  const plan = planRooms(T);
  const v = {};
  for (const [n, name] of [[0, 'A'], [1, 'B']]) {
    let seed = T.seeds[n];
    for (let tries = 0; ; tries++) {
      if (tries > 600) { console.error('ярус ' + T.n + ' ' + name + ': не нашлось планировки без лишних проёмов'); process.exit(1); }
      const b = build(T, plan, seed);
      if (b.problems.length) { seed += 97; continue; }
      const { level, sources } = levelOf(T, name, b, plan);
      const errs = checkLevel(level, b.W, b.H);
      if (errs.length) { seed += 97; continue; }
      // PT 2026-11-20: dead ends, grates, bridges with levers, props, loot spots (tools/level-kit.mjs)
      dressLevel(level, { seed: seed * 31 + 5, tier: T.n, spurs: 7, bridges: 2, grates: 2, rich: 4 });
      if (checkDressed(level).length) { seed += 97; continue; }
      v[name] = { level, sources, seed, b };
      break;
    }
  }
  Object.assign(allSources, v.A.sources, v.B.sources);
  out.push({ T, v });
  const floor = (l) => l.map.join('').replace(/#/g, '').length;
  report.push('ярус ' + T.n + ' «' + T.name + '»: ' + v.A.b.W + '×' + v.A.b.H + ', A ' + floor(v.A.level) + ' клеток (seed ' + v.A.seed + '), B ' + floor(v.B.level) + ' (seed ' + v.B.seed + '); комнат ' + v.A.level.rooms.length + '/' + v.B.level.rooms.length
    + ', стражей ' + v.A.level.dummies.length + ', ходоков ' + v.A.level.patrols.length + '/' + v.B.level.patrols.length + ', тайников ' + v.A.level.loot.length + ', огней ' + v.A.level.lights.length
    + '; мостков ' + v.A.level.gates.filter(g => g.kind === 'bridge').length + '/' + v.B.level.gates.filter(g => g.kind === 'bridge').length
    + ', решёток ' + v.A.level.gates.filter(g => g.kind === 'grate').length + '/' + v.B.level.gates.filter(g => g.kind === 'grate').length
    + ', пропсов ' + v.A.level.props.length + ', мест под ящики и сундуки ' + v.A.level.spots.length);
}

const dump = (name, level) => {
  const lines = ['/** @type {LevelDef} */', 'const ' + name + ' = {'];
  const keys = Object.keys(level);
  keys.forEach((k, n) => {
    const val = level[k], comma = n < keys.length - 1 ? ',' : '';
    if (k === 'map') lines.push('    map: [\n' + val.map(row => "        '" + row + "'").join(',\n') + '\n    ]' + comma);
    else if (Array.isArray(val) && val.length && typeof val[0] === 'object' && !Array.isArray(val[0])) lines.push('    ' + k + ': [\n' + val.map(x => '        ' + JSON.stringify(x)).join(',\n') + '\n    ]' + comma);
    else lines.push('    ' + k + ': ' + JSON.stringify(val) + comma);
  });
  lines.push('};');
  return lines.join('\n');
};
const text = [
  '// LevelsDeep.js — GENERATED by tools/make-tiers.mjs (do not edit by hand: change the tiers there and',
  '// run it). Tiers 2–5 of the Vault (#82): Ограда, Забвение, Учёт, Суд — rooms on a lattice of slots,',
  '// corridors along a spanning tree with loops, the way down behind the tier\'s master; A and B — the',
  '// corridors as the Vdokh re-digs them. LEVEL_TIERS — every tier by number (tier 1: LevelsTier1.js).',
  '',
  ...out.flatMap(({ T, v }) => [dump('LEVEL_TIER' + T.n + '_A', v.A.level), '', dump('LEVEL_TIER' + T.n + '_B', v.B.level), '']),
  '/** Containers of the deep tiers (Sortie.js merges them into SORTIE_SOURCES). */',
  'const SORTIE_DEEP_SOURCES = {',
  Object.entries(allSources).map(([k, s]) => '    ' + k + ': ' + JSON.stringify(s)).join(',\n'),
  '};',
  '',
  '/** Every tier of the Vault by number: its name, its short name, its two layouts. */',
  'const LEVEL_TIERS = {',
  "    1: { name: 'Стоки и погреба', short: 'Предел', A: LEVEL_TIER1_A, B: LEVEL_TIER1_B },",
  out.map(({ T }) => '    ' + T.n + ": { name: '" + T.name + "', short: '" + T.short + "', A: LEVEL_TIER" + T.n + '_A, B: LEVEL_TIER' + T.n + '_B }').join(',\n'),
  '};',
  ''
].join('\n');
fs.writeFileSync(OUT, text);
console.log('LevelsDeep.js:\n' + report.join('\n'));
if (process.argv.includes('--print')) for (const { T, v } of out) for (const n of ['A', 'B']) console.log('\nярус ' + T.n + ' ' + n + '\n' + v[n].level.map.join('\n'));
