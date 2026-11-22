// QuestData.js — the quest journal (M21, #60): who gave a task, why (two or three lines — not the
// whole talk), its steps, the reward. A step is done by the profile's state (Sortie.js): done(p);
// count(p) — progress shown next to it; when(p) — the task is in the journal only then. main — the
// story's line, first in the list. take — the task is given in a talk (TownScene deed take:<id>): in
// the journal once taken or done. Lines are placeholders until STORY.md.

// M24 the prologue's stages, in order (Sortie.newProfile: prologue): a step of the prologue is done
// once the stage has gone past it.
const PROLOGUE_STAGES = ['cellar', 'slab', 'road', 'back', 'night', 'morning', 'done'];
const prologuePast = (p, st) => PROLOGUE_STAGES.indexOf(p.prologue || 'done') > PROLOGUE_STAGES.indexOf(st);

/** @type {{ id: string, title: string, giver: string, main?: boolean, take?: boolean, text: string, when?: (p: any) => boolean, steps: { text: string, done: (p: any) => boolean, count?: (p: any) => string }[], reward: string }[]} */
const QUESTS = [
    // The prologue (M24, Lore/quests q-prolog-*: game_id awake, leave, voice).
    {
        id: 'awake', title: 'Пробуждение', giver: 'Печать', main: true,
        text: 'Погреба под склепом. Ни оружия, ни памяти — только лента в кулаке. Печать ведёт учёт.',
        steps: [
            { text: 'Сделать первые шаги в темноте', done: (p) => prologuePast(p, 'cellar') },
            { text: 'Очнуться на плите склепа и поговорить со Жданом', done: (p) => prologuePast(p, 'slab') }
        ],
        reward: 'знакомство с Возвратом'
    },
    {
        id: 'leave', title: 'Уход не предусмотрен', giver: 'Ждан', main: true,
        text: 'Ждан велел посмотреть Кромку и сходить к Западным воротам. За воротами — дорога прочь.',
        when: (p) => prologuePast(p, 'slab'),
        steps: [
            { text: 'Уйти по Западной дороге', done: (p) => !!p.roadTried || prologuePast(p, 'back') },
            { text: 'Узнать у Ждана, где снимают Печать', done: (p) => prologuePast(p, 'back') }
        ],
        reward: 'цель: дно Хранилища'
    },
    {
        id: 'voice', title: 'Голос из разлома', giver: 'Ночь в Кромке', main: true,
        text: 'Ждан отправил к Карме — поесть и поспать у печи. Её сын Янек опять где-то в стоках.',
        when: (p) => prologuePast(p, 'back'),
        steps: [
            { text: 'Переночевать в «Старине Имп»', done: (p) => prologuePast(p, 'night') },
            { text: 'Утром поговорить с Кармой', done: (p) => prologuePast(p, 'morning') }
        ],
        reward: 'Янек пропал — искать внизу'
    },
    {
        id: 'iron', title: 'Железо для горна', giver: 'Радим, кузнец · через Ждана', main: true,
        when: (p) => (p.prologue || 'done') === 'done',
        text: 'Горн Радима стоит холодным: нет железа. Пакет лежит на складе F в Хранилище. Вынести его живым — Радим заплатит.',
        steps: [
            { text: 'Найти пакет железа на складе F', done: (p) => p.contract !== 'open' },
            { text: 'Вынести пакет живым через Вход', done: (p) => p.contract === 'done' }
        ],
        reward: '80 серебра · железо для горна'
    },
    {
        id: 'fire', title: 'Первый огонь', giver: 'Радим, кузнец', main: true, take: true,
        text: 'Телега Радима собрана: не загорится горн — он уедет, и в Кромке не будет кузни. Нужны железо и серебро на уголь.',
        steps: [
            { text: 'Отдать Радиму пакет железа', done: (p) => p.iron > 0 || p.forgeLit },
            { text: 'Скопить 60 серебра', done: (p) => Sortie.wallet(p) >= 60 || p.forgeLit, count: (p) => Math.min(Sortie.wallet(p), 60) + ' / 60' },
            { text: 'Разжечь горн', done: (p) => p.forgeLit }
        ],
        reward: 'меч Радима'
    },
    {
        id: 'bag', title: 'Ваш мешок', giver: 'Тень',
        text: 'Там, где вы упали, от вас оторвалась Тень и подобрала ваш мешок. Она ждёт в «Логове Шныря» — и мешок при ней.',
        when: (p) => !!p.shade || !!(p.containers.shade_sack && p.containers.shade_sack.items.length),
        steps: [{ text: 'Победить Тень', done: (p) => !p.shade },
            { text: 'Забрать своё из её мешка', done: (p) => !p.shade && !(p.containers.shade_sack && p.containers.shade_sack.items.length) }],
        reward: 'ваши вещи и серебро'
    },
    {
        id: 'debt', title: 'Долг Печати', giver: 'Печать',
        text: 'Печать ведёт счёт: каждая гибель — плюс сорок. С каждого выноса она удерживает четверть, пока долг не закрыт.',
        when: (p) => p.debt > 0 || p.deaths > 0,
        steps: [{ text: 'Закрыть долг', done: (p) => p.debt === 0, count: (p) => 'осталось ' + p.debt }],
        reward: 'чистый счёт'
    },
    {
        id: 'down', title: 'Лестница вниз', giver: 'Ждан', take: true,
        text: 'Говорят, под Хранилищем есть ещё ярус. Ждан просил отметить лестницу, если найдёте.',
        steps: [{ text: 'Найти лестницу и спуститься на второй ярус', done: (p) => p.depth >= 2 || p.depthOpen }],
        reward: 'путь на глубину 2'
    },
    // #82 Lore q-melovye-metki (game_id janek): one chance — past the stairs he is gone.
    {
        id: 'janek', title: 'Лунатик в стоках', giver: 'Карма', take: true,
        text: 'Янек ушёл ночью на голос из разлома. Он бредёт к лестнице на второй ярус — шаг на каждые два ваших. Подсказок не будет: только карта стоков и то, что он идёт вниз.',
        steps: [
            { text: 'Перехватить его до лестницы Земляных', done: (p) => !!(p.story && (p.story.janek_home || p.story.janek_lost)) },
            { text: 'Довести его до выхода', done: (p) => !!(p.story && p.story.janek_home) }
        ],
        reward: 'сын дома · доверие Кармы'
    },
    {
        id: 'senna', title: 'Клетка у Врат', giver: 'никто — вы нашли её сами',
        when: (p) => !!(p.story && (p.story.senna_home || (p.depth >= 2))),
        text: 'Надзиратели держат в клетках десятины живых — «до Поворота», которого не будет. В крайней клетке у Врат — Сенна.',
        steps: [
            { text: 'Найти клетки десятины (ярус II)', done: (p) => !!(p.read && p.read.cages) },
            { text: 'Вывести Сенну живой к подъёмнику', done: (p) => !!(p.story && p.story.senna_home) }
        ],
        reward: 'Сенна в Кромке'
    },
    // #82 the way down (Lore arc-klyuchnik): the Seal comes off where it was put on — the masters of
    // the tiers, the three Keys, the Door of the Hunger; the Echoes and the Silence decide what the
    // Door allows.
    {
        id: 'door', title: 'Печать снимают на дне', giver: 'Ждан', main: true,
        text: 'Ждан: «Печать снимают там, где её надели. В Зале Приговора. На самом дне». Пять ярусов вниз, у каждого — свой хозяин.',
        when: (p) => p.depth >= 2 || p.prologue === 'done',
        steps: [
            { text: 'Спуститься в Ограду (ярус II)', done: (p) => p.depth >= 2 },
            { text: 'Пройти Привратника у Врат', done: (p) => !!(p.read && p.read.boss_gatekeeper) },
            { text: 'Найти Ключ Слова (ярус III, Топи)', done: (p) => !!(p.keys && p.keys.word) },
            { text: 'Взять Ключ Золота (ярус IV, Конторы)', done: (p) => !!(p.keys && p.keys.gold) },
            { text: 'Взять Ключ Железа (ярус V, Зал Приговора)', done: (p) => !!(p.keys && p.keys.iron) },
            { text: 'Подойти к Двери Голода', done: (p) => !!p.ending && p.ending !== 'debt' }
        ],
        reward: 'конец пути — какой, решит Дверь'
    },
    {
        id: 'echo', title: 'Эхо', giver: 'черепа Хранилища', main: true,
        text: 'Голод ест память, но в костях её остаётся немного. Каждое Эхо — обрывок правды о ночи разлома. Чтобы закрыть Дверь навсегда, правды нужно много, а проданной — почти ни одной.',
        when: (p) => p.echo > 0 || p.silence > 0,
        steps: [
            { text: 'Собрать Эхо', done: (p) => p.echo >= (typeof SORTIE_END_ECHO !== 'undefined' ? SORTIE_END_ECHO : 20),
                count: (p) => p.echo + ' из ' + (typeof SORTIE_END_ECHO !== 'undefined' ? SORTIE_END_ECHO : 20) + (p.silence ? ' · Silence ' + p.silence : '') }
        ],
        reward: 'правда о себе'
    }
];
