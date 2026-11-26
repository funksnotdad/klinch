// Floods.js — water as a barrier (2026-11-26, the author's list 8), pure JS. Tier 1 has its own flooded chamber
// (LevelsTier1Low.js); on the deep tiers a side passage stands under water, boards hold it back (a gate 'sluice' at
// its mouth) and a wheel in a wall far off (FLOOD_FAR cells on foot at least) lets it out. Behind the water: a chest.
// Let out, it stays so till the new Moon (s.pulled). What is behind holds nothing the way on needs. Laid the same for
// a layout every Moon, one a tier.

/** @satisfies {Record<string, any>} */
const Floods = {
    params() {
        const U = 'undefined';
        return {
            far: typeof FLOOD_FAR !== U ? FLOOD_FAR : 10,
            most: typeof FLOOD_REGION !== U ? FLOOD_REGION : 30,
            depth: typeof FLOOD_DEPTH !== U ? FLOOD_DEPTH : 140
        };
    },

    lay(profile, level, tier) {
        tier = tier || level.tier || 1;
        if (tier < 2 || level.storeys) return level;       // tier 1 has its own
        const P = this.params(), out = Object.assign({}, level, { gates: (level.gates || []).slice(), loot: (level.loot || []).slice(), flood: Object.assign({}, level.flood || {}) });
        const world = Explore.build(out), need = this.needed(out, world), plain = (i, j) => ',:;'.includes((world.rows[j] || '')[i]) && !world.roomAt[j][i];
        const shut = Object.fromEntries(world.gates.map(g => [g.id, !!g.open && !g.lever])), reach = Explore.reachable(world, shut);
        const hash = (t) => { let h = 2166136261; for (let k = 0; k < t.length; k++) h = Math.imul(h ^ t.charCodeAt(k), 16777619) >>> 0; return h; };
        const cand = [];
        for (let j = 0; j < world.h; j++) for (let i = 0; i < world.w; i++) {
            if (!reach[i + ',' + j] || !plain(i, j)) continue;
            for (const [dx, dy] of Explore.DIRS) {
                const ni = i + dx, nj = j + dy;
                if (!plain(ni, nj) || !reach[ni + ',' + nj] || world.gateAt[i + ',' + j + '>' + ni + ',' + nj]) continue;
                // cut that edge: the side behind it, if it is a small dead end
                const cells = this.behind(world, i, j, ni, nj, P.most);
                if (!cells || cells.some(k => need.has(k))) continue;
                // the water: the passage behind the mouth up to a room or a fork, 2..4 cells
                const wet = [[ni, nj]];
                for (let at = [ni, nj], prev = [i, j]; wet.length < 4;) {
                    const next = Explore.DIRS.map(([ex, ey]) => [at[0] + ex, at[1] + ey]).filter(([a, b]) => Explore.isFloor(world, a, b) && !(a === prev[0] && b === prev[1]));
                    if (next.length !== 1 || !plain(next[0][0], next[0][1])) break;
                    prev = at;
                    at = next[0];
                    wet.push(at);
                }
                if (wet.length < 2 || cells.length - wet.length < 1) continue;
                cand.push({ i, j, ni, nj, cells, wet, at: hash('flood' + level.name + i + ',' + j + '>' + ni + ',' + nj) });
            }
        }
        cand.sort((a, b) => b.cells.length - a.cells.length || a.at - b.at);
        for (const c of cand) {
            const id = 'flood' + tier, behind = new Set(c.cells);
            // the wheel: a bare wall of a quiet room far from the mouth, not behind the water
            const used = new Set(c.cells);
            let wheel = null;
            for (let k = 0; k < 6 && !wheel; k++) {
                const sp = Devices.spot(out, world, used, 'flood' + k, '');
                if (!sp) break;
                if (Vistas.walk(world, shut, sp.i, sp.j, c.i, c.j) >= P.far) wheel = sp;
                else used.add(sp.i + ',' + sp.j);
            }
            if (!wheel) continue;
            out.gates.push({ id, kind: 'sluice', i: c.i, j: c.j, ni: c.ni, nj: c.nj, open: false, rooms: [], lever: { i: wheel.i, j: wheel.j, dir: wheel.dir, u: wheel.u, hidden: false, wheel: true } });
            out.flood[id] = { y: P.depth, cells: c.wet };
            // the chest behind the water, in its farthest room or at the end of the passage
            const spot = this.chestSpot(out, world, c.cells.filter(k => !c.wet.some(([a, b]) => a + ',' + b === k)), tier);
            if (spot) {
                if (typeof SORTIE_SOURCES !== 'undefined') SORTIE_SOURCES[spot.source] = { type: 'rich_chest', sure: true, name: 'Сундук за водой' };
                out.loot.push(spot);
            }
            out.floods = [{ id, mouth: [c.i, c.j], wet: c.wet, behind: [...behind], wheel: { i: wheel.i, j: wheel.j } }];
            return out;
        }
        out.floods = [];
        return out;
    },

    // Cells the way on and the things of the tier need: levers, ways up and down, rooms of the story.
    needed(level, world) {
        const need = new Set(), mark = (x) => { if (x) need.add(x.i + ',' + x.j); };
        for (const g of world.gates) { mark(g.lever); (g.levers || []).forEach(mark); }
        for (const k of Object.keys(world.links)) need.add(k.split(':')[0]);
        for (const r of Object.values(world.rooms)) {
            if (!(['exit', 'up', 'stairs', 'door', 'rest'].includes(r.kind) || r.boss || r.lair || r.echo || r.quest || r.secret)) continue;
            for (let j = r.j; j < r.j + r.h; j++) for (let i = r.i; i < r.i + r.w; i++) need.add(i + ',' + j);
        }
        for (const d of level.dummies || []) if (d.room && world.rooms[d.room] && world.rooms[d.room].boss) need.add(d.i + ',' + d.j);
        for (const w of level.windows || []) { need.add(w.i + ',' + w.j); need.add(w.ai + ',' + w.aj); }
        for (const c of level.shortcuts || []) for (const x of [c.near, c.far]) need.add(x[0] + ',' + x[1]);
        for (const c of level.cracks || []) need.add(c.i + ',' + c.j);
        for (const p of level.patrols || []) for (const [i, j] of (p.via || []).concat(p.route || [])) need.add(i + ',' + j);
        return need;
    },

    // The floor behind an edge (from (i1, j1), never back over it), every seam and gate taken as open: its cells, or
    // null when it is more than `most` or leads round to the near side (no dead end).
    behind(world, i0, j0, i1, j1, most) {
        const seen = { [i1 + ',' + j1]: true }, q = [[i1, j1]];
        for (let h = 0; h < q.length; h++) {
            const [i, j] = q[h];
            for (const [ni, nj] of Explore.near(world, i, j, false)) {
                const k = ni + ',' + nj;
                if (i === i1 && j === j1 && ni === i0 && nj === j0) continue;
                if (seen[k] || !Explore.isFloor(world, ni, nj)) continue;
                if (ni === i0 && nj === j0) return null;
                seen[k] = true;
                if (q.length >= most) return null;
                q.push([ni, nj]);
            }
        }
        return Object.keys(seen);
    },

    // A chest behind the water: against a bare wall of a room there, else at a dead end.
    chestSpot(level, world, keys, tier) {
        const cells = keys.map(k => k.split(',').map(Number)).sort((a, b) => (world.roomAt[b[1]][b[0]] ? 1 : 0) - (world.roomAt[a[1]][a[0]] ? 1 : 0));
        for (const [i, j] of cells) for (let dir = 0; dir < 4; dir++) {
            if ((world.rows[j] || '')[i] !== '.') continue;
            const u = Devices.bare(level, world, i, j, dir, 0.12);
            if (u == null) continue;
            const [lx, ly] = Explore.DIRS[dir], [tx, ty] = Explore.DIRS[(dir + 1) % 4], cell = level.cell || 800;
            return { source: 't' + tier + '_flood_chest', look: 'chest', i, j, dx: lx * 0.3 + tx * u / cell, dy: ly * 0.3 + ty * u / cell, facing: (dir + 2) % 4, room: world.roomAt[j][i] || '' };
        }
        const end = cells.find(([i, j]) => Explore.DIRS.filter(([dx, dy]) => Explore.isFloor(world, i + dx, j + dy)).length === 1);
        if (!end) return null;
        const [i, j] = end, dir = Explore.DIRS.findIndex(([dx, dy]) => !Explore.isFloor(world, i + dx, j + dy) && (world.rows[j + dy] || '')[i + dx] === '#');
        const [lx, ly] = Explore.DIRS[Math.max(0, dir)];
        return { source: 't' + tier + '_flood_chest', look: 'chest', i, j, dx: lx * 0.26, dy: ly * 0.26, facing: (Math.max(0, dir) + 2) % 4, room: world.roomAt[j][i] || '' };
    }
};
