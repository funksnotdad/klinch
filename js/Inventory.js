// Inventory.js — the hero's gear (M20, #60), pure JS: no Babylon, no DOM. On a profile:
//   bag   — a grid SORTIE_BAG_W × SORTIE_BAG_H of item INSTANCES { uid, id, x, y, rot, coins?, bound?,
//           source? }: nothing stacks (two bandages are two things), each lies on its own footprint —
//           ItemsData `size` «1x3» (default 1×1), rot — turned 90° (h × w);
//   belt  — SORTIE_BELT_SLOTS slots of consumables (ids, '' — empty): outside the bag, Q/W/E in a fight;
//   hands — { r, l } item ids, 'fist' — empty; a two-handed item stands in both;
//   armor — { head, body, arms, legs } item ids, '' — bare (2026-11-25): a piece raises the armor class of its own
//           place only (ItemsData slot, ac), the heavy ones ring (noise) and are slow (slow: the initiative).
// A GRID is { list, w, h }: the bag (bagGrid) or a container — a chest, a crate, a sack, the town's
// stash (boxGrid, #61): the same rules move items between them; bound items (the iron pack) stay
// with the hero. STACKS (#62): an item with ItemsData `stack` > 1 (the purse) is one thing however
// much is in it — its amount (coins) adds up when another one joins it, up to `stack`.
// Every operation says why it cannot ({ ok, reason }); the window only shows it.

/** @satisfies {Record<string, any>} */
const Inventory = {
    params() {
        const U = 'undefined';
        return {
            w: typeof SORTIE_BAG_W !== U ? SORTIE_BAG_W : 8,
            h: typeof SORTIE_BAG_H !== U ? SORTIE_BAG_H : 5,
            belt: typeof SORTIE_BELT_SLOTS !== U ? SORTIE_BELT_SLOTS : 3
        };
    },

    item(id) {
        return (typeof BRAWL_ITEM_DB !== 'undefined' && BRAWL_ITEM_DB[id]) || null;
    },

    name(id) {
        const it = this.item(id);
        return it ? it.name : id;
    },

    // The item's footprint as made (ItemsData `size`), { w, h } in cells.
    size(id) {
        const m = /^([1-4])x([1-4])$/.exec((this.item(id) || {}).size || '');
        return m ? { w: +m[1], h: +m[2] } : { w: 1, h: 1 };
    },

    // The footprint as it lies: turned — h × w.
    dims(id, rot) {
        const s = this.size(id);
        return rot ? { w: s.h, h: s.w } : s;
    },

    // How many hands it takes (BrawlData groups): 0 — not for a hand.
    hands(id) {
        const it = this.item(id), g = it && typeof BRAWL_GROUPS !== 'undefined' ? BRAWL_GROUPS[it.group] : null;
        return id === 'fist' ? 0 : g ? g.hands : 0;
    },

    isShield(id) {
        const it = this.item(id);
        return !!(it && it.group === 'shields');
    },

    // a remedy, or a belt thing with an effect (2026-11-28 the townsfolk's goods, Goods.js)
    isConsumable(id) {
        const it = this.item(id);
        return !!(it && (it.heal > 0 || it.effect));
    },

    // The place an armour piece is worn on ('' — not armour).
    slotOf(id) {
        const it = this.item(id);
        return (it && it.category === 'armor' && it.slot) || '';
    },

    stackable(id) {
        const it = this.item(id);
        return !!(it && it.stack > 1);
    },

    // The stack a footprint lands on: the one item it overlaps, of the same kind. null — none.
    stackAt(g, id, x, y, w, h, ignore) {
        if (!this.stackable(id)) return null;
        const hit = g.list.filter(it => {
            if (it.uid === ignore) return false;
            const d = this.dims(it.id, it.rot);
            return x < it.x + d.w && it.x < x + w && y < it.y + d.h && it.y < y + h;
        });
        return hit.length === 1 && hit[0].id === id ? hit[0] : null;
    },

    // A stack of this kind in the grid that still has room, or null.
    stackWithRoom(g, id, ignore) {
        if (!this.stackable(id)) return null;
        const max = this.item(id).stack;
        return g.list.find(it => it.id === id && it.uid !== ignore && (it.coins || 0) < max) || null;
    },

    // The amount of item `uid` (in grid `from`) joins stack `into`; what is over the limit stays.
    merge(from, uid, into) {
        const it = this.findIn(from, uid);
        if (!it || !into || it === into || it.id !== into.id) return { ok: false, reason: 'не складывается' };
        const room = this.item(into.id).stack - (into.coins || 0), n = Math.min(room, it.coins || 0);
        if (n <= 0) return { ok: false, reason: 'стопка полна' };
        into.coins = (into.coins || 0) + n;
        it.coins -= n;
        if (it.coins <= 0) this.removeIn(from, uid);
        return { ok: true, reason: '' };
    },

    // --- Grids -----------------------------------------------------------------------------------

    bagGrid(profile) {
        const p = this.params();
        return { list: profile.bag, w: p.w, h: p.h };
    },

    boxGrid(box) {
        return { list: box.items, w: box.w, h: box.h };
    },

    // Does a w × h footprint at (x, y) lie in the grid on free cells? ignore — an item that is moving.
    fitsIn(g, w, h, x, y, ignore) {
        if (x < 0 || y < 0 || x + w > g.w || y + h > g.h) return false;
        for (const it of g.list) {
            if (it.uid === ignore) continue;
            const d = this.dims(it.id, it.rot);
            if (x < it.x + d.w && it.x < x + w && y < it.y + d.h && it.y < y + h) return false;
        }
        return true;
    },

    // The first place the item fits: rows from the top left, as made, then turned. null — full.
    spotIn(g, id, ignore) {
        const s = this.size(id);
        for (const rot of s.w === s.h ? [0] : [0, 1]) {
            const d = rot ? { w: s.h, h: s.w } : s;
            for (let y = 0; y + d.h <= g.h; y++) for (let x = 0; x + d.w <= g.w; x++) if (this.fitsIn(g, d.w, d.h, x, y, ignore)) return { x, y, rot };
        }
        return null;
    },

    // A new instance into a grid (the bag by default): at (x, y, rot) if given, else the first place;
    // a stackable one joins a stack of its kind first (#62).
    addIn(profile, g, id, extra, at) {
        const st = !at && extra && extra.coins ? this.stackWithRoom(g, id) : null;
        if (st && st.coins + extra.coins <= this.item(id).stack) { st.coins += extra.coins; return st; }
        const where = at || this.spotIn(g, id);
        if (!where) return null;
        const d = this.dims(id, where.rot);
        if (!this.fitsIn(g, d.w, d.h, where.x, where.y)) return null;
        const it = Object.assign({ uid: profile.uid++, id, x: where.x, y: where.y, rot: where.rot ? 1 : 0 }, extra || {});
        g.list.push(it);
        return it;
    },

    findIn(g, uid) {
        return g.list.find(x => x.uid === uid) || null;
    },

    removeIn(g, uid) {
        const k = g.list.findIndex(x => x.uid === uid);
        return k < 0 ? null : g.list.splice(k, 1)[0];
    },

    moveIn(g, uid, x, y, rot) {
        const it = this.findIn(g, uid);
        if (!it) return { ok: false, reason: 'нет такой вещи' };
        const d = this.dims(it.id, rot), st = this.stackAt(g, it.id, x, y, d.w, d.h, uid);
        if (st) return this.merge(g, uid, st);
        if (!this.fitsIn(g, d.w, d.h, x, y, uid)) return { ok: false, reason: 'здесь не помещается' };
        Object.assign(it, { x, y, rot: rot ? 1 : 0 });
        return { ok: true, reason: '' };
    },

    // An item from one grid into another — at `at` ({ x, y, rot }) or the first place it fits.
    transfer(profile, from, to, uid, at) {
        const it = this.findIn(from, uid);
        if (!it) return { ok: false, reason: 'нет такой вещи' };
        if (it.bound && to.list !== profile.bag) return { ok: false, reason: 'привязан к вам — не оставить' };
        // a stack joins the stack it lands on, or (no place given) the first one of its kind with room
        if (at) { const d = this.dims(it.id, at.rot), st = this.stackAt(to, it.id, at.x, at.y, d.w, d.h); if (st) return this.merge(from, uid, st); }
        else { const st = this.stackWithRoom(to, it.id); if (st && this.merge(from, uid, st).ok && !this.findIn(from, uid)) return { ok: true, reason: '' }; }
        const where = at || this.spotIn(to, it.id);
        if (!where) return { ok: false, reason: to.list === profile.bag ? 'в мешке нет места' : 'здесь нет места' };
        const d = this.dims(it.id, where.rot);
        if (!this.fitsIn(to, d.w, d.h, where.x, where.y)) return { ok: false, reason: 'здесь не помещается' };
        this.removeIn(from, uid);
        Object.assign(it, { x: where.x, y: where.y, rot: where.rot ? 1 : 0 });
        to.list.push(it);
        return { ok: true, reason: '' };
    },

    // Everything from a container into the bag that fits, the biggest first: { moved, left }.
    takeAll(profile, from) {
        const bag = this.bagGrid(profile), area = (it) => { const s = this.size(it.id); return s.w * s.h; };
        let moved = 0;
        for (const it of from.list.slice().sort((a, b) => area(b) - area(a))) if (this.transfer(profile, from, bag, it.uid).ok) moved++;
        return { moved, left: from.list.length };
    },

    // The order of kinds in a sorted grid (ItemsData categories).
    KINDS: ['weapon', 'shield', 'armor', 'consumable', 'valuable', 'ingredient', 'material'],

    // Lay a grid out (2026-11-25): by kinds, the biggest of a kind first, rows from the top left; if it does not fit so,
    // just tight — the biggest first; nothing changes if that does not fit either.
    sort(g) {
        const area = (it) => { const s = this.size(it.id); return s.w * s.h; };
        const kind = (it) => { const k = this.KINDS.indexOf((this.item(it.id) || {}).category); return k < 0 ? 9 : k; };
        const tight = (a, b) => area(b) - area(a) || a.id.localeCompare(b.id);
        return this.layOut(g, (a, b) => kind(a) - kind(b) || tight(a, b)) || this.layOut(g, tight);
    },

    // Every thing of a grid laid anew in this order; false — it does not fit, nothing changed.
    layOut(g, order0) {
        const was = g.list.map(it => ({ it, x: it.x, y: it.y, rot: it.rot }));
        const order = g.list.slice().sort(order0);
        g.list.length = 0;
        for (const it of order) {
            const at = this.spotIn(g, it.id);
            if (!at) {
                g.list.length = 0;
                for (const w of was) { Object.assign(w.it, { x: w.x, y: w.y, rot: w.rot }); g.list.push(w.it); }
                return false;
            }
            Object.assign(it, at);
            g.list.push(it);
        }
        return true;
    },

    // --- The bag (profile shortcuts) -----------------------------------------------------------------

    fits(bag, w, h, x, y, ignore) {
        const p = this.params();
        return this.fitsIn({ list: bag, w: p.w, h: p.h }, w, h, x, y, ignore);
    },

    spot(bag, id, ignore) {
        const p = this.params();
        return this.spotIn({ list: bag, w: p.w, h: p.h }, id, ignore);
    },

    add(profile, id, extra, at) {
        return this.addIn(profile, this.bagGrid(profile), id, extra, at);
    },

    find(profile, uid) {
        return this.findIn(this.bagGrid(profile), uid);
    },

    remove(profile, uid) {
        return this.removeIn(this.bagGrid(profile), uid);
    },

    move(profile, uid, x, y, rot) {
        return this.moveIn(this.bagGrid(profile), uid, x, y, rot);
    },

    used(profile) {
        return profile.bag.reduce((a, it) => { const s = this.size(it.id); return a + s.w * s.h; }, 0);
    },

    coins(profile) {
        return profile.bag.reduce((a, it) => a + (it.coins || 0), 0);
    },

    // --- Hands ---------------------------------------------------------------------------------

    // The ids that leave the hands if `id` goes into `hand`: a two-handed one frees both, a one-handed
    // one frees its hand — and both, if a two-handed item stands there.
    displaced(profile, id, hand) {
        const h = profile.hands, both = this.hands(id) === 2 || this.hands(h[hand]) === 2;
        const out = (both ? [h.r, h.l] : [h[hand]]).filter(x => x && x !== 'fist');
        return [...new Set(out)];
    },

    // Put `id` (from nowhere) into the hands; what it displaces goes into the bag (all of it fits, or
    // nothing changes).
    putInHands(profile, id, hand) {
        const n = this.hands(id);
        if (!n) return { ok: false, reason: 'это не берут в руку' };
        const out = this.displaced(profile, id, hand), placed = [];
        for (const o of out) {
            const it = this.add(profile, o);
            if (!it) {
                for (const p of placed) this.remove(profile, p.uid);
                return { ok: false, reason: 'в мешке нет места для: ' + this.name(o) };
            }
            placed.push(it);
        }
        const other = hand === 'r' ? 'l' : 'r', h = profile.hands;
        if (n === 2) profile.hands = { r: id, l: id };
        else {
            if (this.hands(h[hand]) === 2) h[other] = 'fist';
            h[hand] = id;
        }
        return { ok: true, reason: '' };
    },

    // An item of a grid (the bag by default) into a hand; what the hand held goes into the bag.
    equip(profile, uid, hand, g) {
        const grid = g || this.bagGrid(profile), it = this.findIn(grid, uid);
        if (!it) return { ok: false, reason: 'нет такой вещи' };
        if (!this.hands(it.id)) return { ok: false, reason: 'это не берут в руку' };
        this.removeIn(grid, uid);
        const r = this.putInHands(profile, it.id, hand);
        if (!r.ok) grid.list.push(it);
        return r;
    },

    // A hand's item into a grid (the bag by default): at (x, y, rot), or the first place when x is null.
    unequip(profile, hand, x, y, rot, g) {
        const id = profile.hands[hand], grid = g || this.bagGrid(profile);
        if (!id || id === 'fist') return { ok: false, reason: 'рука пуста' };
        const it = this.addIn(profile, grid, id, null, x == null ? null : { x, y, rot });
        if (!it) return { ok: false, reason: x == null ? 'нет места' : 'здесь не помещается' };
        if (this.hands(id) === 2) profile.hands = { r: 'fist', l: 'fist' };
        else profile.hands[hand] = 'fist';
        return { ok: true, reason: '' };
    },

    // --- Armour (2026-11-25) ---------------------------------------------------------------------

    SLOTS: ['head', 'body', 'arms', 'legs'],

    // What is worn; an older profile has none yet.
    armorOf(profile) {
        if (!profile.armor) profile.armor = { head: '', body: '', arms: '', legs: '' };
        return profile.armor;
    },

    // What it adds to the armor class of each place: { head, body, arms, legs }.
    // (2026-11-28 with Радим's fitting till the next sortie ends, Goods.fitAc)
    armorAc(profile) {
        const a = this.armorOf(profile), fit = (z) => (typeof Goods !== 'undefined' ? Goods.fitAc(profile, z) : 0);
        return Object.fromEntries(this.SLOTS.map(z => [z, ((this.item(a[z]) || {}).ac || 0) + fit(z)]));
    },

    // A sum over the pieces worn: 'noise' or 'slow'.
    armorSum(profile, key) {
        const a = this.armorOf(profile);
        return this.SLOTS.reduce((n, z) => n + ((this.item(a[z]) || {})[key] || 0), 0);
    },

    // How many cells farther the worn armour is heard.
    noiseCells(profile) {
        const step = typeof EXPLORE_NOISE_STEP !== 'undefined' ? EXPLORE_NOISE_STEP : 2;
        return Math.ceil(this.armorSum(profile, 'noise') / step);
    },

    // An item of a grid (the bag by default) onto its place; what was worn there goes into that grid.
    wear(profile, uid, slot, g) {
        const grid = g || this.bagGrid(profile), it = this.findIn(grid, uid);
        if (!it) return { ok: false, reason: 'нет такой вещи' };
        const own = this.slotOf(it.id), a = this.armorOf(profile);
        if (!own) return { ok: false, reason: 'это не броня' };
        if (slot && slot !== own) return { ok: false, reason: 'это надевают не сюда' };
        const was = a[own], at = { x: it.x, y: it.y, rot: it.rot };
        this.removeIn(grid, uid);
        if (was && !this.addIn(profile, grid, was, null, at) && !this.addIn(profile, grid, was)) {
            grid.list.push(it);
            return { ok: false, reason: 'нет места для: ' + this.name(was) };
        }
        a[own] = it.id;
        return { ok: true, reason: '' };
    },

    // A worn piece into a grid (the bag by default): at (x, y, rot), or the first place when x is null.
    takeOff(profile, slot, x, y, rot, g) {
        const a = this.armorOf(profile), id = a[slot];
        if (!id) return { ok: false, reason: 'здесь ничего не надето' };
        if (!this.addIn(profile, g || this.bagGrid(profile), id, null, x == null ? null : { x, y, rot })) return { ok: false, reason: x == null ? 'нет места' : 'здесь не помещается' };
        a[slot] = '';
        return { ok: true, reason: '' };
    },

    // --- Belt ----------------------------------------------------------------------------------

    // A grid's item (the bag by default) onto belt slot k; an item already there goes back into that
    // grid in its place.
    toBelt(profile, uid, k, g) {
        const grid = g || this.bagGrid(profile), it = this.findIn(grid, uid);
        if (!it) return { ok: false, reason: 'нет такой вещи' };
        if (!this.isConsumable(it.id)) return { ok: false, reason: 'на пояс — только снадобья' };
        if (k < 0 || k >= profile.belt.length) return { ok: false, reason: 'нет такого места на поясе' };
        const was = profile.belt[k];
        this.removeIn(grid, uid);
        if (was && !this.addIn(profile, grid, was, null, { x: it.x, y: it.y, rot: 0 }) && !this.addIn(profile, grid, was)) {
            grid.list.push(it);
            return { ok: false, reason: 'нет места для: ' + this.name(was) };
        }
        profile.belt[k] = it.id;
        return { ok: true, reason: '' };
    },

    // Belt slot k into a grid (the bag by default; at x, y, rot or the first place).
    fromBelt(profile, k, x, y, rot, g) {
        const id = profile.belt[k];
        if (!id) return { ok: false, reason: 'слот пуст' };
        if (!this.addIn(profile, g || this.bagGrid(profile), id, null, x == null ? null : { x, y, rot })) return { ok: false, reason: x == null ? 'нет места' : 'здесь не помещается' };
        profile.belt[k] = '';
        return { ok: true, reason: '' };
    },

    beltSwap(profile, a, b) {
        const t = profile.belt[a];
        profile.belt[a] = profile.belt[b];
        profile.belt[b] = t;
        return { ok: true, reason: '' };
    },

    beltCount(belt) {
        return (belt || []).filter(Boolean).length;
    },

    // What the belt holds by kind — the fight's counts.
    beltCounts(belt) {
        const n = {};
        for (const id of belt || []) if (id) n[id] = (n[id] || 0) + 1;
        return n;
    },

    // --- Quick action (right click) ------------------------------------------------------------

    // ref: { bag: uid } | { hand: 'r' | 'l' } | { belt: k } | { armor: slot }. A weapon from the bag — into a hand
    // (a shield — the left one), armour — on, a consumable — onto a free belt slot; a hand, a belt slot or a worn
    // piece — into the bag.
    quick(profile, ref) {
        if (ref.hand) return this.unequip(profile, ref.hand, null);
        if (ref.belt != null) return this.fromBelt(profile, ref.belt, null);
        if (ref.armor) return this.takeOff(profile, ref.armor, null);
        const it = this.find(profile, ref.bag);
        if (!it) return { ok: false, reason: 'нет такой вещи' };
        if (this.hands(it.id)) return this.equip(profile, it.uid, this.isShield(it.id) ? 'l' : 'r');
        if (this.slotOf(it.id)) return this.wear(profile, it.uid);
        if (this.isConsumable(it.id)) {
            const k = profile.belt.indexOf('');
            return k < 0 ? { ok: false, reason: 'на поясе нет места' } : this.toBelt(profile, it.uid, k);
        }
        return { ok: false, reason: 'с этим ничего не сделать — пусть лежит' };
    }
};
