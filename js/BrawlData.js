// BrawlData.js — the tables of the «Зоны» exchange (M19, BB-01 from brows-battles.md, a second fight
// to compare with M18 «Дистанция»): the four zones, the enemies with their own ways to attack and to
// defend, the Seal's lines. Data, not code: Brawl.js reads them, the view and the HUD name and draw
// things from them. Scalars (HP, damage, percents) — Constants.js BRAWL_*; here a string value names
// the Brawl.params() key.
// PT-11: zones only — no tactics, techniques, healing or Стойкость until the next iterations.

/** Zones top to bottom — the same order on both HUD columns and on the enemy figure. */
const BRAWL_ZONES = ['head', 'arms', 'body', 'legs'];

/** @type {Record<string, string>} */
const BRAWL_ZONE_NAMES = { head: 'Голова', arms: 'Руки', body: 'Корпус', legs: 'Ноги' };

/** «бить …»: where a blow goes. @type {Record<string, string>} */
const BRAWL_ZONE_TO = { head: 'в голову', arms: 'по рукам', body: 'в корпус', legs: 'по ногам' };

/** «закрыл …»: what a guard covers. @type {Record<string, string>} */
const BRAWL_ZONE_COVER = { head: 'голову', arms: 'руки', body: 'корпус', legs: 'ноги' };

/** Enemies. kind/look — the stand-in (StandIn3D); hp — Brawl.params() key; reach — the zones its
 *  weapon gets to; armor — zone → params key (damage it takes off); ai — the habit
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
        name: 'Гнилец', short: 'Гнилец', kind: 'rotter', look: '', ai: 'rotter', hp: 'rotterHp', armor: { body: 'rotterArmorBody' },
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
