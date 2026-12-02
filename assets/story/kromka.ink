// kromka.ink — the talks of Кромка (#58, Ink since #73). Edit in Inky; the game reads this file
// (Talk.js, inkjs) and checks it with `node tools/check.mjs` (tests/ink.test.mjs walks every
// answer). One knot per talk — TownScene starts it by name: zhdan_first, zhdan, radim,
// radim_lit, karma (the speaker is the part before «_»). Answers are sticky (+) and in brackets:
// their text is never said again as a line. A talk ends at -> END.
// The game's deeds and checks are EXTERNAL functions — the game does them, Inky asks for their
// values. The lines are placeholders until the story (Lore/) gives the real ones.

EXTERNAL zhdan_gift()           // Ждан's shovel and two bandages, once
EXTERNAL open_shop(who)         // the shop opens when the talk ends: "zhdan" | "radim" | "veda" | "marten"
EXTERNAL pay_debt()             // 10 silver off the Seal's debt
EXTERNAL light_forge()          // the iron and 60 silver: the forge burns, Радим's sword
EXTERNAL take_task(quest)       // the task goes to the journal: "down" | "fire"
EXTERNAL can_pay_debt()         // there is debt and silver to pay it
EXTERNAL bed_price()            // 2026-11-25 silver for a bed at the tavern
EXTERNAL can_bed()              // the hero has that much
EXTERNAL in_debt()              // a debt on him: the night is a step of the Seal's cycle
EXTERNAL last_night()           // and the last one
EXTERNAL take_bed()             // after the talk: the night, full HP, a new Moon
EXTERNAL food_price()           // 2026-11-26 silver for a meal at Карма's (list 27)
EXTERNAL is_fed()               // he has eaten and not gone down since
EXTERNAL can_eat()              // not fed, and the silver for it
EXTERNAL eat()                  // the meal: more HP over full, the next sortie
EXTERNAL meal_price(id)         // 2026-11-28 (decision 128) Карма's dish or drink: "stew" "roast" "bread" "beer" "sbiten"
EXTERNAL meal_what(id)          // what it does down there, in words
EXTERNAL can_meal(id)           // not taken since the descent (one dish, one drink), and the silver; "any" — some of them
EXTERNAL take_meal(id)          // served: its good the next sortie
EXTERNAL meal_full()            // a dish and a drink taken already
EXTERNAL hone_what()            // 2026-11-28 (decision 128) Радим: the weapons in hand he would sharpen, in words ('' none)
EXTERNAL hone_price()           // what it costs (0: nothing to sharpen)
EXTERNAL can_hone()
EXTERNAL hone()                 // +1 to hit with them till the next sortie ends
EXTERNAL fit_what()             // the worn pieces he would fit, in words
EXTERNAL fit_price()
EXTERNAL can_fit()
EXTERNAL fit()                  // +1 armor class on their places till the next sortie ends
EXTERNAL is_hurt()              // 2026-11-26 a wound on him (list 26)
EXTERNAL mend_price()           // silver for all his wounds
EXTERNAL can_mend()             // he has that much
EXTERNAL mend()                 // Веда sews them up
EXTERNAL barter_give()          // 2026-11-26 (list 39) Радим's barter this Moon: the two things he wants
EXTERNAL barter_get()           // and the one he gives
EXTERNAL can_barter()           // the hero has both in the bag, the barter of this Moon not done
EXTERNAL barter_done()          // it is done this Moon
EXTERNAL barter()               // the exchange
EXTERNAL rumor_price()          // 2026-11-26 (list 40) Каспар: a rumour of the richest chest of the deepest tier
EXTERNAL map_price()            // and a map of that tier, this Moon
EXTERNAL can_rumor()
EXTERNAL can_map()
EXTERNAL buy_rumor()
EXTERNAL buy_map()
EXTERNAL insure_what()          // 2026-11-26 (list 41) the dearest thing in the bag, its name ('' none)
EXTERNAL insure_price()
EXTERNAL can_insure()
EXTERNAL insure()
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
EXTERNAL ask_about(kind)        // PT 2026-11-20: met in the Vault, Орса has not told of it yet (four at a time)
EXTERNAL met_any()              // he has met any enemy at all
EXTERNAL learn(kind)            // what Орса told goes into the diary
EXTERNAL altar_can(kind)        // 2026-11-26 the bowl in the wall takes this now: "blood" | "silver" | "remedy"
EXTERNAL altar_price()          // silver the bowl of this tier takes
EXTERNAL altar_give(kind)       // the gift given, its good begins
EXTERNAL think(id)              // a thought of the hero goes into the diary (DIARY_THOUGHTS)
EXTERNAL chain_is(chain, what)  // 2026-11-26 (list 42) a merchant's chain: "end" no work, "1" "2" "3" the link, "on" taken, "ready" to hand in
EXTERNAL chain_take(chain)      // the link now goes into the journal
EXTERNAL chain_give(chain)      // handed in: its reward, the next link opens
EXTERNAL chain_pick(chain, k)   // the last link handed in with its choice: "a" | "b"
EXTERNAL order_text(k)          // 2026-11-26 (list 43) the Seal's order k (0, 1, 2) of this Moon in words
EXTERNAL order_can(k)           // there is such an order
EXTERNAL take_order(k)          // it is taken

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
{stage_is("road"): {flag_is("prolog_radim") && flag_is("prolog_karma"): Ворота — на западе, под холмом. Сходи. Потом поговорим.|Сперва на площадь. Радим у телеги, Карма в таверне. Потом к воротам.}}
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

// 2026-12-02 (the author's list of 29.11, item 7) Карма by day, before the gate: no bed and no
// Shade yet, a word on the town and out. The prologue's step on the road (prolog_karma).
=== karma_day ===
~ set_flag("prolog_karma")
Новый, с плиты? Ждан говорил. Днём у меня не спят и в долг не наливают. Чего тебе?
+ [Что тут за город?] -> town
+ [Пойду.] -> END

= town
Кромка. Что от неё осталось. Кто мог, уехал. Остались те, кому некуда: я вот. Радим тоже, пока телегу не догрузил.
Вечером приходи. Голодным не отпущу.
+ [Пойду.] -> END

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
+ [Покажи товар, отмычки]
    ~ open_shop("zhdan")
    -> END
+ {(not task_taken("down")) || (not chain_is("zhdan", "end"))} [Есть для меня дело?] -> job
+ {can_pay_debt()} [Погасить 10 серебра долга]
    ~ pay_debt()
    -> paid
+ [Что посоветуешь?] -> tips
+ [Ничего. Пойду.] -> END

= job
{task_taken("down"): -> work}
Говорят, под Хранилищем есть ещё ярус. Найдёшь лестницу вниз — отметь на карте. Мне надо знать, куда копать.
+ [Возьмусь.]
    ~ take_task("down")
    -> took
+ [Не сейчас.] -> zhdan

= took
Вот и ладно. Только не лезь туда сразу: сперва вернись живым и расскажи.
+ [Ещё кое-что…] -> zhdan
+ [Пойду.] -> END

// 2026-11-26 (list 42) his chain «Под именем»: the dead are buried under a name
= work
{chain_is("zhdan", "1"): -> w1}
{chain_is("zhdan", "2"): -> w2}
-> w3

= w1
{chain_is("zhdan", "ready"): -> w1_give}
{chain_is("zhdan", "on"): -> w1_on}
Внизу на мёртвых жетоны. Жесть, на шнурке, имя выбито. Принеси три. Мы с Идой сверим по Списку. Имя должно лечь в землю, а не валяться.
+ [Принесу.]
    ~ chain_take("zhdan")
    Три. Больше не таскай. Им и так тяжело.
    -> END
+ [Не сейчас.] -> zhdan

= w1_on
Жетоны. Три. У тварей на шее, под тряпьём.
+ [Понял.] -> END

= w1_give
(Ида сразу берёт жетоны и шевелит губами.) Вот. Три имени.
+ [Держи.]
    ~ chain_give("zhdan")
    Держи серебро. Это за работу. За имена не платят.
    -> END

= w2
{chain_is("zhdan", "ready"): -> w2_give}
{chain_is("zhdan", "on"): -> w2_on}
Пекарь Тибо. Ходит кругом под площадью. Я ему по утрам дрова носил, когда он ещё пёк. Отпусти его. Он всё ходит, а ноги-то сбиты.
+ [Отпущу.]
    ~ chain_take("zhdan")
    Не торопись. Он тяжёлый. И не злой, голодный просто.
    -> END
+ [Не сейчас.] -> zhdan

= w2_on
Тибо. Под площадью, по кругу.
+ [Понял.] -> END

= w2_give
Отпустил. (Снимает шапку и держит её в руках.) Ну и ладно.
+ [Ладно.]
    ~ chain_give("zhdan")
    Пойдём, покажу. В склепе ниша, сухая, я её расчистил. Клади туда что хочешь. Туда Печать не лазит.
    -> END

= w3
{chain_is("zhdan", "ready"): -> w3_give}
{chain_is("zhdan", "on"): -> w3_on}
В Ограде клетки десятины. В одной кто-то так и остался. Без имени. Принеси кости. Похороню. Хоть как-нибудь.
+ [Принесу.]
    ~ chain_take("zhdan")
    Заверни во что-нибудь. Не по-людски, в мешке, но уж как есть.
    -> END
+ [Не сейчас.] -> zhdan

= w3_on
Кости из клетки. Ограда.
+ [Понял.] -> END

= w3_give
(Разворачивает тряпьё и долго смотрит.) На пальце кольцо. Серебряное. Каспар за такое даст тридцать. А под кольцом, может, имя выбито. Тогда ляжет под именем.
+ [Хорони с кольцом. Под именем.]
    ~ chain_pick("zhdan", "a")
    (Ида читает по слогам: Ма-тис.) Матис, значит. Ляжет Матисом. Это ты хорошо.
    -> END
+ [Кольцо сниму. Ему уже не нужно.]
    ~ chain_pick("zhdan", "b")
    (Молчит. Снимает кольцо, сам носит его Каспару и возвращается с серебром.) Похороню так. Не впервой.
    -> END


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
~ set_flag("prolog_radim")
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
{flag_is("radim_hammer_home"): Молот над горном. Горит. Отец смотрит, как я работаю.|{flag_is("radim_hammer_sold"): Горит. (Смотрит в огонь, а не на вас.)|Горит. Остаюсь. Город, оказывается, ещё стоит того.}}
+ [Меч держит?] -> sword
+ [Покажи оружие]
    ~ open_shop("radim")
    -> END
+ [Подправь снаряжение.] -> craft
+ {not chain_is("radim", "end")} [Работа есть?] -> work
+ [Пока.] -> END

// 2026-11-28 (decision 128) his work till the next sortie ends: an edge on the weapon in hand, the armour fitted;
// the barter of this Moon moved here (five answers at most)
= craft
{hone_price() > 0: Точить: {hone_what()}, {hone_price()} серебра.|Точить нечего: в руках пусто или наточено уже.} {fit_price() > 0: Подгонять: {fit_what()}, {fit_price()} серебра.|Подгонять нечего.} До следующего спуска держит. Потом опять ко мне. Железо, оно такое.
+ {can_hone()} [Точи.]
    ~ hone()
    (Искры, долго.) Держи. Режет. Внизу режет, а после спуска опять тупое. Такое железо.
    -> END
+ {can_fit()} [Подгоняй.]
    ~ fit()
    Ремни подтянул, пряжки перебил. Сидит. Раз сидит, значит, держит.
    -> END
+ [Меняешься?] -> swap
+ [Потом.] -> END

// 2026-11-26 (list 42) his chain «Молот отца»: the father forged for the Order, down in the Ограда
= work
{chain_is("radim", "1"): -> w1}
{chain_is("radim", "2"): -> w2}
-> w3

= w1
{chain_is("radim", "ready"): -> w1_give}
{chain_is("radim", "on"): -> w1_on}
Железо внизу хорошее, а уголь дорогой. Принеси два клинка оттуда, любых, хоть ржавых. Переплавлю. Мне железо, тебе полка побогаче.
+ [Принесу.]
    ~ chain_take("radim")
    Любых. Хоть кривых. Кривое тоже железо.
    -> END
+ [Не сейчас.] -> END

= w1_on
Два, говорю. Любых, лишь бы снизу. Купленное у меня же не неси, я его узнаю.
+ [Понял.] -> END

= w1_give
(Взвешивает оба на ладони.) Хорошее железо. Руки у хозяев были плохие.
+ [Держи.]
    ~ chain_give("radim")
    На полке теперь вещью больше. Насовсем, пока горн горит.
    -> END

= w2
{chain_is("radim", "ready"): -> w2_give}
{chain_is("radim", "on"): -> w2_on}
Отец ковал для Ордена. Внизу, в Ограде. Цепи, засовы, кандалы. Надзиратели до сих пор ходят в его железе. Сними его с двоих. Не ради железа. Не хочу, чтобы оно было на них.
+ [Сниму.]
    ~ chain_take("radim")
    Двоих хватит. Больше не надо. Больше уже работа, а не долг.
    -> END
+ [Не сейчас.] -> END

= w2_on
Надзиратели. Двое. В Ограде, где клетки.
+ [Понял.] -> END

= w2_give
Двое? (Долго мнёт фартук.) Ладно. Значит, так.
+ [Значит, так.]
    ~ chain_give("radim")
    Вот серебро. За работу. Не за то.
    -> END

= w3
{chain_is("radim", "ready"): -> w3_give}
{chain_is("radim", "on"): -> w3_on}
У отца был молот. Ручник, рукоять ясеневая, на бойке клеймо: две полосы. Он его внизу оставил, в ту ночь. Найдёшь, принеси. Я его над горном повешу.
+ [Поищу.]
    ~ chain_take("radim")
    В Ограде. Где-то там. Больше не знаю.
    -> END
+ [Не сейчас.] -> END

= w3_on
Две полосы на бойке. Не перепутаешь.
+ [Понял.] -> END

= w3_give
(Берёт молот двумя руками, как хлеб.) Его клеймо. Каспар уже присылал мальчишку: прослышал, что я ищу. Даёт шестьдесят. Говорит, вещь Ордена, редкая. Ты нашёл, тебе и решать.
+ [Он твой. Вешай над горном.]
    ~ chain_pick("radim", "a")
    (Вешает молот на крюк над горном и долго не отходит.) Вот. Теперь отец смотрит, как я работаю. Пусть смотрит.
    -> END
+ [Отнесу Каспару.]
    ~ chain_pick("radim", "b")
    (Кладёт молот на верстак и отходит к мехам.) Твоя находка. Твоё и серебро. Каспар заплатит, он всегда платит.
    -> END


// 2026-11-26 (list 39) two plain things from below for one better, once a Moon
= swap
{barter_done(): -> swap_used}
Принеси {barter_give()}. Переделаю, отдам {barter_get()}. Железо внизу хорошее, руки у прежних хозяев были плохие.
+ {can_barter()} [Держи, вот оба.]
    ~ barter()
    Ладно. Иди, пробуй.
    -> END
+ [Поищу.] -> END

= swap_used
Менялись уже. До новой Луны железо не переплавить.
+ [Понял.] -> END

= sword
Держит. Старый, караульный, но рубит. Береги от ржи — внизу сыро.
+ [Сберегу.] -> END

// Карма (#69): the town is heard at her tables.
// 2026-11-25 a bed for the night: it heals, the Moon turns, the Vault is dug anew.
=== karma_bed ===
{not can_bed(): -> poor}
Кровать за печью, {bed_price()} серебра, деньги вперёд. Отлежишься, синяки сойдут. {is_hurt(): А рваное я не лечу, это к Веде.}
Только Луна за ночь повернётся. Внизу всё перероют: ходы, сундуки, кто там шастает.
{last_night(): На тебе долг, и срок на исходе. Ляжешь, утром Печать придёт за своим. Сперва расплатись.}
{in_debt() && not last_night(): И долг на тебе. Печать ночи считает, как смерти: срок подойдёт ближе.}
+ [Беру. Разбуди утром.]
    ~ take_bed()
    -> END
+ [Не сегодня.] -> END

= poor
За кровать {bed_price()} серебра. У тебя столько не звенит. Грейся у печи, а спать тут негде.
+ [Зайду с деньгами.] -> END

// 2026-11-26 a meal before the descent (list 27): she feeds, not asks
// 2026-11-28 (decision 128) a dish and a drink, one of each till the descent; each has its good down there
=== karma_food ===
{meal_full(): -> full}
{not can_meal("any"): -> poor}
Садись. Похлёбка, жаркое, хлеб. Пиво тёмное, сбитень. Одну миску и одну кружку, больше не дам. Внизу никто не покормит.
- (menu)
+ {can_meal("dish")} [Поесть.] -> dish
+ {can_meal("drink")} [Выпить.] -> drink
+ [Потом.] -> END

= dish
Что дать?
+ {can_meal("stew")} [Похлёбку: {meal_what("stew")}, {meal_price("stew")} серебра.]
    ~ take_meal("stew")
    Ешь. Не для тебя варила, а остыло бы.
    -> more
+ {can_meal("roast")} [Жаркое с салом: {meal_what("roast")}, {meal_price("roast")} серебра.]
    ~ take_meal("roast")
    Ешь, пока горячее. Сало в руку уходит, внизу она твёрже будет.
    -> more
+ {can_meal("bread")} [Ржаной хлеб с луком: {meal_what("bread")}, {meal_price("bread")} серебра.]
    ~ take_meal("bread")
    Лука не жалела. Пахнуть будешь, как мой погреб. Внизу такого не сразу учуют.
    -> more
+ [Не надо.] -> back

= drink
Чего налить?
+ {can_meal("beer")} [Тёмное пиво: {meal_what("beer")}, {meal_price("beer")} серебра.]
    ~ take_meal("beer")
    Одну. Ноги станут быстрые, голова дурная. Не подставляйся.
    -> more
+ {can_meal("sbiten")} [Травяной сбитень: {meal_what("sbiten")}, {meal_price("sbiten")} серебра.]
    ~ take_meal("sbiten")
    Горячий, пей до дна. Первую дыру в тебе затянет. На вторую не надейся.
    -> more
+ [Не надо.] -> back

= more
{meal_full(): Всё, хватит с тебя. Остальное, как вернёшься. -> END}
{not can_meal("any"): Больше у тебя не звенит. Иди. -> END}
Ещё что?
-> menu

= back
Как знаешь.
-> menu

= full
Поел, попил. Пьяным и обожравшимся вниз не пущу. Иди.
+ [Иду.] -> END

= poor
Миска {meal_price("stew")} серебра. Нету? (Ставит перед ним кружку кипятка.) Пей. Это даром.
+ [Спасибо.] -> END

=== karma ===
{flag_is("janek_home") && not flag_is("karma_thanked"): -> son_home}
{flag_is("janek_lost") && not flag_is("karma_chalk"): -> son_lost}
Заходи, сухого места на всех хватит. Что тебе — новости или тишину?
+ [Что слышно в городе?] -> news
+ [Что за Тень?] -> shade
+ [Кровать на ночь.] -> karma_bed
+ {not meal_full()} [Поесть бы.] -> karma_food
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
Ходит по первому ярусу твоя Тень. Отрывается от тебя, когда умираешь, и уносит твой мешок. Двери ей не помеха. Догнать трудно, бегает. Загони в тупик.
+ [Учту.] -> END

// PT 2026-11-20 Орса in the guardhouse: what she knows of an enemy the hero has met goes into his
// diary (learn). Short, dry, no word about her past (Lore golosa-personazhey.md).
=== orsa ===
{orsa == 1: (Орса поднимает глаза от копья. Стоит так, чтобы видеть дверь.)}
{orsa == 1: Новый Ключник. Ждан говорил. Спускаешься, значит. Я посчитаю, кто вернётся.|Вернулся. Уже неплохо.}
~ think("orsa")
- (ask)
+ {ask_about("shnyr")} [Внизу Шнырь.] -> o_shnyr
+ {ask_about("rotter")} [Гнилец. Тяжёлый.] -> o_rotter
+ {ask_about("tibo")} [Под площадью кто-то ходит кругом.] -> o_tibo
+ {ask_about("shade")} [Моя Тень.] -> o_shade
+ {ask_about("warden")} [Надзиратель в ржавом доспехе.] -> o_warden
+ {ask_about("chained")} [Цепной.] -> o_chained
+ {ask_about("faceless")} [Безликий.] -> o_faceless
+ {ask_about("drowned")} [Утопленник.] -> o_drowned
+ {ask_about("communicant")} [Причастник. Шепчет.] -> o_communicant
+ {ask_about("scribe")} [Писарь с книгой.] -> o_scribe
+ {ask_about("executioner")} [Палач.] -> o_executioner
+ {ask_about("gatekeeper")} [Привратник у Врат.] -> o_gatekeeper
+ {ask_about("renye")} [Ренье Бонне.] -> o_renye
+ {ask_about("collector")} [Коллектор.] -> o_collector
+ {ask_about("judge")} [Судья Ратмир.] -> o_judge
+ {not met_any()} [Что там, внизу?]
    Внизу те, кого сюда свезли. И те, кто тут жил. Встретишь кого, приходи. Расскажу, что знаю.
    -> ask
+ [Пойду.]
    Иди. Лицом к выходу.
    -> END

= o_shnyr
Узник нижней тюрьмы. Сидел там ещё до меня. Рот ему зашили, чтобы не просил.
Два ножа, бьёт низко. До головы не достаёт, ростом не вышел.
Что закрывал в прошлый раз, второй раз подряд не закроет. Туда и бей.
~ learn("shnyr")
-> ask

= o_rotter
Трубочист. По куртке видно и по ершу за поясом. Чистил нам трубы, теперь лезет в погреба.
Руки заносит заранее. Над головой, значит удар сверху. У пола, снизу.
В брюхо не бей, меч вязнет. Пока замахивается, он открыт. Бей тогда.
~ learn("rotter")
-> ask

= o_shade
(Она долго молчит.) Это ты. Тот, каким ты был, когда упал.
Бьётся, как ты. Тем, что было у тебя в руках. Помнит, куда ты бил.
Ходит по первому ярусу, двери открывает. Загони в тупик. Побежит, режь по ногам.
~ learn("shade")
-> ask

= o_warden
Надзиратели. Я с такими в одной смене стояла.
Закрываются по уставу, по кругу: голова, корпус, ноги, руки. Дубина через раз, сверху и снизу.
Шлем и кольчуга. В голову и в корпус бей, когда больше некуда.
~ learn("warden")
-> ask

= o_chained
Его держали на цепи у Врат. Чтобы новенькие видели.
Не закрывается вовсе. Цепь метёт две зоны рядом.
Не повторяйся. Ударишь два раза одно и то же, он звереет. Цепь пойдёт вдвое тяжелее.
~ learn("chained")
-> ask

= o_faceless
Лицо съел Голод. Как он видит, не знаю. Видит.
Закрывает одно и уходит от соседнего. Рядом с закрытым попадёшь вполсилы.
Одно и то же дважды подряд не закрывает.
~ learn("faceless")
-> ask

= o_drowned
Кто тонул в Топях, тот так и ходит.
Ниже пояса вода. По ногам бить без толку.
Сначала набирает воду, корпус закрыт. Потом бьёт сверху. Тяжело. Жди и закрывайся.
~ learn("drowned")
-> ask

= o_communicant
Эти пошли к Голоду сами. Не жалей.
Голову закрывает всегда. Раскинул руки, значит обнимет. Не закроешь руки и корпус, будет держать.
Шепчет. Не слушай.
~ learn("communicant")
-> ask

= o_scribe
Писари Контор. Ведут книгу. На тебя тоже.
Закрывает то, куда ты бьёшь чаще. Бьёт, где ты закрываешься реже. Книга у него открыта.
Меняй всё.
~ learn("scribe")
-> ask

= o_executioner
(Она смотрит на твою шею.) Не спрашивай.
Каждый третий размен примеряется к шее. Не бьёт. Следующим рубит в голову. Закрой её, что бы ни было.
Под мантией кольчуга.
~ learn("executioner")
-> ask

= o_gatekeeper
Его приковали у Врат, когда я ещё ключи носила.
Хлещет цепями по двум зонам. Каждый третий размен отводит цепи и показывает, куда ударит тяжело. Смотри.
Ранишь вполовину, цепи порвутся. Тогда видно только, сверху или снизу.
~ learn("gatekeeper")
-> ask

= o_renye
Ренье водил людей через Топи. Потом остался там сам.
Ритм как у утопленника. Только иногда бьёт снизу. Ранишь вполовину, обрушит воду на две зоны, и не видно куда.
Не смотри на фонарь.
~ learn("renye")
-> ask

= o_collector
Взыскивает. Всегда объявляет, куда.
Называет зоны. Закрыл названную, уплачено. Не закрыл, долг растёт, удар тяжелее.
Пеню берёт там, где ты реже закрывался. Платить лучше вовремя.
~ learn("collector")
-> ask

= o_tibo
Тибо. Пекарь с площади. Хлеб у него был лучший в Кромке, Ждан до сих пор вспоминает.
Теперь ходит кругом по старому коллектору под площадью. С круга сам не сходит. За тобой сойдёт.
Медленный. Замахивается долго, ладони как лопаты. В брюхо не бей. Бей, когда занёс руки.
Можешь пропустить, пропусти.
~ learn("tibo")
-> ask

= o_judge
Ратмир. (Молчит.) Он подписывал мой приказ.
Внизу он делает то, чему его научило Хранилище. Сначала как Шнырь. Потом как Гнилец. Под конец читает тебя, как Тень.
Всё, что узнал наверху, там пригодится. Позы он не прячет.
~ learn("judge")
-> ask

// 2026-11-25 the rest of the author's map (voices: Lore golosa-personazhey.md).
=== beppo ===
{beppo == 1: Друг мой! Ты мне сразу понравился, у тебя честные плечи. Я Беппо. Вода, дрова, новости: всё через меня.|Друг мой! Живой! А я им говорил: этот вернётся, с такими-то плечами.}
+ [Покажи, где тут что.] -> tour
+ [Что говорят в городе?] -> rumor
+ [Мне пора.] -> END

= tour
Через площадь кузня, у самого края. Под аркой торговый дом, там господин Каспар и Тильда. Её не обсчитаешь, я пробовал. По лестнице вдоль обрыва будет Орса и дыра вниз. Про дыру ты и сам знаешь, да? Да.
За домами часовня и ратуша, голова там речи говорит. Зайди, послушай, ему приятно. На западе Веда и ворота, на севере ещё ворота. Ворот двое, а уйти нельзя. Смешно же!
+ [Что говорят в городе?] -> rumor
+ [Спасибо, Беппо.] -> END

= rumor
{flag_is("janek_home"): Янек дома! Карма молчит, а хлеб режет толще. Я такое замечаю.|Янека опять нет. Ты у Кармы не спрашивай. Она третий раз за вечер ведро моет, а ведро чистое.}
+ [Покажи, где тут что.] -> tour
+ [Мне пора.] -> END

=== kaspar ===
{kaspar == 1: Какая честь. Человек, которого не держит даже смерть, и в моей скромной лавке. Чем могу быть полезен?|Снова вы. Город держится на таких постоянных людях.}
+ [Что берёшь?] -> goods
+ [Продаёшь слухи?] -> rumors
+ {insure_what() != ""} [Застрахуй вещь.] -> insurance
+ {chain_is("kaspar", "end")} [Кто ты здесь?] -> self
+ {not chain_is("kaspar", "end")} [Есть поручение?] -> work
+ [Просто смотрю.] -> END

// 2026-11-26 (list 36) the go-between takes anything, a little cheaper than the man of the craft
= goods
Всё, друг мой. Вещь снизу, с историей и без лишних рассказчиков, я оценю по достоинству. Чуть скромнее, чем мастер своего дела, зато без капризов: клинок, склянка, сапог, мне всё дорого.
+ [Покажи весы.]
    ~ open_shop("kaspar")
    -> END
+ [Кто ты здесь?] -> self
+ [Потом.] -> END

// 2026-11-26 (list 40) a rumour and a map of the deepest tier the hero goes to, this Moon
= rumors
Не слухи, а сведения. Кто где лёг, что где осталось. Где внизу лежит сундук побогаче, {rumor_price()} серебра. Как идут ходы яруса, весь план, {map_price()} серебра. Речь, разумеется, о самом глубоком, куда вы ходите. И до новой Луны: потом там всё перекопают.
+ {can_rumor()} [Где сундук.]
    ~ buy_rumor()
    Отметил вам на карте. Скажем так: прежний хозяин им больше не пользуется.
    -> END
+ {can_map()} [Карту яруса.]
    ~ buy_map()
    Прошу. Чертил человек аккуратный. Был.
    -> END
+ [Не сейчас.] -> END

// 2026-11-26 (list 41) the dearest thing in the bag: at a death it goes to the stash, not to the Shade
= insurance
{insure_what()}? Разумная вещь. Если с вами внизу случится... неприятность, ваша Тень её не унесёт: я сам отнесу в кладовую. {insure_price()} серебра, одна смерть.
+ {can_insure()} [Страхуй.]
    ~ insure()
    Записано. Сделка, друг мой, всего лишь сделка. Живите долго, мне так выгоднее.
    -> END
+ [Подумаю.] -> END

// 2026-11-26 (list 42) his errands: things with a story, the scribes' accounts, a grey ledger
= work
{chain_is("kaspar", "1"): -> w1}
{chain_is("kaspar", "2"): -> w2}
-> w3

= w1
{chain_is("kaspar", "ready"): -> w1_give}
{chain_is("kaspar", "on"): -> w1_on}
Есть у меня покупатели на вещи с историей. Не на железо, друг мой, на историю. Коготь, который кого-то знал. Книга, которую кто-то не дописал. Две такие вещи, и одна страховка за мой счёт.
+ [Будет.]
    ~ chain_take("kaspar")
    Чудесно. Только не рассказывайте покупателям, откуда. Они платят за тайну.
    -> END
+ [Не сейчас.] -> END

= w1_on
Две вещи с историей. Что записано в вашем дневнике, то и с историей.
+ [Понял.] -> END

= w1_give
(Вертит находки в пальцах.) Превосходно. Просто превосходно.
+ [Держи.]
    ~ chain_give("kaspar")
    Страховка за мной. Одна вещь, одна неприятность, бесплатно. Скажете, какую.
    -> END

= w2
{chain_is("kaspar", "ready"): -> w2_give}
{chain_is("kaspar", "on"): -> w2_on}
В Конторах внизу всё ещё ведут книги. Писари. Они, как бы сказать, не закрыли некоторые счета. Двое из них. Закройте им счёт, и я буду очень признателен. На сорок серебром.
+ [Закрою.]
    ~ chain_take("kaspar")
    Считайте это сверкой. Строчки, которые больше никому не нужны.
    -> END
+ [Не сейчас.] -> END

= w2_on
Два писаря, Конторы. Не спешите. Они никуда не денутся, они вообще никуда не деваются.
+ [Понял.] -> END

= w2_give
Двое? Значит, счета сходятся.
+ [Сходятся.]
    ~ chain_give("kaspar")
    (Отсчитывает монеты, не глядя.) Сорок. С вами приятно вести дела.
    -> END

= w3
{chain_is("kaspar", "ready"): -> w3_give}
{chain_is("kaspar", "on"): -> w3_on}
В Конторах лежит одна учётная книга. Серая, с медным углом. В ней долги жителей нашей Кромки. Старые, их никто не взыщет. Мне она дорога как память. Шестьдесят серебром.
+ [Найду.]
    ~ chain_take("kaspar")
    Медный угол. И, друг мой, читать её не обязательно. Скучное чтение.
    -> END
+ [Не сейчас.] -> END

= w3_on
Серая книга, медный угол. Конторы.
+ [Понял.] -> END

= w3_give
(Протягивает руку ладонью вверх.) Вот и она. Шестьдесят, как договаривались.
+ [Держи.]
    ~ chain_pick("kaspar", "a")
    Сделка, всего лишь сделка. Городу спокойнее, когда его долги в надёжных руках.
    -> END
+ [Её получит Тильда.]
    ~ chain_pick("kaspar", "b")
    (Улыбка не меняется.) Тильде. Разумеется. Она так любит цифры. Я запомню, друг мой. Я всё запоминаю.
    -> END


= self
Посредник. У одного лежит лишнее, другому не хватает, а я стою между ними и желаю обоим добра. Книги мои в порядке. Тильда подтвердит.
+ [Чем торгуешь?] -> goods
+ [Понятно.] -> END

=== tilda ===
{flag_is("tilda_ledger"): Серая книга у меня. Господин Мирн взыскивал с мёртвых, и долги у них росли. Больше не растут. Спасибо. Я это не всем говорю.|Сорок один житель. В книге пишу сорок один с половиной: вас то вычёркивают, то вписывают.}
+ [Что у вас на полках?] -> stock
+ [Книги Каспара сходятся?] -> books
+ [Не буду мешать.] -> END

= stock
Что бросили, то и на полках. Тридцать один гвоздь, две подковы, одно зеркало. Зеркало не берут. Охотников смотреться не осталось.
+ [Книги Каспара сходятся?] -> books
+ [Не буду мешать.] -> END

= books
У господина Мирна всё сходится. Это меня и пугает. Честная книга врёт по мелочи: тут крыса, там пьяный возчик. Его не врёт нигде.
+ [Что у вас на полках?] -> stock
+ [Я этого не слышал.] -> END

=== borislav ===
Совет открыт. Кворум... кворум будет. Садитесь, господа, садитесь.
+ [Здесь никого нет.] -> empty
+ [Который час?] -> clock
+ [(Выйти тихо.)] -> END

= empty
Как же нет. Вот скамья мельников. Вот обозный старшина, он всегда опаздывает. (Трёт цепь рукавом.) Я стулья считаю каждое утро. Сегодня пришли вы.
+ [Который час?] -> clock
+ [Я ещё зайду.] -> END

= clock
Без четверти. Они с той ночи стоят, а я чинить не велел. Пойдут, и придётся вписать в протокол, сколько прошло.
+ [Здесь никого нет.] -> empty
+ [Я ещё зайду.] -> END

=== veda ===
{flag_is("veda_read"): Склянки не трогай. И меня не трогай. Ты знаешь, что в тетради.|{flag_is("veda_closed"): Склянки не трогай. (Тетрадь лежит под склянками, ремешок цел.)|Склянки не трогай. Это от кашля. А это от последствий.}}
+ [Каких последствий?] -> after
+ {chain_is("veda", "end")} [Посмотри мою Печать.] -> mark
+ {not chain_is("veda", "end")} [Тебе что-нибудь нужно снизу?] -> work
+ [Есть снадобья?] -> cures
+ {is_hurt()} [Зашей рану.] -> stitch
+ [Пойду.] -> END

// 2026-11-26 the wounds a heavy blow left (list 26): a bed does not close them, she does
= stitch
{not can_mend(): -> stitch_poor}
Покажи. (Смотрит дольше, чем нужно.) Края рваные, грязь из стоков. Промыть, шов, мазь, повязка. {mend_price()} серебра. Последствия, правда, останутся. Как всегда.
+ [Шей.]
    ~ mend()
    Готово. Не мочи и не дерись хотя бы до вечера. Ладно, это я зря.
    -> END
+ [Не сейчас.] -> END

// 2026-11-26 (list 42) her chain «Склянки»: a root, two she treated badly, her notebook
= work
{chain_is("veda", "1"): -> w1}
{chain_is("veda", "2"): -> w2}
-> w3

= w1
{chain_is("veda", "ready"): -> w1_give}
{chain_is("veda", "on"): -> w1_on}
Мне нужен гнилой корень. Гнильцы его жуют, носят за щекой и в карманах. Три штуки. Из него вытяжка: без неё повязка не держит. Будет больше бинтов. Тебе тоже.
+ [Принесу.]
    ~ chain_take("veda")
    В склянку не клади, корень дышит. В мешок.
    -> END
+ [Не сейчас.] -> END

= w1_on
Три корня. Не два. Три.
+ [Понял.] -> END

= w1_give
(Нюхает и морщится.) Годится. Вытяжка будет к вечеру.
+ [Держи.]
    ~ chain_give("veda")
    Бинтов теперь будет больше. Каждую Луну. Это не щедрость, это расчёт.
    -> END

= w2
{chain_is("veda", "ready"): -> w2_give}
{chain_is("veda", "on"): -> w2_on}
В Стоках ходят Гнильцы в куртках трубочистов. Двоих я лечила. Плохо лечила. Упокой их. Заплачу настоем.
+ [Сделаю.]
    ~ chain_take("veda")
    Двоих. Остальных я не знала. (Отворачивается к полке.)
    -> END
+ [Не сейчас.] -> END

= w2_on
Двое. Трубочисты. Не тяни, им там не лучше.
+ [Понял.] -> END

= w2_give
Двое? (Ставит склянку мимо полки и поправляет.) Хорошо. Это не тебе спасибо. Это им.
+ [Ладно.]
    ~ chain_give("veda")
    Два настоя. Пей по глотку, не залпом. Залпом пьют от горя.
    -> END

= w3
{chain_is("veda", "ready"): -> w3_give}
{chain_is("veda", "on"): -> w3_on}
В Топях, в сухом сундуке, лежит моя тетрадь. Кожа, ремешок. Записи, расчёты. Принеси. И не открывай. Там рецепты. Неудачные.
+ [Принесу.]
    ~ chain_take("veda")
    Ремешок туго затянут. Пусть так и будет.
    -> END
+ [Не сейчас.] -> END

= w3_on
Тетрадь. Кожа, ремешок. Ремешок не трогай.
+ [Понял.] -> END

= w3_give
Принёс. (Не берёт сразу.) Ремешок... Ты открывал?
+ [Нет. Держи, закрытая.]
    ~ chain_pick("veda", "a")
    (Убирает тетрадь под склянки.) Спасибо. Некоторые расчёты лучше не проверять. Даже мне.
    -> END
+ [Открывал. Я знаю, что там.]
    ~ chain_pick("veda", "b")
    Тогда знаешь. Я считала, как переписать договор без жертв. Ошиблась в одном знаке. Город заплатил за этот знак. (Долго молчит.) Цены у меня теперь для всех одни.
    -> END


= stitch_poor
{mend_price()} серебра. Это не цена, это расход: нитки, спирт, мазь. Принесёшь, зашью. Не принесёшь, загноится. Тоже последствие.
+ [Понял.] -> END

= after
Разных. Тусклая хворь, бессонница, ожоги. Доза зависит... (Переставляет склянку и ставит обратно.) Чужие ошибки долго лечатся. Свои дольше.
+ [Посмотри мою Печать.] -> mark
+ [Пойду.] -> END

= mark
Латунь. Под ней учёт. (Руку держит недолго и отпускает первая.) Я её не сниму, и наверху никто не снимет. Не давай царапать. Держи в тепле.
+ [Каких последствий?] -> after
+ [Пойду.] -> END

= cures
Для города. Больных сорок один, а я одна. Тебе продам, что для спуска: бинты, настои. За серебро. Бесплатно лечат только тех, кто не вернётся.
+ [Покажи.]
    ~ open_shop("veda")
    -> END
+ [Посмотри мою Печать.] -> mark
+ [Пойду.] -> END

// Ида does not speak.
=== ida ===
(Девочка в большом фартуке поднимает голову. Пальцы в мелу. Кивает.) # who: narr
+ [Ты Ида?] -> name
+ [Чьи это черепа?] -> skulls
+ [(Кивнуть и уйти.)] -> END

= name
(Пишет мелом на доске: ИДА. Смотрит, стирает и пишет ровнее.) # who: narr
+ [Чьи это черепа?] -> skulls
+ [(Кивнуть и уйти.)] -> END

= skulls
(Показывает на мел под полкой: у каждого имя. Берёт один, слушает и кладёт ладонь на сердце. В нём есть память. Другой ставит на место и качает головой.) # who: narr
+ [Ты Ида?] -> name
+ [(Кивнуть и уйти.)] -> END

=== yoost ===
Стой, кто идёт. Сказал? Сказал. Проходи. # who: yoost
Куда проходить, Йоост? Ворота телегами заставлены. # who: kornelis
+ [Зачем вы тут стоите?] -> why
+ [Что за воротами?] -> behind
+ [Стойте дальше.] -> END

= why
Приказали стоять. Отменить забыли. Орёл: стоим. Решка: тоже стоим. # who: yoost
Восемьдесят два раза подряд орёл, Йоост. Это уже не удача, это закон. # who: kornelis
+ [Что за воротами?] -> behind
+ [Стойте дальше.] -> END

= behind
Тракт. По нему обозы ходили. Теперь не ходят, и стеречь стало легче. # who: yoost
+ [Зачем вы тут стоите?] -> why
+ [Стойте дальше.] -> END

=== kornelis ===
Если мы оба уйдём, ворота останутся. А если ворота уйдут? # who: kornelis
Не думай, Корнелис. От этого только кости холодеют. Твой бросок. # who: yoost
+ [Что ты считаешь?] -> count
+ [Вас кто-нибудь сменит?] -> relief
+ [Не отвлекаю.] -> END

= count
Жителей. Двое у Обозных, один у Западных, остальные внутри. Значит, мы стережём тридцать восемь человек от дороги. Или дорогу от них. # who: kornelis
+ [Вас кто-нибудь сменит?] -> relief
+ [Не отвлекаю.] -> END

= relief
Я прикидывал. (Загибает пальцы.) Пальцев хватило. Это и плохо. # who: kornelis
+ [Что ты считаешь?] -> count
+ [Не отвлекаю.] -> END

=== marten ===
{marten == 1: О, покойник своими ногами! Заходи, сынок, не робей, тут все клетки открыты.|Опять живой. Разоришь ты могильщика, сынок.}
+ [Ты тут один?] -> alone
+ [Говорят, ты знаешь лаз.] -> hole
+ [Чей это фургон?] -> convoy
+ [Чем торгуешь?] -> wares
+ [Бывай.] -> END

// 2026-11-28 (decision 128) the scroll of return: one a Moon, his price firm
= wares
Подорожная Ордена, сынок. Печать живая, имя впишу твоё. Повесишь на пояс, и как ударят насмерть, ты уже у меня во дворе. Живой, при мешке, хоть и помятый. Одна на Луну: чаще у Ордена не украдёшь.
+ [Покажи.]
    ~ open_shop("marten")
    -> END
+ [А сбавить?]
    Сбавлю, сынок. Когда помрёшь. (Сиплый смех.) Цена твёрдая, как подкова.
    -> END
+ [Бывай.] -> END

= alone
Один. Постоялый двор заколочен, лошадей нет, возчиков нет. Хожу, присматриваю. Что плохо лежит, кладу хорошо.
+ [Говорят, ты знаешь лаз.] -> hole
+ [Бывай.] -> END

= hole
Лаз есть, сынок. Лаза нет. Зависит от того, что у тебя в кармане. Нынче и карман не поможет: воды по грудь. Сойдёт, тогда и поторгуемся.
+ [Чей это фургон?] -> convoy
+ [Бывай.] -> END

= convoy
Последний обоз. Пришёл в ту самую ночь, десятину вёз. В клетке метки нацарапаны да узелок лежит. (Сиплый смех обрывается.) Я тут всё трогаю. Его не трогаю.
+ [Ты тут один?] -> alone
+ [Бывай.] -> END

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
=== function ask_about(kind) ===
~ return true
=== function met_any() ===
~ return true
=== function learn(kind) ===
~ return
=== function think(id) ===
~ return

// 2026-11-26 (list 43) the Seal's chancery at the Пролом, the first descent of a Moon: three orders, one may be
// taken; paid at a live exit. The chancery's voice: dry formulas of the account (Lore pechat).
=== seal_orders ===
Носитель у Пролома. Новая Луна. Учёт предлагает заказ на Луну: исполнить внизу, оплата при выходе живым, удержание в счёт долга в общем порядке.
+ {order_can(0)} [{order_text(0)}]
    ~ take_order(0)
    -> taken
+ {order_can(1)} [{order_text(1)}]
    ~ take_order(1)
    -> taken
+ {order_can(2)} [{order_text(2)}]
    ~ take_order(2)
    -> taken
+ [Без заказа.]
    Отказ принят к учёту. Луна без заказа.
    -> END

= taken
Заказ принят к учёту. Исполнение проверяется при выходе. Новая Луна заказ снимает.
-> END
