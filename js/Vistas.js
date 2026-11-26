// Vistas.js — what is seen before it is reached (2026-11-26, the author's list 2 and 3), pure JS.
// The LANDMARK of a tier is one hall the art guide names (Lore vizualnyy-gid-yarusov.md): its own look and a strong
// light of its colour (Vistas3D), a sound of its own heard VISTA_HEAR cells off, louder nearer. Once the hero has it in
// sight (VISTA_SEE cells along open cells) it is on his map, and while he hears it the room plate tells where it is:
// "Весы Весовой: впереди слева". The deep tiers keep their halls in thick rock, so a hall gets windows only where
// the rock to a passage beside it is thin.
// A WINDOW: one to VISTA_WALL_MAX cells of rock between two floors dug out and barred on both ends ('!' in the map):
// no floor for anybody, the eye goes through (Cull3D counts every cell but rock open).
// A GLIMPSE: a rich chest with a candle by it behind a window (up to VISTA_GLIMPSE_WALL cells: a vent), and the way to
// it on foot from the other side of the window at least VISTA_GLIMPSE_WALK cells: seen now, reached later.
// Laid the same for a layout every Moon.

/** @satisfies {Record<string, any>} */
const Vistas = {
    WINDOW: '!',

    params() {
        const U = 'undefined';
        return {
            windows: typeof VISTA_LANDMARK_WINDOWS !== U ? VISTA_LANDMARK_WINDOWS : 3,
            thick: typeof VISTA_WALL_MAX !== U ? VISTA_WALL_MAX : 3,
            glimpses: typeof VISTA_GLIMPSES !== U ? VISTA_GLIMPSES : 2,
            glimpseThick: typeof VISTA_GLIMPSE_WALL !== U ? VISTA_GLIMPSE_WALL : 4,
            walk: typeof VISTA_GLIMPSE_WALK !== U ? VISTA_GLIMPSE_WALK : 15,
            see: typeof VISTA_SEE !== U ? VISTA_SEE : 6,
            hear: typeof VISTA_HEAR !== U ? VISTA_HEAR : 14
        };
    },

    // The landmark of each tier: the halls the art guide names (the first found), its look, name and light.
    LANDMARKS: {
        1: { names: ['Камера под площадью'], kind: 'well', name: 'Колодец под площадью', color: 0x9fb0c4 },
        2: { names: ['Обвал Церкви Ключа'], kind: 'shaft', name: 'Столб света из разлома', color: 0xb8c8d8 },
        3: { names: ['Колоннада у провала', 'Колоннада'], kind: 'candles', name: 'Свечи на воде', color: 0xe8b060 },
        4: { names: ['Весовая'], kind: 'scales', name: 'Весы Весовой', color: 0xd9a050 },
        5: { names: ['Дверь Голода'], kind: 'door', name: 'Багряный канал', color: 0xc0302a }
    },

    // Rooms a glimpse's chest never stands in: the way on, the masters, the story.
    NOT_HERE: ['exit', 'up', 'stairs', 'door', 'rest', 'fork'],

    // The level with its windows: { map + '!', windows, landmark, glimpses, loot + chests, lights + the landmark's }.
    lay(profile, level, tier) {
        tier = tier || level.tier || 1;
        const P = this.params(), cell = level.cell || 800;
        const out = Object.assign({}, level, { map: level.map.slice(), loot: (level.loot || []).slice(), lights: (level.lights || []).slice(), props: (level.props || []).slice() });
        const world = Explore.build(out), busy = this.busy(out, world);
        /** @type {any[]} */
        const windows = [];
        /** @type {Set<string>} rock kept for a window dug, and the rock beside it */
        const taken = new Set();
        const L = this.LANDMARKS[tier];
        const room = L ? L.names.map(n => Object.values(world.rooms).find(r => r.name === n)).find(Boolean) : null;
        if (room) {
            const list = this.spread(this.openings(out, world, this.cellsOf(world, room), busy, P.thick), P.windows);
            for (const o of list) windows.push(this.carve(out, o, taken, 'landmark'));
            const c = this.middle(room);
            out.landmark = { room: room.id, i: c.i, j: c.j, ri: room.i, rj: room.j, w: room.w, h: room.h, kind: L.kind, name: L.name, tier };
            const off = (n) => (n % 2 ? 0 : 0.5 * cell);
            if (L.kind !== 'well') out.lights.push({ i: c.i, j: c.j, dx: off(room.w), dy: off(room.h), h: 330, scale: 2.4, color: L.color, bare: true });
        }
        // the glimpses: a chest by a window of a quiet cell, far on foot from the window's other side
        const shut = Object.fromEntries(world.gates.map(g => [g.id, !!g.open && !g.lever])), reach = Explore.reachable(world, shut);
        const used = new Set((out.loot || []).concat(out.spots || []).map(l => l.i + ',' + l.j));
        const quiet = [];
        for (let j = 0; j < world.h; j++) for (let i = 0; i < world.w; i++) {
            const r = world.rooms[world.roomAt[j][i]];
            if (!reach[i + ',' + j] || used.has(i + ',' + j)) continue;
            if (r && (this.NOT_HERE.includes(r.kind) || r.boss || r.lair || r.secret || r.echo || r.quest || (out.landmark && r.id === out.landmark.room))) continue;
            quiet.push([i, j]);
        }
        const cand = [];
        for (const o of this.openings(out, world, quiet, busy, P.glimpseThick)) {
            if (!reach[o.ai + ',' + o.aj] || o.cells.some(([i, j]) => taken.has(i + ',' + j))) continue;
            const walk = this.walk(world, shut, o.ai, o.aj, o.i, o.j);
            if (walk >= P.walk && walk < Infinity) cand.push(Object.assign({ walk }, o));
        }
        // the shorter vent first (the chest is better seen), then the longer walk
        cand.sort((a, b) => a.cells.length - b.cells.length || b.walk - a.walk || a.j - b.j || a.i - b.i || a.dir - b.dir);
        const glimpses = [];
        for (const o of cand) {
            if (glimpses.length >= P.glimpses) break;
            if (o.cells.some(([i, j]) => taken.has(i + ',' + j)) || glimpses.some(x => Math.abs(x.i - o.i) + Math.abs(x.j - o.j) < 8)) continue;
            windows.push(this.carve(out, o, taken, 'glimpse'));
            const [dx, dy] = Explore.DIRS[o.dir], [sx, sy] = Explore.DIRS[(o.dir + 1) % 4], source = 't' + tier + '_glimpse_' + glimpses.length;
            if (typeof SORTIE_SOURCES !== 'undefined') SORTIE_SOURCES[source] = { type: 'rich_chest', sure: true, name: 'Сундук за решёткой' };
            // right across the vent's mouth, its lid to the bars
            out.loot.push({ source, look: 'chest', i: o.i, j: o.j, dx: dx * 0.12, dy: dy * 0.12, facing: o.dir, room: world.roomAt[o.j][o.i] || '' });
            // a candle on the floor between it and the bars: the chest is seen from the far side
            const cx = (dx * 0.4 + sx * 0.1) * cell, cy = (dy * 0.4 + sy * 0.1) * cell;
            out.lights.push({ i: o.i, j: o.j, dx: cx, dy: cy, h: 50, scale: 1.8, stand: { i: o.i, j: o.j, dx: cx, dy: cy, h: 2 } });
            glimpses.push({ source, i: o.i, j: o.j, ai: o.ai, aj: o.aj, walk: o.walk, room: world.roomAt[o.j][o.i] || '' });
        }
        // nothing stands in a window's mouth
        const mouth = new Set(windows.flatMap(w => [w.i + ',' + w.j + ':' + w.dir, w.ai + ',' + w.aj + ':' + ((w.dir + 2) % 4)]));
        out.props = out.props.filter(p => !this.faces(p.i, p.j, p.dx || 0, p.dy || 0, 0.2, 0.3).some(f => mouth.has(f)));
        out.lights = out.lights.map(l => (this.faces(l.i, l.j, l.dx || 0, l.dy || 0, cell * 0.2, cell * 0.3).some(f => mouth.has(f)) ? this.aside(l, cell) : l));
        out.windows = windows;
        out.glimpses = glimpses;
        return out;
    },

    // The floor cells of a room.
    cellsOf(world, r) {
        const out = [];
        for (let j = r.j; j < r.j + r.h; j++) for (let i = r.i; i < r.i + r.w; i++) if (Explore.isFloor(world, i, j)) out.push([i, j]);
        return out;
    },

    // The middle cell of a room (the upper left one of the middle four of an even one).
    middle(r) {
        return { i: r.i + Math.floor((r.w - 1) / 2), j: r.j + Math.floor((r.h - 1) / 2) };
    },

    // The wall faces a thing off a cell's middle (dx, dy: px or a share of the cell) stands against; lateral — how far
    // along the wall it may be and still be in a window's mouth (none: any).
    faces(i, j, dx, dy, k, lateral) {
        const out = [];
        if (Math.abs(dy) > k && (lateral == null || Math.abs(dx) < lateral)) out.push(i + ',' + j + ':' + (dy < 0 ? 0 : 2));
        if (Math.abs(dx) > k && (lateral == null || Math.abs(dy) < lateral)) out.push(i + ',' + j + ':' + (dx > 0 ? 1 : 3));
        return out;
    },

    // A light that hung where a window is dug: along the wall, out of its mouth.
    aside(l, cell) {
        const vert = Math.abs(l.dy || 0) > Math.abs(l.dx || 0);
        return Object.assign({}, l, vert ? { dx: cell * 0.32 } : { dy: cell * 0.32 });
    },

    // What may not be dug away: a lever's, a container's face, a way between floors, a flooded cell: 'i,j:dir', 'i,j'.
    busy(level, world) {
        const out = new Set();
        for (const p of (level.spots || []).concat(level.loot || [])) for (const f of this.faces(p.i, p.j, p.dx || 0, p.dy || 0, 0.2)) out.add(f);
        for (const g of world.gates) for (const L of (g.levers || []).concat(g.lever ? [g.lever] : [])) out.add(L.i + ',' + L.j + ':' + L.dir);
        for (const k of Object.keys(world.links)) { out.add(k); out.add(k.split(':')[0]); }
        for (const id of Object.keys(level.flood || {})) for (const [i, j] of level.flood[id].cells) out.add(i + ',' + j);
        return out;
    },

    // Where a window could be dug from these cells: { i, j (the cell), dir (toward the window), cells (rock dug),
    // ai, aj (the floor on the other side), far (the room there, '' a passage) }.
    openings(level, world, cells, busy, thick) {
        const out = [], ch = (i, j) => (world.rows[j] || '')[i] || '#', st = level.storeys;
        const layer = (j) => (st ? Math.floor(j / st.rows) : 0), plain = (c) => '.,:;'.includes(c);
        for (const [i, j] of cells) {
            if (!plain(ch(i, j)) || busy.has(i + ',' + j)) continue;
            const here = world.roomAt[j][i];
            for (let dir = 0; dir < 4; dir++) {
                const [dx, dy] = Explore.DIRS[dir], [sx, sy] = Explore.DIRS[(dir + 1) % 4], dug = [];
                let k = 1;
                for (; k <= thick + 1; k++) {
                    const ci = i + dx * k, cj = j + dy * k;
                    if (ch(ci, cj) !== '#' || !world.roomAt[cj] || world.roomAt[cj][ci] || layer(cj) !== layer(j)) break;
                    dug.push([ci, cj]);
                }
                if (!dug.length || dug.length > thick) continue;
                const ai = i + dx * k, aj = j + dy * k;
                if (!world.roomAt[aj] || layer(aj) !== layer(j) || !plain(ch(ai, aj)) || busy.has(ai + ',' + aj)) continue;
                if (here && world.roomAt[aj][ai] === here) continue;
                if (busy.has(i + ',' + j + ':' + dir) || busy.has(ai + ',' + aj + ':' + ((dir + 2) % 4))) continue;
                // the dug cells have rock on both sides: a window, not a crossing
                if (dug.some(([ci, cj]) => ch(ci + sx, cj + sy) !== '#' || ch(ci - sx, cj - sy) !== '#')) continue;
                out.push({ i, j, dir, cells: dug, ai, aj, room: here, far: world.roomAt[aj][ai] || '' });
            }
        }
        return out;
    },

    // Up to n windows of a hall, one a side first, never two side by side or to one cell.
    spread(list, n) {
        const out = [], key = (o) => o.cells.map(([i, j]) => i + ',' + j);
        const free = (o) => out.every(x => Math.abs(x.i - o.i) + Math.abs(x.j - o.j) >= 2 && !key(x).some(c => key(o).includes(c)) && !(x.ai === o.ai && x.aj === o.aj));
        const sorted = list.slice().sort((a, b) => a.cells.length - b.cells.length || (a.far ? 1 : 0) - (b.far ? 1 : 0) || a.j - b.j || a.i - b.i || a.dir - b.dir);
        for (let pass = 0; pass < 2 && out.length < n; pass++) {
            for (const o of sorted) {
                if (out.length >= n) break;
                if (pass === 0 && out.some(x => x.dir === o.dir)) continue;
                if (!out.includes(o) && free(o)) out.push(o);
            }
        }
        return out;
    },

    // Dig a window: its cells become '!'; the rock beside it is kept from another window.
    carve(level, o, taken, kind) {
        const [sx, sy] = Explore.DIRS[(o.dir + 1) % 4];
        for (const [i, j] of o.cells) {
            level.map[j] = level.map[j].slice(0, i) + this.WINDOW + level.map[j].slice(i + 1);
            for (const s of [-1, 0, 1]) taken.add((i + sx * s) + ',' + (j + sy * s));
        }
        return { kind, i: o.i, j: o.j, dir: o.dir, cells: o.cells.map(c => c.slice()), ai: o.ai, aj: o.aj };
    },

    // Cells on foot between two cells with these seams (Infinity: no way).
    walk(world, gates, i0, j0, i1, j1) {
        const goal = i1 + ',' + j1, dist = { [i0 + ',' + j0]: 0 }, q = [[i0, j0]];
        for (let h = 0; h < q.length; h++) {
            const [i, j] = q[h], d = dist[i + ',' + j];
            if (i + ',' + j === goal) return d;
            for (const [ni, nj] of Explore.near(world, i, j, false)) {
                const k = ni + ',' + nj;
                if (k in dist || !Explore.isFloor(world, ni, nj)) continue;
                const g = Explore.gate(world, i, j, ni, nj);
                if (g && !gates[g.id]) continue;
                dist[k] = d + 1;
                q.push([ni, nj]);
            }
        }
        return Infinity;
    },

    // --- Play -------------------------------------------------------------------------------------------

    isWindow(world, i, j) { return (world.rows[j] || '')[i] === this.WINDOW; },

    // Is there a line of open cells (anything but rock: a window, the void too) from one cell to another on one floor?
    sightLine(world, i0, j0, i1, j1) {
        const st = world.storeys;
        if (st && Math.floor(j0 / st.rows) !== Math.floor(j1 / st.rows)) return false;
        const n = Math.ceil(Math.max(Math.abs(i1 - i0), Math.abs(j1 - j0)) * 3);
        for (let k = 1; k < n; k++) {
            const x = Math.floor(i0 + 0.5 + (i1 - i0) * k / n), y = Math.floor(j0 + 0.5 + (j1 - j0) * k / n), c = (world.rows[y] || '')[x];
            if (c === undefined || c === '#' || c === ' ') return false;
        }
        return true;
    },

    // The hall's cells the hero may see from where he stands (in it, or within VISTA_SEE along open cells).
    sees(world, level, s) {
        const L = level.landmark;
        if (!L) return false;
        if (s.room === L.room) return true;
        const P = this.params();
        for (let j = L.rj; j < L.rj + L.h; j++) for (let i = L.ri; i < L.ri + L.w; i++) {
            if (Math.max(Math.abs(i - s.i), Math.abs(j - s.j)) <= P.see && this.sightLine(world, s.i, s.j, i, j)) return true;
        }
        return false;
    },

    // How far the landmark is in cells (straight, on the plan; another floor counts its rows apart).
    far(world, level, s) {
        const L = level.landmark, st = world.storeys;
        if (!L) return Infinity;
        const fold = (j) => (st ? j % st.rows : j), lay = (j) => (st ? Math.floor(j / st.rows) : 0);
        return Math.hypot(L.i - s.i, fold(L.j) - fold(s.j)) + 6 * Math.abs(lay(L.j) - lay(s.j));
    },

    // The line on the room plate: where the landmark is from the hero's eyes, once seen and while it is heard.
    line(world, level, s) {
        const L = level.landmark;
        if (!L || !s.seen['vista:' + L.room] || s.room === L.room || this.far(world, level, s) > this.params().hear) return '';
        const st = world.storeys, fold = (j) => (st ? j % st.rows : j), lay = (j) => (st ? Math.floor(j / st.rows) : 0);
        const dx = L.i - s.i, dy = fold(L.j) - fold(s.j), [fx, fy] = Explore.DIRS[s.facing];
        const a = Math.atan2(dx * -fy + dy * fx, dx * fx + dy * fy) * 180 / Math.PI;
        const names = ['впереди', 'впереди справа', 'справа', 'сзади справа', 'сзади', 'сзади слева', 'слева', 'впереди слева'];
        const floors = lay(L.j) - lay(s.j), down = st && st.down ? -1 : 1;
        return L.name + ': ' + names[(Math.round(a / 45) + 8) % 8] + (floors * down > 0 ? ', выше' : floors * down < 0 ? ', ниже' : '');
    },

    // The map's mark of the landmark, once seen.
    mark(level, s) {
        const L = level.landmark;
        return L && s.seen && s.seen['vista:' + L.room] ? { i: L.i, j: L.j, text: L.name } : null;
    },

    // The beacon's loudness 0..1 at the hero's place: full by the hall, nothing VISTA_HEAR cells off.
    loud(world, level, s) {
        const d = this.far(world, level, s), H = this.params().hear;
        return d >= H ? 0 : Math.min(1, (H - d) / (H - 2));
    }
};
