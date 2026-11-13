// Sortie.js — the sortie and the town between them (M05 вылазка, M06 смерть, M07 Кромка; GDD
// §9.1–9.5, §11–12), pure JS: no Babylon, no DOM. Two plain-data records:
//   profile — what outlives a sortie: wallet, debt, deaths, the Moon and its layout (A/B), the map
//             of this Moon, taken reward sources, the contract, iron, the forge, the Marauder's bag;
//   sortie  — one descent: HP/Стойкость, potions, the bag (coins with their source), the contract
//             item if carried, resumable duels.
// Money is silver; a reward source is taken ONCE per profile (P0 rewards are finite). Coins keep
// their source until a live exit settles them: the debt withholding is min(debt, ⌊25% of the new
// income⌋), once per settlement. Death: +40 debt (max 120), a new Moon and the other layout, the
// bag goes to the Marauder (replacing an older bag), bound items (the contract) stay.

/** Reward sources of P0 (Материалы/04): coins or the contract item. */
const SORTIE_SOURCES = {
    cache_e: { room: 'E', coins: 20, name: 'Тайник' },
    cache_g: { room: 'G', coins: 40, name: 'Запас налётчика' },
    contract_f: { room: 'F', coins: 0, item: 'contract', name: 'Пакет железа (контракт)' }
};

/** @satisfies {Record<string, any>} */
const Sortie = {
    params() {
        const U = 'undefined';
        return {
            deathDebt: typeof SORTIE_DEATH_DEBT !== U ? SORTIE_DEATH_DEBT : 40,
            debtMax: typeof SORTIE_DEBT_MAX !== U ? SORTIE_DEBT_MAX : 120,
            withhold: typeof SORTIE_WITHHOLD !== U ? SORTIE_WITHHOLD : 0.25,
            contractPay: typeof SORTIE_CONTRACT_PAY !== U ? SORTIE_CONTRACT_PAY : 80,
            potions: typeof DUEL_POTIONS !== U ? DUEL_POTIONS : 2,
            forgeSilver: typeof SORTIE_FORGE_SILVER !== U ? SORTIE_FORGE_SILVER : 60,
            forgeIron: typeof SORTIE_FORGE_IRON !== U ? SORTIE_FORGE_IRON : 1,
            heroHp: typeof DUEL_HERO_HP !== U ? DUEL_HERO_HP : 100,
            heroPosture: typeof DUEL_HERO_POSTURE !== U ? DUEL_HERO_POSTURE : 50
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
            /** @type {Record<string, any>} duels left by a retreat this Moon, by room */
            duels: {},
            /** @type {Record<string, boolean>} reward sources taken (never again) */
            taken: {},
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

    // A descent: full HP and Стойкость (the town heals for free), 2 fresh potions (GDD §9.4).
    begin(profile) {
        const p = this.params();
        return {
            hp: p.heroHp, hpMax: p.heroHp, posture: p.heroPosture, postureMax: p.heroPosture,
            potions: p.potions,
            /** @type {number[]} */
            courses: [],
            /** @type {{ source: string, coins: number }[]} coins with their source, not settled yet */
            bag: [],
            contract: profile.contract === 'carried',
            moon: profile.moon
        };
    },

    bagCoins(sortie) {
        return sortie.bag.reduce((a, e) => a + e.coins, 0);
    },

    // A reward source in reach: { ok, reason }. Taken once per profile; the Marauder's room pays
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

    // Привал: once per Moon (GDD §9.2) — HP and Стойкость to the maximum. Гнёт is Explore's.
    canRest(profile) {
        return profile.restMoon === profile.moon ? { ok: false, reason: 'кострище этой Луны уже использовано' } : { ok: true, reason: '' };
    },

    rest(profile, sortie) {
        if (!this.canRest(profile).ok) return false;
        profile.restMoon = profile.moon;
        sortie.hp = sortie.hpMax;
        sortie.posture = sortie.postureMax;
        return true;
    },

    // A live exit at the entrance: the bag and the contract become income, the debt takes its share
    // once, the rest goes to the wallet. Potions left are handed back (not kept).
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
        const result = { coins, contract, income, withheld, paid: income - withheld, iron, sources: sortie.bag.map(e => e.source) };
        sortie.bag = [];
        profile.log.push('Выход: доход ' + income + ', удержано ' + withheld + ', вам ' + (income - withheld) + '.');
        return result;
    },

    // Death, one atomic result (GDD §9.3): +40 debt (max 120), a new Moon and the other layout with
    // its map hidden and fresh encounters and campfire; the bag goes to the Marauder (a new bag
    // replaces an old one; an empty bag creates no Marauder but the old bag is still lost); the
    // contract item is bound and stays; taken sources stay taken.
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
        const coins = this.bagCoins(sortie);
        const lostOld = profile.marauder ? profile.marauder.coins : 0;
        profile.marauder = coins > 0 ? { coins, entries: sortie.bag.slice(), moon: profile.moon } : null;
        sortie.bag = [];
        profile.log.push('Гибель: долг ' + debtBefore + ' → ' + profile.debt + ', Луна ' + profile.moon + ', планировка ' + profile.layout + '.');
        return { debtAdded: profile.debt - debtBefore, debt: profile.debt, moon: profile.moon, layout: profile.layout,
            bagCoins: coins, marauder: !!profile.marauder, lostOld };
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

    // «Первый огонь» at Radim's forge: 60 silver + 1 iron pack, once.
    canBuildForge(profile) {
        const p = this.params();
        if (profile.forgeLit) return { ok: false, reason: 'горн уже горит' };
        if (profile.iron < p.forgeIron) return { ok: false, reason: 'нужен пакет железа — контракт в складе' };
        if (profile.silver < p.forgeSilver) return { ok: false, reason: 'нужно ' + p.forgeSilver + ' серебра' };
        return { ok: true, reason: '' };
    },

    buildForge(profile) {
        if (!this.canBuildForge(profile).ok) return false;
        const p = this.params();
        profile.silver -= p.forgeSilver;
        profile.iron -= p.forgeIron;
        profile.forgeLit = true;
        profile.log.push('Горн Радима горит.');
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
