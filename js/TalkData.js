// TalkData.js — the town's talks (#58), told in the manner of a visual novel (Talk.js). People: the
// name, who they are, a mark for the silhouette until there are portraits. Talks: nodes — say (the
// line), answers ([text, the next node; '' — the end of the talk]), deed (what the scene does when
// the line is said: the first talk's gift). Placeholder lines: the real ones come with STORY.md.

/** @type {Record<string, { name: string, role: string, mark: string }>} */
const TALK_PEOPLE = {
    zhdan: { name: 'Ждан', role: 'держит спуск в Хранилище', mark: 'Ж' },
    radim: { name: 'Радим', role: 'кузнец, телега собрана', mark: 'Р' }
};

/** @type {Record<string, { who: string, start: string, nodes: Record<string, { say: string, deed?: string, answers: string[][] }> }>} */
const TALKS = {
    // The first talk with Ждан: the game starts here; his shovel and two bandages for the first descent.
    zhdan_first: { who: 'zhdan', start: 'hello', nodes: {
        hello: { say: 'Новенький? Руки пустые, глаза голодные — значит, к спуску. Я Ждан. Через меня в Хранилище ходят и, если повезёт, обратно.',
            answers: [['Что там, внизу?', 'vault'], ['Мне нужна работа.', 'work'], ['Пропусти. Сам разберусь.', 'rude']] },
        vault: { say: 'Склады старой Кромки. Город ушёл наверх, вещи остались внизу. И те, кто их теперь стережёт: гоблины, Гнилец, кто похуже.',
            answers: [['А работа есть?', 'work'], ['Понял. Пойду.', 'gift']] },
        work: { say: 'Радиму нужно железо для горна — пакет лежит на складе F. Вынесешь живым — он заплатит восемьдесят. Не вынесешь — Печать запишет долг.',
            answers: [['С голыми руками?', 'gift']] },
        rude: { say: 'Разберёшься, как же. С кулаками там до второй двери, не дальше. Погоди.',
            answers: [['Ну?', 'gift']] },
        gift: { say: 'Держи лопату — я ею завалы на спуске разгребал. Бьёт плашмя, зато по двум зонам сразу. И бинты: затянешь между разменами.', deed: 'zhdanGift',
            answers: [['Спасибо, Ждан.', 'bye'], ['С чего такая щедрость?', 'why']] },
        why: { say: 'Печать пишет долг и на мёртвых. А мне живые нужнее: мёртвые лопату не возвращают.',
            answers: [['Верну.', 'bye']] },
        bye: { say: 'Иди. Пока руки дрожат — не считай. Вернёшься — расскажешь.',
            answers: [['Вниз.', '']] }
    } },
    zhdan: { who: 'zhdan', start: 'hello', nodes: {
        hello: { say: 'Живой. Уже хорошо. Чего тебе?',
            answers: [['Что посоветуешь?', 'tips'], ['Как тут с долгом?', 'debt'], ['Ничего. Пойду.', '']] },
        tips: { say: 'Смотри, куда он метит, и закрывай. Бинт — между разменами, не посреди размаха. Сундуки внизу: пока Луна та же — пустые, новая Луна — новые.',
            answers: [['Как тут с долгом?', 'debt'], ['Ясно.', '']] },
        debt: { say: 'Печать берёт четверть с каждого выноса, пока долг не закрыт. Умрёшь — допишет сорок, а мешок подберёт Мародёр. Отбить можно.',
            answers: [['Что посоветуешь?', 'tips'], ['Ясно.', '']] }
    } },
    radim: { who: 'radim', start: 'hello', nodes: {
        hello: { say: 'Без железа горн — просто печь. Телега собрана: не будет железа — уеду.',
            answers: [['Что нужно, чтобы ты остался?', 'need'], ['Пока.', '']] },
        need: { say: 'Пакет железа со склада F и шестьдесят серебра на уголь. Разожжём — отдам тебе свой меч. С тем, что у тебя в руках, внизу долго не живут.',
            answers: [['Принесу.', '']] }
    } },
    radim_lit: { who: 'radim', start: 'hello', nodes: {
        hello: { say: 'Горит. Остаюсь. Город, оказывается, ещё стоит того.',
            answers: [['Меч держит?', 'sword'], ['Пока.', '']] },
        sword: { say: 'Держит. Старый, караульный, но рубит. Береги от ржи — внизу сыро.',
            answers: [['Сберегу.', '']] }
    } }
};
