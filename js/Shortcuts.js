// Shortcuts.js — a short way opened from the far side (2026-11-26, the author's list 5), pure JS.
// An old crawl through the rock between a place near the entrance and a deep one (SHORTCUT_DIG cells at most) with a
// door barred from the deep end: from the near side it is "на засове с той стороны"; the hero who came the long way
// round lifts the bar, and the way is short till the new Moon (Explore.pull: s.pulled, the tier's map keeps it,
// Sortie.newMoon forgets it). A crawl saves SHORTCUT_GAIN cells at least. Tier 1 has its lower drains too: a ladder
// lies at the foot of the hatch by the main collector (the rule: a gate 'ladder' over the way between the floors);
// set up from below, it joins the drains to the collector a few steps from the Пролом.
// Laid the same for a layout every Moon.

/** @satisfies {Record<string, any>} */
const Shortcuts = {
    params() {
        const U = 'undefined';
        return {
            dig: typeof SHORTCUT_DIG !== U ? SHORTCUT_DIG : 7,
            gain: typeof SHORTCUT_GAIN !== U ? SHORTCUT_GAIN : 20,
            count: typeof SHORTCUTS_PER_TIER !== U ? SHORTCUTS_PER_TIER : 2,
            apart: typeof SHORTCUT_APART !== U ? SHORTCUT_APART : 10
        };
    },

    // Rooms a crawl never comes out in: the masters, the hidden, the Door.
    NOT_INTO: ['door', 'exit', 'up'],

    // Tier 1's ladder: its foot on the lower floor (the plan's own rows: the floor under is + rows), the wall of rungs.
    LADDER_T1: { i: 31, j: 14, dir: 1 },

    // The level with its shortcuts: { map + the crawls, gates + their bolts, shortcuts, ways + tier 1's ladder }.
    lay(profile, level, tier) {
        tier = tier || level.tier || 1;
        const P = this.params(), out = Object.assign({}, level, { map: level.map.slice(), gates: (level.gates || []).slice(), ways: (level.ways || []).slice() });
        const world = Explore.build(out), list = [];
        // every lever pulled (the deep side may be behind a grate); the seams as they start
        const open = Object.fromEntries(world.gates.map(g => [g.id, !!g.open || !!g.lever || !!g.levers || !!g.plate]));
        const from = this.dist(world, open, world.exit ? [world.exit.i, world.exit.j] : null);
        const busy = typeof Vistas !== 'undefined' ? Vistas.busy(out, world) : new Set();
        const cands = this.candidates(out, world, from, open, busy, P);
        cands.sort((a, b) => b.score - a.score || a.j - b.j || a.i - b.i);
        for (const c of cands) {
            if (list.length >= P.count) break;
            if (list.some(x => Math.abs(x.near[0] - c.near[0]) + Math.abs(x.near[1] - c.near[1]) < P.apart || Math.abs(x.far[0] - c.far[0]) + Math.abs(x.far[1] - c.far[1]) < P.apart)) continue;
            if (list.some(x => x.cells.some(([i, j]) => c.cells.some(([a, b]) => Math.abs(a - i) + Math.abs(b - j) <= 1)))) continue;
            for (const [i, j] of c.cells) out.map[j] = out.map[j].slice(0, i) + ';' + out.map[j].slice(i + 1);
            Explore.setRise(out, c.cells, Explore.riseAt(out, c.near[0], c.near[1]));
            const id = 'sc' + tier + (level.name || '').replace(/\W/g, '') + list.length, last = c.cells[c.cells.length - 1];
            out.gates.push({ id, kind: 'bolt', i: last[0], j: last[1], ni: c.far[0], nj: c.far[1], open: false, rooms: [], lever: { i: c.far[0], j: c.far[1], dir: c.back, hidden: false } });
            list.push(Object.assign({ id }, c));
        }
        if (tier === 1 && out.storeys) this.ladder(out);
        out.shortcuts = list.map(c => ({ id: c.id, near: c.near, far: c.far, cells: c.cells, gain: c.gain }));
        return out;
    },

    // The ladder of tier 1: a way up the rungs' wall that a gate 'ladder' keeps shut till it is set up from below.
    ladder(level) {
        const L = this.LADDER_T1, rows = level.storeys.rows, low = L.j + rows, ch = (i, j) => (level.map[j] || '')[i];
        if (!'.,:;'.includes(ch(L.i, L.j)) || !'.,:;'.includes(ch(L.i, low))) return;
        level.ways.push({ kind: 'ladder', i: L.i, j: low, dir: L.dir, ni: L.i, nj: L.j, need: 't1lowL' });
        level.gates.push({ id: 't1lowL', kind: 'ladder', i: L.i, j: low, ni: L.i, nj: L.j, open: false, rooms: [], lever: { i: L.i, j: low, dir: L.dir, hidden: false } });
        // a candle on the wall over it: the ladder is seen down the crawl
        const [nx, ny] = Explore.DIRS[L.dir], [tx, ty] = Explore.DIRS[(L.dir + 1) % 4];
        level.lights = (level.lights || []).concat([{ i: L.i, j: low, dx: nx * 108 + tx * 260, dy: ny * 108 + ty * 260, h: 200, scale: 0.9 }]);
    },

    // Cells on foot from a cell with these seams: { 'i,j': n }.
    dist(world, gates, at) {
        if (!at) return {};
        const d = { [at[0] + ',' + at[1]]: 0 }, q = [at];
        for (let h = 0; h < q.length; h++) {
            const [i, j] = q[h];
            for (const [ni, nj] of Explore.near(world, i, j, false)) {
                const k = ni + ',' + nj;
                if (k in d || !Explore.isFloor(world, ni, nj)) continue;
                const g = Explore.gate(world, i, j, ni, nj);
                if (g && !gates[g.id]) continue;
                d[k] = d[i + ',' + j] + 1;
                q.push([ni, nj]);
            }
        }
        return d;
    },

    // Straight crawls through rock (rock on both sides all the way) between two floor cells of one floor:
    // { near, far: [i, j], cells (dug, from the near end), back (the far cell's way to them), gain, score }.
    candidates(level, world, from, open, busy, P) {
        const out = [], ch = (i, j) => (world.rows[j] || '')[i] || '#', st = level.storeys;
        const layer = (j) => (st ? Math.floor(j / st.rows) : 0), plain = (c) => '.,:;'.includes(c);
        const bad = (i, j) => { const r = world.rooms[world.roomAt[j][i]]; return !!r && (this.NOT_INTO.includes(r.kind) || r.boss || r.lair || r.secret); };
        for (let j = 0; j < world.h; j++) for (let i = 0; i < world.w; i++) {
            if (!plain(ch(i, j)) || !((i + ',' + j) in from) || bad(i, j) || busy.has(i + ',' + j)) continue;
            for (const dir of [1, 2]) {
                const [dx, dy] = Explore.DIRS[dir], [sx, sy] = Explore.DIRS[(dir + 1) % 4], cells = [];
                let k = 1;
                for (; k <= P.dig + 1; k++) {
                    const ci = i + dx * k, cj = j + dy * k;
                    if (ch(ci, cj) !== '#' || layer(cj) !== layer(j) || !world.roomAt[cj] || world.roomAt[cj][ci]) break;
                    if (ch(ci + sx, cj + sy) !== '#' || ch(ci - sx, cj - sy) !== '#') { cells.length = 0; break; }
                    cells.push([ci, cj]);
                }
                if (!cells.length || cells.length > P.dig) continue;
                const ai = i + dx * k, aj = j + dy * k, ka = ai + ',' + aj;
                if (!world.roomAt[aj] || layer(aj) !== layer(j) || !plain(ch(ai, aj)) || !(ka in from) || bad(ai, aj) || busy.has(ka)) continue;
                if (busy.has(i + ',' + j + ':' + dir) || busy.has(ka + ':' + ((dir + 2) % 4))) continue;
                if (Explore.riseAt(level, i, j) !== Explore.riseAt(level, ai, aj)) continue;      // no steps dug in a crawl (relief)
                const a = from[i + ',' + j], b = from[ka], walk = this.dist(world, open, [i, j])[ka];
                const gain = (walk == null ? Infinity : walk) - (cells.length + 1);
                if (gain < P.gain || Math.abs(a - b) < cells.length + 1 + P.gain / 2) continue;
                // the near end is the one nearer the entrance: the bar is at the far end
                const nearFirst = a < b, near = nearFirst ? [i, j] : [ai, aj], far = nearFirst ? [ai, aj] : [i, j];
                const dug = nearFirst ? cells : cells.slice().reverse(), back = nearFirst ? (dir + 2) % 4 : dir;
                out.push({ i, j, near, far, cells: dug, back, gain, score: Math.min(gain, 80) - 3 * cells.length - 0.3 * Math.min(a, b) });
            }
        }
        return out;
    }
};
