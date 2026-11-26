// Locks.js — keys and locks (2026-11-26, the author's list 16), pure JS.
// Every chest of a tier is locked (crates, barrels, sacks and bodies are not); one door a tier, into a side room with
// nothing behind it the way on needs, is locked too, a chest put in there. A lockpick (Ждан sells them) opens a lock by
// d20 + Ловкость against its difficulty: a miss is heard LOCKPICK_HEARD cells around and breaks the pick half the
// time. A Moon has LOCK_KEYS_MIN..MAX keys a tier, each to a lock of its own (the door's first): on a walker's body or
// in a loose stone of a wall. A key opens its lock quietly and is used up. What is open stays open till the new Moon.
// State: the traps' strings (Traps.state): 'lock:<id>' 'off' open, 'cache:<lock id>' 'off' the key taken out of the
// wall, 'picks:<lock id>' how many tries (the dice of the next one).

/** @satisfies {Record<string, any>} */
const Locks = {
    params() {
        const U = 'undefined';
        return {
            chest: typeof LOCK_DC_CHEST !== U ? LOCK_DC_CHEST : 10,
            door: typeof LOCK_DC_DOOR !== U ? LOCK_DC_DOOR : 13,
            perTier: typeof LOCK_DC_TIER !== U ? LOCK_DC_TIER : 1,
            heard: typeof LOCKPICK_HEARD !== U ? LOCKPICK_HEARD : 5,
            breaks: typeof LOCKPICK_BREAK !== U ? LOCKPICK_BREAK : 0.5,
            keysMin: typeof LOCK_KEYS_MIN !== U ? LOCK_KEYS_MIN : 2,
            keysMax: typeof LOCK_KEYS_MAX !== U ? LOCK_KEYS_MAX : 3,
            onWalker: typeof LOCK_KEY_ON_WALKER !== U ? LOCK_KEY_ON_WALKER : 0.5
        };
    },

    // Rooms a locked door never leads into: where the way goes on, or the story waits.
    NOT_BEHIND: ['exit', 'up', 'stairs', 'rest', 'door', 'fork'],

    // The level with its locks this Moon: { locks: [...], caches: [...], doorsAt + the locked door, loot + its chest }.
    lay(profile, level, tier) {
        tier = tier || level.tier || 1;
        const P = this.params(), roll = (id, salt) => Sortie.roll(profile, id, salt);
        const out = Object.assign({}, level, { loot: (level.loot || []).slice(), doorsAt: (level.doorsAt || []).slice() });
        const raw = Explore.build(out), shut = Object.fromEntries(raw.gates.map(x => [x.id, !!x.open && !x.lever])), reach = Explore.reachable(raw, shut);
        /** @type {any[]} */
        const locks = [];
        const used = new Set();
        for (const n of level.notes || []) used.add(n.i + ',' + n.j);
        for (const g of raw.gates) for (const L of (g.levers || []).concat(g.lever ? [g.lever] : [])) used.add(L.i + ',' + L.j);
        for (const x of [level.shrine, level.altar]) if (x) used.add(x.i + ',' + x.j);
        // 2026-11-26 the statues, their niche and their fresco (Statues.js) keep their walls
        if (level.statues) for (const [i, j] of level.statues.cells.concat([[level.statues.niche.i, level.statues.niche.j], [level.statues.fresco.i, level.statues.fresco.j]])) used.add(i + ',' + j);
        // the door
        const door = this.pickDoor(profile, out, raw, reach);
        if (door) {
            const r = raw.rooms[door.room];
            out.doorsAt.push(door.key);
            const chest = this.chestIn(out, raw, door.cells, tier);
            if (chest) {
                SORTIE_SOURCES[chest.source] = { type: 'rich_chest', sure: true, name: 'Сундук за запертой дверью' };
                out.loot.push(chest);
            }
            locks.push({ id: 'lock:door_t' + tier, kind: 'door', arch: door.key, room: door.room, behind: door.cells, name: 'Дверь: ' + (r ? r.name : 'боковой ход'), dc: P.door + P.perTier * tier });
            for (const k of door.cells) used.add(k);
        }
        // the chests that stand this Moon (a spot's kind may leave it empty), the nearer first by the Moon's dice
        const chests = [];
        for (const l of out.loot) if (l.look === 'chest' && !l.here) chests.push({ source: l.source, i: l.i, j: l.j });
        for (const sp of level.spots || []) {
            if (sp.look !== 'chest') continue;
            if (!SORTIE_SOURCES[sp.source]) SORTIE_SOURCES[sp.source] = sp.sure ? { type: sp.type, sure: true } : { type: sp.type };
            if (Sortie.present(profile, sp.source)) chests.push({ source: sp.source, i: sp.i, j: sp.j });
        }
        const open = chests.filter(c => reach[Explore.key(c.i, c.j)] || this.behindGrate(raw, c)).sort((a, b) => roll(a.source, 81) - roll(b.source, 81));
        for (const c of open) locks.push({ id: 'lock:' + c.source, kind: 'chest', source: c.source, room: raw.roomAt[c.j] ? raw.roomAt[c.j][c.i] || '' : '', name: this.chestName(c.source, raw, c), dc: P.chest + P.perTier * tier });
        // the keys: the door's first, then chests by the dice; each on a walker or in a wall
        const n = Math.min(locks.length, P.keysMin + Math.floor(roll('keys_t' + tier, 82) * (P.keysMax - P.keysMin + 1)));
        const walkers = this.holders(raw, reach, new Set(door ? door.cells : [])), caches = [];
        for (let k = 0; k < n; k++) {
            const L = locks[k];
            const w = walkers.length && roll(L.id, 83) < P.onWalker ? walkers.splice(Math.floor(roll(L.id, 84) * walkers.length), 1)[0] : null;
            if (w) { L.key = { at: 'walker', id: w.id, kind: w.kind }; continue; }
            const spot = Devices.spot(out, raw, used, 'cache' + profile.moon + '_' + k, L.room);
            if (!spot) continue;
            const r = raw.rooms[spot.room];
            if (r) for (let j = r.j; j < r.j + r.h; j++) for (let i = r.i; i < r.i + r.w; i++) used.add(i + ',' + j);
            const c = Object.assign({ id: 'cache:' + L.id, lock: L.id }, spot);
            caches.push(c);
            L.key = { at: 'cache', id: c.id, room: spot.room };
        }
        out.locks = locks;
        out.caches = caches;
        return out;
    },

    // A chest behind a grate (the generator's dead ends) is still the hero's to open, once the grate is up.
    behindGrate(world, c) {
        return world.gates.some(g => g.kind === 'grate' && Math.abs(g.ni - c.i) + Math.abs(g.nj - c.j) <= 2);
    },

    chestName(source, world, c) {
        const src = SORTIE_SOURCES[source] || {}, t = src.type ? Sortie.containerType(src.type) : null;
        const r = world.rooms[world.roomAt[c.j] ? world.roomAt[c.j][c.i] : ''];
        return (src.name || (t && t.name) || 'Сундук') + (r ? ', ' + r.name : '');
    },

    // The floor from the entrance with every gate open, one arch (blocked) shut: cell keys.
    floorFrom(world, blocked) {
        const r = world.exit;
        if (!r) return {};
        const seen = { [Explore.key(r.i, r.j)]: true }, q = [[r.i, r.j]];
        while (q.length) {
            const [i, j] = q.shift();
            for (const [ni, nj] of Explore.near(world, i, j, false)) {
                const k = Explore.key(ni, nj);
                if (seen[k] || !Explore.isFloor(world, ni, nj) || world.archAt[i + ',' + j + '>' + ni + ',' + nj] === blocked) continue;
                seen[k] = true;
                q.push([ni, nj]);
            }
        }
        return seen;
    },

    // An arch the hero reaches with every grate shut that, locked, cuts off a side part (a room, a spur of a passage)
    // with nothing the way on wants in it: { arch, room, cells }. Dead-end rooms first, then the smaller part.
    pickDoor(profile, level, world, reach) {
        const need = new Set(), mark = (x) => { if (x) need.add(x.i + ',' + x.j); };
        for (const g of world.gates) { mark(g.lever); (g.levers || []).forEach(mark); need.add(g.i + ',' + g.j); need.add(g.ni + ',' + g.nj); }
        for (const x of (level.notes || []).concat(level.fires || [], level.shrine ? [level.shrine] : [], level.altar ? [level.altar] : [])) mark(x);
        for (const k of Object.keys(world.links)) { need.add(k.split(':')[0]); need.add(world.links[k].ni + ',' + world.links[k].nj); }
        const bad = (r) => !!r && (this.NOT_BEHIND.includes(r.kind) || r.boss || r.lair || r.secret || r.echo || r.quest || r.id === '2C2');
        const all = this.floorFrom(world, null), list = [];
        for (const a of world.arches) {
            if (a.secret || !reach[Explore.key(a.ci, a.cj)] || !reach[Explore.key(a.i, a.j)] || world.gateAt[a.i + ',' + a.j + '>' + a.ci + ',' + a.cj]) continue;
            const left = this.floorFrom(world, a), cells = Object.keys(all).filter(k => !left[k]);
            if (!cells.length || cells.length > 40) continue;
            const rooms = new Set(cells.map(k => { const [i, j] = k.split(',').map(Number); return world.roomAt[j][i]; }).filter(Boolean));
            if (cells.some(k => need.has(k)) || [...rooms].some(id => bad(world.rooms[id]))) continue;
            // a walker's round through it would end at the lock
            if (world.patrols.some(p => !p.guard && (p.route || []).some(([i, j]) => !left[Explore.key(i, j)]))) continue;
            const inner = rooms.has(a.room) ? a.room : [...rooms][0] || '';
            list.push({ arch: a, room: inner, cells, dead: rooms.size === 1 && rooms.has(a.room) && cells.length === world.rooms[a.room].w * world.rooms[a.room].h, at: Sortie.roll(profile, level.name + a.id, 80) });
        }
        list.sort((x, y) => Number(y.dead) - Number(x.dead) || x.at - y.at);
        const d = list[0];
        return d ? { room: d.room, key: d.arch.i + ',' + d.arch.j + '>' + d.arch.ci + ',' + d.arch.cj, cells: d.cells } : null;
    },

    // The chest put behind the locked door: against a bare wall there.
    chestIn(level, world, cells, tier) {
        for (const k of cells) {
            const [i, j] = k.split(',').map(Number);
            if (!Explore.isFloor(world, i, j)) continue;
            for (let dir = 0; dir < 4; dir++) {
                const u = Devices.bare(level, world, i, j, dir, 0.12);
                if (u == null) continue;
                const [lx, ly] = Explore.DIRS[dir], [tx, ty] = Explore.DIRS[(dir + 1) % 4], cell = level.cell || 800;
                return { source: 't' + tier + '_locked_room', look: 'chest', i, j, dx: lx * 0.3 + tx * u / cell, dy: ly * 0.3 + ty * u / cell, facing: (dir + 2) % 4, room: world.roomAt[j][i] || '' };
            }
        }
        // a niche with no bare wall: the chest against the far wall of its first cell, facing the way in
        const k = cells.find(c => { const [i, j] = c.split(',').map(Number); return Explore.isFloor(world, i, j) && Explore.DIRS.some(([dx, dy]) => (world.rows[j + dy] || '')[i + dx] === '#'); });
        if (!k) return null;
        const [i, j] = k.split(',').map(Number), dir = Explore.DIRS.findIndex(([dx, dy]) => (world.rows[j + dy] || '')[i + dx] === '#'), [lx, ly] = Explore.DIRS[dir];
        return { source: 't' + tier + '_locked_room', look: 'chest', i, j, dx: lx * 0.26, dy: ly * 0.26, facing: (dir + 2) % 4, room: world.roomAt[j][i] || '' };
    },

    // The walkers a key may be on: none a master, none behind the locked door, none out of reach.
    holders(world, reach, not) {
        return world.patrols.filter(p => {
            const at = (p.route || [])[p.start || 0];
            const r = p.room && world.rooms[p.room];
            return at && reach[Explore.key(at[0], at[1])] && !(r && (r.boss || r.lair)) && !not.has(Explore.key(at[0], at[1])) && typeof BRAWL_ENEMIES !== 'undefined' && BRAWL_ENEMIES[p.kind || 'shnyr'];
        }).map(p => ({ id: p.id, kind: p.kind || 'shnyr' }));
    },

    // --- Play -------------------------------------------------------------------------------------------

    // The lock of a chest (every chest has one; its record if the Moon gave it a key) or of a door arch.
    ofChest(level, source) {
        const L = (level.locks || []).find(x => x.source === source);
        if (L) return L;
        const t = level.tier || 1, P = this.params(), src = SORTIE_SOURCES[source] || {};
        return { id: 'lock:' + source, kind: 'chest', source, room: '', name: src.name || 'Сундук', dc: P.chest + P.perTier * t };
    },

    ofDoor(level, archKey) { return (level.locks || []).find(x => x.kind === 'door' && x.arch === archKey) || null; },

    isOpen(profile, L) { return !L || Traps.state(profile, L.id) === 'off' || (L.source && !!profile.containers[L.source]); },

    // Is a container locked now? Only chests are; one opened already this Moon is not.
    chestLocked(profile, level, l) {
        if (!l || l.look !== 'chest' || l.here || /^(body_|plate_|shade_sack)/.test(l.source)) return false;
        return !this.isOpen(profile, this.ofChest(level, l.source));
    },

    // The key to a lock in the bag: its instance or null.
    keyFor(profile, L) { return profile.bag.find(x => x.id === 'key' && x.lock === L.id) || null; },

    pick(profile) { return profile.bag.find(x => x.id === 'lockpick') || null; },

    // The hero's bonus: Ловкость (the fight's).
    bonus() { const P = Brawl.params(); return Brawl.mod(P.dex); },

    // The chance a pick opens it, 0..1.
    chance(L) { return Math.max(0.05, Math.min(0.95, (21 - (L.dc - this.bonus())) / 20)); },

    chanceWords(L) {
        const c = this.chance(L);
        return c >= 0.7 ? 'замок простой' : c >= 0.5 ? 'как повезёт' : c >= 0.3 ? 'замок тугой' : 'почти без надежды';
    },

    // Open it: with the key (quiet, sure), else with a pick (the dice). { ok, how: 'key' | 'pick' | '', roll, broke,
    // heard: cells the miss is heard at (0 — quiet), reason }.
    open(profile, L) {
        const out = { ok: false, how: '', roll: 0, broke: false, heard: 0, reason: '' };
        if (this.isOpen(profile, L)) { out.ok = true; return out; }
        const key = this.keyFor(profile, L);
        if (key) {
            Inventory.remove(profile, key.uid);
            Traps.set(profile, L.id, 'off');
            return Object.assign(out, { ok: true, how: 'key' });
        }
        const pick = this.pick(profile);
        if (!pick) return Object.assign(out, { reason: 'заперто: нужен ключ или отмычка' });
        const P = this.params(), tries = Number(Traps.state(profile, 'picks:' + L.id) || 0);
        Traps.set(profile, 'picks:' + L.id, String(tries + 1));
        out.how = 'pick';
        out.roll = 1 + Math.floor(Sortie.roll(profile, L.id, 90 + tries) * 20);
        if (out.roll + this.bonus() >= L.dc) { Traps.set(profile, L.id, 'off'); out.ok = true; return out; }
        out.heard = P.heard;
        if (Sortie.roll(profile, L.id, 130 + tries) < P.breaks) { Inventory.remove(profile, pick.uid); out.broke = true; }
        return out;
    },

    // The key out of the loose stone: into the bag. { ok, reason }.
    takeCache(profile, level, c) {
        if (Traps.state(profile, c.id) === 'off') return { ok: false, reason: 'тайник пуст' };
        const L = (level.locks || []).find(x => x.id === c.lock);
        if (!L) return { ok: false, reason: '' };
        if (!Inventory.add(profile, 'key', this.keyData(L))) return { ok: false, reason: 'в мешке нет места' };
        Traps.set(profile, c.id, 'off');
        return { ok: true, reason: '' };
    },

    keyData(L) { return { lock: L.id, label: 'Открывает: ' + L.name.replace(/^Дверь: /, 'дверь, ').toLowerCase() }; },

    // The key a beaten walker carried, into his body's box (Sortie.bodyBox made it).
    toBody(profile, level, walkerId, box) {
        const L = (level.locks || []).find(x => x.key && x.key.at === 'walker' && x.key.id === walkerId);
        if (!L || !box || box.items.some(x => x.id === 'key') || this.isOpen(profile, L)) return false;
        return !!Inventory.addIn(profile, Inventory.boxGrid(box), 'key', this.keyData(L));
    }
};
