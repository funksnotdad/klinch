// ItemsData.js — the item database: categories, items (weapons, shields, valuables, ingredients,
// materials…) and the hand kits with their stances for the «Зоны» exchange (M19, BrawlData.js).
// Written by the items editor (items.bat -> /_utils/items/): edit it there — this file is
// rewritten whole on save, a backup goes to _utils/.backups/. Numbers: dmg — a blow's damage,
// mul — a stance's multiplier, crit / pierce / guard / cleave — percent.

/** @type {any} */
const ITEM_DB = {
    categories: [
        {"id":"weapon","name":"Оружие","desc":"То, чем бьют: берётся в одну или обе руки.","fields":["hands","dmg","critMul","cleave","short","count"]},
        {"id":"shield","name":"Щиты","desc":"Берётся в руку и закрывает вторую зону.","fields":["hands","dmg","critMul","cleave","short","count"]},
        {"id":"valuable","name":"Ценности","desc":"Монеты, украшения, трофеи — то, что выносят из Хранилища.","fields":["price","weight"]},
        {"id":"ingredient","name":"Ингредиенты","desc":"Травы, слизь, порошки — для настоев и снадобий.","fields":["price","weight"]},
        {"id":"material","name":"Материалы","desc":"Железо, кожа, дерево — для починки и ремесла.","fields":["price","weight"]}
    ],
    items: [
        {"id":"fist","name":"Пусто","category":"weapon","desc":"Пустая рука: бьёт кулаком. Удар слабый, блок держит не всё.","hands":1,"dmg":4,"short":"кулак","count":2},
        {"id":"sword","name":"Меч","category":"weapon","desc":"Одноручный меч: ровный удар, блок полный.","hands":1,"dmg":12,"short":"меч","count":2},
        {"id":"knife","name":"Нож","category":"weapon","desc":"Короткий клинок: удары слабые, но может критовать.","hands":1,"dmg":5,"critMul":2,"short":"нож","count":2},
        {"id":"axe","name":"Топор","category":"weapon","desc":"Одноручный топор: рубит сквозь блок, сам закрывается хуже.","hands":1,"dmg":14,"cleave":35,"short":"топор","count":2},
        {"id":"sword2h","name":"Двуручный меч","category":"weapon","desc":"Длинный клинок в обе руки: чистый удар или размах по трём зонам через ход.","hands":2,"dmg":15,"short":"меч","count":1},
        {"id":"axe2h","name":"Двуручный топор","category":"weapon","desc":"Бьёт сразу по двум соседним зонам; «Всем весом» пробивает блок, но потом пропускаете ход.","hands":2,"dmg":10,"short":"топор","count":1},
        {"id":"shield","name":"Щит","category":"shield","desc":"Закрывает вторую зону. С оружием в другой руке удар вполсилы; толчок щитом слабый.","hands":1,"dmg":4,"short":"щит","count":1}
    ],
    kits: [
        {"id":"sword+fist","hands":["sword","fist"],"name":"Меч","trait":"одна рука свободна", "stances": [
            {"id":"a1b1","label":"Удар и блок","a":1,"b":1,"blows":[{"w":"sword"}]},
            {"id":"a2","label":"Два удара по ½","a":2,"b":0,"blows":[{"w":"sword","mul":0.5}]},
            {"id":"b2","label":"Два блока","a":0,"b":2,"blows":[]}
        ]},
        {"id":"sword+shield","hands":["sword","shield"],"name":"Меч и щит","trait":"со щитом удар вполсилы, зато два блока", "stances": [
            {"id":"a1b2","label":"Удар и два блока","a":1,"b":2,"blows":[{"w":"sword","mul":0.5}]},
            {"id":"a2b1","label":"Два удара и блок","a":2,"b":1,"blows":[{"w":"sword","mul":0.5}]}
        ]},
        {"id":"fist+fist","hands":["fist","fist"],"name":"Кулаки","trait":"без оружия: удар слабый, блок держит не всё", "stances": [
            {"id":"a1b1","label":"Удар и блок","a":1,"b":1,"blows":[{"w":"fist"}],"guard":50},
            {"id":"a2","label":"Два удара","a":2,"b":0,"blows":[{"w":"fist","mul":1.5}]},
            {"id":"b2","label":"Два блока","a":0,"b":2,"blows":[],"guard":80}
        ]},
        {"id":"sword+sword","hands":["sword","sword"],"name":"Два меча","trait":"оба удара прошли — ×1,2", "stances": [
            {"id":"a1b1","label":"Удар и блок","a":1,"b":1,"blows":[{"w":"sword"}]},
            {"id":"a2","label":"Два удара","a":2,"b":0,"blows":[{"w":"sword"}],"all":1.2},
            {"id":"b2","label":"Два блока","a":0,"b":2,"blows":[]}
        ]},
        {"id":"knife+fist","hands":["knife","fist"],"name":"Нож","trait":"три удара по трети без крита; два — крит, если оба прошли; один — всегда крит и сквозь блок 30%", "stances": [
            {"id":"a2b1","label":"Два удара и блок","a":2,"b":1,"blows":[{"w":"knife","crit":50}],"guard":75,"critAll":1},
            {"id":"a3","label":"Три удара по ⅓","a":3,"b":0,"blows":[{"w":"knife","mul":0.34}]},
            {"id":"a1b1","label":"Удар и блок","a":1,"b":1,"blows":[{"w":"knife","crit":100,"pierce":30}],"guard":75}
        ]},
        {"id":"knife+knife","hands":["knife","knife"],"name":"Два ножа","trait":"крит — только если ни один удар не ушёл в блок; один удар — всегда крит", "stances": [
            {"id":"a2b1","label":"Два удара и блок","a":2,"b":1,"blows":[{"w":"knife","crit":50}],"critAll":1},
            {"id":"a4","label":"Четыре удара","a":4,"b":0,"blows":[{"w":"knife"}]},
            {"id":"a3","label":"Три удара","a":3,"b":0,"blows":[{"w":"knife","crit":25}],"critAll":1},
            {"id":"a1b1","label":"Удар и блок","a":1,"b":1,"blows":[{"w":"knife","crit":100}],"critAll":1}
        ]},
        {"id":"sword+knife","hands":["sword","knife"],"name":"Меч и нож","trait":"нож в левой — добить или отвести удар", "stances": [
            {"id":"a1b1","label":"Удар и блок","a":1,"b":1,"blows":[{"w":"sword"}]},
            {"id":"a2","label":"Меч и нож","a":2,"b":0,"blows":[{"w":"sword"},{"w":"knife","crit":50}]},
            {"id":"a1b2","label":"Удар и два блока","a":1,"b":2,"blows":[{"w":"sword"}],"guard":75}
        ]},
        {"id":"shield+fist","hands":["shield","fist"],"name":"Щит","trait":"без оружия: толчок щитом, зато два блока", "stances": [
            {"id":"a1b2","label":"Толчок и два блока","a":1,"b":2,"blows":[{"w":"shield"}]},
            {"id":"a2b1","label":"Толчок, кулак, блок","a":2,"b":1,"blows":[{"w":"shield"},{"w":"fist"}]}
        ]},
        {"id":"knife+shield","hands":["knife","shield"],"name":"Нож и щит","trait":"со щитом удар вполсилы и крит реже", "stances": [
            {"id":"a1b2","label":"Удар и два блока","a":1,"b":2,"blows":[{"w":"knife","mul":0.5,"crit":35}]},
            {"id":"a2b1","label":"Два удара и блок","a":2,"b":1,"blows":[{"w":"knife","mul":0.5,"crit":15}],"critAll":1}
        ]},
        {"id":"axe+fist","hands":["axe","fist"],"name":"Топор","trait":"рубит сквозь блок; сам блокирует хуже", "stances": [
            {"id":"a1b1","label":"Удар и блок","a":1,"b":1,"blows":[{"w":"axe"}],"guard":75},
            {"id":"a2","label":"Два удара по ½","a":2,"b":0,"blows":[{"w":"axe","mul":0.5}]},
            {"id":"b2","label":"Два блока","a":0,"b":2,"blows":[],"guard":75}
        ]},
        {"id":"axe+axe","hands":["axe","axe"],"name":"Два топора","trait":"тяжело: два удара по 0,8; блок хуже", "stances": [
            {"id":"a1b1","label":"Удар и блок","a":1,"b":1,"blows":[{"w":"axe"}],"guard":75},
            {"id":"a2","label":"Два удара","a":2,"b":0,"blows":[{"w":"axe","mul":0.8}]},
            {"id":"b2","label":"Два блока","a":0,"b":2,"blows":[],"guard":75}
        ]},
        {"id":"sword+axe","hands":["sword","axe"],"name":"Меч и топор","trait":"бьёт топором, закрывается мечом", "stances": [
            {"id":"a1b1","label":"Топор и блок","a":1,"b":1,"blows":[{"w":"axe"}]},
            {"id":"a2","label":"Топор и меч","a":2,"b":0,"blows":[{"w":"axe"},{"w":"sword"}]},
            {"id":"b2","label":"Два блока","a":0,"b":2,"blows":[]}
        ]},
        {"id":"axe+knife","hands":["axe","knife"],"name":"Топор и нож","trait":"топор рубит, нож добивает; блок хуже", "stances": [
            {"id":"a1b1","label":"Удар и блок","a":1,"b":1,"blows":[{"w":"axe"}],"guard":75},
            {"id":"a2","label":"Топор и нож","a":2,"b":0,"blows":[{"w":"axe"},{"w":"knife","crit":50}]},
            {"id":"b2","label":"Два блока","a":0,"b":2,"blows":[],"guard":75}
        ]},
        {"id":"axe+shield","hands":["axe","shield"],"name":"Топор и щит","trait":"со щитом удар вполсилы, но всё равно рубит сквозь блок", "stances": [
            {"id":"a1b2","label":"Удар и два блока","a":1,"b":2,"blows":[{"w":"axe","mul":0.5}]},
            {"id":"a2b1","label":"Два удара и блок","a":2,"b":1,"blows":[{"w":"axe","mul":0.5}]}
        ]},
        {"id":"axe2h","hands":["axe2h"],"name":"Двуручный топор","trait":"бьёт по двум соседним зонам; «Всем весом» пробивает блок, но потом пропуск хода", "stances": [
            {"id":"a2b1","label":"Удар по двум зонам","a":2,"b":1,"span":1,"blows":[{"w":"axe2h","mul":0.9,"pierce":0}]},
            {"id":"heavy","label":"Всем весом","a":2,"b":1,"span":1,"blows":[{"w":"axe2h","pierce":30}],"skip":1}
        ]},
        {"id":"sword2h","hands":["sword2h"],"name":"Двуручный меч","trait":"чистый удар 15; размах по трём соседним зонам — через ход", "stances": [
            {"id":"a1b1","label":"Удар и блок","a":1,"b":1,"blows":[{"w":"sword2h"}]},
            {"id":"sweep","label":"Размах по трём","a":3,"b":1,"span":1,"blows":[{"w":"sword2h","mul":0.34}],"rest":1}
        ]}
    ]
};
