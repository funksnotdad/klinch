// DuelData.js — the duel's tables: attacks, poses, enemies and the response matrix. Data, not
// code: Duel.js reads them, the view and the HUD name and draw things from them.
// Sectors are sides of the PLAYER'S SCREEN (GDD §3.2), not the enemy's anatomy.
// Every attack has its own SHADOW (a stroke shape drawn before the choice); an enemy has its
// own attacks, so its shadows are its own (PT-01 decision: shadows instead of the 50/50 cards).
// Scalars (HP, Posture, damage, costs) — Constants.js, DUEL_*.

/** Attacks. type — the matrix row: chop (has a sector — only the matching block stops it),
 *  thrust, grab, feint. shadow — the stroke shape (DuelView); hint — what answers it. */
const DUEL_ATTACKS = {
    chop_top: { name: 'Рубящий Верх', type: 'chop', sector: 'top', shadow: 'arc', hint: 'блок ↑' },
    chop_right: { name: 'Рубящий Право', type: 'chop', sector: 'right', shadow: 'arc', hint: 'блок →' },
    chop_left: { name: 'Рубящий Лево', type: 'chop', sector: 'left', shadow: 'arc', hint: 'блок ←' },
    thrust: { name: 'Тычок', type: 'thrust', sector: '', shadow: 'spear', hint: 'уклон' },
    grab: { name: 'Захват', type: 'grab', sector: '', shadow: 'claw', hint: 'толчок' },
    feint: { name: 'Обманка', type: 'feint', sector: '', shadow: 'zigzag', hint: 'уклон или толчок' },
    rot_slam: { name: 'Гнилой удар сверху', type: 'chop', sector: 'top', shadow: 'slam', hint: 'блок ↑' },
    rot_bite: { name: 'Укус', type: 'grab', sector: '', shadow: 'bite', hint: 'толчок' },
    rot_lurch: { name: 'Бросок', type: 'thrust', sector: '', shadow: 'lurch', hint: 'уклон' },
    rot_rake: { name: 'Загрёб слева', type: 'chop', sector: 'left', shadow: 'rake', hint: 'блок ←' }
};

/** Shadow shapes in words (the legend). */
const DUEL_SHADOW_NAMES = {
    arc: 'дуга', spear: 'копьё', claw: 'когти', zigzag: 'зигзаг',
    slam: 'тяжёлая дуга с каплями', bite: 'челюсти', lurch: 'волна', rake: 'три борозды'
};

/** Poses: names and the stand-in's silhouette (StandIn3D). What they can hide is per enemy. */
const DUEL_POSES = {
    overhead: { name: 'Оружие над головой' },
    weight_right: { name: 'Вес вправо' },
    crouch: { name: 'Присел, свободная рука у пояса' },
    hunch: { name: 'Сгорбился, раскачивается' }
};

/** Enemies: the pose cycle, each pose hides one of two attacks (weights 1:1, GDD §5.1);
 *  tutorialFirst — the exact attack of the very first turn. Numbers — Constants.js. */
const DUEL_ENEMIES = {
    goblin: {
        name: 'Гоблин-налётчик', tutorialFirst: '',
        cycle: [
            { pose: 'overhead', a: 'chop_top', b: 'feint' },
            { pose: 'weight_right', a: 'chop_right', b: 'thrust' },
            { pose: 'crouch', a: 'grab', b: 'chop_left' }
        ]
    },
    rotter: {
        name: 'Гнилец', tutorialFirst: 'rot_slam',
        cycle: [
            { pose: 'overhead', a: 'rot_slam', b: 'rot_bite' },
            { pose: 'hunch', a: 'rot_lurch', b: 'rot_rake' }
        ]
    }
};

/** Response matrix (GDD §5.3): hp — share of the enemy's base damage taken as HP; heroExtra —
 *  hero Posture lost on top of the HP loss; enemyLoss — enemy Posture lost. Block on a chop
 *  checks the sector (blockOk / blockBad); the other types ignore it. none — the decision
 *  timer ran out: the clash happens without any defence (PT-01). */
const DUEL_MATRIX = {
    chop: { blockOk: { hp: 0, enemyLoss: 12 }, blockBad: { hp: 0.6 }, dodge: { hp: 0.6 }, shove: { hp: 0.6, enemyLoss: 10 }, none: { hp: 1 } },
    thrust: { blockOk: { hp: 1 }, blockBad: { hp: 1 }, dodge: { hp: 0 }, shove: { hp: 1 }, none: { hp: 1 } },
    grab: { blockOk: { hp: 1, heroExtra: 20 }, blockBad: { hp: 1, heroExtra: 20 }, dodge: { hp: 1, heroExtra: 20 }, shove: { hp: 0, enemyLoss: 15 }, none: { hp: 1, heroExtra: 20 } },
    feint: { blockOk: { hp: 0.6, heroExtra: 10 }, blockBad: { hp: 0.6, heroExtra: 10 }, dodge: { hp: 0, enemyLoss: 6 }, shove: { hp: 0, enemyLoss: 10 }, none: { hp: 1 } }
};

/** Seal remarks (dry bookkeeping humour, GDD §11.1). */
const DUEL_SEAL_LINES = {
    win: 'Расход принят. Враг списан.',
    death: 'Возврат оформлен. Расходы приложены.',
    inspect: 'Сведения куплены. Заряд — в счёт оплаты.',
    stagger: 'Равновесие утрачено. Вносим в опись.',
    opportunity: 'Враг без опоры. Можно закрывать счёт.',
    timeout: 'Решение не поступило. Сшибка без защиты.',
    lamp: 'В описи помещения — лампа на цепи. Можно обрушить на должника.',
    potion: 'Зелье выдано. Действует в рассрочку.',
    chain: 'Имущество помещения применено. Без возврата.',
    chainBreak: 'Лампа списана. Враг без опоры, атака не состоялась.',
    retreat: 'Отход оформлен: сперва пережить удар, своего не будет.',
    back: 'Возврат в помещение. Счёт не закрыт.'
};
