// Sortie.js — the sortie and the town between them (M05 вылазка, M06 смерть, M07 Кромка; GDD
// §9.1–9.5, §11–12), pure JS: no Babylon, no DOM. Two plain-data records:
//   profile — what outlives a sortie: wallet, debt, deaths, the Moon and its layout (A/B), the map
//             of this Moon, the CONTAINERS opened this Moon (#61), the contract, iron, the forge, the
//             Shade's bag, whom the hero has talked to and his GEAR (M20, Inventory.js): the hands,
//             the belt — slots of consumables, the bag — a grid of items that do not stack (a cache's
//             coins are a pouch, the contract is the iron pack, bound);
//   sortie  — one descent: HP. Fights left by a step back wait in profile.duels.
// Money is silver in PURSES (#63, as gold in Dark and Darker): no wallet apart from them — what the
// bag and the stash hold is what the hero has; the town takes payment from the bag, then the stash.
// A container (a chest, a crate, a sack) opens into its own grid next to the bag
// (#61): its things are taken, and the hero may leave his own there — it all stays until a new Moon
// rebuilds the Vault and closes the chests again (#58); the contract crate holds its pack once per
// profile. Rewards and gifts go into the bag (#61) — the hero decides what to put on. Pouches keep
// their source until a live exit settles them: the debt withholding is min(debt, ⌊25% of the new
// income⌋), once per settlement. Death: +40 debt (max 120), a new Moon and the other layout,
// everything unbound in the bag goes to the Shade (replacing an older bag), bound items (the
// iron pack) stay, the belt is lost; a live exit keeps the belt and the rest of the bag. The town's
// STASH «Кладовая» (#62) keeps whatever is left in it; only the Seal reaches it at a death, writing the
// debt off it (2026-11-22; what it cannot cover stays debt, the Moon's cycle counts the deaths). A bandage or a
// draught may be used outside a fight too (useItem). 2026-11-25 (the author's list, 23): nothing heals by
// itself — the hero's HP outlives the sortie (profile.hp), the town does not heal for free: a remedy, or a bed
// for the night at the tavern (sleep: full HP, a new Moon and the other layout; with a debt on him — one more step
// of the Seal's cycle, as a death is). In the Vault — a campfire (Fires.js).

/** Containers (Материалы/04; #81 tier 1 — the district's cellars): what lies in each and its grid
 *  (w × h cells); room — where it stands on tier 1 (LevelsTier1.js). */
const SORTIE_SOURCES = {
    cache_e: { room: 'E', name: 'Сундук трактира', look: 'chest', w: 6, h: 4, items: [{ id: 'silver_pouch', coins: 20 }, { id: 'bandage' }] },
    cache_g: { room: 'G', name: 'Логово Шныря', look: 'sack', w: 4, h: 3, boss: 'axe', items: [{ id: 'silver_pouch', coins: 40 }] },   // the Shade's: his axe
    contract_f: { room: 'F', name: 'Ящик с контрактом', look: 'crate', w: 4, h: 4, item: 'contract', items: [{ id: 'iron_pack', bound: true }] },
    chest_a: { room: 'W', name: 'Сундук караулки', look: 'chest', w: 6, h: 4, items: [{ id: 'silver_pouch', coins: 8 }] },
    chest_b: { room: 'TN', name: 'Сундук скорняка', look: 'chest', w: 6, h: 4, items: [{ id: 'silver_pouch', coins: 12 }, { id: 'draught' }] },
    chest_c: { room: 'N6', name: 'Сундук над обрывом', look: 'chest', w: 6, h: 4, items: [{ id: 'silver_pouch', coins: 10 }] },
    chest_d: { room: 'BK', name: 'Ларь пекаря', look: 'chest', w: 6, h: 4, items: [{ id: 'silver_pouch', coins: 6 }, { id: 'bandage' }] },
    chest_e: { room: 'HL', name: 'Ящик ратуши', look: 'chest', w: 6, h: 4, items: [{ id: 'silver_pouch', coins: 25 }] },
    chest_f: { room: 'VD', name: 'Сундук Веды', look: 'chest', w: 6, h: 4, items: [{ id: 'bandage' }, { id: 'draught' }] },
    chest_g: { room: 'K3', name: 'Ларь', look: 'chest', w: 6, h: 4, items: [{ id: 'silver_pouch', coins: 7 }] },
    chest_h: { room: 'T1', name: 'Сундук', look: 'chest', w: 6, h: 4, items: [{ id: 'silver_pouch', coins: 9 }] },
    chest_i: { room: 'U2', name: 'Сундук', look: 'chest', w: 6, h: 4, items: [{ id: 'silver_pouch', coins: 8 }] },
    chest_j: { room: 'C', name: 'Ящик с ломом', look: 'chest', w: 6, h: 4, boss: 'knife', items: [{ id: 'silver_pouch', coins: 5 }] },   // scrap: a knife, often
    chest_k: { room: 'GT', name: 'Сундук воротной башни', look: 'chest', w: 6, h: 4, items: [{ id: 'silver_pouch', coins: 10 }] },
    chest_l: { room: 'V3', name: 'Ларь', look: 'chest', w: 6, h: 4, items: [{ id: 'silver_pouch', coins: 8 }, { id: 'bandage' }] },
    chest_m: { room: 'X1', name: 'Сундук', look: 'chest', w: 6, h: 4, items: [{ id: 'silver_pouch', coins: 6 }] },
    chest_n: { room: 'Y3', name: 'Сундук с бельём', look: 'chest', w: 6, h: 4, items: [{ id: 'silver_pouch', coins: 9 }] },
    chest_o: { room: 'YD', name: 'Сундук постоялого двора', look: 'chest', w: 6, h: 4, items: [{ id: 'silver_pouch', coins: 15 }] },
    // behind secret masonry (#81): worth the look at a wall
    chest_p: { room: 'SN1', name: 'Тайник контрабандиста', look: 'chest', w: 6, h: 4, items: [{ id: 'silver_pouch', coins: 18 }, { id: 'draught' }] },
    chest_q: { room: 'SN2', name: 'Замурованный сундук', look: 'chest', w: 6, h: 4, boss: 'old_sword2h', items: [{ id: 'silver_pouch', coins: 14 }] },
    chest_r: { room: 'SN3', name: 'Ящик обходчика', look: 'chest', w: 6, h: 4, items: [{ id: 'silver_pouch', coins: 10 }, { id: 'bandage' }, { id: 'bandage' }] },
    // the lower drains (2026-11-25, LevelsTier1Low.js)
    low_seen: { room: 'QH', name: 'Сундук у воды', look: 'chest', w: 6, h: 4, items: [{ id: 'silver_pouch', coins: 14 }, { id: 'bandage' }] },
    low_island: { room: 'QH', name: 'Сундук на островке', look: 'chest', w: 6, h: 4, items: [{ id: 'silver_pouch', coins: 22 }, { id: 'draught' }] },
    low_flood: { room: 'QV', name: 'Сундук из воды', look: 'chest', w: 6, h: 4, boss: 'mace', items: [{ id: 'silver_pouch', coins: 16 }] },
    low_crypt: { room: 'QK', name: 'Ларь костницы', look: 'chest', w: 6, h: 4, items: [{ id: 'silver_pouch', coins: 18 }, { id: 'bandage' }] },
    low_den: { room: 'QD', name: 'Мешок беглых', look: 'sack', w: 4, h: 3, items: [{ id: 'silver_pouch', coins: 9 }, { id: 'bandage' }] },
    // 2026-12-02 what the water hid: on the dry bottom of the pool
    low_pool: { room: 'QW', name: 'Сундук со дна', look: 'chest', w: 6, h: 4, items: [{ id: 'silver_pouch', coins: 26 }, { id: 'bandage' }, { id: 'draught' }] }
};

// #82 the deep tiers' containers (generated with their levels, LevelsDeep.js)
if (typeof SORTIE_DEEP_SOURCES !== 'undefined') Object.assign(SORTIE_SOURCES, SORTIE_DEEP_SOURCES);

/** #82 what each tier eats (Lore khranilishche.md): the line under its card. @type {Record<number, string>} */
const TIER_EATEN = { 1: 'здесь съедены вещи', 2: 'здесь съедены тела', 3: 'здесь съедена память', 4: 'здесь съедены имена', 5: 'здесь не едят: остаётся вина' };

/** Merchants of the town (#65): what each sells (ItemsData ids, any number) and which categories he buys;
 *  open(p) — the shop works now (Radim's — once the forge is lit). 2026-11-25 pool — a shelf instead of the whole
 *  stock: every Moon SORTIE_SHOP_PICKS things out of those categories, by the Moon's dice, one of each (stock). */
const SORTIE_SHOPS = {
    radim: { name: 'Кузня Радима', sells: [], pool: ['weapon', 'shield'], buys: ['weapon', 'shield'],
        open: (p) => p.forgeLit, closed: 'горн холодный — кузня не работает' },
    // 2026-11-26 the author: Ждан sells the lockpicks; the bandages and draughts are Веда's (Ждан gives some at the first talk only)
    // 2026-11-26 (list 37) limits — how many a Moon; dead — Ждан's thing off a dead man some Moons (Trade.deadThing)
    zhdan: { name: 'Лавка Ждана', sells: ['lockpick'], limits: { lockpick: 4 }, dead: true, buys: ['tool'], open: () => true, closed: '' },
    // 2026-11-28 (decision 128) her tinctures, the tourniquet, the powder and two scrolls: a few of each a Moon
    veda: { name: 'Склянки Веды', sells: ['bandage', 'draught', 'antidote', 'quiet_tincture', 'sight_tincture', 'path_tincture', 'tourniquet', 'blind_powder', 'ward_scroll', 'fire_scroll'],
        limits: { bandage: 5, draught: 2, antidote: 2, quiet_tincture: 1, sight_tincture: 2, path_tincture: 1, tourniquet: 2, blind_powder: 2, ward_scroll: 1, fire_scroll: 1 },
        buys: ['consumable', 'ingredient'], open: () => true, closed: '' },
    // 2026-11-26 (list 36, 40, 41) Каспар, the go-between: takes anything a little cheaper (Trade.rate), sells rumours and insurance
    kaspar: { name: 'Торговый дом Каспара', sells: [], broker: true, buys: [], open: () => true, closed: '' },
    // 2026-11-28 (decision 128) Мартен Фосс at the Обозный двор: the scroll of return, one a Moon; firm — his price and his
    // limit do not move with the hero's trust
    marten: { name: 'Обоз Мартена', sells: ['recall_scroll'], limits: { recall_scroll: 1 }, firm: true, buys: [], open: () => true, closed: '' }
};

/** What a chest may rarely hold (#56): the base weapons and shields. */
// PT 2026-11-20: the D&D 5 weapons too, now and then
const SORTIE_RARE_POOL = ['knife', 'iron_sword', 'axe', 'shield', 'old_sword2h', 'axe2h', 'club', 'mace', 'spear', 'handaxe', 'shortsword', 'scimitar', 'quarterstaff', 'warhammer', 'flail', 'morningstar', 'war_pick', 'rapier', 'halberd', 'glaive', 'maul', 'greatclub', 'trident', 'whip', 'sickle', 'javelin', 'light_hammer', 'pike', 'lance'];

/** 2026-11-25 how often a chest's armour is light, middling or heavy (ac 1, 2, 3 and more), by tier. @type {Record<number, number[]>} */
const SORTIE_ARMOR_WEIGHTS = { 1: [6, 2.5, 0.6], 2: [5, 3, 1], 3: [4, 3, 1.5], 4: [3, 3, 2], 5: [2, 3, 3] };

/** 2026-11-28 stairs barred from below: tier -> { stairs room: { by: the enemy whose body carries the key, what: the
 *  key's words } } (Sortie.barred). Tier I: the drain "Водосброс в глубину", the key on пекарь Тибо (the author).
 *  2026-12-02 (the author's list 4) the drain is the hatch at the bottom of the pool under the square (QW,
 *  LevelsTier1Low.js), the tier's only way down. was: the room it took over from (an old save's key and lock count);
 *  drains: the gate whose water goes into the hatch once it is open (Sortie.drained).
 *  @type {Record<number, Record<string, { by: string, what: string, was?: string, drains?: string }>>} */
const SORTIE_BARRED_STAIRS = { 1: { QW: { by: 'tibo', what: 'решётку люка на дне Отстойного зала', was: 'H2', drains: 't1lowS' } } };

/** PT 2026-11-20: a beaten enemy's body is searched like a chest — what each carries: silver
 *  [min, max] and items with their chance. @type {Record<string, { coins: number[], extra?: [string, number][] }>} */
const SORTIE_BODY_LOOT = {
    // 2026-11-26 (list 42) a name tag on the dead of tiers I-II (Ждан's chain), the root a Гнилец chews (Веда's)
    shnyr: { coins: [2, 6], extra: [['bandage', 0.15], ['name_tag', 0.25]] },
    rotter: { coins: [3, 8], extra: [['bandage', 0.25], ['rot_root', 0.5], ['name_tag', 0.2]] },
    warden: { coins: [5, 12], extra: [['bandage', 0.2], ['kettle_hat', 0.05], ['mail', 0.03], ['name_tag', 0.3]] },
    chained: { coins: [4, 10], extra: [['name_tag', 0.25]] },
    faceless: { coins: [3, 9], extra: [['draught', 0.1]] },
    drowned: { coins: [4, 10], extra: [['bandage', 0.2]] },
    communicant: { coins: [3, 8], extra: [['draught', 0.15], ['name_tag', 0.2]] },
    scribe: { coins: [8, 16] },
    executioner: { coins: [10, 20], extra: [['draught', 0.3], ['great_helm', 0.05], ['cuirass', 0.03]] },
    gatekeeper: { coins: [15, 30], extra: [['draught', 0.5]] },
    renye: { coins: [15, 30], extra: [['draught', 0.5]] },
    collector: { coins: [25, 45] },
    judge: { coins: [20, 40], extra: [['draught', 0.5]] }
};

/** The Shade's sack, when he is beaten: your bag's things lie in it (6 wide, as tall as needed). */
const SORTIE_SACK = { name: 'Мешок Тени', look: 'sack', w: 6, h: 7 };

/** Radim's reward for the lit forge (#56): his first sword — into the bag (#61). */
const SORTIE_FORGE_GIFT = 'iron_sword';

/** Ждан's gift at the first talk (#58): his shovel (two-handed) and bandages — into the bag (#61). */
const SORTIE_ZHDAN_GIFT = 'shovel';

/** @satisfies {Record<string, any>} */
const Sortie = {
    params() {
        const U = 'undefined';
        return {
            deathDebt: typeof SORTIE_DEATH_DEBT !== U ? SORTIE_DEATH_DEBT : 40,
            debtMax: typeof SORTIE_DEBT_MAX !== U ? SORTIE_DEBT_MAX : 120,
            sealCycle: typeof SORTIE_SEAL_CYCLE !== U ? SORTIE_SEAL_CYCLE : 4,
            withhold: typeof SORTIE_WITHHOLD !== U ? SORTIE_WITHHOLD : 0.25,
            bedPrice: typeof SORTIE_BED_PRICE !== U ? SORTIE_BED_PRICE : 8,
            contractPay: typeof SORTIE_CONTRACT_PAY !== U ? SORTIE_CONTRACT_PAY : 80,
            zhdanBandages: typeof SORTIE_ZHDAN_BANDAGES !== U ? SORTIE_ZHDAN_BANDAGES : 2,
            forgeSilver: typeof SORTIE_FORGE_SILVER !== U ? SORTIE_FORGE_SILVER : 60,
            forgeIron: typeof SORTIE_FORGE_IRON !== U ? SORTIE_FORGE_IRON : 1,
            // PT 2026-11-20: under the D&D rules of the fight the hero has its hit points
            heroHp: typeof BRAWL_DND !== U && BRAWL_DND ? (typeof BRAWL_DND_HERO_HP !== U ? BRAWL_DND_HERO_HP : 30) : typeof BRAWL_HERO_HP !== U ? BRAWL_HERO_HP : 100,
            // #82 the endings (Lore arc-klyuchnik): break the Seal — the three Keys, Echo ≥ endEcho and
            // Silence ≤ endSilenceMax; open the Vault — Silence ≥ openSilence; accept — always
            endEcho: typeof SORTIE_END_ECHO !== U ? SORTIE_END_ECHO : 20,
            endSilenceMax: typeof SORTIE_END_SILENCE_MAX !== U ? SORTIE_END_SILENCE_MAX : 1,
            openSilence: typeof SORTIE_OPEN_SILENCE !== U ? SORTIE_OPEN_SILENCE : 3,
            fullEcho: typeof SORTIE_FULL_ECHO !== U ? SORTIE_FULL_ECHO : 12
        };
    },

    newProfile() {
        return {
            debt: 0, deaths: 0,
            /** @type {any[]} 2026-12-02 the Chronicle's entries (Chronicle.js): saved with the profile, the last CHRONICLE_MAX */
            chronicle: [],
            cycle: 0,                          // the Moons in a row the debt outlived: deaths and nights (the cycle's end — the game's)
            /** @type {number | null} HP between the sorties; null — full (a death returns him whole) */
            hp: null,
            /** @type {Record<string, number>} the campfires of this Moon the hero has sat by: HP left in each (Fires.js) */
            fires: {},
            /** @type {Record<string, string>} the traps of this Moon that went off or were made safe: 'sprung' | 'off' (Traps.js) */
            traps: {},
            /** @type {Record<string, number>} HP the walkers of this Moon have lost to traps before a fight (Traps.snare) */
            wounds: {},
            /** @type {Record<string, number>} 2026-11-26 the hero's own wounds by zone (Brawl.wound): till Веда sews them up */
            hurt: {},
            fed: 0,                            // 2026-11-26 HP over the maximum the next sortie, for a meal at Карма's (eat)
            /** @type {{ dish: string, drink: string }} 2026-11-28 Карма's dish and drink for the next sortie (Goods.js) */
            meal: { dish: '', drink: '' },
            /** @type {string[]} 2026-11-28 the weapons Радим sharpened, till the next sortie ends (Goods.js) */
            honed: [],
            /** @type {Record<string, string>} the armour he fitted: place -> the piece */
            fitted: {},
            /** @type {Record<string, { moon: number, ids: string[] }>} what he has bought off a merchant's shelf this Moon */
            bought: {},
            moon: 1, layout: 'A',
            /** @type {Record<string, Record<string, any>>} the ink map of this Moon, by tier (#82; Explore memory) */
            maps: {},
            /** @type {Record<string, string[]>} the player's own marks on the map, by 'layout:tier' (list 50; kept across Moons) */
            pins: {},
            depth: 1,                          // #82: the deepest tier reached (the lift goes down that far)
            /** @type {Record<string, boolean>} #82 the Keys of the Door: word, gold, iron */
            keys: {},
            echo: 0,                           // #82 Echoes read (never lost) — the endings count them
            silence: 0,                        // #82 truth traded away (Silence) — the endings count it too
            /** @type {Record<string, boolean>} #82 the memories read (an Echo room is read once) */
            read: {},
            /** @type {Record<string, boolean>} #82 the story's choices (gate_freed, fox_exposed…) */
            story: {},
            ending: '',                        // #82: break | accept | open — the game's end, once reached
            /** @type {Record<string, number>} #82 trust of the town's people 0…3 (Lore razgovory-i-reputatsiya) */
            trust: {},
            /** @type {Record<string, boolean>} enemies beaten this Moon */
            defeated: {},
            /** @type {Record<string, { x: number, y: number, h: number, f?: number }>} where each of them fell (map px, heading, the floor's height) — the body stays there this Moon */
            fallen: {},
            /** @type {Record<string, any>} fights left by a step back this Moon, by room (Brawl state) */
            duels: {},
            /** What is in the hands (ItemsData.js ids): the game starts unarmed (#56). */
            hands: { r: 'fist', l: 'fist' },
            /** What is worn (2026-11-25): armour ids by place, '' — bare. */
            armor: { head: '', body: '', arms: '', legs: '' },
            /** @type {string[]} belt slots: consumable ids, '' — empty (M20) */
            belt: new Array(Inventory.params().belt).fill(''),
            /** @type {Record<string, any>[]} the bag: item instances on the grid (M20) */
            bag: [],
            uid: 1,                            // the next item instance id
            /** @type {Record<string, { name: string, look: string, w: number, h: number, items: Record<string, any>[], tier?: number }>} containers opened this Moon (#61) */
            containers: {},
            /** the town's stash (#62): tabs of grids, safe from death */
            stash: this.newStash(),
            /** @type {Record<string, { id: string, price: number }[]>} what each merchant can sell back (#65), newest first */
            buyback: {},
            /** @type {Record<string, boolean>} the town's people the hero has talked to (a first talk gives) */
            met: {},
            /** the talks' Ink state (#73: visits, variables) — Talk.stateJson; '' — afresh */
            ink: '',
            /** M24 the prologue's stage: cellar → slab → road → back → night → morning → done */
            prologue: 'cellar',
            roadTried: false,                  // the West road was tried (the fog returns him)
            /** @type {Record<string, boolean>} tasks taken in a talk (#69, QuestData take) */
            took: {},
            restMoon: 0,                       // the Moon whose Привал is used
            contract: 'open',                  // open → carried → done
            iron: 0,
            forgeLit: false,
            depthOpen: false,
            /** @type {Record<string, boolean>} 2026-11-28 barred stairs opened for good ('tier:room', Sortie.barred) */
            unbarred: {},
            /** @type {{ coins: number, items: Record<string, any>[], moon: number, tier?: number, i?: number, j?: number, hands?: { r: string, l: string }, armor?: Record<string, string> } | null} his bag (he carries it until beaten; PT 2026-11-20: always on the first tier, with the hands the hero died with) */
            shade: null,
            /** @type {Record<string, boolean>} PT 2026-11-20: the enemies met in the Vault (Орса can tell of them) */
            foesMet: {},
            /** @type {{ foes: Record<string, boolean>, thoughts: string[], seen?: number }} the hero's diary: what Орса told, his thoughts */
            diary: { foes: {}, thoughts: [] },
            /** @type {Record<string, { link: number, on: boolean, base: number, pick: string, spot?: any }>} 2026-11-26 (list 42) the merchants' chains (Quests.js) */
            chains: {},
            /** @type {Record<string, number>} enemies killed by kind, forever (the chains count them) */
            kills: {},
            /** @type {Record<string, boolean>} 2026-11-26 (list 44) the finds written into the diary */
            finds: {},
            /** @type {Record<string, any> | null} 2026-11-26 (list 43) the Seal's order of a Moon (Quests.takeOrder) */
            order: null,
            orderMoon: 0,                      // the Moon the Seal has asked about already
            freeInsure: 0,                     // insurances Каспар owes for his task
            /** @type {Record<string, number>} a merchant's shelf the bigger for a task: 'radim' things a Moon, 'veda:bandage' of one */
            shelf: {},
            settlements: 0,
            log: []
        };
    },

    newStash() {
        const U = 'undefined';
        const w = typeof SORTIE_STASH_W !== U ? SORTIE_STASH_W : 6, h = typeof SORTIE_STASH_H !== U ? SORTIE_STASH_H : 7;
        const tabs = typeof SORTIE_STASH_TABS !== U ? SORTIE_STASH_TABS : 3;
        return { tab: 0, pages: Array.from({ length: tabs }, (_, k) => ({ name: 'Кладовая · ' + ['I', 'II', 'III', 'IV', 'V'][k], look: 'stash', w, h, items: [] })) };
    },

    // The hero's HP between the sorties.
    hpOf(profile) {
        const max = this.params().heroHp;
        return profile.hp == null ? max : Math.max(1, Math.min(max, profile.hp));
    },

    setHp(profile, hp) {
        profile.hp = hp >= this.params().heroHp ? null : Math.max(1, Math.round(hp));
    },

    // Out of the Vault alive: the HP he came out with (what the remedies still had to give is given).
    home(profile, sortie) {
        if (!sortie) return;
        BRAWL_HEAL.all(sortie);
        this.setHp(profile, sortie.hp);
    },

    // A bandage or a draught out of a fight (#62): ref { belt: k } | { bag: uid }; sortie — the
    // descent (its HP), null in the town (the whole of it at once there). { ok, reason, healed }.
    // 2026-11-28 a belt thing with an effect (Goods.js) is used its own way: { ok, reason, healed: 0, text }.
    useItem(profile, sortie, ref) {
        const id = ref.belt != null ? profile.belt[ref.belt] : (Inventory.find(profile, ref.bag) || {}).id;
        const it = id ? Inventory.item(id) : null;
        if (it && it.effect && typeof Goods !== 'undefined') {
            const r = Goods.use(profile, sortie, id);
            if (r.ok) { if (ref.belt != null) profile.belt[ref.belt] = ''; else Inventory.remove(profile, ref.bag); }
            return Object.assign({ healed: 0 }, r);
        }
        if (!it || !(it.heal > 0)) return { ok: false, reason: 'это не применить', healed: 0 };
        const town = !sortie, h = town ? { hp: this.hpOf(profile), hpMax: this.params().heroHp, regen: [] } : sortie;
        if (h.hp >= h.hpMax) return { ok: false, reason: 'HP и так полны', healed: 0 };
        // the first part now, the rest over the next actions (in the town — all of it)
        let healed = BRAWL_HEAL.take(h, id);
        if (town) { healed += BRAWL_HEAL.all(h); this.setHp(profile, h.hp); }
        if (ref.belt != null) profile.belt[ref.belt] = '';
        else Inventory.remove(profile, ref.bag);
        return { ok: true, reason: '', healed };
    },

    // How much a remedy heals in all.
    healOf(id, hpMax) {
        return BRAWL_HEAL.parts(id, hpMax || this.params().heroHp).reduce((a, b) => a + b, 0);
    },

    // A world action of the sortie: the bandages' next parts (returns what they healed).
    tickRegen(sortie) {
        if (!sortie || !sortie.regen || !sortie.regen.length) return 0;
        const h = { hp: sortie.hp, hpMax: sortie.hpMax, regen: sortie.regen };
        const healed = BRAWL_HEAL.tick(h);
        Object.assign(sortie, { hp: h.hp, regen: h.regen });
        return healed;
    },

    // A bed for the night at the tavern: full HP, a new Moon — the Vault rebuilt, the chests shut, the enemies
    // back, the campfires lit. The debt stays; a night with a debt is a step of the Seal's cycle (nightOfDebt).
    canSleep(profile) {
        const price = this.params().bedPrice;
        return this.wallet(profile) >= price ? { ok: true, reason: '', price } : { ok: false, reason: 'за кровать просят ' + price + ' серебра', price };
    },

    sleep(profile) {
        const can = this.canSleep(profile);
        if (!can.ok || !this.pay(profile, can.price)) return Object.assign({ healed: 0 }, can, { ok: false });
        const healed = this.params().heroHp - this.hpOf(profile);
        profile.hp = null;
        this.newMoon(profile);
        const seal = this.nightOfDebt(profile);
        profile.log.push('Ночь в таверне: ' + can.price + ' серебра, HP +' + healed + ', Луна ' + profile.moon + ', планировка ' + profile.layout
            + (seal ? ', долг ' + profile.debt + (profile.debt ? ' (срок ' + profile.cycle + ' из ' + seal.cycleMax + ')' : '') : '') + '.' + (seal && seal.over ? ' Срок вышел: носитель снят с учёта.' : ''));
        return { ok: true, reason: '', price: can.price, healed, moon: profile.moon, layout: profile.layout, seal };
    },

    // A night with a debt on him is a step of the Seal's cycle (2026-11-25). On the last one the Seal takes what it is
    // owed out of the stash, as after a death; what is left then ends the game. null — no debt.
    nightOfDebt(profile) {
        const p = this.params();
        if (!(profile.debt > 0)) { profile.cycle = 0; return null; }
        const due = profile.debt, stash = this.stashCoins(profile);
        profile.cycle = (profile.cycle || 0) + 1;
        const last = profile.cycle >= p.sealCycle, sealPaid = last ? this.payFromStash(profile, due) : 0;
        profile.debt -= sealPaid;
        const over = last && profile.debt > 0, cycle = profile.cycle;
        if (!profile.debt) profile.cycle = 0;
        if (over) profile.ending = 'debt';
        return { night: true, due, debtAdded: 0, stash, sealPaid, debt: profile.debt, cycle, cycleMax: p.sealCycle, last, over };
    },

    // A new Moon: the other layout with its map hidden, fresh encounters, the chests closed and refilled, what lay
    // in them gone (#58, #61), a fresh campfire (restMoon is another Moon's).
    newMoon(profile) {
        profile.moon++;
        profile.layout = profile.layout === 'A' ? 'B' : 'A';
        profile.maps = {};
        profile.defeated = {};
        profile.fallen = {};
        profile.duels = {};
        profile.containers = {};
        profile.fires = {};
        profile.traps = {};
        profile.wounds = {};
        // 2026-11-26 the keys of the Moon's locks go with it (Locks.js)
        if (profile.bag) profile.bag = profile.bag.filter(x => x.id !== 'key');
        for (const pg of (profile.stash && profile.stash.pages) || []) pg.items = pg.items.filter(x => x.id !== 'key');
    },

    // A descent: the HP he has (2026-11-25: nothing healed by itself); the gear goes as it is (the profile's).
    // The silver the hero takes down is not income when he brings it back (#63).
    // 2026-11-28 what Карма served goes down as the sortie's boons (Goods.boonsAt).
    begin(profile, tier) {
        const p = this.params(), fed = profile.fed || 0, boons = typeof Goods !== 'undefined' ? Goods.boonsAt(profile) : {};
        profile.fed = 0;                   // the meal goes down with him: this sortie's, not the next one's
        profile.meal = { dish: '', drink: '' };
        return { hp: this.hpOf(profile) + fed, hpMax: p.heroHp + fed, fed, moon: profile.moon, startCoins: Inventory.coins(profile), tier: tier || 1,
            kills: {}, deepest: tier || 1, bagStart: this.bagCount(profile), boons };
    },

    // --- The player's marks on the map (2026-11-28, the author's list 50) ---------------------------------
    // profile.pins: { 'A:1': ['i,j', ...] } by layout and tier; a new Moon does not clear them, the layout
    // comes back the Moon after next.
    PINS_MAX: 12,

    pins(profile, layout, tier) {
        return ((profile.pins || {})[layout + ':' + tier] || []).slice();
    },

    // A mark set or taken off: 'on', 'off' or 'full' (PINS_MAX on the tier already).
    pin(profile, layout, tier, i, j) {
        if (!profile.pins) profile.pins = {};
        const key = layout + ':' + tier, at = i + ',' + j, list = profile.pins[key] || [];
        if (list.includes(at)) { profile.pins[key] = list.filter(x => x !== at); return 'off'; }
        if (list.length >= this.PINS_MAX) return 'full';
        profile.pins[key] = list.concat([at]);
        return 'on';
    },

    // --- The sortie's summary (2026-11-28, the author's list 48) ---------------------------------------
    // What is in the bag by kind, purses left out (the silver is counted on its own): { id: n }.
    bagCount(profile) {
        const n = /** @type {Record<string, number>} */ ({});
        for (const x of profile.bag || []) if (!x.coins) n[x.id] = (n[x.id] || 0) + 1;
        return n;
    },

    // An enemy of this sortie killed (in a fight or by a trap).
    tally(sortie, kind) {
        if (!sortie || !kind) return;
        if (!sortie.kills) sortie.kills = {};
        sortie.kills[kind] = (sortie.kills[kind] || 0) + 1;
    },

    // A tier reached in this sortie.
    reached(sortie, tier) {
        if (sortie && tier > (sortie.deepest || 0)) sortie.deepest = tier;
    },

    // Item ids and counts as words: 'Бинт x2'; `more` lines over `max` become «и ещё N».
    words(counts, max) {
        const out = Object.keys(counts).filter(id => counts[id] > 0).map(id => Inventory.name(id) + (counts[id] > 1 ? ' x' + counts[id] : ''));
        return out.length > max ? out.slice(0, max - 1).concat(['и ещё ' + (out.length - max + 1)]) : out;
    },

    // The summary shown after a live exit (death: null) or a death (its Sortie.die result):
    // { got, lost, kills, deepest, silver } — lists of words and lines.
    summary(profile, sortie, death, max) {
        const m = max || 6, so = sortie || {}, start = so.bagStart || {};
        const got = {}, lost = {};
        if (!death) {
            const now = this.bagCount(profile);
            for (const id of Object.keys(now)) if (now[id] > (start[id] || 0)) got[id] = now[id] - (start[id] || 0);
        } else {
            for (const id of death.goneIds || []) lost[id] = (lost[id] || 0) + 1;
        }
        const kills = Object.keys(so.kills || {}).map(k => ((typeof BRAWL_ENEMIES !== 'undefined' && BRAWL_ENEMIES[k] && BRAWL_ENEMIES[k].name) || k) + (so.kills[k] > 1 ? ' x' + so.kills[k] : ''));
        const lostLines = this.words(lost, m - ((death && death.insured && death.insured.length) ? 1 : 0) - ((death && death.bagCoins) ? 1 : 0));
        if (death && death.bagCoins) lostLines.unshift('серебро ' + death.bagCoins);
        if (death && death.insured && death.insured.length) lostLines.push('у Каспара спасено: ' + death.insured.map(id => Inventory.name(id)).join(', '));
        const coins = death ? 0 : Math.max(0, Inventory.coins(profile) - (so.startCoins || 0));
        return { got: this.words(got, m), lost: lostLines, kills, deepest: so.deepest || so.tier || 1, silver: coins };
    },

    // --- A meal and a healer (2026-11-26, the author's list 27 and 26) ---------------------------------
    // Карма feeds him for FOOD_PRICE: FOOD_HP over his maximum, and as much more HP, the next sortie (one meal till
    // then). Веда sews up his wounds (Brawl.wound) for MEND_PRICE each; a bed does not heal them.
    careParams() {
        const U = 'undefined';
        return {
            foodPrice: typeof FOOD_PRICE !== U ? FOOD_PRICE : 8,
            foodHp: typeof FOOD_HP !== U ? FOOD_HP : 6,
            mendPrice: typeof MEND_PRICE !== U ? MEND_PRICE : 12
        };
    },

    canEat(profile) {
        const c = this.careParams();
        if (profile.fed > 0 || (profile.meal && profile.meal.dish)) return { ok: false, reason: 'уже сыт до следующего спуска', price: c.foodPrice };
        return this.wallet(profile) >= c.foodPrice ? { ok: true, reason: '', price: c.foodPrice } : { ok: false, reason: 'миска стоит ' + c.foodPrice + ' серебра', price: c.foodPrice };
    },

    eat(profile) {
        const can = this.canEat(profile);
        if (!can.ok || !this.pay(profile, can.price)) return Object.assign({ hp: 0 }, can, { ok: false });
        profile.fed = this.careParams().foodHp;
        profile.meal = Object.assign({ dish: '', drink: '' }, profile.meal || {}, { dish: 'stew' });
        profile.log.push('Обед у Кармы: ' + can.price + ' серебра, +' + profile.fed + ' HP на спуск.');
        return { ok: true, reason: '', price: can.price, hp: profile.fed };
    },

    hurtZones(profile) { return Object.keys(profile.hurt || {}).filter(z => profile.hurt[z] && Brawl.WOUNDS[z]); },

    // His wounds in short words ('рука, бок'), '' when whole.
    hurtWords(profile) { return this.hurtZones(profile).map(z => Brawl.WOUNDS[z].short).join(', '); },

    mendPrice(profile) { return this.hurtZones(profile).length * this.careParams().mendPrice; },

    canMend(profile) {
        const price = this.mendPrice(profile);
        if (!price) return { ok: false, reason: 'ран нет', price };
        return this.wallet(profile) >= price ? { ok: true, reason: '', price } : { ok: false, reason: 'за все раны ' + price + ' серебра', price };
    },

    mend(profile) {
        const can = this.canMend(profile), zones = this.hurtZones(profile);
        if (!can.ok || !this.pay(profile, can.price)) return Object.assign({ zones: [] }, can, { ok: false });
        profile.hurt = {};
        profile.log.push('Веда зашила раны (' + zones.map(z => Brawl.WOUNDS[z].short).join(', ') + '): ' + can.price + ' серебра.');
        return { ok: true, reason: '', price: can.price, zones };
    },

    // The stairs the hero goes down by are remembered by the sortie (M27, 2026-11-25): a tier may have several.
    // 2026-11-28 (author: the drain must not give the way down for free) stairs barred from below: the key is on a
    // tier's master (SORTIE_BARRED_STAIRS); once unlocked they stay open for the rest of the game.
    barred(profile, tier, room) {
        const marks = this.stairsMarks(tier, room), un = profile.unbarred || {};
        return marks.length > 0 && !marks.some(k => un[k]);
    },

    // 'tier:room' of barred stairs and of the room they took over from (an old save opened that one); none: not barred.
    stairsMarks(tier, room) {
        const b = (SORTIE_BARRED_STAIRS[tier] || {})[room];
        return b ? [tier + ':' + room].concat(b.was ? [tier + ':' + b.was] : []) : [];
    },

    // The key of barred stairs into the body of the one who carries it (made at the victory). true: it is there.
    stairsKey(profile, enemyId, box) {
        let put = false;
        for (const [tier, rooms] of Object.entries(SORTIE_BARRED_STAIRS)) for (const [room, b] of Object.entries(rooms)) {
            const lock = 'stairs:' + tier + ':' + room, held = this.stairsMarks(Number(tier), room).map(k => 'stairs:' + k);
            if (b.by !== enemyId || !box || !this.barred(profile, Number(tier), room) || box.items.some(x => held.includes(x.lock)) || profile.bag.some(x => held.includes(x.lock))) continue;
            if (Inventory.addIn(profile, Inventory.boxGrid(box), 'key', { lock, label: 'Открывает: ' + b.what })) put = true;
        }
        return put;
    },

    hasStairsKey(profile, tier, room) { return !!this.stairsKeyOf(profile, tier, room); },

    // The key in the bag that opens barred stairs (an old save's key of the room they took over from too).
    stairsKeyOf(profile, tier, room) {
        const held = this.stairsMarks(tier, room).map(k => 'stairs:' + k);
        return profile.bag.find(x => x.id === 'key' && held.includes(x.lock)) || null;
    },

    // 2026-12-02 the water of a pit whose hatch is open goes on into it: the gate that held it is open from the
    // start of every sortie. A new level record; the shared one stays as it was.
    drained(profile, level, tier) {
        const ids = Object.entries(SORTIE_BARRED_STAIRS[tier] || {}).filter(([room, b]) => b.drains && !this.barred(profile, tier, room)).map(([, b]) => b.drains);
        if (!ids.length || !(level.gates || []).some(g => ids.includes(g.id))) return level;
        return Object.assign({}, level, { gates: level.gates.map(g => (ids.includes(g.id) ? Object.assign({}, g, { open: true }) : g)) });
    },

    // He came up into a tier from the one below while its stairs were barred (the lift took him deeper, or an old
    // save): the grate opens from beneath, by a latch, for good. The rooms opened.
    cameUp(profile, tier) {
        const out = Object.keys(SORTIE_BARRED_STAIRS[tier] || {}).filter(room => this.barred(profile, tier, room));
        for (const room of out) profile.unbarred = Object.assign({}, profile.unbarred, { [tier + ':' + room]: true });
        return out;
    },

    // The key turned in the grate: it stays in the lock, the stairs are open for good. { ok, reason }.
    unbar(profile, tier, room) {
        if (!this.barred(profile, tier, room)) return { ok: true, reason: '' };
        const key = this.stairsKeyOf(profile, tier, room);
        if (!key) return { ok: false, reason: 'нет ключа' };
        Inventory.remove(profile, key.uid);
        profile.unbarred = Object.assign({}, profile.unbarred, { [tier + ':' + room]: true });
        return { ok: true, reason: '' };
    },

    wentDown(sortie, tier, room) {
        sortie.stairs = Object.assign({}, sortie.stairs, { [tier]: room });
    },

    // Where he stands coming back up to a tier from the one below: at the stairs he went down by (by the lift he
    // came down by none: the tier's own landing); null: the tier has no landing.
    landing(level, sortie, tier) {
        const room = ((sortie && sortie.stairs) || {})[tier];
        return (room && level.landings && level.landings[room]) || level.landing || null;
    },

    // Where a body comes to lie (M17, 2026-11-25): where it fell, or, with another body there, beside it: the nearest
    // spot a gap away from every one, to its sides first, then past it, toward the hero last. A body is { x, y, h, s }:
    // its feet, the heading it faced (it lies the other way), its scale. fits(x, y): is there floor for a part of it.
    // No such spot (a crawl full of them): the one farthest from the rest.
    layBody(at, others, fits) {
        const U = 'undefined', len = typeof SORTIE_BODY_LEN !== U ? SORTIE_BODY_LEN : 107, gap = typeof SORTIE_BODY_GAP !== U ? SORTIE_BODY_GAP : 125;
        const along = (b, k) => [b.x - Math.cos(b.h) * len * k * b.s, b.y - Math.sin(b.h) * len * k * b.s];
        // how much closer than the gap the nearest body is (0 and less: far enough)
        const close = (b) => {
            const [x, y] = along(b, 0.5);
            return Math.max(-1e9, ...others.map(o => { const [u, v] = along(o, 0.5); return gap * (b.s + o.s) / 2 - Math.hypot(x - u, y - v); }));
        };
        let best = at, worst = close(at);
        if (worst <= 0.01) return at;
        for (const far of [1, 1.3, 1.7, 2.2, 2.8, 3.5]) {
            for (const deg of [90, -90, 115, -115, 140, -140, 180, 65, -65, 40, -40, 0]) {
                const a = at.h + deg * Math.PI / 180, b = Object.assign({}, at, { x: at.x + Math.cos(a) * gap * at.s * far, y: at.y + Math.sin(a) * gap * at.s * far });
                if (![0, 0.5, 1].every(k => fits(...along(b, k)))) continue;
                const c = close(b);
                if (c <= 0.01) return b;
                if (c < worst) { worst = c; best = b; }
            }
        }
        return best;
    },

    // --- Silver (#63): purses in the bag and the stash ------------------------------------------

    stashCoins(profile) {
        return profile.stash.pages.reduce((a, pg) => a + pg.items.reduce((b, it) => b + (it.coins || 0), 0), 0);
    },

    // All the silver the hero has: the bag's purses and the stash's.
    wallet(profile) {
        return Inventory.coins(profile) + this.stashCoins(profile);
    },

    // Pay n: from the bag's purses first, then the stash's; an emptied purse is gone. false — not enough.
    pay(profile, n) {
        if (n <= 0) return true;
        if (this.wallet(profile) < n) return false;
        let left = n;
        for (const list of [profile.bag, ...profile.stash.pages.map(pg => pg.items)]) {
            for (const it of list.slice()) {
                if (!left) break;
                if (!(it.coins > 0)) continue;
                const k = Math.min(left, it.coins);
                it.coins -= k;
                left -= k;
                if (it.coins <= 0) list.splice(list.indexOf(it), 1);
            }
        }
        return true;
    },

    // Pay up to n out of the stash's purses only (the Seal at a death, 2026-11-22); returns what was paid.
    payFromStash(profile, n) {
        let left = Math.max(0, Math.min(n, this.stashCoins(profile)));
        const paid = left;
        for (const list of profile.stash.pages.map(pg => pg.items)) {
            for (const it of list.slice()) {
                if (!left) break;
                if (!(it.coins > 0)) continue;
                const k = Math.min(left, it.coins);
                it.coins -= k;
                left -= k;
                if (it.coins <= 0) list.splice(list.indexOf(it), 1);
            }
        }
        return paid;
    },

    // Silver received: a purse into the bag (it joins a purse there), no room — into the stash.
    // Returns where: 'bag' | 'stash' | ''.
    earn(profile, n, source) {
        if (n <= 0) return '';
        if (Inventory.add(profile, 'silver_pouch', { coins: n, source: source || 'town' })) return 'bag';
        for (const pg of profile.stash.pages) if (Inventory.addIn(profile, Inventory.boxGrid(pg), 'silver_pouch', { coins: n, source: source || 'town' })) return 'stash';
        return '';
    },

    // Silver in the bag's pouches, not settled yet.
    bagCoins(profile) {
        return Inventory.coins(profile);
    },

    carried(profile) {
        return profile.bag.some(x => x.id === 'iron_pack');
    },

    // --- Containers (#61) ---------------------------------------------------------------------------

    opened(profile, source) {
        return !!profile.containers[source];
    },

    // 2026-12-02 the throws of the container opened last, in words for the Chronicle: diceNote() writes one and
    // returns ok as it was; the scene takes them once (takeDice). pct: the roll of 1..100 wins up to it.
    /** @type {string[]} */
    dice: [],
    diceNote(what, u, pct, ok) {
        this.dice.push(what.charAt(0).toLowerCase() + what.slice(1) + ' ' + (Math.floor(u * 100) + 1) + ' из 100 (до ' + Math.round(pct) + '), ' + (ok ? 'есть' : 'нет'));
        return ok;
    },
    takeDice(name) {
        const d = this.dice;
        this.dice = [];
        return d.length ? 'Броски, ' + name + ': ' + d.join('; ') + '.' : '';
    },

    // The container of a source, opened now if it was not: its things laid out in its grid. The
    // contract crate is empty once the pack has left it (any Moon).
    box(profile, source) {
        if (profile.containers[source]) return profile.containers[source];
        const src = SORTIE_SOURCES[source];
        if (!src) return null;
        this.dice = [];
        const box = src.type ? this.typedBox(profile, source, src) : this.plainBox(profile, source, src);
        // 2026-11-26 (list 42, 44) a chain's thing in its marked chest, now and then a book
        if (box && typeof Quests !== 'undefined') Quests.fill(profile, source, box);
        return box;
    },

    plainBox(profile, source, src) {
        const box = { name: src.name, look: src.look, w: src.w, h: src.h, items: [] };
        const g = Inventory.boxGrid(box);
        if (!(src.item === 'contract' && profile.contract !== 'open')) {
            // 2026-11-28 (decision 128) the silver at its share, a remedy only now and then (the Moon's dice)
            src.items.forEach((x, k) => {
                const u = this.isRemedy(x.id) ? this.roll(profile, source, 30 + k) : 0, share = this.lootShare().remedy;
                if (this.isRemedy(x.id) && !this.diceNote(Inventory.name(x.id), u, share * 100, !(u >= share))) return;
                Inventory.addIn(profile, g, x.id, Object.assign({ source }, x.coins ? { coins: this.coinShare(x.coins) } : {}, x.bound ? { bound: true } : {}));
            });
            // #56: a boss's stash — his own item, more often; any other chest — rarely a base weapon or shield
            const U = 'undefined', r = this.roll(profile, source, 1);
            const bossChance = typeof SORTIE_BOSS_CHANCE !== U ? SORTIE_BOSS_CHANCE : 0.35, rare = typeof SORTIE_RARE_CHANCE !== U ? SORTIE_RARE_CHANCE : 0.05;
            if (src.boss && this.diceNote('вещь хозяина', r, bossChance * 100, r < bossChance)) Inventory.addIn(profile, g, src.boss, { source });
            else if (!src.boss && !src.item && this.diceNote('редкое оружие', r, rare * 100, r < rare)) Inventory.addIn(profile, g, SORTIE_RARE_POOL[Math.floor(this.roll(profile, source, 2) * SORTIE_RARE_POOL.length)], { source });
            // 2026-11-25 armour lies in the Vault only, and rarely
            const armor = typeof SORTIE_ARMOR_CHANCE !== U ? SORTIE_ARMOR_CHANCE : 0.03;
            const ua = src.look === 'chest' ? this.roll(profile, source, 5) : 1;
            if (src.look === 'chest' && this.diceNote('доспех', ua, armor * 100, ua < armor)) Inventory.addIn(profile, g, this.armorPick(profile, source), { source });
        }
        profile.containers[source] = box;
        return box;
    },

    // 2026-11-28 (decision 128) what of a container's data lies in it: the silver's share, the remedies' share.
    lootShare() {
        const U = 'undefined';
        return { coins: typeof SORTIE_COIN_SHARE !== U ? SORTIE_COIN_SHARE : 1, remedy: typeof SORTIE_REMEDY_SHARE !== U ? SORTIE_REMEDY_SHARE : 1 };
    },

    coinShare(n) { return n > 0 ? Math.max(1, Math.round(n * this.lootShare().coins)) : 0; },

    isRemedy(id) { return id === 'bandage' || id === 'draught'; },

    // The tier a container of the level data stands on.
    tierOfSource(source) {
        const m = /^t([1-5])_/.exec(source);
        return m ? Number(m[1]) : 1;
    },

    // The piece of armour a chest holds: light, middling or heavy by the tier's weights, any of that kind alike.
    armorPick(profile, source) {
        const w = SORTIE_ARMOR_WEIGHTS[this.tierOfSource(source)] || SORTIE_ARMOR_WEIGHTS[1];
        const all = ITEM_DB.items.filter(x => x.category === 'armor' && x.slot), rank = (x) => Math.min(2, Math.max(0, (x.ac || 1) - 1));
        const kinds = [0, 1, 2].map(k => all.filter(x => rank(x) === k)), weight = kinds.map((list, k) => (list.length ? w[k] : 0));
        let r = this.roll(profile, source, 6) * weight.reduce((a, b) => a + b, 0), k = 0;
        while (k < 2 && (r -= weight[k]) >= 0) k++;
        const list = kinds[k];
        return list[Math.min(list.length - 1, Math.floor(this.roll(profile, source, 7) * list.length))].id;
    },

    // PT 2026-11-20: a container of a kind (ITEM_DB.containers, the items editor): its grid, its
    // silver by the falling chance (coinRoll), each item by its own chance; the Moon's dice.
    typedBox(profile, source, src) {
        const t = this.containerType(src.type);
        if (!t) return null;
        const box = { name: src.name || t.name, look: t.look, w: t.w, h: t.h, items: [] }, g = Inventory.boxGrid(box);
        const uc = this.roll(profile, source, 1), coins = this.coinShare(this.coinRoll(t, uc)), R = this.lootShare().remedy;
        if (t.coinsMax > 0) this.diceNote('серебро', uc, t.minChance, coins > 0);
        if (coins > 0) Inventory.addIn(profile, g, 'silver_pouch', { source, coins });
        (t.items || []).forEach((x, k) => {
            const u = this.roll(profile, source, 3 + k), pct = x.chance * (this.isRemedy(x.id) ? R : 1);
            if (this.diceNote(Inventory.name(x.id), u, pct, u * 100 < pct)) Inventory.addIn(profile, g, x.id, { source });
        });
        profile.containers[source] = box;
        return box;
    },

    // A kind of container by id (ITEM_DB.containers); null — none.
    containerType(id) {
        const list = typeof ITEM_DB !== 'undefined' && ITEM_DB.containers ? ITEM_DB.containers : [];
        return list.find(c => c.id === id) || null;
    },

    // The silver of a container from one roll u (0..1): at least coinsMin with minChance %, the
    // chance falls smoothly (by a power) to maxChance % for coinsMax; above minChance — nothing.
    coinRoll(t, u) {
        const lo = t.minChance / 100, hi = t.maxChance / 100;
        if (u >= lo || t.coinsMax <= 0) return 0;
        if (t.coinsMax <= t.coinsMin || hi <= 0 || hi >= lo) return t.coinsMin;
        const x = t.coinsMin + (t.coinsMax - t.coinsMin) * Math.log(Math.max(u, 1e-9) / lo) / Math.log(hi / lo);
        return Math.round(Math.max(t.coinsMin, Math.min(t.coinsMax, x)));
    },

    // Does a container of a kind stand at its spot this Moon (its spawn chance, the Moon's dice)?
    present(profile, source) {
        const src = SORTIE_SOURCES[source], t = src && src.type ? this.containerType(src.type) : null;
        return !t || !!src.sure || this.roll(profile, source, 9) * 100 < t.spawn;
    },

    // A container's dice (#56): seeded by the Moon and the source — the same Moon, the same chest, the
    // same roll; 0..1. salt — another throw of the same chest.
    roll(profile, source, salt) {
        let h = (2166136261 ^ (profile.moon * 73856093) ^ (salt * 19349663)) >>> 0;
        for (let k = 0; k < source.length; k++) h = Math.imul(h ^ source.charCodeAt(k), 16777619) >>> 0;
        h = (h + 0x6D2B79F5) >>> 0;
        let t = Math.imul(h ^ (h >>> 15), h | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },

    // After the gear moved (the window): the iron pack in the bag means the contract is carried. Returns the
    // names of the finds the bag holds the first time (2026-11-26, list 44: they go into the diary).
    afterGear(profile) {
        if (profile.contract === 'open' && this.carried(profile)) {
            profile.contract = 'carried';
            profile.log.push('Пакет железа — в мешке.');
        }
        return typeof Quests !== 'undefined' ? Quests.afterGear(profile) : [];
    },

    // Привал: once per Moon (GDD §9.2) — HP to the maximum. Чутьё is Explore's.
    canRest(profile) {
        return profile.restMoon === profile.moon ? { ok: false, reason: 'кострище этой Луны уже использовано' } : { ok: true, reason: '' };
    },

    rest(profile, sortie) {
        if (!this.canRest(profile).ok) return false;
        profile.restMoon = profile.moon;
        sortie.hp = sortie.hpMax;
        return true;
    },

    // A live exit at the entrance: the silver brought out (over what was taken down) and the iron pack
    // are income, the debt takes its share once — out of the bag's purses; the contract's pay comes
    // as a purse into the bag (#63: the hero carries it to the stash himself). The belt and the rest
    // of the bag come home as they are.
    settle(profile, sortie) {
        const p = this.params(), pack = this.carried(profile);
        if (typeof Goods !== 'undefined') Goods.sortieOver(profile);       // 2026-11-28 Радим's work lasts one sortie
        const coins = Math.max(0, Inventory.coins(profile) - ((sortie && sortie.startCoins) || 0));
        const contract = pack ? p.contractPay : 0;
        // 2026-11-26 (list 43) the Seal's order of this Moon, done: paid now, as the contract
        const order = typeof Quests !== 'undefined' ? Quests.orderPay(profile, coins) : 0;
        const income = coins + contract + order;
        const withheld = Math.min(profile.debt, Math.floor(income * p.withhold));
        profile.debt -= withheld;
        profile.bag = profile.bag.filter(x => x.id !== 'iron_pack');
        const where = this.earn(profile, contract, 'contract');
        this.earn(profile, order, 'order');
        this.pay(profile, withheld);
        profile.settlements++;
        let iron = 0;
        if (pack) { profile.contract = 'done'; profile.iron += 1; iron = 1; }
        const result = { coins, contract, order, income, withheld, paid: income - withheld, iron, where, belt: Inventory.beltCount(profile.belt) };
        profile.log.push('Выход: доход ' + income + ', удержано ' + withheld + ', вам ' + (income - withheld) + '.');
        return result;
    },

    // Death, one atomic result (GDD §9.3): +40 debt (max 120), a new Moon and the other layout with
    // its map hidden, fresh encounters and campfire and closed, refilled chests (#58, #61 — what was
    // left in them is gone); everything unbound in the bag goes to the Shade (a new bag replaces an
    // old one; an empty bag creates no Shade but the old bag is still lost); the iron pack is bound
    // and stays; the belt is lost; the hands keep what they hold. 2026-11-22 the Seal: the whole debt is
    // written off the stash, as much as there is (the bag is the Shade's already); what is left stays
    // debt. A death the debt outlives is one more of the Moon's cycle; the cycle's last (sealCycle) ends
    // the game (profile.ending 'debt'). A debt cleared before the death — the cycle starts again.
    die(profile, sortie, at) {
        const p = this.params();
        if (typeof Goods !== 'undefined') Goods.sortieOver(profile);
        const debtBefore = profile.debt;
        if (debtBefore <= 0) profile.cycle = 0;
        profile.debt = Math.min(p.debtMax, profile.debt + p.deathDebt);
        const debtAdded = profile.debt - debtBefore, due = profile.debt, stash = this.stashCoins(profile);
        profile.deaths++;
        profile.hp = null;                 // the Seal returns him whole
        profile.hurt = {};                 // 2026-11-26 his wounds too
        this.newMoon(profile);
        const insured = typeof Trade !== 'undefined' ? Trade.rescue(profile) : [];       // 2026-11-26 (list 41) Каспар's
        const gone = profile.bag.filter(x => !x.bound), coins = gone.reduce((a, x) => a + (x.coins || 0), 0);
        const lostOld = profile.shade ? profile.shade.coins : 0;
        // 2026-12-02: the Shade stands where the hero fell (the tier and the cell, `at`), with the weapons he died with
        profile.shade = gone.length ? { coins, items: gone.map(x => Object.assign({}, x)), moon: profile.moon, tier: (at && at.tier) || (sortie && sortie.tier) || 1, hands: { r: profile.hands.r, l: profile.hands.l }, armor: Object.assign({}, Inventory.armorOf(profile)) } : null;
        if (profile.shade && at && at.i != null) Object.assign(profile.shade, { i: at.i, j: at.j });
        profile.bag = profile.bag.filter(x => x.bound);
        // 2026-12-02: the weapons in the hands and the worn armour are lost with him too (the Shade carries them)
        const arm = Inventory.armorOf(profile);
        const handsLost = [profile.hands.r, profile.hands.l].filter((x, k, a) => x && x !== 'fist' && a.indexOf(x) === k).length;
        const armorLost = Inventory.SLOTS.filter(z => arm[z]).length;
        profile.hands = { r: 'fist', l: 'fist' };
        for (const z of Inventory.SLOTS) arm[z] = '';
        const beltLost = Inventory.beltCount(profile.belt), beltIds = profile.belt.filter(Boolean);
        profile.belt = profile.belt.map(() => '');
        const sealPaid = this.payFromStash(profile, due);
        profile.debt -= sealPaid;
        profile.cycle = profile.debt > 0 ? (profile.cycle || 0) + 1 : 0;
        const over = profile.debt > 0 && profile.cycle >= p.sealCycle;
        if (over) profile.ending = 'debt';
        profile.log.push('Гибель: долг ' + debtBefore + ' + ' + debtAdded + ', Печать списала из Кладовой ' + sealPaid + ', осталось ' + profile.debt
            + (profile.debt ? ' (срок ' + profile.cycle + ' из ' + p.sealCycle + ')' : '') + ', Луна ' + profile.moon + ', планировка ' + profile.layout + '.'
            + (over ? ' Срок вышел: носитель снят с учёта.' : ''));
        return { debtAdded, due, stash, sealPaid, debt: profile.debt, cycle: profile.cycle, cycleMax: p.sealCycle, over,
            moon: profile.moon, layout: profile.layout, bagCoins: coins, shade: !!profile.shade, lostOld, beltLost, handsLost, armorLost, items: gone.length, insured,
            goneIds: gone.filter(x => !x.coins).map(x => x.id).concat(beltIds) };
    },

    // The prologue's death in the cellars (M24): staged, without debt and without a new Moon — the
    // Seal returns the hero to the slab, and what was in his fist (the ribbon) stays with his Shade.
    stagedDeath(profile) {
        const gone = profile.bag.filter(x => !x.bound);
        profile.shade = gone.length ? { coins: 0, items: gone.map(x => Object.assign({}, x)), moon: profile.moon, tier: 1, hands: { r: profile.hands.r, l: profile.hands.l } } : null;
        profile.bag = profile.bag.filter(x => x.bound);
        profile.log.push('Возврат (пролог): без долга.');
        return { items: gone.length };
    },

    // A beaten enemy's body as a container (PT 2026-11-20): made once, at the victory — what he
    // carried, by SORTIE_BODY_LOOT and the Moon's dice; it stays this Moon (a new one clears it).
    bodyBox(profile, room, enemyId, name) {
        const id = 'body_' + room;
        if (profile.containers[id]) return profile.containers[id];
        const t = SORTIE_BODY_LOOT[enemyId] || SORTIE_BODY_LOOT.shnyr;
        const box = { name: 'Тело: ' + (name || 'враг'), look: 'body', w: 4, h: 3, items: [] }, g = Inventory.boxGrid(box);
        const coins = t.coins[0] + Math.floor(this.roll(profile, id, 1) * (t.coins[1] - t.coins[0] + 1));
        if (coins > 0) Inventory.addIn(profile, g, 'silver_pouch', { source: id, coins });
        (t.extra || []).forEach(([item, chance], k) => { if (this.roll(profile, id, 2 + k) < chance) Inventory.addIn(profile, g, item, { source: id }); });
        if (typeof Quests !== 'undefined') Quests.bodyFind(profile, id, enemyId, box);      // 2026-11-26 (list 44) his kind's trophy
        profile.containers[id] = box;
        return box;
    },

    // The Shade is beaten: your bag's things lie in his sack in his room — a container to take
    // them from (pouches stay unsettled: income at the next live exit). Returns the sack or null.
    dropBag(profile) {
        const m = profile.shade;
        if (!m) return null;
        const area = (x) => { const s = Inventory.size(x.id); return s.w * s.h; };
        let box = null;
        for (let h = SORTIE_SACK.h; h <= SORTIE_SACK.h + 3 && !box; h++) {
            const b = { name: SORTIE_SACK.name, look: SORTIE_SACK.look, w: SORTIE_SACK.w, h, items: [] }, g = Inventory.boxGrid(b);
            let ok = true;
            for (const x of m.items.slice().sort((a, c) => area(c) - area(a))) {
                const at = Inventory.spotIn(g, x.id);
                if (!at) { ok = false; break; }
                b.items.push(Object.assign({}, x, at));
            }
            if (ok) box = b;
        }
        if (box) box.tier = m.tier || 1;          // 2026-12-02: the sack lies on the tier where the Shade stood
        profile.containers.shade_sack = box;
        profile.shade = null;
        return box;
    },

    // --- The town ---------------------------------------------------------------------------------------

    // Ждан sells consumables (#56): onto a free belt slot, else into the bag (M20).
    canBuy(profile, item) {
        if (!(item.heal > 0)) return { ok: false, reason: 'это не снадобье' };
        if (this.wallet(profile) < (item.price || 0)) return { ok: false, reason: 'нужно ' + item.price + ' серебра' };
        if (profile.belt.indexOf('') < 0 && !Inventory.spot(profile.bag, item.id)) return { ok: false, reason: 'пояс и мешок полны' };
        return { ok: true, reason: '' };
    },

    // Returns where it went: 'belt' | 'bag' | '' (not bought).
    buy(profile, item) {
        if (!this.canBuy(profile, item).ok) return '';
        const k = profile.belt.indexOf('');
        let where = '';
        if (k >= 0) { profile.belt[k] = item.id; where = 'belt'; } else if (Inventory.add(profile, item.id)) where = 'bag';
        if (where) this.pay(profile, item.price || 0);
        return where;
    },

    // --- Merchants (#65) ------------------------------------------------------------------------------

    // What a merchant pays for an item (a share of its price, at least 1); 0 — he does not take it.
    // 2026-11-26 (list 36): his own craft's things at the full share, the others' at less (Trade.rate).
    sellPrice(shopId, id, profile) {
        const it = Inventory.item(id), rate = Trade.rate(profile || null, shopId, id);
        return rate > 0 ? Math.max(1, Math.floor(it.price * rate)) : 0;
    },

    // Can the hero buy `id` here for `price` (his own sold thing — its sell price)?
    canBuyFrom(profile, shopId, id, price) {
        const shop = SORTIE_SHOPS[shopId];
        if (!shop || !shop.open(profile)) return { ok: false, reason: shop ? shop.closed : 'нет такой лавки' };
        if (this.wallet(profile) < price) return { ok: false, reason: 'нужно ' + price + ' серебра' };
        return { ok: true, reason: '' };
    },

    // A sale: the item is gone already (the window took it out); the merchant pays a purse into the bag
    // and keeps the thing to sell back. Returns the coins paid.
    sold(profile, shopId, id) {
        const n = this.sellPrice(shopId, id, profile);
        if (!n) return 0;
        this.earn(profile, n, 'sale');
        Trade.deal(profile, shopId, n);
        const list = profile.buyback[shopId] || (profile.buyback[shopId] = []);
        list.unshift({ id, price: n });
        list.length = Math.min(list.length, typeof SORTIE_BUYBACK !== 'undefined' ? SORTIE_BUYBACK : 6);
        return n;
    },

    // His own sold thing bought back (the window has paid and taken it): the sale is undone, its trust with it —
    // else a thing sold and bought back over and over would make the hero «свой человек» for nothing.
    boughtBack(profile, shopId, k) {
        const [x] = (profile.buyback[shopId] || []).splice(k, 1);
        if (x) Trade.undo(profile, shopId, x.price);
    },

    // How often a thing comes onto a shelf, against the others (every one alike for now; the finer ones rarer later).
    shelfWeight(id) {
        return id ? 1 : 0;
    },

    // A merchant's shelf this Moon: what the dice brought, without what the hero has bought already.
    stock(profile, shopId) {
        // 2026-11-26 (list 42) a chain's reward: a thing more on his shelf (profile.shelf)
        const shop = SORTIE_SHOPS[shopId], trust = Trade.level(profile, shopId), n = (typeof SORTIE_SHOP_PICKS !== 'undefined' ? SORTIE_SHOP_PICKS : 2) + trust + ((profile.shelf || {})[shopId] || 0);
        if (!shop) return [];
        if (!shop.pool) {
            // 2026-11-26 (list 37) so many a Moon (one more of each for a known hero), and Ждан's thing off a dead man
            const own = shop.sells.filter(id => this.shelfLeft(profile, shopId, id) > 0), dead = shop.dead ? Trade.deadThing(profile) : '';
            return dead && this.shelfLeft(profile, shopId, dead) > 0 ? own.concat(dead) : own;
        }
        const left = ITEM_DB.items.filter(x => shop.pool.includes(x.category) && x.price > 0).map(x => x.id), out = [];
        for (let k = 0; k < n && left.length; k++) {
            const total = left.reduce((a, id) => a + this.shelfWeight(id), 0);
            let r = this.roll(profile, 'shop_' + shopId, 50 + k) * total, at = 0;
            while (at < left.length - 1 && (r -= this.shelfWeight(left[at])) >= 0) at++;
            out.push(left.splice(at, 1)[0]);
        }
        const b = (profile.bought || {})[shopId];
        return b && b.moon === profile.moon ? out.filter(id => !b.ids.includes(id)) : out;
    },

    // How many more of a thing his shelf has this Moon (no limit: 99; the shelf's own things and a dead man's: one).
    shelfLeft(profile, shopId, id) {
        const shop = SORTIE_SHOPS[shopId], b = (profile.bought || {})[shopId], took = b && b.moon === profile.moon ? b.ids.filter(x => x === id).length : 0;
        if (!shop) return 0;
        if (shop.limits && shop.limits[id] != null) return Math.max(0, shop.limits[id] + (shop.firm ? 0 : Trade.level(profile, shopId) + ((profile.shelf || {})[shopId + ':' + id] || 0)) - took);
        return shop.sells.includes(id) ? 99 : Math.max(0, 1 - took);
    },

    // Bought off the shelf: it is gone till the next Moon (one of a limited thing).
    tookFromShelf(profile, shopId, id) {
        const shop = SORTIE_SHOPS[shopId];
        if (!shop || (!shop.pool && !shop.limits && !shop.dead)) return;
        profile.bought = profile.bought || {};
        const b = profile.bought[shopId];
        if (b && b.moon === profile.moon) b.ids.push(id); else profile.bought[shopId] = { moon: profile.moon, ids: [id] };
    },

    // What the merchant's grid shows: his goods (any number of each, or this Moon's shelf), then what he can sell back.
    shopGoods(profile, shopId) {
        const shop = SORTIE_SHOPS[shopId];
        if (!shop) return [];
        return this.stock(profile, shopId).map(id => ({ id, price: Trade.price(profile, shopId, (Inventory.item(id) || {}).price || 0), back: -1 }))
            .concat((profile.buyback[shopId] || []).map((x, k) => ({ id: x.id, price: x.price, back: k })));
    },

    // Ждан's first talk (#58): his shovel and bandages — into the bag (#61: the hero decides what to
    // put on), once. Returns what was given, or null.
    zhdanGift(profile) {
        if (profile.met.zhdan) return null;
        const p = this.params();
        profile.met.zhdan = true;
        const shovel = !!Inventory.add(profile, SORTIE_ZHDAN_GIFT);
        let bandages = 0;
        for (let k = 0; k < p.zhdanBandages; k++) if (Inventory.add(profile, 'bandage')) bandages++;
        profile.log.push('Ждан дал лопату и бинты.');
        return { bag: shovel ? SORTIE_ZHDAN_GIFT : '', bandages };
    },

    // «Первый огонь» at Radim's forge: 60 silver + 1 iron pack, once; Radim's sword goes into the bag.
    canBuildForge(profile) {
        const p = this.params();
        if (profile.forgeLit) return { ok: false, reason: 'горн уже горит' };
        if (profile.iron < p.forgeIron) return { ok: false, reason: 'нужен пакет железа' };
        if (this.wallet(profile) < p.forgeSilver) return { ok: false, reason: 'нужно ' + p.forgeSilver + ' серебра' };
        if (!Inventory.spot(profile.bag, SORTIE_FORGE_GIFT)) return { ok: false, reason: 'освободите в мешке место для меча' };
        return { ok: true, reason: '' };
    },

    buildForge(profile) {
        if (!this.canBuildForge(profile).ok) return false;
        const p = this.params();
        this.pay(profile, p.forgeSilver);
        profile.iron -= p.forgeIron;
        profile.forgeLit = true;
        Trade.deal(profile, 'radim', Trade.params().task);      // 2026-11-26 (list 38) his task done: he knows the hero
        Inventory.add(profile, SORTIE_FORGE_GIFT);
        profile.log.push('Горн Радима горит. Радим отдал меч — он в мешке.');
        return true;
    },

    // Manual repayment in the Crypt — only after the first forge (GDD §9.4).
    canRepay(profile, amount) {
        if (!profile.forgeLit) return { ok: false, reason: 'Сначала исполним заказ Радима' };
        if (profile.debt <= 0) return { ok: false, reason: 'долга нет' };
        if (amount <= 0 || amount > this.wallet(profile)) return { ok: false, reason: 'не хватает серебра' };
        return { ok: true, reason: '' };
    },

    repay(profile, amount) {
        const a = Math.min(amount, profile.debt, this.wallet(profile));
        if (!this.canRepay(profile, a).ok) return 0;
        this.pay(profile, a);
        profile.debt -= a;
        return a;
    }
};
