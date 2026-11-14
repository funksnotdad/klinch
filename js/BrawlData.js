// BrawlData.js — the tables of the «Зоны» exchange (M19, BB-01 from brows-battles.md, a second
// fight to compare with M18 «Дистанция»): the four zones, the hero's main actions, the enemies and
// their habits, the Seal's lines. Data, not code: Brawl.js reads them, the view and the HUD name
// and draw things from them. Scalars (HP, damage, percents) — Constants.js BRAWL_*; here a string
// value names the Brawl.params() key.

/** Zones top to bottom — the same order on both HUD columns and on the enemy figure. */
const BRAWL_ZONES = ['head', 'arms', 'body', 'legs'];

/** @type {Record<string, string>} */
const BRAWL_ZONE_NAMES = { head: 'Голова', arms: 'Руки', body: 'Корпус', legs: 'Ноги' };

/** «бить …» / «пришлось …»: where a blow goes. @type {Record<string, string>} */
const BRAWL_ZONE_TO = { head: 'в голову', arms: 'по рукам', body: 'в корпус', legs: 'по ногам' };

/** The hero's main action of an exchange: one per exchange, chosen together with the zones.
 *  attack — strikes the chosen zone; tech — a technique: no tactics are earned for it, it has a
 *  cooldown or a once-per-fight limit; key — the physical key (KeyboardEvent.code) and its label. */
/** @type {Record<string, any>} */
const BRAWL_ACTIONS = {
    strike: { name: 'Удар', key: 'KeyZ', label: 'Z', attack: true },
    heavy: { name: 'Тяжёлый удар', short: 'Тяжёлый', key: 'KeyX', label: 'X', attack: true, tech: true },
    unsettle: { name: 'Сбить настрой', short: 'Сбить', key: 'KeyC', label: 'C', attack: true, tech: true },
    cover: { name: 'Прикрыться', key: 'KeyV', label: 'V', tech: true },
    rally: { name: 'Собраться', key: 'KeyB', label: 'B', tech: true },
    breathe: { name: 'Перевести дух', short: 'Дух', key: 'KeyN', label: 'N' },
    bandage: { name: 'Бинт', key: 'KeyM', label: 'M' },
    antidote: { name: 'Противоядие', short: 'Противояд.', key: 'Comma', label: ',' },
    none: { name: 'Без удара' }
};

/** Positive fight effects on the enemy: «Сбить настрой» removes one on a landed blow. */
/** @type {Record<string, string>} */
const BRAWL_BUFFS = { fury: 'Азарт', windup: 'Замах', stance: 'Стойка' };

/** Enemies. kind/look — the stand-in (StandIn3D); hp/st — Brawl.params() keys; armor — zone →
 *  params key; ai — the habit (Brawl.plan<Ai>); pose — the silhouette between blows; poses — what
 *  each of its silhouettes looks like in words (the HUD's «что видно»); traits — the
 *  HUD line; first — the Seal's hint on the first meeting (a nudge, not the key). */
/** @type {Record<string, any>} */
const BRAWL_ENEMIES = {
    // Goblin raider: two knives, one goes low; his guard hops — what he covered last time is usually open.
    goblin: {
        name: 'Гоблин-налётчик', kind: 'goblin', look: '', ai: 'goblin', hp: 'goblinHp', st: 'goblinSt', armor: {},
        pose: 'crouch', traits: 'два ножа · бьёт низом · вертлявый',
        poses: { crouch: 'Пригнулся, ножи держит низко' },
        knife1: { legs: 4, body: 1 },          // the first knife's zone weights; the second — any other zone
        first: 'Гоблин вертлявый: защита у него не стоит на месте. Смотрите, что он закрывал.'
    },
    // Гнилец: slow and heavy — a spit with Гниль, or a wind-up that tells the half of the next swing.
    rotter: {
        name: 'Гнилец', kind: 'rotter', look: '', ai: 'rotter', hp: 'rotterHp', st: 'rotterSt', armor: { body: 'rotterArmorBody' },
        pose: 'neutral', traits: 'медленный · размах · брюхо вязкое',
        poses: { neutral: 'Стоит, покачивается', hunch: 'Сгорбился, что-то жуёт', overhead: 'Руки занесены над головой', crouch: 'Присел, руки опущены к полу' },
        first: 'Гнилец медленный: руки заносит заранее. Брюхо вязкое — меч в нём вязнет.'
    },
    // Мародёр: reads you — covers where you struck, strikes where you seldom cover; a guard, then he runs with the bag.
    marauder: {
        name: 'Мародёр', kind: 'goblin', look: 'marauder', ai: 'marauder', hp: 'marauderHp', st: 'marauderSt', armor: {},
        pose: 'neutral', traits: 'хитрый · помнит ваши удары · ваш мешок',
        poses: { neutral: 'Стоит ровно, меч наготове', crouch: 'Присел в Стойку, меч перед собой', stagger: 'Пятится к выходу' },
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
    broken: 'Стойкость на нуле: следующий размен — без блока.',
    caught: 'Подрезан. Мешок остаётся в помещении.',
    fury: 'Гоблин вошёл в азарт. Ножи злее.',
    windup: 'Замах занесён. Размах — следующим разменом.',
    unsettled: 'Настрой сбит. Вносим в опись.',
    stance: 'Мародёр в Стойке. Урон по нему — вполовину.',
    flee: 'Мародёр пятится к выходу. С вашим мешком.'
};
