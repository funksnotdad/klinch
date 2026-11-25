// LevelEdits.js — the hand edits of the levels, laid over the generated ones. The levels of the tiers
// are written by tools (LevelsTier1.js, LevelsDeep.js — GENERATED, a new run would wipe a change made
// there); whatever is done by hand in the level editor (/_utils/levels/) is kept apart, in
// LevelEditsData.js (LEVEL_EDITS by tier number), and laid over the level when the game loads.
// Both layouts of a tier (A and B) take the same edits: a cellar is dressed once.
// Dressing:
//   del      — keys of generated props removed;          lightDel — the same for lights;
//   mod      — { key: record } generated props moved or changed (the record stands in for the old one);
//   add      — new props, placed only where their cell is a floor of the layout.
// Structure (2026-11-25):
//   cells    — { 'i,j': '#' | '.' | ',' | ':' | ';' } walls and floors (a hall, the collectors, a crawl);
//   rooms    — { id: { vault, inset: { n, e, s, w } } } a room's vault height, its walls pulled in (cm);
//   loot, spots — { source: { i, j, dx, dy, facing, a } } chests and the spots of barrels and crates (a — degrees
//              turned off the facing);
//   gates    — { id: { lever: { i, j, dir, hidden, u, y } } } a bridge's lever, a grate's hidden button (u — px along
//              its wall off the middle, y — px higher or lower);
//   doors    — { 'i,j>ci,cj': 'door' | 'secret' | 'none' } what stands in a doorway;
//   dummies  — { room id: { i, j, facing } } the guards of the rooms.
// A prop's key is what it stands like in the generated list (kind, cell, offset, facing; a repeat gets
// a number): the generator run again keeps the edits that still find their prop.
// A hand-placed prop has more freedom than the generated ones: a — degrees of yaw added to the
// facing r, s — scale, y — px above the floor; kind 'model' — a .glb or .fbx of assets (src).

/** @satisfies {Record<string, any>} */
const LevelEdits = {
    key(p) {
        return p.t + '@' + p.i + ',' + p.j + ':' + (p.dx || 0) + ',' + (p.dy || 0) + ':' + (p.r || 0);
    },

    lightKey(l) {
        return 'L@' + l.i + ',' + l.j + ':' + (l.dx || 0) + ',' + (l.dy || 0) + ':' + (l.h == null ? '' : l.h);
    },

    // Keys of a list in order: the second and the next of a same key get '#2', '#3'…
    keysOf(list, fn) {
        const n = new Map();
        return (list || []).map((x) => {
            const k = fn.call(this, x), c = (n.get(k) || 0) + 1;
            n.set(k, c);
            return c > 1 ? k + '#' + c : k;
        });
    },

    isFloor(level, i, j) {
        const row = level.map[j];
        return !!row && row[i] != null && row[i] !== '#' && row[i] !== ' ' && row[i] !== 'o';      // 'o' — the void between floors
    },

    // Walls, rooms, chests, levers, doors, guards: a copy of the level with them (none — the level itself).
    applyStruct(level, ed) {
        if (!ed) return level;
        const out = Object.assign({}, level);
        if (ed.cells && Object.keys(ed.cells).length) {
            const rows = level.map.map(r => r.split(''));
            for (const k of Object.keys(ed.cells)) {
                const [i, j] = k.split(',').map(Number);
                if (rows[j] && rows[j][i] !== undefined) rows[j][i] = ed.cells[k];
            }
            out.map = rows.map(r => r.join(''));
        }
        if (ed.rooms && Object.keys(ed.rooms).length) out.rooms = (level.rooms || []).map(r => (ed.rooms[r.id] ? Object.assign({}, r, ed.rooms[r.id]) : r));
        const placed = (list, m) => (m && Object.keys(m).length ? (list || []).map(x => (m[x.source] ? Object.assign({}, x, m[x.source]) : x)) : list);
        out.loot = placed(level.loot, ed.loot);
        out.spots = placed(level.spots, ed.spots);
        if (ed.gates && Object.keys(ed.gates).length) out.gates = (level.gates || []).map(g => (ed.gates[g.id] ? Object.assign({}, g, ed.gates[g.id], g.lever && ed.gates[g.id].lever ? { lever: Object.assign({}, g.lever, ed.gates[g.id].lever) } : {}) : g));
        if (ed.doors && Object.keys(ed.doors).length) {
            const door = new Set(level.doorsAt || []), secret = new Set(level.secretAt || []);
            for (const k of Object.keys(ed.doors)) {
                door.delete(k);
                secret.delete(k);
                if (ed.doors[k] === 'door') door.add(k);
                if (ed.doors[k] === 'secret') secret.add(k);
            }
            out.doorsAt = [...door];
            out.secretAt = [...secret];
        }
        if (ed.dummies && Object.keys(ed.dummies).length) out.dummies = (level.dummies || []).map(d => (d.room && ed.dummies[d.room] ? Object.assign({}, d, ed.dummies[d.room]) : d));
        return out;
    },

    // The level with the edits of its tier laid over it (a copy; none — the level itself).
    apply(level, ed) {
        if (!ed) return level;
        const base = this.applyStruct(level, ed);
        const del = new Set(ed.del || []), mod = ed.mod || {}, lightDel = new Set(ed.lightDel || []), lightMod = ed.lightMod || {};
        const props = [], keys = this.keysOf(level.props, this.key);
        (level.props || []).forEach((p, k) => {
            if (!del.has(keys[k]) && this.isFloor(base, p.i, p.j)) props.push(mod[keys[k]] ? Object.assign({}, mod[keys[k]]) : p);
        });
        for (const p of ed.add || []) if (this.isFloor(base, p.i, p.j)) props.push(Object.assign({}, p));
        const lights = [], lightKeys = this.keysOf(level.lights, this.lightKey);
        (level.lights || []).forEach((l, k) => {
            if (!lightDel.has(lightKeys[k]) && this.isFloor(base, l.i, l.j)) lights.push(lightMod[lightKeys[k]] ? Object.assign({}, lightMod[lightKeys[k]]) : l);
        });
        for (const l of ed.lightAdd || []) if (this.isFloor(base, l.i, l.j)) lights.push(Object.assign({}, l));
        return Object.assign({}, base, { props, lights });
    },

    // What a hand-changed map must keep: every floor cell leads to the entrance once the levers are pulled,
    // every lever can be reached, and what stands in a cell stands on a floor. Words, [] — all right.
    check(level) {
        const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]], key = (i, j) => i + ',' + j, bad = [];
        const floor = (i, j) => this.isFloor(level, i, j), links = level.ways && typeof Storeys !== 'undefined' ? Storeys.links(level) : {};
        if (!level.start || !floor(level.start.i, level.start.j)) return ['вход в ярус стоит в стене'];
        const gates = (level.gates || []).filter(g => g.ni != null), levers = gates.filter(g => g.lever), seams = gates.filter(g => !g.lever && !g.kind);
        let least = Infinity;
        // the pair of seams in both its states (one open, the other shut, and the other way round)
        for (const flip of seams.length ? [false, true] : [false]) {
            const open = new Set();
            let seen = new Set();
            for (let pass = 0; pass <= levers.length + 1; pass++) {
                const shut = new Set(), wall = (g) => { shut.add(key(g.i, g.j) + '>' + key(g.ni, g.nj)); shut.add(key(g.ni, g.nj) + '>' + key(g.i, g.j)); };
                for (const g of levers) if (!open.has(g.id)) wall(g);
                for (const g of seams) if (!!g.open === flip) wall(g);
                seen = new Set([key(level.start.i, level.start.j)]);
                const q = [[level.start.i, level.start.j]];
                while (q.length) {
                    const [i, j] = q.shift();
                    for (let dir = 0; dir < 4; dir++) {
                        const way = links[i + ',' + j + ':' + dir];
                        if (way && way.oneWay) continue;
                        const ni = way ? way.ni : i + DIRS[dir][0], nj = way ? way.nj : j + DIRS[dir][1], k = key(ni, nj);
                        if (seen.has(k) || !floor(ni, nj) || shut.has(key(i, j) + '>' + k)) continue;
                        seen.add(k);
                        q.push([ni, nj]);
                    }
                }
                const more = levers.filter(g => !open.has(g.id) && seen.has(key(g.lever.i, g.lever.j)));
                if (!more.length) break;
                for (const g of more) open.add(g.id);
            }
            for (const g of levers) if (!open.has(g.id)) bad.push('рычаг или кнопку ' + g.id + ' не достать');
            least = Math.min(least, seen.size);
        }
        let total = 0;
        for (let j = 0; j < level.map.length; j++) for (let i = 0; i < level.map[j].length; i++) if (floor(i, j)) total++;
        if (least < total) bad.push('от входа не дойти до ' + (total - least) + ' клеток из ' + total);
        for (const l of (level.loot || []).concat(level.spots || [])) if (!floor(l.i, l.j)) bad.push('вещь ' + l.source + ' стоит в стене');
        for (const d of level.dummies || []) if (!floor(d.i, d.j)) bad.push('враг в стене: ' + (d.room || d.kind));
        for (const p of level.patrols || []) for (const [i, j] of p.via || p.route || []) if (!floor(i, j)) { bad.push('путь ходока ' + p.id + ' идёт через стену'); break; }
        return [...new Set(bad)];
    },

    // Every tier of the registry (LEVEL_TIERS) with its edits.
    install(tiers, edits) {
        for (const n of Object.keys(tiers)) {
            const ed = edits && edits[n];
            if (!ed) continue;
            tiers[n].A = this.apply(tiers[n].A, ed);
            tiers[n].B = this.apply(tiers[n].B, ed);
        }
    }
};

// The level editor lays the edits itself (it needs the generated level as it was).
if (typeof LEVEL_TIERS !== 'undefined' && typeof LEVEL_EDITS !== 'undefined' && !(typeof window !== 'undefined' && window['LEVELS_EDITOR'])) LevelEdits.install(LEVEL_TIERS, LEVEL_EDITS);
