// catalog.js — the kinds of props a level can be dressed with, in the level editor's words: the groups of
// the catalog, each kind's name and the parameters its builder reads (js/Props3D.js, js/Arch3D.js).
// A new kind in a builder needs a line here to be placed from the editor.

/** Groups in the order of the catalog: [title, { kind: name }]. */
const LEVEL_CATALOG = [
    ['Несущее и стены', {
        post: 'Деревянный столб', beam: 'Потолочная балка', boards: 'Дощатый настил потолка', timber_arch: 'Деревянная арка', frame: 'Крепёжная рама',
        rib: 'Каменное ребро свода', bay: 'Деревянная ниша', alcove: 'Ниша в стене', collapse: 'Обвал стены', skyhole: 'Дыра в своде', shaft: 'Луч света сверху',
        vines: 'Лозы и корни со свода', roots: 'Корни', rungs: 'Скобы-лестница', grate_floor: 'Решётка в полу'
    }],
    ['Бочки и ящики', {
        barrel: 'Бочка', barrel_small: 'Малая бочка', barrel_broken: 'Разбитая бочка', barrels: 'Куча бочек', vat: 'Чан', rack: 'Стойка с бочками',
        crate: 'Ящик', crate_open: 'Открытый ящик', crate_broken: 'Разбитый ящик', crates: 'Куча ящиков', sacks: 'Мешки', sack: 'Два мешка', sack_pile: 'Куча мешков', basket: 'Корзина'
    }],
    ['Мебель и полки', {
        shelf: 'Полка с кувшинами', shelf_full: 'Полная полка', cabinet: 'Шкафчик', table: 'Стол', table_set: 'Накрытый стол', desk: 'Письменный стол', bench: 'Верстак', stool: 'Табурет',
        mug: 'Столик с кружкой', lectern: 'Пюпитр', block: 'Колода', cage: 'Клетка', candlestick: 'Подсвечник', scales: 'Весы', coffin: 'Гроб'
    }],
    ['Кухня, печь, кузница', {
        oven: 'Печь', trough: 'Корыто для теста', peel: 'Лопата пекаря', flour: 'Мука', flour_trail: 'Мучной след', loaves: 'Хлебы', jars: 'Банки', herbs: 'Пучки трав', jugs: 'Кувшины',
        pots: 'Горшки', bowl: 'Миска', wax: 'Котёл воска', anvil: 'Наковальня', coal: 'Уголь', shackles: 'Кандалы', brazier: 'Жаровня'
    }],
    ['Вода и пол', {
        channel: 'Канал с водой', culvert: 'Сток', footbridge: 'Мостки через канал', puddle: 'Лужа', mud: 'Грязь', straw: 'Солома', hay: 'Сено', leaves: 'Листья', rubble: 'Щебень',
        cavein: 'Завал над спуском', bricks: 'Битый кирпич', planks: 'Доски на полу', chalk: 'Меловые знаки', nest: 'Гнездо'
    }],
    ['Прочее', {
        books: 'Стопка книг', paper: 'Бумаги', candles: 'Свечи', urn: 'Урна', bones: 'Кости', rope: 'Моток верёвки', bucket: 'Ведро', bucket_spill: 'Опрокинутое ведро',
        boat: 'Разбитая лодка', shoe: 'Башмак', shovel: 'Лопата', spears: 'Копья', wheel: 'Колесо'
    }],
    ['Дом: ходы наверх', {
        house_ladder: 'Приставная лестница к люку', house_stair: 'Лестница вдоль стены', house_corner: 'Угловая лестница', house_door: 'Ступени к двери', house_hatch: 'Закрытый люк'
    }],
    ['Фонари', { sconce: 'Кронштейн со свечой', lantern_wall: 'Фонарь на стене', lantern_hang: 'Висячий фонарь' }]
];

/** Parameters of a kind's record: name, label, step, min, max (cm unless said). */
const LEVEL_PARAMS = {
    h: { label: 'Высота, см', min: 0, max: 4000, step: 10 },
    l: { label: 'Длина, см', min: 0, max: 6000, step: 10 },
    w: { label: 'Ширина, см', min: 0, max: 6000, step: 10 },
    n: { label: 'Количество', min: 0, max: 200, step: 1 },
    v: { label: 'Вариант 0..1', min: 0, max: 1, step: 0.05 }
};
const LEVEL_KIND_PARAMS = {
    post: ['h', 'n'], beam: ['h', 'l'], boards: ['h', 'l', 'w'], rib: ['h', 'w'], frame: ['h', 'w'], alcove: ['h'], collapse: ['h'], timber_arch: ['h', 'l'], bay: ['h'],
    house_ladder: ['h', 'n', 'v'], house_stair: ['h', 'n', 'v'], house_corner: ['h', 'n', 'v'], house_door: ['n', 'v'], house_hatch: ['h'],
    sconce: ['h'], vines: ['h'], skyhole: ['h'], shaft: ['h'], rungs: ['h'], channel: ['l'], rack: ['n'], lantern_hang: ['h'], herbs: ['h'], puddle: ['w'], sacks: ['n'], roots: ['h'], chalk: ['v']
};
/** What a new prop of a kind gets (in cm), when its builder needs the size of the place. */
const LEVEL_DEFAULTS = {
    post: { h: 560 }, beam: { h: 560, l: 800 }, boards: { h: 560, l: 800, w: 800 }, rib: { h: 560, w: 800 }, frame: { h: 240, w: 240 }, timber_arch: { h: 560, l: 800 }, bay: { h: 380 },
    skyhole: { h: 560 }, shaft: { h: 560 }, vines: { h: 560 }, channel: { l: 800 }, lantern_hang: { h: 560 }, sconce: { h: 150 }, puddle: { w: 160 }, sacks: { n: 3 }, rack: { n: 4 }
};

/** Other words for a parameter of a kind (n of a stair is not a count). */
const LEVEL_HOUSE_LABELS = { n: 'Обрушена (0 или 1)', v: 'Сторона: меньше 0.5 влево', h: 'До потолка, см' };
const LEVEL_KIND_LABELS = { house_ladder: LEVEL_HOUSE_LABELS, house_stair: LEVEL_HOUSE_LABELS, house_corner: LEVEL_HOUSE_LABELS, house_door: LEVEL_HOUSE_LABELS, house_hatch: LEVEL_HOUSE_LABELS };

/** Kind -> name, over all groups. */
const LEVEL_KIND_NAMES = Object.assign({ model: 'Модель' }, ...LEVEL_CATALOG.map(g => g[1]));
