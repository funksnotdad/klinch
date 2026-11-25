// Fires.js — the campfires of the Vault (2026-11-25, the author's rule), pure JS: no Babylon, no DOM. A fire burns
// in every tier's camp room for sure and, this Moon or not, in some of the quiet rooms (the Moon's dice). The hero
// sits down by it and heals as long as he sits: from nothing to full in a minute (SORTIE_FIRE_SEC), less when there
// is less to heal. Full, or the wood spent (a fire has that minute of wood in it, sitting in parts too) — it goes
// out till the next Moon. Sitting down is noise (Чутьё +1, once a fire) and time goes: every SORTIE_FIRE_STEP seconds
// the walkers of the tier take a step (Explore.wait), one that comes up breaks it off.
// The profile keeps what is burnt: profile.fires { id: seconds of wood left }, 0 — out; a new Moon forgets it.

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
            step: typeof SORTIE_FIRE_STEP !== U ? SORTIE_FIRE_STEP : 6,
            chance: typeof SORTIE_FIRE_CHANCE !== U ? SORTIE_FIRE_CHANCE : 30
        };
    },

    // Does a fire burn in this room this Moon?
    lit(profile, room, tier) {
        if (room.kind === 'rest') return true;
        if (!(FIRE_ROOMS[tier] || []).includes(room.id)) return false;
        return Sortie.roll(profile, 'fire_' + room.id, 31) * 100 < this.params().chance;
    },

    // Seconds of wood left in a fire.
    left(profile, id) {
        const f = profile.fires || {};
        return id in f ? f[id] : this.params().sec;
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
    // { healed, out } — out: the fire is over (the hero is whole, or the wood is spent).
    sit(profile, sortie, id, st, dt) {
        const p = this.params(), left = this.left(profile, id), t = Math.min(dt, left);
        profile.fires = profile.fires || {};
        st.acc = (st.acc || 0) + t * sortie.hpMax / p.sec;
        const n = Math.min(Math.floor(st.acc + 1e-9), sortie.hpMax - sortie.hp);
        st.acc -= n;
        sortie.hp += n;
        const full = sortie.hp >= sortie.hpMax, rest = Math.max(0, left - t);
        profile.fires[id] = full || rest < 0.01 ? 0 : Math.round(rest * 100) / 100;
        return { healed: n, out: profile.fires[id] === 0, full };
    },

    // Seconds to sit till the hero is whole (or the wood is spent).
    secondsLeft(profile, sortie, id, st) {
        const p = this.params();
        return Math.min(this.left(profile, id), Math.max(0, (sortie.hpMax - sortie.hp - ((st && st.acc) || 0)) * p.sec / sortie.hpMax));
    }
};
