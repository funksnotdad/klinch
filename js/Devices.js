// Devices.js — grates that want thinking (2026-11-25, the author's list 12 and 14), pure JS. The grates tools/level-kit.mjs
// has put over a dead end with a chest, two to a layout, get another way to open; the levels and the editor keep their
// hidden buttons (one moved by hand stays as it is):
//   ...R1 — three levers in the walls round it, each under its sign. The order is the Moon's dice and is drawn in chalk
//           on a wall some way off. A wrong lever: all spring back, Чутьё +1, the enemies near come to the clang.
//   ...R2 — a slab before the grate: things out of the bag laid on it hold the grate up by the cells they take; taken
//           off, it comes down. The slab is a container (Sortie), reached only by standing at it: nobody shuts himself in.
// The grate's lever stays the rules' one (Explore): levers[0], or the slab's cell.

/** @satisfies {Record<string, any>} */
const Devices = {
    SIGNS: ['рыба', 'колокол', 'ключ'],
    ORDERS: [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]],

    need() { return typeof PLATE_NEED !== 'undefined' ? PLATE_NEED : 4; },

    // The level with them this Moon.
    lay(profile, level) {
        const gates = (level.gates || []).slice(), loot = (level.loot || []).slice(), notes = [];
        const raw = Explore.build(level);
        gates.forEach((g, k) => {
            const L = g.lever;
            if (g.kind !== 'grate' || !L || !L.hidden || L.i !== g.i || L.j !== g.j || L.u || L.y || !/^tier\d[ab]R[12]$/.test(g.id)) return;
            if (g.id.endsWith('1')) {
                const levers = this.walls(level, raw, g, 0, 5, 3), far = levers.length === 3 ? this.walls(level, raw, g, 5, 16, 1, levers) : [];
                if (!far.length) return;
                gates[k] = Object.assign({}, g, { levers, lever: levers[0] });
                notes.push(Object.assign({ gate: g.id, order: this.order(profile, g.id) }, far[0]));
            } else {
                const dx = g.ni - g.i, dy = g.nj - g.j, source = 'plate_' + g.id;
                gates[k] = Object.assign({}, g, { plate: source, lever: { i: g.i, j: g.j, dir: Explore.DIRS.findIndex(d => d[0] === dx && d[1] === dy), hidden: true } });
                SORTIE_SOURCES[source] = { name: 'Плита', look: 'plate', w: 5, h: 4, item: 'plate', items: [] };
                loot.push({ source, look: 'plate', i: g.i, j: g.j, dx: dx * 0.28, dy: dy * 0.28, facing: 0, here: true });
            }
        });
        const out = Object.assign({}, level, { gates, loot, notes }), used = new Set(notes.map(n => n.i + ',' + n.j));
        for (const g of gates) for (const L of g.levers || []) used.add(L.i + ',' + L.j);
        // list 13 and 17: three candles over a writing, a bowl that takes; each in a quiet room of its own
        const tier = level.tier || 1, shrine = this.spot(out, raw, used, 'shrine', '');
        if (shrine) {
            out.shrine = Object.assign({ id: 'shrine' + tier, niche: 'niche_t' + tier }, shrine);
            used.add(shrine.i + ',' + shrine.j);
            const [lx, ly] = Explore.DIRS[shrine.dir], [tx, ty] = Explore.DIRS[(shrine.dir + 1) % 4];
            out.lights = (level.lights || []).concat([{ i: shrine.i, j: shrine.j, dx: lx * 330 + tx * shrine.u, dy: ly * 330 + ty * shrine.u, h: 120, scale: 0.9, bare: true, candle: out.shrine.id }]);
            SORTIE_SOURCES[out.shrine.niche] = { name: 'Ниша за надписью', look: 'chest', w: 6, h: 4, item: 'niche', items: [{ id: 'silver_pouch', coins: this.nicheCoins(tier) }, { id: 'draught' }] };
        }
        const altar = this.spot(out, raw, used, 'altar', shrine ? shrine.room : '');
        if (altar) out.altar = Object.assign({ id: 'altar' + tier, tier }, altar);
        return out;
    },

    // A bare wall in a quiet room the hero reaches with every grate shut, none of `used`; the rooms nobody has to
    // fight in first, then by the level's own dice (the same every Moon). null: none.
    spot(level, world, used, salt, not) {
        const open = Object.fromEntries(world.gates.map(x => [x.id, !!x.open && !x.lever])), reach = Explore.reachable(world, open);
        const hash = (t) => { let h = 2166136261; for (let k = 0; k < t.length; k++) h = Math.imul(h ^ t.charCodeAt(k), 16777619) >>> 0; return h; };
        const calm = (r) => (['empty', 'stash'].includes(r.kind) && !r.enemy ? 0 : 1);
        const rooms = (level.rooms || []).filter(r => !['exit', 'up', 'stairs', 'rest', 'door'].includes(r.kind) && !r.boss && !r.lair && !r.secret && r.id !== not)
            .sort((a, b) => calm(a) - calm(b) || hash(salt + level.name + a.id) - hash(salt + level.name + b.id));
        for (const r of rooms) for (let j = r.j; j < r.j + r.h; j++) for (let i = r.i; i < r.i + r.w; i++) {
            if (used.has(i + ',' + j) || (world.rows[j] || '')[i] !== '.' || !reach[Explore.key(i, j)] || world.roomAt[j][i] !== r.id) continue;
            for (let dir = 0; dir < 4; dir++) {
                const u = this.bare(level, world, i, j, dir, 0.12);
                if (u != null && Math.abs(u) <= 84) return { room: r.id, i, j, dir, u };
            }
        }
        return null;
    },

    // --- Three candles and a writing (list 13): put out, and the writing on the wall over them shows; touched, the
    // stone under it comes out, a niche with a chest behind. Their state lies with the traps': 'shrine1#0' ... 'off'
    // a candle out, 'scrawl:shrine1' the niche open. A new Moon lights them again.

    nicheCoins(tier) { return 8 + 6 * tier; },

    out(profile, shrine, k) { return Traps.state(profile, shrine.id + '#' + k) === 'off'; },

    dark(profile, shrine) { return !!shrine && [0, 1, 2].every(k => this.out(profile, shrine, k)); },

    opened(profile, shrine) { return !!shrine && Traps.state(profile, 'scrawl:' + shrine.id) === 'off'; },

    canUse(world, s, x) {
        if (!x) return { ok: false, reason: '' };
        if (Explore.hostile(world, s, x.room)) return { ok: false, reason: 'сначала враг' };
        return s.i === x.i && s.j === x.j ? { ok: true, reason: '' } : { ok: false, reason: 'не дотянуться, подойдите ближе' };
    },

    // A candle put out between two fingers: a world action. { ev, dark }.
    snuff(profile, world, s, shrine, k) {
        if (!this.canUse(world, s, shrine).ok || this.out(profile, shrine, k)) return { ev: [], dark: false };
        Traps.set(profile, shrine.id + '#' + k, 'off');
        return { ev: Explore.wait(world, s, false), dark: this.dark(profile, shrine) };
    },

    // The writing touched in the dark: the niche, a container standing at that wall (null: not now).
    reveal(profile, world, s, shrine) {
        if (!this.canUse(world, s, shrine).ok || !this.dark(profile, shrine) || this.opened(profile, shrine)) return null;
        Traps.set(profile, 'scrawl:' + shrine.id, 'off');
        return this.niche(shrine);
    },

    niche(shrine) {
        const [lx, ly] = Explore.DIRS[shrine.dir];
        return { source: shrine.niche, look: 'chest', i: shrine.i, j: shrine.j, dx: lx * 0.3, dy: ly * 0.3, facing: (shrine.dir + 2) % 4, room: shrine.room };
    },

    // --- The bowl (list 17): give the Vault blood, silver or a remedy, and it leaves the hero be a while ---------
    // One gift a bowl a Moon ('altar:altar1' 'off'); what it gives lasts the sortie (sortie.boons):
    //   blood  - a quarter of the HP (never the last): the next ALTAR_HUSH times Чутьё would grow, it does not;
    //   silver - ALTAR_SILVER a tier out of the bag: the traps and the chests with teeth hit worse (AC +ALTAR_HANDS_AC);
    //   remedy - a bandage or a draught: Чутьё ALTAR_FEED lower at once.

    altarParams() {
        const U = 'undefined';
        return {
            blood: typeof ALTAR_BLOOD !== U ? ALTAR_BLOOD : 0.25,
            hush: typeof ALTAR_HUSH !== U ? ALTAR_HUSH : 3,
            silver: typeof ALTAR_SILVER !== U ? ALTAR_SILVER : 10,
            hands: typeof ALTAR_HANDS_AC !== U ? ALTAR_HANDS_AC : 5,
            feed: typeof ALTAR_FEED !== U ? ALTAR_FEED : 2
        };
    },

    price(tier) { return this.altarParams().silver * (tier || 1); },

    bloodOf(sortie) { return Math.max(1, Math.round(sortie.hpMax * this.altarParams().blood)); },

    fed(profile, altar) { return !!altar && Traps.state(profile, 'altar:' + altar.id) === 'off'; },

    // The remedy it would take: the belt's first, a bandage before a draught. { belt: k } | { bag: uid } | null.
    remedy(profile) {
        for (const id of ['bandage', 'draught']) {
            const k = profile.belt.indexOf(id);
            if (k >= 0) return { belt: k };
        }
        for (const id of ['bandage', 'draught']) {
            const it = profile.bag.find(x => x.id === id);
            if (it) return { bag: it.uid };
        }
        return null;
    },

    canOffer(profile, sortie, s, altar, kind) {
        if (!altar || !sortie || this.fed(profile, altar)) return false;
        if (kind === 'blood') return sortie.hp > this.bloodOf(sortie) && !((sortie.boons || {}).hush > 0);
        if (kind === 'silver') return Inventory.coins(profile) >= this.price(altar.tier) && !(sortie.boons || {}).hands;
        if (kind === 'remedy') return !!this.remedy(profile) && s.pressure > 0;
        return false;
    },

    // The gift: { ok, text, ev } (ev: what Чутьё did).
    offer(profile, sortie, world, s, altar, kind) {
        /** @type {any[]} */
        const ev = [];
        if (!this.canOffer(profile, sortie, s, altar, kind)) return { ok: false, text: '', ev };
        const P = this.altarParams(), boons = sortie.boons || (sortie.boons = {});
        let text = '';
        if (kind === 'blood') { const n = this.bloodOf(sortie); sortie.hp -= n; boons.hush = P.hush; text = '-' + n + ' HP, Чутьё не вырастет ещё ' + P.hush + ' раза'; }
        if (kind === 'silver') { const n = this.price(altar.tier); Sortie.pay(profile, n); boons.hands = true; text = '-' + n + ' серебра, ловушки и зубы сундуков бьют хуже до конца вылазки'; }
        if (kind === 'remedy') {
            const ref = this.remedy(profile), id = ref.belt != null ? profile.belt[ref.belt] : Inventory.find(profile, ref.bag).id;
            if (ref.belt != null) profile.belt[ref.belt] = ''; else Inventory.remove(profile, ref.bag);
            Explore.addPressure(world, s, -P.feed, 'altar', ev);
            text = (id === 'bandage' ? 'бинт' : 'настой') + ' отдан, Чутьё ' + s.pressure;
        }
        Traps.set(profile, 'altar:' + altar.id, 'off');
        return { ok: true, text, ev };
    },

    // A growth of Чутьё the blood holds back (Explore.addPressure asks): true, swallowed.
    // 2026-11-28 the tincture of quiet and Карма's bread hold it back first (Goods.hush); b.hushBy — what did.
    hush(sortie) {
        const b = sortie && sortie.boons, by = typeof Goods !== 'undefined' ? Goods.hush(sortie) : '';
        if (b && by) { b.hushBy = by; return true; }
        if (!b || !(b.hush > 0)) return false;
        b.hush--;
        b.hushBy = 'blood';
        return true;
    },

    // Up to n bare walls, steps lo..hi from the grate's own cell on this side of everything shut, a cell each while
    // there are enough. Deterministic: the level's, not the Moon's.
    walls(level, world, g, lo, hi, n, used) {
        const open = Object.fromEntries(world.gates.map(x => [x.id, !!x.open && !x.lever])), reach = Explore.reachable(world, open);
        const start = Explore.key(g.i, g.j), dist = { [start]: 0 }, q = [[g.i, g.j]], list = [];
        const rows = level.storeys ? level.storeys.rows : world.h, busy = new Set((used || []).map(x => x.i + ',' + x.j));
        while (q.length) {
            const [i, j] = q.shift(), d = dist[Explore.key(i, j)];
            if (d >= lo && reach[Explore.key(i, j)] && !busy.has(i + ',' + j)) for (let dir = 0; dir < 4; dir++) {
                const u = this.bare(level, world, i, j, dir, lo ? 0.1 : 0.08);
                if (u != null) list.push({ i, j, dir, hidden: false, u, d });
            }
            if (d >= hi) continue;
            for (const [dx, dy] of Explore.DIRS) {
                const ni = i + dx, nj = j + dy, k = Explore.key(ni, nj), a = world.archAt[i + ',' + j + '>' + ni + ',' + nj];
                if (k in dist || nj >= rows || !Explore.isFloor(world, ni, nj) || world.gateAt[i + ',' + j + '>' + ni + ',' + nj] || (lo === 0 && a && a.door)) continue;
                dist[k] = d + 1;
                q.push([ni, nj]);
            }
        }
        // the levers: a cell each, else two in one; the chalk: where a light falls
        const lit = Traps.litBy(level, 1.2), out = [];
        if (lo) list.sort((a, b) => Number(lit(b.i, b.j)) - Number(lit(a.i, a.j)) || Math.abs(a.u) - Math.abs(b.u) || a.d - b.d);
        for (const x of list) if (out.length < n && !out.some(o => o.i === x.i && o.j === x.j)) out.push(x);
        for (const x of list) if (out.length < n && !out.includes(x)) out.push(x);
        return out.map(({ i, j, dir, hidden, u }) => ({ i, j, dir, hidden, u }));
    },

    // A wall with nothing on it (rock behind, no prop, lamp, lever, way between floors or way out there): px along it
    // off its middle; null — none such. room — how near a post may be, in cells.
    bare(level, world, i, j, dir, room) {
        const [dx, dy] = Explore.DIRS[dir];
        if ((world.rows[j + dy] || '')[i + dx] !== '#' || !'.,:;'.includes(world.rows[j][i]) || Explore.link(world, i, j, dir)) return null;
        const r = world.rooms[world.roomAt[j][i]], gone = (x) => x.lever && x.lever.i === i && x.lever.j === j && x.lever.dir === dir;
        if (r && (['exit', 'up', 'stairs', 'door'].includes(r.kind) || r.boss)) return null;
        if (world.gates.some(g => gone(g) && !/R[12]$/.test(g.id))) return null;
        // where along it: posts of frames stand in its middle or as far off it as the frame is moved
        const cell = level.cell || 800, [tx, ty] = Explore.DIRS[(dir + 1) % 4], here = (level.props || []).filter(p => p.i === i && p.j === j);
        if (here.some(p => ['bay', 'vines', 'roots', 'collapse', 'shaft'].includes(p.t) || /^house_/.test(p.t || ''))) return null;
        const posts = here.filter(p => ['rib', 'frame', 'timber_arch', 'post'].includes(p.t)).map(p => (p.dx || 0) * tx + (p.dy || 0) * ty);
        const things = here.concat((level.loot || []).concat(level.spots || []).filter(p => p.i === i && p.j === j))
            .concat((level.lights || []).filter(l => l.i === i && l.j === j).map(l => ({ dx: (l.dx || 0) / cell, dy: (l.dy || 0) / cell })));
        const wall = things.filter(p => (p.dx || 0) * dx + (p.dy || 0) * dy > 0.15).map(p => (p.dx || 0) * tx + (p.dy || 0) * ty);
        // a narrow end of a passage has only its middle
        const side = (d) => (world.rows[j + Explore.DIRS[d][1]] || '')[i + Explore.DIRS[d][0]] === '#' && world.rows[j][i] !== '.';
        for (const u of [0, room < 0.09 ? 72 : 84, room < 0.09 ? -72 : -84, 160, -160, 240, -240]) {
            if ((u > 0 && side((dir + 1) % 4)) || (u < 0 && side((dir + 3) % 4))) continue;
            if (posts.every(x => Math.abs(x - u / cell) > room) && wall.every(x => Math.abs(x - u / cell) > 0.25)) return u;
        }
        return null;
    },

    order(profile, id) { return this.ORDERS[Math.min(5, Math.floor(Sortie.roll(profile, id, 71) * 6))]; },

    hint(order) { return order.map(k => this.SIGNS[k]).join(', '); },

    // 'gate#1' — the lever of three.
    parse(id) {
        const m = /^(.+)#(\d)$/.exec(id || '');
        return m ? { id: m[1], k: Number(m[2]) } : null;
    },

    canPull(world, s, id) {
        const x = this.parse(id), g = x && world.gates.find(q => q.id === x.id), L = g && g.levers && g.levers[x.k];
        if (!L) return { ok: false, reason: '' };
        if (s.gates[g.id]) return { ok: false, reason: 'решётка уже поднята' };
        if (((s.combo || {})[g.id] || []).includes(x.k)) return { ok: false, reason: 'рычаг уже опущен' };
        return s.i === L.i && s.j === L.j ? { ok: true, reason: '', gate: g, k: x.k } : { ok: false, reason: 'не дотянуться, подойдите ближе' };
    },

    // A lever of three pulled, a world action: { ev, result: 'next' | 'open' | 'wrong' }.
    pull(profile, world, s, id) {
        const can = this.canPull(world, s, id);
        /** @type {{ ev: any[], result: string }} */
        const out = { ev: [], result: '' };
        if (!can.ok) return out;
        const g = can.gate, combo = s.combo || (s.combo = {}), done = combo[g.id] || [], order = this.order(profile, g.id);
        s.gateSeen[g.id] = true;
        if (order[done.length] !== can.k) {
            out.result = 'wrong';
            combo[g.id] = [];
            out.ev = Explore.ring(world, s, typeof COMBO_HEARD !== 'undefined' ? COMBO_HEARD : 10);
        } else {
            combo[g.id] = done.concat(can.k);
            out.result = combo[g.id].length === 3 ? 'open' : 'next';
            if (out.result === 'open') s.gates[g.id] = s.pulled[g.id] = s.gateSaw[g.id] = true;
        }
        out.ev = out.ev.concat(Explore.wait(world, s, false));
        return out;
    },

    // The cells the things on a slab take.
    load(profile, source) {
        const box = profile.containers[source];
        return ((box && box.items) || []).reduce((n, it) => { const z = Inventory.size(it.id); return n + z.w * z.h; }, 0);
    },

    // The slabs as they are loaded: the grates that moved, [{ id, open }]. A grate opened by its button in an older
    // save (pulled) stays open.
    weigh(profile, world, s) {
        const out = [];
        for (const g of world.gates) {
            if (!g.plate) continue;
            const open = !!s.pulled[g.id] || this.load(profile, g.plate) >= this.need();
            if (open === !!s.gates[g.id]) continue;
            s.gates[g.id] = open;
            s.gateSeen[g.id] = true;
            s.gateSaw[g.id] = open;
            out.push({ id: g.id, open });
        }
        return out;
    }
};
