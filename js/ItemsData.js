// ItemsData.js — the item database: categories, weapon groups, items (weapons, shields, valuables,
// ingredients, materials…) and the hand kits with their stances for the «Зоны» exchange (M19,
// BrawlData.js): a kit names two groups (any sword with any shield) or a very item.
// Written by the items editor (items.bat -> /_utils/items/): edit it there — this file is
// rewritten whole on save, a backup goes to _utils/.backups/. Numbers: dmg — a blow's damage,
// mul — a stance's multiplier, crit / pierce / guard / cleave — percent.

/** @type {any} */
const ITEM_DB = {
    categories: [
        {"id":"weapon","name":"Оружие","desc":"То, чем бьют: берётся в одну или обе руки.","fields":["group","dmg","critMul","cleave","short","count","size","price"]},
        {"id":"shield","name":"Щиты","desc":"Берётся в руку и закрывает вторую зону.","fields":["group","dmg","critMul","cleave","short","count","size","price"]},
        {"id":"consumable","name":"Снадобья","desc":"Бинты, настои, зелья: на поясе, в размене — вместо удара.","fields":["heal","short","count","price","weight","size"]},
        {"id":"valuable","name":"Ценности","desc":"Монеты, украшения, трофеи — то, что выносят из Хранилища.","fields":["price","weight","size","stack"]},
        {"id":"ingredient","name":"Ингредиенты","desc":"Травы, слизь, порошки — для настоев и снадобий.","fields":["price","weight","size"]},
        {"id":"material","name":"Материалы","desc":"Железо, кожа, дерево — для починки и ремесла.","fields":["price","weight","size"]}
    ],
    groups: [
        {"id":"fists","name":"Кулак","hands":1,"desc":"Пустая рука."},
        {"id":"swords","name":"Мечи","hands":1,"desc":"Одноручные клинки: ровный удар, полный блок."},
        {"id":"knives","name":"Ножи","hands":1,"desc":"Короткие клинки: удары слабые, зато много и с критом."},
        {"id":"axes","name":"Топоры","hands":1,"desc":"Рубят сквозь блок, сами закрываются хуже."},
        {"id":"shields","name":"Щиты","hands":1,"desc":"Вторая закрытая зона; с оружием в другой руке удар вполсилы."},
        {"id":"swords2h","name":"Двуручные мечи","hands":2,"desc":"Длинный клинок в обе руки."},
        {"id":"axes2h","name":"Двуручные топоры","hands":2,"desc":"Тяжёлый топор в обе руки: бьёт по двум зонам."}
    ],
    items: [
        {"id":"fist","name":"Пусто","category":"weapon","desc":"Пустая рука: бьёт кулаком. Удар слабый, блок держит не всё.","group":"fists","dmg":4,"short":"кулак","count":2},
        {"id":"iron_sword","name":"Железный меч","category":"weapon","desc":"Дешёвый старый меч, который, скорее всего принадлежал какому-нибудь караульному и он продал его по пьянке, ради нескольких монет.","group":"swords","dmg":12,"short":"меч","size":"1x3","count":2,"price":30},
        {"id":"knife","name":"Нож","category":"weapon","desc":"Короткий клинок: удары слабые, но может критовать.","group":"knives","dmg":5,"critMul":2,"short":"нож","size":"1x2","count":2,"price":18},
        {"id":"axe","name":"Топор","category":"weapon","desc":"Одноручный топор: рубит сквозь блок, сам закрывается хуже.","group":"axes","dmg":14,"cleave":35,"short":"топор","size":"1x3","count":2,"price":34},
        {"id":"old_sword2h","name":"Старый двуручный меч","category":"weapon","desc":"Очень старый двуручный меч, по его внешнему виду понятно, что он сменил не одного владельца и ухаживали за ним... да скорее, никак. Местами поржавевший, тупой и тяжелый.","group":"swords2h","dmg":15,"short":"меч","size":"1x4","count":1,"price":40},
        {"id":"axe2h","name":"Двуручный топор","category":"weapon","desc":"Бьёт сразу по двум соседним зонам; «Всем весом» (две зоны без блока) пробивает блок, но следующий ход пропускаете.","group":"axes2h","dmg":10,"short":"топор","size":"1x4","count":1,"price":45},
        {"id":"shovel","name":"Лопата","category":"weapon","desc":"Лопата Ждана: ею расчищали спуск от завалов. Бьёт плашмя по двум соседним зонам; «Всем весом» — без блока, пробивает его блок, следующий ход пропускаете.","group":"axes2h","dmg":6,"short":"лопата","size":"1x4","count":1,"price":6},
        {"id":"shield","name":"Щит","category":"shield","desc":"Закрывает вторую зону. С оружием в другой руке удар вполсилы; толчок щитом слабый.","group":"shields","dmg":4,"short":"щит","size":"2x2","count":1,"price":26},
        {"id":"bandage","name":"Бинт","category":"consumable","desc":"Тугая перевязка: +15 HP. Перевязываясь, не бьёте; блок — как в стойке.","short":"бинт","size":"1x1","count":2,"heal":15,"price":3,"weight":0.1},
        {"id":"draught","name":"Целебный настой","category":"consumable","desc":"Алхимический настой: +25 HP. Пока пьёте, не бьёте; блок — как в стойке.","short":"настой","size":"1x1","count":1,"heal":25,"price":12,"weight":0.3},
        {"id":"silver_pouch","name":"Кошель серебра","category":"valuable","desc":"Кожаный кошель с серебром. Кошели складываются в один — сколько внутри, видно на нём; в доход — при живом выходе, Печать возьмёт свою долю.","size":"1x1","stack":9999,"price":0,"weight":0.3},
        {"id":"iron_pack","name":"Пакет железа","category":"material","desc":"Контракт Радима: железо для горна, перетянуто ремнями, сургуч Печати. Привязан к вам — смерть его не отнимет; вынесите живым.","size":"2x2","price":0,"weight":6},
        {"id":"ribbon","name":"Детская лента","category":"valuable","desc":"Была у вас в кулаке, когда вы очнулись в погребах. Чья — не помните. Печать записала её в опись.","size":"1x1","price":0,"weight":0}
    ],
    kits: [
        {"id":"swords+fists","hands":["swords","fists"],"name":"Меч","trait":"одна рука свободна", "stances": [
            {"id":"a1b1","label":"Удар и блок","a":1,"b":1,"blows":[{"w":"swords"}]},
            {"id":"a2","label":"Два удара по ½","a":2,"b":0,"blows":[{"w":"swords","mul":0.5}]},
            {"id":"b2","label":"Два блока","a":0,"b":2,"blows":[]}
        ]},
        {"id":"swords+shields","hands":["swords","shields"],"name":"Меч и щит","trait":"со щитом удар вполсилы, зато два блока", "stances": [
            {"id":"a1b2","label":"Удар и два блока","a":1,"b":2,"blows":[{"w":"swords","mul":0.5}]},
            {"id":"a2b1","label":"Два удара и блок","a":2,"b":1,"blows":[{"w":"swords","mul":0.5}]}
        ]},
        {"id":"fists+fists","hands":["fists","fists"],"name":"Кулаки","trait":"без оружия: удар слабый, блок держит не всё", "stances": [
            {"id":"a1b1","label":"Удар и блок","a":1,"b":1,"blows":[{"w":"fists"}],"guard":50},
            {"id":"a2","label":"Два удара","a":2,"b":0,"blows":[{"w":"fists","mul":1.5}]},
            {"id":"b2","label":"Два блока","a":0,"b":2,"blows":[],"guard":80}
        ]},
        {"id":"swords+swords","hands":["swords","swords"],"name":"Два меча","trait":"оба удара прошли — ×1,2", "stances": [
            {"id":"a1b1","label":"Удар и блок","a":1,"b":1,"blows":[{"w":"swords"}]},
            {"id":"a2","label":"Два удара","a":2,"b":0,"blows":[{"w":"swords"}],"all":1.2},
            {"id":"b2","label":"Два блока","a":0,"b":2,"blows":[]}
        ]},
        {"id":"knives+fists","hands":["knives","fists"],"name":"Нож","trait":"три удара по трети без крита; два — крит, если оба прошли; один — всегда крит и сквозь блок 30%", "stances": [
            {"id":"a2b1","label":"Два удара и блок","a":2,"b":1,"blows":[{"w":"knives","crit":50}],"guard":75,"critAll":1},
            {"id":"a3","label":"Три удара по ⅓","a":3,"b":0,"blows":[{"w":"knives","mul":0.34}]},
            {"id":"a1b1","label":"Удар и блок","a":1,"b":1,"blows":[{"w":"knives","crit":100,"pierce":30}],"guard":75}
        ]},
        {"id":"knives+knives","hands":["knives","knives"],"name":"Два ножа","trait":"крит — только если ни один удар не ушёл в блок; один удар — всегда крит", "stances": [
            {"id":"a2b1","label":"Два удара и блок","a":2,"b":1,"blows":[{"w":"knives","crit":50}],"critAll":1},
            {"id":"a4","label":"Четыре удара","a":4,"b":0,"blows":[{"w":"knives"}]},
            {"id":"a3","label":"Три удара","a":3,"b":0,"blows":[{"w":"knives","crit":25}],"critAll":1},
            {"id":"a1b1","label":"Удар и блок","a":1,"b":1,"blows":[{"w":"knives","crit":100}],"critAll":1}
        ]},
        {"id":"swords+knives","hands":["swords","knives"],"name":"Меч и нож","trait":"нож в левой — добить или отвести удар", "stances": [
            {"id":"a1b1","label":"Удар и блок","a":1,"b":1,"blows":[{"w":"swords"}]},
            {"id":"a2","label":"Меч и нож","a":2,"b":0,"blows":[{"w":"swords"},{"w":"knives","crit":50}]},
            {"id":"a1b2","label":"Удар и два блока","a":1,"b":2,"blows":[{"w":"swords"}],"guard":75}
        ]},
        {"id":"shields+fists","hands":["shields","fists"],"name":"Щит","trait":"без оружия: толчок щитом, зато два блока", "stances": [
            {"id":"a1b2","label":"Толчок и два блока","a":1,"b":2,"blows":[{"w":"shields"}]},
            {"id":"a2b1","label":"Толчок, кулак, блок","a":2,"b":1,"blows":[{"w":"shields"},{"w":"fists"}]}
        ]},
        {"id":"knives+shields","hands":["knives","shields"],"name":"Нож и щит","trait":"со щитом удар вполсилы и крит реже", "stances": [
            {"id":"a1b2","label":"Удар и два блока","a":1,"b":2,"blows":[{"w":"knives","mul":0.5,"crit":35}]},
            {"id":"a2b1","label":"Два удара и блок","a":2,"b":1,"blows":[{"w":"knives","mul":0.5,"crit":15}],"critAll":1}
        ]},
        {"id":"axes+fists","hands":["axes","fists"],"name":"Топор","trait":"рубит сквозь блок; сам блокирует хуже", "stances": [
            {"id":"a1b1","label":"Удар и блок","a":1,"b":1,"blows":[{"w":"axes"}],"guard":75},
            {"id":"a2","label":"Два удара по ½","a":2,"b":0,"blows":[{"w":"axes","mul":0.5}]},
            {"id":"b2","label":"Два блока","a":0,"b":2,"blows":[],"guard":75}
        ]},
        {"id":"axes+axes","hands":["axes","axes"],"name":"Два топора","trait":"тяжело: два удара по 0,8; блок хуже", "stances": [
            {"id":"a1b1","label":"Удар и блок","a":1,"b":1,"blows":[{"w":"axes"}],"guard":75},
            {"id":"a2","label":"Два удара","a":2,"b":0,"blows":[{"w":"axes","mul":0.8}]},
            {"id":"b2","label":"Два блока","a":0,"b":2,"blows":[],"guard":75}
        ]},
        {"id":"swords+axes","hands":["swords","axes"],"name":"Меч и топор","trait":"бьёт топором, закрывается мечом", "stances": [
            {"id":"a1b1","label":"Топор и блок","a":1,"b":1,"blows":[{"w":"axes"}]},
            {"id":"a2","label":"Топор и меч","a":2,"b":0,"blows":[{"w":"axes"},{"w":"swords"}]},
            {"id":"b2","label":"Два блока","a":0,"b":2,"blows":[]}
        ]},
        {"id":"axes+knives","hands":["axes","knives"],"name":"Топор и нож","trait":"топор рубит, нож добивает; блок хуже", "stances": [
            {"id":"a1b1","label":"Удар и блок","a":1,"b":1,"blows":[{"w":"axes"}],"guard":75},
            {"id":"a2","label":"Топор и нож","a":2,"b":0,"blows":[{"w":"axes"},{"w":"knives","crit":50}]},
            {"id":"b2","label":"Два блока","a":0,"b":2,"blows":[],"guard":75}
        ]},
        {"id":"axes+shields","hands":["axes","shields"],"name":"Топор и щит","trait":"со щитом удар вполсилы, но всё равно рубит сквозь блок", "stances": [
            {"id":"a1b2","label":"Удар и два блока","a":1,"b":2,"blows":[{"w":"axes","mul":0.5}]},
            {"id":"a2b1","label":"Два удара и блок","a":2,"b":1,"blows":[{"w":"axes","mul":0.5}]}
        ]},
        {"id":"axes2h","hands":["axes2h"],"name":"Двуручный топор","trait":"бьёт по двум соседним зонам; «Всем весом» — без блока, пробивает его блок, потом ход пропускается сам", "stances": [
            {"id":"a2b1","label":"Удар по двум зонам","a":2,"b":1,"span":1,"blows":[{"w":"axes2h","mul":0.9,"pierce":0}]},
            {"id":"heavy","label":"Всем весом","a":2,"b":0,"span":1,"blows":[{"w":"axes2h","pierce":30}],"skip":1}
        ]},
        {"id":"shovel","hands":["shovel"],"name":"Лопата","trait":"плашмя по двум соседним зонам, 6 и 6; «Всем весом» — без блока, пробивает его блок, потом ход пропускается сам", "stances": [
            {"id":"a2b1","label":"Удар по двум зонам","a":2,"b":1,"span":1,"blows":[{"w":"shovel"}]},
            {"id":"heavy","label":"Всем весом","a":2,"b":0,"span":1,"blows":[{"w":"shovel","pierce":30}],"skip":1}
        ]},
        {"id":"swords2h","hands":["swords2h"],"name":"Двуручный меч","trait":"чистый удар 15; размах по трём соседним зонам — через ход", "stances": [
            {"id":"a1b1","label":"Удар и блок","a":1,"b":1,"blows":[{"w":"swords2h"}]},
            {"id":"sweep","label":"Размах по трём","a":3,"b":1,"span":1,"blows":[{"w":"swords2h","mul":0.34}],"rest":1}
        ]}
    ],
    containers: [
        {"id":"crate","name":"Ящик","look":"crate","w":4,"h":3,"spawn":40,"coinsMin":1,"coinsMax":12,"minChance":90,"maxChance":2,"items":[{"id":"bandage","chance":12},{"id":"draught","chance":4},{"id":"knife","chance":2}]},
        {"id":"barrel","name":"Бочка","look":"barrel","w":3,"h":3,"spawn":25,"coinsMin":1,"coinsMax":8,"minChance":60,"maxChance":2,"items":[{"id":"bandage","chance":8}]},
        {"id":"sack","name":"Мешок","look":"sack","w":4,"h":3,"spawn":100,"coinsMin":2,"coinsMax":15,"minChance":90,"maxChance":2,"items":[{"id":"bandage","chance":15},{"id":"draught","chance":5}]},
        {"id":"chest","name":"Сундук","look":"chest","w":6,"h":4,"spawn":100,"coinsMin":5,"coinsMax":35,"minChance":90,"maxChance":2,"items":[{"id":"bandage","chance":25},{"id":"draught","chance":12},{"id":"knife","chance":4},{"id":"shield","chance":3},{"id":"axe","chance":3}]},
        {"id":"rich_chest","name":"Окованный сундук","look":"chest","w":6,"h":4,"spawn":30,"coinsMin":25,"coinsMax":120,"minChance":90,"maxChance":2,"items":[{"id":"draught","chance":45},{"id":"bandage","chance":40},{"id":"iron_sword","chance":15},{"id":"shield","chance":12},{"id":"axe","chance":12},{"id":"old_sword2h","chance":8},{"id":"axe2h","chance":6}]}
    ]
};
