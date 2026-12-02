// ItemsData.js — the item database: categories, weapon groups, items (weapons, shields, valuables,
// ingredients, materials…) and the hand kits with their stances for the «Зоны» exchange (M19,
// BrawlData.js): a kit names two groups (any sword with any shield) or a very item.
// Written by the items editor (items.bat -> /_utils/items/): edit it there — this file is
// rewritten whole on save, a backup goes to _utils/.backups/. Numbers: dmg — a blow's damage,
// mul — a stance's multiplier, crit / pierce / guard / cleave — percent.

/** @type {any} */
const ITEM_DB = {
    categories: [
        {"id":"weapon","name":"Оружие","desc":"То, чем бьют: берётся в одну или обе руки.","fields":["group","dmg","critMul","cleave","short","count","size","price","dice","vers","dtype","props"]},
        {"id":"shield","name":"Щиты","desc":"Берётся в руку и закрывает вторую зону.","fields":["group","dmg","critMul","cleave","short","count","size","price","dice","dtype","props"]},
        {"id":"armor","name":"Броня","desc":"Надевается на место: голова, корпус, руки, ноги. Поднимает КД только там. У торговцев её нет, лежит в Хранилище, и редко.","fields":["slot","ac","noise","slow","size","price"]},
        {"id":"consumable","name":"Снадобья","desc":"Бинты, настои, зелья: на поясе. Бинт занимает действие, настой пьют бонусным действием.","fields":["heal","short","count","price","weight","size","healDice","bonus"]},
        {"id":"valuable","name":"Ценности","desc":"Монеты, украшения, трофеи — то, что выносят из Хранилища.","fields":["price","weight","size","stack"]},
        {"id":"ingredient","name":"Ингредиенты","desc":"Травы, слизь, порошки — для настоев и снадобий.","fields":["price","weight","size"]},
        {"id":"material","name":"Материалы","desc":"Железо, кожа, дерево — для починки и ремесла.","fields":["price","weight","size"]},
        {"id":"tool","name":"Инструменты","desc":"Отмычки и ключи: лежат в мешке, работают по щелчку на замок.","fields":["price","weight","size"]}
    ],
    groups: [
        {"id":"fists","name":"Кулак","hands":1,"desc":"Пустая рука."},
        {"id":"swords","name":"Мечи","hands":1,"desc":"Одноручные клинки: ровный удар, полный блок."},
        {"id":"knives","name":"Ножи","hands":1,"desc":"Короткие клинки: удары слабые, зато много и с критом."},
        {"id":"axes","name":"Топоры","hands":1,"desc":"Рубят сквозь блок, сами закрываются хуже."},
        {"id":"shields","name":"Щиты","hands":1,"desc":"Вторая закрытая зона; с оружием в другой руке удар вполсилы."},
        {"id":"swords2h","name":"Двуручные мечи","hands":2,"desc":"Длинный клинок в обе руки."},
        {"id":"axes2h","name":"Двуручные топоры","hands":2,"desc":"Тяжёлый топор в обе руки: бьёт по двум зонам."},
        {"id":"maces","name":"Булавы и молоты","hands":1,"desc":"Дробящее в одной руке: дубинка, булава, молот, цеп, кирка. Шлем и кольчуга её не держат, удар идёт целиком. Дробящий крит может сбить с ног."},
        {"id":"spears","name":"Копья и посохи","hands":1,"desc":"Копьё, дротик, трезубец, боевой посох. Достают первыми: прибавка к инициативе. Свободная вторая рука даёт больший кубик."},
        {"id":"polearms","name":"Древковое","hands":2,"desc":"Глефа, алебарда, пика, длинное копьё: тяжёлое, двумя руками, с досягаемостью, достаёт первым (прибавка к инициативе)."},
        {"id":"mauls","name":"Тяжёлые молоты","hands":2,"desc":"Кувалда и палица двумя руками: бьют по двум зонам, каждый попавший удар сбивает с ног, если враг не устоит."},
        {"id":"whips","name":"Кнуты","hands":1,"desc":"Кнут: фехтовальное оружие с досягаемостью, урон маленький."}
    ],
    items: [
        {"id":"fist","name":"Пусто","category":"weapon","desc":"Пустая рука: бьёт кулаком. Удар слабый, блок держит не всё.","group":"fists","dmg":4,"short":"кулак","count":2,"dice":"1","dtype":"дробящий"},
        {"id":"iron_sword","name":"Железный меч","category":"weapon","desc":"Дешёвый старый меч, который, скорее всего принадлежал какому-нибудь караульному и он продал его по пьянке, ради нескольких монет.","group":"swords","dmg":12,"short":"меч","size":"1x3","count":2,"dice":"1d8","vers":"1d10","dtype":"рубящий","props":"универсальное","price":30},
        {"id":"knife","name":"Нож","category":"weapon","desc":"Короткий клинок: удары слабые, но может критовать.","group":"knives","dmg":5,"critMul":2,"short":"нож","size":"1x2","count":2,"dice":"1d4","dtype":"колющий","props":"лёгкое фехтовальное метательное","price":18},
        {"id":"axe","name":"Топор","category":"weapon","desc":"Одноручный топор: рубит сквозь блок, сам закрывается хуже.","group":"axes","dmg":14,"cleave":35,"short":"топор","size":"1x3","count":2,"dice":"1d8","vers":"1d10","dtype":"рубящий","props":"универсальное","price":34},
        {"id":"old_sword2h","name":"Старый двуручный меч","category":"weapon","desc":"Очень старый двуручный меч, по его внешнему виду понятно, что он сменил не одного владельца и ухаживали за ним... да скорее, никак. Местами поржавевший, тупой и тяжелый.","group":"swords2h","dmg":15,"short":"меч","size":"1x4","count":1,"dice":"2d6","dtype":"рубящий","props":"тяжёлое двуручное","price":40},
        {"id":"axe2h","name":"Двуручный топор","category":"weapon","desc":"Бьёт сразу по двум соседним зонам; «Всем весом» (две зоны без блока) пробивает блок, но следующий ход пропускаете.","group":"axes2h","dmg":10,"short":"топор","size":"1x4","count":1,"dice":"1d12","dtype":"рубящий","props":"тяжёлое двуручное","price":45},
        {"id":"shovel","name":"Лопата","category":"weapon","desc":"Лопата Ждана: ею расчищали спуск от завалов. Бьёт плашмя по двум соседним зонам; «Всем весом» — без блока, пробивает его блок, следующий ход пропускаете.","group":"axes2h","dmg":6,"short":"лопата","size":"1x4","count":1,"dice":"1d8","dtype":"дробящий","props":"двуручное","price":6},
        {"id":"whip","name":"Кнут","category":"weapon","desc":"Кожаный кнут: фехтовальный, с досягаемостью, рубящий 1d4.","group":"whips","dmg":9,"short":"кнут","size":"1x2","count":1,"dice":"1d4","dtype":"рубящий","props":"фехтовальное досягаемость","price":4},
        {"id":"greatclub","name":"Палица","category":"weapon","desc":"Тяжёлая дубина двумя руками: дробящий 1d8.","group":"mauls","dmg":12,"short":"палица","size":"1x4","count":1,"dice":"1d8","dtype":"дробящий","props":"двуручное","price":2},
        {"id":"maul","name":"Кувалда","category":"weapon","desc":"Молот двумя руками: дробящий 2d6, сбивает с ног.","group":"mauls","dmg":16,"short":"кувалда","size":"1x4","count":1,"dice":"2d6","dtype":"дробящий","props":"тяжёлое двуручное","price":20},
        {"id":"lance","name":"Длинное копьё","category":"weapon","desc":"Кавалерийское копьё, пешим двумя руками: колющий 1d12, с досягаемостью.","group":"polearms","dmg":15,"short":"дл. копьё","size":"1x4","count":1,"dice":"1d12","dtype":"колющий","props":"досягаемость двуручное","price":20},
        {"id":"pike","name":"Пика","category":"weapon","desc":"Очень длинное копьё: колющий 1d10, двумя руками, с досягаемостью.","group":"polearms","dmg":14,"short":"пика","size":"1x4","count":1,"dice":"1d10","dtype":"колющий","props":"тяжёлое досягаемость двуручное","price":10},
        {"id":"halberd","name":"Алебарда","category":"weapon","desc":"Топор и шип на древке: рубящий 1d10, двумя руками, с досягаемостью.","group":"polearms","dmg":14,"short":"алебарда","size":"1x4","count":1,"dice":"1d10","dtype":"рубящий","props":"тяжёлое досягаемость двуручное","price":40},
        {"id":"glaive","name":"Глефа","category":"weapon","desc":"Клинок на длинном древке: рубящий 1d10, двумя руками, бьёт с досягаемостью.","group":"polearms","dmg":14,"short":"глефа","size":"1x4","count":1,"dice":"1d10","dtype":"рубящий","props":"тяжёлое досягаемость двуручное","price":40},
        {"id":"quarterstaff","name":"Боевой посох","category":"weapon","desc":"Окованный посох: дробящий 1d6, свободной второй рукой 1d8.","group":"spears","dmg":10,"short":"посох","size":"1x4","count":1,"dice":"1d6","vers":"1d8","dtype":"дробящий","props":"универсальное","price":2},
        {"id":"trident","name":"Трезубец","category":"weapon","desc":"Три зубца на древке: колющий 1d6, свободной второй рукой 1d8.","group":"spears","dmg":10,"short":"трезубец","size":"1x4","count":1,"dice":"1d6","vers":"1d8","dtype":"колющий","props":"метательное универсальное","price":10},
        {"id":"javelin","name":"Дротик","category":"weapon","desc":"Короткое метательное копьё: колющий 1d6.","group":"spears","dmg":10,"short":"дротик","size":"1x3","count":1,"dice":"1d6","dtype":"колющий","props":"метательное","price":4},
        {"id":"spear","name":"Копьё","category":"weapon","desc":"Древко с наконечником: колющий 1d6, свободной второй рукой 1d8.","group":"spears","dmg":10,"short":"копьё","size":"1x4","count":1,"dice":"1d6","vers":"1d8","dtype":"колющий","props":"метательное универсальное","price":4},
        {"id":"rapier","name":"Рапира","category":"weapon","desc":"Длинный узкий клинок: фехтовальный, колющий 1d8.","group":"swords","dmg":12,"short":"рапира","size":"1x3","count":1,"dice":"1d8","dtype":"колющий","props":"фехтовальное","price":50},
        {"id":"scimitar","name":"Скимитар","category":"weapon","desc":"Изогнутый клинок: фехтовальный, лёгкий, рубящий 1d6.","group":"swords","dmg":10,"short":"скимитар","size":"1x3","count":1,"dice":"1d6","dtype":"рубящий","props":"фехтовальное лёгкое","price":50},
        {"id":"shortsword","name":"Короткий меч","category":"weapon","desc":"Короткий клинок: фехтовальный, лёгкий, колющий 1d6.","group":"swords","dmg":10,"short":"кор. меч","size":"1x2","count":1,"dice":"1d6","dtype":"колющий","props":"фехтовальное лёгкое","price":20},
        {"id":"sickle","name":"Серп","category":"weapon","desc":"Серп Земляных: лёгкий, рубящий 1d4.","group":"knives","dmg":9,"short":"серп","size":"1x2","count":1,"dice":"1d4","dtype":"рубящий","props":"лёгкое","price":2},
        {"id":"handaxe","name":"Ручной топор","category":"weapon","desc":"Небольшой топор: лёгкий, рубящий 1d6.","group":"axes","dmg":10,"short":"топорик","size":"1x2","count":1,"dice":"1d6","dtype":"рубящий","props":"лёгкое метательное","price":10},
        {"id":"flail","name":"Цеп","category":"weapon","desc":"Шар на цепи: дробящий 1d8.","group":"maces","dmg":12,"short":"цеп","size":"1x3","count":1,"dice":"1d8","dtype":"дробящий","price":20},
        {"id":"war_pick","name":"Боевая кирка","category":"weapon","desc":"Клюв на рукояти пробивает кольчугу: колющий 1d8.","group":"maces","dmg":12,"short":"кирка","size":"1x3","count":1,"dice":"1d8","dtype":"колющий","price":10},
        {"id":"warhammer","name":"Боевой молот","category":"weapon","desc":"Тяжёлый молот: дробящий 1d8, свободной второй рукой 1d10.","group":"maces","dmg":12,"short":"молот","size":"1x3","count":1,"dice":"1d8","vers":"1d10","dtype":"дробящий","props":"универсальное","price":30},
        {"id":"morningstar","name":"Моргенштерн","category":"weapon","desc":"Шар с шипами на рукояти: колющий 1d8.","group":"maces","dmg":12,"short":"моргенштерн","size":"1x3","count":1,"dice":"1d8","dtype":"колющий","price":30},
        {"id":"light_hammer","name":"Лёгкий молот","category":"weapon","desc":"Молот в одну руку: лёгкий, дробящий 1d4.","group":"maces","dmg":9,"short":"молоток","size":"1x2","count":1,"dice":"1d4","dtype":"дробящий","props":"лёгкое метательное","price":4},
        {"id":"mace","name":"Булава","category":"weapon","desc":"Железное навершие на рукояти: дробящий удар 1d6, крит может сбить с ног.","group":"maces","dmg":10,"short":"булава","size":"1x3","count":1,"dice":"1d6","dtype":"дробящий","price":10},
        {"id":"club","name":"Дубинка","category":"weapon","desc":"Окованная палка. Простое оружие, лёгкое: дробящий удар 1d4.","group":"maces","dmg":9,"short":"дубинка","size":"1x2","count":1,"dice":"1d4","dtype":"дробящий","props":"лёгкое","price":2},
        {"id":"shield","name":"Щит","category":"shield","desc":"Закрывает вторую зону. С оружием в другой руке удар вполсилы; толчок щитом слабый.","group":"shields","dmg":4,"short":"щит","size":"2x2","count":1,"dice":"1d4","dtype":"дробящий","price":26},
        {"id":"leather_cap","name":"Кожаный подшлемник","category":"armor","desc":"Простёганная кожа, такую надевали под железный шлем. Шлем пропал, подшлемник остался.","size":"2x2","slot":"head","ac":1,"price":20},
        {"id":"kettle_hat","name":"Капалин","category":"armor","desc":"Железная шляпа с полями, какие носили караульные. Поля погнуты, ремешок цел.","size":"2x2","slot":"head","ac":2,"noise":1,"price":55},
        {"id":"great_helm","name":"Глухой шлем","category":"armor","desc":"Железное ведро с прорезью для глаз. Голове спокойно, но по сторонам почти ничего не видно.","size":"2x2","slot":"head","ac":3,"noise":1,"slow":1,"price":130},
        {"id":"gambeson","name":"Стёганка","category":"armor","desc":"Толстая стёганая куртка. Тихая, тёплая и пахнет прежним хозяином.","size":"2x3","slot":"body","ac":1,"price":30},
        {"id":"brigandine","name":"Бригантина","category":"armor","desc":"Железные пластины, склёпанные между двух слоёв кожи. Нескольких заклёпок не хватает.","size":"2x3","slot":"body","ac":2,"noise":1,"price":80},
        {"id":"mail","name":"Кольчуга","category":"armor","desc":"Ржавая кольчуга до середины бедра. Звенит на каждом шагу, тянет плечи вниз.","size":"2x3","slot":"body","ac":3,"noise":2,"price":150},
        {"id":"cuirass","name":"Кираса","category":"armor","desc":"Нагрудник и наспинник на ремнях. Клинок по нему скользит, зато поворачиваться приходится всем телом.","size":"2x3","slot":"body","ac":4,"noise":2,"slow":1,"price":240},
        {"id":"bracers","name":"Кожаные наручи","category":"armor","desc":"Два куска варёной кожи на шнуровке.","size":"2x1","slot":"arms","ac":1,"price":18},
        {"id":"mail_sleeves","name":"Кольчужные рукава","category":"armor","desc":"Срезаны с чьей-то кольчуги и пришиты к ремню через плечи.","size":"2x2","slot":"arms","ac":2,"noise":1,"price":60},
        {"id":"gauntlets","name":"Латные рукавицы","category":"armor","desc":"Стальные пальцы и чешуя до локтя. Держат крепко, гремят при каждом движении кисти.","size":"2x2","slot":"arms","ac":3,"noise":1,"price":120},
        {"id":"tall_boots","name":"Высокие сапоги","category":"armor","desc":"Сапоги до бедра из толстой кожи. Подошва подбита войлоком, шага почти не слышно.","size":"2x2","slot":"legs","ac":1,"price":22},
        {"id":"chausses","name":"Кольчужные чулки","category":"armor","desc":"Кольчуга на ноги, подвязана к поясу верёвкой.","size":"2x2","slot":"legs","ac":2,"noise":1,"price":60},
        {"id":"greaves","name":"Латные поножи","category":"armor","desc":"Стальные щитки на голень и колено. Шаг выходит тяжёлым и громким.","size":"2x2","slot":"legs","ac":3,"noise":1,"slow":1,"price":120},
        {"id":"bandage","name":"Бинт","category":"consumable","desc":"Тугая перевязка: половина хитов за три хода. Удары и блок остаются. Удар врага срывает повязку: что не успело зажить, пропало.","short":"бинт","size":"1x1","count":2,"heal":15,"healDice":"1d4+2","bonus":1,"healPct":50,"healTurns":3,"torn":1,"price":3,"weight":0.1},
        {"id":"draught","name":"Целебный настой","category":"consumable","desc":"Алхимический настой: три четверти хитов, четырьмя глотками за четыре хода. Удары и блок остаются. Удар врага сбивает один глоток, остальные лечат дальше.","short":"настой","size":"1x1","count":1,"heal":25,"healDice":"2d4+2","bonus":1,"healPct":75,"healTurns":4,"price":8,"weight":0.3},
        {"id":"antidote","name":"Противоядие","category":"consumable","desc":"Горькая вытяжка полыни на угле. Пока действует, газ и едкая вода не берут. Пьют с пояса вне боя.","short":"от яда","size":"1x1","price":12,"weight":0.2,"effect":"antidote"},
        {"id":"quiet_tincture","name":"Настойка тишины","category":"consumable","desc":"Мак и валериана на спирту. Пульс ровный, шаг мягкий: Хранилище какое-то время вас не чует. Пьют вне боя.","short":"тишина","size":"1x1","price":20,"weight":0.2,"effect":"quiet"},
        {"id":"sight_tincture","name":"Настойка взгляда","category":"consumable","desc":"Капля белладонны в масле. Зрачки во весь глаз, и в полутьме видно плиты, шнуры и гнилые доски вокруг. Пьют вне боя.","short":"взгляд","size":"1x1","price":16,"weight":0.2,"effect":"sight"},
        {"id":"path_tincture","name":"Настойка пути","category":"consumable","desc":"Её варят на воде из колодца у склепа. Выпьешь, и тянет наверх: ближайший выход виден на карте. Пьют вне боя.","short":"путь","size":"1x1","price":30,"weight":0.2,"effect":"path"},
        {"id":"tourniquet","name":"Жгут","category":"consumable","desc":"Ремень с палкой-закруткой. Перетянутая рана не мешает до конца вылазки, но остаётся: шьёт её всё равно Веда. Вне боя.","short":"жгут","size":"1x1","price":10,"weight":0.1,"effect":"tourniquet"},
        {"id":"blind_powder","name":"Слепящий порошок","category":"consumable","desc":"Известь с перцем в бумажном кульке. В лицо врагу, и он бьёт наугад. Только в бою, с пояса.","short":"порошок","size":"1x1","price":16,"weight":0.1,"effect":"blind"},
        {"id":"ward_scroll","name":"Свиток крепости","category":"consumable","desc":"Лист с печатью Ордена. Прочтёшь в бою, и кожа дубеет, удары соскальзывают до конца схватки.","short":"крепость","size":"1x1","price":28,"weight":0.05,"effect":"ward"},
        {"id":"fire_scroll","name":"Свиток жара","category":"consumable","desc":"Пергамент с буквами в саже, края обуглены. Прочтёшь в бою, и врага обдаёт огнём.","short":"жар","size":"1x1","price":36,"weight":0.05,"effect":"fire"},
        {"id":"recall_scroll","name":"Свиток возврата","category":"consumable","desc":"Подорожная Ордена с живой печатью, имя носителя вписано рукой Мартена. Висит на поясе: от смертельного удара сам вспыхивает и выносит на Обозный двор с 1 HP и мешком. Можно прочесть и нарочно, но долго, и удар сбивает чтение.","short":"возврат","size":"1x1","price":500,"weight":0.05,"effect":"recall"},
        {"id":"silver_pouch","name":"Кошель серебра","category":"valuable","desc":"Кожаный кошель с серебром. Кошели складываются в один — сколько внутри, видно на нём; в доход — при живом выходе, Печать возьмёт свою долю.","size":"1x1","stack":9999,"price":0,"weight":0.3},
        {"id":"iron_pack","name":"Пакет железа","category":"material","desc":"Контракт Радима: железо для горна, перетянуто ремнями, сургуч Печати. Привязан к вам — смерть его не отнимет; вынесите живым.","size":"2x2","price":0,"weight":6},
        {"id":"lockpick","name":"Отмычка","category":"tool","desc":"Гнутая проволока и крючок. Лежит в мешке; щелчок по запертому сундуку или двери пробует замок. Неудача гремит, отмычка может сломаться.","size":"1x1","price":4,"weight":0.05},
        {"id":"key","name":"Ключ","category":"tool","desc":"Ключ от одного замка этого яруса. Открывает тихо и наверняка, остаётся в замке. С новой Луной замки другие.","size":"1x1","price":0,"weight":0.05},
        {"id":"ribbon","name":"Детская лента","category":"valuable","desc":"Была у вас в кулаке, когда вы очнулись в погребах. Чья — не помните. Печать записала её в опись.","size":"1x1","price":0,"weight":0},
        {"id":"rot_root","name":"Гнилой корень","category":"ingredient","desc":"Бурый корень, который жуют Гнильцы. Веда делает из него вытяжку для повязок.","size":"1x1","price":2,"weight":0.1},
        {"id":"name_tag","name":"Именной жетон","category":"valuable","desc":"Жестяной жетон на шнурке, на нём выбито имя. Ждан сверяет такие по Списку.","size":"1x1","price":1,"weight":0.05},
        {"id":"radim_hammer","name":"Молот отца Радима","category":"valuable","desc":"Ручник с ясеневой рукоятью, на бойке клеймо: две полосы. Радим ждёт его.","size":"1x2","price":0,"weight":1.5},
        {"id":"veda_notes","name":"Тетрадь Веды","category":"valuable","desc":"Кожаная тетрадь, ремешок туго затянут. Веда просила не открывать.","size":"1x2","price":0,"weight":0.4},
        {"id":"cage_bones","name":"Кости из клетки","category":"valuable","desc":"Кости в тряпье из клетки десятины. На пальце серебряное кольцо.","size":"2x2","price":0,"weight":3},
        {"id":"kontor_ledger","name":"Серая учётная книга","category":"valuable","desc":"Серая книга с медным углом: долги жителей Кромки, старые и не закрытые.","size":"1x2","price":0,"weight":0.8},
        {"id":"trophy_shnyr","name":"Нитка со рта Шныря","category":"valuable","desc":"Суровая нитка, которой в нижней тюрьме Ордена зашивали рты. Находка: в дневнике.","size":"1x1","price":6,"weight":0.05},
        {"id":"trophy_rotter","name":"Ёрш трубочиста","category":"valuable","desc":"Щётка на гибкой ручке, в саже. Находка: в дневнике.","size":"1x2","price":6,"weight":0.4},
        {"id":"trophy_tibo","name":"Хлебная лопата Тибо","category":"valuable","desc":"Деревянная лопата пекаря, край обгорел. Находка: в дневнике.","size":"1x2","price":14,"weight":1},
        {"id":"trophy_warden","name":"Бляха Надзирателя","category":"valuable","desc":"Латунная бляха с номером смены. Находка: в дневнике.","size":"1x1","price":10,"weight":0.1},
        {"id":"trophy_chained","name":"Звено цепи","category":"valuable","desc":"Звено ошейника, разогнутое руками. Находка: в дневнике.","size":"1x1","price":8,"weight":0.6},
        {"id":"trophy_communicant","name":"Бинт Причастника","category":"valuable","desc":"Полоса бинта с головы, мелко исписанная. Находка: в дневнике.","size":"1x1","price":10,"weight":0.05},
        {"id":"trophy_faceless","name":"Медальон без лица","category":"valuable","desc":"Медальон, в котором стёрт портрет. Находка: в дневнике.","size":"1x1","price":12,"weight":0.1},
        {"id":"trophy_drowned","name":"Пуговица возчика","category":"valuable","desc":"Костяная пуговица с гербом обозов, в чёрной водоросли. Находка: в дневнике.","size":"1x1","price":8,"weight":0.05},
        {"id":"trophy_scribe","name":"Стилус Писаря","category":"valuable","desc":"Перо-стилус из кости. Находка: в дневнике.","size":"1x1","price":14,"weight":0.05},
        {"id":"trophy_executioner","name":"Колпак Палача","category":"valuable","desc":"Судебный колпак из грубого сукна. Находка: в дневнике.","size":"1x1","price":16,"weight":0.3},
        {"id":"trophy_gatekeeper","name":"Ключ от кандалов","category":"valuable","desc":"Тяжёлый кованый ключ Привратника, к замкам его же цепей. Находка: в дневнике.","size":"1x1","price":20,"weight":0.4},
        {"id":"trophy_renye","name":"Фонарь Ренье","category":"valuable","desc":"Медный фонарь проводника, стекло мутное. Находка: в дневнике.","size":"1x2","price":20,"weight":1},
        {"id":"trophy_collector","name":"Гиря Коллектора","category":"valuable","desc":"Гиря с его весов, клеймо Контор. Находка: в дневнике.","size":"1x1","price":22,"weight":1},
        {"id":"trophy_judge","name":"Печатка Судьи","category":"valuable","desc":"Перстень-печатка Ратмира: ключ на щите. Находка: в дневнике.","size":"1x1","price":25,"weight":0.05},
        {"id":"book_bakery","name":"Книга пекарни","category":"valuable","desc":"Расходная книга пекарни на площади. Находка: в дневнике.","size":"1x2","price":10,"weight":0.5},
        {"id":"book_prayer","name":"Молитвенник Земляных","category":"valuable","desc":"Карманный молитвенник могильщиков, на полях имена. Находка: в дневнике.","size":"1x1","price":10,"weight":0.2},
        {"id":"book_rule","name":"Устав смены","category":"valuable","desc":"Устав тюремной смены Ордена. Находка: в дневнике.","size":"1x2","price":14,"weight":0.4},
        {"id":"book_convoy","name":"Обозная ведомость","category":"valuable","desc":"Ведомость тюремного обоза: кого и откуда привезли. Находка: в дневнике.","size":"1x2","price":14,"weight":0.4},
        {"id":"book_carter","name":"Дневник возчика","category":"valuable","desc":"Подмокший дневник возчика обозов. Находка: в дневнике.","size":"1x2","price":16,"weight":0.4},
        {"id":"book_wells","name":"Тетрадь смотрителя колодцев","category":"valuable","desc":"Записи о воде колодцев, год за годом. Находка: в дневнике.","size":"1x2","price":16,"weight":0.3},
        {"id":"book_struck","name":"Книга вычеркнутых","category":"valuable","desc":"Тонкая книга: кто заплатил писарям и был вычеркнут. Находка: в дневнике.","size":"1x2","price":20,"weight":0.4},
        {"id":"book_verdicts","name":"Приговоры без имени","category":"valuable","desc":"Стопка приговоров, где место для имени пустое. Находка: в дневнике.","size":"1x2","price":24,"weight":0.5}
    ],
    kits: [
        {"id":"swords+fists","hands":["swords","fists"],"name":"Меч","trait":"одна рука свободна", "stances": [
            {"id":"a1b1","label":"Удар и блок","a":1,"b":1,"blows":[{"w":"swords","dmul":0.64}]},
            {"id":"a2","label":"Два удара по ½","a":2,"b":0,"blows":[{"w":"swords","mul":0.5,"dmul":0.33}]},
            {"id":"b2","label":"Два блока","a":0,"b":2,"blows":[]}
        ]},
        {"id":"swords+shields","hands":["swords","shields"],"name":"Меч и щит","trait":"со щитом удар вполсилы, зато два блока", "stances": [
            {"id":"a1b2","label":"Удар и два блока","a":1,"b":2,"blows":[{"w":"swords","mul":0.5,"dmul":0.31}]},
            {"id":"a2b1","label":"Два удара и блок","a":2,"b":1,"blows":[{"w":"swords","mul":0.5,"dmul":0.31}]}
        ]},
        {"id":"fists+fists","hands":["fists","fists"],"name":"Кулаки","trait":"без оружия: удар слабый, блок держит не всё", "stances": [
            {"id":"a1b1","label":"Удар и блок","a":1,"b":1,"blows":[{"w":"fists","dmul":1}],"guard":50},
            {"id":"a2","label":"Два удара","a":2,"b":0,"blows":[{"w":"fists","mul":1.5,"dmul":1}]},
            {"id":"b2","label":"Два блока","a":0,"b":2,"blows":[],"guard":80}
        ]},
        {"id":"swords+swords","hands":["swords","swords"],"name":"Два меча","trait":"оба удара прошли — ×1,2", "stances": [
            {"id":"a1b1","label":"Удар и блок","a":1,"b":1,"blows":[{"w":"swords","dmul":0.5}]},
            {"id":"a2","label":"Два удара","a":2,"b":0,"blows":[{"w":"swords","dmul":0.5}],"all":1.2},
            {"id":"b2","label":"Два блока","a":0,"b":2,"blows":[]}
        ]},
        {"id":"knives+fists","hands":["knives","fists"],"name":"Нож","trait":"три удара по трети без крита; два — крит, если оба прошли; один — всегда крит и сквозь блок 30%", "stances": [
            {"id":"a2b1","label":"Два удара и блок","a":2,"b":1,"blows":[{"w":"knives","crit":50,"dmul":0.38}],"guard":75,"critAll":1},
            {"id":"a3","label":"Три удара по ⅓","a":3,"b":0,"blows":[{"w":"knives","mul":0.34,"dmul":0.13}]},
            {"id":"a1b1","label":"Удар и блок","a":1,"b":1,"blows":[{"w":"knives","crit":100,"pierce":30,"dmul":0.38}],"guard":75}
        ]},
        {"id":"knives+knives","hands":["knives","knives"],"name":"Два ножа","trait":"крит — только если ни один удар не ушёл в блок; один удар — всегда крит", "stances": [
            {"id":"a2b1","label":"Два удара и блок","a":2,"b":1,"blows":[{"w":"knives","crit":50,"dmul":0.38}],"critAll":1},
            {"id":"a4","label":"Четыре удара","a":4,"b":0,"blows":[{"w":"knives","dmul":0.38}]},
            {"id":"a3","label":"Три удара","a":3,"b":0,"blows":[{"w":"knives","crit":25,"dmul":0.38}],"critAll":1},
            {"id":"a1b1","label":"Удар и блок","a":1,"b":1,"blows":[{"w":"knives","crit":100,"dmul":0.38}],"critAll":1}
        ]},
        {"id":"swords+knives","hands":["swords","knives"],"name":"Меч и нож","trait":"нож в левой — добить или отвести удар", "stances": [
            {"id":"a1b1","label":"Удар и блок","a":1,"b":1,"blows":[{"w":"swords","dmul":0.58}]},
            {"id":"a2","label":"Меч и нож","a":2,"b":0,"blows":[{"w":"swords","dmul":0.58},{"w":"knives","crit":50,"dmul":0.46}]},
            {"id":"a1b2","label":"Удар и два блока","a":1,"b":2,"blows":[{"w":"swords","dmul":0.58}],"guard":75}
        ]},
        {"id":"shields+fists","hands":["shields","fists"],"name":"Щит","trait":"без оружия: толчок щитом, зато два блока", "stances": [
            {"id":"a1b2","label":"Толчок и два блока","a":1,"b":2,"blows":[{"w":"shields","dmul":0.64}]},
            {"id":"a2b1","label":"Толчок, кулак, блок","a":2,"b":1,"blows":[{"w":"shields","dmul":0.64},{"w":"fists","dmul":0.64}]}
        ]},
        {"id":"knives+shields","hands":["knives","shields"],"name":"Нож и щит","trait":"со щитом удар вполсилы и крит реже", "stances": [
            {"id":"a1b2","label":"Удар и два блока","a":1,"b":2,"blows":[{"w":"knives","mul":0.5,"crit":35,"dmul":0.37}]},
            {"id":"a2b1","label":"Два удара и блок","a":2,"b":1,"blows":[{"w":"knives","mul":0.5,"crit":15,"dmul":0.37}],"critAll":1}
        ]},
        {"id":"axes+fists","hands":["axes","fists"],"name":"Топор","trait":"рубит сквозь блок; сам блокирует хуже", "stances": [
            {"id":"a1b1","label":"Удар и блок","a":1,"b":1,"blows":[{"w":"axes","dmul":0.69}],"guard":75},
            {"id":"a2","label":"Два удара по ½","a":2,"b":0,"blows":[{"w":"axes","mul":0.5,"dmul":0.35}]},
            {"id":"b2","label":"Два блока","a":0,"b":2,"blows":[],"guard":75}
        ]},
        {"id":"axes+axes","hands":["axes","axes"],"name":"Два топора","trait":"тяжело: два удара по 0,8; блок хуже", "stances": [
            {"id":"a1b1","label":"Удар и блок","a":1,"b":1,"blows":[{"w":"axes","dmul":0.71}],"guard":75},
            {"id":"a2","label":"Два удара","a":2,"b":0,"blows":[{"w":"axes","mul":0.8,"dmul":0.58}]},
            {"id":"b2","label":"Два блока","a":0,"b":2,"blows":[],"guard":75}
        ]},
        {"id":"swords+axes","hands":["swords","axes"],"name":"Меч и топор","trait":"бьёт топором, закрывается мечом", "stances": [
            {"id":"a1b1","label":"Топор и блок","a":1,"b":1,"blows":[{"w":"axes","dmul":0.69}]},
            {"id":"a2","label":"Топор и меч","a":2,"b":0,"blows":[{"w":"axes","dmul":0.69},{"w":"swords","dmul":0.69}]},
            {"id":"b2","label":"Два блока","a":0,"b":2,"blows":[]}
        ]},
        {"id":"axes+knives","hands":["axes","knives"],"name":"Топор и нож","trait":"топор рубит, нож добивает; блок хуже", "stances": [
            {"id":"a1b1","label":"Удар и блок","a":1,"b":1,"blows":[{"w":"axes","dmul":0.64}],"guard":75},
            {"id":"a2","label":"Топор и нож","a":2,"b":0,"blows":[{"w":"axes","dmul":0.64},{"w":"knives","crit":50,"dmul":0.51}]},
            {"id":"b2","label":"Два блока","a":0,"b":2,"blows":[],"guard":75}
        ]},
        {"id":"axes+shields","hands":["axes","shields"],"name":"Топор и щит","trait":"со щитом удар вполсилы, но всё равно рубит сквозь блок", "stances": [
            {"id":"a1b2","label":"Удар и два блока","a":1,"b":2,"blows":[{"w":"axes","mul":0.5,"dmul":0.31}]},
            {"id":"a2b1","label":"Два удара и блок","a":2,"b":1,"blows":[{"w":"axes","mul":0.5,"dmul":0.31}]}
        ]},
        {"id":"axes2h","hands":["axes2h"],"name":"Двуручный топор","trait":"бьёт по двум соседним зонам; «Всем весом» — без блока, пробивает его блок, потом ход пропускается сам", "stances": [
            {"id":"a2b1","label":"Удар по двум зонам","a":2,"b":1,"span":1,"blows":[{"w":"axes2h","mul":0.9,"pierce":0,"dmul":0.4}]},
            {"id":"heavy","label":"Всем весом","a":2,"b":0,"span":1,"blows":[{"w":"axes2h","pierce":30,"dmul":0.45}],"skip":1}
        ]},
        {"id":"shovel","hands":["shovel"],"name":"Лопата","trait":"плашмя по двум соседним зонам, 6 и 6; «Всем весом» — без блока, пробивает его блок, потом ход пропускается сам", "stances": [
            {"id":"a2b1","label":"Удар по двум зонам","a":2,"b":1,"span":1,"blows":[{"w":"shovel","dmul":0.36}]},
            {"id":"heavy","label":"Всем весом","a":2,"b":0,"span":1,"blows":[{"w":"shovel","pierce":30,"dmul":0.36}],"skip":1}
        ]},
        {"id":"swords2h","hands":["swords2h"],"name":"Двуручный меч","trait":"чистый удар 15; размах по трём соседним зонам — через ход", "stances": [
            {"id":"a1b1","label":"Удар и блок","a":1,"b":1,"blows":[{"w":"swords2h","dmul":0.74}]},
            {"id":"sweep","label":"Размах по трём","a":3,"b":1,"span":1,"blows":[{"w":"swords2h","mul":0.34,"dmul":0.25}],"rest":1}
        ]},
        {"id":"maces+fists","hands":["maces","fists"],"name":"Булава","trait":"дробит: крит может сбить с ног", "stances": [
            {"id":"a1b1","label":"Удар и блок","a":1,"b":1,"blows":[{"w":"maces","dmul":0.63}]},
            {"id":"a2","label":"Два удара по ½","a":2,"b":0,"blows":[{"w":"maces","mul":0.5,"dmul":0.32}]},
            {"id":"b2","label":"Два блока","a":0,"b":2,"blows":[]}
        ]},
        {"id":"maces+shields","hands":["maces","shields"],"name":"Булава и щит","trait":"со щитом удар вполсилы, зато два блока", "stances": [
            {"id":"a1b2","label":"Удар и два блока","a":1,"b":2,"blows":[{"w":"maces","mul":0.5,"dmul":0.27}]},
            {"id":"a2b1","label":"Два удара и блок","a":2,"b":1,"blows":[{"w":"maces","mul":0.5,"dmul":0.27}]}
        ]},
        {"id":"spears+fists","hands":["spears","fists"],"name":"Копьё","trait":"вторая рука свободна: кубик больше", "stances": [
            {"id":"a1b1","label":"Удар и блок","a":1,"b":1,"blows":[{"w":"spears","dmul":0.63}]},
            {"id":"a2","label":"Два удара по ½","a":2,"b":0,"blows":[{"w":"spears","mul":0.5,"dmul":0.32}]},
            {"id":"b2","label":"Два блока","a":0,"b":2,"blows":[]}
        ]},
        {"id":"spears+shields","hands":["spears","shields"],"name":"Копьё и щит","trait":"со щитом удар вполсилы, зато два блока", "stances": [
            {"id":"a1b2","label":"Удар и два блока","a":1,"b":2,"blows":[{"w":"spears","mul":0.5,"dmul":0.32}]},
            {"id":"a2b1","label":"Два удара и блок","a":2,"b":1,"blows":[{"w":"spears","mul":0.5,"dmul":0.32}]}
        ]},
        {"id":"polearms","hands":["polearms"],"name":"Древковое","trait":"досягаемость: удар издалека; размах по трём соседним зонам через ход", "stances": [
            {"id":"a1b1","label":"Удар и блок","a":1,"b":1,"blows":[{"w":"polearms","dmul":0.64}]},
            {"id":"sweep","label":"Размах по трём","a":3,"b":1,"span":1,"blows":[{"w":"polearms","mul":0.34,"dmul":0.22}],"rest":1}
        ]},
        {"id":"mauls","hands":["mauls"],"name":"Тяжёлый молот","trait":"по двум соседним зонам; удар всем весом сбивает с ног, потом ход пропускаете", "stances": [
            {"id":"a2b1","label":"Удар по двум зонам","a":2,"b":1,"span":1,"blows":[{"w":"mauls","mul":0.9,"pierce":0,"dmul":0.29}]},
            {"id":"heavy","label":"Всем весом","a":2,"b":0,"span":1,"blows":[{"w":"mauls","pierce":30,"dmul":0.32}],"skip":1}
        ]},
        {"id":"whips+fists","hands":["whips","fists"],"name":"Кнут","trait":"досягаемость, удар слабый", "stances": [
            {"id":"a1b1","label":"Удар и блок","a":1,"b":1,"blows":[{"w":"whips","dmul":0.8}]},
            {"id":"a2","label":"Два удара по ½","a":2,"b":0,"blows":[{"w":"whips","mul":0.5,"dmul":0.4}]},
            {"id":"b2","label":"Два блока","a":0,"b":2,"blows":[]}
        ]}
    ],
    containers: [
        {"id":"crate","name":"Ящик","look":"crate","w":4,"h":3,"spawn":40,"coinsMin":1,"coinsMax":12,"minChance":90,"maxChance":2,"items":[{"id":"bandage","chance":12},{"id":"draught","chance":4},{"id":"knife","chance":2}]},
        {"id":"barrel","name":"Бочка","look":"barrel","w":3,"h":3,"spawn":25,"coinsMin":1,"coinsMax":8,"minChance":60,"maxChance":2,"items":[{"id":"bandage","chance":8}]},
        {"id":"sack","name":"Мешок","look":"sack","w":4,"h":3,"spawn":100,"coinsMin":2,"coinsMax":15,"minChance":90,"maxChance":2,"items":[{"id":"bandage","chance":15},{"id":"draught","chance":5}]},
        {"id":"chest","name":"Сундук","look":"chest","w":6,"h":4,"spawn":100,"coinsMin":5,"coinsMax":35,"minChance":90,"maxChance":2,"items":[{"id":"bandage","chance":25},{"id":"draught","chance":12},{"id":"knife","chance":4},{"id":"shield","chance":3},{"id":"axe","chance":3}]},
        {"id":"rich_chest","name":"Окованный сундук","look":"chest","w":6,"h":4,"spawn":30,"coinsMin":25,"coinsMax":120,"minChance":90,"maxChance":2,"items":[{"id":"draught","chance":45},{"id":"bandage","chance":40},{"id":"iron_sword","chance":15},{"id":"shield","chance":12},{"id":"axe","chance":12},{"id":"old_sword2h","chance":8},{"id":"axe2h","chance":6},{"id":"rapier","chance":5},{"id":"warhammer","chance":5},{"id":"halberd","chance":4},{"id":"maul","chance":4},{"id":"morningstar","chance":5},{"id":"glaive","chance":3}]}
    ]
};
