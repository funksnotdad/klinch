// Cracks.js — a cracked wall with a hollow behind it (2026-11-26, the author's list 7), pure JS.
// A wall of a passage or a room shows cracks; behind it the rock is dug into a niche with a chest. Fists do nothing to
// it; a heavy weapon (two hands, a crushing one, an axe or a pick) breaks it in CRACK_HITS_HEAVY blows, any other
// blade in CRACK_HITS. Each blow is a world action heard CRACK_HEARD cells around; the wall coming down is +1 Чутьё.
// Broken, it stays so till the new Moon (a gate 'crack': s.pulled, the tier's map). Laid the same for a layout every
// Moon, CRACKS_PER_TIER a tier.

/** @satisfies {Record<string, any>} */
const Cracks = {
    params() {
        const U = 'undefined';
        return {
            n: typeof CRACKS_PER_TIER !== U ? CRACKS_PER_TIER : 2,
            heavy: typeof CRACK_HITS_HEAVY !== U ? CRACK_HITS_HEAVY : 2,
            light: typeof CRACK_HITS !== U ? CRACK_HITS : 4,
            heard: typeof CRACK_HEARD !== U ? CRACK_HEARD : 6,
            apart: typeof CRACK_APART !== U ? CRACK_APART : 10
        };
    },

    lay(profile, level, tier) {
        tier = tier || level.tier || 1;
        const P = this.params(), out = Object.assign({}, level, { map: level.map.slice(), gates: (level.gates || []).slice(), loot: (level.loot || []).slice() });
        const world = Explore.build(out), busy = Vistas.busy(out, world), st = out.storeys;
        const shut = Object.fromEntries(world.gates.map(g => [g.id, !!g.open && !g.lever])), reach = Explore.reachable(world, shut);
        const ch = (i, j) => (world.rows[j] || '')[i] || '#', layer = (j) => (st ? Math.floor(j / st.rows) : 0);
        const hash = (t) => { let h = 2166136261; for (let k = 0; k < t.length; k++) h = Math.imul(h ^ t.charCodeAt(k), 16777619) >>> 0; return h; };
        const cand = [];
        for (let j = 0; j < world.h; j++) for (let i = 0; i < world.w; i++) {
            if (!'.,:;'.includes(ch(i, j)) || !reach[i + ',' + j] || busy.has(i + ',' + j)) continue;
            const r = world.rooms[world.roomAt[j][i]];
            if (r && (['exit', 'up', 'stairs', 'door'].includes(r.kind) || r.boss)) continue;
            for (let dir = 0; dir < 4; dir++) {
                const [dx, dy] = Explore.DIRS[dir], ci = i + dx, cj = j + dy;
                if (ch(ci, cj) !== '#' || !world.roomAt[cj] || world.roomAt[cj][ci] || layer(cj) !== layer(j) || busy.has(i + ',' + j + ':' + dir)) continue;
                // the hollow: rock all round it but where the wall is
                const shut3 = Explore.DIRS.every(([ex, ey], e) => e === (dir + 2) % 4 || (ch(ci + ex, cj + ey) === '#' && layer(cj + ey) === layer(cj)));
                const corners = [[1, 1], [1, -1], [-1, 1], [-1, -1]].every(([ex, ey]) => ch(ci + ex, cj + ey) === '#' || (ci + ex === i || cj + ey === j));
                if (shut3 && corners) cand.push({ i, j, dir, ci, cj, at: hash('crack' + level.name + i + ',' + j + ':' + dir) });
            }
        }
        cand.sort((a, b) => a.at - b.at);
        const list = [];
        for (const c of cand) {
            if (list.length >= P.n) break;
            if (list.some(x => Math.abs(x.i - c.i) + Math.abs(x.j - c.j) < P.apart)) continue;
            out.map[c.cj] = out.map[c.cj].slice(0, c.ci) + ';' + out.map[c.cj].slice(c.ci + 1);
            Explore.setRise(out, [[c.ci, c.cj]], Explore.riseAt(out, c.i, c.j));
            const id = 'crack' + tier + '_' + list.length, source = 't' + tier + '_crack_' + list.length, [dx, dy] = Explore.DIRS[c.dir];
            out.gates.push({ id, kind: 'crack', i: c.i, j: c.j, ni: c.ci, nj: c.cj, open: false, rooms: [], lever: { i: c.i, j: c.j, dir: c.dir, hidden: false } });
            if (typeof SORTIE_SOURCES !== 'undefined') SORTIE_SOURCES[source] = { type: 'rich_chest', sure: true, name: 'Тайник за треснувшей стеной' };
            out.loot.push({ source, look: 'chest', i: c.ci, j: c.cj, dx: dx * 0.15, dy: dy * 0.15, facing: (c.dir + 2) % 4, room: '' });
            list.push({ id, i: c.i, j: c.j, dir: c.dir, ci: c.ci, cj: c.cj, source });
        }
        out.cracks = list;
        return out;
    },

    // The blows the hands in use need: { n, why } — n 0: these hands do nothing to stone.
    power(hands) {
        const P = this.params(), ids = [hands.r, hands.l].filter(id => id && id !== 'fist');
        if (!ids.length) return { n: 0, why: 'кулаком камень не взять, нужно оружие, лучше тяжёлое' };
        const heavy = ids.some(id => {
            const it = Inventory.item(id) || {};
            return Inventory.hands(id) === 2 || it.dtype === 'дробящий' || ['axes', 'axes2h', 'picks', 'hammers'].includes(it.group) || id === 'shovel' || id === 'war_pick';
        });
        return { n: heavy ? P.heavy : P.light, why: '' };
    },

    // A blow at the crack the hero faces from its cell: { ev, left, broke, why }. s.cracks counts the blows this sortie.
    hit(world, s, g, hands) {
        const pw = this.power(hands), out = { ev: [], left: 0, broke: false, why: '' };
        if (s.gates[g.id]) return Object.assign(out, { why: 'стена уже проломлена' });
        if (s.i !== g.lever.i || s.j !== g.lever.j) return Object.assign(out, { why: 'не дотянуться, подойдите ближе' });
        if (!pw.n) return Object.assign(out, { why: pw.why });
        s.cracks = s.cracks || {};
        s.cracks[g.id] = (s.cracks[g.id] || 0) + 1;
        const before = s.pressure, ev = out.ev;
        s.actions++;
        out.left = Math.max(0, pw.n - s.cracks[g.id]);
        if (!out.left) {
            out.broke = true;
            s.gates[g.id] = s.pulled[g.id] = s.gateSeen[g.id] = s.gateSaw[g.id] = true;
            Explore.addPressure(world, s, 1, 'crack', ev);
        }
        ev.push({ type: 'crack', id: g.id, left: out.left, broke: out.broke });
        Explore.afterAction(world, s, ev, before);
        Explore.alarm(world, s, s.i, s.j, this.params().heard, ev);
        Explore.patrolTurn(world, s, ev);
        Explore.patrolContact(world, s, ev);
        return out;
    }
};
