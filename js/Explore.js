// Explore.js — exploration on the grid (M03, GDD §3.1, §8.1–8.2), pure JS: no Babylon, no DOM.
// The world (Explore.build) is derived from a level record: floor cells, rooms (rects), ARCHES
// where a room cell meets a corridor cell, a DOOR on the arches the level lists (room.doors — the
// rooms behind them; PT-07: not every passage) and OMENS: an arch has two faces — from the corridor it names THIS room,
// from inside the room it names the room at the other end of the corridor (GDD: "the nearest room
// behind it, not the whole branch"). All omens of P0 are true.
// The state is plain data (saves, M08): hero cell and facing, inked cells, open doors, seen
// arches, rooms entered, defeated enemies. Commands return events for the view.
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
    unknown: { glyph: '?', name: 'Неизвестно' }
};

/** @satisfies {Record<string, any>} */
const Explore = {
    DIRS: [[0, -1], [1, 0], [0, 1], [-1, 0]],

    key(i, j) { return i + ',' + j; },

    // The world from a level record: never changes during a sortie (M04 will switch pairs).
    build(level) {
        const rows = level.map, h = rows.length, w = Math.max(...rows.map(r => r.length));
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
        for (const d of level.dummies || []) if (d.room) enemies[d.room] = d.kind || 'goblin';
        const world = { w, h, rows, roomAt, rooms, enemies, arches: [], archAt: {} };
        for (const r of level.rooms || []) {
            for (let j = r.j; j < r.j + r.h; j++) {
                for (let i = r.i; i < r.i + r.w; i++) {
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
        for (const a of world.arches) {
            a.far = this.farRoom(world, a);
            a.door = (world.rooms[a.room].doors || []).includes(a.far);
        }
        return world;
    },

    isFloor(world, i, j) {
        return j >= 0 && j < world.h && i >= 0 && i < world.w && world.rows[j][i] === '.';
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
            actions: 0          // world actions: steps and opened doors (Гнёт, M04, counts these)
        };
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
            if (world.enemies[room] && !s.defeated[room]) ev.push({ type: 'encounter', room, enemy: world.enemies[room] });
        } else if (!room && s.room) {
            ev.push({ type: 'leaveRoom', room: s.room });
        }
        s.room = room;
        return ev;
    },

    // Can the hero step forward (or back, keeping the facing)? { ok, reason, ni, nj, arch }.
    canStep(world, s, back) {
        const [dx, dy] = this.DIRS[(s.facing + (back ? 2 : 0)) % 4];
        const ni = s.i + dx, nj = s.j + dy;
        if (!this.isFloor(world, ni, nj)) return { ok: false, reason: 'стена', ni, nj, arch: null };
        const arch = this.arch(world, s.i, s.j, ni, nj);
        if (arch && arch.door && !s.open[arch.id]) return { ok: false, reason: 'дверь закрыта', ni, nj, arch };
        return { ok: true, reason: '', ni, nj, arch };
    },

    step(world, s, back) {
        const can = this.canStep(world, s, back);
        if (!can.ok) return [{ type: 'blocked', reason: can.reason, arch: can.arch ? can.arch.id : '' }];
        s.i = can.ni;
        s.j = can.nj;
        s.steps++;
        s.actions++;
        return [{ type: 'step', back: !!back }].concat(this.arrive(world, s));
    },

    // Turning is free: no world action (GDD §3.1).
    turn(s, d) {
        s.facing = (s.facing + d + 4) % 4;
    },

    // The closed door right ahead, or null.
    doorAhead(world, s) {
        const [dx, dy] = this.DIRS[s.facing];
        const a = this.arch(world, s.i, s.j, s.i + dx, s.j + dy);
        return a && a.door && !s.open[a.id] ? a : null;
    },

    openDoor(world, s) {
        const a = this.doorAhead(world, s);
        if (!a) return [];
        s.open[a.id] = true;
        s.seen[a.id] = true;
        s.actions++;
        return [{ type: 'door', arch: a.id }];
    },

    // A room the hero must not walk into on autopath: a living enemy there (GDD §3.1).
    hostile(world, s, roomId) {
        return !!(roomId && world.enemies[roomId] && !s.defeated[roomId]);
    },

    // Autopath: the shortest way over INKED cells only, through open doors, never into a room with a
    // living enemy (the room the hero stands in is fine — he may leave it). [] — already there;
    // null — no known way.
    route(world, s, ti, tj) {
        if (!s.inked[this.key(ti, tj)]) return null;
        const start = this.key(s.i, s.j), goal = this.key(ti, tj);
        if (start === goal) return [];
        /** @type {Record<string, string>} */
        const from = { [start]: '' };
        const queue = [[s.i, s.j]];
        while (queue.length) {
            const [i, j] = queue.shift();
            for (const [dx, dy] of this.DIRS) {
                const ni = i + dx, nj = j + dy, k = this.key(ni, nj);
                if (k in from || !s.inked[k] || !this.isFloor(world, ni, nj)) continue;
                const a = this.arch(world, i, j, ni, nj);
                if (a && a.door && !s.open[a.id]) continue;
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

    // Direction from a cell to its neighbour.
    dirTo(i, j, ni, nj) {
        return this.DIRS.findIndex(([dx, dy]) => i + dx === ni && j + dy === nj);
    }
};
