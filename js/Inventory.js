// Inventory.js — the hero's gear (M20, #60), pure JS: no Babylon, no DOM. On a profile:
//   bag   — a grid SORTIE_BAG_W × SORTIE_BAG_H of item INSTANCES { uid, id, x, y, rot, coins?, bound?,
//           source? }: nothing stacks (two bandages are two things), each lies on its own footprint —
//           ItemsData `size` «1x3» (default 1×1), rot — turned 90° (h × w);
//   belt  — SORTIE_BELT_SLOTS slots of consumables (ids, '' — empty): outside the bag, Q/W/E in a fight;
//   hands — { r, l } item ids, 'fist' — empty; a two-handed item stands in both.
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

    isConsumable(id) {
        const it = this.item(id);
        return !!(it && it.heal > 0);
    },

    find(profile, uid) {
        return profile.bag.find(x => x.uid === uid) || null;
    },

    // --- The grid --------------------------------------------------------------------------

    // Does a w × h footprint at (x, y) lie in the bag on free cells? ignore — an item that is moving.
    fits(bag, w, h, x, y, ignore) {
        const p = this.params();
        if (x < 0 || y < 0 || x + w > p.w || y + h > p.h) return false;
        for (const it of bag) {
            if (it.uid === ignore) continue;
            const d = this.dims(it.id, it.rot);
            if (x < it.x + d.w && it.x < x + w && y < it.y + d.h && it.y < y + h) return false;
        }
        return true;
    },

    // The first place the item fits: rows from the top left, as made, then turned. null — full.
    spot(bag, id, ignore) {
        const p = this.params(), s = this.size(id);
        for (const rot of s.w === s.h ? [0] : [0, 1]) {
            const d = rot ? { w: s.h, h: s.w } : s;
            for (let y = 0; y + d.h <= p.h; y++) for (let x = 0; x + d.w <= p.w; x++) if (this.fits(bag, d.w, d.h, x, y, ignore)) return { x, y, rot };
        }
        return null;
    },

    // A new instance into the bag: at (x, y, rot) if given, else the first place. extra — coins, bound…
    add(profile, id, extra, at) {
        const where = at || this.spot(profile.bag, id);
        if (!where) return null;
        const d = this.dims(id, where.rot);
        if (!this.fits(profile.bag, d.w, d.h, where.x, where.y)) return null;
        const it = Object.assign({ uid: profile.uid++, id, x: where.x, y: where.y, rot: where.rot ? 1 : 0 }, extra || {});
        profile.bag.push(it);
        return it;
    },

    remove(profile, uid) {
        const k = profile.bag.findIndex(x => x.uid === uid);
        return k < 0 ? null : profile.bag.splice(k, 1)[0];
    },

    move(profile, uid, x, y, rot) {
        const it = this.find(profile, uid);
        if (!it) return { ok: false, reason: 'нет такой вещи' };
        const d = this.dims(it.id, rot);
        if (!this.fits(profile.bag, d.w, d.h, x, y, uid)) return { ok: false, reason: 'здесь не помещается' };
        Object.assign(it, { x, y, rot: rot ? 1 : 0 });
        return { ok: true, reason: '' };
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

    // Put `id` (not in the bag) into the hands; what it displaces goes into the bag (all of it fits, or
    // nothing changes). bagSpotFree — the place of the bag item it came from, already free.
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

    // A bag item into a hand.
    equip(profile, uid, hand) {
        const it = this.find(profile, uid);
        if (!it) return { ok: false, reason: 'нет такой вещи' };
        if (!this.hands(it.id)) return { ok: false, reason: 'это не берут в руку' };
        this.remove(profile, uid);
        const r = this.putInHands(profile, it.id, hand);
        if (!r.ok) profile.bag.push(it);
        return r;
    },

    // A hand's item into the bag: at (x, y, rot), or the first place when x is null.
    unequip(profile, hand, x, y, rot) {
        const id = profile.hands[hand];
        if (!id || id === 'fist') return { ok: false, reason: 'рука пуста' };
        const it = this.add(profile, id, null, x == null ? null : { x, y, rot });
        if (!it) return { ok: false, reason: x == null ? 'в мешке нет места' : 'здесь не помещается' };
        if (this.hands(id) === 2) profile.hands = { r: 'fist', l: 'fist' };
        else profile.hands[hand] = 'fist';
        return { ok: true, reason: '' };
    },

    // A new item for the hero (a gift): into the hands if they are empty, else into the bag; or
    // `equip` — into the hands, what was there goes into the bag.
    give(profile, id, equip) {
        const empty = profile.hands.r === 'fist' && profile.hands.l === 'fist';
        if (this.hands(id) && (empty || equip)) {
            const r = this.putInHands(profile, id, this.isShield(id) ? 'l' : 'r');
            if (r.ok) return { ok: true, where: 'hands', reason: '' };
        }
        if (this.isConsumable(id)) {
            const k = profile.belt.indexOf('');
            if (k >= 0) { profile.belt[k] = id; return { ok: true, where: 'belt', reason: '' }; }
        }
        return this.add(profile, id) ? { ok: true, where: 'bag', reason: '' } : { ok: false, where: '', reason: 'пояс и мешок полны' };
    },

    // --- Belt ----------------------------------------------------------------------------------

    // A bag item onto belt slot k; an item already there goes to the bag in its place.
    toBelt(profile, uid, k) {
        const it = this.find(profile, uid);
        if (!it) return { ok: false, reason: 'нет такой вещи' };
        if (!this.isConsumable(it.id)) return { ok: false, reason: 'на пояс — только снадобья' };
        if (k < 0 || k >= profile.belt.length) return { ok: false, reason: 'нет такого места на поясе' };
        const was = profile.belt[k];
        this.remove(profile, uid);
        if (was && !this.add(profile, was, null, { x: it.x, y: it.y, rot: 0 }) && !this.add(profile, was)) {
            profile.bag.push(it);
            return { ok: false, reason: 'в мешке нет места для: ' + this.name(was) };
        }
        profile.belt[k] = it.id;
        return { ok: true, reason: '' };
    },

    // Belt slot k into the bag (at x, y, rot or the first place).
    fromBelt(profile, k, x, y, rot) {
        const id = profile.belt[k];
        if (!id) return { ok: false, reason: 'слот пуст' };
        if (!this.add(profile, id, null, x == null ? null : { x, y, rot })) return { ok: false, reason: x == null ? 'в мешке нет места' : 'здесь не помещается' };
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

    // ref: { bag: uid } | { hand: 'r' | 'l' } | { belt: k }. A weapon from the bag — into a hand
    // (a shield — the left one), a consumable — onto a free belt slot; a hand or a belt slot — into the bag.
    quick(profile, ref) {
        if (ref.hand) return this.unequip(profile, ref.hand, null);
        if (ref.belt != null) return this.fromBelt(profile, ref.belt, null);
        const it = this.find(profile, ref.bag);
        if (!it) return { ok: false, reason: 'нет такой вещи' };
        if (this.hands(it.id)) return this.equip(profile, it.uid, this.isShield(it.id) ? 'l' : 'r');
        if (this.isConsumable(it.id)) {
            const k = profile.belt.indexOf('');
            return k < 0 ? { ok: false, reason: 'на поясе нет места' } : this.toBelt(profile, it.uid, k);
        }
        return { ok: false, reason: 'с этим ничего не сделать — пусть лежит' };
    }
};
