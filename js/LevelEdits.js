// LevelEdits.js — the hand edits of the levels, laid over the generated ones. The levels of the tiers
// are written by tools (LevelsTier1.js, LevelsDeep.js — GENERATED, a new run would wipe a change made
// there); whatever is dressed by hand in the level editor (/_utils/levels/) is kept apart, in
// LevelEditsData.js (LEVEL_EDITS by tier number), and laid over the level when the game loads.
// Both layouts of a tier (A and B) take the same edits: a cellar is dressed once.
//   del      — keys of generated props removed;          lightDel — the same for lights;
//   mod      — { key: record } generated props moved or changed (the record stands in for the old one);
//   add      — new props, placed only where their cell is a floor of the layout.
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
        return !!row && row[i] != null && row[i] !== '#';
    },

    // The level with the edits of its tier laid over it (a copy; none — the level itself).
    apply(level, ed) {
        if (!ed) return level;
        const del = new Set(ed.del || []), mod = ed.mod || {}, lightDel = new Set(ed.lightDel || []), lightMod = ed.lightMod || {};
        const props = [], keys = this.keysOf(level.props, this.key);
        (level.props || []).forEach((p, k) => {
            if (!del.has(keys[k])) props.push(mod[keys[k]] ? Object.assign({}, mod[keys[k]]) : p);
        });
        for (const p of ed.add || []) if (this.isFloor(level, p.i, p.j)) props.push(Object.assign({}, p));
        const lights = [], lightKeys = this.keysOf(level.lights, this.lightKey);
        (level.lights || []).forEach((l, k) => {
            if (!lightDel.has(lightKeys[k])) lights.push(lightMod[lightKeys[k]] ? Object.assign({}, lightMod[lightKeys[k]]) : l);
        });
        for (const l of ed.lightAdd || []) if (this.isFloor(level, l.i, l.j)) lights.push(Object.assign({}, l));
        return Object.assign({}, level, { props, lights });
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
