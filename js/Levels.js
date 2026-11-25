// Levels.js — level records: the map, the hero's start, warm lights, stand-ins. Data, not code:
// Dungeon3D builds the view from a record and the rules read the same record (invariant 4).
// Map: '#' — rock, '.' — floor, ',' — floor of a narrow tunnel (4 m wide, a lower vault, #59). Cell (i, j): column i, row j; row 0 is the north edge.
// Facing: 0 — north, 1 — east, 2 — south, 3 — west. Light dx/dy — px from the cell center,
// h — px above the floor.

/** @type {LevelDef} */
const LEVEL_HELLO = {
    name: 'hello',
    map: [
        '#########',
        '###...###',
        '##.....##',
        '##.....##',
        '###...###',
        '####.####',
        '####.####',
        '####.####',
        '#########'
    ],
    start: { i: 4, j: 7, facing: 0 },
    lights: [
        { i: 4, j: 1, dy: -150, h: 150 },   // candle on the north wall of the vault
        { i: 3, j: 2, dx: -40, dy: 80, h: 110 }  // free-standing candle: warm side key on the enemy
    ],
    dummies: [
        { i: 4, j: 2, facing: 2, kind: 'shnyr', pose: 'overhead' }   // shnyr stand-in facing the corridor
    ]
};

// M01 gym (?scene=duel): a small vault, the enemy one cell north of the hero. Lights: a side key
// on the enemy, the back wall behind it (the silhouette reads against light), a low fill by the hero.
/** @type {LevelDef} */
const LEVEL_DUEL = {
    name: 'duel',
    map: [
        '#####',
        '#...#',
        '#...#',
        '#...#',
        '##.##',
        '#####'
    ],
    start: { i: 2, j: 3, facing: 0 },
    duel: { i: 2, j: 2 },
    // M02: a cage lamp on a chain hangs low on the enemy's screen-right side: «Рвануть цепь».
    env: [{ kind: 'chain', i: 2, j: 2, dx: 80, dy: 45, h: 150 }],
    lights: [
        { i: 1, j: 2, dx: -150, dy: 40, h: 140 },
        { i: 2, j: 1, dy: -150, h: 165 },
        { i: 3, j: 3, dx: 150, dy: 60, h: 120 }
    ]
};

// M03 gym (?scene=explore): layout A of the P0 sortie (Материалы/04) — 8 rooms on an 8 m grid
// (#59: the corridors are halls as wide as the old rooms, the hero walks their middle; ',' — a
// narrow 4 m tunnel, not often), joined by short corridors: A–B, B–C, C–D, D–F, F–H, B–E, E–G, G–H. Rock is left free between
// E and F: the M04 pair (a corridor sealed at E's seam). Rooms are rects of cells; the rules (Explore.js) derive the arches
// and omens from them (#59: omens stay data — no plaques, a room is a surprise). kind: exit | fork |
// fight | rest | stash | stairs; extra — a second omen;
// doors — the rooms behind this room's arches that get a door (PT-07: not every passage). One
// warm candle per room, the corridors are dark (art bible). Vaults 6 m.
/** @type {LevelDef} */
const LEVEL_EXPLORE = {
    name: 'explore',
    cell: 800,
    ceiling: 600,
    fogDensity: 0.00035,
    torchRange: 1800,
    fillIntensity: 0.26,
    map: [
        '####################',
        '####################',
        '##..#####...#####..#',
        '##..........,,,,,..#',
        '##,######...######.#',
        '##,#######.#######.#',
        '##,#######.#######.#',
        '##,#######.#######.#',
        '##..######.######..#',
        '##..######.........#',
        '###.######.#########',
        '###.#...##.#########',
        '###........#########',
        '#####...############',
        '######.#############',
        '######.#############',
        '#####..#############',
        '#####..#############',
        '####################'
    ],
    start: { i: 6, j: 17, facing: 0 },
    rooms: [
        { id: 'A', name: 'Вход', short: 'Вход', kind: 'exit', i: 5, j: 16, w: 2, h: 2 },
        { id: 'B', name: 'Развилка', short: 'Развилка', kind: 'fork', i: 5, j: 11, w: 3, h: 3 },
        { id: 'C', name: 'Погреб Гнильца', short: 'Гнилец', kind: 'fight', doors: ['B'], i: 2, j: 8, w: 2, h: 2 },
        { id: 'D', name: 'Кострище', short: 'Кострище', kind: 'rest', i: 2, j: 2, w: 2, h: 2 },
        { id: 'E', name: 'Тайник', short: 'Тайник', kind: 'stash', doors: ['B'], i: 10, j: 9, w: 1, h: 1 },
        { id: 'F', name: 'Склад с контрактом', short: 'Склад', kind: 'fight', extra: 'contract', doors: ['D'], i: 9, j: 2, w: 3, h: 3 },
        { id: 'G', name: 'Логово Шныря', short: 'Запас', kind: 'fight', extra: 'stash', chain: true, i: 17, j: 8, w: 2, h: 2 },
        { id: 'H', name: 'Лестница вниз', short: 'Лестница', kind: 'stairs', doors: ['F'], i: 17, j: 2, w: 2, h: 2 }
    ],
    // M04: the Шевеление pair of layout A — seams on C's north arch (open) and E's north arch
    // (sealed). At Чутьё 3 a warning, 3 world actions later both flip: C–D closes, E–F opens.
    gates: [
        { id: 'CD', i: 2, j: 8, ni: 2, nj: 7, open: true, rooms: ['C', 'D'] },
        { id: 'EF', i: 10, j: 9, ni: 10, nj: 8, open: false, rooms: ['E', 'F'] }
    ],
    shift: { warnAt: 3, countdown: 3, pair: ['CD', 'EF'] },
    dummies: [
        { i: 3, j: 8, facing: 2, kind: 'rotter', pose: 'hunch', room: 'C' },
        { i: 10, j: 3, facing: 3, kind: 'shnyr', pose: 'overhead', room: 'F' },
        { i: 18, j: 9, facing: 3, kind: 'shnyr', pose: 'weight_right', room: 'G' }
    ],
    // #59: loot stands in the world — a chest by the wall of a hall, the contract crate in F's corner,
    // the raider's sack in G, two chests in the wide corridors; a click on it takes it.
    // M17 (#66): a shnyr walks the G–E corridor past the chest and on through E's door (shut at
    // the start — then it turns back in E; open it, and the shnyr comes out toward B).
    patrols: [
        { id: 'P1', kind: 'shnyr', pose: 'weight_right', start: 8, route: [[10, 11], [10, 10], [10, 9], [11, 9], [12, 9], [13, 9], [14, 9], [15, 9], [16, 9]] }
    ],
    loot: [
        { source: 'cache_e', look: 'chest', i: 10, j: 9, dx: 0.4, dy: 0.36, facing: 3 },
        { source: 'contract_f', look: 'crate', i: 11, j: 2, dx: 0.3, dy: -0.3, facing: 2 },
        { source: 'cache_g', look: 'sack', i: 18, j: 9, dx: 0.3, dy: 0.3, facing: 3 },
        { source: 'chest_a', look: 'chest', i: 6, j: 3, dy: -0.36, facing: 2 },
        { source: 'chest_b', look: 'chest', i: 13, j: 9, dy: 0.36, facing: 0 }
    ],
    lights: [
        { i: 5, j: 17, dx: -300, h: 140 },
        { i: 6, j: 11, dy: -300, h: 150 },
        { i: 2, j: 9, dx: -300, h: 140 },
        { i: 2, j: 2, dx: 400, dy: 400, h: 45 },     // the campfire of D
        { i: 10, j: 9, dy: -300, h: 140 },
        { i: 10, j: 2, dy: -300, h: 160 },
        { i: 18, j: 9, dx: 300, h: 140 },
        { i: 18, j: 2, dx: 300, h: 140 },
        { i: 6, j: 3, dy: -370, h: 150, scale: 0.6 },     // over chest_a
        { i: 13, j: 9, dy: 370, h: 150, scale: 0.6 }      // over chest_b
    ]
};

// M06: layout B — the other plan of the same 8 rooms (a death swaps A ↔ B and hides the map):
// A–B, B–E, E–D, D–F, F–H, B–C, C–G, G–H; Шевеление B: E–D closes, C–F opens (Материалы/04).
/** @type {LevelDef} */
const LEVEL_LAYOUT_B = {
    name: 'layout-b',
    cell: 800,
    ceiling: 600,
    fogDensity: 0.00035,
    torchRange: 1800,
    fillIntensity: 0.26,
    map: [
        '####################',
        '####################',
        '########...####..###',
        '####.......,,,,..###',
        '####.###...#####.###',
        '####.#####.#####.###',
        '####.#####...###.###',
        '###..#######.###.###',
        '###..,######.##..###',
        '#####,######.#...###',
        '#####,######.#.#####',
        '#####,##...#...#####',
        '#####.........######',
        '########...#########',
        '#########.##########',
        '#########.##########',
        '########..##########',
        '########..##########',
        '####################'
    ],
    start: { i: 9, j: 17, facing: 0 },
    rooms: [
        { id: 'A', name: 'Вход', short: 'Вход', kind: 'exit', i: 8, j: 16, w: 2, h: 2 },
        { id: 'B', name: 'Развилка', short: 'Развилка', kind: 'fork', i: 8, j: 11, w: 3, h: 3 },
        { id: 'C', name: 'Погреб Гнильца', short: 'Гнилец', kind: 'fight', doors: ['B'], i: 12, j: 11, w: 2, h: 2 },
        { id: 'D', name: 'Кострище', short: 'Кострище', kind: 'rest', i: 3, j: 7, w: 2, h: 2 },
        { id: 'E', name: 'Тайник', short: 'Тайник', kind: 'stash', doors: ['B'], i: 5, j: 12, w: 1, h: 1 },
        { id: 'F', name: 'Склад с контрактом', short: 'Склад', kind: 'fight', extra: 'contract', doors: ['D'], i: 8, j: 2, w: 3, h: 3 },
        { id: 'G', name: 'Логово Шныря', short: 'Запас', kind: 'fight', extra: 'stash', chain: true, i: 15, j: 8, w: 2, h: 2 },
        { id: 'H', name: 'Лестница вниз', short: 'Лестница', kind: 'stairs', doors: ['F'], i: 15, j: 2, w: 2, h: 2 }
    ],
    gates: [
        { id: 'ED', i: 5, j: 12, ni: 5, nj: 11, open: true, rooms: ['E', 'D'] },
        { id: 'CF', i: 12, j: 11, ni: 12, nj: 10, open: false, rooms: ['C', 'F'] }
    ],
    shift: { warnAt: 3, countdown: 3, pair: ['ED', 'CF'] },
    dummies: [
        { i: 13, j: 12, facing: 3, kind: 'rotter', pose: 'hunch', room: 'C' },
        { i: 9, j: 3, facing: 3, kind: 'shnyr', pose: 'overhead', room: 'F' },
        { i: 16, j: 9, facing: 3, kind: 'shnyr', pose: 'weight_right', room: 'G' }
    ],
    // M17 (#66): a shnyr walks the narrow tunnel from D's corridor down through the seam into E and
    // on through E's door (shut at the start) toward B.
    patrols: [
        { id: 'P1', kind: 'shnyr', pose: 'weight_right', start: 6, route: [[7, 12], [6, 12], [5, 12], [5, 11], [5, 10], [5, 9], [5, 8]] }
    ],
    loot: [
        { source: 'cache_e', look: 'chest', i: 5, j: 12, dx: -0.4, dy: 0.36, facing: 1 },
        { source: 'contract_f', look: 'crate', i: 10, j: 2, dx: 0.3, dy: -0.3, facing: 2 },
        { source: 'cache_g', look: 'sack', i: 16, j: 9, dx: 0.3, dy: 0.3, facing: 3 },
        { source: 'chest_a', look: 'chest', i: 6, j: 3, dy: -0.36, facing: 2 },
        { source: 'chest_b', look: 'chest', i: 12, j: 8, dx: 0.36, facing: 3 }
    ],
    lights: [
        { i: 8, j: 17, dx: -300, h: 140 },
        { i: 9, j: 11, dy: -300, h: 150 },
        { i: 13, j: 12, dx: 300, h: 140 },
        { i: 3, j: 7, dx: 400, dy: 400, h: 45 },     // the campfire of D
        { i: 5, j: 12, dx: -300, h: 140 },
        { i: 9, j: 2, dy: -300, h: 160 },
        { i: 16, j: 9, dx: 300, h: 140 },
        { i: 16, j: 2, dx: 300, h: 140 },
        { i: 6, j: 3, dy: -370, h: 150, scale: 0.6 },     // over chest_a
        { i: 12, j: 8, dx: 370, h: 150, scale: 0.6 }      // over chest_b
    ]
};

// #69: the rooms of Кромка — one per place of the plan (TownScene builds what stands in it); the
// hero looks from the start cell (no walking). Yards (the cemetery, the descent) have no vault.
/** @type {Record<string, LevelDef>} */
const LEVEL_TOWN = {
    crypt: {
        name: 'town-crypt', ceiling: 340, wallColor: 0x4b463e, floorColor: 0x37332d, fogDensity: 0.0006, fillIntensity: 0.2,
        map: ['#####', '#...#', '#...#', '#####'],
        start: { i: 2, j: 2, facing: 0 },
        lights: [{ i: 2, j: 1, dx: -120, dy: -150, h: 150 }, { i: 2, j: 1, dx: 120, dy: -150, h: 150 }, { i: 1, j: 1, dx: 60, dy: 40, h: 120, scale: 0.8, stand: { i: 1, j: 1, dx: 64, dy: 18, h: 79 } }, { i: 3, j: 1, dx: -40, dy: 120, h: 110, scale: 0.6, stand: { i: 3, j: 1, dx: -32, dy: 84, h: 79 } }]
    },
    cemetery: {
        name: 'town-cemetery', ceiling: 1600, noCeiling: true, wallHeight: 110, fogColor: 0x10151b, wallColor: 0x58534a, floorColor: 0x35352a,
        fogDensity: 0.00045, fillIntensity: 0.34,
        map: ['#########', '#.......#', '#.......#', '#.......#', '#.......#', '#########'],
        start: { i: 4, j: 4, facing: 0 },
        lights: [{ i: 6, j: 3, dx: 120, dy: 40, h: 176, scale: 1.4 }, { i: 1, j: 2, dx: 180, dy: 170, h: 150 }, { i: 4, j: 2, dx: -60, dy: 60, h: 200, scale: 0.7, bare: true }]
    },
    forge: {
        name: 'town-forge', ceiling: 520, wallColor: 0x6a5642, floorColor: 0x45392d, fogDensity: 0.0006, fillIntensity: 0.3,
        map: ['#######', '#.....#', '#.....#', '#.....#', '#######'],
        start: { i: 3, j: 3, facing: 0 },
        lights: [{ i: 4, j: 1, dx: 60, dy: -160, h: 200 }, { i: 2, j: 2, dy: 80, h: 180, scale: 0.7, bare: true }, { i: 3, j: 2, dy: -60, h: 200, scale: 0.8, bare: true }, { i: 1, j: 1, dx: 20, dy: 40, h: 140, off: true, bare: true }]
    },
    tavern: {
        name: 'town-tavern', ceiling: 420, wallColor: 0x6e5a44, floorColor: 0x4a3c2e, fogDensity: 0.0006, fillIntensity: 0.24,
        map: ['#######', '#.....#', '#.....#', '#.....#', '#######'],
        start: { i: 3, j: 3, facing: 0 },
        lights: [{ i: 1, j: 1, dx: -40, dy: 0, h: 70, scale: 1.4, bare: true }, { i: 3, j: 1, dy: 170, h: 210, stand: { i: 3, j: 1, dx: 110, dy: 78, h: 109 } }, { i: 4, j: 3, dy: 20, h: 190, scale: 0.8, stand: { i: 4, j: 2, dx: 60, dy: 20, h: 85 } }]
    },
    descent: {
        name: 'town-descent', ceiling: 1600, noCeiling: true, wallHeight: 220, fogColor: 0x10141a, wallColor: 0x4a463f, floorColor: 0x302d27,
        fogDensity: 0.0005, fillIntensity: 0.3,
        map: ['#######', '#.....#', '#.....#', '#.....#', '#######'],
        start: { i: 3, j: 3, facing: 0 },
        lights: [{ i: 2, j: 2, dx: 0, dy: 0, h: 170, scale: 1.3 }, { i: 3, j: 1, dy: 60, h: 40, scale: 0.5 }]
    },
    // PT 2026-11-20: Орса's guardhouse — a rack of spears, a table with a map of the descent, a lantern
    watch: {
        name: 'town-watch', ceiling: 420, wallColor: 0x5a5248, floorColor: 0x3c362e, fogDensity: 0.0006, fillIntensity: 0.26,
        map: ['#######', '#.....#', '#.....#', '#.....#', '#######'],
        start: { i: 3, j: 3, facing: 0 },
        lights: [{ i: 2, j: 1, dx: -60, dy: -150, h: 190 }, { i: 4, j: 2, dx: 120, dy: 20, h: 170, scale: 0.8, bare: true }]
    },
    // M24: the Western gate under the cemetery hill — Ульрих and his journal; beyond the open leaves,
    // the fog of the West road.
    gate: {
        name: 'town-gate', ceiling: 1600, noCeiling: true, wallHeight: 300, fogColor: 0x10141a, wallColor: 0x55504a, floorColor: 0x34312b,
        fogDensity: 0.0005, fillIntensity: 0.3,
        map: ['#######', '#.....#', '#.....#', '#.....#', '#######'],
        start: { i: 3, j: 3, facing: 0 },
        lights: [{ i: 4, j: 1, dx: 60, dy: 40, h: 190, scale: 1.1, stand: { i: 4, j: 1, dx: 44, dy: 22, h: 99 } }, { i: 2, j: 2, dy: 40, h: 170, scale: 0.7, bare: true }]
    },
    // 2026-11-25 the rest of the author's map
    square: {
        name: 'town-square', ceiling: 1600, noCeiling: true, wallHeight: 110, fogColor: 0x1c1b26, wallColor: 0x55504a, floorColor: 0x3d3a3c,
        fogDensity: 0.00045, fillIntensity: 0.6,
        map: ['#########', '#.......#', '#.......#', '#.......#', '#.......#', '#########'],
        start: { i: 4, j: 4, facing: 0 },
        lights: [{ i: 2, j: 1, dx: 40, dy: 190, h: 200, scale: 1.2, bare: true }, { i: 4, j: 1, dx: 0, dy: 190, h: 260, scale: 1.2, bare: true }, { i: 6, j: 2, dx: 60, dy: 60, h: 130, scale: 1.1, bare: true }, { i: 4, j: 3, dy: -60, h: 240, scale: 0.7, bare: true }]
    },
    street: {
        name: 'town-street', ceiling: 1600, noCeiling: true, wallHeight: 90, fogColor: 0x1a1922, wallColor: 0x55504a, floorColor: 0x3c3936,
        fogDensity: 0.00045, fillIntensity: 0.6,
        map: ['#######', '#.....#', '#.....#', '#.....#', '#.....#', '#######'],
        start: { i: 3, j: 4, facing: 0 },
        lights: [{ i: 1, j: 2, dx: 120, dy: 100, h: 200, scale: 1, bare: true }, { i: 3, j: 3, dy: -60, h: 240, scale: 0.9, bare: true }, { i: 3, j: 1, dx: -120, dy: 0, h: 260, scale: 0.8, bare: true }]
    },
    belfry: {
        name: 'town-belfry', ceiling: 1600, noCeiling: true, wallHeight: 40, fogColor: 0x20202c, wallColor: 0x4a4640, floorColor: 0x3a3838,
        fogDensity: 0.00045, fillIntensity: 0.6,
        map: ['#######', '#.....#', '#.....#', '#.....#', '#.....#', '#######'],
        start: { i: 3, j: 4, facing: 0 },
        lights: [{ i: 3, j: 2, dx: 0, dy: 160, h: 200, scale: 0.9, bare: true }, { i: 3, j: 1, dx: 0, dy: 60, h: 330, scale: 1, bare: true }, { i: 2, j: 3, dx: -60, dy: 0, h: 180, scale: 0.6, bare: true }]
    },
    yard: {
        name: 'town-yard', ceiling: 1600, noCeiling: true, wallHeight: 260, fogColor: 0x15171c, wallColor: 0x55504a, floorColor: 0x3a342c,
        fogDensity: 0.00045, fillIntensity: 0.6,
        map: ['#########', '#.......#', '#.......#', '#.......#', '#.......#', '#########'],
        start: { i: 4, j: 4, facing: 0 },
        lights: [{ i: 2, j: 2, dx: 0, dy: 40, h: 190, scale: 1, bare: true }, { i: 4, j: 2, dx: 60, dy: 120, h: 190, scale: 1, bare: true }, { i: 6, j: 2, dx: 60, dy: 60, h: 200, scale: 0.9, bare: true }]
    },
    northgate: {
        name: 'town-northgate', ceiling: 1600, noCeiling: true, wallHeight: 320, fogColor: 0x15171c, wallColor: 0x55504a, floorColor: 0x38342d,
        fogDensity: 0.00045, fillIntensity: 0.6,
        map: ['#######', '#.....#', '#.....#', '#.....#', '#######'],
        start: { i: 3, j: 3, facing: 0 },
        lights: [{ i: 2, j: 1, dx: -60, dy: 100, h: 200, scale: 1, bare: true }, { i: 4, j: 1, dx: 60, dy: 120, h: 190, scale: 1, bare: true }, { i: 3, j: 2, dy: 60, h: 200, scale: 0.7, bare: true }]
    },
    trade: {
        name: 'town-trade', ceiling: 460, wallColor: 0x665a4a, floorColor: 0x45392d, fogDensity: 0.0006, fillIntensity: 0.28,
        map: ['#######', '#.....#', '#.....#', '#.....#', '#######'],
        start: { i: 3, j: 3, facing: 0 },
        lights: [{ i: 4, j: 2, dx: 60, dy: -60, h: 170, scale: 1, stand: { i: 4, j: 1, dx: 40, dy: 120, h: 109 } }, { i: 2, j: 1, dx: -60, dy: 0, h: 230, scale: 0.9, bare: true }, { i: 3, j: 2, dy: 60, h: 220, scale: 0.7, bare: true }]
    },
    hall: {
        name: 'town-hall', ceiling: 520, wallColor: 0x5c564c, floorColor: 0x40362c, fogDensity: 0.0006, fillIntensity: 0.28,
        map: ['#######', '#.....#', '#.....#', '#.....#', '#######'],
        start: { i: 3, j: 3, facing: 0 },
        lights: [{ i: 3, j: 1, dx: 110, dy: 40, h: 170, scale: 1, stand: { i: 3, j: 1, dx: 110, dy: 30, h: 89 } }, { i: 1, j: 2, dx: -60, dy: 0, h: 230, scale: 0.8, bare: true }, { i: 4, j: 3, dy: -60, h: 240, scale: 0.7, bare: true }]
    },
    veda: {
        name: 'town-veda', ceiling: 340, wallColor: 0x665a48, floorColor: 0x463a2e, fogDensity: 0.0006, fillIntensity: 0.28,
        map: ['#######', '#.....#', '#.....#', '#.....#', '#######'],
        start: { i: 3, j: 3, facing: 0 },
        lights: [{ i: 4, j: 1, dx: 40, dy: 60, h: 150, scale: 1.1, stand: { i: 4, j: 1, dx: 90, dy: 50, h: 89 } }, { i: 2, j: 1, dx: -40, dy: -20, h: 180, scale: 0.9, bare: true }, { i: 3, j: 2, dy: 60, h: 200, scale: 0.6, bare: true }]
    },
    chapel: {
        name: 'town-chapel', ceiling: 480, wallColor: 0x4e4a42, floorColor: 0x35322c, fogDensity: 0.0006, fillIntensity: 0.28,
        map: ['#######', '#.....#', '#.....#', '#.....#', '#######'],
        start: { i: 3, j: 3, facing: 0 },
        lights: [{ i: 2, j: 1, dx: 60, dy: -60, h: 150, scale: 0.9, stand: { i: 2, j: 1, dx: 60, dy: -120, h: 99 } }, { i: 4, j: 1, dx: -60, dy: -60, h: 150, scale: 0.9, stand: { i: 4, j: 1, dx: -60, dy: -120, h: 99 } }, { i: 3, j: 2, dy: 40, h: 220, scale: 0.8, bare: true }]
    }
};

// M24 the prologue: the cellars under the crypt where the hero first wakes — a dark corridor north
// into a vault where something waits; and the West road out of Кромка — a heath lane into the fog.
/** @type {LevelDef} */
const LEVEL_CELLAR = {
    name: 'prologue-cellar', ceiling: 300, wallColor: 0x3d3a34, floorColor: 0x2a2824, fogDensity: 0.0008, fillIntensity: 0.06,
    map: ['#######', '#.....#', '#.....#', '###.###', '###.###', '###.###', '###.###', '#######'],
    start: { i: 3, j: 6, facing: 0 },
    lights: [{ i: 3, j: 1, dx: 110, dy: -110, h: 130, scale: 1.1 }, { i: 2, j: 2, dx: -80, dy: 60, h: 90, scale: 0.6 }, { i: 3, j: 5, dy: 120, h: 60, scale: 0.25 }]
};

/** @type {LevelDef} */
const LEVEL_ROAD = {
    name: 'prologue-road', ceiling: 1600, noCeiling: true, wallHeight: 70, fogColor: 0x9fa5a8, wallColor: 0x4f4d42, floorColor: 0x45432f,
    fogDensity: 0.0009, fillIntensity: 0.45,
    map: ['#####', '#...#', '#...#', '#...#', '#...#', '#...#', '#...#', '#####'],
    start: { i: 2, j: 6, facing: 0 },
    lights: [{ i: 2, j: 6, dy: 140, h: 220, scale: 0.6 }]
};
