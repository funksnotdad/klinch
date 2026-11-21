// Save.js — the game's save as plain data (M08, the save-systems skill): one record under a key —
// { v, at, when, profile }. Written with the previous good record kept under key + '.bak'; read
// from the main record or, when that one is missing, broken or not a save, from the backup —
// nothing is ever deleted on a bad read. Every record carries its version: an older one is brought
// up through the migrations one step at a time (v → v + 1, kept forever), one from a newer build
// is refused, not half-read. Pure: the store is passed in ({ get, set, remove } — Store in the game).

/** The version written now; a record without one is version 1. */
const SAVE_VERSION = 7;

/** @satisfies {Record<string, any>} */
const Save = {
    // v → v + 1, each a pure function of the record. Never delete one: it strands every save of
    // that version.
    /** @type {Record<number, (d: any) => any>} */
    MIGRATIONS: {
        // 1 → 2 (the lore rename of 2026-11-15): enemy, person and meter ids inside the profile.
        1: (d) => {
            const text = JSON.stringify(d.profile).replace(/goblin/g, 'shnyr').replace(/marauder/g, 'shade')
                .replace(/agafya/g, 'karma').replace(/gnet/g, 'pressure');
            return Object.assign({}, d, { profile: JSON.parse(text) });
        },
        // 2 → 3 (the prologue, M24): a game saved before it existed has played it.
        2: (d) => Object.assign({}, d, { profile: Object.assign({ prologue: 'done' }, d.profile) }),
        // 3 → 4 (tier 1 under the whole town, #81): the Moon's memory of the old small layout — its
        // ink map, beaten enemies, bodies, fights left — does not fit the district; a sortie written
        // mid-way there ends (the menu says so: back in Кромка with what was taken down). Containers
        // keep their ids (and what the hero left in them).
        3: (d) => {
            const r = Object.assign({}, d, { profile: Object.assign({}, d.profile, { map: null, defeated: {}, fallen: {}, duels: {} }) });
            delete r.run;
            return r;
        },
        // 4 → 5 (the deep tiers, #82): the ink map becomes one map per tier (tier 1's is the old
        // one), the marked stairs become the depth reached; a sortie written mid-way is on tier 1.
        4: (d) => {
            const p = Object.assign({}, d.profile);
            p.maps = p.map ? { 1: p.map } : {};
            delete p.map;
            p.depth = p.depthOpen ? 2 : 1;
            const r = Object.assign({}, d, { profile: p });
            if (r.run && r.run.sortie) r.run = Object.assign({}, r.run, { sortie: Object.assign({ tier: 1 }, r.run.sortie) });
            return r;
        },
        // 5 → 6 (PT 2026-11-20): the fight on the D&D rules — the hero has 30 hit points (a sortie under
        // way keeps its share of them); the diary and the enemies met; the Shade waits on the first
        // tier with the hands the hero has.
        5: (d) => {
            const p = Object.assign({ foesMet: {}, diary: { foes: {}, thoughts: [] } }, d.profile);
            if (p.shade) p.shade = Object.assign({}, p.shade, { tier: 1 }, p.shade.hands ? {} : { hands: Object.assign({ r: 'fist', l: 'fist' }, p.hands) });
            const r = Object.assign({}, d, { profile: p }), so = r.run && r.run.sortie;
            if (so && (so.hpMax || 100) > 30) r.run = Object.assign({}, r.run, { sortie: Object.assign({}, so, { hp: Math.max(1, Math.round((so.hp || 0) * 30 / (so.hpMax || 100))), hpMax: 30 }) });
            return r;
        },
        // 6 → 7 (2026-11-21, tier 1 compact round the ring): the Moon's memory of tier 1 (its ink map,
        // where bodies lie, fights left) does not fit the new layout; a sortie written mid-way on tier 1
        // ends (back in Кромка with what was taken down). The deep tiers' (ids from 2) stay.
        6: (d) => {
            const p = Object.assign({}, d.profile), deep = (k) => /^[2-5]/.test(k);
            p.maps = Object.assign({}, p.maps || {});
            delete p.maps[1];
            p.fallen = Object.fromEntries(Object.entries(p.fallen || {}).filter(([k]) => deep(k)));
            p.duels = Object.fromEntries(Object.entries(p.duels || {}).filter(([k]) => deep(k)));
            const r = Object.assign({}, d, { profile: p });
            if (r.run && r.run.sortie && (r.run.sortie.tier || 1) === 1) delete r.run;
            return r;
        }
    },

    // The record's shape is a save's: a profile with its numbers and lists (what a load relies on).
    valid(d) {
        const p = d && d.profile;
        return !!p && typeof p === 'object' && Number.isFinite(p.moon) && p.moon >= 1 && Number.isFinite(p.debt) && p.debt >= 0
            && Array.isArray(p.bag) && !!p.hands && typeof p.hands === 'object';
    },

    // A parsed record brought up to SAVE_VERSION; null — from a newer build (refused).
    migrate(d) {
        let v = Number.isInteger(d.v) && d.v > 0 ? d.v : 1;
        if (v > SAVE_VERSION) return null;
        let r = d;
        while (v < SAVE_VERSION) {
            r = this.MIGRATIONS[v](r);
            v++;
            r.v = v;
        }
        return r;
    },

    // One stored text → { rec } or { error: 'broken' | 'newer' | 'shape' }.
    parse(raw) {
        let d;
        try { d = JSON.parse(raw); } catch (e) { return { rec: null, error: 'broken' }; }
        if (!d || typeof d !== 'object') return { rec: null, error: 'broken' };
        const r = this.migrate(d);
        if (!r) return { rec: null, error: 'newer' };
        return this.valid(r) ? { rec: r, error: '' } : { rec: null, error: 'shape' };
    },

    // The save as it can be read: { rec, from: 'main' | 'bak' | '', error } — error says why the main
    // record could not be used ('' when it was, or there is none). A newer main record is refused
    // outright: the backup behind it is older than what the player has seen.
    read(store, key) {
        const main = store.get(key);
        const m = main === null ? { rec: null, error: '' } : this.parse(main);
        if (m.rec) return { rec: m.rec, from: 'main', error: '' };
        if (m.error === 'newer') return { rec: null, from: '', error: 'newer' };
        const bak = store.get(key + '.bak');
        const b = bak === null ? null : this.parse(bak);
        if (b && b.rec) return { rec: b.rec, from: 'bak', error: m.error };
        return { rec: null, from: '', error: m.error };
    },

    // Write a record (stamped with SAVE_VERSION): the previous GOOD main record moves to the backup
    // first; the new one is read back. { ok, error: '' | 'write' | 'readback' } — on a failed write
    // the old main record stays where it was.
    write(store, key, rec) {
        const text = JSON.stringify(Object.assign({}, rec, { v: SAVE_VERSION }));
        const prev = store.get(key);
        if (prev !== null && prev !== text && this.parse(prev).rec) store.set(key + '.bak', prev);
        if (!store.set(key, text)) return { ok: false, error: 'write' };
        return store.get(key) === text ? { ok: true, error: '' } : { ok: false, error: 'readback' };
    },

    // A new game: the save and its backup go.
    clear(store, key) {
        store.remove(key);
        store.remove(key + '.bak');
    }
};
