// Explore.js — exploration on the grid (M03, GDD §3.1, §8.1–8.2), pure JS: no Babylon, no DOM.
// The world (Explore.build) is derived from a level record: floor cells, rooms (rects), ARCHES
// where a room cell meets a corridor cell, a DOOR on the arches the level lists (room.doors — the
// rooms behind them; PT-07: not every passage) and OMENS: an arch has two faces — from the corridor it names THIS room,
// from inside the room it names the room at the other end of the corridor (GDD: "the nearest room
// behind it, not the whole branch"). All omens of P0 are true. #59: omens stay data, nothing shows
// them before the hero walks in — a room is a surprise. LOOT stands in cells (level.loot): taken by a
// click from its room, or from its cell or a neighbour in a corridor, never past a living enemy.
// The state is plain data (saves, M08): hero cell and facing, inked cells, open doors, seen
// arches, rooms entered, defeated enemies. Commands return events for the view.
// M04 (GDD §8.4): Чутьё 0…6 grows from decisions — +1 at the first start of each fight, +1 for
// the one Привал; at the first 3 a warning names the PAIR of seams (gates on arches, level.gates)
// and counts 3 world actions (step, door, Привал — not turns, reading or duel turns); then the
// pair switches atomically, after the action and before its fight; never while the hero stands
// at a seam that closes. #59: the hero knows a seam as he last saw it (gateSaw) — the map and the
// autopath trust that; a closed one is found by walking into it. Чутьё 6 — no Привал.
// M17 (#66) PATROLS: an enemy walks its route (level.patrols, cells) back and forth, one cell for each
// world action of the hero; a shut door or a sealed seam turns it back (it never opens doors); it
// fights where it meets the hero — in his cell, or right in front of him when it faces him. After
// «Отступить» (Explore.retreat, PT-18) it lets the hero have the step back, then gives him a head
// start (s.waiting): it stands while he is within two cells, turning to him when he is beside it,
// and takes up the chase once he is farther — a shut door, a sealed seam or the leash stops it.
// #68 — every enemy is a walker: a room's guard stands at its post (a route of one cell); whoever
// notices the hero (EXPLORE_SIGHT cells by the way, through open doors) CHASES him one cell per
// action and, losing him (EXPLORE_LEASH), walks back; the Gnilets is slow (every other action); the
// Shade with your bag (flee) RUNS from the hero — he is caught in a dead end or behind a shut door.
// PT 2026-11-20 Чутьё as the Vault's hearing: below 3 an enemy notices the hero only right beside
// him; at 3 the Шевеление comes (once) and the enemies hear him 3 cells off and chase; at 4 — 5 cells,
// at 5 — 10; at the top, 6, the Шевеление comes again and every enemy of the tier hunts him by the
// shortest way. The Shade (a walker with `doors`) opens doors as she goes.
// 2026-11-25 STOREYS: a level of several floors (Storeys.js) keeps them one after another in the same
// grid; next() and near() take the step where it leads — up a stair, up the rungs, down over a broken
// parapet. Enemies walk the stairs, never the rungs; nobody but the hero jumps.
// Facing: 0 — north (−j), 1 — east, 2 — south, 3 — west (as FirstPerson).

/** Omens: glyph and word (GDD §8.2: Бой, Запас, Привал, Контракт, «?»; + the certain ones). */
const EXPLORE_OMENS = {
    exit: { glyph: '⌂', name: 'Выход' },
    fork: { glyph: '✛', name: 'Развилка' },
    fight: { glyph: '⚔', name: 'Бой' },
    rest: { glyph: '♨', name: 'Привал' },
    stash: { glyph: '◆', name: 'Запас' },
    contract: { glyph: '✉', name: 'Контракт' },
    stairs: { glyph: '▼', name: 'Лестница' },
    up: { glyph: '▲', name: 'Наверх' },             // #82: the stair from the tier above
    door: { glyph: '◎', name: 'Дверь Голода' },      // #82: tier 5, the end of the way down
    empty: { glyph: '·', name: 'Пусто' },        // #81: a cellar with nothing left in it
    unknown: { glyph: '?', name: 'Неизвестно' }
};

/** @satisfies {Record<string, any>} */
const Explore = {
    DIRS: [[0, -1], [1, 0], [0, 1], [-1, 0]],

    key(i, j) { return i + ',' + j; },

    // The world from a level record: never changes during a sortie (the pair lives in the state).
    build(level) {
        const rows = level.map.slice(), h = rows.length, w = Math.max(...rows.map(r => r.length));
        /** @type {string[][]} room id per cell, '' — corridor or rock */
        const roomAt = [];
        for (let j = 0; j < h; j++) roomAt.push(new Array(w).fill(''));
        /** @type {Record<string, any>} */
        const rooms = {};
        for (const r of level.rooms || []) {
            rooms[r.id] = Object.assign({}, r);
            for (let j = r.j; j < r.j + r.h; j++) for (let i = r.i; i < r.i + r.w; i++) roomAt[j][i] = r.id;
        }
        /** @type {Record<string, string>} enemy kind per room */
        const enemies = {};
        for (const d of level.dummies || []) if (d.room) enemies[d.room] = d.kind || 'shnyr';
        // #68: the rooms' guards walk too — a route of one cell (their post), facing as placed
        const guards = (level.dummies || []).filter(d => d.room).map(d => ({ id: d.room, kind: d.kind || 'shnyr', guard: true, room: d.room, face: d.facing, route: [[d.i, d.j]] }));
        /** @type {Record<string, any>} seams by boundary (both ways) */
        const gateAt = {};
        const gates = (level.gates || []).map(g => Object.assign({}, g));
        for (const g of gates) { gateAt[g.i + ',' + g.j + '>' + g.ni + ',' + g.nj] = g; gateAt[g.ni + ',' + g.nj + '>' + g.i + ',' + g.j] = g; }
        // 2026-12-02 a way into a pit the water fills (Storeys: way.water) is shut as the gate that holds the water
        for (const w of level.ways || []) {
            const g = w.water && gates.find(x => x.id === w.water);
            if (g) { gateAt[w.i + ',' + w.j + '>' + w.ni + ',' + w.nj] = g; gateAt[w.ni + ',' + w.nj + '>' + w.i + ',' + w.j] = g; }
        }
        const exits = (level.rooms || []).filter(r => r.kind === 'exit');
        const world = { storeys: level.storeys || null, links: typeof Storeys !== 'undefined' ? Storeys.links(level) : {}, relief: this.reliefOf(level), w, h, rows, roomAt, rooms, enemies, arches: [], archAt: {}, gates, gateAt, shift: level.shift || null,
            /** @type {Record<string, any>[]} M17: enemies walking their routes */
            patrols: guards.concat((level.patrols || []).map(p => Object.assign({}, p))),
            // the entrance (the first exit) — where every floor cell must lead; #81: a district may
            // have more ways up (the gravediggers' cellars under the crypt)
            exit: exits[0] || null,
            exits,
            /** @type {Record<string, any>[]} loot in cells, with the room it stands in ('' — a corridor) */
            loot: (level.loot || []).map(l => Object.assign({ room: roomAt[l.j] ? roomAt[l.j][l.i] || '' : '' }, l)),
            /** @type {Record<string, any>[]} PT 2026-11-20 greybox props (the view draws them; rules ignore them) */
            props: level.props || [] };
        for (const r of level.rooms || []) {
            for (let j = r.j; j < r.j + r.h; j++) {
                for (let i = r.i; i < r.i + r.w; i++) {
                    if (!this.isFloor(world, i, j)) continue;          // a gallery's room has the void in it
                    this.DIRS.forEach(([dx, dy], dir) => {
                        const ci = i + dx, cj = j + dy;
                        if (!this.isFloor(world, ci, cj) || roomAt[cj][ci] !== '') return;
                        const arch = { id: r.id + ':' + i + ',' + j + ':' + dir, room: r.id, i, j, ci, cj, dir,
                            door: false, far: '' };
                        world.arches.push(arch);
                        world.archAt[i + ',' + j + '>' + ci + ',' + cj] = arch;
                        world.archAt[ci + ',' + cj + '>' + i + ',' + j] = arch;
                    });
                }
            }
        }
        // a door: on the arches toward the rooms the room lists, or on the arches the level names (#81);
        // a secret one — masonry that gives way: a door that does not look like one
        const doorsAt = new Set(level.doorsAt || []), secretAt = new Set(level.secretAt || []);
        for (const a of world.arches) {
            const k = a.i + ',' + a.j + '>' + a.ci + ',' + a.cj;
            a.far = this.farRoom(world, a);
            a.secret = secretAt.has(k);
            a.door = (world.rooms[a.room].doors || []).includes(a.far) || doorsAt.has(k) || a.secret;
        }
        // 2026-11-26 a locked door (Locks.js): shut to everybody, the Shade too, till its lock is open
        for (const L of level.locks || []) if (L.kind === 'door' && world.archAt[L.arch]) Object.assign(world.archAt[L.arch], { door: true, lock: L.id });
        // PT 2026-11-20 waypoints: a walker with `via` patrols through those cells — the shortest floor
        // between them, there and back; a master of a tier keeps near his hall (tether)
        for (const p of world.patrols) {
            if (p.via && p.loop) {
                // 2026-11-21 a loop (Тибо round the ring): through the waypoints and back to the first,
                // then on round again; the last cell meets the first
                const r = this.viaRoute(world, p.via.concat([p.via[0]]));
                if (r.length > 2 && r[0][0] === r[r.length - 1][0] && r[0][1] === r[r.length - 1][1]) r.pop();
                p.route = r;
                p.start = 0;
            } else if (p.via) { p.route = this.viaRoute(world, p.via); p.start = Math.floor(p.route.length / 2); }
            if (p.guard && world.rooms[p.room] && world.rooms[p.room].boss) p.tether = this.aiParams().tether;
        }
        return world;
    },

    // Rooms a walker never enters by himself (the hero may lead him there in a chase): the entrance
    // and every way up, the stairs, the Door, a master's hall.
    offLimits(world, roomId) {
        const r = roomId && world.rooms[roomId];
        return !!r && (r.kind === 'exit' || r.kind === 'up' || r.kind === 'stairs' || r.kind === 'door' || !!r.boss);
    },

    // The route through the waypoints: shortest floor paths joined, never through a door, a seam, a
    // bridge or a grate, never into an off-limits room; waypoints that cannot be reached are dropped.
    viaRoute(world, via, doors) {
        const key = (i, j) => i + ',' + j, ok = (i, j, ni, nj) => {
            if (!this.isFloor(world, ni, nj) || this.offLimits(world, world.roomAt[nj][ni])) return false;
            const a = world.archAt[key(i, j) + '>' + key(ni, nj)];
            return !(a && a.door && (!doors || this.isLocked(world, a))) && !world.gateAt[key(i, j) + '>' + key(ni, nj)];
        };
        const path = (a, b) => {
            const from = { [key(a[0], a[1])]: '' }, q = [a];
            while (q.length) {
                const [i, j] = q.shift();
                if (i === b[0] && j === b[1]) { const out = []; for (let c = key(i, j); c; c = from[c]) out.unshift(c.split(',').map(Number)); return out; }
                for (const [ni, nj] of this.near(world, i, j, true)) { if (key(ni, nj) in from || !ok(i, j, ni, nj)) continue; from[key(ni, nj)] = key(i, j); q.push([ni, nj]); }
            }
            return null;
        };
        let route = [via[0]];
        for (let k = 1; k < via.length; k++) {
            const p = path(route[route.length - 1], via[k]);
            if (p && p.length > 1) route = route.concat(p.slice(1));
        }
        if (route.length < 3) {
            // shut in by doors: he walks to the farthest cell he can reach, and back
            const seen = { [key(via[0][0], via[0][1])]: 0 }, q = [via[0]];
            let far = via[0];
            while (q.length) {
                const [i, j] = q.shift();
                for (const [ni, nj] of this.near(world, i, j, true)) {
                    if (key(ni, nj) in seen || !ok(i, j, ni, nj)) continue;
                    seen[key(ni, nj)] = seen[key(i, j)] + 1;
                    if (seen[key(ni, nj)] > seen[key(far[0], far[1])]) far = [ni, nj];
                    q.push([ni, nj]);
                }
            }
            route = path(via[0], far) || route;
        }
        return route;
    },

    // Floor: '.' a hall, ',' a collector, ':' the main collector, ';' a crawl (#81); '=' a plank walk,
    // '/' a stair's ramp (Storeys.js; 'o', the void, is no floor).
    isFloor(world, i, j) {
        const ch = j >= 0 && j < world.h && i >= 0 && i < world.w ? world.rows[j][i] : '#';
        return ch === '.' || ch === ',' || ch === ':' || ch === ';' || ch === '=' || ch === '/';
    },

    // Relief (2026-12-02, tier 1): cells a step above or below the rest (level.rise, px), the edges with steps
    // (level.treads) and the edges a channel cuts with no bridge over it (level.banks), 'i,j>ni,nj' both ways; the
    // channel itself and its footbridges for the map (InkMap).
    reliefOf(level) {
        if (!level.rise && !level.banks) return null;
        const both = (list) => { const out = new Set(); for (const e of list || []) { out.add(e); out.add(e.split('>').reverse().join('>')); } return out; };
        return { rise: level.rise || {}, treads: both(level.treads), banks: both(level.banks), channel: level.channel || {}, footbridges: level.footbridges || [] };
    },

    // Cells dug later (a crack's hollow, a shortcut's crawl) stand at the height of the cell they open off.
    riseAt(level, i, j) { return (level.rise && level.rise[i + ',' + j]) || 0; },
    setRise(level, cells, r) {
        if (!r) return;
        level.rise = Object.assign({}, level.rise);
        for (const [i, j] of cells) level.rise[i + ',' + j] = r;
    },

    // What stops a step between neighbour cells of one floor: '' nothing; 'ledge' — up a ledge with no steps there
    // (down is a jump, free); 'bank' — over a channel with no bridge.
    edge(world, i, j, ni, nj) {
        const R = world.relief;
        if (!R || Math.abs(ni - i) + Math.abs(nj - j) !== 1) return '';
        const k = i + ',' + j + '>' + ni + ',' + nj;
        if (R.banks.has(k)) return 'bank';
        return (R.rise[ni + ',' + nj] || 0) > (R.rise[i + ',' + j] || 0) && !R.treads.has(k) ? 'ledge' : '';
    },

    // A way there and back (the walkers, the autopath and «every cell leads to the entrance» take only these).
    twoWay(world, i, j, ni, nj) {
        return !this.edge(world, i, j, ni, nj) && !this.edge(world, ni, nj, i, j);
    },

    // The way between floors a step from a cell takes (Storeys.links), or null.
    link(world, i, j, dir) {
        return world.links[i + ',' + j + ':' + dir] || null;
    },

    // Where a step that way leads.
    next(world, i, j, dir) {
        const l = this.link(world, i, j, dir);
        return l ? [l.ni, l.nj] : [i + this.DIRS[dir][0], j + this.DIRS[dir][1]];
    },

    // The neighbour cells by the ways that lead there and back (no jump); walker — an enemy: no rungs.
    near(world, i, j, walker) {
        const out = [];
        for (let dir = 0; dir < 4; dir++) {
            const l = this.link(world, i, j, dir);
            if (l && (l.oneWay || (walker && l.kind === 'ladder'))) continue;
            if (!l && world.relief && !this.twoWay(world, i, j, i + this.DIRS[dir][0], j + this.DIRS[dir][1])) continue;     // a ledge, a channel
            out.push(l ? [l.ni, l.nj] : [i + this.DIRS[dir][0], j + this.DIRS[dir][1]]);
        }
        return out;
    },

    // Can the hero take this loot from where he stands? A room's — from anywhere in that room, a
    // corridor's — from its cell or a neighbour; never while the room's enemy lives.
    lootReach(world, s, l) {
        if (!l) return { ok: false, reason: 'нечего брать' };
        if (this.hostile(world, s, l.room)) return { ok: false, reason: 'сначала враг' };
        if (l.here) return s.i === l.i && s.j === l.j ? { ok: true, reason: '' } : { ok: false, reason: 'далеко, станьте у неё' };
        const near = l.room ? s.room === l.room : Math.max(Math.abs(s.i - l.i), Math.abs(s.j - l.j)) <= 1;
        return near ? { ok: true, reason: '' } : { ok: false, reason: 'далеко — подойдите' };
    },

    // The room at the other end of the arch's corridor: walk the corridor cells from the arch.
    farRoom(world, a) {
        const seen = { [this.key(a.ci, a.cj)]: true }, queue = [[a.ci, a.cj]];
        while (queue.length) {
            const [i, j] = queue.shift();
            for (const [dx, dy] of this.DIRS) {
                const ni = i + dx, nj = j + dy;
                if (!this.isFloor(world, ni, nj)) continue;
                const room = world.roomAt[nj][ni];
                if (room && room !== a.room) return room;
                if (room || seen[this.key(ni, nj)]) continue;
                seen[this.key(ni, nj)] = true;
                queue.push([ni, nj]);
            }
        }
        return '';
    },

    arch(world, i, j, ni, nj) {
        return world.archAt[i + ',' + j + '>' + ni + ',' + nj] || null;
    },

    // Omen kinds of a room: its kind plus the second omen.
    omensOf(world, roomId) {
        const r = world.rooms[roomId];
        if (!r) return ['unknown'];
        return r.extra ? [r.kind, r.extra] : [r.kind];
    },

    // What an arch face says: from the corridor — this room, from the room — the far room.
    omenFace(world, a, fromRoom) {
        return this.omensOf(world, fromRoom ? a.far : a.room);
    },

    // A fresh sortie state at the level start.
    start(world, level) {
        const s = {
            i: level.start.i, j: level.start.j, facing: level.start.facing,
            /** @type {Record<string, boolean>} */
            inked: {},
            /** @type {Record<string, boolean>} */
            open: {},
            /** @type {Record<string, boolean>} */
            seen: {},
            /** @type {Record<string, boolean>} */
            entered: {},
            /** @type {Record<string, boolean>} */
            defeated: {},
            room: '',
            steps: 0,
            actions: 0,         // world actions: steps, opened doors, Привал
            pressure: 0,
            /** @type {Record<string, boolean>} fights already started this sortie */
            fought: {},
            rested: false,
            /** @type {Record<string, boolean>} seam id → open */
            gates: {},
            /** @type {Record<string, boolean>} changed seams not seen since («не проверен») */
            hatch: {},
            /** @type {Record<string, boolean>} */
            gateSeen: {},
            /** @type {Record<string, boolean>} seam id → open, as the hero last saw it */
            gateSaw: {},
            /** @type {Record<string, boolean>} PT 2026-11-20: levers pulled (bridges lowered, grates up) */
            pulled: {},
            shift: { phase: 'idle', left: 0 },   // idle → warn → done
            /** @type {Record<string, { k: number, dir: number, i: number, j: number, facing: number, mode?: string, lost?: number, flee?: boolean }>} M17: where each walker is, what it does (#68) */
            patrols: {},
            /** @type {Record<string, boolean>} walkers giving the hero a head start after «Отступить» */
            waiting: {},
            hold: ''                             // the walker the hero is stepping back from, during that step
        };
        for (const g of world.gates) s.gates[g.id] = !!g.open;
        for (const pt of world.patrols) {
            const k = pt.start || 0, [i, j] = pt.route[k];
            if (pt.route.length < 2) { s.patrols[pt.id] = { k: 0, dir: 1, i, j, facing: pt.face || 0, mode: 'idle', lost: 0 }; continue; }
            const dir = !pt.loop && k >= pt.route.length - 1 ? -1 : 1, [ni, nj] = pt.route[(k + dir) % pt.route.length];
            s.patrols[pt.id] = { k, dir, i, j, facing: this.dirTo(i, j, ni, nj, world), mode: 'idle', lost: 0 };
        }
        this.arrive(world, s);
        return s;
    },

    // The hero stands on a cell: ink it; a room — all of it and its arches at once; a corridor end
    // — the arch it leads to. Events: enterRoom (first), encounter, leaveRoom.
    arrive(world, s) {
        /** @type {Record<string, any>[]} */
        const ev = [];
        s.inked[this.key(s.i, s.j)] = true;
        for (const a of world.arches) if (a.ci === s.i && a.cj === s.j) s.seen[a.id] = true;
        const room = world.roomAt[s.j][s.i];
        if (room && room !== s.room) {
            const r = world.rooms[room];
            for (let j = r.j; j < r.j + r.h; j++) for (let i = r.i; i < r.i + r.w; i++) s.inked[this.key(i, j)] = true;
            for (const a of world.arches) if (a.room === room) s.seen[a.id] = true;
            ev.push({ type: 'enterRoom', room, first: !s.entered[room] });
            s.entered[room] = true;
            // the room's guard at its post fights at once (a guard out chasing — not here; the Shade runs)
            const g = s.patrols[room], home = !g || (world.roomAt[g.j][g.i] === room && !g.flee);
            if (world.enemies[room] && !s.defeated[room] && home) {
                if (!s.fought[room]) { s.fought[room] = true; this.addPressure(world, s, 1, 'fight', ev); }
                ev.push({ type: 'encounter', room, enemy: world.enemies[room] });
            }
        } else if (!room && s.room) {
            ev.push({ type: 'leaveRoom', room: s.room });
        }
        s.room = room;
        // A seam next to the hero is seen: on the map, and a changed one is checked now.
        for (const g of world.gates) {
            if ((g.i === s.i && g.j === s.j) || (g.ni === s.i && g.nj === s.j)) { s.gateSeen[g.id] = true; s.gateSaw[g.id] = !!s.gates[g.id]; delete s.hatch[g.id]; }
        }
        return ev;
    },

    gate(world, i, j, ni, nj) {
        return world.gateAt[i + ',' + j + '>' + ni + ',' + nj] || null;
    },

    addPressure(world, s, n, by, ev) {
        const max = typeof EXPLORE_PRESSURE_MAX !== 'undefined' ? EXPLORE_PRESSURE_MAX : 6;
        const before = s.pressure;
        // 2026-11-26 blood given to a bowl (Devices.hush): a growth swallowed
        if (n > 0 && world.hush && world.hush()) { ev.push({ type: 'hushed', by }); return; }
        s.pressure = Math.max(0, Math.min(max, s.pressure + n));
        if (s.pressure !== before) ev.push({ type: 'pressure', pressure: s.pressure, by });
    },

    // After every world action: the countdown runs, the pair switches, a fresh threshold warns.
    // The action that crossed the threshold does not count (GDD §8.4).
    afterAction(world, s, ev, pressureBefore) {
        const sh = world.shift, max = typeof EXPLORE_PRESSURE_MAX !== 'undefined' ? EXPLORE_PRESSURE_MAX : 6;
        // PT 2026-11-20: the top of Чутьё — the whole tier hunts the hero, and the Шевеление comes again
        if (pressureBefore < max && s.pressure >= max) {
            ev.push({ type: 'hunt' });
            if (sh && s.shift.phase === 'warn') { s.shift.left = 0; s.shift.second = true; }      // the one counting down comes now
            else if (sh && !s.shift.second) s.shift.again = true;
        }
        if (sh && s.shift.again && s.shift.phase !== 'warn') {
            const n = ev.length;
            this.trySwitch(world, s, ev);
            if (ev.slice(n).some(e => e.type === 'shift')) { s.shift.again = false; s.shift.second = true; }
        }
        if (!sh) return;
        if (s.shift.phase === 'warn' && pressureBefore >= sh.warnAt) {
            if (s.shift.left > 0) s.shift.left--;
            if (s.shift.left === 0) this.trySwitch(world, s, ev);
            else ev.push({ type: 'shiftTick', left: s.shift.left });
        }
        if (s.shift.phase === 'idle' && pressureBefore < sh.warnAt && s.pressure >= sh.warnAt) this.warn(world, s, ev);
    },

    warn(world, s, ev) {
        s.shift.phase = 'warn';
        s.shift.left = world.shift.countdown;
        ev.push({ type: 'shiftWarn', left: s.shift.left, pair: world.shift.pair.slice() });
    },

    // The pair flips at once — unless the hero stands at a seam about to close («не внутри героя»).
    trySwitch(world, s, ev) {
        const pair = world.shift.pair;
        const held = pair.some(id => {
            const g = world.gates.find(x => x.id === id);
            return s.gates[id] && ((g.i === s.i && g.j === s.j) || (g.ni === s.i && g.nj === s.j));
        });
        if (held) { ev.push({ type: 'shiftHeld' }); return; }
        const closed = [], opened = [];
        for (const id of pair) {
            s.gates[id] = !s.gates[id];
            (s.gates[id] ? opened : closed).push(id);
            s.hatch[id] = true;
        }
        s.shift.phase = 'done';
        ev.push({ type: 'shift', closed, opened });
    },

    // Привал: in a rest room, once a sortie, not at the top Чутьё; +1 Чутьё, a world action.
    canRest(world, s) {
        const r = world.rooms[s.room];
        const max = typeof EXPLORE_PRESSURE_MAX !== 'undefined' ? EXPLORE_PRESSURE_MAX : 6;
        if (!r || r.kind !== 'rest') return { ok: false, reason: 'здесь не кострище' };
        if (s.rested) return { ok: false, reason: 'кострище уже использовано' };
        if (s.pressure >= max) return { ok: false, reason: 'Чутьё ' + max + ' — отдых запрещён' };
        return { ok: true, reason: '' };
    },

    rest(world, s) {
        /** @type {Record<string, any>[]} */
        const ev = [];
        if (!this.canRest(world, s).ok) return ev;
        const before = s.pressure;
        s.rested = true;
        s.actions++;
        ev.push({ type: 'rest' });
        this.addPressure(world, s, 1, 'rest', ev);
        this.afterAction(world, s, ev, before);
        this.patrolTurn(world, s, ev);
        this.patrolContact(world, s, ev);
        return ev;
    },

    // 2026-11-25 by a campfire (Fires.js) time goes by, a world action each, the hero where he is: he sits down, he
    // waits; burnt — the fire has burnt out, the Vault feels it (+1 Чутьё).
    wait(world, s, burnt) {
        /** @type {Record<string, any>[]} */
        const ev = [], before = s.pressure;
        s.actions++;
        if (burnt) this.addPressure(world, s, 1, 'fire', ev);
        this.afterAction(world, s, ev, before);
        this.patrolTurn(world, s, ev);
        this.patrolContact(world, s, ev);
        return ev;
    },

    // Gym accelerators: +n Чутьё as if from a decision, and the switch now.
    debugPressure(world, s, n) {
        /** @type {Record<string, any>[]} */
        const ev = [];
        const before = s.pressure;
        this.addPressure(world, s, n, 'debug', ev);
        if (world.shift && s.shift.phase === 'idle' && before < world.shift.warnAt && s.pressure >= world.shift.warnAt) this.warn(world, s, ev);
        return ev;
    },

    debugShift(world, s) {
        /** @type {Record<string, any>[]} */
        const ev = [];
        if (!world.shift || s.shift.phase === 'done') return ev;
        s.shift.phase = 'warn';
        s.shift.left = 0;
        this.trySwitch(world, s, ev);
        return ev;
    },

    // Every floor cell reachable from the exit room with these seams (doors open, enemies beatable):
    // the invariant «a way to the entrance always exists» holds when it is ALL floor cells.
    reachable(world, gates) {
        const r = world.exit;
        if (!r) return {};
        const seen = { [this.key(r.i, r.j)]: true }, queue = [[r.i, r.j]];
        while (queue.length) {
            const [i, j] = queue.shift();
            for (const [ni, nj] of this.near(world, i, j, false)) {
                const k = this.key(ni, nj);
                if (seen[k] || !this.isFloor(world, ni, nj)) continue;
                const g = this.gate(world, i, j, ni, nj);
                if (g && !gates[g.id]) continue;
                seen[k] = true;
                queue.push([ni, nj]);
            }
        }
        return seen;
    },

    // The same, once every lever the hero can reach is pulled (PT 2026-11-20: a bridge, a grate are
    // shut until then; the cells behind them still lead to the entrance).
    reachableAll(world, gates) {
        const open = Object.assign({}, gates);
        let reach = this.reachable(world, open);
        for (let more = true; more;) {
            more = false;
            for (const g of world.gates) if (g.lever && !open[g.id] && reach[this.key(g.lever.i, g.lever.j)]) { open[g.id] = true; more = true; }
            if (more) reach = this.reachable(world, open);
        }
        return reach;
    },

    // Where the nearest way up is from the hero's eyes: «впереди», «сзади слева»…
    exitDirection(world, s) {
        const st = world.storeys, row = (j) => (st ? j % st.rows : j), lay = (j) => (st ? Math.floor(j / st.rows) * (st.down ? -1 : 1) : 0);
        const dist = (x) => Math.abs(x.i + x.w / 2 - s.i - 0.5) + Math.abs(row(x.j) + x.h / 2 - row(s.j) - 0.5) + 20 * Math.abs(lay(x.j) - lay(s.j));
        const r = (world.exits || []).slice().sort((a, b) => dist(a) - dist(b))[0] || world.exit;
        if (!r) return '';
        if (world.roomAt[s.j][s.i] === r.id) return 'вы у выхода';
        const dx = r.i + r.w / 2 - (s.i + 0.5), dy = row(r.j) + r.h / 2 - (row(s.j) + 0.5), floors = lay(r.j) - lay(s.j);
        const [fx, fy] = this.DIRS[s.facing];
        const ahead = dx * fx + dy * fy, right = dx * -fy + dy * fx;
        const a = Math.atan2(right, ahead) * 180 / Math.PI;
        const names = ['впереди', 'впереди справа', 'справа', 'сзади справа', 'сзади', 'сзади слева', 'слева', 'впереди слева'];
        return names[(Math.round(a / 45) + 8) % 8] + (floors > 0 ? ', выше' : floors < 0 ? ', ниже' : '');
    },

    // Can the hero step forward (or back, keeping the facing)? { ok, reason, ni, nj, arch }.
    canStep(world, s, back) {
        const dir = (s.facing + (back ? 2 : 0)) % 4, link = this.link(world, s.i, s.j, dir), [ni, nj] = this.next(world, s.i, s.j, dir);
        if (link && back && link.kind !== 'stair') return { ok: false, reason: link.kind === 'ladder' ? 'сзади скобы, повернитесь к ним' : 'сзади край', ni, nj, arch: null };
        if (!this.isFloor(world, ni, nj)) return { ok: false, reason: (world.rows[nj] || '')[ni] === 'o' ? 'обрыв' : (world.rows[nj] || '')[ni] === '!' ? 'решётка вмурована в камень, туда другой путь' : 'стена', ni, nj, arch: null };
        const cut = link ? '' : this.edge(world, s.i, s.j, ni, nj);
        if (cut) return { ok: false, reason: cut === 'bank' ? 'канал, мостика тут нет' : 'уступ, ступени в другом месте', ni, nj, arch: null };
        const arch = this.arch(world, s.i, s.j, ni, nj);
        const g = this.gate(world, s.i, s.j, ni, nj);
        if (g && !s.gates[g.id]) return { ok: false, reason: g.kind === 'bridge' ? 'мостки подняты' : g.kind === 'grate' ? 'решётка опущена' : g.kind === 'sluice' ? (link && link.water ? 'внизу вода, её держит заслонка' : 'заслонка держит воду') : g.kind === 'bolt' ? 'дверь на засове с той стороны' : g.kind === 'ladder' ? (s.i === g.lever.i && s.j === g.lever.j ? 'лестница лежит у стены, её надо поставить' : 'под люком нет лестницы') : g.kind === 'crack' ? 'стена в трещинах, её можно проломить' : 'проход замурован', ni, nj, arch };
        if (arch && arch.door && !s.open[arch.id]) return { ok: false, reason: 'дверь закрыта', ni, nj, arch };
        return { ok: true, reason: '', ni, nj, arch, link };
    },

    step(world, s, back) {
        const can = this.canStep(world, s, back);
        if (!can.ok) return [{ type: 'blocked', reason: can.reason, arch: can.arch ? can.arch.id : '' }];
        const before = s.pressure, jump = !can.link && !!world.relief && !this.twoWay(world, s.i, s.j, can.ni, can.nj);
        s.i = can.ni;
        s.j = can.nj;
        s.steps++;
        s.actions++;
        /** @type {Record<string, any>[]} */
        const ev = [Object.assign({ type: 'step', back: !!back }, can.link ? { way: can.link.kind, up: can.link.up, hurt: can.link.hurt } : {}, jump ? { ledge: true } : {}), ...this.arrive(world, s)];
        // The pair switches after the step and before its fight: the encounter goes last. Then the
        // patrols: the hero walked into one — a fight; else they take their step.
        const fight = ev.filter(e => e.type === 'encounter');
        const rest = ev.filter(e => e.type !== 'encounter');
        this.afterAction(world, s, rest, before);
        if (!fight.length) this.patrolContact(world, s, fight);
        if (!fight.length) { this.patrolTurn(world, s, rest); this.patrolContact(world, s, fight); }
        return rest.concat(fight);
    },

    // «Отступить» from a walker's fight (PT-18): a step back that the walker lets him have (it neither
    // moves nor fights in it); then it gives him a head start and chases (s.waiting, patrolTurn).
    retreat(world, s, id) {
        if (s.patrols[id]) s.waiting[id] = true;
        s.hold = id;
        const ev = this.step(world, s, true);
        s.hold = '';
        return ev;
    },

    // The Shade breaks out of a fight (PT 2026-11-19): he does not vanish — he runs n cells at once
    // for a head start and keeps running from the hero (fleeStep) until a dead end or a shut door
    // corners him. Events: patrolMove.
    bolt(world, s, id, n) {
        const ps = s.patrols[id], pt = world.patrols.find(p => p.id === id);
        /** @type {Record<string, any>[]} */
        const ev = [];
        if (!ps || !pt) return ev;
        ps.flee = true;
        ps.mode = 'idle';
        delete s.waiting[id];
        for (let k = 0; k < n; k++) {
            const p = this.pathTo(world, s, ps.i, ps.j, s.i, s.j, 40), at = ps.i + ',' + ps.j;
            this.fleeStep(world, s, pt, ps, p ? p.length : 99, ev);
            if (ps.i + ',' + ps.j === at) break;
        }
        return ev;
    },

    // Turning is free: no world action (GDD §3.1).
    turn(s, d) {
        s.facing = (s.facing + d + 4) % 4;
    },

    // The closed door right ahead, or null.
    doorAhead(world, s) {
        const [ni, nj] = this.next(world, s.i, s.j, s.facing);
        const a = this.arch(world, s.i, s.j, ni, nj);
        return a && a.door && !s.open[a.id] ? a : null;
    },

    // Is the arch's lock still shut? world.locked(id) — the scene's answer (the profile's); none — it is.
    isLocked(world, a) {
        return !!(a && a.lock && (!world.locked || world.locked(a.lock)));
    },

    openDoor(world, s) {
        const a = this.doorAhead(world, s);
        if (!a || this.isLocked(world, a)) return [];
        const before = s.pressure;
        s.open[a.id] = true;
        s.seen[a.id] = true;
        s.actions++;
        /** @type {Record<string, any>[]} */
        const ev = [{ type: 'door', arch: a.id }];
        this.afterAction(world, s, ev, before);
        this.patrolTurn(world, s, ev);
        this.patrolContact(world, s, ev);
        return ev;
    },

    // An open door the hero may shut (#61): on an arch of the cell he stands in.
    canCloseDoor(world, s, archId) {
        const a = world.arches.find(x => x.id === archId);
        if (!a || !a.door || !s.open[a.id]) return null;
        return (a.i === s.i && a.j === s.j) || (a.ci === s.i && a.cj === s.j) ? a : null;
    },

    // Shut it: a world action, like opening.
    closeDoor(world, s, archId) {
        const a = this.canCloseDoor(world, s, archId);
        if (!a) return [];
        const before = s.pressure;
        delete s.open[a.id];
        s.actions++;
        /** @type {Record<string, any>[]} */
        const ev = [{ type: 'doorClosed', arch: a.id }];
        this.afterAction(world, s, ev, before);
        this.patrolTurn(world, s, ev);
        this.patrolContact(world, s, ev);
        return ev;
    },

    // --- Levers (PT 2026-11-20) ---------------------------------------------------------------
    // A bridge over a pit stands raised, a grate is down. A lever in the wall of the cell before it
    // lowers the bridge; a hidden button (a stone that sits a little out of the wall) raises the
    // grate. It stays so for the Moon (s.pulled). The hero pulls it standing in that cell: a world action.

    lever(world, id) {
        return world.gates.find(g => g.id === id && g.lever) || null;
    },

    canPull(world, s, id) {
        const g = this.lever(world, id);
        if (!g) return { ok: false, reason: '' };
        if (s.gates[id]) return { ok: false, reason: g.kind === 'bridge' ? 'мостки уже опущены' : g.kind === 'sluice' ? 'вода уже спущена' : g.kind === 'bolt' ? 'засов уже снят' : g.kind === 'ladder' ? 'лестница уже стоит' : 'решётка уже поднята' };
        if (s.i !== g.lever.i || s.j !== g.lever.j) return { ok: false, reason: 'не дотянуться, подойдите ближе' };
        return { ok: true, reason: '' };
    },

    pull(world, s, id) {
        /** @type {Record<string, any>[]} */
        const ev = [];
        if (!this.canPull(world, s, id).ok) return ev;
        const g = this.lever(world, id), before = s.pressure;
        s.gates[id] = true;
        s.pulled[id] = true;
        s.gateSeen[id] = true;
        s.gateSaw[id] = true;
        s.actions++;
        ev.push({ type: 'lever', id, kind: g.kind });
        this.afterAction(world, s, ev, before);
        this.patrolTurn(world, s, ev);
        this.patrolContact(world, s, ev);
        return ev;
    },

    // --- Patrols (M17, #66) -------------------------------------------------------------------

    // Can a patrol pass between two neighbour cells: no shut door, no sealed seam (it opens nothing);
    // pt — the walker: one with `doors` (the Shade, PT 2026-11-20) opens a shut door.
    passable(world, s, i, j, ni, nj, pt) {
        if (world.relief && !this.twoWay(world, i, j, ni, nj)) return false;
        const a = this.arch(world, i, j, ni, nj);
        if (a && a.door && !s.open[a.id] && (!(pt && pt.doors) || this.isLocked(world, a))) return false;
        const g = this.gate(world, i, j, ni, nj);
        return !(g && !s.gates[g.id]);
    },

    // PT 2026-11-20: how far the enemies hear the hero at this Чутьё (cells; Infinity — they hunt him). 2026-11-25
    // s.noise — the cells his armour adds (a quiet Vault hears it too: over the cell it notices anybody at).
    hearing(s) {
        const U = 'undefined', base = this.hearingOf(s), n = s.noise || 0;
        if (!n || base === Infinity) return base;
        return Math.max(base, typeof EXPLORE_SIGHT !== U ? EXPLORE_SIGHT : 1) + n;
    },

    hearingOf(s) {
        const U = 'undefined', p = s.pressure, max = typeof EXPLORE_PRESSURE_MAX !== U ? EXPLORE_PRESSURE_MAX : 6;
        if (p >= max) return Infinity;
        if (p >= 5) return typeof EXPLORE_HEAR_5 !== U ? EXPLORE_HEAR_5 : 10;
        if (p >= 4) return typeof EXPLORE_HEAR_4 !== U ? EXPLORE_HEAR_4 : 5;
        if (p >= 3) return typeof EXPLORE_HEAR_3 !== U ? EXPLORE_HEAR_3 : 3;
        return 0;
    },

    aiParams() {
        const U = 'undefined';
        return {
            sight: typeof EXPLORE_SIGHT !== U ? EXPLORE_SIGHT : 1,
            leash: typeof EXPLORE_LEASH !== U ? EXPLORE_LEASH : 7,
            flee: typeof EXPLORE_FLEE !== U ? EXPLORE_FLEE : 4,
            tether: typeof EXPLORE_BOSS_TETHER !== U ? EXPLORE_BOSS_TETHER : 2
        };
    },

    // A bell rang where the hero stands (2026-11-25, Traps.js): Чутьё +1, every walker within n cells comes to it; the
    // Shade runs from the hero, never to him. A world action's end is the step's own.
    ring(world, s, n) {
        /** @type {Record<string, any>[]} */
        const ev = [], before = s.pressure;
        this.addPressure(world, s, 1, 'bell', ev);
        this.afterAction(world, s, ev, before);
        this.alarm(world, s, s.i, s.j, n, ev);
        return ev;
    },

    // A sound at a cell: every walker with a way of n cells to it takes up the chase.
    alarm(world, s, i, j, n, ev) {
        for (const pt of world.patrols) {
            const ps = s.patrols[pt.id];
            if (!ps || s.defeated[pt.id] || ps.flee || ps.mode === 'chase') continue;
            const p = this.pathTo(world, s, ps.i, ps.j, i, j, n, pt);
            if (!p || !p.length) continue;
            ps.mode = 'chase';
            ps.lost = 0;
            ev.push({ type: 'chase', id: pt.id, kind: pt.kind || 'shnyr', heard: true });
        }
    },

    // The shortest way between two cells over floor a walker may pass (doors and seams as they are):
    // the cells after the start, up to max steps; null — no way that short.
    pathTo(world, s, fi, fj, ti, tj, max, pt) {
        if (fi === ti && fj === tj) return [];
        const start = this.key(fi, fj), goal = this.key(ti, tj);
        /** @type {Record<string, string>} */
        const from = { [start]: '' };
        let frontier = [[fi, fj]];
        for (let d = 0; d < max && frontier.length; d++) {
            const next = [];
            for (const [i, j] of frontier) {
                for (const [ni, nj] of this.near(world, i, j, !!pt)) {
                    const k = this.key(ni, nj);
                    if (k in from || !this.isFloor(world, ni, nj) || !this.passable(world, s, i, j, ni, nj, pt)) continue;
                    from[k] = this.key(i, j);
                    if (k === goal) {
                        const path = [];
                        for (let c = goal; c !== start; c = from[c]) path.unshift(c.split(',').map(Number));
                        return path;
                    }
                    next.push([ni, nj]);
                }
            }
            frontier = next;
        }
        return null;
    },

    // A walker steps into a neighbour cell, facing where it goes; one that opens doors opens the shut
    // door between (world, s, pt given — the view swings it: walkerDoor).
    moveWalker(ps, cell, id, ev, world, s, pt) {
        if (world && pt && pt.doors) this.walkerDoor(world, s, ps.i, ps.j, cell[0], cell[1], id, ev);
        ps.facing = this.dirTo(ps.i, ps.j, cell[0], cell[1], world);
        ps.i = cell[0];
        ps.j = cell[1];
        ev.push({ type: 'patrolMove', id, i: ps.i, j: ps.j, facing: ps.facing });
    },

    walkerDoor(world, s, i, j, ni, nj, id, ev) {
        const a = this.arch(world, i, j, ni, nj);
        if (!a || !a.door || s.open[a.id]) return;
        s.open[a.id] = true;
        ev.push({ type: 'walkerDoor', arch: a.id, id });
    },

    // The Shade with your bag (#68): to the neighbour cell farthest from the hero; none farther —
    // cornered: he turns to face him.
    fleeStep(world, s, pt, ps, d, ev) {
        let best = null, bestD = d;
        for (const [ni, nj] of this.near(world, ps.i, ps.j, true)) {
            if (!this.isFloor(world, ni, nj) || !this.passable(world, s, ps.i, ps.j, ni, nj, pt) || (ni === s.i && nj === s.j)) continue;
            const p = this.pathTo(world, s, s.i, s.j, ni, nj, 30), dd = p ? p.length : 99;
            if (dd > bestD) { bestD = dd; best = [ni, nj]; }
        }
        if (best) this.moveWalker(ps, best, pt.id, ev, world, s, pt);
        else {
            const p = this.pathTo(world, s, ps.i, ps.j, s.i, s.j, 2);
            if (p && p.length === 1) { ps.facing = this.dirTo(ps.i, ps.j, s.i, s.j, world); ev.push({ type: 'patrolMove', id: pt.id, i: ps.i, j: ps.j, facing: ps.facing, blocked: true }); }
        }
    },

    // Every walker that is free takes its step (#66, #68): one that noticed the hero chases him (or
    // runs, the Shade), one that lost him walks back, the rest keep their round — a patrol on along
    // its route, back at its ends, a shut way turning it round; a guard stands. Events: patrolMove,
    // chase (a walker has just taken up the chase — the view says so: the hero may not see it).
    patrolTurn(world, s, ev) {
        const P = this.aiParams(), hear = this.hearing(s), hunt = hear === Infinity;
        // Чутьё (PT 2026-11-20): the enemies notice the hero as far as they hear him, and keep after him farther
        const notice = Math.max(P.sight, hunt ? 0 : hear), leash = hunt ? Infinity : Math.max(P.leash, hear + 2);
        const reach = hunt ? world.w + world.h + 40 : Math.max(leash, P.flee) + 1;
        s.tick = (s.tick || 0) + 1;
        for (const pt of world.patrols) {
            const ps = s.patrols[pt.id];
            if (!ps || s.defeated[pt.id]) continue;
            const toHero = this.pathTo(world, s, ps.i, ps.j, s.i, s.j, reach, pt);
            const d = toHero ? toHero.length : Infinity;
            if (pt.id === s.hold) continue;               // the hero is stepping back from it right now
            if (s.waiting[pt.id]) {                       // a head start: stands while he is near, turns to him beside it
                if (d <= 2) {
                    if (d === 1 && !this.facesHero(world, s, ps)) { ps.facing = this.dirTo(ps.i, ps.j, s.i, s.j, world); ev.push({ type: 'patrolMove', id: pt.id, i: ps.i, j: ps.j, facing: ps.facing, blocked: true }); }
                    continue;
                }
                delete s.waiting[pt.id];                  // he is away — after him
                ps.mode = 'chase';
                ps.lost = 0;
                ev.push({ type: 'chase', id: pt.id, kind: pt.kind || 'shnyr' });
            }
            if (this.facesHero(world, s, ps)) continue;
            if ((pt.kind === 'rotter' || pt.kind === 'tibo') && s.tick % 2) continue;   // the Gnilets (and Тибо) is slow
            if (ps.flee) { if (d <= P.flee) this.fleeStep(world, s, pt, ps, d, ev); continue; }
            if (d <= notice || (hunt && toHero)) {
                if (ps.mode !== 'chase') ev.push({ type: 'chase', id: pt.id, kind: pt.kind || 'shnyr', heard: d > P.sight, hunt });
                ps.mode = 'chase';
                ps.lost = 0;
            }
            if (ps.mode === 'chase') {
                if (d <= leash && pt.tether != null && !hunt) {
                    const [pi, pj] = pt.route[0], next = toHero[0];
                    if (Math.abs(next[0] - pi) + Math.abs(next[1] - pj) > pt.tether) {
                        // at the end of his tether: he stands and watches the hero go
                        const f = this.dirTo(ps.i, ps.j, next[0], next[1], world);
                        if (f >= 0 && f !== ps.facing) { ps.facing = f; ev.push({ type: 'patrolMove', id: pt.id, i: ps.i, j: ps.j, facing: f, blocked: true }); }
                        if (++ps.lost >= 3) ps.mode = 'home';
                        continue;
                    }
                }
                if (d <= leash && toHero && toHero.length) {
                    this.moveWalker(ps, toHero[0], pt.id, ev, world, s, pt);
                    if (world.snare) world.snare(pt, ps, d, ev);      // in a hurry he does not look under his feet (Traps.snare)
                    continue;
                }
                if (++ps.lost >= 2) ps.mode = 'home';
                else continue;
            }
            if (ps.mode === 'home') {
                const [hi, hj] = pt.route[ps.k];
                if (ps.i === hi && ps.j === hj) { ps.mode = 'idle'; if (pt.guard) ps.facing = pt.face || 0; }
                else {
                    const back = this.pathTo(world, s, ps.i, ps.j, hi, hj, 40, pt);
                    if (back) { this.moveWalker(ps, back[0], pt.id, ev, world, s, pt); continue; }
                    ps.mode = 'idle';
                }
            }
            if (pt.route.length < 2) continue;          // a guard at its post
            let next = ps.k + ps.dir;
            if (next < 0 || next >= pt.route.length) {
                if (pt.loop) next = (next + pt.route.length) % pt.route.length;     // round the loop
                else { ps.dir = -ps.dir; next = ps.k + ps.dir; }
            }
            const [ni, nj] = pt.route[next];
            if (!this.passable(world, s, ps.i, ps.j, ni, nj, pt)) {
                ps.dir = -ps.dir;
                ps.facing = (ps.facing + 2) % 4;
                ev.push({ type: 'patrolMove', id: pt.id, i: ps.i, j: ps.j, facing: ps.facing, blocked: true });
                continue;
            }
            if (pt.doors) this.walkerDoor(world, s, ps.i, ps.j, ni, nj, pt.id, ev);
            ps.facing = this.dirTo(ps.i, ps.j, ni, nj, world);
            Object.assign(ps, { i: ni, j: nj, k: next });
            ev.push({ type: 'patrolMove', id: pt.id, i: ni, j: nj, facing: ps.facing });
        }
    },

    // The patrol stands in front of the hero, facing him, with nothing shut between them.
    facesHero(world, s, ps) {
        const [ni, nj] = this.next(world, ps.i, ps.j, ps.facing), l = this.link(world, ps.i, ps.j, ps.facing);
        return ni === s.i && nj === s.j && !(l && l.kind !== 'stair') && this.passable(world, s, ps.i, ps.j, s.i, s.j);
    },

    // A patrol meets the hero (in his cell, or facing him from the next one): a fight — the first
    // start of it adds Чутьё, as a room's does. Pushes into `out` (the encounter goes last).
    patrolContact(world, s, out) {
        for (const pt of world.patrols) {
            const ps = s.patrols[pt.id];
            if (!ps || s.defeated[pt.id] || pt.id === s.hold) continue;
            // the fleeing Shade is caught once the hero gets right next to him (#68: he cannot keep away)
            const beside = Math.abs(ps.i - s.i) + Math.abs(ps.j - s.j) === 1 && this.passable(world, s, ps.i, ps.j, s.i, s.j);
            if (!((ps.i === s.i && ps.j === s.j) || this.facesHero(world, s, ps) || (ps.flee && beside))) continue;
            delete s.waiting[pt.id];
            if (!s.fought[pt.id]) { s.fought[pt.id] = true; this.addPressure(world, s, 1, 'fight', out); }
            out.push({ type: 'encounter', room: pt.id, enemy: pt.kind || 'shnyr', patrol: true });
            return;
        }
    },

    // A room the hero must not walk into on autopath: a living enemy there (GDD §3.1).
    hostile(world, s, roomId) {
        return !!(roomId && world.enemies[roomId] && !s.defeated[roomId]);
    },

    // Autopath: the shortest way over INKED cells only, through open doors and seams open when last
    // seen, never into a room with a living enemy (the room the hero stands in is fine — he may
    // leave it). [] — already there; null — no known way.
    route(world, s, ti, tj) {
        if (!s.inked[this.key(ti, tj)]) return null;
        // 2026-11-26 the cells that hurt (Hazards.js): round them when there is a way round, else through
        if (world.avoid && world.avoid.size && !world.avoid.has(this.key(ti, tj))) {
            const round = this.routeBy(world, s, ti, tj, world.avoid);
            if (round) return round;
        }
        return this.routeBy(world, s, ti, tj, null);
    },

    routeBy(world, s, ti, tj, avoid) {
        const start = this.key(s.i, s.j), goal = this.key(ti, tj);
        if (start === goal) return [];
        /** @type {Record<string, string>} */
        const from = { [start]: '' };
        const queue = [[s.i, s.j]];
        while (queue.length) {
            const [i, j] = queue.shift();
            for (const [ni, nj] of this.near(world, i, j, false)) {
                const k = this.key(ni, nj);
                if (k in from || !s.inked[k] || !this.isFloor(world, ni, nj) || (avoid && avoid.has(k))) continue;
                const a = this.arch(world, i, j, ni, nj);
                if (a && a.door && !s.open[a.id]) continue;
                const g = this.gate(world, i, j, ni, nj);
                if (g && !(g.id in s.gateSaw ? s.gateSaw[g.id] : s.gates[g.id])) continue;
                const room = world.roomAt[nj][ni];
                if (room !== s.room && this.hostile(world, s, room)) continue;
                from[k] = this.key(i, j);
                if (k === goal) {
                    const path = [];
                    for (let c = goal; c !== start; c = from[c]) path.unshift(c.split(',').map(Number));
                    return path;
                }
                queue.push([ni, nj]);
            }
        }
        return null;
    },

    // The moves that take a hero facing `facing` one cell in direction `dir`.
    movesTo(facing, dir) {
        const d = (dir - facing + 4) % 4;
        return d === 0 ? ['forward'] : d === 1 ? ['right', 'forward'] : d === 3 ? ['left', 'forward'] : ['right', 'right', 'forward'];
    },

    // Direction from a cell to its neighbour (world — by the ways between floors too); -1 — not one.
    dirTo(i, j, ni, nj, world) {
        if (world) for (let dir = 0; dir < 4; dir++) { const l = this.link(world, i, j, dir); if (l && l.ni === ni && l.nj === nj) return dir; }
        return this.DIRS.findIndex(([dx, dy]) => i + dx === ni && j + dy === nj);
    }
};
