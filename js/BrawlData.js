// BrawlData.js — the tables of the «Зоны» exchange (M19, BB-01 from brows-battles.md, a second fight
// to compare with M18 «Дистанция»): the four zones, the enemies with their own ways to attack and to
// defend, the Seal's lines. Data, not code: Brawl.js reads them, the view and the HUD name and draw
// things from them. Scalars (HP, damage, percents) — Constants.js BRAWL_*; here a string value names
// the Brawl.params() key.
// PT-11: zones only — no tactics, techniques, healing or Стойкость until the next iterations.
// PT-12: the hero's kit (what is in the hands) sets the stances — how many blows and guards an
// exchange takes and with what multipliers; the gym's inventory equips it. The items, the kits and
// their numbers — ItemsData.js (the items editor, items.bat); below only their indexes.

/** Zones top to bottom — the same order on both HUD columns and on the enemy figure. */
const BRAWL_ZONES = ['head', 'arms', 'body', 'legs'];

/** @type {Record<string, string>} */
const BRAWL_ZONE_NAMES = { head: 'Голова', arms: 'Руки', body: 'Корпус', legs: 'Ноги' };

/** «бить …»: where a blow goes. @type {Record<string, string>} */
const BRAWL_ZONE_TO = { head: 'в голову', arms: 'по рукам', body: 'в корпус', legs: 'по ногам' };

/** «закрыл …»: what a guard covers. @type {Record<string, string>} */
const BRAWL_ZONE_COVER = { head: 'голову', arms: 'руки', body: 'корпус', legs: 'ноги' };

/** Enemies. kind/look — the stand-in (StandIn3D); hp — Brawl.params() key; reach — the zones its
 *  weapon gets to; armor — zone → params key (% of a blow that zone takes); ai — the habit
 *  (Brawl.plan<Ai>); pose — the silhouette between blows; poses — each silhouette in words (the
 *  HUD's «что видно»); attack / defense — its way to attack and to defend, as the HUD says it;
 *  first — the Seal's hint on the first meeting; init (PT 2026-11-20) — added to his roll of
 *  initiative (quick +1, heavy and slow −1); posture — his Стойкость, % of his HP, instead of
 *  BRAWL_FOE_POSTURE_PCT (the big slow Rotter is hard to topple). */
/** @type {Record<string, any>} */
const BRAWL_ENEMIES = {
    // Shnyr raider: short, two knives — two zones an exchange, never the head; a hopping guard.
    shnyr: {
        name: 'Шнырь', short: 'Шнырь', kind: 'shnyr', look: '', ai: 'shnyr', hp: 'shnyrHp', init: 1, armor: {},
        reach: ['arms', 'body', 'legs'], knife1: { legs: 4, body: 2, arms: 1 },
        pose: 'crouch', poses: { crouch: 'Пригнулся, ножи держит низко' },
        attack: 'два ножа — в две зоны за размен; низкий: до головы не достаёт',
        defense: 'вертлявый: одно и то же дважды подряд не закрывает',
        first: 'Шнырь низкий: ножом до головы не дотянется. Смотрите, что он закрывал.'
    },
    // Гнилец: slow and big — a spit, or a wind-up that shows the half of the next exchange's swing.
    rotter: {
        name: 'Гнилец', short: 'Гнилец', kind: 'rotter', look: '', ai: 'rotter', hp: 'rotterHp', init: -1, posture: 80, armor: { body: 'rotterBodyPct' },
        reach: ['head', 'arms', 'body', 'legs'],
        pose: 'neutral', poses: { neutral: 'Стоит, покачивается', hunch: 'Сгорбился, набирает слюну', overhead: 'Руки занесены над головой', crouch: 'Присел, руки опущены к полу' },
        attack: 'плевок; или замах — потом тяжёлый размах (верх или низ — по позе)',
        defense: 'брюхо вязкое — в корпус вполсилы; на замахе не закрывается',
        first: 'Гнилец медленный: руки заносит заранее. Брюхо вязкое — меч в нём вязнет.'
    },
    // Пекарь Тибо (2026-11-21, Lore tibo.md): the master of tier 1, a Rotter grown huge; he walks the
    // ring under the square. Slow, his wind-up long, his palms heavy; the belly takes a blade.
    tibo: {
        name: 'Пекарь Тибо', short: 'Тибо', kind: 'rotter', look: 'tibo', ai: 'rotter', hp: 'tiboHp', init: -1, posture: 90, armor: { body: 'rotterBodyPct' }, boss: true,
        reach: ['head', 'arms', 'body', 'legs'],
        pose: 'neutral', poses: { neutral: 'Месит пустоту, покачивается', hunch: 'Склонился, будто над ларём', overhead: 'Ладони занесены над головой', crouch: 'Присел, ладони у пола' },
        attack: 'плевок тестом; или замах, потом тяжёлый удар ладонями (верх или низ, по позе)',
        defense: 'брюхо вязкое, в корпус вполсилы; на замахе не закрывается',
        first: 'Тибо медленный, но ладони у него тяжелее любого молота. Замах видно заранее: тогда и бейте.'
    },
    // Тень: reads you — covers where you struck, strikes where you seldom cover; runs with the bag.
    shade: {
        name: 'Тень', short: 'Тень', kind: 'shnyr', look: 'shade', ai: 'shade', hp: 'shadeHp', armor: {},
        reach: ['head', 'arms', 'body', 'legs'],
        pose: 'neutral', poses: { neutral: 'Стоит ровно, оружие наготове', stagger: 'Пятится к выходу' },
        attack: 'меч, достаёт везде; бьёт, где вы давно не закрывались',
        defense: 'закрывает, куда вы били в прошлый раз; ранен — удирает',
        first: 'Тень помнит, куда вы били и что закрывали. Не повторяйтесь.'
    }
};

/** The enemies' blows on screen: the stand-in's strike by zone (StandIn3D tracks). */
/** @type {Record<string, string>} */
const BRAWL_STRIKE_ANIMS = { head: 'chop_top', arms: 'chop_right', body: 'thrust', legs: 'grab' };

/** PT 2026-11-20 the enemies' stat blocks under the D&D 5 rules (BRAWL_DND): ac — armor class, hp —
 *  hit points, atk — bonus to hit, dex — the Ловкость modifier (initiative), save — the bonus of his
 *  saving throws (to stay on his feet, to break free). The damage of his blows: their «Зоны» numbers
 *  turned into dice (Brawl.diceFor, BRAWL_DND_DMG_SCALE) times dmg (his own factor, 1 if none).
 *  @type {Record<string, { ac: number, hp: number, atk: number, dex: number, save: number, dmg?: number }>} */
const BRAWL_DND_STATS = {
    // PT 2026-11-20 balance (tools/balance-dnd.mjs, the kit bots): the Shnyr — bare fists win ~10%,
    // every kit 18..45%; the Rotter about the same; the deep tiers — the best kit ~40%, masters ~35%.
    // The Shade in a sortie is the hero himself (his stats, the weapon he died with): Brawl.mirror.
    shnyr: { ac: 13, hp: 24, atk: 4, dex: 2, save: 0, dmg: 3.7 },
    rotter: { ac: 10, hp: 64, atk: 3, dex: -2, save: 1, dmg: 5 },
    tibo: { ac: 10, hp: 60, atk: 4, dex: -2, save: 3, dmg: 3.8 },
    shade: { ac: 13, hp: 30, atk: 5, dex: 2, save: 5, dmg: 1 },
    warden: { ac: 15, hp: 34, atk: 4, dex: 0, save: 3, dmg: 1.5 },
    chained: { ac: 11, hp: 40, atk: 5, dex: -1, save: 4, dmg: 3.5 },
    faceless: { ac: 14, hp: 24, atk: 5, dex: 3, save: 1, dmg: 3 },
    drowned: { ac: 10, hp: 80, atk: 4, dex: -2, save: 3, dmg: 5 },
    communicant: { ac: 11, hp: 64, atk: 3, dex: 0, save: 2, dmg: 3 },
    scribe: { ac: 12, hp: 40, atk: 4, dex: 1, save: 0, dmg: 2.5 },
    executioner: { ac: 15, hp: 56, atk: 6, dex: 0, save: 4, dmg: 1 },
    gatekeeper: { ac: 15, hp: 56, atk: 6, dex: -1, save: 5, dmg: 1.5 },
    renye: { ac: 13, hp: 48, atk: 5, dex: -1, save: 4, dmg: 2.5 },
    collector: { ac: 13, hp: 40, atk: 5, dex: 1, save: 3, dmg: 1.5 },
    judge: { ac: 16, hp: 56, atk: 6, dex: 2, save: 5, dmg: 1 }
};

// --- The deep tiers (#82): Lore/worldbuilding/systems/bestiariy.md, one readable habit each -------
// look — StandIn3D's STANDIN_LOOKS (the figure); boss — a tier's master (his room, his Key).
Object.assign(BRAWL_ENEMIES, {
    warden: {
        name: 'Надзиратель', short: 'Надзиратель', kind: 'shnyr', look: 'warden', ai: 'warden', hp: 'wardenHp', armor: { head: 'wardenHeadPct', body: 'wardenBodyPct' },
        reach: ['head', 'arms', 'body', 'legs'],
        pose: 'neutral', poses: { neutral: 'Стоит по уставу, связка ключей звякает', overhead: 'Дубина поднята — сверху', crouch: 'Дубина опущена — снизу' },
        attack: 'дубина: сверху, снизу, сверху… — поза показывает',
        defense: 'закрывает по уставу: голова, корпус, ноги, руки — по кругу; шлем и кольчуга',
        first: 'Надзиратель несёт службу по уставу: закрывается по кругу — голова, корпус, ноги, руки.'
    },
    chained: {
        name: 'Цепной', short: 'Цепной', kind: 'rotter', look: 'chained', ai: 'chained', hp: 'chainedHp', init: -1, armor: {},
        reach: ['head', 'arms', 'body', 'legs'],
        pose: 'hunch', poses: { hunch: 'Цепь в обеих руках, ошейник натянут', overhead: 'Цепь над головой — заведён' },
        attack: 'цепь сметает две соседние зоны; повторы его заводят — вдвое',
        defense: 'не закрывается вовсе',
        first: 'Цепной не закрывается. Но повторов не любит: те же удары дважды — и он заведётся.'
    },
    faceless: {
        name: 'Безликий', short: 'Безликий', kind: 'shnyr', look: 'faceless', ai: 'faceless', hp: 'facelessHp', init: 1, armor: {},
        reach: ['head', 'arms', 'body', 'legs'],
        pose: 'crouch', poses: { crouch: 'Гладкое лицо, тело ходит волной' },
        attack: 'быстрый укол в любую зону',
        defense: 'закрывает одну зону и уходит от соседних — по ним вполсилы; дважды подряд одно не закрывает',
        first: 'Безликий уходит от ударов рядом со своим блоком. Бейте через зону от него.'
    },
    drowned: {
        name: 'Утопленник', short: 'Утопленник', kind: 'rotter', look: 'drowned', ai: 'drowned', hp: 'drownedHp', init: -1, armor: { legs: 'drownedLegsPct' },
        reach: ['head', 'arms', 'body'],
        pose: 'hunch', poses: { hunch: 'По пояс в чёрной воде, набирает её в грудь', overhead: 'Руки подняты — обрушит воду' },
        attack: 'ритм в два счёта: набрал воду — ударил сверху',
        defense: 'ноги под водой — по ним без толку; набирая воду, прикрывает корпус',
        first: 'Утопленник стоит по пояс в воде: по ногам — пустой расход. Считайте его ритм.'
    },
    communicant: {
        name: 'Причастник', short: 'Причастник', kind: 'shnyr', look: 'communicant', ai: 'communicant', hp: 'communicantHp', armor: {},
        reach: ['head', 'arms', 'body', 'legs'],
        pose: 'hunch', poses: { hunch: 'Голова в бинтах, губы шевелятся', neutral: 'Раскрыл руки для объятия' },
        attack: 'объятие — руки и корпус (держит размен), или укус',
        defense: 'голова в бинтах закрыта всегда',
        first: 'Причастник держит голову закрытой. Его объятие стоит вам размена — закройте руки и корпус.'
    },
    scribe: {
        name: 'Писарь', short: 'Писарь', kind: 'shnyr', look: 'scribe', ai: 'scribe', hp: 'scribeHp', armor: {},
        reach: ['head', 'arms', 'body', 'legs'],
        pose: 'neutral', poses: { neutral: 'Перо наготове, книга раскрыта' },
        attack: 'перо — туда, что вы закрывали реже всех',
        defense: 'закрывает, куда вы били чаще всех за бой — всё записано',
        first: 'Писарь всё записывает: куда вы чаще бьёте, то и закроет. Книга открыта — читайте.'
    },
    executioner: {
        name: 'Палач', short: 'Палач', kind: 'rotter', look: 'executioner', ai: 'executioner', hp: 'execHp', init: -1, armor: { body: 'execBodyPct' },
        reach: ['head', 'arms', 'body', 'legs'],
        pose: 'neutral', poses: { neutral: 'Топор на плече, колпак опущен', overhead: 'Топор занесён к шее' },
        attack: 'топор; раз в три размена примеряется — и рубит в голову',
        defense: 'кольчуга под балахоном — по корпусу вполсилы',
        first: 'Палач примеряется к шее перед казнящим ударом. Голову держите закрытой, когда он целится.'
    },
    gatekeeper: {
        name: 'Привратник', short: 'Привратник', kind: 'rotter', look: 'gatekeeper', ai: 'gatekeeper', hp: 'gateHp', init: -1, armor: {}, boss: true,
        reach: ['head', 'arms', 'body', 'legs'],
        pose: 'neutral', poses: { neutral: 'Стоит у Врат в цепях', overhead: 'Цепи отведены вверх', crouch: 'Цепи отведены вниз' },
        attack: 'цепи по двум зонам; раз в три размена — тяжёлый удар туда, куда метил',
        defense: 'закрывает, куда вы били в прошлый раз',
        first: 'Привратник показывает, куда метит тяжёлым. Порвутся цепи — покажет только верх или низ.'
    },
    renye: {
        name: 'Ренье Бонне', short: 'Ренье', kind: 'rotter', look: 'renye', ai: 'drowned', hp: 'renyeHp', init: -1, armor: { legs: 'drownedLegsPct' }, boss: true,
        reach: ['head', 'arms', 'body'],
        pose: 'hunch', poses: { hunch: 'Фонарь сросся с рукой, вода по пояс', overhead: 'Поднял фонарь и воду' },
        attack: 'ритм утопленника; ранен — обрушивает воду на две зоны',
        defense: 'ноги под водой; набирая воду, прикрывает корпус',
        first: 'Ренье был проводником. Ритм тот же, что у утопленников, — пока не ранен.'
    },
    collector: {
        name: 'Коллектор', short: 'Коллектор', kind: 'shnyr', look: 'collector', ai: 'collector', hp: 'collectorHp', armor: {}, boss: true,
        reach: ['head', 'arms', 'body', 'legs'],
        pose: 'neutral', poses: { neutral: 'Маска, книга, весы' },
        attack: 'взыскание: называет зону; не закрыли — следующий тяжелее',
        defense: 'закрывает, куда вы чаще всего били',
        first: 'Коллектор называет зону взыскания. Платите вовремя — закрывайте её, иначе набегут проценты.'
    },
    judge: {
        name: 'Судья Ратмир', short: 'Судья', kind: 'shnyr', look: 'judge', ai: 'judge', hp: 'judgeHp', armor: {}, boss: true,
        reach: ['head', 'arms', 'body', 'legs'],
        pose: 'crouch', poses: { crouch: 'Мантия подобрана, два клинка', neutral: 'Стоит прямо, меч в руке', hunch: 'Сгорбился, копит удар', overhead: 'Занёс руки над головой', stagger: 'Пошатнулся' },
        attack: 'всё, чему вас научило Хранилище: ножи Шныря, замах Гнильца, чтение Тени',
        defense: 'по приговору: как те, чьи приёмы берёт',
        first: 'Судья судит тем, что вы уже видели. Приметы поз он не прячет.'
    }
});

/** Which planner plays each habit (Brawl.plan). @type {Record<string, string>} */
const BRAWL_PLANS = {
    shnyr: 'planShnyr', rotter: 'planRotter', shade: 'planShade', warden: 'planWarden', chained: 'planChained', faceless: 'planFaceless',
    drowned: 'planDrowned', communicant: 'planCommunicant', scribe: 'planScribe', executioner: 'planExecutioner', gatekeeper: 'planGatekeeper',
    collector: 'planCollector', judge: 'planJudge'
};

/** The Warden's rota: what he covers, exchange after exchange. */
const BRAWL_ROTA = ['head', 'body', 'legs', 'arms'];

/** The Seal's remarks (dry bookkeeping humour, GDD §11.1). */
const BRAWL_SEAL_LINES = {
    win: 'Расход принят. Враг списан.',
    clean: 'Чисто. Ни одной царапины в описи.',
    death: 'Возврат оформлен. Расходы приложены.',
    mutual: 'Взаимный расчёт. Награды нет, расходы есть.',
    fled: 'Тень вырвалась. Мешок пока числится за ней.',
    retreat: 'Отход оформлен. Награды нет.',
    limit: 'Двадцать четыре размена. Бой снят с учёта.',
    timeout: 'Время вышло. Закрыт корпус, удара нет.',
    timeout2: 'Второй пропуск подряд. Оформляем отход.',
    caught: 'Подрезан. Мешок остаётся в помещении.',
    windup: 'Замах занесён. Размах — следующим разменом.',
    flee: 'Тень пятится к выходу. С вашим мешком. Ноги — её слабое место.',
    // PT 2026-11-20 Стойкость
    brokenFoe: 'Стойкость врага сломлена: на коленях, без защиты. Добейте.',
    brokenHero: 'Ваша Стойкость на нуле. Этот размен вас шатает: ни удара, ни блока.',
    finish: 'Добит. Списан одним ударом.',
    // PT 2026-11-20 conditions of the D&D rules
    proneFoe: 'Враг сбит с ног: следующий размен по нему с преимуществом, он бьёт с помехой.',
    proneHero: 'Вас сбили с ног: следующий размен бьёте с помехой, по вам с преимуществом.',
    poisoned: 'Слюна Гнильца в ране: два размена бьёте с помехой.',
    restrained: 'Вас держат: следующий размен бьёте с помехой, по вам с преимуществом.',
    finishBoss: 'Удар прошёл, но хозяин яруса поднимается.'
};

// --- The hero's kit (PT-12): what is in the hands sets the stances of an exchange -----------
// The items, the weapon groups and the kits live in ItemsData.js (ITEM_DB, the items editor writes
// it); here — the indexes the rules read. A kit names groups (any sword with any shield) or a very
// item; Brawl.kitKey() takes the most exact one. brawlIndex() rebuilds the indexes in place: the
// items editor calls it after an edit to simulate fights with numbers that are not saved yet.

/** Weapon groups by id: { id, name, hands: 1 | 2, desc }. @type {Record<string, any>} */
const BRAWL_GROUPS = {};
/** Items that go into a hand (they have a group), by id: { id, name, group, short, dmg, critMul,
 *  cleave, count, desc }. @type {Record<string, any>} */
const BRAWL_ITEMS = {};
/** Their order in the inventory (as in ITEM_DB). @type {string[]} */
const BRAWL_ITEM_ORDER = [];
/** A group's first item (ITEM_DB order): it stands for the group where no item is named — the
 *  gym's quick cycle, the tests, the editor's previews. @type {Record<string, string>} */
const BRAWL_GROUP_BASE = {};
/** Kits by id: { id, hands: refs (group or item ids), name, trait, stances }. A stance: a — blows
 *  (into different zones), b — zones covered, span — the blows go into adjacent zones, blows —
 *  [{ w — a ref of the kit's hands, mul, crit, pierce }] (the last one repeats), guard — % of an
 *  enemy blow a covered zone stops, all — × on every blow when none is blocked, critAll — a crit
 *  only when none is blocked, rest — exchanges before it is ready again, skip — exchanges the hero
 *  sits out after it. @type {Record<string, any>} */
const BRAWL_KITS = {};
/** The gym's quick cycle (G): every kit's hands as items, in ITEM_DB order. @type {string[][]} */
const BRAWL_KIT_CYCLE = [];
/** Consumables for the belt (items that heal), in ITEM_DB order: { id, name, heal, count, desc }. @type {string[]} */
const BRAWL_BELT = [];
/** Every item by id (weapons, consumables, the rest). @type {Record<string, any>} */
const BRAWL_ITEM_DB = {};

function brawlIndex(db) {
    for (const map of [BRAWL_GROUPS, BRAWL_ITEMS, BRAWL_GROUP_BASE, BRAWL_KITS]) for (const k of Object.keys(map)) delete map[k];
    BRAWL_ITEM_ORDER.length = 0;
    BRAWL_KIT_CYCLE.length = 0;
    BRAWL_BELT.length = 0;
    for (const k of Object.keys(BRAWL_ITEM_DB)) delete BRAWL_ITEM_DB[k];
    for (const g of db.groups || []) BRAWL_GROUPS[g.id] = g;
    for (const it of db.items) {
        BRAWL_ITEM_DB[it.id] = it;
        if (it.heal > 0) BRAWL_BELT.push(it.id);
        if (!BRAWL_GROUPS[it.group]) continue;
        BRAWL_ITEMS[it.id] = it;
        BRAWL_ITEM_ORDER.push(it.id);
        if (!BRAWL_GROUP_BASE[it.group]) BRAWL_GROUP_BASE[it.group] = it.id;
    }
    const item = (ref) => (BRAWL_ITEMS[ref] ? ref : BRAWL_GROUP_BASE[ref] || '');
    for (const k of db.kits) {
        BRAWL_KITS[k.id] = k;
        const hands = k.hands.map(item);
        if (hands.every(Boolean)) BRAWL_KIT_CYCLE.push(hands.length === 1 ? [hands[0], hands[0]] : hands);
    }
}

brawlIndex(typeof ITEM_DB !== 'undefined' ? ITEM_DB : { categories: [], groups: [], items: [], kits: [] });
