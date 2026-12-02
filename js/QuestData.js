// QuestData.js — the quest journal (M21, #60): who gave a task, why (two or three lines — not the
// whole talk), its steps, the reward. A step is done by the profile's state (Sortie.js): done(p);
// count(p) — progress shown next to it; when(p) — the task is in the journal only then. main — the
// story's line, first in the list. take — the task is given in a talk (TownScene deed take:<id>): in
// the journal once taken or done. Lines are placeholders until STORY.md.

// M24 the prologue's stages, in order (Sortie.newProfile: prologue): a step of the prologue is done
// once the stage has gone past it.
const PROLOGUE_STAGES = ['cellar', 'slab', 'road', 'back', 'night', 'morning', 'done'];
const prologuePast = (p, st) => PROLOGUE_STAGES.indexOf(p.prologue || 'done') > PROLOGUE_STAGES.indexOf(st);

// 2026-12-02 (the author's list of 29.11, item 7) the prologue opens Кромка step by step: the square
// with Радим and the tavern, then only the Western gate, then only the tavern for the night, then all
// of it. Steps 2 and 3 live inside the stage 'road' as story flags the talks set (prolog_radim,
// prolog_karma). Why a place of the plan is shut now ('' if open); the crypt and the cemetery (the
// stash, the slab, Ждан) are never shut. TownScene.shutWhy asks it for the map and the doors.
const prologueShut = (p, id) => {
    const st = p.prologue || 'done';
    if (st === 'done' || id === 'crypt' || id === 'cemetery') return '';
    if (st === 'road') {
        const s = p.story || {};
        if (s.prolog_radim && s.prolog_karma) return id === 'gate' ? '' : 'не сейчас. Ждан велел сходить к Западным воротам.';
        if (id === 'square' || id === 'tavern') return '';
        return id === 'forge' ? 'заперто. Радим на площади, грузит телегу.' : 'не сейчас. Сперва площадь у разлома: Радим и таверна.';
    }
    if (st === 'night') return id === 'tavern' ? '' : 'не сейчас. Ждан отправил к Карме, в таверну.';
    if (st === 'morning') return id === 'tavern' ? '' : 'сперва поговорить с Кармой.';
    return 'не сейчас: Ждан ещё не договорил.';
};

/** @type {{ id: string, title: string, giver: string, main?: boolean, take?: boolean, text: string, when?: (p: any) => boolean, steps: { text: string | ((p: any) => string), done: (p: any) => boolean, count?: (p: any) => string, when?: (p: any) => boolean }[], reward: string | ((p: any) => string) }[]} */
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
            { text: 'Поговорить с Радимом на площади', done: (p) => !!(p.story && p.story.prolog_radim) || prologuePast(p, 'road') },
            { text: 'Поговорить с Кармой в таверне', done: (p) => !!(p.story && p.story.prolog_karma) || prologuePast(p, 'road') },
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

// 2026-11-26 (the author's list 42) the merchants' chains: three links each, taken and handed in at the counter
// (Quests.js, the talks in kromka.ink). bring — n things into the bag (id, a category from the Vault, or finds);
// kill — n of a kind (foe) after the link is taken; find — a thing (item) in a chest of a tier, marked on the map.
// The last link ends in a choice (picks): no right answer, each with its own consequence.
/** @type {Record<string, { title: string, giver: string, text: string, open?: (p: any) => boolean, links: Record<string, any>[] }>} */
const QUEST_CHAINS = {
    radim: {
        title: 'Молот отца', giver: 'Радим, кузнец', open: (p) => !!p.forgeLit,
        text: 'Радим кует для Кромки, а железо и память об отце у него внизу. Отец ковал для Ордена в Ограде.',
        links: [
            { kind: 'bring', category: 'weapon', n: 2, text: 'Принести Радиму два оружия из Хранилища на переплавку',
                reward: { shelf: 'radim', shelfText: 'на полке Радима вещью больше, навсегда' }, rewardText: 'на полке Радима вещью больше' },
            { kind: 'kill', foe: 'warden', n: 2, text: 'Снять отцовское железо с двух Надзирателей (ярус II)',
                reward: { silver: 25, trust: true }, rewardText: '25 серебра, доверие Радима' },
            { kind: 'find', item: 'radim_hammer', tier: 2, mark: 'молот отца', text: 'Найти молот отца в Ограде (ярус II) и решить, чей он',
                rewardText: 'молот над горном или 60 серебра от Каспара',
                picks: {
                    a: { text: 'молот над горном', reward: { shelf: 'radim', shelfText: 'на полке Радима ещё вещь', flag: 'radim_hammer_home' } },
                    b: { text: 'продан Каспару', reward: { silver: 60, cold: true, flag: 'radim_hammer_sold' } }
                } }
        ]
    },
    veda: {
        title: 'Склянки Веды', giver: 'Веда, алхимичка',
        text: 'Веде не хватает того, что лежит внизу. Она говорит о рецептах, а думает о последствиях.',
        links: [
            { kind: 'bring', id: 'rot_root', n: 3, text: 'Принести Веде три гнилых корня (их жуют Гнильцы)',
                reward: { shelf: 'veda:bandage', n: 2, shelfText: 'у Веды на два бинта больше, каждую Луну' }, rewardText: 'у Веды больше бинтов' },
            { kind: 'kill', foe: 'rotter', n: 2, text: 'Упокоить двух Гнильцов, которых лечила Веда (ярус I)',
                reward: { items: ['draught', 'draught'] }, rewardText: 'два настоя' },
            { kind: 'find', item: 'veda_notes', tier: 3, mark: 'тетрадь Веды', text: 'Найти тетрадь Веды в Топях (ярус III) и отдать её',
                rewardText: 'доверие Веды или правда из тетради',
                picks: {
                    a: { text: 'отдана закрытой', reward: { silence: 1, trust: true, townTrust: 'veda', flag: 'veda_closed' } },
                    b: { text: 'прочитана', reward: { echo: 1, cold: true, flag: 'veda_read' } }
                } }
        ]
    },
    zhdan: {
        title: 'Под именем', giver: 'Ждан, могильщик',
        text: 'Ждан хоронит под именем: имя держит память. Внизу лежат те, кого никто не назвал.',
        links: [
            { kind: 'bring', id: 'name_tag', n: 3, text: 'Принести Ждану три именных жетона (у тварей ярусов I-II)',
                reward: { silver: 15 }, rewardText: '15 серебра' },
            { kind: 'kill', foe: 'tibo', n: 1, text: 'Отпустить пекаря Тибо (ярус I, кольцо под площадью)',
                reward: { page: 'Кладовая · IV' }, rewardText: 'четвёртая полка в Кладовой' },
            { kind: 'find', item: 'cage_bones', tier: 2, mark: 'кости в клетке', text: 'Принести Ждану кости из клетки десятины (ярус II)',
                rewardText: 'имя мёртвому или его кольцо',
                picks: {
                    a: { text: 'похоронен под именем', reward: { trust: true, townTrust: 'zhdan', think: 'matis', flag: 'matis_named' } },
                    b: { text: 'кольцо снято', reward: { silver: 30, silence: 1, flag: 'matis_ring' } }
                } }
        ]
    },
    kaspar: {
        title: 'Поручения Каспара', giver: 'Каспар Мирн, торговый дом',
        text: 'Каспар любезен и платит в срок. Что он покупает на самом деле, он не говорит.',
        links: [
            { kind: 'bring', finds: true, n: 2, text: 'Принести Каспару две находки с историей (трофеи, книги)',
                reward: { insure: 1 }, rewardText: 'одна страховка даром' },
            { kind: 'kill', foe: 'scribe', n: 2, text: 'Закрыть счёт двух Писарей в Конторах (ярус IV)',
                reward: { silver: 40 }, rewardText: '40 серебра' },
            { kind: 'find', item: 'kontor_ledger', tier: 4, mark: 'серая книга', text: 'Найти серую учётную книгу в Конторах (ярус IV) и решить, кому она',
                rewardText: '60 серебра от Каспара или книга у Тильды',
                picks: {
                    a: { text: 'отдана Каспару', reward: { silver: 60, silence: 1, flag: 'ledger_kaspar' } },
                    b: { text: 'отдана Тильде', reward: { cold: true, townTrust: 'tilda', flag: 'tilda_ledger' } }
                } }
        ]
    }
};

// A journal task for each chain: the links handed in and the one taken show, the rest is not known yet.
for (const c of Object.keys(QUEST_CHAINS)) {
    const ch = QUEST_CHAINS[c];
    QUESTS.push({
        id: 'chain_' + c, title: ch.title, giver: ch.giver, take: true, text: ch.text,
        steps: ch.links.map((l, k) => ({
            text: l.text,
            when: (p) => { const s = Quests.state(p, c); return s.link > k || (s.link === k && s.on); },
            done: (p) => Quests.state(p, c).link > k,
            count: (p) => { const g = Quests.progress(p, c); return g.need > 1 ? g.have + ' / ' + g.need : g.have ? 'готово, сдать' : ''; }
        })),
        reward: (p) => { const l = Quests.link(p, c); return l ? l.rewardText : 'цепочка закончена'; }
    });
}

// 2026-11-26 (list 43) the Seal's order of this Moon: taken at the Пролом, paid at a live exit.
QUESTS.push({
    id: 'order', title: 'Заказ Печати', giver: 'Печать, у Пролома',
    text: 'Учёт предлагает носителю один заказ на Луну. Оплата при выходе живым, долг удерживается как обычно. Новая Луна заказ снимает.',
    when: (p) => !!Quests.order(p),
    steps: [
        { text: (p) => (Quests.order(p) || { text: '' }).text, done: (p) => Quests.orderProgress(p).done, count: (p) => { const g = Quests.orderProgress(p); return g.have + ' / ' + g.need; } },
        { text: 'Выйти живым: оплата при расчёте', done: (p) => !!(Quests.order(p) || {}).paid }
    ],
    reward: (p) => (Quests.order(p) || { pay: 0 }).pay + ' серебра'
});
