// Quests.js — the merchants' chains of tasks, the Seal's order for a Moon and the finds (2026-11-26, the
// author's list 42, 43, 44), pure JS: no Babylon, no DOM. The texts are QuestData.js (QUEST_CHAINS), the
// talks kromka.ink, the finds' lines DiaryData.js (DIARY_FINDS).
//   42 a chain is three links taken and handed in at the merchant's counter: bring things, kill so many of a
//      kind, find a thing on a tier (its chest marked on the map); the last link ends in a choice with its
//      consequence. profile.chains[c] = { link, on, base, pick }: link — links handed in, on — the next one is
//      taken, base — the kills of its kind when it was taken.
//   43 the Seal offers three orders at the first descent of a Moon (profile.orderMoon), one may be taken
//      (profile.order); a done one is paid at the next live exit (Sortie.settle); a new Moon drops it.
//   44 a find (a trophy off a body, a book in a chest) is a thing with a price; the first time it is in the bag
//      its line of the world goes into the diary (profile.finds).

/** @satisfies {Record<string, any>} */
const Quests = {
    params() {
        const U = 'undefined';
        return {
            trust: typeof TRADE_TASK_TRUST !== U ? TRADE_TASK_TRUST : 40,
            orderPay: typeof ORDER_PAY !== U ? ORDER_PAY : 15,
            orderPayTier: typeof ORDER_PAY_TIER !== U ? ORDER_PAY_TIER : 6,
            orderKills: typeof ORDER_KILLS !== U ? ORDER_KILLS : 3,
            orderChests: typeof ORDER_CHESTS !== U ? ORDER_CHESTS : 3,
            orderSilver: typeof ORDER_SILVER !== U ? ORDER_SILVER : 30,
            trophy: typeof FIND_TROPHY_CHANCE !== U ? FIND_TROPHY_CHANCE : 0.08,
            book: typeof FIND_BOOK_CHANCE !== U ? FIND_BOOK_CHANCE : 0.06,
            bookRich: typeof FIND_BOOK_RICH_CHANCE !== U ? FIND_BOOK_RICH_CHANCE : 0.25
        };
    },

    // --- 42 the chains ----------------------------------------------------------------------------------

    state(profile, c) {
        profile.chains = profile.chains || {};
        return profile.chains[c] || (profile.chains[c] = { link: 0, on: false, base: 0, pick: '' });
    },

    // The link to take or taken now; null — the chain is over (or there is no such chain).
    link(profile, c) {
        const ch = QUEST_CHAINS[c];
        return ch ? ch.links[this.state(profile, c).link] || null : null;
    },

    // The merchant gives work now: his chain is open to him (Радим's — once the forge burns) and not over.
    working(profile, c) {
        const ch = QUEST_CHAINS[c];
        return !!ch && (!ch.open || ch.open(profile)) && !!this.link(profile, c);
    },

    // What a talk asks (Ink chain_is): 'end' — no work (over or not open yet), '1'…'3' — the link now,
    // 'on' — taken, 'ready' — taken and done (to hand in).
    is(profile, c, what) {
        const s = this.state(profile, c);
        if (what === 'end') return !this.working(profile, c);
        if (what === 'on') return this.working(profile, c) && s.on;
        if (what === 'ready') return this.working(profile, c) && s.on && this.ready(profile, c);
        return this.working(profile, c) && String(s.link + 1) === what;
    },

    // The bag's things a 'bring' link counts, by its need.
    matching(profile, l) {
        return profile.bag.filter(x => { const it = Inventory.item(x.id); return !!it && this.fits(l, x, it); });
    },

    fits(l, x, it) {
        if (l.id) return x.id === l.id;
        if (l.finds) return !!DIARY_FINDS[x.id];
        if (l.category) return it.category === l.category && !!x.source && !x.bound;      // from the Vault, not bought
        return false;
    },

    kills(profile, kind) { return (profile.kills || {})[kind] || 0; },

    // How far the link now is: { have, need }.
    progress(profile, c) {
        const l = this.link(profile, c), s = this.state(profile, c);
        if (!l) return { have: 0, need: 0 };
        if (l.kind === 'bring') return { have: Math.min(l.n, this.matching(profile, l).length), need: l.n };
        if (l.kind === 'kill') return { have: Math.min(l.n, this.kills(profile, l.foe) - (s.on ? s.base : this.kills(profile, l.foe))), need: l.n };
        return { have: profile.bag.some(x => x.id === l.item) ? 1 : 0, need: 1 };
    },

    ready(profile, c) {
        const g = this.progress(profile, c);
        return g.need > 0 && g.have >= g.need;
    },

    // The link is taken: into the journal; a kill counts from now.
    take(profile, c) {
        const l = this.link(profile, c), s = this.state(profile, c);
        if (!l || s.on || !this.working(profile, c)) return null;
        s.on = true;
        s.base = l.kind === 'kill' ? this.kills(profile, l.foe) : 0;
        profile.took['chain_' + c] = true;
        profile.log.push(QUEST_CHAINS[c].title + ': взято «' + l.text + '».');
        return l;
    },

    // Handed in: what it asked leaves the bag, its reward (and that of the choice, pick 'a' | 'b') is given, the
    // next link opens. Returns the reward in words, or null (not ready, or a choice without its pick).
    give(profile, c, pick) {
        const l = this.link(profile, c), s = this.state(profile, c);
        if (!l || !s.on || !this.ready(profile, c)) return null;
        if (l.picks && !l.picks[pick]) return null;
        if (l.kind === 'bring') for (const x of this.matching(profile, l).slice(0, l.n)) Inventory.remove(profile, x.uid);
        if (l.kind === 'find') { const x = profile.bag.find(q => q.id === l.item); if (x) Inventory.remove(profile, x.uid); }
        const words = [this.reward(profile, c, l.reward)];
        if (l.picks) { words.push(this.reward(profile, c, l.picks[pick].reward)); s.pick = pick; }
        s.link++;
        s.on = false;
        s.base = 0;
        profile.log.push(QUEST_CHAINS[c].title + ': сдано «' + l.text + '»' + (pick ? ' (' + l.picks[pick].text + ')' : '') + '.');
        return words.filter(Boolean).join(', ');
    },

    // A reward: { silver, shelf: 'radim' | 'veda:bandage', items, trust (his counter), townTrust, page (a stash tab),
    // insure (free insurances), echo, silence, flag, cold (his counter forgets the hero), think }.
    reward(profile, c, r) {
        if (!r) return '';
        const out = [], shop = SORTIE_SHOPS[c] ? c : '';
        if (r.silver) { Sortie.earn(profile, r.silver, 'task'); out.push(r.silver + ' серебра в мешок'); }
        if (r.shelf) { profile.shelf = profile.shelf || {}; profile.shelf[r.shelf] = (profile.shelf[r.shelf] || 0) + (r.n || 1); out.push(r.shelfText || 'на полке больше'); }
        for (const id of r.items || []) out.push(Inventory.add(profile, id) ? Inventory.name(id) + ' в мешок' : Inventory.name(id) + ': в мешке нет места');
        if (r.trust && shop) { Trade.deal(profile, shop, this.params().trust); out.push('доверие у прилавка'); }
        if (r.cold && shop) { profile.trade = profile.trade || {}; profile.trade[shop] = 0; out.push('у прилавка вас больше не знают'); }
        if (r.townTrust) { profile.trust[r.townTrust] = Math.min(3, (profile.trust[r.townTrust] || 0) + 1); }
        if (r.page) out.push(this.addPage(profile, r.page) ? 'в Кладовой новая полка: ' + r.page : '');
        if (r.insure) { profile.freeInsure = (profile.freeInsure || 0) + r.insure; out.push('страховка у Каспара даром'); }
        if (r.echo) { profile.echo += r.echo; out.push('Эхо +' + r.echo); }
        if (r.silence) { profile.silence += r.silence; out.push('Silence +' + r.silence); }
        if (r.flag) profile.story[r.flag] = true;
        if (r.think) { const t = Diary.think(profile, r.think); if (t) out.push('мысль в дневнике: ' + t); }
        return out.filter(Boolean).join(', ');
    },

    // The stash's fourth tab (Ждан's niche in the crypt), once.
    addPage(profile, name) {
        const st = profile.stash, pg = st.pages[0];
        if (st.pages.length >= 4 || st.pages.some(x => x.name === name)) return false;
        st.pages.push({ name, look: 'stash', w: pg.w, h: pg.h, items: [] });
        return true;
    },

    // A kill (a won fight, a walker dead in a trap): forever by kind, and the Moon's order.
    killed(profile, kind, tier) {
        if (!kind) return;
        profile.kills = profile.kills || {};
        profile.kills[kind] = (profile.kills[kind] || 0) + 1;
        const o = this.order(profile);
        if (o && o.kind === 'kill' && o.tier === (tier || 1)) o.got = (o.got || 0) + 1;
    },

    // --- the find links: a thing in a chest of the tier, its chest marked -------------------------------------

    // The thing a link to find is after on this tier now: [{ c, link }].
    seeking(profile, tier) {
        return Object.keys(QUEST_CHAINS).map(c => ({ c, l: this.link(profile, c), s: this.state(profile, c) }))
            .filter(x => x.l && x.l.kind === 'find' && x.s.on && x.l.tier === tier && this.working(profile, x.c) && !this.owned(profile, x.l.item));
    },

    // The marks for this tier this Moon: the chest each find lies in, picked once a Moon among the chests not
    // opened yet (the Moon's dice); [{ i, j, text }].
    marks(profile, level, tier) {
        const out = [];
        for (const x of this.seeking(profile, tier)) {
            let sp = x.s.spot;
            if (!sp || sp.moon !== profile.moon || sp.tier !== tier) {
                const list = this.chests(profile, level);
                list.sort((a, b) => Sortie.roll(profile, a.source, 90) - Sortie.roll(profile, b.source, 90));
                sp = x.s.spot = list[0] ? Object.assign({ moon: profile.moon, tier }, list[0]) : null;
            }
            if (sp && !profile.containers[sp.source]) out.push({ i: sp.i, j: sp.j, text: x.l.mark || 'здесь' });
        }
        return out;
    },

    chests(profile, level) {
        const list = [];
        // not a chest with teeth (Traps.isMimic): the thing they were sent for should not bite
        const mimic = (l) => typeof Traps !== 'undefined' && Traps.isMimic(profile, l);
        const add = (l) => { if (l && l.look === 'chest' && !l.here && !profile.containers[l.source] && SORTIE_SOURCES[l.source] && !mimic(l)) list.push({ source: l.source, i: l.i, j: l.j }); };
        for (const l of level.loot || []) add(l);
        for (const sp of level.spots || []) if (Sortie.present(profile, sp.source)) add(Object.assign({ look: (Sortie.containerType(SORTIE_SOURCES[sp.source] && SORTIE_SOURCES[sp.source].type) || {}).look }, sp));
        return list;
    },

    // A container opens (Sortie.box): a find link's thing in its marked chest, now and then a book of the tier.
    fill(profile, source, box) {
        const g = Inventory.boxGrid(box), tier = Sortie.tierOfSource(source);
        for (const x of this.seeking(profile, tier)) if (x.s.spot && x.s.spot.moon === profile.moon && x.s.spot.source === source) Inventory.addIn(profile, g, x.l.item, { source, bound: true });
        if (box.look !== 'chest') return;
        const src = SORTIE_SOURCES[source] || {}, rich = src.type === 'rich_chest', P = this.params();
        if (Sortie.roll(profile, source, 91) >= (rich ? P.bookRich : P.book)) return;
        const left = Object.keys(DIARY_FINDS).filter(id => DIARY_FINDS[id].book && DIARY_FINDS[id].tier === tier && !this.owned(profile, id));
        if (left.length) Inventory.addIn(profile, g, left[Math.floor(Sortie.roll(profile, source, 92) * left.length)], { source });
    },

    // A body is searched (Sortie.bodyBox): his kind's trophy, rarely; a master's always.
    bodyFind(profile, id, enemyId, box) {
        const t = 'trophy_' + enemyId, f = DIARY_FINDS[t];
        if (!f || this.owned(profile, t)) return;
        if (f.boss || Sortie.roll(profile, id, 93) < this.params().trophy) Inventory.addIn(profile, Inventory.boxGrid(box), t, { source: id });
    },

    // Is this thing the hero's already, or lying in a container open this Moon (found, in the bag, the stash,
    // with the Shade)?
    owned(profile, id) {
        const has = (list) => (list || []).some(x => x.id === id);
        if ((profile.finds || {})[id] || has(profile.bag) || (profile.shade && has(profile.shade.items))) return true;
        return profile.stash.pages.some(pg => has(pg.items)) || Object.values(profile.containers).some(b => b && has(b.items));
    },

    // After the gear moved: a find in the bag the first time goes into the diary. Returns the names written.
    afterGear(profile) {
        profile.finds = profile.finds || {};
        const out = [];
        for (const x of profile.bag) {
            if (!DIARY_FINDS[x.id] || profile.finds[x.id]) continue;
            profile.finds[x.id] = true;
            out.push(Inventory.name(x.id));
        }
        return out;
    },

    // --- 43 the Seal's order for a Moon -------------------------------------------------------------------

    // The Seal asks at this descent: the prologue is over and this Moon has not been asked about yet.
    orderDue(profile) {
        return (profile.prologue || 'done') === 'done' && profile.orderMoon !== profile.moon;
    },

    // The three orders of this Moon (the Moon's dice), each { kind, tier, n, pay, text }.
    offers(profile) {
        const P = this.params(), t = Math.max(1, Math.min(5, profile.depth || 1)), roman = ['', 'I', 'II', 'III', 'IV', 'V'];
        const pay = (extra) => P.orderPay + P.orderPayTier * (t - 1) + (extra || 0);
        const all = [
            { kind: 'kill', tier: t, n: P.orderKills, pay: pay(), text: 'Списать тварей на ярусе ' + roman[t] + ': ' + P.orderKills },
            { kind: 'chests', tier: t, n: P.orderChests, pay: pay(), text: 'Вскрыть сундуков: ' + P.orderChests },
            { kind: 'silver', tier: t, n: P.orderSilver * t, pay: pay(), text: 'Вынести за одну вылазку ' + P.orderSilver * t + ' серебра' }
        ];
        if (t < 5) all.push({ kind: 'deeper', tier: t + 1, n: 1, pay: pay(P.orderPayTier), text: 'Дойти до яруса ' + roman[t + 1] });
        if (profile.echo < Sortie.params().endEcho) all.push({ kind: 'echo', tier: t, n: 1, pay: pay(), text: 'Прочесть Эхо' });
        all.sort((a, b) => Sortie.roll(profile, 'order_' + a.kind, 94) - Sortie.roll(profile, 'order_' + b.kind, 94));
        return all.slice(0, 3);
    },

    // k — one of the offers, -1 — none: either way this Moon is asked no more.
    takeOrder(profile, k) {
        profile.orderMoon = profile.moon;
        const o = this.offers(profile)[k];
        profile.order = o ? Object.assign({ moon: profile.moon, got: 0, base: o.kind === 'echo' ? profile.echo : o.kind === 'chests' ? this.chestsOpened(profile) : 0, paid: false }, o) : null;
        if (o) profile.log.push('Заказ Печати: ' + o.text + ', ' + o.pay + ' серебра.');
        return profile.order;
    },

    // The order of this Moon (a new Moon drops it); null — none.
    order(profile) {
        const o = profile.order;
        return o && o.moon === profile.moon ? o : null;
    },

    chestsOpened(profile) {
        return Object.keys(profile.containers).filter(id => profile.containers[id] && profile.containers[id].look === 'chest').length;
    },

    // { have, need, done }; coins — the silver this sortie brings out (the 'silver' order is counted at the exit).
    orderProgress(profile, coins) {
        const o = this.order(profile);
        if (!o) return { have: 0, need: 0, done: false };
        const have = o.kind === 'kill' ? o.got || 0 : o.kind === 'chests' ? this.chestsOpened(profile) - o.base : o.kind === 'echo' ? profile.echo - o.base
            : o.kind === 'deeper' ? (profile.depth >= o.tier ? 1 : 0) : coins || 0;
        return { have: Math.max(0, Math.min(o.n, have)), need: o.n, done: o.paid || have >= o.n };
    },

    // A live exit: a done order not paid yet is paid now; returns the pay (0 — none).
    orderPay(profile, coins) {
        const o = this.order(profile);
        if (!o || o.paid || !this.orderProgress(profile, coins).done) return 0;
        o.paid = true;
        profile.log.push('Заказ Печати исполнен: ' + o.pay + ' серебра.');
        return o.pay;
    }
};
