// InkMap.js — the ink map of a sortie (M03, GDD §8.2) on the HUD: a mini-map (9×9 cells around
// the hero, always on) and the full parchment («Карта», M) where a click on an inked cell plans
// an autopath. Everything is copies of TEMPLATE records of UILayout.js (miniRoom, miniCorr,
// mapRoom, mapCorr, mapDoor, mapDoorOpen, mapOmen, mapDot): offsets derived from the template,
// colors and sizes from the editor (skill ui). It reads the Explore state and never changes it.
// The parchment shows a WINDOW of the level (mapArea) over the whole inked floor (mapSheet, mapMarks): opened on
// the hero, slid by a drag and by pan() (WASD), its cells made bigger and smaller by the wheel (2026-11-25).

/** Facing → the hero's arrow on the map. */
const INKMAP_ARROWS = ['▲', '►', '▼', '◄'];

class InkMap {
    /**
     * @param {Record<string, any>} world Explore.build(level)
     * @param {(i: number, j: number) => void} onPick a click on an inked cell of the parchment
     */
    constructor(world, onPick) {
        this.world = world;
        this.onPick = onPick;
        this.R = 4;                        // mini-map radius in cells (9×9)
        /** @type {Record<string, any>} parchment elements already made: where each lies on the sheet */
        this.made = {};
        /** @type {string[]} route dot ids */
        this.dots = [];
        this.isOpen = false;
        /** @type {{ i: number, j: number, text: string }[]} marks on the parchment (the Shade's room, M06) */
        this.marks = [];
        /** @type {string[]} the player's own marks, 'i,j' (list 50) */
        this.pins = [];
        /** @type {((i: number, j: number) => void) | null} the right button on a cell of the open parchment */
        this.onPin = null;
        this.ox = 0;                      // the window's top-left corner on the level, in cells
        this.oy = 0;
        this.cell = 0;                     // px of a cell the wheel has set; 0: the template's
        this.floor = 0;                    // the floor shown (Storeys)
        this.drawnAt = '';                 // the floor the parchment's copies were made for
        /** @type {number[][]} the planned route (redrawn when the window moves) */
        this.path = [];
        /** @type {Record<string, any> | null} the Explore state last drawn (the wheel redraws it) */
        this.state = null;
        /** @type {Record<string, (e: any) => void>} window listeners of the drag (removed on dispose) */
        this.handlers = {};
        this.buildMini();
        this.bindDrag();
    }

    // PT 2026-11-19: the open parchment is dragged with any mouse button held; a drag is not a click on a cell.
    // 2026-11-25: the wheel makes its cells bigger or smaller, the place under the cursor stays under it.
    bindDrag() {
        if (typeof window === 'undefined' || !window.addEventListener) return;
        const inside = (e) => {
            const a = UI.get('mapArea'), r = a && a.el.getBoundingClientRect();
            return !!r && e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
        };
        /** @type {{ x: number, y: number, ox: number, oy: number, moved: boolean } | null} */
        let drag = null;
        let eat = false, notch = 0;
        this.handlers = {
            pointerdown: (e) => {
                eat = false;
                if (!this.isOpen || UI.editing || !inside(e)) return;
                if (e.button === 1) e.preventDefault();          // no autoscroll on the middle button
                drag = { x: e.clientX, y: e.clientY, ox: this.ox, oy: this.oy, moved: false };
            },
            pointermove: (e) => {
                if (!drag || !this.isOpen) return;
                const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
                if (!drag.moved && Math.hypot(dx, dy) < 6) return;
                drag.moved = true;
                const px = this.win().cell * UI.scale();
                this.setWindow(drag.ox - dx / px, drag.oy - dy / px);
            },
            pointerup: (e) => {
                if (drag && drag.moved) eat = true;
                else if (drag && e.button === 2 && this.onPin) {           // 2026-11-28 (list 50) a right click, not a drag: a mark
                    const c = this.cellAt(e.clientX, e.clientY);
                    if (c) this.onPin(c.i, c.j);
                }
                drag = null;
            },
            click: (e) => { if (eat) { eat = false; e.stopPropagation(); e.preventDefault(); } },
            contextmenu: (e) => { if (this.isOpen && inside(e)) e.preventDefault(); },
            wheel: (e) => {
                if (!this.isOpen || !inside(e)) return;
                e.preventDefault();
                // a notch of a mouse at once; a touchpad's small steps add up to one
                notch += e.deltaMode ? e.deltaY * 33 : e.deltaY;
                if (Math.abs(notch) < 40) return;
                const a = UI.get('mapArea').el.getBoundingClientRect(), dir = notch < 0 ? 1 : -1;
                notch = 0;
                drag = null;
                this.zoomAt(dir, (e.clientX - a.left) / UI.scale(), (e.clientY - a.top) / UI.scale());
            }
        };
        for (const [k, fn] of Object.entries(this.handlers)) window.addEventListener(k, fn, { capture: true, passive: false });
    }

    // The cell of the floor shown under a screen point inside mapArea (null: outside the level).
    cellAt(cx, cy) {
        const a = UI.get('mapArea');
        if (!a) return null;
        const r = a.el.getBoundingClientRect(), k = UI.scale(), { cell } = this.win(), { top, h } = this.plan();
        const i = Math.floor(this.ox + (cx - r.left) / k / cell), j = Math.floor(this.oy + (cy - r.top) / k / cell);
        return i >= 0 && i < this.world.w && j >= top && j < top + h ? { i, j } : null;
    }

    // The window: its size in cells (how many fit the mapArea template), px of a cell, z: how many times the template's.
    win() {
        const area = UI.def('mapArea'), base = (UI.def('mapRoom') || { w: 24 }).w, cell = this.cell || base;
        return { vw: area ? area.w / cell : this.world.w, vh: area ? area.h / cell : this.world.h, cell, z: cell / base };
    }

    // The first row and the height, in cells, of the floor shown (a level of one floor: all of it).
    plan() {
        const st = this.world.storeys;
        return { top: st ? this.floor * st.rows : 0, h: st ? st.rows : this.world.h };
    }

    // The window at (ox, oy), kept inside the floor shown (a floor smaller than the window: in the middle of it).
    setWindow(ox, oy) {
        const { vw, vh } = this.win(), { top, h } = this.plan();
        const keep = (at, size, view) => (size <= view ? (size - view) / 2 : Math.max(0, Math.min(size - view, at)));
        this.ox = keep(ox, this.world.w, vw);
        this.oy = top + keep(oy - top, h, vh);
        this.slide();
    }

    // The sheet and the marks over it, where the window looks.
    slide() {
        const { cell } = this.win(), { top, h } = this.plan();
        for (const id of ['mapSheet', 'mapMarks']) {
            const e = UI.get(id);
            if (!e) continue;
            Object.assign(e.def, { x: Math.round(-this.ox * cell), y: Math.round(-(this.oy - top) * cell), w: this.world.w * cell, h: h * cell });
            e.apply();
        }
    }

    // The wheel: the cells a step bigger (dir 1) or smaller (-1), the place at (px, py) of the window stays there.
    zoomAt(dir, px, py) {
        const U = 'undefined', was = this.win().cell, k = typeof EXPLORE_MAP_ZOOM !== U ? EXPLORE_MAP_ZOOM : 1.2;
        const area = UI.def('mapArea') || { w: 560, h: 420 }, base = (UI.def('mapRoom') || { w: 24 }).w;
        // no smaller than the whole floor in the window
        const fit = Math.floor(Math.min(area.w / this.world.w, area.h / this.plan().h));
        const lo = Math.max(typeof EXPLORE_MAP_CELL_MIN !== U ? EXPLORE_MAP_CELL_MIN : 8, Math.min(base, fit)), hi = typeof EXPLORE_MAP_CELL_MAX !== U ? EXPLORE_MAP_CELL_MAX : 42;
        const cell = Math.max(lo, Math.min(hi, Math.round(dir > 0 ? was * k : was / k)));
        if (cell === was) return;
        const i = this.ox + px / was, j = this.oy + py / was;
        this.cell = cell;
        this.setWindow(i - px / cell, j - py / cell);
        // what is drawn takes the new size where it is
        for (const id of Object.keys(this.made)) {
            const e = UI.get(id);
            if (!e || !this.made[id].t) continue;
            Object.assign(e.def, this.lay(this.made[id]));
            e.apply();
        }
        if (this.state) this.drawHero(this.state);
    }

    // A copy on the sheet: its template, cell, offset and size (px of the template's cell) as they are at this size.
    lay(m) {
        const { cell, z } = this.win(), t = m.t;
        const at = { x: t.x + m.i * cell + m.u * z, y: t.y + (m.j - this.plan().top) * cell + m.v * z };
        return Object.assign(at, t.kind === 'text' ? { fontSize: Math.round(t.fontSize * z) } : { w: (m.w || t.w) * z, h: (m.h || t.h) * z });
    }

    // Another floor on the parchment (PageUp, PageDown), over the same place of the plan.
    showFloor(d, s) {
        const st = this.world.storeys;
        if (!st) return;
        const n = Math.round(this.world.h / st.rows), f = Math.max(0, Math.min(n - 1, this.floor + (st.down ? -d : d)));
        if (f === this.floor) return;
        this.oy += (f - this.floor) * st.rows;
        this.floor = f;
        this.setWindow(this.ox, this.oy);
        this.drawFull(s);
        this.text('mapHint', this.floorLine());
    }

    floorLine() {
        const st = this.world.storeys;
        if (!st) return '';
        const n = Math.round(this.world.h / st.rows);
        return 'Этаж ' + (st.down ? n - this.floor : this.floor + 1) + ' из ' + n + '. PageUp и PageDown: другой этаж';
    }

    // Centered on a cell.
    centerOn(i, j) {
        const { vw, vh } = this.win(), st = this.world.storeys;
        if (st) this.floor = Math.floor(j / st.rows);
        this.setWindow(i - vw / 2, j - vh / 2);
    }

    // Is the cell of the floor shown?
    onFloor(j) {
        const { top, h } = this.plan();
        return j >= top && j < top + h;
    }

    // WASD on the open parchment: the window moves by a quarter of itself.
    pan(dx, dy, s) {
        const { vw, vh } = this.win();
        this.state = s;
        this.setWindow(this.ox + dx * vw / 4, this.oy + dy * vh / 4);
    }

    // Mini-map: two pooled cells per slot (room / corridor ink), shown by what lies there.
    buildMini() {
        const room = UI.def('miniRoom'), corr = UI.def('miniCorr');
        this.slots = [];
        if (!room || !corr) return;
        const n = 2 * this.R + 1;
        for (let r = 0; r < n; r++) {
            for (let c = 0; c < n; c++) {
                const at = { x: room.x + c * room.w, y: room.y + r * room.h, visible: 0 };
                UI.add(Object.assign({}, room, at, { id: 'miniRoom_' + c + '_' + r }));
                UI.add(Object.assign({}, corr, at, { id: 'miniCorr_' + c + '_' + r }));
                this.slots.push({ c, r });
            }
        }
        this.toTop('miniHero');
    }

    // Copies made at run time draw over the layout's own records: bring a marker back on top.
    toTop(id) {
        const e = UI.get(id);
        if (e) UI.add(Object.assign({}, e.def));
    }

    drawMini(s) {
        for (const { c, r } of this.slots) {
            const i = s.i + c - this.R, j = s.j + r - this.R;
            const st = this.world.storeys, same = !st || Math.floor(j / st.rows) === Math.floor(s.j / st.rows);
            const inked = same && !!s.inked[Explore.key(i, j)] && Explore.isFloor(this.world, i, j);
            const room = inked && Explore.isFloor(this.world, i, j) ? this.world.roomAt[j][i] : '';
            this.show('miniRoom_' + c + '_' + r, inked && !!room);
            this.show('miniCorr_' + c + '_' + r, inked && !room);
        }
        this.text('miniHero', INKMAP_ARROWS[s.facing]);
    }

    // --- The parchment ------------------------------------------------------------------

    open(s) {
        this.isOpen = true;
        this.centerOn(s.i, s.j);
        this.show('mapDim', true);
        this.show('mapPanel', true);
        this.drawFull(s);
    }

    close() {
        this.isOpen = false;
        this.show('mapDim', false);
        this.show('mapPanel', false);
    }

    // A copy of a template at a cell of the sheet (u, v: px inside the template's cell; w, h: its size, not the
    // template's), made once.
    place(tpl, id, i, j, u, v, w, h) {
        const t = UI.def(tpl);
        if (!t) return null;
        const m = { t, i, j, u, v, w, h };
        this.made[id] = m;
        return UI.add(Object.assign({}, t, { id, visible: 1 }, this.lay(m)));
    }

    // Every copy of the parchment goes (another floor: they are made again).
    clearFull() {
        for (const id of Object.keys(this.made)) UI.remove(id);
        this.made = {};
    }

    drawFull(s) {
        this.state = s;
        const w = this.world, cell = (UI.def('mapRoom') || { w: 24 }).w, k = cell / 24;
        const at = String(this.floor);
        if (this.drawnAt !== at) { this.clearFull(); this.drawnAt = at; }
        // Inked cells: buttons — a click plans a route.
        for (const key of Object.keys(s.inked)) {
            const [i, j] = key.split(',').map(Number);
            const id = 'mapC_' + i + '_' + j;
            if (this.made[id] || !this.onFloor(j) || !Explore.isFloor(w, i, j)) continue;
            const e = this.place(w.roomAt[j][i] ? 'mapRoom' : 'mapCorr', id, i, j, 0, 0);
            if (e) e.onClick(() => this.onPick(i, j));
        }
        if (w.relief) this.drawRelief(s, cell);
        // Seen arches: a door mark on the wall line (brass — shut, outlined — open or no door). #59: no
        // omens of rooms not entered — a room is a surprise.
        for (const a of w.arches) {
            if (!s.seen[a.id] || !this.onFloor(a.j)) continue;
            if (a.secret && !s.open[a.id]) continue;          // masonry is masonry until it gives way (#81)
            const open = !a.door || !!s.open[a.id];
            const vertical = a.dir === 1 || a.dir === 3;
            const [dx, dy] = Explore.DIRS[a.dir];
            const id = 'mapD_' + a.id.replace(/[^A-Za-z0-9]/g, '_');
            const tpl = open ? 'mapDoorOpen' : 'mapDoor';
            const t = UI.def(tpl);
            if (!t) continue;
            const dw = vertical ? t.h : t.w, dh = vertical ? t.w : t.h;
            const u = (cell - dw) / 2 + dx * cell / 2, v = (cell - dh) / 2 + dy * cell / 2;
            if (this.made[id + '_' + (open ? 'o' : 's')]) continue;
            UI.remove(id);
            this.place(tpl, id, a.i, a.j, u, v, dw, dh);
            this.made[id + '_' + (open ? 'o' : 's')] = {};
        }
        // Seams (M04, #59): no sign — a stone bar where the hero last saw the passage blocked; the map
        // knows only what he saw, a change elsewhere is found by walking into it.
        for (const g of w.gates) {
            for (const id of ['mapS_' + g.id, 'mapSB_' + g.id, 'mapH_' + g.id]) UI.remove(id);
            if (s.gateSaw[g.id] !== false || !this.onFloor(g.j) || g.kind === 'ladder') continue;
            const di = g.ni - g.i, dj = g.nj - g.j, vertical = di !== 0;
            const t = UI.def('mapDoor');
            if (!t) continue;
            const dw = vertical ? t.h + 2 : t.w + 6, dh = vertical ? t.w + 6 : t.h + 2;
            this.place('mapDoor', 'mapSB_' + g.id, g.i, g.j, (cell - dw) / 2 + di * cell / 2, (cell - dh) / 2 + dj * cell / 2, dw, dh);
        }
        // Rooms entered: their omens at the room's corner (the hero's own note — he has been there).
        for (const id of Object.keys(s.entered)) {
            const r = w.rooms[id], lid = 'mapL_' + id;
            if (!r || this.made[lid] || !this.onFloor(r.j)) continue;
            const e = this.place('mapOmen', lid, r.i, r.j, 4 * k, 2 * k);
            if (e) e.setText(Explore.omensOf(w, id).map(k => EXPLORE_OMENS[k].glyph).join(''));
        }
        // Marks: known places not yet walked to (the Shade with your bag — GDD §9.3).
        this.marks.forEach((m, n) => {
            if (!this.onFloor(m.j)) { UI.remove('mapK_' + n); delete this.made['mapK_' + n]; return; }
            const e = this.place('mapMark', 'mapK_' + n, m.i, m.j, 0, 4 * k);
            if (e) e.setText(m.text);
        });
        // a mark taken off the list (the bag found) leaves no copy behind
        for (const id of Object.keys(this.made)) if (/^mapK_\d+$/.test(id) && Number(id.slice(5)) >= this.marks.length) { UI.remove(id); delete this.made[id]; }
        // 2026-11-28 (list 50) the player's own marks, in the middle of their cell
        const pin = UI.def('mapPin'), want = {};
        for (const at of this.pins) {
            const [i, j] = at.split(',').map(Number), id = 'mapP_' + i + '_' + j;
            if (!pin || !this.onFloor(j)) continue;
            want[id] = true;
            if (!this.made[id]) this.place('mapPin', id, i, j, (cell - pin.w) / 2, (cell - pin.h) / 2);
        }
        for (const id of Object.keys(this.made)) if (id.startsWith('mapP_') && !want[id]) { UI.remove(id); delete this.made[id]; }
        this.setRoute(this.path);
        this.toTop('mapHero');
        this.drawHero(s);
        this.slide();
    }

    // 2026-12-02 the relief over the inked cells (Explore.reliefOf), each mark made once: a cell a step up lighter (two
    // steps: twice), a step down darker; steps as three strokes on the lower side of their edge; the channel as a line
    // by its wall (an L round a turn's inner corner); a footbridge across it; where its water falls, a pale spot.
    drawRelief(s, cell) {
        const R = this.world.relief, D = Explore.DIRS;
        const ink = (i, j) => this.onFloor(j) && !!s.inked[Explore.key(i, j)] && Explore.isFloor(this.world, i, j);
        const put = (tpl, id, i, j, u, v, w, h) => { if (!this.made[id]) this.place(tpl, id, i, j, u, v, w, h); };
        const rise = (i, j) => R.rise[i + ',' + j] || 0, T = 2, far = cell - T - 0.5;
        const dirTo = (i, j, ni, nj) => D.findIndex(([dx, dy]) => i + dx === ni && j + dy === nj);
        for (const key of Object.keys(s.inked)) {
            const [i, j] = key.split(',').map(Number);
            if (!ink(i, j)) continue;
            const r = rise(i, j);
            for (let n = 0; n < Math.round(Math.abs(r) / 60); n++) put(r > 0 ? 'mapUp' : 'mapDown', 'mapR_' + i + '_' + j + '_' + n, i, j, 0, 0, cell, cell);
            const c = R.channel[key];
            if (!c) continue;
            // the line by the side d over [a, b] of it (shares of the cell, west to east or north to south)
            const line = (d, a, b, n) => {
                const id = 'mapW_' + i + '_' + j + '_' + n, len = cell * (b - a);
                if (d % 2) put('mapWater', id, i, j, d === 1 ? far : 0.5, cell * a, T, len);
                else put('mapWater', id, i, j, cell * a, d === 2 ? far : 0.5, len, T);
            };
            const half = (d) => (d === 1 || d === 2 ? [0.5, 1] : [0, 0.5]);          // the half of a side toward d
            if (c.corner) {
                const [d1, d2] = c.corner, h1 = half(d1), h2 = half(d2);
                line(d2, h1[0], h1[1], 0);
                line(d1, h2[0], h2[1], 1);
                continue;
            }
            line(c.side, 0, 1, 0);
            // the water falls over the edge it runs to, down to a lower stretch of the channel
            const [fx, fy] = D[c.flow] || [0, 0];
            if (c.flow >= 0 && R.channel[(i + fx) + ',' + (j + fy)] && rise(i + fx, j + fy) < r) {
                const across = c.side === 1 || c.side === 2 ? cell - T / 2 - 0.5 : T / 2 + 0.5, at = fx > 0 || fy > 0 ? cell : 0;
                const cx = fx ? at : across, cy = fy ? at : across, S = 5;
                put('mapFall', 'mapF_' + i + '_' + j, i, j, Math.max(0, Math.min(cell - S, cx - S / 2)), Math.max(0, Math.min(cell - S, cy - S / 2)), S, S);
            }
        }
        // steps: drawn once, in the lower cell of their edge
        for (const e of R.treads) {
            const [a, b] = e.split('>'), [i, j] = a.split(',').map(Number), [ni, nj] = b.split(',').map(Number), d = dirTo(i, j, ni, nj);
            if (d < 0 || rise(i, j) >= rise(ni, nj) || !ink(i, j)) continue;
            const len = cell * 0.6, from = (cell - len) / 2;
            for (let n = 0; n < 3; n++) {
                const off = 1.5 + n * 2.2, id = 'mapT_' + i + '_' + j + '_' + d + '_' + n;
                if (d % 2) put('mapStep', id, i, j, d === 1 ? cell - off - 1 : off, from, 1, len);
                else put('mapStep', id, i, j, from, d === 2 ? cell - off - 1 : off, len, 1);
            }
        }
        // the footbridges: a plank across the line, in the middle of the side it crosses
        for (const e of R.footbridges) {
            const [a, b] = e.split('>');
            for (const [from, to] of [[a, b], [b, a]]) {
                const c = R.channel[from], [i, j] = from.split(',').map(Number), [ni, nj] = to.split(',').map(Number), d = dirTo(i, j, ni, nj);
                if (!c || c.side !== d || !ink(i, j)) continue;
                const W = 4, L = 6;
                if (d % 2) put('mapBridge', 'mapB_' + i + '_' + j, i, j, d === 1 ? cell - L : 0, (cell - W) / 2, L, W);
                else put('mapBridge', 'mapB_' + i + '_' + j, i, j, (cell - W) / 2, d === 2 ? cell - L : 0, W, L);
                break;
            }
        }
    }

    // The hero: an arrow centered in his cell, over the ink (on another floor: not shown).
    drawHero(s) {
        const hero = UI.get('mapHero'), t = UI.def('mapHero'), k = (UI.def('mapRoom') || { w: 24 }).w / 24;
        if (!hero || !t) return;
        Object.assign(hero.def, this.lay({ t, i: s.i, j: s.j, u: 5 * k, v: k }));
        hero.setText(INKMAP_ARROWS[s.facing]);
        hero.show(this.onFloor(s.j));
    }

    // A planned route as crimson dots (those of the floor shown); [] or null clears it.
    setRoute(path) {
        for (const id of this.dots) UI.remove(id);
        this.dots = [];
        this.path = path || [];
        const k = (UI.def('mapRoom') || { w: 24 }).w / 24;
        this.path.forEach(([i, j], n) => {
            if (!this.onFloor(j)) return;
            const id = 'mapDot_' + n;
            this.place('mapDot', id, i, j, 7 * k, -k);
            this.dots.push(id);
        });
    }

    // A new level takes the HUD: the copies of this map go.
    dispose() {
        if (typeof window !== 'undefined' && window.removeEventListener) for (const [k, fn] of Object.entries(this.handlers)) window.removeEventListener(k, fn, { capture: true });
        this.handlers = {};
        this.clearFull();
        for (const id of this.dots) UI.remove(id);
        for (const { c, r } of this.slots) { UI.remove('miniRoom_' + c + '_' + r); UI.remove('miniCorr_' + c + '_' + r); }
        this.dots = [];
        this.drawnAt = '';
        this.close();
    }

    text(id, v) { const e = UI.get(id); if (e) e.setText(v); }
    show(id, on) { const e = UI.get(id); if (e) e.show(on); }
}
