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
EXTERNAL set_stage(stage)       // M24 the prologue's stage: "road" | "night" | "done"
EXTERNAL walk_road()            // M24 after the talk: the West road into the fog
EXTERNAL sleep()                // M24 after the talk: the first night at Карма's
EXTERNAL wake_up()              // M24 after the talk: the morning
EXTERNAL stage_is(stage)        // M24 the prologue is at this stage now
EXTERNAL road_tried()           // M24 the hero has walked the West road once
// #82 the Vault (vault.ink, joined after this file)
EXTERNAL gain_echo(n)           // +n Echo (a memory read; never lost)
EXTERNAL gain_silence(n)        // +n Silence (truth traded away)
EXTERNAL take_key(k)            // a Key of the Door: "word" | "gold" | "iron"
EXTERNAL set_flag(f)            // a story choice remembered: "gate_freed" | "gate_kept" | "fox_exposed"
EXTERNAL give_silver(n)         // a purse of n silver into the bag
EXTERNAL clear_debt()           // the Seal's debt written off
EXTERNAL heal()                 // the wounds close (the black water)
EXTERNAL end_game(kind)         // the ending: "break" | "accept" | "open"
EXTERNAL echo_at_least(n)       // the hero has read at least n Echoes
EXTERNAL can_end(kind)          // this ending is open to him now
EXTERNAL follow_me(who)         // #82 someone walks after the hero now: "janek" | "senna"
EXTERNAL flag_is(f)             // #82 a story choice made: "janek_home" | "janek_lost" | "senna_home" | …
EXTERNAL karma_gift()           // #82 two bandages from Карма, once (her son is home)

// --- The prologue (M24, Lore/quests q-prolog-*). The lines follow the book of voices
// (Lore/worldbuilding/systems/golosa-personazhey.md): Ждан — short, homely, care through grumbling,
// truth not at once but never a lie; Карма — rough, care by deed, about her son either nothing or
// a break; Ульрих — one formula of his journal; the voice from the fissure — a child's, the Hunger
// never speaks as itself. The hero says little; an answer in brackets with a parenthesis — a deed.

// He wakes on the slab after the cellars; Ждан sits by it.
=== zhdan_slab ===
Тихо. Не вскакивай. Плита холодная — полежи, пока руки не перестанут дрожать.
+ [Где я?] -> where
+ [Кто ты?] -> who
+ [(Встать.) Мне надо идти.] -> go

= where
В склепе. В Безымянном. Внизу, под ним, — погреба: там тебя и подняло. Теперь, коли что, — сюда, на плиту. Плиту я подмёл.
+ [Подняло?] -> seal
+ [Кто ты?] -> who

= who
Ждан. Могильщик. Копаю, хороню, лопату правлю. Тебя я помню. Не спрашивай пока: сам не всё знаю, а что знаю — не сразу скажу.
+ [Почему не сразу?] -> notyet
+ [Что у меня на руке?] -> seal

= notyet
Потому что сначала — поесть и поспать. Правда подождёт. Она терпеливая, как мёртвые.
+ [Что у меня на руке?] -> seal
+ [Ладно.] -> go

= seal
Печать. Латунь, а внутри — учёт. Умрёшь — поднимет и вернёт сюда, на плиту. И долг запишет, это она умеет. Снимать её — не нам с тобой.
+ [А кому?] -> notyet
+ [Ясно.] -> go

= go
Иди. Посмотри Кромку — что от неё осталось. Карма в «Старине Имп» накормит, Радим в кузне ворчит. А ворота — на западе, под холмом. К воротам тоже сходи. Сам увидишь.
+ [Пойду.]
    ~ set_stage("road")
    -> END

// Ждан on the cemetery while the prologue goes on: a word on where to go.
=== zhdan_wait ===
{stage_is("road"): Ворота — на западе, под холмом. Сходи. Потом поговорим.}
{stage_is("night"): К Карме иди. Поешь, поспи у печи. Скажи — Ждан прислал.}
{stage_is("morning"): Карма тебя искала. Иди в «Старину Имп».}
+ [Иду.] -> END

// The fog of the West road brought him back to the slab; Ждан is there again.
=== zhdan_back ===
Все пробуют. Туман за межевым камнем — и назад, на плиту. Без смерти, без долга. Не пускает она тебя.
+ [Почему не пускает?] -> why
+ [Как её снять?] -> how

= why
Не знаю. Правда не знаю. Знаю, что не пускает, — и всё.
+ [Как её снять?] -> how

= how
Печать снимают там, где её надели. На самом дне. Внизу, в Хранилище, — глубже, чем ходят.
+ [Значит, вниз.] -> tonight
+ [Кто её на меня надел?] -> who

= who
…Не сегодня.
+ [Значит, вниз.] -> tonight

= tonight
Не сегодня. Сегодня — к Карме. Поешь, поспи у печи. Скажи — Ждан прислал.
+ [Пойду к Карме.]
    ~ set_stage("night")
    -> END

// Ульрих at the Western gate: the journal's one line; once the hero has tried the road, a moment
// of clarity.
=== ulrich ===
Вышел — один. Вошёл — один.
{road_tried(): Ты выходил. И не вышел.}
+ [Мне за ворота.] -> pass
+ [Что ты пишешь?] -> book
+ [Ладно.] -> END

= book
Вышел — один. Вошёл — один. (Он показывает страницу: одна и та же строка, сверху донизу.)
+ [Мне за ворота.] -> pass
+ [Ладно.] -> END

= pass
Вышел — один. (Он пишет.)
+ [(Уйти по Западной дороге.)]
    ~ walk_road()
    -> END
+ [Не сейчас.] -> END

// The first night: Карма feeds him and gives him the bench by the stove; her son is out.
=== karma_night ===
Ждан прислал? Видно, по лицу. Садись к печи. Ешь. Не для тебя варила — остыло бы.
+ [Спасибо.] -> bench
+ [Мне бы переночевать.] -> bench

= bench
Лавка у печи свободна. Янек мой опять в стоках шныряет — к утру вернётся, растолкает. Спи.
+ [(Лечь у печи.)]
    ~ sleep()
    -> END

// The night (over the black): a child's voice from the fissure.
=== night ===
Папа… ты обещал вернуться. # who: golos
+ [Кто здесь?] -> again
+ [(Встать и пойти на голос.)] -> gone

= again
Папа… ты обещал. # who: golos
+ [(Встать и пойти на голос.)] -> gone
+ [(Лечь. Не слушать.)] -> gone

= gone
Голос уходит вниз, к разлому, и стихает. До утра больше никто не зовёт. # who: narr
+ [(До утра.)]
    ~ wake_up()
    -> END

// The morning: Янек did not come back.
=== karma_morning ===
Янека нет. Постель не мятая. Ушёл ночью — в стоки, к разлому, на голос, говорят. Всю ночь, говорят, кто-то звал.
+ [Я слышал голос.] -> heard
+ [Где его искать?] -> where

= heard
Слышал — и спал? …Нет. Не тебя виню. Ночью тут все лежат и не встают. Привыкли.
+ [Где его искать?] -> where

= where
Внизу. Где ж ещё. Ждан говорит — тебе всё одно туда. Плакать буду потом. Сейчас мне ставни менять.
+ [Найду его.]
    ~ set_stage("done")
    ~ take_task("janek")
    -> END
+ [Посмотрю, что там.]
    ~ set_stage("done")
    -> END

// After the prologue, the first time on the cemetery: Ждан's shovel and two bandages for the
// first descent, Радим's iron, and Янек.
=== zhdan_first ===
Слышал. Про Янека. Карма не плачет. Плохо это.
+ [Я пойду вниз.] -> down
+ [Что там, внизу?] -> vault

= vault
Склады старой Кромки. Город ушёл наверх, вещи остались внизу. И те, кто их теперь стережёт: Шныри, Гнилец, кто похуже.
+ [Я пойду вниз.] -> down

= down
С голыми руками там — до второй двери, не дальше. Погоди.
-> shovel

= shovel
~ zhdan_gift()
Держи лопату — я ею завалы на спуске разгребал. Бьёт плашмя, зато по двум зонам сразу. И бинты: затянешь между разменами.
+ [Спасибо, Ждан.] -> work
+ [Верну.] -> work

= work
Радиму нужно железо для горна — пакет лежит на складе F. Вынесешь живым — заплатит, а серебро внизу пригодится. И Янека ищи. Метки у него крестом — в стоках он свой.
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
{flag_is("janek_home") && not flag_is("karma_thanked"): -> son_home}
{flag_is("janek_lost") && not flag_is("karma_chalk"): -> son_lost}
Заходи, сухого места на всех хватит. Что тебе — новости или тишину?
+ [Что слышно в городе?] -> news
+ [Что за Тень?] -> shade
+ [Тишину. Погреюсь.] -> END

= news
Радим собрал телегу — без железа уедет. Ждан опять копает у склепа. А с востока по ночам тянет сыростью: разлом дышит.
{flag_is("senna_home"): Твоя Сенна полы у меня моет. Тихая. Всё спрашивает, когда ты вернёшься. Я ей говорю: этот — всегда.}
+ [А Тень?] -> shade
+ [Спасибо.] -> END

= son_home
~ set_flag("karma_thanked")
Сидит. Ест. Молчит, будто язык в стоках оставил. Спит теперь при свечке — я не гашу.
Спасибо не скажу: спасибо говорят, когда в расчёте. Держи бинты. Не спорь со мной.
~ karma_gift()
+ [Не спорю.] -> END

= son_lost
~ set_flag("karma_chalk")
Говорят, на ступенях Земляных мел нашли. Его мел — он так метит, всегда стрелкой.
Не говори ничего. Иди. Найдёшь ниже — приведёшь. Не найдёшь — сама пойду.
+ [Найду.] -> END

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
=== function set_stage(stage) ===
~ return
=== function walk_road() ===
~ return
=== function sleep() ===
~ return
=== function wake_up() ===
~ return
=== function stage_is(stage) ===
~ return true
=== function road_tried() ===
~ return false
