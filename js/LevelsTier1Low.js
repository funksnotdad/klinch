// LevelsTier1Low.js — the lower drains: the floor dug under tier 1 (Storeys.attach). The tier itself stays as its
// tools made it and as the hand edits left it: this only opens the void in the chamber under the square, turns the
// bone niche on the ring into a stair down and hangs rungs in two wells. Both layouts have the same floor below.
// What it is for: the chest by the water is seen from the chamber above, and the way to it is found below; the
// jump over the broken parapet is short and one way; the wheel of the pump room lets the water out of the flooded
// chamber on the other side; the barred door of the west drain opens from inside and joins the two halves; the
// bone crypt is behind a grate, or through a masonry that gives way.
// 2026-12-02 (the author's list 4): under the pool a pit a whole floor deep, the floor under this one. The wheel of
// the pump room lets the pool out to the bottom; then the hero may jump in over the broken parapet or go down the
// rungs from the hatch in the walk, and back up by them. In the pit: a find and the hatch to tier 2 under the grate
// whose key Тибо carries (Sortie.js, SORTIE_BARRED_STAIRS), the only way down from the tier: the gravediggers'
// stair has caved in. Once the key has turned, the water goes on into the hatch: the pit stays dry.
//   ways: the stair of the niche (23,19) — north, down; rungs of the settling well (26,9) and of the west chamber
//   (17,15); the jump from the chamber under the square (26,15), south, onto the island; into the pit: the jump
//   over the parapet (27,14), south, and the rungs of its alcove (24,15), both shut while the water stands.
// Rows are the plan's own (Storeys.attach adds them).

/** @type {Record<string, any>} */
const LEVEL_TIER1_LOW = {
    height: 480,
    carve: [
        // the settling hall under the square: the walk round the pool, the island, the planks
        ['.', 24, 14, 28, 14], ['.', 28, 14, 28, 18], ['.', 25, 18, 28, 18], ['.', 24, 14, 24, 17],
        ['o', 25, 15, 27, 17], ['.', 26, 16], ['=', 25, 16],
        // north: the foot of the settling well, the pump room
        ['.', 26, 9], [',', 26, 10, 26, 13], [',', 27, 11, 29, 11], ['.', 30, 11, 31, 11], [';', 31, 12, 31, 16],
        // east: the den
        [',', 29, 17, 33, 17], ['.', 34, 17, 35, 17],
        // south: the bone crypt behind the grate, the crawl round to it
        [',', 26, 19, 26, 21], ['.', 25, 22, 27, 22], [';', 28, 22, 30, 22], [';', 30, 18, 30, 21],
        // west: the stair's foot, the barred door, the plague drain, the flooded chamber, the foot of the west rungs
        [',', 21, 17, 23, 17], ['/', 23, 18], ['.', 19, 17, 20, 17], [';', 20, 18, 20, 19], ['.', 20, 20, 21, 20],
        [',', 17, 16, 18, 17], ['.', 17, 15],
        // the floor under: the dry bottom of the pool round the island's pillar, the alcove of the rungs
        ['.', 25, 15, 27, 17, 2], ['#', 26, 16, 26, 16, 2], ['.', 24, 15, 24, 15, 2]
    ],
    ways: [
        { kind: 'stair', a: [23, 18, 1], dir: 2, b: [23, 19, 0] },
        { kind: 'ladder', a: [26, 9, 1], dir: 1, b: [26, 9, 0] },
        { kind: 'ladder', a: [17, 15, 1], dir: 3, b: [17, 15, 0] },
        { kind: 'drop', a: [26, 15, 0], dir: 2, b: [26, 16, 1], hurt: 4 },
        { kind: 'drop', a: [27, 14, 1], dir: 2, b: [27, 15, 2], hurt: 4, water: 't1lowS' },
        { kind: 'ladder', a: [24, 15, 2], dir: 3, b: [24, 15, 1], water: 't1lowS' }
    ],
    rooms: [
        { id: 'QH', name: 'Отстойный зал', kind: 'fork', i: 24, j: 14, w: 5, h: 5 },
        { id: 'QN', name: 'Дно отстойника', kind: 'empty', i: 26, j: 9, w: 1, h: 1 },
        { id: 'QP', name: 'Насосная', kind: 'empty', i: 30, j: 11, w: 2, h: 1 },
        { id: 'QD', name: 'Ночлежка беглых', kind: 'fight', extra: 'stash', i: 34, j: 17, w: 2, h: 1 },
        { id: 'QK', name: 'Костница', kind: 'stash', i: 25, j: 22, w: 3, h: 1 },
        { id: 'QC', name: 'Чумной отвод', kind: 'fight', i: 19, j: 17, w: 2, h: 1 },
        { id: 'QV', name: 'Затопленная камера', kind: 'stash', i: 20, j: 20, w: 2, h: 1 },
        { id: 'QR', name: 'Сухой колодец', kind: 'empty', i: 17, j: 15, w: 1, h: 1 },
        // the pit: one room (no arches inside it); the way down is the hatch, its cell from the room's corner
        { id: 'QW', name: 'Водосброс в глубину', short: 'Водосброс', kind: 'stairs', i: 24, j: 15, w: 4, h: 3, f: 2, hatch: [2, 2] }
    ],
    doorsAt: ['34,17>33,17'],
    secretAt: ['27,22>28,22'],
    gates: [
        { id: 't1lowS', kind: 'sluice', i: 20, j: 18, ni: 20, nj: 19, open: false, rooms: [], lever: { i: 30, j: 11, dir: 0, hidden: false, wheel: true } },
        { id: 't1lowG', kind: 'grate', i: 26, j: 20, ni: 26, nj: 21, open: false, rooms: [], lever: { i: 19, j: 17, dir: 0, hidden: true } },
        { id: 't1lowB', kind: 'bolt', i: 22, j: 17, ni: 21, nj: 17, open: false, rooms: [], lever: { i: 21, j: 17, dir: 1, hidden: false } }
    ],
    flood: { t1lowS: { y: 120, cells: [[20, 19], [20, 20], [21, 20]] } },
    pool: { gate: 't1lowS', f: 2, cells: [[25, 15], [26, 15], [27, 15], [25, 16], [27, 16], [25, 17], [26, 17], [27, 17]] },
    landings: { QW: { i: 26, j: 17, f: 2, facing: 3 } },
    landing: 'QW',
    dummies: [
        { room: 'QD', i: 34, j: 17, facing: 3, kind: 'rotter', pose: 'hunch' },
        { room: 'QC', i: 19, j: 17, facing: 1, kind: 'shnyr', pose: 'weight_right' }
    ],
    patrols: [
        { id: 'PL1', kind: 'rotter', pose: 'hunch', via: [[24, 14], [28, 14], [28, 18], [25, 18]] },
        { id: 'PL2', kind: 'shnyr', pose: 'weight_right', via: [[27, 11], [26, 12], [28, 16], [31, 17], [31, 13]] }
    ],
    loot: [
        { source: 'low_seen', look: 'chest', i: 28, j: 16, dx: 0.2, dy: 0.05, facing: 3 },
        { source: 'low_island', look: 'chest', i: 26, j: 16, dx: 0.1, dy: 0, facing: 3 },
        { source: 'low_flood', look: 'chest', i: 21, j: 20, dx: 0.3, dy: 0, facing: 3 },
        { source: 'low_crypt', look: 'chest', i: 25, j: 22, dx: -0.3, dy: 0.2, facing: 1 },
        { source: 'low_den', look: 'sack', i: 35, j: 17, dx: 0.3, dy: 0.25, facing: 3 },
        { source: 'low_pool', look: 'chest', i: 25, j: 17, f: 2, dx: -0.15, dy: 0.2, facing: 1 }
    ],
    spots: [
        { source: 't1low_rich_1', type: 'rich_chest', look: 'chest', i: 26, j: 22, dx: 0.1, dy: 0.34, facing: 0, sure: true },
        { source: 't1low_barrel_2', type: 'barrel', look: 'barrel', i: 30, j: 11, dx: -0.34, dy: 0.3, facing: 0 },
        { source: 't1low_crate_3', type: 'crate', look: 'box', i: 35, j: 17, dx: -0.2, dy: -0.36, facing: 2 },
        { source: 't1low_barrel_4', type: 'barrel', look: 'barrel', i: 28, j: 14, dx: 0.34, dy: -0.34, facing: 2 },
        { source: 't1low_crate_5', type: 'crate', look: 'box', i: 17, j: 15, dx: 0.3, dy: -0.34, facing: 2 }
    ],
    lights: [
        { i: 24, j: 15, dx: -372, dy: 0, h: 210, scale: 1.5 }, { i: 28, j: 16, dx: 372, dy: -240, h: 200, scale: 1.7 }, { i: 28, j: 15, dx: 372, dy: -200, h: 210, scale: 1.2 }, { i: 27, j: 18, dx: 0, dy: 372, h: 210, scale: 1.5 }, { i: 25, j: 18, dx: -200, dy: 372, h: 210, scale: 1.2 },
        { i: 25, j: 14, dx: 0, dy: -372, h: 210, scale: 1.5 }, { i: 28, j: 14, dx: 0, dy: -372, h: 210, scale: 1.2 }, { i: 24, j: 17, dx: -372, dy: 200, h: 210, scale: 1.2 },
        { i: 26, j: 9, dx: -372, dy: 0, h: 180, scale: 0.8 }, { i: 31, j: 11, dx: 372, dy: 0, h: 190 }, { i: 35, j: 17, dx: 372, dy: 0, h: 180 },
        { i: 25, j: 22, dx: -372, dy: 0, h: 190 }, { i: 27, j: 22, dx: 0, dy: 372, h: 190, scale: 0.8 }, { i: 20, j: 17, dx: 0, dy: -372, h: 190 },
        { i: 17, j: 15, dx: 0, dy: -372, h: 180, scale: 0.8 }, { i: 21, j: 20, dx: 372, dy: 0, h: 260, scale: 0.9 }, { i: 23, j: 17, dx: 0, dy: -190, h: 190, scale: 0.8 },
        { i: 31, j: 17, dx: 0, dy: 190, h: 190, scale: 0.8 }, { i: 26, j: 12, dx: 190, dy: 0, h: 190, scale: 0.7 },
        // the braziers of the hall
        { i: 28, j: 16, dx: 200, dy: 200, h: 230, scale: 2.4, color: 0xd98a4a }, { i: 24, j: 14, dx: -150, dy: -150, h: 230, scale: 2.2, color: 0xd98a4a }, { i: 28, j: 18, dx: 150, dy: 150, h: 230, scale: 2.2, color: 0xd98a4a }, { i: 24, j: 17, dx: -150, dy: 150, h: 230, scale: 2, color: 0xd98a4a },
        { i: 26, j: 14, h: 260, scale: 1.4, color: 0xd98a4a }, { i: 26, j: 18, h: 260, scale: 1.4, color: 0xd98a4a },
        // the cold light that falls through the void
        { i: 26, j: 16, h: 300, scale: 3, color: 0x9fb0c4 },
        // the pit: grey light from the hall over its edge
        { i: 26, j: 15, f: 2, h: 380, scale: 1.4, color: 0x9fb0c4 }, { i: 26, j: 17, f: 2, h: 300, scale: 1.1, color: 0x9fb0c4 }
    ],
    oculus: [{ i: 26, j: 16, r: 120, top: 560, to: -480, bare: true }],
    props: [
        // ribs of the collectors
        { t: 'rib', i: 26, j: 11, dx: 0, dy: 0, r: 0, w: 400, h: 420 }, { t: 'rib', i: 26, j: 13, dx: 0, dy: 0, r: 0, w: 400, h: 420 }, { t: 'rib', i: 28, j: 11, dx: 0, dy: 0, r: 1, w: 400, h: 420 },
        { t: 'rib', i: 32, j: 17, dx: 0, dy: 0, r: 1, w: 400, h: 420 }, { t: 'rib', i: 30, j: 17, dx: 0.3, dy: 0, r: 1, w: 400, h: 420 }, { t: 'rib', i: 26, j: 19, dx: 0, dy: 0, r: 0, w: 400, h: 420 },
        { t: 'rib', i: 18, j: 17, dx: 0.3, dy: 0, r: 1, w: 400, h: 420 },
        { t: 'frame', i: 31, j: 13, dx: 0, dy: 0, r: 0, w: 240, h: 290 }, { t: 'frame', i: 31, j: 15, dx: 0, dy: 0, r: 0, w: 240, h: 290 }, { t: 'frame', i: 30, j: 20, dx: 0, dy: 0, r: 0, w: 240, h: 290 }, { t: 'frame', i: 29, j: 22, dx: 0, dy: 0, r: 1, w: 240, h: 290 },
        { t: 'brazier', i: 28, j: 16, dx: 0.31, dy: 0.31, r: 1 }, { t: 'brazier', i: 24, j: 14, dx: -0.25, dy: -0.25, r: 3 }, { t: 'brazier', i: 28, j: 18, dx: 0.25, dy: 0.25, r: 1 }, { t: 'brazier', i: 24, j: 17, dx: -0.25, dy: 0.25, r: 3 },
        // the hall: what the water brought
        { t: 'boat', i: 28, j: 18, dx: -0.3, dy: 0.1, r: 2 }, { t: 'rubble', i: 24, j: 15, dx: -0.25, dy: -0.2, r: 3 }, { t: 'bricks', i: 27, j: 14, dx: 0.2, dy: -0.3, r: 0 }, { t: 'planks', i: 26, j: 18, dx: -0.2, dy: 0.2, r: 2 },
        { t: 'barrel_broken', i: 24, j: 16, dx: -0.3, dy: 0.2, r: 3 }, { t: 'bones', i: 25, j: 18, dx: -0.2, dy: 0.25, r: 2 }, { t: 'puddle', i: 28, j: 15, dx: 0, dy: 0.1, r: 0, w: 190 }, { t: 'mud', i: 24, j: 15, dx: 0, dy: 0.1, r: 0 },
        // the pump room
        { t: 'bench', i: 31, j: 11, dx: 0, dy: -0.4, r: 0 }, { t: 'bucket', i: 30, j: 11, dx: 0.3, dy: 0.34, r: 2 }, { t: 'rope', i: 31, j: 11, dx: 0.3, dy: 0.3, r: 1 }, { t: 'planks', i: 30, j: 11, dx: 0, dy: 0.3, r: 2 },
        // the den
        { t: 'straw', i: 34, j: 17, dx: 0.1, dy: 0.2, r: 2 }, { t: 'straw', i: 35, j: 17, dx: -0.1, dy: -0.1, r: 0 }, { t: 'stool', i: 35, j: 17, dx: 0.1, dy: 0.1, r: 1 }, { t: 'sack', i: 34, j: 17, dx: -0.2, dy: 0.36, r: 2 }, { t: 'mug', i: 35, j: 17, dx: -0.2, dy: 0.2, r: 2 },
        // the crypt
        { t: 'bones', i: 26, j: 22, dx: -0.3, dy: -0.34, r: 0 }, { t: 'bones', i: 27, j: 22, dx: 0.2, dy: 0.3, r: 2 }, { t: 'urn', i: 25, j: 22, dx: -0.1, dy: -0.38, r: 0 }, { t: 'urn', i: 27, j: 22, dx: -0.2, dy: -0.38, r: 0 }, { t: 'candles', i: 26, j: 22, dx: 0.3, dy: 0.38, r: 2 },
        // the west
        { t: 'cage', i: 19, j: 17, dx: 0, dy: 0.3, r: 2 }, { t: 'puddle', i: 20, j: 17, dx: 0.1, dy: 0.1, r: 0, w: 200 }, { t: 'bones', i: 20, j: 17, dx: -0.2, dy: -0.36, r: 0 },
        { t: 'barrel_broken', i: 21, j: 20, dx: -0.2, dy: -0.3, r: 0 }, { t: 'boat', i: 20, j: 20, dx: 0.1, dy: 0.25, r: 2 }, { t: 'rubble', i: 17, j: 17, dx: -0.1, dy: 0.15, r: 2 }, { t: 'roots', i: 22, j: 17, dx: 0, dy: -0.162, r: 0 },
        // the pit: silt, what the water brought and left
        { t: 'mud', i: 25, j: 15, f: 2, dx: 0.1, dy: 0, r: 0 }, { t: 'mud', i: 27, j: 16, f: 2, dx: 0, dy: 0.1, r: 1 }, { t: 'mud', i: 26, j: 17, f: 2, dx: -0.1, dy: 0.38, r: 2 },
        { t: 'bricks', i: 27, j: 15, f: 2, dx: 0.15, dy: -0.25, r: 0 }, { t: 'bones', i: 27, j: 17, f: 2, dx: 0.2, dy: 0.2, r: 2 }, { t: 'barrel_broken', i: 25, j: 16, f: 2, dx: -0.3, dy: 0.1, r: 3 },
        { t: 'planks', i: 26, j: 15, f: 2, dx: 0, dy: -0.25, r: 1 }, { t: 'puddle', i: 26, j: 17, f: 2, dx: 0.32, dy: -0.3, r: 0, w: 200 }
    ],
    top: {
        cells: { '26,16': 'o', '23,18': 'o' },
        // the stair's void is the niche's, under its low vault
        // 2026-12-02 the way down is the pit's hatch: the gravediggers' stair has caved in, the old drain is dry
        rooms: { SN4: { name: 'Спуск под площадь', j: 18, h: 2 }, H: { kind: 'empty', caved: true }, H2: { kind: 'empty', name: 'Сухой сток', short: 'Сток' } },
        // the cave-in where the stair went down
        props: [
            { t: 'cavein', i: 17, j: 6, dx: 0.5, dy: 0.5, r: 0 }, { t: 'rubble', i: 17, j: 6, dx: 0.2, dy: 0.85, r: 2 }, { t: 'bricks', i: 17, j: 6, dx: 0.85, dy: 0.2, r: 3 }
        ],
        // nothing stands where the floor is gone, at the mouth of the stair and where the rungs hang
        prop: (p) => {
            const over = p.i === 26 && p.j === 16 && Math.abs(p.dx) < 0.5 && Math.abs(p.dy) < 0.5 && ['basket', 'puddle', 'bricks', 'straw', 'leaves', 'crates', 'sack_pile', 'rubble', 'barrels', 'table_set'].includes(p.t);
            const mouth = p.i === 23 && p.j === 19 && p.dy < -0.2 && !['boards', 'beam', 'timber_arch'].includes(p.t);
            const rungs = (p.i === 26 && p.j === 9 && p.dx > 0.3 && Math.abs(p.dy) < 0.25) || (p.i === 17 && p.j === 15 && p.dx < -0.3 && Math.abs(p.dy) < 0.25 && p.t !== 'post');
            const edge = p.i === 26 && p.j === 15 && p.dy > 0.2 && Math.abs(p.dx) < 0.4;      // where the hero jumps
            return over || mouth || rungs || edge ? null : p;
        },
        light: (l) => (l.i === 23 && l.j === 19 && l.dy < -200 ? Object.assign({}, l, { dx: -372, dy: 60, h: 190, scale: 1 }) : l),
        place: (x) => (x.i === 23 && x.j === 19 ? Object.assign({}, x, { dx: 0.36, dy: x.look === 'chest' ? 0.3 : 0 }) : x)
    }
};

// The far levers of the upper floor (2026-11-25, the author's list 11): two grates and two levers crosswise, each
// lever in the other's district; behind a grate its chest and a rich one.
/** @type {Record<string, { gates: any[], spots: any[] }>} */
const LEVEL_TIER1_FAR = {
    A: {
        gates: [
            { id: 't1farN', kind: 'grate', i: 41, j: 10, ni: 41, nj: 9, open: false, rooms: [], far: 'над обрывом', lever: { i: 38, j: 23, dir: 1, u: 230, hidden: false } },
            { id: 't1farS', kind: 'grate', i: 36, j: 26, ni: 35, nj: 26, open: false, rooms: [], far: 'у южного ларя', lever: { i: 38, j: 12, dir: 1, u: -230, hidden: false } }
        ],
        spots: [
            { source: 't1far_rich_n', type: 'rich_chest', look: 'chest', i: 41, j: 9, dx: -0.3, dy: -0.3, facing: 2, sure: true },
            { source: 't1far_rich_s', type: 'rich_chest', look: 'chest', i: 35, j: 26, dx: -0.3, dy: 0.28, facing: 1, sure: true }
        ]
    },
    B: {
        gates: [
            { id: 't1farN', kind: 'grate', i: 24, j: 5, ni: 23, nj: 5, open: false, rooms: [], far: 'у северного сундука', lever: { i: 17, j: 24, dir: 1, hidden: false } },
            { id: 't1farS', kind: 'grate', i: 14, j: 27, ni: 13, nj: 27, open: false, rooms: [], far: 'у западного ларя', lever: { i: 17, j: 11, dir: 3, u: -300, hidden: false } }
        ],
        spots: [
            { source: 't1far_rich_n', type: 'rich_chest', look: 'chest', i: 22, j: 5, dx: -0.3, dy: -0.3, facing: 1, sure: true },
            { source: 't1far_rich_s', type: 'rich_chest', look: 'chest', i: 13, j: 27, dx: -0.3, dy: 0.28, facing: 1, sure: true }
        ]
    }
};

// The tier with its lower floors, its far levers and its landing: the one who comes back up from tier 2 stands on
// the pit's hatch, the only way down (2026-12-02; before, two stairs and a landing for each). Both layouts have
// the same floors below. (Before the hand edits are laid over: LevelEdits.js.)
if (typeof LEVEL_TIERS !== 'undefined' && typeof Storeys !== 'undefined') {
    for (const v of ['A', 'B']) {
        const t = LEVEL_TIERS[1][v], far = LEVEL_TIER1_FAR[v];
        LEVEL_TIERS[1][v] = Storeys.attach(Object.assign({}, t, { gates: (t.gates || []).concat(far.gates), spots: (t.spots || []).concat(far.spots) }), LEVEL_TIER1_LOW);
    }
}
