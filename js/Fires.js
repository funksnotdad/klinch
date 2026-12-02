// Fires.js — the campfires of the Vault (2026-11-25, the author's rule), pure JS: no Babylon, no DOM. A fire burns
// in every tier's camp room for sure and, this Moon or not, in some of the quiet rooms (the Moon's dice). The hero
// sits down by it and heals as long as he sits: from nothing to full in a minute (SORTIE_FIRE_SEC), less when there
// is less to heal. He gets up when he likes, or when he is whole: the fire goes on burning, he may come back to it.
// A fire has so much in it (SORTIE_FIRE_HP, taken in parts too): that given away, it burns out till the next Moon,
// and only then Чутьё grows by one. Time goes while he sits: every SORTIE_FIRE_STEP seconds the walkers of the tier
// take a step (Explore.wait), one that comes up breaks it off.
// The profile keeps what is given: profile.fires { id: HP left in it }, 0 — out; a new Moon forgets it.

/** The quiet rooms a fire may burn in, by tier. @type {Record<number, string[]>} */
const FIRE_ROOMS = {
    1: ['K2', 'U3', 'X3', 'V1', 'N5', 'SN6', 'QP', 'QR'],
    2: ['2N1', '2N5', '2N7', '2N8'],
    3: ['3N1', '3N5', '3N9', '3W1'],
    4: ['4N3', '4N6', '4N10', '4N9'],
    5: ['5N3', '5N4', '5N2']
};

/** @satisfies {Record<string, any>} */
const Fires = {
    params() {
        const U = 'undefined';
        return {
            sec: typeof SORTIE_FIRE_SEC !== U ? SORTIE_FIRE_SEC : 60,
            hp: typeof SORTIE_FIRE_HP !== U ? SORTIE_FIRE_HP : 60,
            step: typeof SORTIE_FIRE_STEP !== U ? SORTIE_FIRE_STEP : 6,
            chance: typeof SORTIE_FIRE_CHANCE !== U ? SORTIE_FIRE_CHANCE : 30,
            restSec: typeof SORTIE_REST_SEC !== U ? SORTIE_REST_SEC : 150,
            restTurnHp: typeof SORTIE_REST_TURN_HP !== U ? SORTIE_REST_TURN_HP : 3
        };
    },

    // Does a fire burn in this room this Moon?
    lit(profile, room, tier) {
        if (room.kind === 'rest') return true;
        if (!(FIRE_ROOMS[tier] || []).includes(room.id)) return false;
        return Sortie.roll(profile, 'fire_' + room.id, 31) * 100 < this.params().chance;
    },

    // The HP left in a fire.
    left(profile, id) {
        const f = profile.fires || {};
        return id in f ? f[id] : this.params().hp;
    },

    // How high it burns, 0..1.
    high(profile, id) {
        return Math.max(0, Math.min(1, this.left(profile, id) / this.params().hp));
    },

    // Where it stands: of the corners of the room's middle cells the one farthest from what stands there (the props,
    // the posts, the chests, the barrels), nearer the middle of the room when alike.
    spot(level, room) {
        const flat = new Set(['boards', 'beam', 'timber_arch', 'rib', 'frame', 'mud', 'puddle', 'straw', 'leaves', 'chalk', 'flour_trail', 'skyhole', 'vines', 'roots', 'lantern_hang', 'sconce', 'bay', 'shaft', 'lantern_wall']);
        const things = (level.props || []).filter(p => !flat.has(p.t)).concat(level.loot || [], level.spots || [])
            .filter(p => p.i >= room.i - 1 && p.i <= room.i + room.w && p.j >= room.j - 1 && p.j <= room.j + room.h).map(p => [p.i + (p.dx || 0), p.j + (p.dy || 0)]);
        const mi = room.i + (room.w - 1) / 2, mj = room.j + (room.h - 1) / 2;
        let best = null, score = -Infinity;
        for (let j = Math.floor(mj); j <= Math.ceil(mj); j++) for (let i = Math.floor(mi); i <= Math.ceil(mi); i++)
            for (const [x, y] of [[0.26, 0.26], [-0.26, 0.26], [0.26, -0.26], [-0.26, -0.26]]) {        // (off the lines the hero walks)
                const d = things.length ? Math.min(0.45, ...things.map(([a, b]) => Math.hypot(a - i - x, b - j - y))) : 0.45;
                const v = d - 0.06 * Math.hypot(i + x - mi, j + y - mj);
                if (v > score + 1e-6) { score = v; best = { i, j, dx: x, dy: y }; }
            }
        return best;
    },

    // The fires of a tier this Moon: { id, room, i, j, dx, dy }.
    of(profile, level, tier) {
        return (level.rooms || []).filter(r => this.lit(profile, r, tier)).map(r => Object.assign({ id: 'fire_' + r.id, room: r.id }, this.spot(level, r)));
    },

    // The level with them: what the view builds, and their light.
    light(profile, level, tier) {
        const fires = this.of(profile, level, tier), cell = level.cell || 800;
        return Object.assign({}, level, { fires, lights: (level.lights || []).concat(fires.map(f => ({ i: f.i, j: f.j, dx: f.dx * cell, dy: f.dy * cell, h: 70, scale: 1.7, fire: f.id, off: this.left(profile, f.id) <= 0 }))) });
    },

    // The fire the hero can sit by from where he stands: that of his room.
    near(level, world, s) {
        return s.room ? (level.fires || []).find(f => f.room === s.room) || null : null;
    },

    canSit(profile, sortie, level, world, s, id) {
        const f = (level.fires || []).find(x => x.id === id), max = typeof EXPLORE_PRESSURE_MAX !== 'undefined' ? EXPLORE_PRESSURE_MAX : 6;
        if (!f) return { ok: false, reason: 'здесь нет костра' };
        if (s.room !== f.room) return { ok: false, reason: 'далеко, подойдите ближе' };
        if (this.left(profile, id) <= 0) return { ok: false, reason: 'костёр догорел, до следующей Луны его не разжечь' };
        if (Explore.hostile(world, s, s.room)) return { ok: false, reason: 'сначала враг' };
        if (sortie.hp >= sortie.hpMax) return { ok: false, reason: 'HP и так полны' };
        if (s.pressure >= max) return { ok: false, reason: 'Чутьё ' + max + ', Хранилище не даст присесть' };
        return { ok: true, reason: '' };
    },

    // dt seconds by the fire; acc — the part of a hit point not healed yet (kept by the caller in `st`).
    // { healed, out, full } — out: the fire has given all it had; full: the hero is whole (it may be both).
    sit(profile, sortie, id, st, dt) {
        const p = this.params(), left = this.left(profile, id);
        profile.fires = profile.fires || {};
        st.acc = (st.acc || 0) + dt * sortie.hpMax / p.sec;
        const n = Math.max(0, Math.min(Math.floor(st.acc + 1e-9), sortie.hpMax - sortie.hp, left));
        st.acc -= n;
        if (n) {
            sortie.hp += n;
            profile.fires[id] = left - n;
        }
        return { healed: n, out: this.left(profile, id) <= 0, full: sortie.hp >= sortie.hpMax };
    },

    // 2026-12-02 a rest anywhere (no fire): slower than a fire. Where he can sit down: { ok, reason }.
    canRest(sortie, world, s) {
        const max = typeof EXPLORE_PRESSURE_MAX !== 'undefined' ? EXPLORE_PRESSURE_MAX : 6;
        if (sortie.hp >= sortie.hpMax) return { ok: false, reason: 'HP и так полны' };
        if (s.room && Explore.hostile(world, s, s.room)) return { ok: false, reason: 'сначала враг' };
        if (s.pressure >= max) return { ok: false, reason: 'Чутьё ' + max + ', Хранилище не даст присесть' };
        return { ok: true, reason: '' };
    },

    // dt seconds of such a rest: { healed, turns, full }. turns: the walkers' steps due (every restTurnHp HP, kept in st.turnAcc).
    restSit(sortie, st, dt) {
        const p = this.params();
        st.acc = (st.acc || 0) + dt * sortie.hpMax / p.restSec;
        const n = Math.max(0, Math.min(Math.floor(st.acc + 1e-9), sortie.hpMax - sortie.hp));
        st.acc -= n;
        sortie.hp += n;
        st.turnAcc = (st.turnAcc || 0) + n;
        const turns = Math.floor(st.turnAcc / p.restTurnHp);
        st.turnAcc -= turns * p.restTurnHp;
        return { healed: n, turns, full: sortie.hp >= sortie.hpMax };
    },

    // Seconds to sit till the hero is whole (or the fire has nothing left).
    secondsLeft(profile, sortie, id, st) {
        const n = Math.min(sortie.hpMax - sortie.hp, this.left(profile, id)) - ((st && st.acc) || 0);
        return Math.max(0, n * this.params().sec / sortie.hpMax);
    }
};
