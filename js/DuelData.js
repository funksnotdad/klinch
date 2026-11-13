// DuelData.js — the duel's tables (GDD v0.4 §5): attacks, poses, enemies and the response
// matrix. Data, not code: Duel.js reads them, the view and the HUD name things from them.
// Sectors are sides of the PLAYER'S SCREEN (GDD §3.2), not the enemy's anatomy.
// Scalars (HP, Posture, damage, costs) — Constants.js, DUEL_*.

/** Attack types: chop (has a sector — only the right block stops it), thrust, grab, feint. */
const DUEL_ATTACKS = {
    chop_top: { name: 'Рубящий Верх', type: 'chop', sector: 'top' },
    chop_right: { name: 'Рубящий Право', type: 'chop', sector: 'right' },
    chop_left: { name: 'Рубящий Лево', type: 'chop', sector: 'left' },
    thrust: { name: 'Тычок', type: 'thrust', sector: '' },
    grab: { name: 'Захват', type: 'grab', sector: '' },
    feint: { name: 'Обманка', type: 'feint', sector: '' }
};

/** A pose narrows the hidden attack to two variants, weights 1:1 (GDD §5.1). */
const DUEL_POSES = {
    overhead: { name: 'Оружие над головой', a: 'chop_top', b: 'feint' },
    weight_right: { name: 'Вес вправо', a: 'chop_right', b: 'thrust' },
    crouch: { name: 'Присел, свободная рука у пояса', a: 'grab', b: 'chop_left' }
};

/** Enemies: pose cycle and the tutorial first attack. Numbers — Constants.js. */
const DUEL_ENEMIES = {
    goblin: { name: 'Гоблин-налётчик', poses: ['overhead', 'weight_right', 'crouch'], tutorialFirst: '' },
    rotter: { name: 'Гнилец', poses: ['overhead'], tutorialFirst: 'chop_top' }
};

/** Response matrix (GDD §5.3): hp — share of the enemy's base damage taken as HP; heroExtra —
 *  hero Posture lost on top of the HP loss; enemyLoss — enemy Posture lost. Block on a chop
 *  checks the sector (blockOk / blockBad); the other types ignore the sector. */
const DUEL_MATRIX = {
    chop: { blockOk: { hp: 0, enemyLoss: 12 }, blockBad: { hp: 0.6 }, dodge: { hp: 0.6 }, shove: { hp: 0.6, enemyLoss: 10 } },
    thrust: { blockOk: { hp: 1 }, blockBad: { hp: 1 }, dodge: { hp: 0 }, shove: { hp: 1 } },
    grab: { blockOk: { hp: 1, heroExtra: 20 }, blockBad: { hp: 1, heroExtra: 20 }, dodge: { hp: 1, heroExtra: 20 }, shove: { hp: 0, enemyLoss: 15 } },
    feint: { blockOk: { hp: 0.6, heroExtra: 10 }, blockBad: { hp: 0.6, heroExtra: 10 }, dodge: { hp: 0, enemyLoss: 6 }, shove: { hp: 0, enemyLoss: 10 } }
};

/** Seal remarks (dry bookkeeping humour, GDD §11.1). */
const DUEL_SEAL_LINES = {
    win: 'Расход принят. Враг списан.',
    death: 'Возврат оформлен. Расходы приложены.',
    inspect: 'Сведения куплены. Удар — в счёт оплаты.',
    stagger: 'Равновесие утрачено. Вносим в опись.',
    opportunity: 'Враг без опоры. Можно закрывать счёт.'
};
