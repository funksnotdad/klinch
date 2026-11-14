// FightData.js — the tables of the «Дистанция» fight (M18): enemy intents, the enemies and their
// choice of intent by distance, the Seal's lines. Data, not code: Fight.js reads them, the view
// and the HUD name and draw things from them. Scalars (HP, damage) — Constants.js FIGHT_*;
// here `dmg` names the Fight.params() key.
//
// Distance: 1 — Клинч (close, the sword cannot swing — the hilt works), 2 — Рядом (sword range),
// 3 — Далеко (out of reach). An intent is what the enemy does at the end of the hero's turn:
//   move   — steps toward the hero (+) or away (−) before the blow;
//   reach  — the distances (after the move) the blow lands on; dmg — its Fight.params() key;
//   after  — a distance change after the blow (+ the hero is shoved / the enemy hops away);
//   stance — the enemy guards during the hero's turn: every Удар (and Встречный) is parried
//            and answered with FIGHT_MARAUDER_RIPOSTE;
//   next   — the intent forced on the next turn (a wind-up); flee / escape — the Marauder's run;
//   rot    — max HP lost until Привал; ranged — a thrown thing to draw (knife | spit);
//   pose / anim — the stand-in's silhouette while the intent shows and its blow (StandIn3D).

/** @type {Record<string, any>} */
const FIGHT_INTENTS = {
    // Goblin raider: fast, a knife — lethal close, throws from afar.
    g_dash: { name: 'Рывок', icon: '⇥', move: 2, reach: [1], dmg: 'goblinDash', pose: 'crouch', anim: 'thrust',
        desc: 'бросается вплотную и бьёт ножом' },
    g_throw: { name: 'Метает нож', icon: '➶', reach: [2, 3], dmg: 'goblinThrow', ranged: 'knife', pose: 'weight_right', anim: 'chop_right',
        desc: 'нож долетит до «Рядом» и «Далеко»' },
    g_step: { name: 'Подшаг', icon: '↧', move: 1, reach: [1], dmg: 'goblinStep', pose: 'crouch', anim: 'thrust',
        desc: 'шагает вплотную и колет' },
    g_hop: { name: 'Отскок', icon: '↥', move: -1, pose: 'neutral',
        desc: 'отпрыгивает назад, не бьёт' },
    g_cut: { name: 'Режет', icon: '⚔', reach: [1], dmg: 'goblinCut', pose: 'weight_right', anim: 'chop_right',
        desc: 'режет вплотную' },
    g_cutHop: { name: 'Полоснул и прочь', icon: '⚔↥', reach: [1], dmg: 'goblinCutHop', after: -2, pose: 'neutral', anim: 'chop_left',
        desc: 'полоснёт вплотную и отскочит на «Далеко»' },
    g_chase: { name: 'Режет вдогон', icon: '⚔↧', move: 1, reach: [1], dmg: 'goblinChase', pose: 'weight_right', anim: 'chop_right',
        desc: 'режет вплотную; отступите на шаг — догонит' },

    // Гнилец: viscous and heavy — slow, the sword sticks in it, a wide swing after a wind-up.
    r_spit: { name: 'Плевок гнилью', icon: '☄', reach: [2, 3], dmg: 'rotterSpit', ranged: 'spit', pose: 'hunch', anim: 'rot_lurch',
        desc: 'плевок долетит до «Рядом» и «Далеко»' },
    r_shamble: { name: 'Ковыляет', icon: '↧', move: 1, pose: 'hunch',
        desc: 'подходит на шаг, не бьёт' },
    r_windup: { name: 'Замах', icon: '◠', next: 'r_swing', pose: 'overhead',
        desc: 'заносит руки — этот ход не бьёт, следующий — «Размах»' },
    r_swing: { name: 'Размах', icon: '⌒', reach: [1, 2], dmg: 'rotterSwing', pose: 'overhead', anim: 'rot_slam',
        desc: 'широкий удар по «Клинчу» и «Рядом»' },
    r_grab: { name: 'Хватка', icon: '⊃', move: 1, reach: [1], dmg: 'rotterBite', rot: 'rotterRot', pose: 'hunch', anim: 'rot_bite',
        desc: 'тянется на шаг и вцепляется: укус и Гниль (−макс. HP до Привала)' },

    // Мародёр: clever — a sword at «Рядом», the hilt close, a guard, and he runs with your bag.
    m_approach: { name: 'Сближается в Стойке', icon: '⛉↧', move: 1, stance: true, pose: 'crouch',
        desc: 'подходит на шаг под защитой: удар отобьёт' },
    m_lunge: { name: 'Выпад', icon: '⇥', move: 1, reach: [1, 2], dmg: 'marauderLunge', pose: 'weight_right', anim: 'thrust',
        desc: 'шагает и колет: достанет везде, без защиты' },
    m_strike: { name: 'Широкий удар', icon: '⚔', reach: [1, 2], dmg: 'marauderStrike', pose: 'overhead', anim: 'chop_top',
        desc: 'рубит наотмашь: достанет на «Рядом» и в «Клинче»' },
    m_stance: { name: 'Стойка', icon: '⛉', stance: true, pose: 'crouch',
        desc: 'ждёт удара: отобьёт и ответит' },
    m_hilt: { name: 'Эфес', icon: '✊', reach: [1], dmg: 'marauderHilt', pose: 'weight_right', anim: 'thrust',
        desc: 'бьёт эфесом вплотную' },
    m_shove: { name: 'Отпихивает', icon: '⇤', reach: [1], dmg: 'marauderShove', after: 1, pose: 'weight_right', anim: 'grab',
        desc: 'толкнёт вплотную и отбросит на «Рядом»' },
    m_flee: { name: 'Бегство', icon: '↥↥', move: -2, flee: true, pose: 'neutral',
        desc: 'бежит на «Далеко» — следующим ходом уйдёт с мешком' },
    m_escape: { name: 'Уходит с мешком', icon: '⇡', escape: true, pose: 'neutral',
        desc: 'уйдёт, если вы не вплотную' }
};

/** Enemies. kind/look — the stand-in (StandIn3D); hp — Fight.params() key; sword/hilt/counter —
 *  the keys of the damage the hero's sword at «Рядом», the hilt in «Клинч» and Встречный deal
 *  to it; heavy — Толчок and Захват do not work; fleeAt — the Marauder runs at this HP or lower;
 *  ai — intent weights by the distance at the moment of choosing; first — the Seal's hint on
 *  the first meeting. */
/** @type {Record<string, any>} */
const FIGHT_ENEMIES = {
    goblin: {
        name: 'Гоблин-налётчик', kind: 'goblin', look: '', traits: 'быстрый · нож вплотную · метает',
        hp: 'goblinHp', sword: 'swordDmg', hilt: 'hiltDmg', counter: 'counterDmg',
        ai: { 3: { g_dash: 3, g_throw: 2 }, 2: { g_step: 3, g_hop: 1, g_throw: 1 }, 1: { g_cut: 2, g_cutHop: 2, g_chase: 2 } },
        first: 'Гоблин быстрый: рывком входит вплотную. Не гоняйтесь — встречайте.'
    },
    rotter: {
        name: 'Гнилец', kind: 'rotter', look: '', traits: 'вязкий: меч −, эфес + · тяжёлый',
        hp: 'rotterHp', sword: 'rotterSword', hilt: 'rotterHilt', counter: 'rotterSword', heavy: true,
        ai: { 3: { r_spit: 3, r_shamble: 2 }, 2: { r_windup: 3, r_spit: 1, r_shamble: 1 }, 1: { r_grab: 3, r_windup: 2 } },
        first: 'Гнилец мягкий: меч вязнет. Лезьте под замах — бейте эфесом.'
    },
    marauder: {
        name: 'Мародёр', kind: 'goblin', look: 'marauder', traits: 'хитрый · Стойка · ваш мешок',
        hp: 'marauderHp', sword: 'swordDmg', hilt: 'hiltDmg', counter: 'counterDmg', fleeAt: 'marauderFleeAt',
        ai: { 3: { m_approach: 1, m_lunge: 1 }, 2: { m_strike: 3, m_stance: 1 }, 1: { m_hilt: 2, m_shove: 1, m_stance: 2 } },
        first: 'Мародёр хитёр: в Стойку не бейте — хватайте или роняйте лампу. И не отпускайте.'
    }
};

/** Distance names, near to far. */
const FIGHT_DIST = ['', 'Клинч', 'Рядом', 'Далеко'];

/** The hero's actions: label, Дыхание cost, key hint. */
/** @type {Record<string, any>} */
const FIGHT_ACTIONS = {
    forward: { name: 'Вперёд', cost: 1, key: 'W' },
    back: { name: 'Назад', cost: 1, key: 'S' },
    strike: { name: 'Удар', cost: 1, key: 'Пробел' },
    push: { name: 'Толчок', cost: 1, key: 'F' },
    counter: { name: 'Встречный', cost: 2, key: 'C' },
    grab: { name: 'Захват', cost: 2, key: 'G' },
    lamp: { name: 'Лампа', cost: 1, key: 'L' },
    potion: { name: 'Зелье', cost: 0, key: 'Q' }
};

/** The Seal's remarks (dry bookkeeping humour, GDD §11.1). */
const FIGHT_SEAL_LINES = {
    win: 'Расход принят. Враг списан.',
    clean: 'Чисто. Ни одной царапины в описи.',
    death: 'Возврат оформлен. Расходы приложены.',
    retreat: 'Отход оформлен. Счёт не закрыт — враг ждёт.',
    back: 'Возврат в помещение. Счёт не закрыт.',
    fled: 'Мародёр ушёл. Мешок списан в убыток.',
    lamp: 'В описи помещения — лампа на цепи над «Далеко».',
    lampUsed: 'Имущество помещения применено. Без возврата.',
    potion: 'Зелье выдано. Действует в рассрочку.',
    parry: 'Удар в Стойку. Вносим в опись: ответ получен.',
    held: 'Захвачен. Следующий удар — вдвойне.',
    caught: 'Мародёр загнан. Уйти не вышло.'
};
