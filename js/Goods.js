// Goods.js — what the people of Кромка sell for the next descent (2026-11-28, decision 128 and the author's list of
// goods and prices), pure JS: no Babylon, no DOM.
//   Карма  — a dish and a drink (one of each till the next descent): profile.meal { dish, drink }; Sortie.begin
//            turns them into the sortie's boons (the stew is the old profile.fed: HP over full);
//   Веда   — belt things with an `effect` (ItemsData): out of a fight (use) the antidote, the tinctures of quiet, of
//            sight and of the way, the tourniquet; in a fight (Brawl.useEffect) the powder and two scrolls.
// sortie.boons (the bowl's gifts live there too, Devices.js): hit, init, ac — to the fights; ward — wounds that do
// not open; bread — growths of Чутьё swallowed; quiet, antidote, sight — world actions left; path — the way up shown;
// tied — wounds a tourniquet holds.

/** @satisfies {Record<string, any>} */
const Goods = {
    params() {
        const U = 'undefined';
        return {
            stew: typeof FOOD_PRICE !== U ? FOOD_PRICE : 8,
            stewHp: typeof FOOD_HP !== U ? FOOD_HP : 6,
            roast: typeof MEAL_ROAST_PRICE !== U ? MEAL_ROAST_PRICE : 20,
            roastHit: typeof MEAL_ROAST_HIT !== U ? MEAL_ROAST_HIT : 1,
            bread: typeof MEAL_BREAD_PRICE !== U ? MEAL_BREAD_PRICE : 12,
            breadHush: typeof MEAL_BREAD_HUSH !== U ? MEAL_BREAD_HUSH : 2,
            beer: typeof MEAL_BEER_PRICE !== U ? MEAL_BEER_PRICE : 10,
            beerInit: typeof MEAL_BEER_INIT !== U ? MEAL_BEER_INIT : 2,
            beerAc: typeof MEAL_BEER_AC !== U ? MEAL_BEER_AC : 1,
            sbiten: typeof MEAL_SBITEN_PRICE !== U ? MEAL_SBITEN_PRICE : 14,
            sbitenWard: typeof MEAL_SBITEN_WARD !== U ? MEAL_SBITEN_WARD : 1,
            antidote: typeof ANTIDOTE_ACTS !== U ? ANTIDOTE_ACTS : 10,
            quiet: typeof QUIET_ACTS !== U ? QUIET_ACTS : 20,
            sight: typeof SIGHT_ACTS !== U ? SIGHT_ACTS : 30,
            sightCells: typeof SIGHT_CELLS !== U ? SIGHT_CELLS : 6,
            blind: typeof BLIND_EXCHANGES !== U ? BLIND_EXCHANGES : 2,
            ward: typeof WARD_SCROLL_AC !== U ? WARD_SCROLL_AC : 2,
            fire: typeof FIRE_SCROLL_DICE !== U ? FIRE_SCROLL_DICE : 2
        };
    },

    // --- Карма: a dish and a drink before the descent ---------------------------------------------------------

    MEALS: {
        stew: { name: 'Миска похлёбки', kind: 'dish' },
        roast: { name: 'Жаркое с салом', kind: 'dish' },
        bread: { name: 'Ржаной хлеб с луком', kind: 'dish' },
        beer: { name: 'Тёмное пиво', kind: 'drink' },
        sbiten: { name: 'Травяной сбитень', kind: 'drink' }
    },

    mealPrice(id) {
        const P = this.params();
        return { stew: P.stew, roast: P.roast, bread: P.bread, beer: P.beer, sbiten: P.sbiten }[id] || 0;
    },

    // What it does, in words.
    mealWhat(id) {
        const P = this.params();
        return { stew: '+' + P.stewHp + ' HP сверх полного', roast: '+' + P.roastHit + ' к попаданию', bread: 'первые ' + P.breadHush + ' раза Чутьё не растёт',
            beer: 'инициатива +' + P.beerInit + ', КД -' + P.beerAc, sbiten: 'первая рана за вылазку не открывается' }[id] || '';
    },

    // What Карма has served since the last descent: { dish, drink } (a save of before 28.11 — its profile.fed is the stew).
    meal(profile) {
        const m = Object.assign({ dish: '', drink: '' }, profile.meal || {});
        if (!m.dish && profile.fed > 0) m.dish = 'stew';
        return m;
    },

    // A dish and a drink taken: nothing more till the descent.
    mealFull(profile) {
        const m = this.meal(profile);
        return !!(m.dish && m.drink);
    },

    canMeal(profile, id) {
        const M = this.MEALS[id], price = this.mealPrice(id);
        if (!M) return { ok: false, reason: 'такого не подают', price };
        if (this.meal(profile)[M.kind]) return { ok: false, reason: M.kind === 'dish' ? 'уже поел до следующего спуска' : 'уже выпил до следующего спуска', price };
        return Sortie.wallet(profile) >= price ? { ok: true, reason: '', price } : { ok: false, reason: M.name.toLowerCase() + ' стоит ' + price + ' серебра', price };
    },

    takeMeal(profile, id) {
        const can = this.canMeal(profile, id);
        if (!can.ok || !Sortie.pay(profile, can.price)) return Object.assign({}, can, { ok: false });
        const M = this.MEALS[id], m = this.meal(profile);
        m[M.kind] = id;
        profile.meal = m;
        if (id === 'stew') profile.fed = this.params().stewHp;
        profile.log.push('У Кармы: ' + M.name.toLowerCase() + ', ' + can.price + ' серебра (' + this.mealWhat(id) + ').');
        return { ok: true, reason: '', price: can.price, what: this.mealWhat(id) };
    },

    // The descent: what was served becomes the sortie's boons, and it is eaten (the stew's HP Sortie.begin gives itself).
    boonsAt(profile) {
        const P = this.params(), m = this.meal(profile), b = /** @type {Record<string, any>} */ ({});
        if (m.dish === 'roast') b.hit = P.roastHit;
        if (m.dish === 'bread') b.bread = P.breadHush;
        if (m.drink === 'beer') { b.init = P.beerInit; b.ac = -P.beerAc; }
        if (m.drink === 'sbiten') b.ward = P.sbitenWard;
        profile.meal = { dish: '', drink: '' };
        return b;
    },

    // --- Радим: his work on the hero's gear, till the next sortie ends ----------------------------------------

    workParams() {
        const U = 'undefined';
        return {
            hone: typeof HONE_PRICE !== U ? HONE_PRICE : 30,
            hone2h: typeof HONE_PRICE_2H !== U ? HONE_PRICE_2H : 50,
            honeHit: typeof HONE_HIT !== U ? HONE_HIT : 1,
            fit: typeof FIT_PRICE !== U ? FIT_PRICE : 20,
            fitAc: typeof FIT_AC !== U ? FIT_AC : 1
        };
    },

    // The weapons in the hands he sharpened (their ids; Brawl adds HONE_HIT to their blows).
    honed(profile) {
        return (profile.honed || []).filter(id => id && (profile.hands.r === id || profile.hands.l === id));
    },

    // The weapons in the hands he would sharpen now: not a fist, not a shield, not sharpened already.
    toHone(profile) {
        const out = [];
        for (const id of [profile.hands.r, profile.hands.l]) if (id && Inventory.hands(id) && !Inventory.isShield(id) && (Inventory.item(id) || {}).group !== 'fists' && !out.includes(id) && !(profile.honed || []).includes(id)) out.push(id);
        return out;
    },

    // One-handed HONE_PRICE each, a two-handed HONE_PRICE_2H.
    honePrice(profile) {
        const W = this.workParams();
        return this.toHone(profile).reduce((a, id) => a + (Inventory.hands(id) === 2 ? W.hone2h : W.hone), 0);
    },

    canHone(profile) {
        const price = this.honePrice(profile);
        if (!price) return { ok: false, reason: 'точить нечего', price };
        return Sortie.wallet(profile) >= price ? { ok: true, reason: '', price } : { ok: false, reason: 'заточка стоит ' + price + ' серебра', price };
    },

    hone(profile) {
        const can = this.canHone(profile), ids = this.toHone(profile);
        if (!can.ok || !Sortie.pay(profile, can.price)) return Object.assign({ ids: [] }, can, { ok: false });
        profile.honed = (profile.honed || []).concat(ids);
        profile.log.push('Радим наточил: ' + ids.map(id => Inventory.name(id).toLowerCase()).join(', ') + ', ' + can.price + ' серебра.');
        return { ok: true, reason: '', price: can.price, ids };
    },

    // The worn pieces he would fit now (places), not fitted already.
    toFit(profile) {
        const a = Inventory.armorOf(profile), f = profile.fitted || {};
        return Inventory.SLOTS.filter(z => a[z] && f[z] !== a[z]);
    },

    fitPrice(profile) { return this.toFit(profile).length * this.workParams().fit; },

    canFit(profile) {
        const price = this.fitPrice(profile);
        if (!price) return { ok: false, reason: 'подгонять нечего', price };
        return Sortie.wallet(profile) >= price ? { ok: true, reason: '', price } : { ok: false, reason: 'подгонка стоит ' + price + ' серебра', price };
    },

    fit(profile) {
        const can = this.canFit(profile), zones = this.toFit(profile), a = Inventory.armorOf(profile);
        if (!can.ok || !Sortie.pay(profile, can.price)) return Object.assign({ zones: [] }, can, { ok: false });
        profile.fitted = Object.assign({}, profile.fitted || {});
        for (const z of zones) profile.fitted[z] = a[z];
        profile.log.push('Радим подогнал броню: ' + zones.map(z => Inventory.name(a[z]).toLowerCase()).join(', ') + ', ' + can.price + ' серебра.');
        return { ok: true, reason: '', price: can.price, zones };
    },

    // The armour class his fitting adds on a place (the piece he fitted is still the one worn).
    fitAc(profile, zone) {
        const f = profile.fitted || {}, a = Inventory.armorOf(profile);
        return a[zone] && f[zone] === a[zone] ? this.workParams().fitAc : 0;
    },

    // In words, for the talk: 'железный меч', 'кольчуга и шлем'.
    names(ids) {
        const n = ids.map(id => Inventory.name(id).toLowerCase());
        return n.length > 1 ? n.slice(0, -1).join(', ') + ' и ' + n[n.length - 1] : n[0] || '';
    },

    // A sortie is over (a live exit, the scroll of return, a death): Радим's work is worn off.
    sortieOver(profile) {
        profile.honed = [];
        profile.fitted = {};
    },

    // --- Веда: the belt things that do not heal ------------------------------------------------------------

    /** effects used in a fight (Brawl), the others out of one */
    FIGHT: ['blind', 'ward', 'fire'],

    effectOf(id) {
        const it = typeof BRAWL_ITEM_DB !== 'undefined' ? BRAWL_ITEM_DB[id] : null;
        return (it && it.effect) || '';
    },

    // What it does, in words (the tooltip, the belt).
    effectWhat(id) {
        const P = this.params();
        return {
            antidote: 'газ и едкая вода не бьют ' + P.antidote + ' действий',
            quiet: 'Чутьё не растёт ' + P.quiet + ' действий',
            sight: 'ловушки в ' + P.sightCells + ' клетках видны ' + P.sight + ' действий',
            path: 'ближайший выход наверх виден на карте до конца вылазки',
            tourniquet: 'одна рана не мешает до конца вылазки',
            blind: 'в бою: враг бьёт с помехой ' + P.blind + ' размена',
            ward: 'в бою: КД +' + P.ward + ' до конца боя',
            fire: 'в бою: ' + P.fire + 'd6 огнём сразу',
            recall: 'на поясе: при смертельном ударе выносит в Кромку с мешком; вне боя читается долго'
        }[this.effectOf(id)] || '';
    },

    // A belt slot's short line.
    label(id) {
        const P = this.params();
        return { antidote: P.antidote + ' д.', quiet: P.quiet + ' д.', sight: P.sight + ' д.', path: 'карта', tourniquet: 'рана', blind: 'помеха', ward: 'КД +' + P.ward,
            fire: P.fire + 'd6', recall: 'наверх' }[this.effectOf(id)] || '';
    },

    // The wounds a tourniquet would hold next, the worst first.
    untied(profile, boons) {
        const tied = (boons && boons.tied) || [];
        return ['body', 'head', 'legs', 'arms'].filter(z => profile.hurt && profile.hurt[z] && !tied.includes(z));
    },

    // Can it be used out of a fight now: '' — yes, else why not. sortie — null in the town.
    whyNot(profile, sortie, id) {
        const e = this.effectOf(id), b = (sortie && sortie.boons) || {};
        if (!e) return 'это не применить';
        if (this.FIGHT.includes(e)) return 'это в бою, с пояса';
        if (e === 'recall') return sortie ? '' : 'свиток читают внизу';
        if (!sortie) return 'это пьют внизу, в Хранилище';
        if (e === 'path' && b.path) return 'выход и так виден';
        if (e === 'tourniquet' && !this.untied(profile, b).length) return Object.keys(profile.hurt || {}).some(z => profile.hurt[z]) ? 'все раны уже перетянуты' : 'ран нет';
        return '';
    },

    // Used out of a fight (the scene reads the scroll of return itself): { ok, reason, text }.
    use(profile, sortie, id) {
        const why = this.whyNot(profile, sortie, id), e = this.effectOf(id), P = this.params();
        if (why || e === 'recall') return { ok: false, reason: why || 'свиток читают кольцом', text: '' };
        const b = sortie.boons || (sortie.boons = {});
        let text = this.effectWhat(id);
        if (e === 'antidote') b.antidote = Math.max(b.antidote || 0, P.antidote);
        if (e === 'quiet') b.quiet = Math.max(b.quiet || 0, P.quiet);
        if (e === 'sight') b.sight = Math.max(b.sight || 0, P.sight);
        if (e === 'path') b.path = true;
        if (e === 'tourniquet') {
            const z = this.untied(profile, b)[0];
            b.tied = (b.tied || []).concat([z]);
            text = 'рана перетянута (' + Brawl.WOUNDS[z].short + '): не мешает до конца вылазки';
        }
        return { ok: true, reason: '', text };
    },

    // --- Мартен: the scroll of return ---------------------------------------------------------------------

    recallParams() {
        const U = 'undefined';
        return {
            acts: typeof RECALL_READ_ACTS !== U ? RECALL_READ_ACTS : 3,
            sec: typeof RECALL_READ_SEC !== U ? RECALL_READ_SEC : 0.8,
            hp: typeof RECALL_HP !== U ? RECALL_HP : 1
        };
    },

    // The deadly blow: the scroll on the belt burns (taken off it). true — it was there.
    recallAtDeath(profile) {
        const k = (profile.belt || []).indexOf('recall_scroll');
        if (k < 0) return false;
        profile.belt[k] = '';
        profile.log.push('Свиток возврата сгорел от смертельного удара: Обозный двор, ' + this.recallParams().hp + ' HP, мешок при себе.');
        return true;
    },

    // A world action of the sortie: the tinctures' actions run down.
    tick(sortie) {
        const b = sortie && sortie.boons;
        if (!b) return;
        for (const k of ['antidote', 'quiet', 'sight']) if (b[k] > 0) b[k]--;
    },

    // What holds a growth of Чутьё back (Devices.hush asks first): 'quiet' (the tincture's actions), 'bread' (Карма's
    // bread, a growth each), '' — nothing.
    hush(sortie) {
        const b = sortie && sortie.boons;
        if (!b) return '';
        if (b.quiet > 0) return 'quiet';
        if (b.bread > 0) { b.bread--; return 'bread'; }
        return '';
    },

    // The boons of the sortie still in force, in words (the corner under Чутьё).
    notes(sortie) {
        const b = (sortie && sortie.boons) || {}, out = [];
        if (b.quiet > 0) out.push('тишина ещё ' + b.quiet + ' д.');
        if (b.bread > 0) out.push('хлеб держит Чутьё: ещё ' + b.bread);
        if (b.antidote > 0) out.push('противоядие ' + b.antidote + ' д.');
        if (b.sight > 0) out.push('взгляд ' + b.sight + ' д.');
        return out.join(', ');
    }
};
