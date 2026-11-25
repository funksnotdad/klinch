// LevelsShaft.js — the gym of floors (?scene=shaft): the fall shaft of the old waterworks, three
// floors round one void (Storeys.js). The way: in at the top; down the stair of the upper gallery to the middle
// one; across the plank walk; down the second stair to the bottom. What is seen early and reached late: the chest
// behind the grate of the middle floor, the boards that hold the water at the bottom. The wheel in the keeper's
// lodge (top) lets the water out of the bottom chamber; the stone button in the pump room (middle, west) lifts the
// grate (middle, east); the rungs join the grated room with the store over it; the broken parapet of the upper
// gallery is a jump down to the walk.
// Every floor is 13 rows; the lowest comes first.

/** @type {LevelDef} */
const LEVEL_SHAFT = {
    name: 'shaft',
    cell: 800,
    ceiling: 480,
    storeys: { rows: 13, height: 480 },
    fogDensity: 0.00016,
    torchRange: 1700,
    fillIntensity: 0.3,
    fillColor: 0x4a5a64,
    torchIntensity: 1.7,
    wallTile: 0.45,
    floorTile: 200,
    floorSpecular: 0.2,
    mortarColor: 0x1e1612,
    wallPattern: 'bricks',
    wallColor: 0x5e3e2e,
    floorPattern: 'flags',
    floorColor: 0x4c4339,
    ceilingColor: 0x3a3029,
    map: [
        // the bottom: the pool, the gallery round it, two rooms, the chamber behind the boards
        '###############',
        '###############',
        '###############',
        '###############',
        '###############',
        '#####.../######',
        '#####.ooo.#####',
        '#..,,.ooo.,,..#',
        '#####.ooo.#####',
        '#####.....#####',
        '#######,#######',
        '######...######',
        '###############',
        // the middle: two halves of a gallery, the plank walk between them, the pump room, the grated room
        '###############',
        '###############',
        '###############',
        '###############',
        '###############',
        '#####...o.#####',
        '#####.ooo.#####',
        '#..,,.===.,,..#',
        '#####.ooo.#####',
        '######/...#####',
        '###############',
        '###############',
        '###############',
        // the top: the way in, the upper gallery, the keeper's lodge, the store over the rungs
        '###############',
        '######...######',
        '#######,#######',
        '#######,#######',
        '#######,#######',
        '#####.....#####',
        '#####.ooo.#####',
        '#..,,.ooo.,,..#',
        '#####.ooo.#####',
        '#####.o...#####',
        '###############',
        '###############',
        '###############'
    ],
    oculus: [{ i: 7, j: 33, r: 190, to: -40 }],
    ways: [
        { kind: 'stair', i: 8, j: 5, dir: 1, ni: 9, nj: 18 },
        { kind: 'stair', i: 6, j: 22, dir: 3, ni: 5, nj: 35 },
        { kind: 'ladder', i: 13, j: 20, dir: 1, ni: 13, nj: 33 },
        { kind: 'drop', i: 9, j: 33, dir: 3, ni: 8, nj: 20, hurt: 4 }
    ],
    start: { i: 7, j: 27, facing: 2 },
    rooms: [
        { id: 'IN', name: 'Водозабор', short: 'Водозабор', kind: 'exit', i: 6, j: 27, w: 3, h: 1, out: 'Подняться наверх' },
        { id: 'G2', name: 'Верхняя галерея', kind: 'empty', i: 5, j: 31, w: 5, h: 5 },
        { id: 'K2', name: 'Сторожка смотрителя', kind: 'empty', i: 1, j: 33, w: 2, h: 1 },
        { id: 'S2', name: 'Кладовая над скобами', kind: 'stash', i: 12, j: 33, w: 2, h: 1 },
        { id: 'G1', name: 'Средняя галерея', kind: 'empty', i: 5, j: 18, w: 5, h: 5 },
        { id: 'W1', name: 'Насосная', kind: 'empty', i: 1, j: 20, w: 2, h: 1 },
        { id: 'E1', name: 'Комната за решёткой', kind: 'stash', i: 12, j: 20, w: 2, h: 1 },
        { id: 'G0', name: 'Дно колодца', kind: 'empty', i: 5, j: 5, w: 5, h: 5 },
        { id: 'W0', name: 'Осадочная', kind: 'rest', i: 1, j: 7, w: 2, h: 1 },
        { id: 'E0', name: 'Ночлежка', kind: 'fight', i: 12, j: 7, w: 2, h: 1 },
        { id: 'V0', name: 'Затопленная камера', kind: 'stash', i: 6, j: 11, w: 3, h: 1 }
    ],
    doorsAt: ['2,33>3,33', '12,33>11,33', '12,7>11,7'],
    gates: [
        { id: 'sluice', kind: 'sluice', i: 7, j: 9, ni: 7, nj: 10, open: false, rooms: [], lever: { i: 1, j: 33, dir: 3, hidden: false, wheel: true } },
        { id: 'grate', kind: 'grate', i: 11, j: 20, ni: 12, nj: 20, open: false, rooms: [], lever: { i: 1, j: 20, dir: 0, hidden: true } }
    ],
    flood: { sluice: { y: 120, cells: [[7, 10], [6, 11], [7, 11], [8, 11]] } },
    dummies: [
        { room: 'E0', i: 13, j: 7, facing: 3, kind: 'shnyr', pose: 'crouch' }
    ],
    patrols: [
        { id: 'low', kind: 'rotter', pose: 'neutral', route: [[5, 5]], via: [[5, 6], [5, 9], [9, 9], [9, 6]] },
        { id: 'mid', kind: 'shnyr', pose: 'neutral', route: [[5, 18]], via: [[5, 18], [5, 20], [9, 20], [9, 22]] }
    ],
    loot: [
        { source: 'shaft_top', look: 'chest', i: 13, j: 33, dx: -0.05, dy: 0.3, facing: 0 },
        { source: 'shaft_grate', look: 'chest', i: 12, j: 20, dx: 0.25, dy: -0.28, facing: 2 },
        { source: 'shaft_flood', look: 'chest', i: 7, j: 11, dx: 0, dy: 0.3, facing: 0 }
    ],
    lights: [
        // top
        { i: 6, j: 27, dx: -360, dy: -300, h: 200 }, { i: 8, j: 27, dx: 360, dy: -300, h: 200 },
        { i: 5, j: 31, dx: -372, dy: 0, h: 210 }, { i: 9, j: 35, dx: 372, dy: 0, h: 210 }, { i: 5, j: 34, dx: -372, dy: 0, h: 210 },
        { i: 1, j: 33, dx: 0, dy: -372, h: 190 }, { i: 12, j: 33, dx: 0, dy: -372, h: 190 },
        // middle
        { i: 5, j: 18, dx: 0, dy: -372, h: 210 }, { i: 9, j: 19, dx: 372, dy: 0, h: 210 }, { i: 8, j: 22, dx: 0, dy: 372, h: 210 },
        { i: 2, j: 20, dx: 0, dy: 372, h: 190 }, { i: 13, j: 20, dx: 0, dy: -372, h: 190 },
        // bottom
        { i: 6, j: 5, dx: 0, dy: -372, h: 210 }, { i: 5, j: 9, dx: -372, dy: 0, h: 210 }, { i: 9, j: 9, dx: 372, dy: 0, h: 210 },
        { i: 1, j: 7, dx: -372, dy: 0, h: 190 }, { i: 12, j: 7, dx: 0, dy: -372, h: 190 }, { i: 8, j: 11, dx: 372, dy: 0, h: 260 },
        // the candles at the columns, toward the void
        { i: 5, j: 31, dx: 388, dy: 330, h: 190 }, { i: 9, j: 35, dx: -388, dy: -330, h: 190 }, { i: 9, j: 31, dx: -388, dy: 330, h: 190 },
        { i: 5, j: 18, dx: 388, dy: 330, h: 190 }, { i: 9, j: 22, dx: -388, dy: -330, h: 190 },
        { i: 5, j: 5, dx: 388, dy: 330, h: 190 }, { i: 9, j: 9, dx: -388, dy: -330, h: 190 }, { i: 5, j: 9, dx: 388, dy: -330, h: 190 },
        // the cold light of the street grate, down the shaft
        { i: 7, j: 33, h: 360, scale: 1.8, color: 0x9db4c4 }, { i: 7, j: 20, h: 420, scale: 1.4, color: 0x8ba2b2 }, { i: 7, j: 7, h: 300, scale: 1.1, color: 0x7d95a4 }
    ],
    props: [
        { t: 'table', i: 2, j: 33, dx: 0, dy: -0.3, r: 0 }, { t: 'stool', i: 2, j: 33, dx: 0.05, dy: -0.12, r: 0 }, { t: 'shelf', i: 1, j: 33, dx: 0, dy: 0.36, r: 2 },
        { t: 'barrel', i: 12, j: 33, dx: -0.3, dy: 0.36, r: 2 }, { t: 'crate', i: 12, j: 33, dx: -0.1, dy: 0.38, r: 2 }, { t: 'sack', i: 13, j: 33, dx: 0.1, dy: -0.36, r: 0 },
        { t: 'crate', i: 6, j: 27, dx: -0.3, dy: 0.34, r: 2 }, { t: 'barrel', i: 8, j: 27, dx: 0.34, dy: 0.3, r: 1 },
        { t: 'bench', i: 1, j: 20, dx: 0, dy: 0.36, r: 2 }, { t: 'bucket', i: 2, j: 20, dx: 0.3, dy: -0.36, r: 0 }, { t: 'rope', i: 1, j: 20, dx: -0.34, dy: 0.1, r: 3 },
        { t: 'barrel_broken', i: 9, j: 22, dx: 0.3, dy: 0.34, r: 2 }, { t: 'planks', i: 5, j: 18, dx: 0, dy: -0.34, r: 0 },
        { t: 'cage', i: 12, j: 7, dx: -0.2, dy: 0.3, r: 2 }, { t: 'bones', i: 13, j: 7, dx: 0.2, dy: 0.34, r: 2 },
        { t: 'boat', i: 5, j: 9, dx: -0.1, dy: 0.3, r: 2 }, { t: 'bones', i: 8, j: 11, dx: 0.2, dy: -0.3, r: 0 }, { t: 'urn', i: 6, j: 11, dx: -0.3, dy: 0.34, r: 2 }
    ]
};
