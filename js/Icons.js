// Icons.js — item pictures drawn on a canvas (M20): greybox silhouettes in the art bible's palette
// (steel, brass, leather, wood, parchment on dark), one per kind of thing — a sword, a knife, an axe,
// two-handers, a shovel, a shield, a fist, a bandage, a draught, a pouch, the iron pack. They go into
// UI images as data URLs: Icons.item(id, rot) — the item on its bag footprint (64 px a cell, turned
// with it), Icons.chip(id) — a square badge (long things lie along the diagonal). Cached by key.
// Real art can replace a kind later without touching the window.

/** @satisfies {Record<string, any>} */
const Icons = {
    CELL: 64,
    /** @type {Record<string, string>} */
    cache: {},
    C: {
        ink: '#120e0b', steel: '#cfc9bc', steelDark: '#8f8a80', brass: '#b8913f', leather: '#5e3c25',
        wood: '#7a5434', woodDark: '#4e3421', cloth: '#ddd1b4', clothDark: '#a89a7a', red: '#9a1f24',
        glass: '#c8d4cf', iron: '#5a554e', coin: '#d8c27a'
    },

    // The kind of picture for an item id: by its group, else by its id.
    kind(id) {
        if (id === 'fist') return 'fist';
        const it = typeof BRAWL_ITEM_DB !== 'undefined' ? BRAWL_ITEM_DB[id] : null;
        const g = it ? it.group : '';
        if (it && it.slot) return 'armor_' + it.slot;
        if (id === 'shovel') return 'shovel';
        if (g === 'swords' || g === 'swords2h') return 'sword';
        if (g === 'knives') return 'knife';
        if (g === 'axes') return 'axe';
        if (g === 'axes2h') return 'axe2h';
        if (g === 'shields') return 'shield';
        // PT 2026-11-20 the D&D weapons
        if (id === 'sickle') return 'sickle';
        if (id === 'club' || id === 'greatclub') return 'club';
        if (id === 'light_hammer' || id === 'warhammer' || id === 'maul') return 'hammer';
        if (id === 'war_pick') return 'pick';
        if (id === 'flail') return 'flail';
        if (g === 'maces') return 'mace';
        if (id === 'trident') return 'trident';
        if (id === 'quarterstaff') return 'staff';
        if (g === 'spears') return 'spear';
        if (id === 'halberd' || id === 'glaive') return 'halberd';
        if (g === 'polearms') return 'spear';
        if (g === 'mauls') return 'hammer';
        if (g === 'whips') return 'whip';
        if (g === 'fists') return 'fist';
        if (id === 'bandage') return 'bandage';
        if (it && it.heal > 0) return 'draught';
        // 2026-11-28 the townsfolk's goods (Goods.js): a tincture's vial, a scroll, the powder's paper, the tourniquet
        if (it && it.effect) return it.effect === 'tourniquet' ? 'strap' : it.effect === 'blind' ? 'powder'
            : ['ward', 'fire', 'recall'].includes(it.effect) ? 'scroll_' + it.effect : 'vial_' + it.effect;
        if (id === 'silver_pouch') return 'pouch';
        if (id === 'iron_pack') return 'pack';
        if (id === 'ribbon') return 'ribbon';
        if (id === 'key') return 'key';
        if (id === 'lockpick') return 'lockpick';
        // 2026-11-26 (list 42, 44) the chains' things and the finds
        if (id === 'radim_hammer' || id === 'trophy_tibo') return id === 'radim_hammer' ? 'hammer' : 'shovel';
        if (id.startsWith('book_') || id === 'veda_notes' || id === 'kontor_ledger') return 'book';
        if (id === 'name_tag' || id === 'trophy_warden') return 'tag';
        if (id === 'rot_root') return 'root';
        if (id === 'cage_bones') return 'bones';
        if (id.startsWith('trophy_')) return 'trophy';
        return 'thing';
    },

    size(id) {
        return typeof Inventory !== 'undefined' ? Inventory.size(id) : { w: 1, h: 1 };
    },

    canvas(w, h) {
        const c = document.createElement('canvas');
        c.width = w;
        c.height = h;
        return { c, ctx: /** @type {CanvasRenderingContext2D} */ (c.getContext('2d')) };
    },

    // The item on its footprint as it lies in the bag (rot — turned 90° clockwise).
    item(id, rot) {
        const key = 'i:' + id + ':' + (rot ? 1 : 0);
        if (this.cache[key]) return this.cache[key];
        const s = this.size(id), W = s.w * this.CELL, H = s.h * this.CELL;
        const { c, ctx } = this.canvas(rot ? H : W, rot ? W : H);
        if (rot) { ctx.translate(H, 0); ctx.rotate(Math.PI / 2); }
        this.draw(ctx, this.kind(id), W, H, id);
        return (this.cache[key] = c.toDataURL());
    },

    // A square badge: the item scaled into it, long ones along the diagonal.
    chip(id) {
        const key = 'c:' + id;
        if (this.cache[key]) return this.cache[key];
        const S = 96, s = this.size(id), W = s.w * this.CELL, H = s.h * this.CELL;
        const { c, ctx } = this.canvas(S, S);
        ctx.translate(S / 2, S / 2);
        const long = H > W;
        if (long) ctx.rotate(Math.PI / 4);
        const k = (long ? S * 1.25 : S * 0.86) / Math.max(W, H);
        ctx.scale(k, k);
        ctx.translate(-W / 2, -H / 2);
        this.draw(ctx, this.kind(id), W, H, id);
        return (this.cache[key] = c.toDataURL());
    },

    // --- Drawing: a W × H frame, the long axis vertical, the business end at the top ---------------

    draw(ctx, kind, W, H, id) {
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
        const f = this['d_' + kind] || this.d_thing;
        f.call(this, ctx, W, H, id);
    },

    // fill + ink outline
    shape(ctx, fill, path, lw) {
        ctx.beginPath();
        path();
        ctx.fillStyle = fill;
        ctx.fill();
        ctx.lineWidth = lw || 3;
        ctx.strokeStyle = this.C.ink;
        ctx.stroke();
    },

    rect(ctx, fill, x, y, w, h, lw) {
        this.shape(ctx, fill, () => ctx.rect(x, y, w, h), lw);
    },

    d_sword(ctx, W, H) {
        const C = this.C, cx = W / 2, bw = W * 0.2, top = H * 0.04, guard = H * 0.72;
        this.shape(ctx, C.steel, () => { ctx.moveTo(cx, top); ctx.lineTo(cx + bw / 2, top + bw); ctx.lineTo(cx + bw / 2, guard); ctx.lineTo(cx - bw / 2, guard); ctx.lineTo(cx - bw / 2, top + bw); ctx.closePath(); });
        ctx.strokeStyle = C.steelDark; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(cx, top + bw * 1.4); ctx.lineTo(cx, guard - 6); ctx.stroke();
        this.rect(ctx, C.brass, cx - W * 0.34, guard, W * 0.68, H * 0.035);
        this.rect(ctx, C.leather, cx - W * 0.08, guard + H * 0.035, W * 0.16, H * 0.17);
        this.shape(ctx, C.brass, () => ctx.arc(cx, H * 0.95, W * 0.11, 0, Math.PI * 2));
    },

    d_knife(ctx, W, H) {
        const C = this.C, cx = W / 2, bw = W * 0.26, top = H * 0.06, guard = H * 0.56;
        this.shape(ctx, C.steel, () => { ctx.moveTo(cx - bw / 2, top + bw * 0.4); ctx.quadraticCurveTo(cx + bw * 0.6, top, cx + bw / 2, top + bw); ctx.lineTo(cx + bw / 2, guard); ctx.lineTo(cx - bw / 2, guard); ctx.closePath(); });
        this.rect(ctx, C.iron, cx - W * 0.22, guard, W * 0.44, H * 0.04);
        this.rect(ctx, C.wood, cx - W * 0.11, guard + H * 0.04, W * 0.22, H * 0.32);
        for (const y of [0.7, 0.82]) { ctx.fillStyle = C.brass; ctx.fillRect(cx - W * 0.11, H * y, W * 0.22, 3); }
    },

    d_axe(ctx, W, H) {
        const C = this.C, cx = W * 0.42;
        this.rect(ctx, C.wood, cx - W * 0.07, H * 0.08, W * 0.14, H * 0.88);
        this.shape(ctx, C.steel, () => { ctx.moveTo(cx + W * 0.07, H * 0.1); ctx.quadraticCurveTo(cx + W * 0.62, H * 0.06, cx + W * 0.5, H * 0.32); ctx.quadraticCurveTo(cx + W * 0.3, H * 0.24, cx + W * 0.07, H * 0.27); ctx.closePath(); });
        this.rect(ctx, C.iron, cx - W * 0.11, H * 0.1, W * 0.22, H * 0.15);
    },

    d_axe2h(ctx, W, H) {
        const C = this.C, cx = W / 2;
        this.rect(ctx, C.wood, cx - W * 0.07, H * 0.06, W * 0.14, H * 0.9);
        for (const sx of [-1, 1]) {
            this.shape(ctx, C.steel, () => { ctx.moveTo(cx + sx * W * 0.07, H * 0.08); ctx.quadraticCurveTo(cx + sx * W * 0.62, H * 0.03, cx + sx * W * 0.46, H * 0.22); ctx.quadraticCurveTo(cx + sx * W * 0.28, H * 0.17, cx + sx * W * 0.07, H * 0.19); ctx.closePath(); });
        }
        this.rect(ctx, C.iron, cx - W * 0.1, H * 0.07, W * 0.2, H * 0.13);
        for (const y of [0.55, 0.8]) this.rect(ctx, C.leather, cx - W * 0.09, H * y, W * 0.18, H * 0.05, 2);
    },

    // --- PT 2026-11-20 the D&D weapons ---

    haft(ctx, W, H, from, to, w) {
        this.rect(ctx, this.C.wood, W / 2 - W * (w || 0.07), H * from, W * (w || 0.07) * 2, H * (to - from));
    },

    d_mace(ctx, W, H, id) {
        const C = this.C, cx = W / 2;
        this.haft(ctx, W, H, 0.2, 0.97);
        if (id === 'morningstar') for (let k = 0; k < 8; k++) {
            const a = k * Math.PI / 4;
            this.shape(ctx, C.steel, () => { ctx.moveTo(cx + Math.cos(a) * W * 0.18, H * 0.13 + Math.sin(a) * W * 0.18); ctx.lineTo(cx + Math.cos(a) * W * 0.38, H * 0.13 + Math.sin(a) * W * 0.38); ctx.lineTo(cx + Math.cos(a + 0.3) * W * 0.18, H * 0.13 + Math.sin(a + 0.3) * W * 0.18); ctx.closePath(); }, 2);
        }
        this.shape(ctx, C.iron, () => ctx.arc(cx, H * 0.13, W * 0.22, 0, Math.PI * 2));
        if (id !== 'morningstar') for (const dx of [-0.12, 0, 0.12]) { ctx.strokeStyle = C.steelDark; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(cx + W * dx, H * 0.05); ctx.lineTo(cx + W * dx, H * 0.21); ctx.stroke(); }
    },

    d_club(ctx, W, H) {
        const C = this.C, cx = W / 2;
        this.shape(ctx, C.wood, () => { ctx.moveTo(cx - W * 0.08, H * 0.97); ctx.lineTo(cx - W * 0.22, H * 0.08); ctx.quadraticCurveTo(cx, H * 0.0, cx + W * 0.22, H * 0.08); ctx.lineTo(cx + W * 0.08, H * 0.97); ctx.closePath(); });
        for (const y of [0.15, 0.3]) this.rect(ctx, C.iron, cx - W * 0.2, H * y, W * 0.4, H * 0.025, 2);
    },

    d_hammer(ctx, W, H) {
        const C = this.C, cx = W / 2;
        this.haft(ctx, W, H, 0.12, 0.97);
        this.rect(ctx, C.iron, cx - W * 0.36, H * 0.05, W * 0.72, H * 0.13);
        this.rect(ctx, C.steel, cx - W * 0.4, H * 0.06, W * 0.08, H * 0.11, 2);
    },

    d_pick(ctx, W, H) {
        const C = this.C, cx = W / 2;
        this.haft(ctx, W, H, 0.1, 0.97);
        this.shape(ctx, C.steel, () => { ctx.moveTo(cx - W * 0.1, H * 0.08); ctx.lineTo(cx - W * 0.45, H * 0.16); ctx.lineTo(cx - W * 0.1, H * 0.14); ctx.closePath(); });
        this.rect(ctx, C.iron, cx - W * 0.12, H * 0.06, W * 0.24, H * 0.1);
    },

    d_flail(ctx, W, H) {
        const C = this.C, cx = W / 2;
        this.haft(ctx, W, H, 0.45, 0.97);
        ctx.strokeStyle = C.iron; ctx.lineWidth = 3;
        for (let k = 0; k < 5; k++) { ctx.beginPath(); ctx.arc(cx + Math.sin(k) * W * 0.06, H * (0.42 - k * 0.05), W * 0.05, 0, Math.PI * 2); ctx.stroke(); }
        this.shape(ctx, C.iron, () => ctx.arc(cx, H * 0.12, W * 0.18, 0, Math.PI * 2));
    },

    d_spear(ctx, W, H) {
        const C = this.C, cx = W / 2;
        this.haft(ctx, W, H, 0.2, 0.98, 0.05);
        this.shape(ctx, C.steel, () => { ctx.moveTo(cx, H * 0.01); ctx.quadraticCurveTo(cx + W * 0.2, H * 0.1, cx + W * 0.07, H * 0.2); ctx.lineTo(cx - W * 0.07, H * 0.2); ctx.quadraticCurveTo(cx - W * 0.2, H * 0.1, cx, H * 0.01); ctx.closePath(); });
    },

    d_trident(ctx, W, H) {
        const C = this.C, cx = W / 2;
        this.haft(ctx, W, H, 0.16, 0.98, 0.05);
        this.rect(ctx, C.iron, cx - W * 0.3, H * 0.15, W * 0.6, H * 0.03);
        for (const dx of [-0.26, 0, 0.26]) this.shape(ctx, C.steel, () => { ctx.moveTo(cx + W * dx, H * 0.02); ctx.lineTo(cx + W * (dx + 0.05), H * 0.15); ctx.lineTo(cx + W * (dx - 0.05), H * 0.15); ctx.closePath(); }, 2);
    },

    d_staff(ctx, W, H) {
        const C = this.C, cx = W / 2;
        this.haft(ctx, W, H, 0.02, 0.98, 0.08);
        for (const y of [0.02, 0.92]) this.rect(ctx, C.iron, cx - W * 0.1, H * y, W * 0.2, H * 0.06, 2);
    },

    d_halberd(ctx, W, H, id) {
        const C = this.C, cx = W / 2;
        this.haft(ctx, W, H, 0.12, 0.98, 0.05);
        if (id === 'glaive') this.shape(ctx, C.steel, () => { ctx.moveTo(cx - W * 0.05, H * 0.3); ctx.quadraticCurveTo(cx + W * 0.4, H * 0.12, cx + W * 0.05, H * 0.01); ctx.lineTo(cx - W * 0.05, H * 0.12); ctx.closePath(); });
        else {
            this.shape(ctx, C.steel, () => { ctx.moveTo(cx, H * 0.01); ctx.lineTo(cx + W * 0.05, H * 0.1); ctx.lineTo(cx - W * 0.05, H * 0.1); ctx.closePath(); }, 2);
            this.shape(ctx, C.steel, () => { ctx.moveTo(cx + W * 0.05, H * 0.1); ctx.quadraticCurveTo(cx + W * 0.5, H * 0.08, cx + W * 0.42, H * 0.24); ctx.quadraticCurveTo(cx + W * 0.25, H * 0.2, cx + W * 0.05, H * 0.21); ctx.closePath(); });
            this.shape(ctx, C.iron, () => { ctx.moveTo(cx - W * 0.05, H * 0.13); ctx.lineTo(cx - W * 0.3, H * 0.16); ctx.lineTo(cx - W * 0.05, H * 0.18); ctx.closePath(); }, 2);
        }
    },

    d_whip(ctx, W, H) {
        const C = this.C, cx = W / 2;
        this.rect(ctx, C.leather, cx - W * 0.08, H * 0.7, W * 0.16, H * 0.28);
        ctx.strokeStyle = C.leather; ctx.lineWidth = 5;
        ctx.beginPath(); ctx.moveTo(cx, H * 0.7); ctx.bezierCurveTo(cx + W * 0.5, H * 0.5, cx - W * 0.5, H * 0.3, cx + W * 0.2, H * 0.04); ctx.stroke();
        ctx.strokeStyle = C.ink; ctx.lineWidth = 1.5; ctx.stroke();
    },

    d_sickle(ctx, W, H) {
        const C = this.C, cx = W / 2;
        this.rect(ctx, C.wood, cx - W * 0.1, H * 0.6, W * 0.2, H * 0.38);
        this.shape(ctx, C.steel, () => { ctx.moveTo(cx - W * 0.05, H * 0.6); ctx.quadraticCurveTo(cx - W * 0.5, H * 0.25, cx + W * 0.3, H * 0.05); ctx.quadraticCurveTo(cx - W * 0.25, H * 0.3, cx + W * 0.08, H * 0.6); ctx.closePath(); });
    },

    d_shovel(ctx, W, H) {
        const C = this.C, cx = W / 2;
        this.shape(ctx, C.wood, () => { ctx.moveTo(cx - W * 0.2, H * 0.03); ctx.lineTo(cx + W * 0.2, H * 0.03); ctx.lineTo(cx + W * 0.06, H * 0.09); ctx.lineTo(cx - W * 0.06, H * 0.09); ctx.closePath(); });
        this.rect(ctx, C.wood, cx - W * 0.06, H * 0.08, W * 0.12, H * 0.62);
        this.shape(ctx, C.iron, () => { ctx.moveTo(cx - W * 0.3, H * 0.7); ctx.lineTo(cx + W * 0.3, H * 0.7); ctx.lineTo(cx + W * 0.28, H * 0.9); ctx.quadraticCurveTo(cx, H * 1.0, cx - W * 0.28, H * 0.9); ctx.closePath(); });
        ctx.strokeStyle = C.steelDark; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(cx, H * 0.72); ctx.lineTo(cx, H * 0.9); ctx.stroke();
    },

    d_shield(ctx, W, H) {
        const C = this.C, cx = W / 2, cy = H / 2, r = Math.min(W, H) * 0.44;
        this.shape(ctx, C.iron, () => ctx.arc(cx, cy, r, 0, Math.PI * 2));
        this.shape(ctx, C.wood, () => ctx.arc(cx, cy, r * 0.86, 0, Math.PI * 2), 2);
        ctx.strokeStyle = C.woodDark; ctx.lineWidth = 2;
        for (const dx of [-0.45, 0, 0.45]) { ctx.beginPath(); ctx.moveTo(cx + dx * r, cy - r * 0.8); ctx.lineTo(cx + dx * r, cy + r * 0.8); ctx.stroke(); }
        this.shape(ctx, C.steel, () => ctx.arc(cx, cy, r * 0.24, 0, Math.PI * 2));
    },

    d_fist(ctx, W, H) {
        const C = this.C, x = W * 0.2, y = H * 0.25, w = W * 0.6, h = H * 0.55;
        this.shape(ctx, '#b48a6a', () => { ctx.roundRect(x, y, w, h, w * 0.22); });
        ctx.strokeStyle = C.ink; ctx.lineWidth = 2;
        for (let k = 1; k < 4; k++) { ctx.beginPath(); ctx.moveTo(x + w * k / 4, y + 2); ctx.lineTo(x + w * k / 4, y + h * 0.42); ctx.stroke(); }
        this.shape(ctx, '#a07858', () => ctx.roundRect(x - w * 0.12, y + h * 0.45, w * 0.42, h * 0.3, 8), 2);
    },

    d_bandage(ctx, W, H) {
        const C = this.C, cx = W / 2, cy = H / 2, r = Math.min(W, H) * 0.32;
        this.shape(ctx, C.cloth, () => { ctx.moveTo(cx, cy + r); ctx.lineTo(cx + r * 1.3, cy + r * 1.25); ctx.lineTo(cx + r * 1.2, cy + r * 0.75); ctx.closePath(); }, 2);
        this.shape(ctx, C.cloth, () => ctx.arc(cx, cy, r, 0, Math.PI * 2));
        ctx.strokeStyle = C.clothDark; ctx.lineWidth = 2;
        for (const k of [0.65, 0.35]) { ctx.beginPath(); ctx.arc(cx, cy, r * k, 0, Math.PI * 2); ctx.stroke(); }
        ctx.fillStyle = C.red; ctx.fillRect(cx - 2, cy - r * 0.9, 4, r * 0.4);
    },

    d_draught(ctx, W, H) {
        const C = this.C, cx = W / 2, cy = H * 0.6, r = Math.min(W, H) * 0.3;
        this.rect(ctx, C.glass, cx - r * 0.3, H * 0.14, r * 0.6, H * 0.22);
        this.rect(ctx, C.wood, cx - r * 0.38, H * 0.08, r * 0.76, H * 0.09, 2);
        this.shape(ctx, C.glass, () => ctx.arc(cx, cy, r, 0, Math.PI * 2));
        this.shape(ctx, C.red, () => ctx.arc(cx, cy, r * 0.8, 0.1 * Math.PI, 0.9 * Math.PI), 0);
        ctx.fillStyle = C.red; ctx.beginPath(); ctx.arc(cx, cy, r * 0.8, 0.05 * Math.PI, 0.95 * Math.PI); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.fillRect(cx - r * 0.5, cy - r * 0.55, 4, r * 0.4);
    },

    // 2026-11-28 a tincture: a narrow vial, its colour by the effect
    vial(ctx, W, H, liquid) {
        const C = this.C, cx = W / 2;
        this.rect(ctx, C.wood, cx - W * 0.08, H * 0.1, W * 0.16, H * 0.1, 2);
        this.shape(ctx, C.glass, () => ctx.roundRect(cx - W * 0.15, H * 0.2, W * 0.3, H * 0.66, 8));
        ctx.fillStyle = liquid;
        ctx.beginPath(); ctx.roundRect(cx - W * 0.12, H * 0.44, W * 0.24, H * 0.39, 6); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.45)'; ctx.fillRect(cx - W * 0.09, H * 0.26, 3, H * 0.4);
    },
    d_vial_antidote(ctx, W, H) { this.vial(ctx, W, H, '#5d7f2e'); },
    d_vial_quiet(ctx, W, H) { this.vial(ctx, W, H, '#4f5f8f'); },
    d_vial_sight(ctx, W, H) { this.vial(ctx, W, H, '#8a3f8f'); },
    d_vial_path(ctx, W, H) { this.vial(ctx, W, H, '#c8a24a'); },

    // a scroll: a rolled sheet, the seal's colour by the effect
    scroll(ctx, W, H, seal) {
        const C = this.C, r = H * 0.09;
        this.shape(ctx, '#d8c9a3', () => ctx.roundRect(W * 0.22, H * 0.2, W * 0.56, H * 0.6, 4));
        this.shape(ctx, '#b9a67c', () => ctx.arc(W * 0.22, H * 0.5, r, 0, Math.PI * 2));
        this.shape(ctx, '#b9a67c', () => ctx.arc(W * 0.78, H * 0.5, r, 0, Math.PI * 2));
        ctx.strokeStyle = C.clothDark; ctx.lineWidth = 2;
        for (const k of [0.34, 0.44, 0.62]) { ctx.beginPath(); ctx.moveTo(W * 0.32, H * k); ctx.lineTo(W * 0.68, H * k); ctx.stroke(); }
        this.shape(ctx, seal, () => ctx.arc(W * 0.6, H * 0.7, H * 0.08, 0, Math.PI * 2));
    },
    d_scroll_ward(ctx, W, H) { this.scroll(ctx, W, H, this.C.iron); },
    d_scroll_fire(ctx, W, H) { this.scroll(ctx, W, H, '#c4561f'); },
    d_scroll_recall(ctx, W, H) { this.scroll(ctx, W, H, this.C.brass); },

    // the powder: a twist of paper, a pinch spilled
    d_powder(ctx, W, H) {
        const cx = W / 2;
        this.shape(ctx, '#e4dccb', () => { ctx.moveTo(cx - W * 0.22, H * 0.3); ctx.lineTo(cx + W * 0.22, H * 0.3); ctx.lineTo(cx, H * 0.82); ctx.closePath(); });
        this.shape(ctx, '#bfb59f', () => { ctx.moveTo(cx - W * 0.22, H * 0.3); ctx.lineTo(cx, H * 0.16); ctx.lineTo(cx + W * 0.22, H * 0.3); ctx.closePath(); });
        ctx.fillStyle = '#f2efe6';
        for (const [x, y] of [[0.24, 0.78], [0.3, 0.84], [0.2, 0.86], [0.74, 0.8]]) { ctx.beginPath(); ctx.arc(W * x, H * y, 2.5, 0, Math.PI * 2); ctx.fill(); }
    },

    // the tourniquet: a strap round, a stick through it
    d_strap(ctx, W, H) {
        const C = this.C, cx = W / 2, cy = H / 2, r = Math.min(W, H) * 0.28;
        ctx.strokeStyle = C.leather; ctx.lineWidth = 9;
        ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = C.ink; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(cx, cy, r + 5, 0, Math.PI * 2); ctx.stroke();
        this.rect(ctx, C.wood, cx - W * 0.36, cy - H * 0.04, W * 0.72, H * 0.08, 2);
    },

    // 2026-11-26 a key: a ring, a shank, the bit (Locks.js)
    d_key(ctx, W, H) {
        const C = this.C, cy = H * 0.5, r = Math.min(W, H) * 0.16;
        this.rect(ctx, C.iron, W * 0.38, cy - H * 0.04, W * 0.48, H * 0.08, 2);
        this.rect(ctx, C.iron, W * 0.7, cy, W * 0.07, H * 0.17, 1);
        this.rect(ctx, C.iron, W * 0.8, cy, W * 0.06, H * 0.12, 1);
        this.shape(ctx, C.brass, () => ctx.arc(W * 0.28, cy, r, 0, Math.PI * 2));
        ctx.fillStyle = C.ink; ctx.beginPath(); ctx.arc(W * 0.28, cy, r * 0.45, 0, Math.PI * 2); ctx.fill();
    },

    // a lockpick: a bent wire and a hook, crossed
    d_lockpick(ctx, W, H) {
        const C = this.C;
        ctx.lineCap = 'round';
        for (const [w, col] of [[7, C.ink], [4, C.iron]]) {
            ctx.strokeStyle = col; ctx.lineWidth = w;
            ctx.beginPath(); ctx.moveTo(W * 0.18, H * 0.8); ctx.lineTo(W * 0.72, H * 0.26); ctx.lineTo(W * 0.8, H * 0.3); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(W * 0.24, H * 0.24); ctx.lineTo(W * 0.78, H * 0.74); ctx.quadraticCurveTo(W * 0.86, H * 0.8, W * 0.82, H * 0.66); ctx.stroke();
        }
        this.rect(ctx, C.wood, W * 0.12, H * 0.72, W * 0.16, H * 0.12, 3);
    },

    d_pouch(ctx, W, H) {
        const C = this.C, cx = W / 2;
        this.shape(ctx, C.leather, () => { ctx.moveTo(cx - W * 0.12, H * 0.3); ctx.quadraticCurveTo(cx - W * 0.42, H * 0.55, cx - W * 0.3, H * 0.84); ctx.quadraticCurveTo(cx, H * 0.94, cx + W * 0.3, H * 0.84); ctx.quadraticCurveTo(cx + W * 0.42, H * 0.55, cx + W * 0.12, H * 0.3); ctx.closePath(); });
        this.shape(ctx, C.leather, () => { ctx.moveTo(cx - W * 0.16, H * 0.14); ctx.lineTo(cx + W * 0.16, H * 0.14); ctx.lineTo(cx + W * 0.1, H * 0.3); ctx.lineTo(cx - W * 0.1, H * 0.3); ctx.closePath(); }, 2);
        this.rect(ctx, C.brass, cx - W * 0.16, H * 0.27, W * 0.32, H * 0.05, 2);
        for (const [dx, dy] of [[-0.12, 0.62], [0.1, 0.7]]) this.shape(ctx, C.coin, () => ctx.arc(cx + dx * W, H * dy, W * 0.08, 0, Math.PI * 2), 2);
    },

    d_pack(ctx, W, H) {
        const C = this.C, x = W * 0.1, y = H * 0.16, w = W * 0.8, h = H * 0.7;
        this.shape(ctx, C.iron, () => ctx.roundRect(x, y, w, h, 10));
        ctx.strokeStyle = '#3d3934'; ctx.lineWidth = 3;
        for (let k = 1; k < 4; k++) { ctx.beginPath(); ctx.moveTo(x + 6, y + h * k / 4); ctx.lineTo(x + w - 6, y + h * k / 4); ctx.stroke(); }
        for (const sx of [0.3, 0.7]) this.rect(ctx, C.leather, x + w * sx - 7, y - 4, 14, h + 8, 2);
        this.shape(ctx, C.red, () => ctx.arc(x + w / 2, y + h / 2, W * 0.1, 0, Math.PI * 2));
    },

    // A child's ribbon (the prologue, M24): a faded band, curled, with a frayed end.
    d_ribbon(ctx, W, H) {
        const blue = '#7d97a8', dark = '#55697a', cx = W / 2, cy = H / 2;
        ctx.lineCap = 'round';
        ctx.strokeStyle = this.C.ink; ctx.lineWidth = W * 0.2;
        const path = () => { ctx.beginPath(); ctx.moveTo(W * 0.18, H * 0.72); ctx.bezierCurveTo(W * 0.1, H * 0.2, cx, H * 0.18, cx, cy); ctx.bezierCurveTo(cx, H * 0.8, W * 0.92, H * 0.78, W * 0.82, H * 0.28); };
        path(); ctx.stroke();
        ctx.strokeStyle = blue; ctx.lineWidth = W * 0.13; path(); ctx.stroke();
        ctx.strokeStyle = dark; ctx.lineWidth = 1.5;
        for (const [x, y] of [[0.78, 0.24], [0.86, 0.22], [0.84, 0.3]]) { ctx.beginPath(); ctx.moveTo(W * 0.82, H * 0.28); ctx.lineTo(W * x, H * y - H * 0.06); ctx.stroke(); }
    },

    // --- Armour (2026-11-25): leather, mail or plate by the piece's weight ---

    // What it is made of: 'leather' | 'mail' | 'plate'.
    stuff(id) {
        const it = (typeof BRAWL_ITEM_DB !== 'undefined' && BRAWL_ITEM_DB[id]) || {};
        return /mail|chausses/.test(id) ? 'mail' : !it.noise ? 'leather' : 'plate';
    },

    // fill + outline of a piece, then its stuff: stitches, rings or a shine (inside the outline).
    armorShape(ctx, id, W, H, path) {
        const C = this.C, k = this.stuff(id), cloth = id === 'gambeson' || id === 'leather_cap';
        this.shape(ctx, k === 'plate' ? C.steelDark : k === 'mail' ? C.iron : cloth ? C.clothDark : C.leather, path, 3.5);
        ctx.save();
        ctx.beginPath();
        path();
        ctx.clip();
        if (k === 'mail') {
            ctx.strokeStyle = C.steelDark;
            ctx.lineWidth = 1.6;
            for (let y = 0; y < H; y += 7) for (let x = (y / 7) % 2 ? 4 : 0; x < W; x += 8) { ctx.beginPath(); ctx.arc(x, y, 3.6, 0.2, Math.PI - 0.2); ctx.stroke(); }
        } else if (k === 'plate') {
            const g = ctx.createLinearGradient(0, 0, W, 0);
            g.addColorStop(0, 'rgba(255,250,235,0)'); g.addColorStop(0.32, 'rgba(255,250,235,0.55)'); g.addColorStop(0.5, 'rgba(255,250,235,0.05)'); g.addColorStop(1, 'rgba(0,0,0,0.4)');
            ctx.fillStyle = g;
            ctx.fillRect(0, 0, W, H);
        } else if (cloth) {
            ctx.strokeStyle = 'rgba(60,48,30,0.55)';
            ctx.lineWidth = 2;
            for (let d = -H; d < W + H; d += 13) { ctx.beginPath(); ctx.moveTo(d, 0); ctx.lineTo(d + H, H); ctx.stroke(); ctx.beginPath(); ctx.moveTo(d, 0); ctx.lineTo(d - H, H); ctx.stroke(); }
        } else {
            ctx.fillStyle = 'rgba(0,0,0,0.22)';
            ctx.fillRect(W * 0.55, 0, W, H);
        }
        ctx.restore();
        ctx.beginPath();
        path();
        ctx.lineWidth = 3.5;
        ctx.strokeStyle = C.ink;
        ctx.stroke();
    },

    d_armor_head(ctx, W, H, id) {
        const C = this.C;
        if (id === 'great_helm') {
            this.armorShape(ctx, id, W, H, () => ctx.roundRect(W * 0.2, H * 0.12, W * 0.6, H * 0.76, [W * 0.22, W * 0.22, 8, 8]));
            ctx.fillStyle = C.ink;
            ctx.fillRect(W * 0.26, H * 0.4, W * 0.48, H * 0.055);
            ctx.fillStyle = C.brass;
            ctx.fillRect(W * 0.475, H * 0.14, W * 0.05, H * 0.74);
            ctx.fillStyle = C.ink;
            for (let k = 0; k < 6; k++) { ctx.beginPath(); ctx.arc(W * (0.58 + (k % 3) * 0.06), H * (0.6 + Math.floor(k / 3) * 0.08), 2.4, 0, 7); ctx.fill(); }
        } else if (id === 'kettle_hat') {
            this.armorShape(ctx, id, W, H, () => { ctx.ellipse(W / 2, H * 0.66, W * 0.44, H * 0.13, 0, 0, Math.PI * 2); });
            this.armorShape(ctx, id, W, H, () => { ctx.moveTo(W * 0.22, H * 0.62); ctx.bezierCurveTo(W * 0.22, H * 0.1, W * 0.78, H * 0.1, W * 0.78, H * 0.62); ctx.closePath(); });
            ctx.strokeStyle = C.leather; ctx.lineWidth = 5;
            ctx.beginPath(); ctx.moveTo(W * 0.3, H * 0.74); ctx.quadraticCurveTo(W / 2, H * 1.02, W * 0.7, H * 0.74); ctx.stroke();
        } else {
            this.armorShape(ctx, id, W, H, () => { ctx.moveTo(W * 0.2, H * 0.86); ctx.lineTo(W * 0.18, H * 0.5); ctx.bezierCurveTo(W * 0.2, H * 0.08, W * 0.8, H * 0.08, W * 0.82, H * 0.5); ctx.lineTo(W * 0.8, H * 0.86); ctx.lineTo(W * 0.66, H * 0.84); ctx.bezierCurveTo(W * 0.66, H * 0.5, W * 0.34, H * 0.5, W * 0.34, H * 0.84); ctx.closePath(); });
        }
    },

    d_armor_body(ctx, W, H, id) {
        const C = this.C, plate = id === 'cuirass', long = !plate;
        this.armorShape(ctx, id, W, H, () => {
            ctx.moveTo(W * 0.3, H * 0.08); ctx.quadraticCurveTo(W / 2, H * 0.2, W * 0.7, H * 0.08);
            ctx.lineTo(W * 0.9, H * 0.16); ctx.lineTo(W * (plate ? 0.8 : 0.94), H * 0.36); ctx.lineTo(W * 0.8, H * 0.38);
            ctx.lineTo(W * (long ? 0.86 : 0.74), H * (long ? 0.94 : 0.72)); ctx.lineTo(W * (long ? 0.14 : 0.26), H * (long ? 0.94 : 0.72)); ctx.lineTo(W * 0.2, H * 0.38);
            ctx.lineTo(W * (plate ? 0.2 : 0.06), H * 0.36); ctx.lineTo(W * 0.1, H * 0.16); ctx.closePath();
        });
        if (id === 'brigandine') {
            ctx.fillStyle = C.brass;
            for (let y = 0.3; y < 0.9; y += 0.12) for (let x = 0.3; x < 0.75; x += 0.13) { ctx.beginPath(); ctx.arc(W * x, H * y, 3, 0, 7); ctx.fill(); }
        } else if (plate) {
            ctx.strokeStyle = C.ink; ctx.lineWidth = 2.5;
            ctx.beginPath(); ctx.moveTo(W / 2, H * 0.17); ctx.lineTo(W / 2, H * 0.7); ctx.stroke();
            for (const sx of [0.3, 0.7]) this.rect(ctx, C.leather, W * sx - 5, H * 0.7, 10, H * 0.2, 2);
        } else if (id === 'gambeson') {
            ctx.strokeStyle = C.leather; ctx.lineWidth = 6;
            ctx.beginPath(); ctx.moveTo(W * 0.18, H * 0.62); ctx.lineTo(W * 0.82, H * 0.62); ctx.stroke();
        }
    },

    d_armor_arms(ctx, W, H, id) {
        const low = H < W * 0.8;
        for (const side of [0, 1]) {
            const x = W * (side ? 0.54 : 0.1), w = W * 0.36, y = low ? H * 0.14 : H * 0.1, h = low ? H * 0.72 : H * 0.8;
            this.armorShape(ctx, id, W, H, () => { ctx.moveTo(x + w * 0.08, y); ctx.lineTo(x + w * 0.92, y); ctx.lineTo(x + w * 0.78, y + h); ctx.lineTo(x + w * 0.22, y + h); ctx.closePath(); });
            ctx.strokeStyle = this.C.ink; ctx.lineWidth = 2;
            if (id === 'gauntlets') for (let k = 1; k < 5; k++) { ctx.beginPath(); ctx.moveTo(x + w * 0.14, y + h * k / 5.5); ctx.lineTo(x + w * 0.86, y + h * k / 5.5); ctx.stroke(); }
            else if (id === 'bracers') for (let k = 1; k < 4; k++) { ctx.beginPath(); ctx.moveTo(x + w * 0.4, y + h * k / 4.4); ctx.lineTo(x + w * 0.6, y + h * (k + 0.4) / 4.4); ctx.moveTo(x + w * 0.6, y + h * k / 4.4); ctx.lineTo(x + w * 0.4, y + h * (k + 0.4) / 4.4); ctx.stroke(); }
        }
    },

    d_armor_legs(ctx, W, H, id) {
        for (const side of [0, 1]) {
            const x = W * (side ? 0.54 : 0.1), w = W * 0.36;
            if (id === 'tall_boots') this.armorShape(ctx, id, W, H, () => { ctx.moveTo(x + w * 0.1, H * 0.08); ctx.lineTo(x + w * 0.8, H * 0.08); ctx.lineTo(x + w * 0.74, H * 0.7); ctx.lineTo(x + w * 1.08, H * 0.82); ctx.lineTo(x + w * 1.08, H * 0.94); ctx.lineTo(x + w * 0.08, H * 0.94); ctx.closePath(); });
            else this.armorShape(ctx, id, W, H, () => { ctx.moveTo(x + w * 0.06, H * 0.08); ctx.lineTo(x + w * 0.94, H * 0.08); ctx.quadraticCurveTo(x + w * 1.02, H * 0.4, x + w * 0.8, H * 0.94); ctx.lineTo(x + w * 0.2, H * 0.94); ctx.quadraticCurveTo(x - w * 0.02, H * 0.4, x + w * 0.06, H * 0.08); });
            if (id === 'greaves') this.shape(ctx, this.C.steel, () => ctx.ellipse(x + w / 2, H * 0.22, w * 0.3, H * 0.1, 0, 0, Math.PI * 2), 2.5);
        }
    },

    // 2026-11-26 a book: a cover, its spine, the pages' edge; the chains' books by their own colour
    d_book(ctx, W, H, id) {
        const C = this.C, x = W * 0.16, y = H * 0.1, w = W * 0.68, h = H * 0.8;
        const cover = id === 'kontor_ledger' ? '#6d6a63' : id === 'veda_notes' ? C.leather : id === 'book_prayer' ? '#3d2a1e' : '#5a3424';
        this.rect(ctx, C.cloth, x + w * 0.1, y + h * 0.04, w * 0.86, h * 0.92, 2);
        this.shape(ctx, cover, () => ctx.roundRect(x, y, w * 0.92, h, 5));
        this.rect(ctx, '#2c1d14', x, y, w * 0.14, h, 2);
        if (id === 'kontor_ledger') this.shape(ctx, C.brass, () => { ctx.moveTo(x + w * 0.92, y); ctx.lineTo(x + w * 0.92, y + h * 0.2); ctx.lineTo(x + w * 0.66, y); ctx.closePath(); }, 2);
        if (id === 'veda_notes') this.rect(ctx, C.iron, x - W * 0.04, y + h * 0.46, w * 1.04, h * 0.07, 2);
        else this.rect(ctx, C.brass, x + w * 0.32, y + h * 0.3, w * 0.42, h * 0.06, 1);
    },

    // a trophy: a thing on a cord, a brass ring at the top
    d_trophy(ctx, W, H) {
        const C = this.C, cx = W / 2;
        ctx.strokeStyle = C.ink; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.moveTo(cx - W * 0.22, H * 0.12); ctx.quadraticCurveTo(cx, H * 0.36, cx + W * 0.22, H * 0.12); ctx.stroke();
        ctx.strokeStyle = C.leather; ctx.lineWidth = 2; ctx.stroke();
        this.shape(ctx, C.steel, () => { ctx.moveTo(cx, H * 0.3); ctx.quadraticCurveTo(cx + W * 0.26, H * 0.5, cx + W * 0.06, H * 0.88); ctx.quadraticCurveTo(cx - W * 0.04, H * 0.62, cx - W * 0.16, H * 0.46); ctx.closePath(); });
        this.shape(ctx, C.brass, () => ctx.arc(cx, H * 0.3, W * 0.07, 0, Math.PI * 2), 2);
    },

    // a tin tag on a string, an engraved line
    d_tag(ctx, W, H) {
        const C = this.C, cx = W / 2;
        ctx.strokeStyle = C.ink; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(cx - W * 0.2, H * 0.1); ctx.lineTo(cx, H * 0.3); ctx.lineTo(cx + W * 0.2, H * 0.1); ctx.stroke();
        this.shape(ctx, C.steelDark, () => ctx.roundRect(cx - W * 0.24, H * 0.3, W * 0.48, H * 0.52, 8));
        ctx.strokeStyle = C.ink; ctx.lineWidth = 2;
        for (const k of [0.46, 0.58, 0.7]) { ctx.beginPath(); ctx.moveTo(cx - W * 0.14, H * k); ctx.lineTo(cx + W * 0.14, H * k); ctx.stroke(); }
    },

    // a brown root, knotted, with thin tails
    d_root(ctx, W, H) {
        const C = this.C;
        this.shape(ctx, '#6b4a2a', () => { ctx.moveTo(W * 0.3, H * 0.18); ctx.quadraticCurveTo(W * 0.72, H * 0.24, W * 0.62, H * 0.54); ctx.quadraticCurveTo(W * 0.56, H * 0.8, W * 0.36, H * 0.84); ctx.quadraticCurveTo(W * 0.46, H * 0.5, W * 0.3, H * 0.18); });
        ctx.strokeStyle = C.woodDark; ctx.lineWidth = 2;
        for (const [x, y, u, v] of [[0.38, 0.82, 0.24, 0.92], [0.6, 0.56, 0.84, 0.7], [0.5, 0.3, 0.2, 0.36]]) { ctx.beginPath(); ctx.moveTo(W * x, H * y); ctx.lineTo(W * u, H * v); ctx.stroke(); }
    },

    // bones tied in a rag, a silver ring
    d_bones(ctx, W, H) {
        const C = this.C;
        this.shape(ctx, C.clothDark, () => ctx.roundRect(W * 0.14, H * 0.3, W * 0.72, H * 0.5, 14));
        for (const [x1, y1, x2, y2] of [[0.22, 0.24, 0.78, 0.5], [0.26, 0.56, 0.8, 0.3]]) {
            ctx.strokeStyle = C.ink; ctx.lineWidth = 11; ctx.beginPath(); ctx.moveTo(W * x1, H * y1); ctx.lineTo(W * x2, H * y2); ctx.stroke();
            ctx.strokeStyle = C.cloth; ctx.lineWidth = 7; ctx.stroke();
        }
        this.rect(ctx, C.leather, W * 0.46, H * 0.3, W * 0.08, H * 0.5, 2);
        ctx.strokeStyle = C.steel; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(W * 0.7, H * 0.68, W * 0.07, 0, Math.PI * 2); ctx.stroke();
    },

    d_thing(ctx, W, H, id) {
        const C = this.C;
        this.shape(ctx, C.clothDark, () => ctx.roundRect(W * 0.12, H * 0.12, W * 0.76, H * 0.76, 10));
        ctx.fillStyle = C.ink;
        ctx.font = 'bold ' + Math.round(Math.min(W, H) * 0.4) + 'px serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const it = typeof BRAWL_ITEM_DB !== 'undefined' ? BRAWL_ITEM_DB[id] : null;
        ctx.fillText(((it && it.name) || id || '?')[0].toUpperCase(), W / 2, H / 2);
    }
};
