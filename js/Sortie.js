// Sortie.js — the sortie and the town between them (M05 вылазка, M06 смерть, M07 Кромка; GDD
// §9.1–9.5, §11–12), pure JS: no Babylon, no DOM. Two plain-data records:
//   profile — what outlives a sortie: wallet, debt, deaths, the Moon and its layout (A/B), the map
//             of this Moon, taken reward sources, the contract, iron, the forge, the Marauder's bag,
//             whom the hero has talked to and his GEAR (M20, Inventory.js): the hands (#56: fists;
//             #58: Ждан's shovel; Radim's sword for the lit forge), the belt — slots of consumables,
//             the bag — a grid of items that do not stack (a cache's coins are a pouch, the
//             contract is the iron pack, bound);
//   sortie  — one descent: HP. Fights left by a step back wait in profile.duels.
// Money is silver; a cache is taken once per Moon — a new Moon rebuilds the Vault and its chests
// are closed again (#58); the contract crate is taken once per profile; loot needs room in the bag.
// Pouches keep their source until a live exit settles them: the debt withholding is min(debt,
// ⌊25% of the new income⌋), once per settlement. Death: +40 debt (max 120), a new Moon and the
// other layout, everything unbound in the bag goes to the Marauder (replacing an older bag), bound
// items (the iron pack) stay, the belt is lost; a live exit keeps the belt and the rest of the bag.

/** Reward sources of P0 (Материалы/04): coins (a pouch in the bag) or the contract item (the iron pack). */
const SORTIE_SOURCES = {
    cache_e: { room: 'E', coins: 20, name: 'Тайник' },
    cache_g: { room: 'G', coins: 40, name: 'Запас налётчика' },
    contract_f: { room: 'F', coins: 0, item: 'contract', name: 'Пакет железа (контракт)' },
    chest_a: { room: '', coins: 8, name: 'Сундук' },          // #59: chests in the wide corridors
    chest_b: { room: '', coins: 12, name: 'Сундук' }
};

/** Radim's gift for the lit forge (#56): the first sword, into the right hand (ItemsData.js id). */
const SORTIE_FORGE_GIFT = 'iron_sword';

/** Ждан's gift at the first talk (#58): his shovel, two-handed (ItemsData.js id), and bandages. */
const SORTIE_ZHDAN_GIFT = 'shovel';

/** @satisfies {Record<string, any>} */
const Sortie = {
    params() {
        const U = 'undefined';
        return {
            deathDebt: typeof SORTIE_DEATH_DEBT !== U ? SORTIE_DEATH_DEBT : 40,
            debtMax: typeof SORTIE_DEBT_MAX !== U ? SORTIE_DEBT_MAX : 120,
            withhold: typeof SORTIE_WITHHOLD !== U ? SORTIE_WITHHOLD : 0.25,
            contractPay: typeof SORTIE_CONTRACT_PAY !== U ? SORTIE_CONTRACT_PAY : 80,
            zhdanBandages: typeof SORTIE_ZHDAN_BANDAGES !== U ? SORTIE_ZHDAN_BANDAGES : 2,
            forgeSilver: typeof SORTIE_FORGE_SILVER !== U ? SORTIE_FORGE_SILVER : 60,
            forgeIron: typeof SORTIE_FORGE_IRON !== U ? SORTIE_FORGE_IRON : 1,
            heroHp: typeof BRAWL_HERO_HP !== U ? BRAWL_HERO_HP : 100
        };
    },

    newProfile() {
        return {
            silver: 0, debt: 0, deaths: 0,
            moon: 1, layout: 'A',
            /** @type {Record<string, any> | null} the ink map of this Moon (Explore memory) */
            map: null,
            /** @type {Record<string, boolean>} enemies beaten this Moon */
            defeated: {},
            /** @type {Record<string, any>} fights left by a step back this Moon, by room (Brawl state) */
            duels: {},
            /** What is in the hands (ItemsData.js ids): the game starts unarmed (#56). */
            hands: { r: 'fist', l: 'fist' },
            /** @type {string[]} belt slots: consumable ids, '' — empty (M20) */
            belt: new Array(Inventory.params().belt).fill(''),
            /** @type {Record<string, any>[]} the bag: item instances on the grid (M20) */
            bag: [],
            uid: 1,                            // the next item instance id
            /** @type {Record<string, boolean>} reward sources taken (caches — this Moon, the contract — for good) */
            taken: {},
            /** @type {Record<string, boolean>} the town's people the hero has talked to (a first talk gives) */
            met: {},
            restMoon: 0,                       // the Moon whose Привал is used
            contract: 'open',                  // open → carried → done
            iron: 0,
            forgeLit: false,
            depthOpen: false,
            /** @type {{ coins: number, items: Record<string, any>[], moon: number, dropped?: boolean } | null} his bag; dropped — he is beaten, what did not fit lies in G */
            marauder: null,
            settlements: 0,
            log: []
        };
    },

    // A descent: full HP (the town heals for free); the gear goes as it is (the profile's).
    begin(profile) {
        const p = this.params();
        return { hp: p.heroHp, hpMax: p.heroHp, moon: profile.moon };
    },

    // Silver in the bag's pouches, not settled yet.
    bagCoins(profile) {
        return Inventory.coins(profile);
    },

    carried(profile) {
        return profile.bag.some(x => x.id === 'iron_pack');
    },

    // What a source puts into the bag: a pouch with its coins, or the bound iron pack.
    lootItem(source) {
        const src = SORTIE_SOURCES[source];
        return src.item === 'contract' ? { id: 'iron_pack', extra: { bound: true, source } } : { id: 'silver_pouch', extra: { coins: src.coins, source } };
    },

    // A reward source in reach: { ok, reason }. A cache — once per Moon, the contract — once; the Marauder's room pays
    // only after he is beaten (the gym and the game check the enemy themselves).
    canTake(profile, source) {
        const src = SORTIE_SOURCES[source];
        if (!src) return { ok: false, reason: 'нечего брать' };
        if (profile.taken[source]) return { ok: false, reason: 'уже взято' };
        if (src.item === 'contract' && profile.contract !== 'open') return { ok: false, reason: 'пакет уже у вас' };
        if (!Inventory.spot(profile.bag, this.lootItem(source).id)) return { ok: false, reason: 'мешок полон — освободите место' };
        return { ok: true, reason: '' };
    },

    // Into the bag (the first place it fits): { source, coins, item, uid } or null.
    take(profile, source) {
        if (!this.canTake(profile, source).ok) return null;
        const src = SORTIE_SOURCES[source], loot = this.lootItem(source);
        const it = Inventory.add(profile, loot.id, loot.extra);
        if (!it) return null;
        profile.taken[source] = true;
        if (src.item === 'contract') profile.contract = 'carried';
        return { source, coins: src.coins || 0, item: src.item || '', uid: it.uid };
    },

    // Привал: once per Moon (GDD §9.2) — HP to the maximum. Гнёт is Explore's.
    canRest(profile) {
        return profile.restMoon === profile.moon ? { ok: false, reason: 'кострище этой Луны уже использовано' } : { ok: true, reason: '' };
    },

    rest(profile, sortie) {
        if (!this.canRest(profile).ok) return false;
        profile.restMoon = profile.moon;
        sortie.hp = sortie.hpMax;
        return true;
    },

    // A live exit at the entrance: the pouches and the iron pack become income, the debt takes its
    // share once, the rest goes to the wallet. The belt and the rest of the bag come home as they are.
    settle(profile, sortie) {
        const p = this.params();
        const pouches = profile.bag.filter(x => x.coins > 0), pack = this.carried(profile);
        const coins = pouches.reduce((a, x) => a + x.coins, 0);
        const contract = pack ? p.contractPay : 0;
        const income = coins + contract;
        const withheld = Math.min(profile.debt, Math.floor(income * p.withhold));
        profile.debt -= withheld;
        profile.silver += income - withheld;
        profile.settlements++;
        let iron = 0;
        if (pack) { profile.contract = 'done'; profile.iron += 1; iron = 1; }
        profile.bag = profile.bag.filter(x => !(x.coins > 0) && x.id !== 'iron_pack');
        const result = { coins, contract, income, withheld, paid: income - withheld, iron, sources: pouches.map(x => x.source), belt: Inventory.beltCount(profile.belt) };
        profile.log.push('Выход: доход ' + income + ', удержано ' + withheld + ', вам ' + (income - withheld) + '.');
        return result;
    },

    // Death, one atomic result (GDD §9.3): +40 debt (max 120), a new Moon and the other layout with
    // its map hidden, fresh encounters and campfire and closed chests (#58); everything unbound in
    // the bag goes to the Marauder (a new bag replaces an old one; an empty bag creates no Marauder
    // but the old bag is still lost); the iron pack is bound and stays, its crate stays taken; the
    // belt is lost; the hands keep what they hold.
    die(profile, sortie) {
        const p = this.params();
        const debtBefore = profile.debt;
        profile.debt = Math.min(p.debtMax, profile.debt + p.deathDebt);
        profile.deaths++;
        profile.moon++;
        profile.layout = profile.layout === 'A' ? 'B' : 'A';
        profile.map = null;
        profile.defeated = {};
        profile.duels = {};
        for (const id of Object.keys(profile.taken)) if (!(SORTIE_SOURCES[id] && SORTIE_SOURCES[id].item)) delete profile.taken[id];
        const gone = profile.bag.filter(x => !x.bound), coins = gone.reduce((a, x) => a + (x.coins || 0), 0);
        const lostOld = profile.marauder ? profile.marauder.coins : 0;
        profile.marauder = gone.length ? { coins, items: gone.map(x => Object.assign({}, x)), moon: profile.moon } : null;
        profile.bag = profile.bag.filter(x => x.bound);
        const beltLost = Inventory.beltCount(profile.belt);
        profile.belt = profile.belt.map(() => '');
        profile.log.push('Гибель: долг ' + debtBefore + ' → ' + profile.debt + ', Луна ' + profile.moon + ', планировка ' + profile.layout + '.');
        return { debtAdded: profile.debt - debtBefore, debt: profile.debt, moon: profile.moon, layout: profile.layout,
            bagCoins: coins, marauder: !!profile.marauder, lostOld, beltLost, items: gone.length };
    },

    // Ждан sells consumables (#56): onto a free belt slot, else into the bag (M20).
    canBuy(profile, item) {
        if (!(item.heal > 0)) return { ok: false, reason: 'это не снадобье' };
        if (profile.silver < (item.price || 0)) return { ok: false, reason: 'нужно ' + item.price + ' серебра' };
        if (profile.belt.indexOf('') < 0 && !Inventory.spot(profile.bag, item.id)) return { ok: false, reason: 'пояс и мешок полны' };
        return { ok: true, reason: '' };
    },

    // Returns where it went: 'belt' | 'bag' | '' (not bought).
    buy(profile, item) {
        if (!this.canBuy(profile, item).ok) return '';
        const r = Inventory.give(profile, item.id);
        if (!r.ok) return '';
        profile.silver -= item.price || 0;
        return r.where;
    },

    // Ждан's first talk (#58): his shovel (into the hands if they are empty, else into the bag) and
    // bandages (the belt, else the bag), once. Returns what was given, or null.
    zhdanGift(profile) {
        if (profile.met.zhdan) return null;
        const p = this.params();
        profile.met.zhdan = true;
        const shovel = Inventory.give(profile, SORTIE_ZHDAN_GIFT);
        let bandages = 0;
        for (let k = 0; k < p.zhdanBandages; k++) if (Inventory.give(profile, 'bandage').ok) bandages++;
        profile.log.push('Ждан дал лопату и бинты.');
        return { hands: shovel.where === 'hands' ? SORTIE_ZHDAN_GIFT : '', bag: shovel.where === 'bag' ? SORTIE_ZHDAN_GIFT : '', bandages };
    },

    // The Marauder is beaten: his bag comes back into yours — what fits; pouches stay unsettled
    // (income at the next live exit; death does not cancel the withholding). What does not fit lies
    // in his room as a sack (dropped) until there is room. Returns { coins, placed, left }.
    recoverBag(profile) {
        const m = profile.marauder;
        if (!m) return { coins: 0, placed: 0, left: 0 };
        const left = [];
        let coins = 0, placed = 0;
        for (const x of m.items) {
            const it = Inventory.add(profile, x.id, { coins: x.coins, source: x.source });
            if (it) { placed++; coins += x.coins || 0; } else left.push(x);
        }
        profile.marauder = left.length ? { coins: left.reduce((a, x) => a + (x.coins || 0), 0), items: left, moon: m.moon, dropped: true } : null;
        return { coins, placed, left: left.length };
    },

    // «Первый огонь» at Radim's forge: 60 silver + 1 iron pack, once; Radim gives his first sword.
    canBuildForge(profile) {
        const p = this.params();
        if (profile.forgeLit) return { ok: false, reason: 'горн уже горит' };
        if (profile.iron < p.forgeIron) return { ok: false, reason: 'нужен пакет железа' };
        if (profile.silver < p.forgeSilver) return { ok: false, reason: 'нужно ' + p.forgeSilver + ' серебра' };
        return { ok: true, reason: '' };
    },

    buildForge(profile) {
        if (!this.canBuildForge(profile).ok) return false;
        const p = this.params();
        profile.silver -= p.forgeSilver;
        profile.iron -= p.forgeIron;
        profile.forgeLit = true;
        // the sword goes into the right hand, what was there — into the bag; no room — the sword into the bag
        const r = Inventory.give(profile, SORTIE_FORGE_GIFT, true);
        profile.log.push('Горн Радима горит. Радим отдал меч' + (r.where === 'hands' ? '.' : r.where === 'bag' ? ' — в мешке.' : ', но его некуда взять.'));
        return true;
    },

    // Manual repayment in the Crypt — only after the first forge (GDD §9.4).
    canRepay(profile, amount) {
        if (!profile.forgeLit) return { ok: false, reason: 'Сначала исполним заказ Радима' };
        if (profile.debt <= 0) return { ok: false, reason: 'долга нет' };
        if (amount <= 0 || amount > profile.silver) return { ok: false, reason: 'не хватает серебра' };
        return { ok: true, reason: '' };
    },

    repay(profile, amount) {
        const a = Math.min(amount, profile.debt, profile.silver);
        if (!this.canRepay(profile, a).ok) return 0;
        profile.silver -= a;
        profile.debt -= a;
        return a;
    }
};
