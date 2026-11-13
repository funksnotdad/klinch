// InkMap.js — the ink map of a sortie (M03, GDD §8.2) on the HUD: a mini-map (9×9 cells around
// the hero, always on) and the full parchment («Карта», M) where a click on an inked cell plans
// an autopath. Everything is copies of TEMPLATE records of UILayout.js (miniRoom, miniCorr,
// mapRoom, mapCorr, mapDoor, mapDoorOpen, mapOmen, mapDot): offsets derived from the template,
// colors and sizes from the editor (skill ui). It reads the Explore state and never changes it.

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
        /** @type {{ i: number, j: number, text: string }[]} marks on the parchment (the Marauder's room, M06) */
        this.marks = [];
        this.buildMini();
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
            const inked = !!s.inked[Explore.key(i, j)];
            const room = inked && Explore.isFloor(this.world, i, j) ? this.world.roomAt[j][i] : '';
            this.show('miniRoom_' + c + '_' + r, inked && !!room);
            this.show('miniCorr_' + c + '_' + r, inked && !room);
        }
        this.text('miniHero', INKMAP_ARROWS[s.facing]);
    }

    // --- The parchment ------------------------------------------------------------------

    open(s) {
        this.isOpen = true;
        this.show('mapDim', true);
        this.show('mapPanel', true);
        this.drawFull(s);
    }

    close() {
        this.isOpen = false;
        this.show('mapDim', false);
        this.show('mapPanel', false);
    }

    // A copy of a template at a cell (u, v — px inside the cell), made once.
    place(tpl, id, i, j, u, v, extra) {
        const t = UI.def(tpl);
        if (!t) return null;
        const base = UI.def('mapRoom') || t;
        const def = Object.assign({}, t, { id, x: base.x + i * base.w + u, y: base.y + j * base.h + v, visible: 1 }, extra || {});
        this.made[id] = true;
        return UI.add(def);
    }

    drawFull(s) {
        const w = this.world, cell = (UI.def('mapRoom') || { w: 24 }).w;
        // Inked cells: buttons — a click plans a route.
        for (const k of Object.keys(s.inked)) {
            const [i, j] = k.split(',').map(Number);
            const id = 'mapC_' + i + '_' + j;
            if (this.made[id]) continue;
            const e = this.place(w.roomAt[j][i] ? 'mapRoom' : 'mapCorr', id, i, j, 0, 0);
            if (e) e.onClick(() => this.onPick(i, j));
        }
        // Seen arches: a door mark on the wall line (brass — shut, outlined — open or no door), and
        // the omen of the far room on the corridor side while that room is not entered yet.
        for (const a of w.arches) {
            if (!s.seen[a.id]) continue;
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
            const oid = 'mapO_' + a.id.replace(/[^A-Za-z0-9]/g, '_');
            if (s.entered[a.far]) { UI.remove(oid); continue; }
            if (!this.made[oid]) {
                const glyphs = Explore.omenFace(w, a, true).map(k => EXPLORE_OMENS[k].glyph).join('');
                const e = this.place('mapOmen', oid, a.ci, a.cj, 4, 2);
                if (e) e.setText(glyphs);
            }
        }
        // Seams of the pair (M04): the emblem where seen, a brass bar when sealed, hatching on a
        // changed seam until the hero looks at it again («не проверен», GDD §8.2).
        for (const g of w.gates) {
            for (const id of ['mapS_' + g.id, 'mapSB_' + g.id, 'mapH_' + g.id]) UI.remove(id);
            if (!s.gateSeen[g.id] && !s.hatch[g.id]) continue;
            const di = g.ni - g.i, dj = g.nj - g.j, vertical = di !== 0;
            const t = UI.def('mapDoor');
            if (!s.gates[g.id] && t) {
                const dw = vertical ? t.h + 2 : t.w + 6, dh = vertical ? t.w + 6 : t.h + 2;
                this.place('mapDoor', 'mapSB_' + g.id, g.i, g.j, (cell - dw) / 2 + di * cell / 2, (cell - dh) / 2 + dj * cell / 2, { w: dw, h: dh });
            }
            this.place('mapSeam', 'mapS_' + g.id, g.i, g.j, di * cell / 2 + 5, dj * cell / 2 + 2);
            if (s.hatch[g.id]) this.place('mapHatch', 'mapH_' + g.id, g.ni, g.nj, 4, 0);
        }
        // Rooms entered: their omens at the room's corner, the far-room hints of their arches drop.
        for (const id of Object.keys(s.entered)) {
            const r = w.rooms[id], lid = 'mapL_' + id;
            if (!r || this.made[lid]) continue;
            const e = this.place('mapOmen', lid, r.i, r.j, 4, 2);
            if (e) e.setText(Explore.omensOf(w, id).map(k => EXPLORE_OMENS[k].glyph).join(''));
            for (const a of w.arches) if (a.far === id) UI.remove('mapO_' + a.id.replace(/[^A-Za-z0-9]/g, '_'));
        }
        // Marks: known places not yet walked to (the Marauder with your bag — GDD §9.3).
        this.marks.forEach((m, k) => {
            const e = this.place('mapMark', 'mapK_' + k, m.i, m.j, 0, 4);
            if (e) e.setText(m.text);
        });
        // The hero: an arrow centered in his cell, over the ink.
        this.toTop('mapHero');
        const hero = UI.get('mapHero'), base = UI.def('mapRoom');
        if (hero && base) {
            hero.def.x = base.x + s.i * base.w + 5;
            hero.def.y = base.y + s.j * base.h + 1;
            hero.setText(INKMAP_ARROWS[s.facing]);
        }
    }

    // A planned route as crimson dots; [] or null clears it.
    setRoute(path) {
        for (const id of this.dots) UI.remove(id);
        this.dots = [];
        (path || []).forEach(([i, j], k) => {
            const id = 'mapDot_' + k;
            this.place('mapDot', id, i, j, 7, -1);
            this.dots.push(id);
        });
    }

    // A new level takes the HUD: the copies of this map go.
    dispose() {
        for (const id of Object.keys(this.made)) UI.remove(id);
        for (const id of this.dots) UI.remove(id);
        for (const { c, r } of this.slots) { UI.remove('miniRoom_' + c + '_' + r); UI.remove('miniCorr_' + c + '_' + r); }
        this.made = {};
        this.dots = [];
        this.close();
    }

    text(id, v) { const e = UI.get(id); if (e) e.setText(v); }
    show(id, on) { const e = UI.get(id); if (e) e.show(on); }
}
