// BrawlData.js — the tables of the «Зоны» exchange (M19, BB-01 from brows-battles.md, a second fight
// to compare with M18 «Дистанция»): the four zones, the enemies with their own ways to attack and to
// defend, the Seal's lines. Data, not code: Brawl.js reads them, the view and the HUD name and draw
// things from them. Scalars (HP, damage, percents) — Constants.js BRAWL_*; here a string value names
// the Brawl.params() key.
// PT-11: zones only — no tactics, techniques, healing or Стойкость until the next iterations.
// PT-12: the hero's kit (what is in the hands) sets the stances — how many blows and guards an
// exchange takes and with what multipliers; the gym's inventory equips it.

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
 *  first — the Seal's hint on the first meeting. */
/** @type {Record<string, any>} */
const BRAWL_ENEMIES = {
    // Goblin raider: short, two knives — two zones an exchange, never the head; a hopping guard.
    goblin: {
        name: 'Гоблин-налётчик', short: 'Гоблин', kind: 'goblin', look: '', ai: 'goblin', hp: 'goblinHp', armor: {},
        reach: ['arms', 'body', 'legs'], knife1: { legs: 4, body: 2, arms: 1 },
        pose: 'crouch', poses: { crouch: 'Пригнулся, ножи держит низко' },
        attack: 'два ножа — в две зоны за размен; низкий: до головы не достаёт',
        defense: 'вертлявый: одно и то же дважды подряд не закрывает',
        first: 'Гоблин низкий: ножом до головы не дотянется. Смотрите, что он закрывал.'
    },
    // Гнилец: slow and big — a spit, or a wind-up that shows the half of the next exchange's swing.
    rotter: {
        name: 'Гнилец', short: 'Гнилец', kind: 'rotter', look: '', ai: 'rotter', hp: 'rotterHp', armor: { body: 'rotterBodyPct' },
        reach: ['head', 'arms', 'body', 'legs'],
        pose: 'neutral', poses: { neutral: 'Стоит, покачивается', hunch: 'Сгорбился, набирает слюну', overhead: 'Руки занесены над головой', crouch: 'Присел, руки опущены к полу' },
        attack: 'плевок; или замах — потом тяжёлый размах (верх или низ — по позе)',
        defense: 'брюхо вязкое — в корпус вполсилы; на замахе не закрывается',
        first: 'Гнилец медленный: руки заносит заранее. Брюхо вязкое — меч в нём вязнет.'
    },
    // Мародёр: reads you — covers where you struck, strikes where you seldom cover; runs with the bag.
    marauder: {
        name: 'Мародёр', short: 'Мародёр', kind: 'goblin', look: 'marauder', ai: 'marauder', hp: 'marauderHp', armor: {},
        reach: ['head', 'arms', 'body', 'legs'],
        pose: 'neutral', poses: { neutral: 'Стоит ровно, меч наготове', stagger: 'Пятится к выходу' },
        attack: 'меч, достаёт везде; бьёт, где вы давно не закрывались',
        defense: 'закрывает, куда вы били в прошлый раз; ранен — удирает',
        first: 'Мародёр помнит, куда вы били и что закрывали. Не повторяйтесь.'
    }
};

/** The enemies' blows on screen: the stand-in's strike by zone (StandIn3D tracks). */
/** @type {Record<string, string>} */
const BRAWL_STRIKE_ANIMS = { head: 'chop_top', arms: 'chop_right', body: 'thrust', legs: 'grab' };

/** The Seal's remarks (dry bookkeeping humour, GDD §11.1). */
const BRAWL_SEAL_LINES = {
    win: 'Расход принят. Враг списан.',
    clean: 'Чисто. Ни одной царапины в описи.',
    death: 'Возврат оформлен. Расходы приложены.',
    mutual: 'Взаимный расчёт. Награды нет, расходы есть.',
    fled: 'Мародёр ушёл. Мешок списан в убыток.',
    retreat: 'Отход оформлен. Награды нет.',
    limit: 'Двадцать четыре размена. Бой снят с учёта.',
    timeout: 'Время вышло. Закрыт корпус, удара нет.',
    timeout2: 'Второй пропуск подряд. Оформляем отход.',
    caught: 'Подрезан. Мешок остаётся в помещении.',
    windup: 'Замах занесён. Размах — следующим разменом.',
    flee: 'Мародёр пятится к выходу. С вашим мешком. Ноги — его слабое место.'
};

// --- The hero's kit (PT-12): what is in the hands sets the stances of an exchange -----------

/** Items in the gym's inventory. short — the blow's name on a stance; dmg / cleave — Brawl.params()
 *  keys: the blow's base damage and the share of it a blocked blow still cuts through (axes); count — how many lie in the inventory;
 *  two — takes both hands; trait — one line about it (the inventory tile). 'fist' is an empty hand. */
/** @type {Record<string, any>} */
const BRAWL_ITEMS = {
    fist: { name: 'Пусто', short: 'кулак', dmg: 'fistDmg', count: 2, trait: 'кулак: слабый удар' },
    sword: { name: 'Меч', short: 'меч', dmg: 'weapon', count: 2, trait: 'ровный удар, блок полный' },
    knife: { name: 'Нож', short: 'нож', dmg: 'knifeDmg', count: 2, trait: 'слабый, но может критовать' },
    axe: { name: 'Топор', short: 'топор', dmg: 'axeDmg', cleave: 'axeCleavePct', count: 2, trait: 'рубит сквозь блок' },
    shield: { name: 'Щит', short: 'щит', dmg: 'bashDmg', count: 1, trait: 'лишний блок, толчок слабый' },
    sword2h: { name: 'Двуручный меч', short: 'меч', dmg: 'sword2hDmg', count: 1, two: true, trait: 'сильный удар, обе руки' },
    axe2h: { name: 'Двуручный топор', short: 'топор', dmg: 'axe2hDmg', cleave: 'axe2hCleavePct', count: 1, two: true, trait: 'страшный удар сквозь блок' }
};

/** The inventory's tiles, in order. */
const BRAWL_ITEM_ORDER = ['fist', 'sword', 'knife', 'axe', 'shield', 'sword2h', 'axe2h'];

/** Which item names a kit first: the kit's key is the two hands sorted by this order. */
const BRAWL_HAND_RANK = ['sword2h', 'axe2h', 'sword', 'axe', 'knife', 'shield', 'fist'];

/** Kits: hands → stances. A stance: a — blows (into different zones), b — zones covered;
 *  blows — each blow's item and multiplier (the last entry repeats for the rest), crit — % chance
 *  that a landed knife blow is a crit (×critPct; 100 — always); guard — the share of an enemy blow
 *  a covered zone stops (1 — all of it); all — the multiplier on every blow when all of them land;
 *  label — the stance button. The first stance is the kit's default. */
/** @type {Record<string, { name: string, trait: string, stances: any[] }>} */
const BRAWL_KITS = {
    // The user's rules (PT-12): sword, sword and shield, fists, two swords, two knives, one knife.
    'sword+fist': { name: 'Меч', trait: 'одна рука свободна', stances: [
        { id: 'a1b1', a: 1, b: 1, blows: [{ w: 'sword' }], label: 'Удар и блок' },
        { id: 'a2', a: 2, b: 0, blows: [{ w: 'sword', mul: 0.5 }], label: 'Два удара по ½' },
        { id: 'b2', a: 0, b: 2, blows: [], label: 'Два блока' }] },
    'sword+shield': { name: 'Меч и щит', trait: 'щит закрывает вторую зону', stances: [
        { id: 'a1b2', a: 1, b: 2, blows: [{ w: 'sword' }], label: 'Удар и два блока' },
        { id: 'a1b1', a: 1, b: 1, blows: [{ w: 'sword', mul: 1.2 }], label: 'Удар ×1,2 и блок' }] },
    'fist+fist': { name: 'Кулаки', trait: 'без оружия: удар слабый, блок держит не всё', stances: [
        { id: 'a1b1', a: 1, b: 1, blows: [{ w: 'fist' }], guard: 0.5, label: 'Удар и блок' },
        { id: 'a2', a: 2, b: 0, blows: [{ w: 'fist', mul: 1.5 }], label: 'Два удара' },
        { id: 'b2', a: 0, b: 2, blows: [], guard: 0.8, label: 'Два блока' }] },
    'sword+sword': { name: 'Два меча', trait: 'оба удара прошли — ×1,2', stances: [
        { id: 'a1b1', a: 1, b: 1, blows: [{ w: 'sword' }], label: 'Удар и блок' },
        { id: 'a2', a: 2, b: 0, blows: [{ w: 'sword' }], all: 1.2, label: 'Два удара' },
        { id: 'b2', a: 0, b: 2, blows: [], label: 'Два блока' }] },
    'knife+knife': { name: 'Два ножа', trait: 'меньше ударов — чаще крит; один удар — всегда крит', stances: [
        { id: 'a2b1', a: 2, b: 1, blows: [{ w: 'knife', crit: 50 }], label: 'Два удара и блок' },
        { id: 'a4', a: 4, b: 0, blows: [{ w: 'knife', crit: 0 }], label: 'Четыре удара' },
        { id: 'a3', a: 3, b: 0, blows: [{ w: 'knife', crit: 25 }], label: 'Три удара' },
        { id: 'a1b1', a: 1, b: 1, blows: [{ w: 'knife', crit: 100 }], label: 'Удар и блок' }] },
    'knife+fist': { name: 'Нож', trait: 'как два ножа, но урон ×0,8, крит реже, блок 75%', stances: [
        { id: 'a2b1', a: 2, b: 1, blows: [{ w: 'knife', mul: 0.8, crit: 30 }], guard: 0.75, label: 'Два удара и блок' },
        { id: 'a4', a: 4, b: 0, blows: [{ w: 'knife', mul: 0.8, crit: 0 }], label: 'Четыре удара' },
        { id: 'a3', a: 3, b: 0, blows: [{ w: 'knife', mul: 0.8, crit: 15 }], label: 'Три удара' },
        { id: 'a1b1', a: 1, b: 1, blows: [{ w: 'knife', mul: 0.8, crit: 60 }], guard: 0.75, label: 'Удар и блок' }] },
    // By analogy (the agent, PT-12): the rest of the inventory.
    'sword+knife': { name: 'Меч и нож', trait: 'нож в левой — добить или отвести удар', stances: [
        { id: 'a1b1', a: 1, b: 1, blows: [{ w: 'sword' }], label: 'Удар и блок' },
        { id: 'a2', a: 2, b: 0, blows: [{ w: 'sword' }, { w: 'knife', crit: 50 }], label: 'Меч и нож' },
        { id: 'a1b2', a: 1, b: 2, blows: [{ w: 'sword' }], guard: 0.75, label: 'Удар и два блока' }] },
    'shield+fist': { name: 'Щит', trait: 'без оружия: толчок щитом, зато два блока', stances: [
        { id: 'a1b2', a: 1, b: 2, blows: [{ w: 'shield' }], label: 'Толчок и два блока' },
        { id: 'a2b1', a: 2, b: 1, blows: [{ w: 'shield' }, { w: 'fist' }], label: 'Толчок, кулак, блок' }] },
    'knife+shield': { name: 'Нож и щит', trait: 'щит сковывает: не больше двух ударов, крит реже', stances: [
        { id: 'a1b2', a: 1, b: 2, blows: [{ w: 'knife', crit: 35 }], label: 'Удар и два блока' },
        { id: 'a2b1', a: 2, b: 1, blows: [{ w: 'knife', crit: 15 }], label: 'Два удара и блок' }] },
    'axe+fist': { name: 'Топор', trait: 'рубит сквозь блок; сам блокирует хуже', stances: [
        { id: 'a1b1', a: 1, b: 1, blows: [{ w: 'axe' }], guard: 0.75, label: 'Удар и блок' },
        { id: 'a2', a: 2, b: 0, blows: [{ w: 'axe', mul: 0.5 }], label: 'Два удара по ½' },
        { id: 'b2', a: 0, b: 2, blows: [], guard: 0.75, label: 'Два блока' }] },
    'axe+axe': { name: 'Два топора', trait: 'тяжело: два удара по 0,8; блок хуже', stances: [
        { id: 'a1b1', a: 1, b: 1, blows: [{ w: 'axe' }], guard: 0.75, label: 'Удар и блок' },
        { id: 'a2', a: 2, b: 0, blows: [{ w: 'axe', mul: 0.8 }], label: 'Два удара' },
        { id: 'b2', a: 0, b: 2, blows: [], guard: 0.75, label: 'Два блока' }] },
    'sword+axe': { name: 'Меч и топор', trait: 'бьёт топором, закрывается мечом', stances: [
        { id: 'a1b1', a: 1, b: 1, blows: [{ w: 'axe' }], label: 'Топор и блок' },
        { id: 'a2', a: 2, b: 0, blows: [{ w: 'axe' }, { w: 'sword' }], label: 'Топор и меч' },
        { id: 'b2', a: 0, b: 2, blows: [], label: 'Два блока' }] },
    'axe+knife': { name: 'Топор и нож', trait: 'топор рубит, нож добивает; блок хуже', stances: [
        { id: 'a1b1', a: 1, b: 1, blows: [{ w: 'axe' }], guard: 0.75, label: 'Удар и блок' },
        { id: 'a2', a: 2, b: 0, blows: [{ w: 'axe' }, { w: 'knife', crit: 50 }], label: 'Топор и нож' },
        { id: 'b2', a: 0, b: 2, blows: [], guard: 0.75, label: 'Два блока' }] },
    'axe+shield': { name: 'Топор и щит', trait: 'как меч и щит, но рубит сквозь блок', stances: [
        { id: 'a1b2', a: 1, b: 2, blows: [{ w: 'axe' }], label: 'Удар и два блока' },
        { id: 'a1b1', a: 1, b: 1, blows: [{ w: 'axe', mul: 1.2 }], label: 'Удар ×1,2 и блок' }] },
    'sword2h': { name: 'Двуручный меч', trait: 'длинный клинок: сильный удар, широкая защита', stances: [
        { id: 'a1b1', a: 1, b: 1, blows: [{ w: 'sword2h' }], label: 'Удар и блок' },
        { id: 'a2', a: 2, b: 0, blows: [{ w: 'sword2h', mul: 0.6 }], label: 'Широкий взмах' },
        { id: 'b2', a: 0, b: 2, blows: [], label: 'Два блока' }] },
    'axe2h': { name: 'Двуручный топор', trait: 'удар сквозь любой блок; древком держит половину', stances: [
        { id: 'a1b1', a: 1, b: 1, blows: [{ w: 'axe2h' }], guard: 0.5, label: 'Удар и блок' },
        { id: 'a1', a: 1, b: 0, blows: [{ w: 'axe2h', mul: 1.3 }], label: 'Всем весом ×1,3' }] }
};

/** The gym's quick cycle (G): every kit, in the order the user listed them. */
const BRAWL_KIT_CYCLE = [['sword', 'fist'], ['sword', 'shield'], ['fist', 'fist'], ['sword', 'sword'], ['knife', 'fist'], ['knife', 'knife'],
    ['sword', 'knife'], ['shield', 'fist'], ['knife', 'shield'], ['axe', 'fist'], ['axe', 'axe'], ['axe', 'sword'], ['axe', 'knife'],
    ['axe', 'shield'], ['axe2h', 'axe2h'], ['sword2h', 'sword2h']];
