// Hazards.js — a stretch of passage that hurts while the hero is in it (2026-11-26, the author's list 21), pure JS.
// Gas in the drains and over the marsh, an etching water in the offices, burning oil from the warders' braziers and
// the coals under the block: two or three cells of a straight passage, seen from afar (Hazards3D). Every world action
// the hero takes standing in one costs him its HP (a step into it counts): go through and pay, or go round. It never
// shuts a way. The enemies do not mind it. Where it lies is the Moon's dice; the autopath of the map goes round when
// there is a way round (Explore.route, world.avoid).

/** The kinds: the name, the HP an action, what is said. */
const HAZARD_KINDS = {
    gas: { name: 'Ядовитый газ', dmg: 1, near: 'Впереди висит ядовитый газ', inside: 'Вы в газе', hurt: 'Газ дерёт горло' },
    acid: { name: 'Едкая вода', dmg: 2, near: 'Впереди едкая вода, от неё щиплет глаза', inside: 'Вы в едкой воде', hurt: 'Едкая вода жжёт ноги' },
    fire: { name: 'Горящее масло', dmg: 2, near: 'Впереди горит разлитое масло', inside: 'Вы в огне', hurt: 'Масло горит под ногами' }
};

/** By tier: which kinds, how many stretches a Moon. */
const HAZARD_TIERS = {
    1: { kinds: ['gas'], n: 2 },
    2: { kinds: ['fire'], n: 3 },
    3: { kinds: ['gas', 'acid'], n: 3 },
    4: { kinds: ['acid'], n: 3 },
    5: { kinds: ['fire'], n: 4 }
};

/** @satisfies {Record<string, any>} */
const Hazards = {
    params(tier) {
        const U = 'undefined';
        return Object.assign({ len: typeof HAZARD_LEN !== U ? HAZARD_LEN : 3, apart: typeof HAZARD_APART !== U ? HAZARD_APART : 8 }, HAZARD_TIERS[tier] || HAZARD_TIERS[1]);
    },

    // This Moon's stretches of a tier: { id, kind, cells: [[i, j]], axis }.
    of(profile, level, tier, world) {
        const w = world || Explore.build(level), P = this.params(tier), taken = Traps.taken(level, w);
        // a trap's cell and its neighbours are kept: one thing at a time
        for (const t of level.traps || []) for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) taken.add((t.i + dx) + ',' + (t.j + dy));
        const ok = (i, j, axis) => {
            const ch = (w.rows[j] || '')[i];
            return !!ch && ',:;'.includes(ch) && !w.roomAt[j][i] && !taken.has(i + ',' + j) && Traps.way(w, i, j).axis === axis;
        };
        const seeds = [];
        for (let j = 0; j < w.h; j++) for (let i = 0; i < w.w; i++) {
            const axis = Traps.way(w, i, j).axis;
            if (axis && ok(i, j, axis)) seeds.push({ i, j, axis, at: Sortie.roll(profile, 'haz' + tier + '_' + i + '_' + j, 51) });
        }
        seeds.sort((a, b) => a.at - b.at);
        const list = [], far = (c) => list.every(h => h.cells.every(([i, j]) => Math.abs(i - c.i) + Math.abs(j - c.j) >= P.apart));
        for (const c of seeds) {
            if (list.length >= P.n) break;
            if (!far(c)) continue;
            const [dx, dy] = c.axis === 'x' ? [1, 0] : [0, 1], cells = [[c.i, c.j]];
            for (let k = 1; cells.length < P.len && ok(c.i + dx * k, c.j + dy * k, c.axis); k++) cells.push([c.i + dx * k, c.j + dy * k]);
            if (cells.length < 2) continue;
            const kind = P.kinds[Math.min(P.kinds.length - 1, Math.floor(Sortie.roll(profile, 'hazk' + tier + '_' + c.i + '_' + c.j, 52) * P.kinds.length))];
            list.push({ id: 'haz' + tier + '_' + c.i + '_' + c.j, kind, cells, axis: c.axis });
        }
        return list;
    },

    // The level with them (laid after the traps: it keeps off them).
    lay(profile, level, tier) {
        return Object.assign({}, level, { hazards: this.of(profile, level, tier) });
    },

    // The stretch a cell is in, or null.
    at(level, i, j) {
        return (level.hazards || []).find(h => h.cells.some(([a, b]) => a === i && b === j)) || null;
    },

    kind(h) { return HAZARD_KINDS[h.kind] || HAZARD_KINDS.gas; },

    // The cells the autopath keeps off.
    avoid(level) {
        return new Set((level.hazards || []).flatMap(h => h.cells.map(([i, j]) => i + ',' + j)));
    },

    // n world actions taken in it: the HP they cost.
    cost(h, n) { return this.kind(h).dmg * Math.max(0, n); }
};
