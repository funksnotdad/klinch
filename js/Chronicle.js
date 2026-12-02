// Chronicle.js — «Хроника» (the author's decision of 2026-12-02): ONE log of everything the game tells the
// player, seen in Кромка, in a sortie and in a fight (bottom right), hidden while a talk (talkDim) or a map
// is up. What goes in: the place (a street of Кромка, a room of the tier with the landmark), the hero's
// deeds, the dice with their numbers, the exchanges of a fight, the world (the Moon, the debt, Чутьё, the
// Шевеление, far sounds). It replaces the Seal's line of every scene, the room's plate, the town's title,
// the sortie's tier-Moon-debt line and the fight's own log of exchanges.
//
// Writing (the scenes, and the tasks to come: the tier's exits, the sluice, the prologue, the floors):
//   Chronicle.add(kind, text, opts)   kind — a source id of CHRONICLE_SOURCES ('room', 'roll', 'rest' …),
//                                     its type comes from there; or a bare type ('place' | 'deed' | 'roll'
//                                     | 'fight' | 'world'), never switched off. opts { tier, moon } — where it
//                                     happened, if not where the hero is now (Chronicle.at).
//   Chronicle.state(key, value, text, kind)  only when value changed for key (a room, HP, the debt); a key
//                                     shared by two sources (a room, then a corridor) counts both
//   Chronicle.sep(text)               a separator line: a tier, Кромка, a new Moon — shown in every tab
//   Chronicle.at({ tier, moon })      where the hero is: stamped into each entry (tier 0 — Кромка)
//   Chronicle.bind(list)              the entries: profile.chronicle in the game (saved with the profile)
// An entry: { t, type, src, text, tier, moon, n } — t: Date.now(), n: the same line so many times in a row;
// a state entry also has { key, v }. Each new entry goes to logs/game.log too (GameLog, level 'chron').
//
// The panel (UILayout.js, made by art/ui/make-hud-layout.mjs): two frames alike — chrS (usual) and chrB
// (tall), each with its tabs (P + 'Tab' k, highlight P + 'TabOn' k), its list P + 'List' (the lines are
// copies of the templates chrRow_<type>, chrRowB_<type> — the last batch, bright — and chrRow_sep), the
// wheel's catcher P + 'Wheel' and P + 'New' («Новое: N»); chrSet — the window of the switches (copies of
// chrSetOpt / chrSetOptOn). C or the frame's button changes the size; the handle P + 'Grip' drags it (CHRONICLE_MIN_W). The switches, the tab and the size
// live in Store (klinch.chronicle), for every save alike. A switched off source is not written at all.

/** The tabs in order: everything, then the five types. */
const CHRONICLE_TABS = [['all', 'Всё'], ['place', 'Место'], ['deed', 'Дела'], ['roll', 'Броски'], ['fight', 'Бой'], ['world', 'Мир']];

/** The sources: one switch each in the settings window; off — switched off until the player turns it on. */
const CHRONICLE_SOURCES = [
    { id: 'street', type: 'place', name: 'Улица и место в Кромке' },
    { id: 'room', type: 'place', name: 'Комната яруса' },
    { id: 'corridor', type: 'place', name: 'Выход в коридор', off: true },
    { id: 'landmark', type: 'place', name: 'Ориентир у входа в комнату' },
    { id: 'moon', type: 'world', name: 'Луна' },
    { id: 'debt', type: 'world', name: 'Долг Печати и Эхо' },
    { id: 'hp', type: 'world', name: 'HP и раны' },
    { id: 'fed', type: 'world', name: 'Сытость и горн' },
    { id: 'pressure', type: 'world', name: 'Чутьё' },
    { id: 'shift', type: 'world', name: 'Шевеление' },
    { id: 'noise', type: 'world', name: 'Звуки издалека' },
    { id: 'foes', type: 'world', name: 'Враги услышали или заметили' },
    { id: 'deed', type: 'deed', name: 'Дела героя' },
    { id: 'rest', type: 'deed', name: 'Отдых' },
    { id: 'roll', type: 'roll', name: 'Броски кубика' },
    { id: 'fight', type: 'fight', name: 'Размены' },
    { id: 'seal', type: 'fight', name: 'Замечания Печати в бою' }
];

/** @satisfies {Record<string, any>} */
const Chronicle = {
    TYPES: ['place', 'deed', 'roll', 'fight', 'world'],
    PREFS_KEY: 'klinch.chronicle',
    /** Shown over the panel's place: while one of them is up, the Chronicle hides. */
    BLOCKERS: ['talkDim', 'mapPanel', 'tmDim', 'bInvDim', 'prolDim', 'prolWhite', 'tierCard'],
    /** Windows that lie over it with their own dim: C does nothing under them. */
    COVERS: ['hwDim', 'menuDim', 'devDim', 'reportDim', 'rsPanel'],
    /** The frame drawn last ('' hidden): a HUD coming up or going away redraws it. */
    shownFrame: '',
    /** @type {any[]} */
    list: [],
    where: { tier: 0, moon: 0 },
    /** @type {Record<string, string>} the last value written per state key in this page load */
    last: {},
    /** @type {{ off: Record<string, boolean>, tab: string, big: boolean } | null} */
    prefs: null,
    on: false,          // init() was called: the panel belongs to this scene
    setOpen: false,     // the settings window is up
    hidden: false,      // a talk or a map covers its place now (tick)
    back: 0,            // lines scrolled up from the newest (0 — following the new ones)
    unseen: 0,          // entries that came while scrolled up
    wheelAcc: 0,        // wheel px not yet turned into lines
    dirty: false,
    /** @type {Record<string, string>} the template each line copy was made from */
    made: {},

    params() {
        const U = 'undefined';
        return {
            max: typeof CHRONICLE_MAX !== U ? CHRONICLE_MAX : 300,
            step: typeof CHRONICLE_ROW_STEP !== U ? CHRONICLE_ROW_STEP : 18,
            chars: this.cols || (typeof CHRONICLE_ROW_CHARS !== U ? CHRONICLE_ROW_CHARS : 80),
            minW: typeof CHRONICLE_MIN_W !== U ? CHRONICLE_MIN_W : 300,
            minH: typeof CHRONICLE_MIN_H !== U ? CHRONICLE_MIN_H : 120,
            charPx: typeof CHRONICLE_CHAR_PX !== U ? CHRONICLE_CHAR_PX : 6.2,
            fresh: typeof CHRONICLE_FRESH_SEC !== U ? CHRONICLE_FRESH_SEC : 2,
            wheelPx: typeof CHRONICLE_WHEEL_PX !== U ? CHRONICLE_WHEEL_PX : 33,
            gap: typeof CHRONICLE_OPT_GAP !== U ? CHRONICLE_OPT_GAP : 8
        };
    },

    // --- Writing --------------------------------------------------------------------------------

    source(id) { return CHRONICLE_SOURCES.find(s => s.id === id) || null; },

    // Is a source written? A bare type, 'sep' or an unknown id always is.
    enabled(src) {
        const s = this.source(src);
        if (!s) return true;
        const v = this.prefsOf().off[src];
        return !(v == null ? !!s.off : v);
    },

    typeOf(kind) {
        const s = this.source(kind);
        return s ? s.type : kind === 'sep' || this.TYPES.includes(kind) ? kind : 'deed';
    },

    /** @param {string} kind @param {any} text @param {{ tier?: number, moon?: number, key?: string, v?: string }} [opts] */
    add(kind, text, opts) {
        const line = String(text == null ? '' : text).trim();
        if (!line || !this.enabled(kind)) return null;
        const o = opts || {}, list = this.list, prev = list[list.length - 1];
        const tier = o.tier != null ? o.tier : this.where.tier, moon = o.moon != null ? o.moon : this.where.moon;
        // the same line again: counted («(3 раза)»), not repeated; a separator just stays
        if (prev && prev.src === kind && prev.text === line && prev.tier === tier) {
            if (kind === 'sep') return prev;
            prev.n = (prev.n || 1) + 1;
            prev.t = Date.now();
            this.changed(prev, true);
            return prev;
        }
        /** @type {any} */
        const e = { t: Date.now(), type: this.typeOf(kind), src: kind, text: line, tier, moon, n: 1 };
        if (o.key) { e.key = o.key; e.v = o.v; }
        list.push(e);
        const max = this.params().max;
        if (list.length > max) list.splice(0, list.length - max);
        this.changed(e, false);
        return e;
    },

    // Written only when value changed for key. After a reload the last value comes from the save's entries.
    state(key, value, text, kind) {
        const v = value != null && typeof value === 'object' ? JSON.stringify(value) : String(value);
        if (this.known(key) === v) return null;
        this.last[key] = v;
        return this.add(kind || key, text, { key, v });
    },

    // The last value written for a state key: this page load's, or after a reload the save's last such entry;
    // undefined — never written.
    known(key) {
        if (!(key in this.last)) {
            for (let k = this.list.length - 1; k >= 0; k--) if (this.list[k].key === key) { this.last[key] = this.list[k].v; break; }
        }
        return this.last[key];
    },

    sep(text) { return this.add('sep', text); },

    at(w) { Object.assign(this.where, w || {}); },

    bind(list) {
        this.list = Array.isArray(list) ? list : [];
        this.last = {};
        this.back = 0;
        this.unseen = 0;
        this.dirty = true;
    },

    changed(e, again) {
        if (typeof GameLog !== 'undefined') GameLog.line('chron', e.type + ': ' + this.label(e));
        const tab = this.prefsOf().tab;
        if (this.back > 0 && (tab === 'all' || e.type === tab || e.type === 'sep')) {
            if (!again) this.back += this.wrap(this.label(e), this.params().chars).length;
            this.unseen++;
        }
        this.dirty = true;
    },

    // --- Lines ------------------------------------------------------------------------------------

    label(e) {
        const n = e.n || 1;
        return n > 1 ? e.text + ' (' + n + ' ' + this.times(n) + ')' : e.text;
    },

    times(n) {
        const d = n % 10, h = n % 100;
        return d >= 2 && d <= 4 && (h < 12 || h > 14) ? 'раза' : 'раз';
    },

    // A text cut into lines of at most n characters at a space; the following lines indented by two.
    wrap(text, n) {
        const out = [];
        for (const part of String(text).split('\n')) {
            let rest = part;
            while (rest.length > n) {
                let cut = rest.lastIndexOf(' ', n);
                if (cut < n / 3) cut = n;
                out.push(rest.slice(0, cut).trimEnd());
                rest = '  ' + rest.slice(cut).trimStart();
            }
            out.push(rest);
        }
        return out;
    },

    // The entries of a tab as list lines { text, tpl }: tpl — the template of the line's look (the last
    // batch, entries within CHRONICLE_FRESH_SEC of the newest, bright). Separators stand in every tab.
    lines(tab) {
        const P = this.params(), list = this.list, out = [];
        const newest = list.length ? list[list.length - 1].t : 0, fresh = P.fresh * 1000;
        for (const e of list) {
            if (tab !== 'all' && e.type !== tab && e.type !== 'sep') continue;
            const tpl = e.type === 'sep' ? 'chrRow_sep' : (newest - e.t <= fresh ? 'chrRowB_' : 'chrRow_') + e.type;
            for (const text of this.wrap(this.label(e), P.chars)) out.push({ text, tpl });
        }
        return out;
    },

    // --- Settings ---------------------------------------------------------------------------------

    /** The layout's own frame sizes, read once: { chrS: { w, h }, chrB } */
    base: {},
    /** The size last put on each frame ('WxH'): applySize skips what is done. */
    sized: {},
    /** Characters one line holds at the frame's current width (null: CHRONICLE_ROW_CHARS). */
    cols: 0,
    /** The height the icons are placed for. */
    iconsAt: 0,

    prefsOf() {
        if (this.prefs) return this.prefs;
        const d = typeof Store !== 'undefined' ? Store.getJSON(this.PREFS_KEY, {}) : {};
        const tabs = CHRONICLE_TABS.map(t => t[0]);
        this.prefs = { off: d.off && typeof d.off === 'object' ? Object.assign({}, d.off) : {}, tab: tabs.includes(d.tab) ? d.tab : 'all', big: !!d.big, sizes: this.sizesFrom(d.sizes) };
        return this.prefs;
    },

    // The stored sizes: only { w, h } of a number pair, for chrS and chrB.
    sizesFrom(d) {
        const out = {};
        for (const P of ['chrS', 'chrB']) { const z = d && d[P]; if (z && Number(z.w) > 0 && Number(z.h) > 0) out[P] = { w: Number(z.w), h: Number(z.h) }; }
        return out;
    },

    savePrefs() {
        if (typeof Store !== 'undefined') Store.set(this.PREFS_KEY, JSON.stringify(this.prefsOf()));
    },

    toggleSource(id) {
        this.prefsOf().off[id] = this.enabled(id);
        this.savePrefs();
        this.render();
    },

    // --- The panel --------------------------------------------------------------------------------

    init() {
        if (typeof UI === 'undefined' || !UI.root) return;
        this.prefsOf();
        this.on = true;
        for (const P of ['chrS', 'chrB']) {
            CHRONICLE_TABS.forEach(([id], k) => this.click(P + 'Tab' + k, () => this.setTab(id)));
            this.gripDrag(P);
            this.click(P + 'New', () => { this.back = 0; this.unseen = 0; this.render(); });
            const w = UI.get(P + 'Wheel');
            if (w) w.el.addEventListener('wheel', (e) => this.onWheel(e), { passive: false });
        }
        this.click('chrSize', () => this.toggleSize());
        this.click('chrGear', () => this.openSet(!this.setOpen));
        this.click('chrSetDone', () => this.openSet(false));
        this.buildSet();
        window.addEventListener('keydown', (e) => this.onKey(e));
        this.hidden = this.blocked();
        this.render();
    },

    // Every frame (KlinchGame.update, the gyms' loop): hides it under a talk or a map, draws what changed.
    // away: the scene has no Chronicle at all (the prologue keeps its own Seal line).
    tick(away) {
        if (!this.on) return;
        const h = !!away || this.blocked();
        if (h !== this.hidden) { this.hidden = h; this.dirty = true; }
        const f = h ? '' : this.frame();
        if (f !== this.shownFrame) { this.shownFrame = f; this.dirty = true; }
        if (this.dirty) this.render();
    },

    // An element shown on screen: it and every container it sits in.
    seen(id) {
        const e = UI.get(id);
        if (!e) return false;
        for (let x = e; x; x = UI.parentOf(x.def)) if (!x.visible) return false;
        return true;
    },

    blocked() { return this.BLOCKERS.some(id => this.seen(id)); },

    frame() { return this.prefsOf().big ? 'chrB' : 'chrS'; },

    // The frame's size as dragged: { w, h } per frame in the prefs, kept between the least and the most the screen
    // allows (the layout's own size when never dragged). base — the layout's size, read before the first change.
    sizeOf(P) {
        const q = this.params(), d = UI.def(P);
        if (!d) return null;
        if (!this.base[P]) this.base[P] = { w: Number(d.w) || 520, h: Number(d.h) || 236 };
        const scr = UI.size(), mine = (this.prefsOf().sizes || {})[P] || this.base[P];
        return this.clampSize(mine.w, mine.h, scr.w - 32, scr.h - 32, q);
    },

    // Pure: w and h kept in [minW, maxW] and [minH, maxH] (a screen narrower than minW still gets minW).
    clampSize(w, h, maxW, maxH, q) {
        const p = q || this.params();
        return { w: Math.round(Math.max(p.minW, Math.min(Math.max(p.minW, maxW), Number(w) || p.minW))), h: Math.round(Math.max(p.minH, Math.min(Math.max(p.minH, maxH), Number(h) || p.minH))) };
    },

    // Puts the frame, its list and its tabs at the size of P; the lines wrap by the list's width.
    applySize(P) {
        const z = this.sizeOf(P), fd = UI.def(P), ld = UI.def(P + 'List');
        if (!z || !fd || !ld) return;
        const key = z.w + 'x' + z.h;
        this.cols = Math.max(20, Math.floor((z.w - 12 - 16) / this.params().charPx));
        if (this.sized[P] === key) return;
        this.sized[P] = key;
        fd.w = z.w; fd.h = z.h;
        ld.w = z.w - 12; ld.h = z.h - 40;
        const step = Math.floor((z.w - 36) / CHRONICLE_TABS.length), small = step < 70;
        const touch = [P, P + 'List'];
        CHRONICLE_TABS.forEach((t, k) => {
            const on = UI.def(P + 'TabOn' + k), tab = UI.def(P + 'Tab' + k);
            if (on) { on.x = 30 + k * step; on.w = step - 2; }
            if (tab) { tab.x = 32 + k * step; tab.w = step - 6; tab.fontSize = small ? 10 : 12; }
            touch.push(P + 'TabOn' + k, P + 'Tab' + k);
        });
        for (const id of touch) { const e = UI.get(id); if (e) e.apply(); }
    },

    // The two icons above the frame's top right corner: y by the height of what stands there (the frame, or the settings).
    placeIcons(h) {
        if (this.iconsAt === h) return;
        this.iconsAt = h;
        for (const [id, dy] of [['chrGear', 0], ['chrGearImg', 3], ['chrSize', 0], ['chrSizeImg', 3], ['chrSizeImg2', 3]]) {
            const d = UI.def(id), e = UI.get(id);
            if (d && e) { d.y = 16 + h + 4 + dy; e.apply(); }
        }
    },

    // The handle of a frame: drag left and up to widen and heighten it (the frame stands in the corner), back to narrow it.
    gripDrag(P) {
        const g = UI.get(P + 'Grip');
        if (!g) return;
        let from = null;
        g.el.addEventListener('pointerdown', (e) => {
            const z = this.sizeOf(P);
            from = { x: e.clientX, y: e.clientY, w: z.w, h: z.h };
            g.el.setPointerCapture(e.pointerId);
            e.preventDefault();
        });
        g.el.addEventListener('pointermove', (e) => {
            if (!from) return;
            const k = UI.scale() || 1, scr = UI.size();
            const z = this.clampSize(from.w + (from.x - e.clientX) / k, from.h + (from.y - e.clientY) / k, scr.w - 32, scr.h - 32);
            const sizes = this.prefsOf().sizes || (this.prefsOf().sizes = {});
            sizes[P] = z;
            this.render();
        });
        const end = () => { if (from) { from = null; this.savePrefs(); } };
        g.el.addEventListener('pointerup', end);
        g.el.addEventListener('pointercancel', end);
    },

    setTab(id) {
        this.prefsOf().tab = id;
        this.back = 0;
        this.unseen = 0;
        this.savePrefs();
        this.render();
    },

    toggleSize() {
        this.prefsOf().big = !this.prefsOf().big;
        this.savePrefs();
        this.render();
    },

    openSet(on) {
        this.setOpen = !!on;
        this.render();
    },

    onWheel(e) {
        e.preventDefault();
        const px = this.params().wheelPx;
        this.wheelAcc += e.deltaMode ? e.deltaY * px : e.deltaY;
        const n = Math.trunc(this.wheelAcc / px);
        if (!n) return;
        this.wheelAcc -= n * px;
        this.back = Math.max(0, this.back - n);
        this.render();
    },

    onKey(e) {
        if (e.code !== 'KeyC' || e.repeat || e.ctrlKey || e.metaKey || e.altKey || !this.on || this.hidden) return;
        const t = /** @type {HTMLElement} */ (e.target);
        if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
        if (this.COVERS.some(id => this.seen(id))) return;
        e.preventDefault();
        if (this.setOpen) this.openSet(false);
        else this.toggleSize();
    },

    render() {
        this.dirty = false;
        if (!this.on || typeof UI === 'undefined' || !UI.root) return;
        const P = this.frame(), live = !this.hidden;
        this.applySize(P);
        this.show('chrS', live && !this.setOpen && P === 'chrS');
        this.show('chrB', live && !this.setOpen && P === 'chrB');
        this.show('chrSet', live && this.setOpen);
        const big = P === 'chrB';
        for (const id of ['chrGear', 'chrGearImg', 'chrSize']) this.show(id, live);
        this.show('chrSizeImg', live && !big);
        this.show('chrSizeImg2', live && big);
        if (this.setOpen) this.placeIcons(UI.def('chrSet') ? Number(UI.def('chrSet').h) || 440 : 440);
        else this.placeIcons(this.sizeOf(P).h);
        if (!live) return;
        if (this.setOpen) { this.renderSet(); return; }
        const tab = this.prefsOf().tab;
        CHRONICLE_TABS.forEach(([id], k) => this.show(P + 'TabOn' + k, id === tab));
        const box = UI.def(P + 'List'), t0 = UI.def('chrRow_deed'), step = this.params().step;
        if (!box || !t0) return;
        const rows = Math.max(1, Math.floor(((Number(box.h) || 0) - (Number(t0.y) || 0)) / step));
        const all = this.lines(tab);
        this.back = Math.max(0, Math.min(this.back, all.length - rows));
        if (!this.back) this.unseen = 0;
        const end = all.length - this.back, shown = all.slice(Math.max(0, end - rows), end), off = rows - shown.length;
        for (let k = 0; k < rows; k++) {
            const id = P + 'R' + k, x = k >= off ? shown[k - off] : null;
            if (!x) { this.show(id, false); continue; }
            if (this.made[id] !== x.tpl || !UI.get(id)) {
                const t = UI.def(x.tpl);
                if (!t) continue;
                UI.add(Object.assign({}, t, { id, parent: P + 'List', y: (Number(t.y) || 0) + k * step, visible: 1 }));
                this.made[id] = x.tpl;
            }
            const e = UI.get(id);
            if (e) e.setText(x.text).show(true);
        }
        const more = this.back > 0 && this.unseen > 0;
        this.show(P + 'New', more);
        if (more) this.text(P + 'New', 'Новое: ' + this.unseen);
    },

    // The switches: copies of chrSetOpt (and its highlight chrSetOptOn) in two columns, the types together.
    buildSet() {
        const tpl = UI.def('chrSetOpt'), hl = UI.def('chrSetOptOn'), gap = this.params().gap;
        if (!tpl) return;
        const half = Math.ceil(CHRONICLE_SOURCES.length / 2);
        CHRONICLE_SOURCES.forEach((s, k) => {
            const col = k < half ? 0 : 1, row = k < half ? k : k - half;
            const dx = col * ((Number(tpl.w) || 0) + gap), dy = row * ((Number(tpl.h) || 0) + gap);
            if (hl) UI.add(Object.assign({}, hl, { id: 'chrSetOptOn' + k, x: (Number(hl.x) || 0) + dx, y: (Number(hl.y) || 0) + dy, visible: 0 }));
            UI.add(Object.assign({}, tpl, { id: 'chrSetOpt' + k, x: (Number(tpl.x) || 0) + dx, y: (Number(tpl.y) || 0) + dy, visible: 1 }));
            this.click('chrSetOpt' + k, () => this.toggleSource(s.id));
        });
    },

    renderSet() {
        CHRONICLE_SOURCES.forEach((s, k) => {
            const on = this.enabled(s.id);
            this.show('chrSetOptOn' + k, on);
            this.text('chrSetOpt' + k, s.name + (on ? '' : ': выкл'));
        });
    },

    show(id, on) { const e = UI.get(id); if (e) e.show(on); },
    text(id, v) { const e = UI.get(id); if (e) e.setText(v); },
    click(id, fn) { const e = UI.get(id); if (e) e.onClick(fn); }
};
