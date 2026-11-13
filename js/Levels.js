// Levels.js — level records: the map, the hero's start, warm lights, stand-ins. Data, not code:
// Dungeon3D builds the view from a record and the rules read the same record (invariant 4).
// Map: '#' — rock, '.' — floor. Cell (i, j): column i, row j; row 0 is the north edge.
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
        { i: 4, j: 2, facing: 2, kind: 'goblin', pose: 'overhead' }   // goblin stand-in facing the corridor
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

// M03 gym (?scene=explore): layout A of the P0 sortie (Материалы/04) — 8 rooms on a 4 m grid,
// joined by short corridors: A–B, B–C, C–D, D–F, F–H, B–E, E–G, G–H. Rock is left free between
// E and F: the M04 pair (a corridor sealed at E's seam). Rooms are rects of cells; the rules (Explore.js) derive the arches
// and omens from them. kind: exit | fork | fight | rest | stash | stairs; extra — a second omen;
// doors — the rooms behind this room's arches that get a door (PT-07: not every passage). One
// warm candle per room, the corridors are dark (art bible). Vaults 4.5 m (PT-07: not cramped).
/** @type {LevelDef} */
const LEVEL_EXPLORE = {
    name: 'explore',
    ceiling: 450,
    map: [
        '####################',
        '####################',
        '##..#####...#####..#',
        '##.................#',
        '##.######...######.#',
        '##.#######.#######.#',
        '##.#######.#######.#',
        '##.#######.#######.#',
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
        { id: 'E', name: 'Тайник', short: 'Тайник', kind: 'stash', loot: 'cache_e', doors: ['B'], i: 10, j: 9, w: 1, h: 1 },
        { id: 'F', name: 'Склад с контрактом', short: 'Склад', kind: 'fight', extra: 'contract', loot: 'contract_f', doors: ['D'], i: 9, j: 2, w: 3, h: 3 },
        { id: 'G', name: 'Запас налётчика', short: 'Запас', kind: 'fight', extra: 'stash', loot: 'cache_g', chain: true, i: 17, j: 8, w: 2, h: 2 },
        { id: 'H', name: 'Лестница вниз', short: 'Лестница', kind: 'stairs', doors: ['F'], i: 17, j: 2, w: 2, h: 2 }
    ],
    // M04: the Шевеление pair of layout A — seams on C's north arch (open) and E's north arch
    // (sealed). At Гнёт 3 a warning, 3 world actions later both flip: C–D closes, E–F opens.
    gates: [
        { id: 'CD', i: 2, j: 8, ni: 2, nj: 7, open: true, rooms: ['C', 'D'] },
        { id: 'EF', i: 10, j: 9, ni: 10, nj: 8, open: false, rooms: ['E', 'F'] }
    ],
    shift: { warnAt: 3, countdown: 3, pair: ['CD', 'EF'] },
    dummies: [
        { i: 3, j: 8, facing: 2, kind: 'rotter', pose: 'hunch', room: 'C' },
        { i: 10, j: 3, facing: 3, kind: 'goblin', pose: 'overhead', room: 'F' },
        { i: 18, j: 9, facing: 3, kind: 'goblin', pose: 'weight_right', room: 'G' }
    ],
    lights: [
        { i: 5, j: 17, dx: -150, h: 140 },
        { i: 6, j: 11, dy: -150, h: 150 },
        { i: 2, j: 9, dx: -150, h: 140 },
        { i: 2, j: 2, dx: 200, dy: 200, h: 45 },     // the campfire of D
        { i: 10, j: 9, dy: -150, h: 140 },
        { i: 10, j: 2, dy: -150, h: 160 },
        { i: 18, j: 9, dx: 150, h: 140 },
        { i: 18, j: 2, dx: 150, h: 140 }
    ]
};

// M06: layout B — the other plan of the same 8 rooms (a death swaps A ↔ B and hides the map):
// A–B, B–E, E–D, D–F, F–H, B–C, C–G, G–H; Шевеление B: E–D closes, C–F opens (Материалы/04).
/** @type {LevelDef} */
const LEVEL_LAYOUT_B = {
    name: 'layout-b',
    ceiling: 450,
    map: [
        '####################',
        '####################',
        '########...####..###',
        '####.............###',
        '####.###...#####.###',
        '####.#####.#####.###',
        '####.#####...###.###',
        '###..#######.###.###',
        '###...######.##..###',
        '#####.######.#...###',
        '#####.######.#.#####',
        '#####.##...#...#####',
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
        { id: 'E', name: 'Тайник', short: 'Тайник', kind: 'stash', loot: 'cache_e', doors: ['B'], i: 5, j: 12, w: 1, h: 1 },
        { id: 'F', name: 'Склад с контрактом', short: 'Склад', kind: 'fight', extra: 'contract', loot: 'contract_f', doors: ['D'], i: 8, j: 2, w: 3, h: 3 },
        { id: 'G', name: 'Запас налётчика', short: 'Запас', kind: 'fight', extra: 'stash', loot: 'cache_g', chain: true, i: 15, j: 8, w: 2, h: 2 },
        { id: 'H', name: 'Лестница вниз', short: 'Лестница', kind: 'stairs', doors: ['F'], i: 15, j: 2, w: 2, h: 2 }
    ],
    gates: [
        { id: 'ED', i: 5, j: 12, ni: 5, nj: 11, open: true, rooms: ['E', 'D'] },
        { id: 'CF', i: 12, j: 11, ni: 12, nj: 10, open: false, rooms: ['C', 'F'] }
    ],
    shift: { warnAt: 3, countdown: 3, pair: ['ED', 'CF'] },
    dummies: [
        { i: 13, j: 12, facing: 3, kind: 'rotter', pose: 'hunch', room: 'C' },
        { i: 9, j: 3, facing: 3, kind: 'goblin', pose: 'overhead', room: 'F' },
        { i: 16, j: 9, facing: 3, kind: 'goblin', pose: 'weight_right', room: 'G' }
    ],
    lights: [
        { i: 8, j: 17, dx: -150, h: 140 },
        { i: 9, j: 11, dy: -150, h: 150 },
        { i: 13, j: 12, dx: 150, h: 140 },
        { i: 3, j: 7, dx: 200, dy: 200, h: 45 },     // the campfire of D
        { i: 5, j: 12, dx: -150, h: 140 },
        { i: 9, j: 2, dy: -150, h: 160 },
        { i: 16, j: 9, dx: 150, h: 140 },
        { i: 16, j: 2, dx: 150, h: 140 }
    ]
};

// M07: the square of Кромка — the town between sorties: Radim's forge (cold until «Первый огонь»),
// his cart packed to leave, the stair down to the Crypt and the Vault, shut facades. Night sky —
// a high dark vault; warm lanterns. The camera stands (HubScene).
/** @type {LevelDef} */
const LEVEL_HUB = {
    name: 'hub',
    ceiling: 900,
    wallColor: 0x7a644c,          // limewashed timber and plaster, not the Vault's wet stone
    floorColor: 0x5a4c3c,
    fogDensity: 0.0004,
    fillIntensity: 0.35,
    map: [
        '#######',
        '#.....#',
        '#.....#',
        '#.....#',
        '#######'
    ],
    start: { i: 3, j: 3, facing: 0 },
    lights: [
        { i: 1, j: 1, dx: -150, dy: 60, h: 260, scale: 2.2 },
        { i: 5, j: 1, dx: 150, dy: 60, h: 260, scale: 2.2 },
        { i: 3, j: 3, dy: 120, h: 300, scale: 1.6 },
        { i: 1, j: 1, dx: 40, dy: -40, h: 130, off: true }   // the forge — lit by «Первый огонь»
    ]
};
