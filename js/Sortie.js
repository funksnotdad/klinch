// Sortie.js — the sortie and the town between them (M05 вылазка, M06 смерть, M07 Кромка; GDD
// §9.1–9.5, §11–12), pure JS: no Babylon, no DOM. Two plain-data records:
//   profile — what outlives a sortie: wallet, debt, deaths, the Moon and its layout (A/B), the map
//             of this Moon, taken reward sources, the contract, iron, the forge, the Marauder's bag,
//             the hands (#56: fists; #58: Ждан's shovel from the first talk; Radim's sword for the
//             lit forge), the belt (bandages and draughts bought from Ждан), whom he has talked to;
//   sortie  — one descent: HP, the belt it took, the bag (coins with their source), the contract
//             item if carried. Fights left by a step back wait in profile.duels.
// Money is silver; a cache is taken once per Moon — a new Moon rebuilds the Vault and its chests
// are closed again (#58); the contract crate is taken once per profile. Coins keep
// their source until a live exit settles them: the debt withholding is min(debt, ⌊25% of the new
// income⌋), once per settlement. Death: +40 debt (max 120), a new Moon and the other layout, the
// bag goes to the Marauder (replacing an older bag), bound items (the contract) stay, the belt is
// lost; a live exit brings what is left of the belt back.

/** Reward sources of P0 (Материалы/04): coins or the contract item. */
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
            beltMax: typeof SORTIE_BELT_MAX !== U ? SORTIE_BELT_MAX : 3,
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
            /** @type {Record<string, number>} consumable id → how many are bought and not used */
            belt: {},
            /** @type {Record<string, boolean>} reward sources taken (caches — this Moon, the contract — for good) */
            taken: {},
            /** @type {Record<string, boolean>} the town's people the hero has talked to (a first talk gives) */
            met: {},
            restMoon: 0,                       // the Moon whose Привал is used
            contract: 'open',                  // open → carried → done
            iron: 0,
            forgeLit: false,
            depthOpen: false,
            /** @type {{ coins: number, entries: { source: string, coins: number }[], moon: number } | null} */
            marauder: null,
            settlements: 0,
            log: []
        };
    },

    // A descent: full HP (the town heals for free) and the bought belt (#56).
    begin(profile) {
        const p = this.params();
        return {
            hp: p.heroHp, hpMax: p.heroHp,
            /** @type {Record<string, number>} the belt this descent took (it spends from here) */
            belt: Object.assign({}, profile.belt),
            /** @type {{ source: string, coins: number }[]} coins with their source, not settled yet */
            bag: [],
            contract: profile.contract === 'carried',
            moon: profile.moon
        };
    },

    bagCoins(sortie) {
        return sortie.bag.reduce((a, e) => a + e.coins, 0);
    },

    // A reward source in reach: { ok, reason }. A cache — once per Moon, the contract — once; the Marauder's room pays
    // only after he is beaten (the gym and the game check the enemy themselves).
    canTake(profile, source) {
        const src = SORTIE_SOURCES[source];
        if (!src) return { ok: false, reason: 'нечего брать' };
        if (profile.taken[source]) return { ok: false, reason: 'уже взято' };
        if (src.item === 'contract' && profile.contract !== 'open') return { ok: false, reason: 'пакет уже у вас' };
        return { ok: true, reason: '' };
    },

    take(profile, sortie, source) {
        if (!this.canTake(profile, source).ok) return null;
        const src = SORTIE_SOURCES[source];
        profile.taken[source] = true;
        if (src.item === 'contract') {
            profile.contract = 'carried';
            sortie.contract = true;
            return { source, coins: 0, item: 'contract' };
        }
        sortie.bag.push({ source, coins: src.coins });
        return { source, coins: src.coins };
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

    // A live exit at the entrance: the bag and the contract become income, the debt takes its share
    // once, the rest goes to the wallet. What is left of the belt comes back home.
    settle(profile, sortie) {
        const p = this.params();
        const coins = this.bagCoins(sortie);
        const contract = sortie.contract ? p.contractPay : 0;
        const income = coins + contract;
        const withheld = Math.min(profile.debt, Math.floor(income * p.withhold));
        profile.debt -= withheld;
        profile.silver += income - withheld;
        profile.settlements++;
        let iron = 0;
        if (sortie.contract) { profile.contract = 'done'; profile.iron += 1; iron = 1; sortie.contract = false; }
        profile.belt = Object.assign({}, sortie.belt);
        const result = { coins, contract, income, withheld, paid: income - withheld, iron, sources: sortie.bag.map(e => e.source), belt: this.beltCount(profile.belt) };
        sortie.bag = [];
        profile.log.push('Выход: доход ' + income + ', удержано ' + withheld + ', вам ' + (income - withheld) + '.');
        return result;
    },

    // Death, one atomic result (GDD §9.3): +40 debt (max 120), a new Moon and the other layout with
    // its map hidden, fresh encounters and campfire and closed chests (#58); the bag goes to the
    // Marauder (a new bag replaces an old one; an empty bag creates no Marauder but the old bag is
    // still lost); the contract item is bound and stays, its crate stays taken; the belt is lost.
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
        const coins = this.bagCoins(sortie);
        const lostOld = profile.marauder ? profile.marauder.coins : 0;
        profile.marauder = coins > 0 ? { coins, entries: sortie.bag.slice(), moon: profile.moon } : null;
        sortie.bag = [];
        const beltLost = this.beltCount(sortie.belt);
        sortie.belt = {};
        profile.belt = {};
        profile.log.push('Гибель: долг ' + debtBefore + ' → ' + profile.debt + ', Луна ' + profile.moon + ', планировка ' + profile.layout + '.');
        return { debtAdded: profile.debt - debtBefore, debt: profile.debt, moon: profile.moon, layout: profile.layout,
            bagCoins: coins, marauder: !!profile.marauder, lostOld, beltLost };
    },

    beltCount(belt) {
        return Object.values(belt || {}).reduce((a, n) => a + n, 0);
    },

    // Ждан sells the belt (#56): item — an ItemsData record with a price; up to beltMax of a kind.
    canBuy(profile, item) {
        const p = this.params(), have = profile.belt[item.id] || 0;
        if (!(item.heal > 0)) return { ok: false, reason: 'это не снадобье' };
        if (have >= p.beltMax) return { ok: false, reason: 'на поясе места нет' };
        if (profile.silver < (item.price || 0)) return { ok: false, reason: 'нужно ' + item.price + ' серебра' };
        return { ok: true, reason: '' };
    },

    buy(profile, item) {
        if (!this.canBuy(profile, item).ok) return false;
        profile.silver -= item.price || 0;
        profile.belt[item.id] = (profile.belt[item.id] || 0) + 1;
        return true;
    },

    // Ждан's first talk (#58): his shovel into both hands (only if they are empty) and bandages on
    // the belt (up to beltMax), once. Returns what was given, or null.
    zhdanGift(profile) {
        if (profile.met.zhdan) return null;
        const p = this.params(), had = profile.belt.bandage || 0;
        profile.met.zhdan = true;
        const shovel = profile.hands.r === 'fist' && profile.hands.l === 'fist';
        if (shovel) profile.hands = { r: SORTIE_ZHDAN_GIFT, l: SORTIE_ZHDAN_GIFT };
        profile.belt.bandage = Math.min(p.beltMax, had + p.zhdanBandages);
        profile.log.push('Ждан дал лопату и бинты.');
        return { hands: shovel ? SORTIE_ZHDAN_GIFT : '', bandages: profile.belt.bandage - had };
    },

    // The Marauder is beaten: exactly the saved bag comes back, unsettled — it counts as income at
    // the next live exit (death does not cancel the withholding). One transaction.
    recoverBag(profile, sortie) {
        const m = profile.marauder;
        if (!m) return 0;
        for (const e of m.entries) sortie.bag.push({ source: e.source, coins: e.coins });
        profile.marauder = null;
        return m.coins;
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
        profile.hands = { r: SORTIE_FORGE_GIFT, l: 'fist' };
        profile.log.push('Горн Радима горит. Радим отдал меч.');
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
