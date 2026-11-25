// Traps.js — the traps of the Vault (2026-11-25, the author's list 18), pure JS: no Babylon, no DOM. Nothing hides
// them but the player's haste: each has its sign in the cell (Traps3D) — a slab that stands a little out of the
// floor, a cord across the way and a hole in the wall, a cord and a bell, rotten boards. Who saw it clicks on it
// from the cell before it and makes it safe (a world action, no dice); who did not, steps on it.
//   spikes — out of the slab into the legs; bolt — the cord looses it into the body: a blow like any other, d20 +
//            atk against the armor class of that place (Brawl's), the damage dice by the tier; it can kill;
//   bell   — no damage: Чутьё +1, the enemies near come to the sound;
//   rot    — where there is a floor below: the boards give way, the hero is down there; made safe it is only a hole
//            (forward into it — a jump), and a way down.
// Where they lie this Moon is the Moon's dice (of); profile.traps { id: 'sprung' | 'off' } — what came of them, a
// new Moon forgets it. The enemies live here: they step over them.

/** By tier: how many, the bonus to hit, the damage dice, the cells a bell is heard. @type {Record<number, { n: number, atk: number, spikes: string, bolt: string, bell: number }>} */
const TRAP_TIERS = {
    1: { n: 8, atk: 6, spikes: '2d4', bolt: '1d8+1', bell: 10 },
    2: { n: 9, atk: 6, spikes: '2d6', bolt: '1d10+3', bell: 12 },
    3: { n: 11, atk: 7, spikes: '3d6', bolt: '2d8+2', bell: 12 },
    4: { n: 12, atk: 7, spikes: '3d8', bolt: '2d10+3', bell: 14 },
    5: { n: 14, atk: 8, spikes: '4d8', bolt: '3d10', bell: 14 }
};

/** A fall with a floor that gave way. */
const TRAP_FALL = '1d6+1';

/** @satisfies {Record<string, any>} */
const Traps = {
    KINDS: { spikes: 'Шипы', bolt: 'Самострел', bell: 'Колокольчик', rot: 'Гнилой пол' },
    PLACE: { spikes: 'legs', bolt: 'body' },
    /** things a trap may lie among: they do not stand in the way */
    FLAT: ['boards', 'beam', 'timber_arch', 'rib', 'frame', 'mud', 'puddle', 'straw', 'leaves', 'chalk', 'flour_trail', 'skyhole', 'vines', 'roots', 'lantern_hang', 'sconce', 'bay', 'shaft', 'lantern_wall', 'scratches', 'post'],

    params(tier) { return TRAP_TIERS[tier] || TRAP_TIERS[1]; },

    state(profile, id) { return (profile.traps || {})[id] || ''; },

    set(profile, id, state) { (profile.traps || (profile.traps = {}))[id] = state; },

    // The armed trap of a cell, or null.
    at(profile, traps, i, j) {
        const t = (traps || []).find(x => x.i === i && x.j === j);
        return t && !this.state(profile, t.id) ? t : null;
    },

    // The way through a cell by its neighbours: { n: how many ways, axis: 'x' | 'y' | '' — straight }.
    way(world, i, j) {
        const open = Explore.DIRS.map(([dx, dy]) => Explore.isFloor(world, i + dx, j + dy));
        const n = open.filter(Boolean).length;
        return { n, axis: n === 2 && open[0] && open[2] ? 'y' : n === 2 && open[1] && open[3] ? 'x' : '' };
    },

    // The cells no trap may lie in: ways in and out and their neighbours, levers, gates, stairs, what stands there.
    taken(level, world) {
        const out = new Set(), key = (i, j) => i + ',' + j;
        const around = (i, j, r) => { for (let y = j - r; y <= j + r; y++) for (let x = i - r; x <= i + r; x++) if (Math.abs(x - i) + Math.abs(y - j) <= r) out.add(key(x, y)); };
        around(level.start.i, level.start.j, 2);
        if (level.landing) around(level.landing.i, level.landing.j, 2);
        for (const r of level.rooms || []) {
            const quiet = ['exit', 'up', 'stairs', 'rest', 'door'].includes(r.kind) || r.boss || r.lair;
            if (quiet) for (let j = r.j - 1; j <= r.j + r.h; j++) for (let i = r.i - 1; i <= r.i + r.w; i++) out.add(key(i, j));
        }
        for (const g of world.gates) { out.add(key(g.i, g.j)); out.add(key(g.ni, g.nj)); if (g.lever) out.add(key(g.lever.i, g.lever.j)); }
        for (const a of world.arches) if (a.door || a.secret) { out.add(key(a.i, a.j)); out.add(key(a.ci, a.cj)); }
        for (const k of Object.keys(world.links)) { const l = world.links[k]; out.add(k.split(':')[0]); out.add(key(l.ni, l.nj)); }
        for (const f of level.fires || []) out.add(key(f.i, f.j));
        for (const d of level.dummies || []) out.add(key(d.i, d.j));
        for (const p of (level.props || []).filter(x => !this.FLAT.includes(x.t)).concat(level.loot || [], level.spots || [])) if (Math.abs(p.dx || 0) < 0.26 && Math.abs(p.dy || 0) < 0.26) out.add(key(p.i, p.j));
        return out;
    },

    // Where a floor may give way: a floor below that the hero can walk out of, and the floor here holds together
    // without this cell (nothing is cut off).
    canRot(level, world, i, j) {
        const st = level.storeys;
        if (!st || !st.down || j >= st.rows) return false;
        const nj = j + st.rows;
        if (!['.', ','].includes((world.rows[nj] || '')[i])) return false;
        const gates = Object.fromEntries(world.gates.map(g => [g.id, !!g.open])), now = Explore.reachable(world, gates);
        if (!now[Explore.key(i, nj)] || !now[Explore.key(i, j)]) return false;
        const rows = world.rows;
        world.rows = rows.slice();
        world.rows[j] = rows[j].slice(0, i) + 'o' + rows[j].slice(i + 1);
        const left = Explore.reachable(world, gates), all = Object.keys(Explore.reachableAll(world, gates)).length;
        world.rows = rows;
        return Object.keys(left).length === Object.keys(now).length - 1 && all === Object.keys(Explore.reachableAll(world, gates)).length - 1;
    },

    // Is there a light by the cell (the sign must be seen): one within `reach` cells of its middle, on its floor.
    litBy(level, reach) {
        const cell = level.cell || 800, rows = level.storeys ? level.storeys.rows : 1e9;
        const lights = (level.lights || []).filter(l => !l.off && (l.scale == null || l.scale > 0.3)).map(l => [l.i * cell + cell / 2 + (l.dx || 0), l.j * cell + cell / 2 + (l.dy || 0), Math.floor(l.j / rows)]);
        return (i, j) => lights.some(([x, y, f]) => f === Math.floor(j / rows) && Math.hypot(x - (i + 0.5) * cell, y - (j + 0.5) * cell) <= cell * reach);
    },

    // This Moon's traps of a tier: { id, kind, i, j, axis, side, nj? }.
    of(profile, level, tier, world) {
        const w = world || Explore.build(level), P = this.params(tier), taken = this.taken(level, w), lit = this.litBy(level, tier > 1 ? 1.35 : 0.85), list = [];
        const roll = (id, salt) => Sortie.roll(profile, id, salt);
        const cells = [];
        for (let j = 0; j < w.h; j++) for (let i = 0; i < w.w; i++) {
            const ch = (w.rows[j] || '')[i];
            if (!ch || !'.,:;'.includes(ch) || taken.has(i + ',' + j) || !lit(i, j)) continue;
            const id = 'trap' + tier + '_' + i + '_' + j, way = this.way(w, i, j);
            cells.push({ id, i, j, ch, axis: way.axis, room: !!w.roomAt[j][i], at: roll(id, 41) });
        }
        cells.sort((a, b) => a.at - b.at);
        const far = (c) => list.every(t => Math.abs(t.i - c.i) + Math.abs(t.j - c.j) >= 4);
        // the floor that gives way: one a Moon, where the level has a floor under it
        if (level.storeys && level.storeys.down) {
            const c = cells.find(x => this.canRot(level, w, x.i, x.j));
            if (c) list.push({ id: c.id, kind: 'rot', i: c.i, j: c.j, axis: c.axis, side: 1, nj: c.j + level.storeys.rows });
        }
        const few = (kind) => list.filter(t => t.kind === kind).length < Math.ceil(P.n * 0.45);
        for (const c of cells) {
            if (list.length >= P.n) break;
            if (!far(c)) continue;
            // a cord needs walls on both sides of a straight way; a slab lies anywhere but in the gutter of a collector
            const cord = !!c.axis && !c.room && ',:;'.includes(c.ch), slab = c.ch === '.' || c.ch === ';';
            const can = [...(slab ? ['spikes'] : []), ...(cord ? ['bolt', 'bell'] : [])].filter(few);
            const kind = can.length ? can[Math.min(can.length - 1, Math.floor(roll(c.id, 42) * can.length))] : '';
            if (kind) list.push({ id: c.id, kind, i: c.i, j: c.j, axis: c.axis, side: roll(c.id, 43) < 0.5 ? 1 : -1 });
        }
        return list;
    },

    // The level with them, for the view and the sortie.
    lay(profile, level, tier) {
        return Object.assign({}, level, { traps: this.of(profile, level, tier) });
    },

    // Stepped on. ac(place) — the hero's armor class there. { kind, hit, dmg, place, roll: { nat, total, ac } }; the
    // trap is done with.
    spring(profile, trap, tier, ac) {
        const P = this.params(tier), die = (n, salt) => 1 + Math.min(n - 1, Math.floor(Sortie.roll(profile, trap.id, salt) * n));
        const dice = (expr, salt) => { const x = Brawl.parseDice(expr); let t = x.m; for (let k = 0; k < x.n; k++) t += die(x.d, salt + k); return Math.max(1, t); };
        this.set(profile, trap.id, 'sprung');
        if (trap.kind === 'bell') return { kind: 'bell', hit: false, dmg: 0, place: '', roll: null };
        if (trap.kind === 'rot') return { kind: 'rot', hit: true, dmg: dice(TRAP_FALL, 60), place: '', roll: null };
        const place = this.PLACE[trap.kind], A = ac(place), nat = die(20, 50), total = nat + P.atk, hit = nat === 20 || (nat !== 1 && total >= A);
        return { kind: trap.kind, hit, dmg: hit ? dice(P[trap.kind], 60) : 0, place, roll: { nat, total, ac: A } };
    },

    // Can the hero make it safe from where he stands: the cell right ahead of him, the way to it free.
    canDisarm(profile, traps, world, s, id) {
        const t = (traps || []).find(x => x.id === id);
        if (!t || this.state(profile, id)) return { ok: false, reason: '' };
        const [ni, nj] = Explore.next(world, s.i, s.j, s.facing);
        if (ni !== t.i || nj !== t.j) return { ok: false, reason: 'далеко, подойдите вплотную и станьте лицом' };
        if (!Explore.canStep(world, s, false).ok) return { ok: false, reason: 'отсюда не дотянуться' };
        return { ok: true, reason: '', trap: t };
    },

    disarm(profile, trap) { this.set(profile, trap.id, 'off'); },

    // The floor of a rotten cell is gone: a hole one jumps into from any side; nobody walks over it any more.
    collapse(world, trap) {
        if ((world.rows[trap.j] || '')[trap.i] === 'o') return;
        world.rows = world.rows.slice();
        world.rows[trap.j] = world.rows[trap.j].slice(0, trap.i) + 'o' + world.rows[trap.j].slice(trap.i + 1);
        Object.assign(world.links, this.holeLinks(trap));
    },

    holeLinks(trap) {
        const out = {}, hurt = typeof TRAP_JUMP_HURT !== 'undefined' ? TRAP_JUMP_HURT : 3;
        Explore.DIRS.forEach(([dx, dy], dir) => { out[(trap.i - dx) + ',' + (trap.j - dy) + ':' + dir] = { ni: trap.i, nj: trap.nj, kind: 'drop', oneWay: true, hurt, up: false, hole: true }; });
        return out;
    }
};
