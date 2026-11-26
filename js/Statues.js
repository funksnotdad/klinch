// Statues.js — statues to turn (2026-11-26, the author's list 15), pure JS. In a quiet room of a tier three stone
// figures stand on turning plinths; a click turns one a quarter round (a world action, the grinding is heard
// STATUE_HEARD cells). On a wall of another room not far off a fresco shows the three as they should look this Moon.
// When all three look as drawn, a stone of the statues' room slides out: a niche with a chest. The Moon's dice set
// how they stand and how they should; a new Moon turns them anew. State: the traps' strings (Traps.state):
// 'statue:<id>#k' its facing, 'statues:<id>' 'off' the niche open, 'fresco:<id>' 'off' the fresco seen.

/** @satisfies {Record<string, any>} */
const Statues = {
    params() {
        const U = 'undefined';
        return {
            heard: typeof STATUE_HEARD !== U ? STATUE_HEARD : 3,
            near: typeof STATUE_FRESCO_NEAR !== U ? STATUE_FRESCO_NEAR : 20
        };
    },

    // Where they stand on this level: { id, room, cells: [[i, j]] (3), niche (a bare wall of their room), fresco (a bare
    // wall elsewhere) }. Laid after the other devices (the used walls kept).
    lay(profile, level, tier) {
        tier = tier || level.tier || 1;
        const world = Explore.build(level), used = new Set();
        for (const x of [level.shrine, level.altar].concat(level.notes || [], level.caches || [])) if (x) used.add(x.i + ',' + x.j);
        for (const g of world.gates) for (const L of (g.levers || []).concat(g.lever ? [g.lever] : [])) used.add(L.i + ',' + L.j);
        const shut = Object.fromEntries(world.gates.map(g => [g.id, !!g.open && !g.lever])), reach = Explore.reachable(world, shut);
        const loot = new Set((level.loot || []).concat(level.spots || []).map(l => l.i + ',' + l.j));
        const rooms = Object.values(world.rooms).filter(r => r.w * r.h >= 4 && ['empty', 'stash', 'fork', 'fight'].includes(r.kind) && !r.boss && !r.lair && !r.secret && !r.echo && !r.quest)
            .sort((a, b) => (b.w * b.h) - (a.w * a.h) || (a.kind === 'fight' ? 1 : 0) - (b.kind === 'fight' ? 1 : 0) || a.id.localeCompare(b.id));
        for (const r of rooms) {
            // three cells off the arches and the loot, the niche on a bare wall of the room
            const free = Vistas.cellsOf(world, r).filter(([i, j]) => reach[i + ',' + j] && (world.rows[j] || '')[i] === '.' && !used.has(i + ',' + j) && !loot.has(i + ',' + j)
                && !world.arches.some(a => a.i === i && a.j === j))
                // against a wall of its cell: the hero walks past it, not through it
                .map(([i, j]) => [i, j, Explore.DIRS.findIndex(([dx, dy]) => (world.rows[j + dy] || '')[i + dx] === '#')]).filter(c => c[2] >= 0);
            if (free.length < 3) continue;
            const cells = this.spread(free, 3);
            const niche = Devices.spot(level, world, new Set([...used, ...cells.map(([i, j]) => i + ',' + j)]), 'statue', '');
            const inRoom = this.wallIn(level, world, r, new Set([...used, ...cells.map(([i, j]) => i + ',' + j)]));
            if (!inRoom) continue;
            // the fresco: a bare wall of another room within reach, not too far on foot
            const taken = new Set([...used, ...Vistas.cellsOf(world, r).map(([i, j]) => i + ',' + j)]);
            let fresco = null;
            for (let k = 0; k < 8 && !fresco; k++) {
                const sp = Devices.spot(level, world, taken, 'fresco' + k, r.id);
                if (!sp) break;
                if (Vistas.walk(world, shut, sp.i, sp.j, cells[0][0], cells[0][1]) <= this.params().near) fresco = sp;
                else for (const [i, j] of Vistas.cellsOf(world, world.rooms[sp.room])) taken.add(i + ',' + j);
            }
            if (!fresco) continue;
            void niche;
            const id = 'statues' + tier, source = 't' + tier + '_statue_niche';
            if (typeof SORTIE_SOURCES !== 'undefined') SORTIE_SOURCES[source] = { name: 'Ниша за статуями', look: 'chest', w: 6, h: 4, item: 'niche', items: [{ id: 'silver_pouch', coins: 10 + 8 * tier }, { id: 'bandage' }] };
            return Object.assign({}, level, { statues: { id, room: r.id, cells, niche: Object.assign({ source }, inRoom), fresco } });
        }
        return level;
    },

    // n cells of a list as far from each other as can be (the first, then the farthest from those taken).
    spread(list, n) {
        const out = [list[0]];
        while (out.length < n) {
            let best = null, d = -1;
            for (const c of list) {
                if (out.includes(c)) continue;
                const m = Math.min(...out.map(o => Math.abs(o[0] - c[0]) + Math.abs(o[1] - c[1])));
                if (m > d) { d = m; best = c; }
            }
            out.push(best);
        }
        return out;
    },

    // A bare wall of the room itself for the niche: { i, j, dir, u }.
    wallIn(level, world, r, used) {
        for (const [i, j] of Vistas.cellsOf(world, r)) {
            if (used.has(i + ',' + j) || (world.rows[j] || '')[i] !== '.') continue;
            for (let dir = 0; dir < 4; dir++) {
                const u = Devices.bare(level, world, i, j, dir, 0.12);
                if (u != null && Math.abs(u) <= 84) return { i, j, dir, u };
            }
        }
        return null;
    },

    // This Moon: how each stands at first and how the fresco wants it (never all three right at first).
    start(profile, st, k) { return Math.floor(Sortie.roll(profile, st.id + '_s' + k, 91) * 4); },

    goal(profile, st, k) {
        const g = Math.floor(Sortie.roll(profile, st.id + '_g' + k, 92) * 4);
        return k === 0 && g === this.start(profile, st, 0) ? (g + 2) % 4 : g;
    },

    facing(profile, st, k) {
        const v = Traps.state(profile, 'statue:' + st.id + '#' + k);
        return v === '' ? this.start(profile, st, k) : Number(v);
    },

    solved(profile, st) { return !!st && Traps.state(profile, 'statues:' + st.id) === 'off'; },

    right(profile, st) { return [0, 1, 2].every(k => this.facing(profile, st, k) === this.goal(profile, st, k)); },

    // The niche's chest (as Devices.niche).
    niche(st) {
        const n = st.niche, [lx, ly] = Explore.DIRS[n.dir];
        return { source: n.source, look: 'chest', i: n.i, j: n.j, dx: lx * 0.3, dy: ly * 0.3, facing: (n.dir + 2) % 4, room: st.room };
    },

    // The hero turns statue k a quarter round, standing by it (its cell or a neighbour): { ev, opened, why }.
    turn(profile, world, s, st, k) {
        const out = { ev: [], opened: false, why: '' }, [i, j] = st.cells[k];
        if (this.solved(profile, st)) return Object.assign(out, { why: 'ниша уже открыта, статуи стоят как надо' });
        if (Math.abs(s.i - i) + Math.abs(s.j - j) > 1) return Object.assign(out, { why: 'подойдите ближе' });
        if (Explore.hostile(world, s, st.room)) return Object.assign(out, { why: 'сначала враг' });
        Traps.set(profile, 'statue:' + st.id + '#' + k, String((this.facing(profile, st, k) + 1) % 4));
        const before = s.pressure, ev = out.ev;
        s.actions++;
        ev.push({ type: 'statue', k, facing: this.facing(profile, st, k) });
        if (this.right(profile, st)) { Traps.set(profile, 'statues:' + st.id, 'off'); out.opened = true; ev.push({ type: 'statuesOpen' }); }
        Explore.afterAction(world, s, ev, before);
        Explore.alarm(world, s, i, j, this.params().heard, ev);
        Explore.patrolTurn(world, s, ev);
        Explore.patrolContact(world, s, ev);
        return out;
    },

    // The sides of the world (the map's north is up) and what each of the three holds.
    SIDES: ['на север', 'на восток', 'на юг', 'на запад'],
    MARKS: ['с рыбой', 'с колоколом', 'с ключом'],

    // The fresco's words: whom it draws looking where.
    hint(profile, st) { return [0, 1, 2].map(k => this.MARKS[k] + ' ' + this.SIDES[this.goal(profile, st, k)]).join(', '); }
};
