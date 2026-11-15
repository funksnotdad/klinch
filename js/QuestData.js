// QuestData.js — the quest journal (M21, #60): who gave a task, why (two or three lines — not the
// whole talk), its steps, the reward. A step is done by the profile's state (Sortie.js): done(p);
// count(p) — progress shown next to it; when(p) — the task is in the journal only then. main — the
// story's line, first in the list. take — the task is given in a talk (TownScene deed take:<id>): in
// the journal once taken or done. Lines are placeholders until STORY.md.

/** @type {{ id: string, title: string, giver: string, main?: boolean, take?: boolean, text: string, when?: (p: any) => boolean, steps: { text: string, done: (p: any) => boolean, count?: (p: any) => string }[], reward: string }[]} */
const QUESTS = [
    {
        id: 'iron', title: 'Железо для горна', giver: 'Радим, кузнец · через Ждана', main: true,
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
        id: 'bag', title: 'Ваш мешок', giver: 'Мародёр',
        text: 'Там, где вы упали, Мародёр подобрал ваш мешок. Он ждёт в «Запасе налётчика» — и мешок при нём.',
        when: (p) => !!p.marauder || !!(p.containers.marauder_sack && p.containers.marauder_sack.items.length),
        steps: [{ text: 'Победить Мародёра', done: (p) => !p.marauder },
            { text: 'Забрать своё из его мешка', done: (p) => !p.marauder && !(p.containers.marauder_sack && p.containers.marauder_sack.items.length) }],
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
        steps: [{ text: 'Найти лестницу и отметить спуск', done: (p) => p.depthOpen }],
        reward: 'путь на глубину 2'
    }
];
