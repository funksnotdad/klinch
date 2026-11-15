// TalkData.js — the town's talks (#58), told in the manner of a visual novel (Talk.js). People: the
// name, who they are, a mark for the silhouette until there are portraits. Talks: nodes — say (the
// line), answers ([text, the next node; '' — the end of the talk]), deed (what the scene does when
// the line is said: the first talk's gift). Placeholder lines: the real ones come with STORY.md.

/** @type {Record<string, { name: string, role: string, mark: string }>} */
const TALK_PEOPLE = {
    zhdan: { name: 'Ждан', role: 'держит спуск в Хранилище', mark: 'Ж' },
    radim: { name: 'Радим', role: 'кузнец, телега собрана', mark: 'Р' },
    karma: { name: 'Карма', role: 'держит таверну «Старина Имп»', mark: 'К' }
};

// An answer: [text, the next node ('' — the end), deed? (TownScene does it: shop:<id>, repay, forge),
// when? (shows only then: canRepay, canForge, new:<quest> — not taken yet)]. take:<quest> — the task
// goes to the journal (QuestData take).
/** @type {Record<string, { who: string, start: string, nodes: Record<string, { say: string, deed?: string, answers: string[][] }> }>} */
const TALKS = {
    // The first talk with Ждан: the game starts here; his shovel and two bandages for the first descent.
    zhdan_first: { who: 'zhdan', start: 'hello', nodes: {
        hello: { say: 'Новенький? Руки пустые, глаза голодные — значит, к спуску. Я Ждан. Через меня в Хранилище ходят и, если повезёт, обратно.',
            answers: [['Что там, внизу?', 'vault'], ['Мне нужна работа.', 'work'], ['Пропусти. Сам разберусь.', 'rude']] },
        vault: { say: 'Склады старой Кромки. Город ушёл наверх, вещи остались внизу. И те, кто их теперь стережёт: Шныри, Гнилец, кто похуже.',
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
            answers: [['Покажи товар — бинты, настои', '', 'shop:zhdan'], ['Есть для меня дело?', 'job', '', 'new:down'], ['Погасить 10 серебра долга', 'paid', 'repay', 'canRepay'],
                ['Что посоветуешь?', 'tips'], ['Ничего. Пойду.', '']] },
        job: { say: 'Говорят, под Хранилищем есть ещё ярус. Найдёшь лестницу вниз — отметь на карте. Мне надо знать, куда копать.',
            answers: [['Возьмусь.', 'took', 'take:down'], ['Не сейчас.', 'hello']] },
        took: { say: 'Вот и ладно. Только не лезь туда сразу: сперва вернись живым и расскажи.',
            answers: [['Ещё кое-что…', 'hello'], ['Пойду.', '']] },
        paid: { say: 'Печать записала. Не ноль, но легче. Носи серебро в кладовую — с собой его потерять проще.',
            answers: [['Ещё кое-что…', 'hello'], ['Пойду.', '']] },
        tips: { say: 'Смотри, куда он метит, и закрывай. Бинт — между разменами, не посреди размаха. Сундуки внизу: пока Луна та же — пустые, новая Луна — новые.',
            answers: [['Как тут с долгом?', 'debt'], ['Ещё кое-что…', 'hello'], ['Ясно.', '']] },
        debt: { say: 'Печать берёт четверть с каждого выноса, пока долг не закрыт. Умрёшь — допишет сорок, а мешок подберёт твоя Тень. Отбить можно.',
            answers: [['Что посоветуешь?', 'tips'], ['Ещё кое-что…', 'hello'], ['Ясно.', '']] }
    } },
    radim: { who: 'radim', start: 'hello', nodes: {
        hello: { say: 'Без железа горн — просто печь. Телега собрана: не будет железа — уеду.',
            answers: [['Что нужно, чтобы ты остался?', 'need'], ['Вот железо и серебро — разжигай', 'fire', 'forge', 'canForge'], ['Пока.', '']] },
        fire: { say: 'Держи. Старый, караульный, но рубит. Кулаками там долго не протянешь… Горит! Остаюсь. Заходи — теперь есть чем торговать.',
            answers: [['Покажи, что есть', '', 'shop:radim'], ['Пока.', '']] },
        need: { say: 'Пакет железа со склада F и шестьдесят серебра на уголь. Разожжём — отдам тебе свой меч. С тем, что у тебя в руках, внизу долго не живут.',
            answers: [['Договорились. Принесу.', 'deal', 'take:fire', 'new:fire'], ['Подумаю.', '']] },
        deal: { say: 'Телега подождёт. Недолго. Железо — на складе F, Ждан покажет спуск.',
            answers: [['Пока.', '']] }
    } },
    radim_lit: { who: 'radim', start: 'hello', nodes: {
        hello: { say: 'Горит. Остаюсь. Город, оказывается, ещё стоит того.',
            answers: [['Меч держит?', 'sword'], ['Покажи оружие', '', 'shop:radim'], ['Пока.', '']] },
        sword: { say: 'Держит. Старый, караульный, но рубит. Береги от ржи — внизу сыро.',
            answers: [['Сберегу.', '']] }
    } },
    // Карма (#69): the town is heard at her tables; placeholder lines until STORY.md.
    karma: { who: 'karma', start: 'hello', nodes: {
        hello: { say: 'Заходи, сухого места на всех хватит. Что тебе — новости или тишину?',
            answers: [['Что слышно в городе?', 'news'], ['Что за Тень?', 'shade'], ['Тишину. Погреюсь.', '']] },
        news: { say: 'Радим собрал телегу — без железа уедет. Ждан опять копает у склепа. А с востока по ночам тянет сыростью: разлом дышит.',
            answers: [['А Тень?', 'shade'], ['Спасибо.', '']] },
        shade: { say: 'Ходит в погребах твоя Тень — отрывается от тебя, когда умираешь, и уносит твой мешок. Догнать её трудно — бегает. Загони в тупик или закрой за ней дверь.',
            answers: [['Учту.', '']] }
    } }
};
