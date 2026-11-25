// Storeys.js — a level of several floors, pure JS (the rules): no Babylon, no DOM. The floors lie one after
// another in the same grid of cells: level.storeys = { rows, height } — the cell (i, j) is on the floor
// floor(j / rows), at the row j % rows of the plan, `height` px above the floor below it; the first rows are
// the lowest floor. The rules of Explore stay two-dimensional; cells of different floors meet only by
// level.ways (the border rows of every floor are rock):
//   stair  — (i, j) is the ramp cell '/', on the lower floor, up toward dir; (ni, nj) — the cell it comes out at
//            on the upper floor (the next one over that way); both ways, the hero keeps walking forward;
//   ladder — iron rungs in the wall dir of (i, j) up to (ni, nj), the cell right over it; the hero faces that
//            wall to climb and to come down; nobody else climbs;
//   drop   — a broken parapet: forward from (i, j) toward dir, down to (ni, nj); one way, it costs `hurt` HP.
// Cells: '/' a ramp, '=' a plank walk over the void, 'o' the void (no floor: looked down into, not walked).

/** @satisfies {Record<string, any>} */
const Storeys = {
    DIRS: [[0, -1], [1, 0], [0, 1], [-1, 0]],

    layer(level, j) {
        const st = level.storeys;
        return st ? Math.floor(j / st.rows) : 0;
    },

    count(level) {
        const st = level.storeys;
        return st ? Math.round(level.map.length / st.rows) : 1;
    },

    // The row of the plan (one floor under another share it).
    fold(level, j) {
        const st = level.storeys;
        return st ? j - Math.floor(j / st.rows) * st.rows : j;
    },

    char(level, i, j) {
        const row = level.map[j];
        return row && row[i] !== undefined ? row[i] : '#';
    },

    isRamp(level, i, j) { return this.char(level, i, j) === '/'; },

    // The height of the floor a cell belongs to, and of the middle of the cell itself (a ramp: half a floor up).
    baseY(level, j) {
        return level.storeys ? this.layer(level, j) * level.storeys.height : 0;
    },

    floorY(level, i, j) {
        if (!level.storeys) return 0;
        return this.baseY(level, j) + (this.isRamp(level, i, j) ? level.storeys.height / 2 : 0);
    },

    // 'i,j:dir' -> where a step that way leads: { ni, nj, kind, oneWay, hurt }.
    links(level) {
        /** @type {Record<string, { ni: number, nj: number, kind: string, oneWay: boolean, hurt: number, up: boolean }>} */
        const out = {};
        const put = (i, j, dir, ni, nj, w, up) => { out[i + ',' + j + ':' + dir] = { ni, nj, kind: w.kind, oneWay: w.kind === 'drop', hurt: w.hurt || 0, up }; };
        for (const w of level.ways || []) {
            put(w.i, w.j, w.dir, w.ni, w.nj, w, w.kind !== 'drop');
            if (w.kind === 'stair') put(w.ni, w.nj, (w.dir + 2) % 4, w.i, w.j, w, false);
            if (w.kind === 'ladder') put(w.ni, w.nj, w.dir, w.i, w.j, w, false);
        }
        return out;
    },

    // The height under the feet at the share t of a step between two neighbour cells: flat over a flat half,
    // even over a ramp's half.
    along(h0, ramp0, h1, ramp1, t) {
        if (ramp0 === ramp1) return h0 + (h1 - h0) * t;
        return ramp1 ? h0 + (h1 - h0) * Math.max(0, t * 2 - 1) : h0 + (h1 - h0) * Math.min(1, t * 2);
    },

    // What is wrong with a level of floors; [] — all right.
    check(level) {
        const bad = [], st = level.storeys, ch = (i, j) => this.char(level, i, j), walk = (c) => '.,:;=/'.includes(c);
        if (!st) return bad;
        if (level.map.length % st.rows) bad.push('строк ' + level.map.length + ', не кратно ' + st.rows);
        level.map.forEach((row, j) => {
            const k = j % st.rows;
            if ((k === 0 || k === st.rows - 1) && /[^#]/.test(row)) bad.push('край этажа не сплошной: строка ' + j);
            if (row.length !== level.map[0].length) bad.push('строка ' + j + ': длина ' + row.length);
            for (let i = 0; i < row.length; i++) {
                const above = ch(i, j + st.rows);
                if (row[i] === '/' && above !== 'o') bad.push('над ступенями ' + i + ',' + j + ' нет пустоты');
                if (row[i] === 'o' && j >= st.rows && '#'.includes(ch(i, j - st.rows))) bad.push('пустота ' + i + ',' + j + ' над камнем');
            }
        });
        for (const w of level.ways || []) {
            const at = w.kind + ' ' + w.i + ',' + w.j, [dx, dy] = this.DIRS[w.dir];
            if (!walk(ch(w.i, w.j)) || !walk(ch(w.ni, w.nj))) bad.push(at + ': концы не на полу');
            if (walk(ch(w.i + dx, w.j + dy))) bad.push(at + ': дорога и так есть');
            const up = this.layer(level, w.nj) - this.layer(level, w.j);
            if (w.kind === 'drop' ? up >= 0 : up !== 1) bad.push(at + ': не на соседний этаж');
            if (w.kind === 'stair') {
                if (ch(w.i, w.j) !== '/') bad.push(at + ': клетка не ступени');
                if (w.ni !== w.i + dx || w.nj - st.rows !== w.j + dy) bad.push(at + ': выход не над следующей клеткой');
                if (!walk(ch(w.i - dx, w.j - dy))) bad.push(at + ': к ступеням нет подхода');
                for (const s of [1, 3]) { const [sx, sy] = this.DIRS[(w.dir + s) % 4]; if (walk(ch(w.i + sx, w.j + sy))) bad.push(at + ': сбоку пол'); }
            }
            if (w.kind === 'ladder' && (w.ni !== w.i || w.nj !== w.j + st.rows)) bad.push(at + ': не прямо вверх');
        }
        return bad;
    }
};
