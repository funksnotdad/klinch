// UIGui.js — the Babylon GUI layer of the interface (decision #142, 2026-12-02). It draws the
// UILayout.js records nested in UI_THEME.ROOTS (the «Зоны» fight, the start menu's buttons) in the
// theme of Theme.js; the rest of the HUD stays on the DOM layer of UI.js.
//
// Game code does not see the difference: UI.get(id) returns a GuiElement with the same setters as
// UIElement (setText, setValue, setImage, show, onClick, onHover, setEnabled). The records keep the
// geometry, and the editor's UI tab still moves them (the editor draws them with the DOM layer).
//
// The layer is its own Babylon scene with a full-screen GUI texture, drawn after the frame of
// whatever scene the game renders (the dungeon or the menu room) and only while one of its roots
// is on screen, so it does not touch those scenes.

/** @satisfies {Record<string, any>} */
const UIGui = {
    /** @type {any} */
    scene: null,
    /** @type {any} */
    adt: null,
    /** @type {Set<GuiElement>} */
    all: new Set(),
    /** @type {GuiElement | null} */
    focus: null,
    _loop: false,

    // Babylon GUI and the theme are loaded (the editor page has neither — it keeps the DOM layer).
    available() {
        return typeof BABYLON !== 'undefined' && !!(/** @type {any} */ (BABYLON).GUI) && typeof UI_THEME !== 'undefined'
            && typeof World3D !== 'undefined' && !!World3D.engine;
    },

    // Is the record drawn by this layer: a root of UI_THEME.ROOTS or nested in one?
    /** @param {UIRecord} def @param {Map<string, UIRecord>} byId */
    owns(def, byId) {
        for (let d = def, n = 0; d && n < 64; d = d.parent ? byId.get(d.parent) : null, n++)
            if (UI_THEME.ROOTS.includes(d.id)) return true;
        return false;
    },

    // The scene and the full-screen texture, made once.
    ensure() {
        if (this.adt) return true;
        if (!this.available()) return false;
        const engine = World3D.engine, B = /** @type {any} */ (BABYLON);
        const prev = B.EngineStore._LastCreatedScene;
        const scene = this.scene = new BABYLON.Scene(engine);
        B.EngineStore._LastCreatedScene = prev;          // meshes made without a scene must not land here
        scene.autoClear = false;
        new BABYLON.FreeCamera('Камера интерфейса', BABYLON.Vector3.Zero(), scene);
        B.EngineStore._LastCreatedScene = prev;
        const adt = this.adt = B.GUI.AdvancedDynamicTexture.CreateFullscreenUI('Интерфейс', true, scene);
        this.fit();
        window.addEventListener('keydown', (ev) => this.onKey(ev), true);
        // The fonts arrive after the first frame: measure the texts again once they are here.
        if (document.fonts && document.fonts.load) {
            Promise.all([
                document.fonts.load('500 20px "Cormorant SC"'), document.fonts.load('400 16px Ysabeau'),
            ]).then(() => { for (const e of this.all) e.apply(); adt.markAsDirty(); }).catch(() => {});
        }
        // Drawn after the game's own loop: main.js registers it in the same task, this one a moment later.
        Promise.resolve().then(() => {
            if (this._loop) return;
            this._loop = true;
            engine.runRenderLoop(() => this.render());
        });
        return true;
    },

    // UI.applyLayout starts over: the old controls go.
    clear() {
        for (const e of [...this.all]) e.dispose();
        this.all.clear();
        this.focus = null;
    },

    // Puts the element into its container: the parent's box, or the screen for a root.
    /** @param {GuiElement} e @param {any} parent */
    attach(e, parent) {
        if (!this.adt) return;
        e.isRoot = !(parent instanceof GuiElement);
        if (e.isRoot) this.adt.addControl(e.box);
        else parent.box.addControl(e.box);
    },

    // The same scale as the DOM layer (UI.scale: by the height, or by the width on a landscape
    // screen narrower than UI_REF_WIDTH x UI_REF_HEIGHT): the texture's ideal height is the screen
    // height in layout px. A narrow screen switches the records to UI_THEME.COMPACT.
    fit() {
        const c = UI.canvas;
        if (!this.adt || !c || !c.clientHeight) return;
        const s = UI.scale(), W = c.clientWidth / s, H = c.clientHeight / s;
        if (H !== this._H) {
            this._H = H;
            this.adt.useSmallestIdeal = false;
            this.adt.idealWidth = 0;
            this.adt.idealHeight = H;
        }
        const compact = W / H <= (UI_THEME.COMPACT_ASPECT || 0);
        if (compact !== this.compact) {
            this.compact = compact;
            for (const e of this.all) e.apply();
        }
    },
    _H: 0,
    compact: false,

    render() {
        if (!this.scene) return;
        this.fit();
        const dt = Math.min(0.1, World3D.engine.getDeltaTime() / 1000);
        let any = false;
        for (const e of this.all) if (e.tick(dt)) any = true;
        if (any) this.scene.render();
    },

    // The buttons the arrows walk through: of the NAV container on screen, in record order.
    navList() {
        for (const id of UI_THEME.NAV) {
            const root = UI.get(id);
            if (!(root instanceof GuiElement) || !root.shownInTree()) continue;
            const list = [];
            for (const e of this.all) if (e.def.kind === 'button' && e.labelText() && e.enabled && e.shownInTree() && UI.isInside(e.def, id)) list.push(e);
            return { root, list };
        }
        return null;
    },

    /** @param {KeyboardEvent} ev */
    onKey(ev) {
        const nav = this.navList();
        if (!nav || !nav.list.length) return;
        const list = nav.list, at = this.focus ? list.indexOf(this.focus) : -1;
        if (ev.code === 'ArrowDown' || ev.code === 'ArrowUp') {
            const step = ev.code === 'ArrowDown' ? 1 : -1;
            this.focus = list[at < 0 ? (step > 0 ? 0 : list.length - 1) : (at + step + list.length) % list.length];
        } else if ((ev.code === 'Enter' || ev.code === 'NumpadEnter' || ev.code === 'Space') && at >= 0) {
            if (!ev.repeat && list[at]._click) list[at]._click(list[at]);
        } else return;
        ev.preventDefault();
        ev.stopImmediatePropagation();
    },

    // A NAV container came on screen: the first button in it is the chosen one.
    /** @param {GuiElement} root */
    focusFirst(root) {
        const nav = this.navList();
        if (nav && nav.root === root && nav.list.length) this.focus = nav.list[0];
    },
};

// One record drawn with Babylon GUI: a box (a Rectangle that also holds the children) and the
// controls of its kind inside it. The same run-time API as UIElement (UI.js).
class GuiElement {
    /** @param {UIRecord} def @param {any} prev — the same id before a rebuild */
    constructor(def, prev) {
        const G = /** @type {any} */ (BABYLON).GUI;
        this.def = def;
        /** @type {HTMLElement | null} */
        this.el = null;            // no DOM here
        this._text = prev ? prev._text : null;
        this._value = prev ? prev._value : null;
        this._shown = prev ? prev._shown : null;
        this._click = prev ? prev._click : null;
        this._hover = prev ? prev._hover : null;
        this._src = prev ? prev._src : null;
        this.enabled = !(prev && prev.enabled === false);
        this.role = UI_THEME.role(def);
        this.isRoot = false;
        this.onScreen = false;                 // a root: shown with its DOM parents last frame
        this.fade = this.visible ? 1 : 0;      // shown 0..1, eased toward visible
        this.lit = 0;                          // pointed at or chosen 0..1
        this.hovered = false;
        this.chosen = false;
        /** @type {Record<string, any>} */
        this.parts = {};

        const box = this.box = new G.Rectangle('ui:' + def.id);
        box.thickness = 0;
        box.isHitTestVisible = false;
        box.clipChildren = def.kind !== 'text';
        const rect = (name, color) => {
            const r = new G.Rectangle(def.id + ':' + name);
            r.thickness = 0;
            r.background = color;
            r.isHitTestVisible = false;
            box.addControl(r);
            return r;
        };
        if (def.kind === 'text') {
            const t = this.parts.label = new G.TextBlock(def.id + ':текст');
            t.resizeToFit = true;
            t.isHitTestVisible = false;
            box.adaptWidthToChildren = true;
            box.adaptHeightToChildren = true;
            box.addControl(t);
        } else if (def.kind === 'panel') {
            if (this.role === 'dim') this.parts.fill = rect('тень', UI_THEME.INK);
            else if (this.role === 'hurt') this.parts.fill = rect('вспышка', UI_THEME.RED);
            else if (this.role === 'cell') this.parts.fill = rect('ячейка', UI_THEME.BONE);
            else if (this.role === 'select' || this.role === 'danger') this.parts.line = rect('черта', this.role === 'danger' ? UI_THEME.RED : UI_THEME.BONE);
        } else if (def.kind === 'bar' || def.kind === 'ring') {
            this.parts.track = rect('дорожка', UI_THEME.BONE);
            this.parts.fill = rect('полоса', UI_THEME.BONE);
        } else if (def.kind === 'image') {
            const img = this.parts.img = new G.Image(def.id + ':картинка');
            img.stretch = G.Image.STRETCH_UNIFORM;
            img.isHitTestVisible = false;
            box.addControl(img);
        } else if (def.kind === 'button') {
            const t = this.parts.label = new G.TextBlock(def.id + ':надпись');
            t.isHitTestVisible = false;
            t.textWrapping = false;
            box.addControl(t);
            this.parts.line = rect('черта', UI_THEME.BONE);
            box.isHitTestVisible = true;
            box.isPointerBlocker = true;
            box.onPointerClickObservable.add(() => {
                if (!this.enabled || !this._click || !this.shownInTree()) return;
                this._click(this);
            });
        }
        box.onPointerEnterObservable.add(() => {
            this.hovered = true;
            if (def.kind === 'button' && this.enabled && this.labelText()) UIGui.focus = this;
            if (this._hover) this._hover(this);
        });
        box.onPointerOutObservable.add(() => { this.hovered = false; });
        if (this._hover) box.isHitTestVisible = true;
        UIGui.all.add(this);
    }

    setText(text) { this._text = String(text); this.apply(); return this; }
    setImage(src) { this._src = String(src || ''); this.apply(); return this; }
    setValue(v) { this._value = Math.max(0, Math.min(1, Number(v) || 0)); this.apply(); return this; }
    show(on) { this._shown = on !== false; return this; }
    onClick(fn) { this._click = fn || null; return this; }
    onHover(fn) { this._hover = fn || null; this.box.isHitTestVisible = this.def.kind === 'button' || !!fn; return this; }
    setEnabled(on) {
        this.enabled = on !== false;
        if (!this.enabled && UIGui.focus === this) UIGui.focus = null;
        this.apply();
        return this;
    }

    get visible() {
        return this._shown != null ? this._shown : this.def.visible !== 0;
    }

    // Shown with every container up the tree (a root also asks its DOM parents of UI.js).
    shownInTree() {
        for (let d = this.def, n = 0; d && n < 64; n++) {
            const e = UI.get(d.id);
            if (!e || !e.visible) return false;
            d = d.parent ? UI.def(d.parent) : null;
        }
        return true;
    }

    // A button whose marker panel '<id>Sel' is shown is the chosen option: lit, and that panel's
    // line is its underline.
    isChosen() {
        const sel = UI.get(this.def.id + 'Sel');
        return !!sel && sel.visible;
    }

    labelText() {
        return this._text != null ? this._text : String(this.def.text == null ? '' : this.def.text);
    }

    dispose() {
        UIGui.all.delete(this);
        if (UIGui.focus === this) UIGui.focus = null;
        this.box.dispose();
    }

    // Eases the fade and the light; a root returns whether it is on screen (the layer is drawn then).
    /** @param {number} dt */
    tick(dt) {
        const k = dt / Math.max(0.001, typeof UI_GUI_FADE_SEC !== 'undefined' ? UI_GUI_FADE_SEC : 0.15);
        const toward = (v, to) => v < to ? Math.min(to, v + k) : Math.max(to, v - k);
        const fade = toward(this.fade, this.visible ? 1 : 0);
        this.chosen = this.def.kind === 'button' && this.isChosen();
        const lit = toward(this.lit, this.def.kind === 'button' && this.enabled && (UIGui.focus === this || this.hovered || this.chosen) ? 1 : 0);
        if (fade !== this.fade || lit !== this.lit) {
            this.fade = fade;
            this.lit = lit;
            this.apply();
        }
        if (!this.isRoot) return false;
        const on = this.shownInTree() || (!this.visible && this.fade > 0);
        if (on && !this.onScreen && UI_THEME.NAV.includes(this.def.id)) UIGui.focusFirst(this);
        this.onScreen = on;
        this.box.isVisible = on && this.fade > 0.001;
        return this.box.isVisible;
    }

    // Record + run-time state + theme -> the controls. Cheap: called on every set and while fading.
    apply() {
        const C = /** @type {any} */ (BABYLON).GUI.Control, T = UI_THEME;
        const narrow = UIGui.compact && T.COMPACT ? T.COMPACT[this.def.id] : null;
        const d = narrow ? Object.assign({}, this.def, narrow) : this.def, box = this.box, p = this.parts;
        const a = UI.parseAnchor(d.anchor), st = UI.stretchOf(d), x = Number(d.x) || 0, y = Number(d.y) || 0;
        const line = typeof UI_GUI_LINE !== 'undefined' ? UI_GUI_LINE : 1.5;
        const idle = typeof UI_GUI_IDLE !== 'undefined' ? UI_GUI_IDLE : 0.65;
        const off = typeof UI_GUI_OFF !== 'undefined' ? UI_GUI_OFF : 0.3;
        const under = typeof UI_GUI_UNDERLINE !== 'undefined' ? UI_GUI_UNDERLINE : 0.6;
        const px = (v) => (Number(v) || 0) + 'px';

        // Geometry: the record's anchor, the same math as UI.resolve.
        box.horizontalAlignment = st.h || a.h === 'left' ? C.HORIZONTAL_ALIGNMENT_LEFT : a.h === 'right' ? C.HORIZONTAL_ALIGNMENT_RIGHT : C.HORIZONTAL_ALIGNMENT_CENTER;
        box.verticalAlignment = st.v || a.v === 'top' ? C.VERTICAL_ALIGNMENT_TOP : a.v === 'bottom' ? C.VERTICAL_ALIGNMENT_BOTTOM : C.VERTICAL_ALIGNMENT_CENTER;
        if (st.h) { box.width = '100%'; box.left = '0px'; box.paddingLeft = px(x); box.paddingRight = px(x); }
        else { box.left = px(a.h === 'right' ? -x : x); if (d.kind !== 'text') box.width = px(d.w); }
        if (st.v) { box.height = '100%'; box.top = '0px'; box.paddingTop = px(y); box.paddingBottom = px(y); }
        else { box.top = px(a.v === 'bottom' ? -y : y); if (d.kind !== 'text') box.height = px(d.h); }

        const shown = this.fade > 0.001;
        if (!this.isRoot) box.isVisible = shown;
        box.alpha = this.fade * (d.kind === 'text' || d.kind === 'button' ? Math.max(0, Math.min(1, d.alpha == null ? 1 : Number(d.alpha))) : 1);
        if (!shown) return;

        if (d.kind === 'text') {
            const t = p.label, ink = T.ink(d.color), size = Number(d.fontSize) || 20, head = size >= T.HEAD_SIZE;
            t.text = this.labelText();
            t.fontFamily = head ? T.HEAD_FONT : T.TEXT_FONT;
            t.fontWeight = head ? '500' : '400';
            t.fontSize = px(head ? Math.round(size * 1.12) : size);
            t.color = ink.color;
            t.alpha = ink.alpha;
            t.lineSpacing = px(Math.round(size * 0.25));
            t.textHorizontalAlignment = a.h === 'left' ? C.HORIZONTAL_ALIGNMENT_LEFT : a.h === 'right' ? C.HORIZONTAL_ALIGNMENT_RIGHT : C.HORIZONTAL_ALIGNMENT_CENTER;
        } else if (d.kind === 'panel') {
            if (p.fill) {
                p.fill.width = '100%';
                p.fill.height = '100%';
                p.fill.alpha = this.role === 'dim' ? Math.max(0, Math.min(1, Number(d.alpha))) : this.role === 'hurt' ? Math.min(0.22, Number(d.alpha) || 0.22) : 0.06;
            }
            if (p.line) {
                p.line.height = px(line);
                p.line.width = (under * 100) + '%';
                p.line.horizontalAlignment = C.HORIZONTAL_ALIGNMENT_CENTER;
                p.line.verticalAlignment = this.role === 'danger' ? C.VERTICAL_ALIGNMENT_TOP : C.VERTICAL_ALIGNMENT_BOTTOM;
            }
        } else if (d.kind === 'bar' || d.kind === 'ring') {
            const v = this._value != null ? this._value : Math.max(0, Math.min(1, Number(d.value) || 0));
            const low = /Hp$/.test(d.id) && v < (typeof UI_GUI_LOW !== 'undefined' ? UI_GUI_LOW : 0.3);
            for (const r of [p.track, p.fill]) {
                r.height = px(r === p.fill ? line + 0.5 : line);
                r.verticalAlignment = C.VERTICAL_ALIGNMENT_BOTTOM;
                r.horizontalAlignment = C.HORIZONTAL_ALIGNMENT_LEFT;
            }
            p.track.width = '100%';
            p.track.alpha = typeof UI_GUI_TRACK !== 'undefined' ? UI_GUI_TRACK : 0.16;
            p.fill.width = (v * 100).toFixed(2) + '%';
            p.fill.background = low || T.isRed(d.color) ? T.RED : T.BONE;
            p.fill.alpha = /Post$/.test(d.id) ? 0.6 : 1;
        } else if (d.kind === 'image') {
            const src = this._src != null ? this._src : d.src || '';
            if (p.img.source !== src) p.img.source = src || null;
            p.img.width = '100%';
            p.img.height = '100%';
        } else if (d.kind === 'button') {
            const t = p.label, l = p.line, text = this.labelText(), primary = this.role === 'primary';
            const nav = T.NAV.some(id => d.id === id || UI.isInside(d, id));
            const head = primary || nav, size = Number(d.fontSize) || 16, left = a.h === 'left';
            t.text = text;
            t.isVisible = !!text;
            t.fontFamily = head ? T.HEAD_FONT : T.TEXT_FONT;
            t.fontWeight = head ? '500' : '400';
            t.fontSize = px(head ? Math.round(size * 1.3) : size);
            t.color = nav ? T.BRAND : T.BONE;
            t.lineSpacing = px(Math.round(size * 0.2));
            t.width = '100%';
            t.height = '100%';
            t.textHorizontalAlignment = left ? C.HORIZONTAL_ALIGNMENT_LEFT : C.HORIZONTAL_ALIGNMENT_CENTER;
            t.alpha = !this.enabled ? off : primary ? 1 : idle + (1 - idle) * this.lit;
            l.isVisible = !!text && this.enabled;
            l.background = t.color;
            l.height = px(line);
            l.width = left || nav ? '48px' : (under * 100) + '%';
            l.horizontalAlignment = left ? C.HORIZONTAL_ALIGNMENT_LEFT : C.HORIZONTAL_ALIGNMENT_CENTER;
            l.verticalAlignment = C.VERTICAL_ALIGNMENT_BOTTOM;
            l.alpha = this.chosen ? 0 : primary ? 0.45 + 0.55 * this.lit : this.lit;
            box.hoverCursor = this.enabled && text ? 'pointer' : '';
        }
    }
}
