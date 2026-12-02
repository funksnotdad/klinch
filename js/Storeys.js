// Storeys.js — a level of several floors, pure JS (the rules): no Babylon, no DOM. The floors lie one after
// another in the same grid of cells: level.storeys = { rows, height } — the cell (i, j) is on the floor
// floor(j / rows), at the row j % rows of the plan, `height` px above the floor below it; the first rows are
// the lowest floor — or, with storeys.down, the highest (a floor dug under a level that was there: its cells
// keep their numbers; see attach). The rules of Explore stay two-dimensional; cells of different floors meet
// only by level.ways (the border rows of every floor are rock):
//   stair  — (i, j) is the ramp cell '/', on the lower floor, up toward dir; (ni, nj) — the cell it comes out at
//            on the upper floor (the next one over that way); both ways, the hero keeps walking forward;
//   ladder — iron rungs in the wall dir of (i, j) up to (ni, nj), the cell right over it; the hero faces that
//            wall to climb and to come down; nobody else climbs;
//   drop   — a broken parapet: forward from (i, j) toward dir, down to (ni, nj); one way, it costs `hurt` HP.
// A way with `water` leads into a pit the water of that gate fills: shut as the gate is (Explore.build).
// Cells: '/' a ramp, '=' a plank walk over the void, 'o' the void (no floor: looked down into, not walked).

/** @satisfies {Record<string, any>} */
const Storeys = {
    DIRS: [[0, -1], [1, 0], [0, 1], [-1, 0]],
    // relief steps: 20 px high, 32 px deep (a flight of 60 px — 3 of them, of 120 — 6)
    STEP_RISE: 20,
    STEP_RUN: 1.6,

    layer(level, j) {
        const st = level.storeys;
        return st ? Math.floor(j / st.rows) : 0;
    },

    count(level) {
        const st = level.storeys;
        return st ? Math.round(level.map.length / st.rows) : 1;
    },

    // The height of a floor; the row over a row (the same place one floor up).
    elevation(level, layer) {
        const st = level.storeys;
        return st ? layer * st.height * (st.down ? -1 : 1) : 0;
    },

    over(level, j) { return j + (level.storeys.down ? -1 : 1) * level.storeys.rows; },

    // The row of the plan (one floor under another share it).
    fold(level, j) {
        const st = level.storeys;
        return st ? j - Math.floor(j / st.rows) * st.rows : j;
    },

    char(level, i, j) {
        const row = level.map[j];
        return row && row[i] !== undefined ? row[i] : '#';
    },

    isRamp(level, i, j) { return this.char(level, i, j) === '/'; },

    // The height of the floor a cell belongs to, and of the middle of the cell itself (a ramp: half a floor up).
    baseY(level, j) {
        return level.storeys ? this.elevation(level, this.layer(level, j)) : 0;
    },

    // + the cell's own step up or down from its floor (level.rise, tier 1: a raised cellar, a platform in a hall)
    floorY(level, i, j) {
        const own = this.rise(level, i, j);
        if (!level.storeys) return own;
        return this.baseY(level, j) + (this.isRamp(level, i, j) ? level.storeys.height / 2 : 0) + own;
    },

    // Relief (2026-12-02): a cell a step above or below the rest of its floor, px (60 or 120; a minus — down).
    rise(level, i, j) {
        return (level.rise && level.rise[i + ',' + j]) || 0;
    },

    // The way a step between two neighbour cells of one floor goes: 'flat', 'treads' (steps by the edge, in the lower
    // cell), 'ledge' (no steps: only down, over the edge).
    edgeShape(level, i, j, ni, nj) {
        const a = this.rise(level, i, j), b = this.rise(level, ni, nj);
        if (a === b) return 'flat';
        const k = i + ',' + j + '>' + ni + ',' + nj, back = ni + ',' + nj + '>' + i + ',' + j;
        return (level.treads || []).some(t => t === k || t === back) ? 'treads' : 'ledge';
    },

    // The height under the feet at the share t of a step from a cell (h0) to its neighbour (h1) over an edge of that
    // shape: the steps lie in the lower cell by the edge (STEP_RUN px deep per px of height), a ledge drops right at it.
    alongEdge(h0, h1, shape, t, cell) {
        if (shape === 'flat' || h0 === h1) return h0 + (h1 - h0) * t;
        const TREAD = Math.min(0.45, Math.abs(h1 - h0) * this.STEP_RUN / (cell || 800));
        if (shape === 'treads') {
            const a = h1 > h0 ? 0.5 - TREAD : 0.5, k = Math.max(0, Math.min(1, (t - a) / TREAD));
            return h0 + (h1 - h0) * k;
        }
        // a ledge: flat to the edge, then down fast (a jump; up never comes here)
        const k = Math.max(0, Math.min(1, (t - 0.5) / 0.12));
        return h0 + (h1 - h0) * k * k;
    },

    // 'i,j:dir' -> where a step that way leads: { ni, nj, kind, oneWay, hurt }.
    links(level) {
        /** @type {Record<string, { ni: number, nj: number, kind: string, oneWay: boolean, hurt: number, up: boolean, need?: string, water?: string }>} */
        const out = {};
        // need: the gate (Shortcuts.js, a ladder to set up) that keeps the way shut till it is open; water: the gate
        // that holds the water in the pit the way leads into (attach)
        const put = (i, j, dir, ni, nj, w, up) => { out[i + ',' + j + ':' + dir] = Object.assign({ ni, nj, kind: w.kind, oneWay: w.kind === 'drop', hurt: w.hurt || 0, up }, w.need ? { need: w.need } : {}, w.water ? { water: w.water } : {}); };
        for (const w of level.ways || []) {
            put(w.i, w.j, w.dir, w.ni, w.nj, w, w.kind !== 'drop');
            if (w.kind === 'stair') put(w.ni, w.nj, (w.dir + 2) % 4, w.i, w.j, w, false);
            if (w.kind === 'ladder') put(w.ni, w.nj, w.dir, w.i, w.j, w, false);
        }
        return out;
    },

    // The height under the feet at the share t of a step between two neighbour cells: flat over a flat half,
    // even over a ramp's half.
    along(h0, ramp0, h1, ramp1, t) {
        if (ramp0 === ramp1) return h0 + (h1 - h0) * t;
        return ramp1 ? h0 + (h1 - h0) * Math.max(0, t * 2 - 1) : h0 + (h1 - h0) * Math.min(1, t * 2);
    },

    // A floor dug under a level (js/LevelsTier1Low.js): the level with the floor's rows after its own, so that its
    // own cells, its props' keys and the hand edits of them stay as they were. `low` is written in the plan's own
    // rows. carve: [ch, i0, j0, i1, j1, floor] rects of floor; rooms, gates, dummies, patrols, loot, spots, lights,
    // props, flood, doorsAt, secretAt; ways: a and b as [i, j, floor] (floor 0 is the level, 1 the floor under it, 2
    // the one under that: 2026-12-02, the pit under the pool); a record with f: 2 is on that floor (on 1 without f);
    // landings: { stairs room: a place }, landing: the room whose place is the level's own; pool: { gate, f, cells },
    // a pit the water fills till that gate lets it out. top: what changes above: cells, rooms, props and lights
    // (added), and the functions prop, light, place (a record in, a record or null out).
    attach(level, low) {
        const rows = level.map.length, W = level.map[0].length, deepest = Math.max(1, ...low.carve.map(c => c[5] || 1));
        const grid = Array.from({ length: rows * deepest }, () => new Array(W).fill('#'));
        for (const [ch, i0, j0, i1, j1, f] of low.carve) for (let j = j0; j <= (j1 == null ? j0 : j1); j++) for (let i = i0; i <= (i1 == null ? i0 : i1); i++) grid[j + ((f || 1) - 1) * rows][i] = ch;
        const top = low.top || {}, upper = level.map.map(r => r.split(''));
        for (const k of Object.keys(top.cells || {})) { const [i, j] = k.split(',').map(Number); upper[j][i] = top.cells[k]; }
        const deep = (o) => (o.f || 1) * rows;
        const down = (o) => { const out = Object.assign({}, o, { j: o.j + deep(o) }); delete out.f; return out; };
        const both = (s) => s.split('>').map(c => { const [i, j] = c.split(',').map(Number); return i + ',' + (j + rows); }).join('>');
        const kept = (list, fn) => (fn ? (list || []).map(fn).filter(Boolean) : list || []);
        const route = (r) => r.map(([i, j]) => [i, j + rows]);
        const landings = Object.fromEntries(Object.entries(low.landings || {}).map(([id, l]) => [id, down(l)]));
        const out = Object.assign({}, level, {
            map: upper.concat(grid).map(r => r.join('')),
            storeys: { rows, height: low.height, down: true },
            // water: the gate whose water fills the way (shut till it is let out, Explore.build)
            ways: low.ways.map(w => Object.assign({ kind: w.kind, i: w.a[0], j: w.a[1] + w.a[2] * rows, dir: w.dir, ni: w.b[0], nj: w.b[1] + w.b[2] * rows, hurt: w.hurt }, w.water ? { water: w.water } : {})),
            flood: Object.fromEntries(Object.entries(low.flood || {}).map(([id, f]) => [id, { y: f.y, cells: route(f.cells) }])),
            oculus: low.oculus || [],
            rooms: (level.rooms || []).map(r => (top.rooms && top.rooms[r.id] ? Object.assign({}, r, top.rooms[r.id]) : r)).concat((low.rooms || []).map(down)),
            doorsAt: (level.doorsAt || []).concat((low.doorsAt || []).map(both)),
            secretAt: (level.secretAt || []).concat((low.secretAt || []).map(both)),
            gates: (level.gates || []).concat((low.gates || []).map(g => Object.assign(down(g), { nj: g.nj + deep(g), lever: down(Object.assign({ f: g.f }, g.lever)) }))),
            dummies: (level.dummies || []).concat((low.dummies || []).map(down)),
            patrols: (level.patrols || []).concat((low.patrols || []).map(p => Object.assign({}, p, { via: route(p.via), route: route(p.via.slice(0, 1)) }))),
            loot: kept(level.loot, top.place).concat((low.loot || []).map(down)),
            spots: kept(level.spots, top.place).concat((low.spots || []).map(down)),
            lights: kept(level.lights, top.light).concat((top.lights || []), (low.lights || []).map(down)),
            props: kept(level.props, top.prop).concat((top.props || []), (low.props || []).map(down)),
            landings: Object.assign({}, level.landings, landings),
            landing: (low.landing && landings[low.landing]) || level.landing
        });
        if (low.pool) out.pool = { gate: low.pool.gate, cells: low.pool.cells.map(([i, j]) => [i, j + deep(low.pool)]) };
        return out;
    },

    // What is wrong with a level of floors; [] — all right.
    check(level) {
        const bad = [], st = level.storeys, ch = (i, j) => this.char(level, i, j), walk = (c) => '.,:;=/'.includes(c);
        if (!st) return bad;
        if (level.map.length % st.rows) bad.push('строк ' + level.map.length + ', не кратно ' + st.rows);
        level.map.forEach((row, j) => {
            const k = j % st.rows;
            if ((k === 0 || k === st.rows - 1) && /[^#]/.test(row)) bad.push('край этажа не сплошной: строка ' + j);
            if (row.length !== level.map[0].length) bad.push('строка ' + j + ': длина ' + row.length);
            for (let i = 0; i < row.length; i++) {
                const up = this.over(level, j), under = 2 * j - up;
                if (row[i] === '/' && ch(i, up) !== 'o') bad.push('над ступенями ' + i + ',' + j + ' нет пустоты');
                if (row[i] === 'o' && level.map[under] && ch(i, under) === '#') bad.push('пустота ' + i + ',' + j + ' над камнем');
            }
        });
        for (const w of level.ways || []) {
            const at = w.kind + ' ' + w.i + ',' + w.j, [dx, dy] = this.DIRS[w.dir];
            if (!walk(ch(w.i, w.j)) || !walk(ch(w.ni, w.nj))) bad.push(at + ': концы не на полу');
            if (walk(ch(w.i + dx, w.j + dy))) bad.push(at + ': дорога и так есть');
            const up = Math.round((this.baseY(level, w.nj) - this.baseY(level, w.j)) / st.height);
            if (w.kind === 'drop' ? up >= 0 : up !== 1) bad.push(at + ': не на соседний этаж');
            if (w.kind === 'stair') {
                if (ch(w.i, w.j) !== '/') bad.push(at + ': клетка не ступени');
                if (w.ni !== w.i + dx || w.nj !== this.over(level, w.j + dy)) bad.push(at + ': выход не над следующей клеткой');
                if (!walk(ch(w.i - dx, w.j - dy))) bad.push(at + ': к ступеням нет подхода');
                for (const s of [1, 3]) { const [sx, sy] = this.DIRS[(w.dir + s) % 4]; if (walk(ch(w.i + sx, w.j + sy))) bad.push(at + ': сбоку пол'); }
            }
            if (w.kind === 'ladder' && (w.ni !== w.i || w.nj !== this.over(level, w.j))) bad.push(at + ': не прямо вверх');
        }
        return bad;
    }
};
