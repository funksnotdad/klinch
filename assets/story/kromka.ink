// kromka.ink — the talks of Кромка (#58, Ink since #73). Edit in Inky; the game reads this file
// (Talk.js, inkjs) and checks it with `node tools/check.mjs` (tests/ink.test.mjs walks every
// answer). One knot per talk — TownScene starts it by name: zhdan_first, zhdan, radim,
// radim_lit, karma (the speaker is the part before «_»). Answers are sticky (+) and in brackets:
// their text is never said again as a line. A talk ends at -> END.
// The game's deeds and checks are EXTERNAL functions — the game does them, Inky asks for their
// values. The lines are placeholders until the story (Lore/) gives the real ones.

EXTERNAL zhdan_gift()           // Ждан's shovel and two bandages, once
EXTERNAL open_shop(who)         // the shop opens when the talk ends: "zhdan" | "radim"
EXTERNAL pay_debt()             // 10 silver off the Seal's debt
EXTERNAL light_forge()          // the iron and 60 silver: the forge burns, Радим's sword
EXTERNAL take_task(quest)       // the task goes to the journal: "down" | "fire"
EXTERNAL can_pay_debt()         // there is debt and silver to pay it
EXTERNAL can_light_forge()      // the iron pack and 60 silver
EXTERNAL task_taken(quest)      // the task is already in the journal

// The first talk with Ждан: the game starts here; his shovel and two bandages for the first descent.
=== zhdan_first ===
Новенький? Руки пустые, глаза голодные — значит, к спуску. Я Ждан. Через меня в Хранилище ходят и, если повезёт, обратно.
+ [Что там, внизу?] -> vault
+ [Мне нужна работа.] -> work
+ [Пропусти. Сам разберусь.] -> rude

= vault
Склады старой Кромки. Город ушёл наверх, вещи остались внизу. И те, кто их теперь стережёт: Шныри, Гнилец, кто похуже.
+ [А работа есть?] -> work
+ [Понял. Пойду.] -> shovel

= work
Радиму нужно железо для горна — пакет лежит на складе F. Вынесешь живым — он заплатит восемьдесят. Не вынесешь — Печать запишет долг.
+ [С голыми руками?] -> shovel

= rude
Разберёшься, как же. С кулаками там до второй двери, не дальше. Погоди.
+ [Ну?] -> shovel

= shovel
~ zhdan_gift()
Держи лопату — я ею завалы на спуске разгребал. Бьёт плашмя, зато по двум зонам сразу. И бинты: затянешь между разменами.
+ [Спасибо, Ждан.] -> bye
+ [С чего такая щедрость?] -> why

= why
Печать пишет долг и на мёртвых. А мне живые нужнее: мёртвые лопату не возвращают.
+ [Верну.] -> bye

= bye
Иди. Пока руки дрожат — не считай. Вернёшься — расскажешь.
+ [Вниз.] -> END

=== zhdan ===
Живой. Уже хорошо. Чего тебе?
+ [Покажи товар — бинты, настои]
    ~ open_shop("zhdan")
    -> END
+ {not task_taken("down")} [Есть для меня дело?] -> job
+ {can_pay_debt()} [Погасить 10 серебра долга]
    ~ pay_debt()
    -> paid
+ [Что посоветуешь?] -> tips
+ [Ничего. Пойду.] -> END

= job
Говорят, под Хранилищем есть ещё ярус. Найдёшь лестницу вниз — отметь на карте. Мне надо знать, куда копать.
+ [Возьмусь.]
    ~ take_task("down")
    -> took
+ [Не сейчас.] -> zhdan

= took
Вот и ладно. Только не лезь туда сразу: сперва вернись живым и расскажи.
+ [Ещё кое-что…] -> zhdan
+ [Пойду.] -> END

= paid
Печать записала. Не ноль, но легче. Носи серебро в кладовую — с собой его потерять проще.
+ [Ещё кое-что…] -> zhdan
+ [Пойду.] -> END

= tips
Смотри, куда он метит, и закрывай. Бинт — между разменами, не посреди размаха. Сундуки внизу: пока Луна та же — пустые, новая Луна — новые.
+ [Как тут с долгом?] -> debt
+ [Ещё кое-что…] -> zhdan
+ [Ясно.] -> END

= debt
Печать берёт четверть с каждого выноса, пока долг не закрыт. Умрёшь — допишет сорок, а мешок подберёт твоя Тень. Отбить можно.
+ [Что посоветуешь?] -> tips
+ [Ещё кое-что…] -> zhdan
+ [Ясно.] -> END

=== radim ===
Без железа горн — просто печь. Телега собрана: не будет железа — уеду.
+ [Что нужно, чтобы ты остался?] -> need
+ {can_light_forge()} [Вот железо и серебро — разжигай]
    ~ light_forge()
    -> fire
+ [Пока.] -> END

= fire
Держи. Старый, караульный, но рубит. Кулаками там долго не протянешь… Горит! Остаюсь. Заходи — теперь есть чем торговать.
+ [Покажи, что есть]
    ~ open_shop("radim")
    -> END
+ [Пока.] -> END

= need
Пакет железа со склада F и шестьдесят серебра на уголь. Разожжём — отдам тебе свой меч. С тем, что у тебя в руках, внизу долго не живут.
+ {not task_taken("fire")} [Договорились. Принесу.]
    ~ take_task("fire")
    -> deal
+ [Подумаю.] -> END

= deal
Телега подождёт. Недолго. Железо — на складе F, Ждан покажет спуск.
+ [Пока.] -> END

=== radim_lit ===
Горит. Остаюсь. Город, оказывается, ещё стоит того.
+ [Меч держит?] -> sword
+ [Покажи оружие]
    ~ open_shop("radim")
    -> END
+ [Пока.] -> END

= sword
Держит. Старый, караульный, но рубит. Береги от ржи — внизу сыро.
+ [Сберегу.] -> END

// Карма (#69): the town is heard at her tables.
=== karma ===
Заходи, сухого места на всех хватит. Что тебе — новости или тишину?
+ [Что слышно в городе?] -> news
+ [Что за Тень?] -> shade
+ [Тишину. Погреюсь.] -> END

= news
Радим собрал телегу — без железа уедет. Ждан опять копает у склепа. А с востока по ночам тянет сыростью: разлом дышит.
+ [А Тень?] -> shade
+ [Спасибо.] -> END

= shade
Ходит в погребах твоя Тень — отрывается от тебя, когда умираешь, и уносит твой мешок. Догнать её трудно — бегает. Загони в тупик или закрой за ней дверь.
+ [Учту.] -> END

// Fallbacks for Inky (the game binds the real functions and never uses these): in Inky every deed
// does nothing and every check lets the answer show, so each branch can be played there.
=== function zhdan_gift() ===
~ return
=== function open_shop(who) ===
~ return
=== function pay_debt() ===
~ return
=== function light_forge() ===
~ return
=== function take_task(quest) ===
~ return
=== function can_pay_debt() ===
~ return true
=== function can_light_forge() ===
~ return true
=== function task_taken(quest) ===
~ return false
