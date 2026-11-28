// Trade.js — the merchants of Кромка beyond the shelf (2026-11-26, the author's list 36-41), pure JS.
//   36 a merchant pays for his own craft's things the full share (SORTIE_SELL_RATE), for others' less
//      (TRADE_RATE_OTHER); Каспар, the go-between, takes anything at TRADE_RATE_BROKER;
//   37 every shelf turns with the Moon: Радим's weapons, Веда's bandages and draughts and Ждан's picks a Moon at
//      most (SORTIE_SHOPS limits), and Ждан's thing off a dead man, some Moons;
//   38 trust: the silver that went across his counter (both ways) and his task done make a merchant kinder:
//      a discount and a thing more on the shelf (TRADE_TRUST_1, TRADE_TRUST_2);
//   39 Радим's barter: two plain weapons from the Vault for a better one, once a Moon, his pick by the Moon's dice;
//   40 Каспар sells a rumour (where the richest chest of the deepest tier lies this Moon, a mark on the map) and a
//      map of that tier (all its passages inked, this Moon);
//   41 Каспар insures the dearest thing in the bag: at a death it is not the Shade's, he carries it to the stash.

/** @satisfies {Record<string, any>} */
const Trade = {
    params() {
        const U = 'undefined';
        return {
            own: typeof SORTIE_SELL_RATE !== U ? SORTIE_SELL_RATE : 0.5,
            other: typeof TRADE_RATE_OTHER !== U ? TRADE_RATE_OTHER : 0.25,
            broker: typeof TRADE_RATE_BROKER !== U ? TRADE_RATE_BROKER : 0.4,
            trust1: typeof TRADE_TRUST_1 !== U ? TRADE_TRUST_1 : 40,
            trust2: typeof TRADE_TRUST_2 !== U ? TRADE_TRUST_2 : 120,
            off: typeof TRADE_TRUST_OFF !== U ? TRADE_TRUST_OFF : 0.1,
            task: typeof TRADE_TASK_TRUST !== U ? TRADE_TASK_TRUST : 40,
            deadChance: typeof TRADE_DEAD_CHANCE !== U ? TRADE_DEAD_CHANCE : 0.6,
            rumor: typeof TRADE_RUMOR_PRICE !== U ? TRADE_RUMOR_PRICE : 8,
            map: typeof TRADE_MAP_PRICE !== U ? TRADE_MAP_PRICE : 20,
            insureRate: typeof TRADE_INSURE_RATE !== U ? TRADE_INSURE_RATE : 0.25,
            insureMin: typeof TRADE_INSURE_MIN !== U ? TRADE_INSURE_MIN : 3
        };
    },

    // --- 36 the price he pays ---------------------------------------------------------------------------

    // The share of the price this merchant pays for this thing; 0 — he does not take it (no price).
    rate(profile, shopId, id) {
        const shop = SORTIE_SHOPS[shopId], it = Inventory.item(id), P = this.params();
        if (!shop || !it || !(it.price > 0)) return 0;
        const base = shop.broker ? P.broker : shop.buys.includes(it.category) ? P.own : P.other;
        // Каспар, who knows the hero, pays a little more
        return shop.broker && profile ? base + 0.05 * this.level(profile, shopId) : base;
    },

    // --- 38 trust -----------------------------------------------------------------------------------

    // The silver that went across his counter, both ways.
    deal(profile, shopId, n) {
        if (!(n > 0) || !SORTIE_SHOPS[shopId]) return;
        profile.trade = profile.trade || {};
        profile.trade[shopId] = (profile.trade[shopId] || 0) + n;
    },

    // A sale taken back: that silver never went across.
    undo(profile, shopId, n) {
        const t = profile.trade;
        if (n > 0 && t && t[shopId]) t[shopId] = Math.max(0, t[shopId] - n);
    },

    // 0 a stranger, 1 known here, 2 one of his own.
    level(profile, shopId) {
        const P = this.params(), n = ((profile && profile.trade) || {})[shopId] || 0;
        return n >= P.trust2 ? 2 : n >= P.trust1 ? 1 : 0;
    },

    // His price for a fresh thing of his, with the hero's trust.
    price(profile, shopId, base) {
        const k = SORTIE_SHOPS[shopId] && SORTIE_SHOPS[shopId].firm ? 0 : this.level(profile, shopId);
        return k ? Math.max(1, Math.round(base * (1 - this.params().off * k))) : base;
    },

    // The words on his shop's name.
    word(profile, shopId) {
        const k = this.level(profile, shopId), off = Math.round(this.params().off * 100 * k);
        if (SORTIE_SHOPS[shopId] && SORTIE_SHOPS[shopId].broker) return k ? (k === 2 ? ', вы свой человек' : ', вас здесь знают') + ': платит больше' : '';
        return k === 2 ? ', вы свой человек: −' + off + '%' : k === 1 ? ', вас здесь знают: −' + off + '%' : '';
    },

    // --- 37 a thing off a dead man (Ждан) ------------------------------------------------------------

    // Some Moons Ждан has one thing that came up with a body: a plain weapon of the Vault, '' if none this Moon.
    deadThing(profile) {
        if (Sortie.roll(profile, 'zhdan_dead', 70) >= this.params().deadChance) return '';
        const pool = SORTIE_RARE_POOL.filter(id => { const it = Inventory.item(id); return it && it.price > 0 && it.price <= 20; });
        return pool[Math.floor(Sortie.roll(profile, 'zhdan_dead', 71) * pool.length)] || '';
    },

    // --- 39 Радим's barter --------------------------------------------------------------------------------

    BARTER_GIVE: ['club', 'knife', 'handaxe', 'sickle', 'light_hammer', 'spear', 'javelin', 'mace', 'quarterstaff', 'shortsword', 'war_pick', 'trident', 'pike', 'greatclub'],
    BARTER_GET: ['iron_sword', 'axe', 'warhammer', 'morningstar', 'flail', 'scimitar', 'rapier', 'halberd', 'glaive', 'axe2h', 'maul'],

    // This Moon's offer: { give: [a, b], get }.
    offer(profile) {
        const g = this.BARTER_GIVE.filter(id => Inventory.item(id)), t = this.BARTER_GET.filter(id => Inventory.item(id));
        const a = g[Math.floor(Sortie.roll(profile, 'barter', 60) * g.length)];
        const rest = g.filter(id => id !== a), b = rest[Math.floor(Sortie.roll(profile, 'barter', 61) * rest.length)];
        return { give: [a, b], get: t[Math.floor(Sortie.roll(profile, 'barter', 62) * t.length)] };
    },

    offerWords(profile) {
        const o = this.offer(profile);
        return { give: o.give.map(id => Inventory.name(id).toLowerCase()).join(' и '), get: Inventory.name(o.get).toLowerCase() };
    },

    canBarter(profile) {
        if (!profile.forgeLit) return { ok: false, reason: 'горн холодный' };
        if (profile.barter === profile.moon) return { ok: false, reason: 'обмен уже был в эту Луну' };
        const o = this.offer(profile), miss = o.give.filter(id => !profile.bag.some(x => x.id === id));
        return miss.length ? { ok: false, reason: 'в мешке нет: ' + miss.map(id => Inventory.name(id).toLowerCase()).join(', ') } : { ok: true, reason: '' };
    },

    barter(profile) {
        if (!this.canBarter(profile).ok) return null;
        const o = this.offer(profile), gone = [];
        for (const id of o.give) { const x = profile.bag.find(q => q.id === id); gone.push(Object.assign({}, x)); Inventory.remove(profile, x.uid); }
        if (!Inventory.add(profile, o.get)) {
            for (const x of gone) Inventory.add(profile, x.id);       // no room: nothing changes hands
            return null;
        }
        profile.barter = profile.moon;
        profile.log.push('Обмен у Радима: ' + o.give.map(id => Inventory.name(id)).join(' и ') + ' на ' + Inventory.name(o.get) + '.');
        return o;
    },

    // --- 40 a rumour and a map (Каспар) -----------------------------------------------------------------

    // The tier Каспар's rumours are about: the deepest the hero has reached.
    tier(profile) { return Math.max(1, profile.depth || 1); },

    // The richest chest of a tier's level this Moon not opened yet: { source, i, j } or null.
    rumorTarget(profile, level) {
        const list = [];
        const add = (l) => {
            if (!l || l.look !== 'chest' || l.here || profile.containers[l.source]) return;
            const src = SORTIE_SOURCES[l.source] || {}, rich = src.type === 'rich_chest' || /rich|glimpse|locked/.test(l.source);
            if (rich) list.push({ source: l.source, i: l.i, j: l.j });
        };
        for (const l of level.loot || []) add(l);
        for (const sp of level.spots || []) if (Sortie.present(profile, sp.source)) add(sp);
        list.sort((a, b) => Sortie.roll(profile, a.source, 72) - Sortie.roll(profile, b.source, 72));
        return list[0] || null;
    },

    canRumor(profile) {
        const P = this.params(), r = profile.rumor;
        if (r && r.moon === profile.moon && r.tier === this.tier(profile)) return { ok: false, reason: 'этот слух уже ваш' };
        return Sortie.wallet(profile) >= P.rumor ? { ok: true, reason: '' } : { ok: false, reason: 'слух стоит ' + P.rumor + ' серебра' };
    },

    // level — the tier's level this Moon (KlinchGame.sortieLevel).
    buyRumor(profile, level) {
        const t = this.rumorTarget(profile, level);
        if (!this.canRumor(profile).ok || !t || !Sortie.pay(profile, this.params().rumor)) return null;
        profile.rumor = Object.assign({ moon: profile.moon, tier: this.tier(profile) }, t);
        this.deal(profile, 'kaspar', this.params().rumor);
        return profile.rumor;
    },

    // The rumour's mark on the map of this tier this Moon, or null.
    rumorMark(profile, tier) {
        const r = profile.rumor;
        return r && r.moon === profile.moon && r.tier === tier && !profile.containers[r.source] ? { i: r.i, j: r.j, text: 'слух: сундук' } : null;
    },

    hasMap(profile) { const m = profile.maps[this.tier(profile)]; return !!(m && m.bought); },

    canMap(profile) {
        const P = this.params();
        if (this.hasMap(profile)) return { ok: false, reason: 'карта этой Луны уже ваша' };
        return Sortie.wallet(profile) >= P.map ? { ok: true, reason: '' } : { ok: false, reason: 'карта стоит ' + P.map + ' серебра' };
    },

    // world — the tier's world this Moon: every floor cell goes onto the hero's ink map of it.
    buyMap(profile, world) {
        if (!this.canMap(profile).ok || !Sortie.pay(profile, this.params().map)) return 0;
        const t = this.tier(profile), m = profile.maps[t] || (profile.maps[t] = {});
        m.inked = m.inked || {};
        let n = 0;
        for (let j = 0; j < world.h; j++) for (let i = 0; i < world.w; i++) if (Explore.isFloor(world, i, j) && !m.inked[i + ',' + j]) { m.inked[i + ',' + j] = true; n++; }
        m.bought = true;
        this.deal(profile, 'kaspar', this.params().map);
        return n;
    },

    // --- 41 insurance (Каспар) --------------------------------------------------------------------------

    // The dearest thing in the bag he may insure: not bound, not silver, not insured yet; null if none.
    insureTarget(profile) {
        let best = null, price = 0;
        for (const x of profile.bag) {
            const it = Inventory.item(x.id);
            if (x.bound || x.insured || !it || !(it.price > 0) || x.id === 'key') continue;
            if (it.price > price) { best = x; price = it.price; }
        }
        return best;
    },

    insurePrice(x) {
        const P = this.params(), it = x && Inventory.item(x.id);
        return it ? Math.max(P.insureMin, Math.ceil(it.price * P.insureRate)) : 0;
    },

    canInsure(profile) {
        const x = this.insureTarget(profile);
        if (!x) return { ok: false, reason: 'в мешке нечего страховать', price: 0 };
        const price = profile.freeInsure > 0 ? 0 : this.insurePrice(x);      // 2026-11-26 (list 42) owed for his task
        return Sortie.wallet(profile) >= price ? { ok: true, reason: '', price } : { ok: false, reason: 'страховка стоит ' + price + ' серебра', price };
    },

    insure(profile) {
        const can = this.canInsure(profile), x = this.insureTarget(profile);
        if (!can.ok || !Sortie.pay(profile, can.price)) return null;
        x.insured = true;
        x.label = 'Застраховано у Каспара: Тень не возьмёт';
        if (!can.price && profile.freeInsure > 0) profile.freeInsure--;
        this.deal(profile, 'kaspar', can.price);
        profile.log.push('Каспар застраховал: ' + Inventory.name(x.id) + ' за ' + can.price + ' серебра.');
        return { id: x.id, price: can.price };
    },

    // A death (Sortie.die): what was insured goes to the stash, not to the Shade; the insurance is spent. Returns the
    // ids carried there (a thing the stash has no room for stays in the bag, and is the Shade's).
    rescue(profile) {
        const out = [];
        for (const x of profile.bag.filter(q => q.insured)) {
            const extra = Object.assign({}, x);
            for (const k of ['uid', 'x', 'y', 'rot', 'id', 'insured', 'label']) delete extra[k];
            const page = profile.stash.pages.find(pg => Inventory.addIn(profile, Inventory.boxGrid(pg), x.id, extra));
            if (!page) { delete x.insured; delete x.label; continue; }
            Inventory.remove(profile, x.uid);
            out.push(x.id);
        }
        if (out.length) profile.log.push('Каспар отнёс в кладовую застрахованное: ' + out.map(id => Inventory.name(id)).join(', ') + '.');
        return out;
    }
};
