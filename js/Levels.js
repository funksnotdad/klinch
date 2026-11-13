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
        { i: 4, j: 2, facing: 2 }           // goblin stand-in, "weapon over head", facing the corridor
    ]
};
