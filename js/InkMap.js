// InkMap.js — the ink map of a sortie (M03, GDD §8.2) on the HUD: a mini-map (9×9 cells around
// the hero, always on) and the full parchment («Карта», M) where a click on an inked cell plans
// an autopath. Everything is copies of TEMPLATE records of UILayout.js (miniRoom, miniCorr,
// mapRoom, mapCorr, mapDoor, mapDoorOpen, mapOmen, mapDot): offsets derived from the template,
// colors and sizes from the editor (skill ui). It reads the Explore state and never changes it.
// #81: the parchment shows a WINDOW of the level (mapArea: as many cells as fit) — opened on the
// hero, moved by pan() (WASD while it is open); a level smaller than the window is drawn whole.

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
        /** @type {Record<string, boolean>} parchment elements already made */
        this.made = {};
        /** @type {string[]} route dot ids */
        this.dots = [];
        this.isOpen = false;
        /** @type {{ i: number, j: number, text: string }[]} marks on the parchment (the Shade's room, M06) */
        this.marks = [];
        this.ox = 0;                       // the window's top-left cell (#81)
        this.oy = 0;
        this.floor = 0;                    // the floor shown (Storeys)
        this.drawnAt = '';                 // the window the parchment's copies were made for
        /** @type {number[][]} the planned route (redrawn when the window moves) */
        this.path = [];
        /** @type {Record<string, any> | null} the Explore state last drawn (a drag redraws it) */
        this.state = null;
        /** @type {Record<string, (e: any) => void>} window listeners of the drag (removed on dispose) */
        this.handlers = {};
        this.buildMini();
        this.bindDrag();
    }

    // PT 2026-11-19: the open parchment is dragged with any mouse button held, and scrolled with the
    // wheel (Shift — sideways); a drag is not a click on a cell.
    bindDrag() {
        if (typeof window === 'undefined' || !window.addEventListener) return;
        const inside = (e) => {
            const a = UI.get('mapArea'), r = a && a.el.getBoundingClientRect();
            return !!r && e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
        };
        /** @type {{ x: number, y: number, ox: number, oy: number, moved: boolean } | null} */
        let drag = null;
        let eat = false;
        const moveTo = (ox, oy) => {
            const was = this.ox + ',' + this.oy;
            this.setWindow(ox, oy);
            if (this.ox + ',' + this.oy !== was && this.state) this.drawFull(this.state);
        };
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
                moveTo(drag.ox - dx / px, drag.oy - dy / px);
            },
            pointerup: () => { if (drag && drag.moved) eat = true; drag = null; },
            click: (e) => { if (eat) { eat = false; e.stopPropagation(); e.preventDefault(); } },
            contextmenu: (e) => { if (this.isOpen && inside(e)) e.preventDefault(); },
            wheel: (e) => {
                if (!this.isOpen || !inside(e)) return;
                e.preventDefault();
                const side = e.shiftKey || Math.abs(e.deltaX) > Math.abs(e.deltaY);
                const d = 3 * Math.sign(side ? (e.deltaX || e.deltaY) : e.deltaY);
                moveTo(this.ox + (side ? d : 0), this.oy + (side ? 0 : d));
            }
        };
        for (const [k, fn] of Object.entries(this.handlers)) window.addEventListener(k, fn, { capture: true, passive: false });
    }

    // The window: its size in cells (what fits the mapArea template), its top-left cell.
    win() {
        const area = UI.def('mapArea'), cell = (UI.def('mapRoom') || { w: 24 }).w;
        const vw = area ? Math.max(1, Math.floor(area.w / cell)) : this.world.w, vh = area ? Math.max(1, Math.floor(area.h / cell)) : this.world.h;
        return { vw, vh, cell, x: area ? area.x : (UI.def('mapRoom') || { x: 50 }).x, y: area ? area.y : (UI.def('mapRoom') || { y: 50 }).y };
    }

    // The window at (ox, oy), kept inside the level (inside the floor shown, on a level of several).
    setWindow(ox, oy) {
        const { vw, vh } = this.win(), st = this.world.storeys, top = st ? this.floor * st.rows : 0, h = st ? st.rows : this.world.h;
        this.ox = Math.max(0, Math.min(Math.max(0, this.world.w - vw), Math.round(ox)));
        this.oy = top + Math.max(0, Math.min(Math.max(0, h - vh), Math.round(oy) - top));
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

    inWindow(i, j) {
        const { vw, vh } = this.win();
        const st = this.world.storeys;
        if (st && Math.floor(j / st.rows) !== this.floor) return false;
        return i >= this.ox && i < this.ox + vw && j >= this.oy && j < this.oy + vh;
    }

    // WASD on the open parchment: the window moves by a quarter of itself.
    pan(dx, dy, s) {
        const { vw, vh } = this.win();
        this.setWindow(this.ox + dx * Math.ceil(vw / 4), this.oy + dy * Math.ceil(vh / 4));
        this.drawFull(s);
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
        const { vw, vh } = this.win();
        this.show('mapPan', this.world.w > vw || (this.world.storeys ? this.world.storeys.rows : this.world.h) > vh);
        this.drawFull(s);
    }

    close() {
        this.isOpen = false;
        this.show('mapDim', false);
        this.show('mapPanel', false);
    }

    // A copy of a template at a cell (u, v — px inside the cell), made once; cells are counted from
    // the window's corner.
    place(tpl, id, i, j, u, v, extra) {
        const t = UI.def(tpl);
        if (!t) return null;
        const wn = this.win();
        const def = Object.assign({}, t, { id, x: wn.x + (i - this.ox) * wn.cell + u, y: wn.y + (j - this.oy) * wn.cell + v, visible: 1 }, extra || {});
        this.made[id] = true;
        return UI.add(def);
    }

    // Every copy of the parchment goes (the window moved: they are made again where they now fall).
    clearFull() {
        for (const id of Object.keys(this.made)) UI.remove(id);
        this.made = {};
    }

    drawFull(s) {
        this.state = s;
        const w = this.world, wn = this.win(), cell = wn.cell, k = cell / 24;
        const at = this.ox + ',' + this.oy + ',' + this.floor;
        if (this.drawnAt !== at) { this.clearFull(); this.drawnAt = at; }
        // Inked cells: buttons — a click plans a route.
        for (const key of Object.keys(s.inked)) {
            const [i, j] = key.split(',').map(Number);
            const id = 'mapC_' + i + '_' + j;
            if (this.made[id] || !this.inWindow(i, j) || !Explore.isFloor(w, i, j)) continue;
            const e = this.place(w.roomAt[j][i] ? 'mapRoom' : 'mapCorr', id, i, j, 0, 0);
            if (e) e.onClick(() => this.onPick(i, j));
        }
        // Seen arches: a door mark on the wall line (brass — shut, outlined — open or no door). #59: no
        // omens of rooms not entered — a room is a surprise.
        for (const a of w.arches) {
            if (!s.seen[a.id] || !this.inWindow(a.i, a.j)) continue;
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
            this.place(tpl, id, a.i, a.j, u, v, { w: dw, h: dh });
            this.made[id + '_' + (open ? 'o' : 's')] = true;
        }
        // Seams (M04, #59): no sign — a stone bar where the hero last saw the passage blocked; the map
        // knows only what he saw, a change elsewhere is found by walking into it.
        for (const g of w.gates) {
            for (const id of ['mapS_' + g.id, 'mapSB_' + g.id, 'mapH_' + g.id]) UI.remove(id);
            if (s.gateSaw[g.id] !== false || !this.inWindow(g.i, g.j)) continue;
            const di = g.ni - g.i, dj = g.nj - g.j, vertical = di !== 0;
            const t = UI.def('mapDoor');
            if (!t) continue;
            const dw = vertical ? t.h + 2 : t.w + 6, dh = vertical ? t.w + 6 : t.h + 2;
            this.place('mapDoor', 'mapSB_' + g.id, g.i, g.j, (cell - dw) / 2 + di * cell / 2, (cell - dh) / 2 + dj * cell / 2, { w: dw, h: dh });
        }
        // Rooms entered: their omens at the room's corner (the hero's own note — he has been there).
        for (const id of Object.keys(s.entered)) {
            const r = w.rooms[id], lid = 'mapL_' + id;
            if (!r || this.made[lid] || !this.inWindow(r.i, r.j)) continue;
            const e = this.place('mapOmen', lid, r.i, r.j, 4 * k, 2 * k);
            if (e) e.setText(Explore.omensOf(w, id).map(k => EXPLORE_OMENS[k].glyph).join(''));
        }
        // Marks: known places not yet walked to (the Shade with your bag — GDD §9.3).
        this.marks.forEach((m, n) => {
            if (!this.inWindow(m.i, m.j)) { UI.remove('mapK_' + n); return; }
            const e = this.place('mapMark', 'mapK_' + n, m.i, m.j, 0, 4 * k);
            if (e) e.setText(m.text);
        });
        this.setRoute(this.path);
        // The hero: an arrow centered in his cell, over the ink (out of the window — not shown).
        this.toTop('mapHero');
        const hero = UI.get('mapHero');
        if (hero) {
            hero.def.x = wn.x + (s.i - this.ox) * cell + 5 * k;
            hero.def.y = wn.y + (s.j - this.oy) * cell + k;
            hero.setText(INKMAP_ARROWS[s.facing]);
            hero.show(this.inWindow(s.i, s.j));
        }
    }

    // A planned route as crimson dots (those in the window); [] or null clears it.
    setRoute(path) {
        for (const id of this.dots) UI.remove(id);
        this.dots = [];
        this.path = path || [];
        const k = this.win().cell / 24;
        this.path.forEach(([i, j], n) => {
            if (!this.inWindow(i, j)) return;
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
