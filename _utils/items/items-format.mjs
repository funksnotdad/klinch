// items-format.mjs — the item database's shape, checks and file format (js/ItemsData.js). Pure:
// no Node imports, so the items editor page (_utils/items) and the server's save
// (save-items.mjs) and the tests share it.
//
// ITEM_DB = { categories, groups, items, kits }:
//   category — { id, name, desc, fields: [item field keys shown for its items] }
//   group    — { id, name, hands: 1 | 2, desc }: a weapon group (Мечи, Ножи, Щиты…) — an item
//              in it goes into a hand and takes the group's kits
//   item     — { id, name, category, desc, ...fields } (FIELDS below: group, dmg, critMul,
//              cleave, short, count, heal, price, weight; unknown keys are kept as they are)
//   kit      — { id, hands: [ref, ref] | [two-handed ref], name, trait, stances: [...] }; a ref is
//              a group id (any item of the group) or an item id (a kit of that very item); the
//              game takes the most exact kit: two items, an item and a group, two groups
//   stance   — { id, label, a, b, span, blows: [{ w, mul, crit, pierce }], guard, all, critAll,
//              rest, skip } (STANCE_FIELDS below); w — one of the kit's refs: the item in that hand
//              strikes with its own numbers
//   container — { id, name, look, w, h, spawn, coinsMin, coinsMax, minChance, maxChance, items:
//              [{ id, chance }] } (PT 2026-11-20, CONTAINER_FIELDS below): a kind of loot container
//              — its grid, the chance it stands at its spot this Moon, the silver (minChance % to
//              find at least coinsMin, falling to maxChance % for coinsMax), each item's chance

/** Item fields the editor knows: key → label, kind, range, hint. A category picks which it shows. */
export const FIELDS = {
    group: { label: 'Группа оружия', kind: 'group', def: '', hint: 'в какие наборы входит и сколько рук занимает; пусто — в руку не берётся' },
    dmg: { label: 'Урон', kind: 'number', min: 0, max: 99, step: 1, def: 0, hint: 'базовый урон одного удара; стойка умножает его' },
    critMul: { label: 'Крит ×', kind: 'number', min: 1, max: 5, step: 0.1, def: 2, hint: 'во сколько раз крит сильнее обычного удара (шанс — на стойке)' },
    cleave: { label: 'Сквозь блок, %', kind: 'number', min: 0, max: 100, step: 5, def: 0, hint: 'сколько удара проходит, если враг закрыл эту зону (топор)' },
    short: { label: 'Короткое имя', kind: 'text', def: '', hint: 'как удар называется на кнопке стойки: «меч 12»' },
    size: { label: 'Размер в мешке', kind: 'text', def: '1x1', hint: 'ширина×высота в ячейках мешка (M20): нож 1x2, меч 1x3, двуручное 1x4, щит 2x2; в мешке вещь можно повернуть' },
    stack: { label: 'Стопка до', kind: 'number', min: 1, max: 9999, step: 1, def: 1, hint: 'сколько складывается в одну вещь (M20): у кошеля — серебро; 1 — не складывается, каждая вещь отдельно' },
    count: { label: 'В инвентаре, шт.', kind: 'number', min: 0, max: 9, step: 1, def: 1, hint: 'сколько штук лежит в инвентаре гима' },
    heal: { label: 'Лечит, HP', kind: 'number', min: 0, max: 100, step: 1, def: 0, hint: 'сколько HP возвращает в размене — вместо удара, до ударов врага; лишнее сверх максимума пропадает' },
    // PT 2026-11-20: the D&D 5 rules of the fight (SRD 5.1)
    dice: { label: 'Кубик урона (D&D)', kind: 'text', def: '', hint: 'урон по правилам D&D: 1d8, 2d6; к нему прибавляется модификатор Силы (у фехтовального большей из Силы и Ловкости)' },
    vers: { label: 'Кубик двумя руками', kind: 'text', def: '', hint: 'универсальное оружие: этот кубик, когда другая рука пуста (длинный меч 1d10)' },
    dtype: { label: 'Вид урона', kind: 'text', def: '', hint: 'рубящий, колющий или дробящий; дробящий крит может сбить с ног' },
    props: { label: 'Свойства', kind: 'text', def: '', hint: 'через пробел: лёгкое, фехтовальное, тяжёлое, досягаемость, двуручное, универсальное, метательное' },
    healDice: { label: 'Лечит кубиком (D&D)', kind: 'text', def: '', hint: 'сколько хитов возвращает в бою по правилам D&D: 2d4+2' },
    bonus: { label: 'Бонусным действием', kind: 'number', min: 0, max: 1, step: 1, def: 0, hint: '1: применяется бонусным действием, бить в этот размен можно; 0: занимает действие, удара нет' },
    healPct: { label: 'Лечит, % хитов', kind: 'number', min: 0, max: 100, step: 5, def: 0, hint: 'сколько процентов наибольших хитов возвращает (2026-11-22: бинт и настой по 50)' },
    healTurns: { label: 'За сколько ходов', kind: 'number', min: 1, max: 10, step: 1, def: 1, hint: '1: сразу; 3: поровну за три хода (в бою размен, на вылазке действие)' },
    torn: { label: 'Удар срывает', kind: 'number', min: 0, max: 1, step: 1, def: 0, hint: '1: пропущенный удар срывает снадобье целиком (бинт); 0: сбивает только следующую часть (настой)' },
    // 2026-11-25 armour: worn on a place, it raises the armor class there
    slot: { label: 'Место брони', kind: 'slot', def: '', hint: 'куда надевается: КД растёт только там' },
    ac: { label: 'КД', kind: 'number', min: 0, max: 8, step: 1, def: 0, hint: 'сколько прибавляет к КД своего места' },
    noise: { label: 'Шум', kind: 'number', min: 0, max: 6, step: 1, def: 0, hint: 'шум всей брони складывается: каждые два слышно на клетку дальше' },
    slow: { label: 'Медлительность', kind: 'number', min: 0, max: 6, step: 1, def: 0, hint: 'сколько отнимает у броска инициативы' },
    price: { label: 'Цена', kind: 'number', min: 0, max: 99999, step: 1, def: 0, hint: 'цена в серебре у торговца (#65); продать ему — за долю цены (SORTIE_SELL_RATE)' },
    weight: { label: 'Вес', kind: 'number', min: 0, max: 999, step: 0.1, def: 0, hint: 'вес (пока нигде не используется)' }
};

/** The places armour is worn on (BrawlData BRAWL_ZONES). */
export const ARMOR_SLOTS = { head: 'голова', body: 'корпус', arms: 'руки', legs: 'ноги' };

/** Stance fields: key → label, kind, range, default (a default is not written to the file). */
export const STANCE_FIELDS = {
    a: { label: 'Ударов', kind: 'number', min: 0, max: 4, step: 1, def: 1, hint: 'сколько зон бить (разных)' },
    b: { label: 'Блоков', kind: 'number', min: 0, max: 2, step: 1, def: 1, hint: 'сколько зон закрыть' },
    span: { label: 'Смежные зоны', kind: 'check', def: 0, hint: 'удары идут в соседние зоны подряд (размах): игрок выбирает одну зону, остальные рядом' },
    guard: { label: 'Блок держит, %', kind: 'number', min: 0, max: 100, step: 5, def: 100, hint: 'сколько удара врага останавливает закрытая зона' },
    all: { label: 'Все прошли ×', kind: 'number', min: 0, max: 3, step: 0.1, def: 0, hint: 'множитель каждому удару, если ни один не ушёл в блок; 0 — нет' },
    critAll: { label: 'Крит, только если все прошли', kind: 'check', def: 0, hint: 'шанс крита работает, только когда ни один удар не попал в блок' },
    rest: { label: 'Перезарядка, ходов', kind: 'number', min: 0, max: 5, step: 1, def: 0, hint: 'после стойки она недоступна столько разменов («через ход» — 1)' },
    skip: { label: 'Пропуск хода после', kind: 'number', min: 0, max: 3, step: 1, def: 0, hint: 'после стойки герой пропускает столько разменов: ни удара, ни блока' }
};

/** Blow fields: the item that strikes, its multiplier, crit chance, share through a guard. */
export const BLOW_FIELDS = {
    mul: { label: '×', kind: 'number', min: 0, max: 5, step: 0.05, def: 1, hint: 'множитель урона предмета' },
    crit: { label: 'Крит, %', kind: 'number', min: 0, max: 100, step: 5, def: 0, hint: 'шанс крита при попадании; 100 — всегда (и сквозь блок)' },
    pierce: { label: 'Сквозь блок, %', kind: 'number', min: 0, max: 100, step: 5, def: null, hint: 'пусто — как у предмета' },
    // PT 2026-11-20: the D&D rules have their own balance of the kits
    dmul: { label: '× D&D', kind: 'number', min: 0, max: 5, step: 0.05, def: null, hint: 'множитель урона удара по правилам D&D (кубик + модификатор); пусто — как ×' }
};

/** Container fields (PT 2026-11-20): key → label, kind, range, default, hint. */
export const CONTAINER_FIELDS = {
    look: { label: 'Вид', kind: 'look', def: 'crate', hint: 'как выглядит в подземелье' },
    w: { label: 'Ширина, ячеек', kind: 'number', min: 1, max: 8, step: 1, def: 4, hint: 'вместимость: ширина сетки' },
    h: { label: 'Высота, ячеек', kind: 'number', min: 1, max: 8, step: 1, def: 3, hint: 'вместимость: высота сетки' },
    spawn: { label: 'Шанс появиться, %', kind: 'number', min: 0, max: 100, step: 1, def: 100, hint: 'стоит ли он на своём месте в подземелье, в каждую Луну заново' },
    coinsMin: { label: 'Серебро от', kind: 'number', min: 0, max: 9999, step: 1, def: 0, hint: 'столько или больше выпадает с шансом минимума' },
    coinsMax: { label: 'Серебро до', kind: 'number', min: 0, max: 9999, step: 1, def: 0, hint: 'столько выпадает с шансом максимума, между ними шанс падает плавно' },
    minChance: { label: 'Шанс минимума, %', kind: 'number', min: 0, max: 100, step: 1, def: 90, hint: 'шанс найти хотя бы минимум, иначе серебра нет' },
    maxChance: { label: 'Шанс максимума, %', kind: 'number', min: 0, max: 100, step: 0.5, def: 2, hint: 'шанс найти максимум (больше не бывает)' }
};

/** The looks a container may have (Arch3D draws them). */
export const CONTAINER_LOOKS = { chest: 'сундук', crate: 'ящик', sack: 'мешок', barrel: 'бочка' };

export const ITEMS_HEADER = `// ItemsData.js — the item database: categories, weapon groups, items (weapons, shields, valuables,
// ingredients, materials…) and the hand kits with their stances for the «Зоны» exchange (M19,
// BrawlData.js): a kit names two groups (any sword with any shield) or a very item.
// Written by the items editor (items.bat -> /_utils/items/): edit it there — this file is
// rewritten whole on save, a backup goes to _utils/.backups/. Numbers: dmg — a blow's damage,
// mul — a stance's multiplier, crit / pierce / guard / cleave — percent.
`;

const ID = /^[a-z][a-z0-9_]*$/;
const KIT_ID = /^[a-z][a-z0-9_+]*$/;
const CTRL = /[\u0000-\u001f\u007f`\\]/;
const num = (v) => typeof v === 'number' && isFinite(v);
const text = (v, max) => typeof v === 'string' && v.length <= max && !CTRL.test(v);

// A problem found: { ok: false, code, error, where } — `where` names the record for the editor.
const bad = (where, error) => ({ ok: false, code: 'bad_items', error, where });

/** Checks the database; { ok: true } or the first problem. */
export function validateItems(db) {
    if (!db || !Array.isArray(db.categories) || !Array.isArray(db.groups) || !Array.isArray(db.items) || !Array.isArray(db.kits)) return bad('', 'нет списков categories / groups / items / kits');
    if (db.containers != null && !Array.isArray(db.containers)) return bad('', 'containers — список');
    const cats = new Set(), groups = new Map(), items = new Map(), kits = new Set(), pairs = new Map();
    for (const c of db.categories) {
        const w = 'категория ' + (c && c.id);
        if (!c || !ID.test(c.id || '')) return bad(w, 'идентификатор — латиница, цифры, _ (с буквы)');
        if (cats.has(c.id)) return bad(w, 'идентификатор повторяется');
        if (!text(c.name, 60) || !c.name.trim()) return bad(w, 'нет названия');
        if (c.desc != null && !text(c.desc, 400)) return bad(w, 'описание слишком длинное или с запретными символами');
        if (!Array.isArray(c.fields) || c.fields.some(f => !FIELDS[f])) return bad(w, 'неизвестное поле');
        cats.add(c.id);
    }
    for (const g of db.groups) {
        const w = 'группа ' + (g && g.id);
        if (!g || !ID.test(g.id || '')) return bad(w, 'идентификатор — латиница, цифры, _ (с буквы)');
        if (groups.has(g.id)) return bad(w, 'идентификатор повторяется');
        if (!text(g.name, 60) || !g.name.trim()) return bad(w, 'нет названия');
        if (g.hands !== 1 && g.hands !== 2) return bad(w, 'рук — 1 или 2');
        if (g.desc != null && !text(g.desc, 400)) return bad(w, 'описание слишком длинное или с запретными символами');
        groups.set(g.id, g);
    }
    for (const it of db.items) {
        const w = 'предмет ' + (it && it.id);
        if (!it || !ID.test(it.id || '')) return bad(w, 'идентификатор — латиница, цифры, _ (с буквы)');
        if (items.has(it.id)) return bad(w, 'идентификатор повторяется');
        if (!text(it.name, 60) || !it.name.trim()) return bad(w, 'нет названия');
        if (!cats.has(it.category)) return bad(w, 'нет такой категории: ' + it.category);
        if (groups.has(it.id)) return bad(w, 'так уже называется группа оружия — нужен другой идентификатор');
        if (it.desc != null && !text(it.desc, 400)) return bad(w, 'описание слишком длинное или с запретными символами');
        for (const [k, f] of Object.entries(FIELDS)) {
            if (it[k] == null) continue;
            if (f.kind === 'text' && !text(it[k], 40)) return bad(w, f.label + ': текст до 40 знаков');
            if (f.kind === 'number' && (!num(it[k]) || it[k] < f.min || it[k] > f.max)) return bad(w, f.label + ': число от ' + f.min + ' до ' + f.max);
            if (f.kind === 'slot' && it[k] !== '' && !ARMOR_SLOTS[it[k]]) return bad(w, f.label + ': ' + Object.keys(ARMOR_SLOTS).join(', '));
            if (f.kind === 'group' && !groups.has(it[k])) return bad(w, f.label + ': нет такой группы: ' + it[k]);
            if (k === 'size' && !/^[1-4]x[1-4]$/.test(it[k])) return bad(w, f.label + ': ширина×высота от 1 до 4, например 1x3');
        }
        items.set(it.id, it);
    }
    // How many hands a ref takes: a group's own, an item's group's; 0 — not a weapon (or unknown).
    const handsOf = (ref) => groups.has(ref) ? groups.get(ref).hands : items.has(ref) && groups.has(items.get(ref).group) ? groups.get(items.get(ref).group).hands : 0;
    for (const k of db.kits) {
        const w = 'набор ' + (k && k.id);
        if (!k || !KIT_ID.test(k.id || '')) return bad(w, 'идентификатор — латиница, цифры, _ и +');
        if (kits.has(k.id)) return bad(w, 'идентификатор повторяется');
        if (!text(k.name, 60) || !k.name.trim()) return bad(w, 'нет названия');
        if (k.trait != null && !text(k.trait, 200)) return bad(w, 'черта слишком длинная или с запретными символами');
        if (!Array.isArray(k.hands) || k.hands.length < 1 || k.hands.length > 2 || !k.hands.every(handsOf)) return bad(w, 'руки — группы оружия или предметы с группой');
        const two = k.hands.length === 1;
        if (two !== (handsOf(k.hands[0]) === 2) || (!two && k.hands.some(r => handsOf(r) === 2))) return bad(w, 'двуручное — одно в наборе, одноручного — два');
        const pair = k.hands.slice().sort().join('+');
        if (pairs.has(pair)) return bad(w, 'такие руки уже есть в наборе ' + pairs.get(pair));
        pairs.set(pair, k.id);
        if (!Array.isArray(k.stances) || !k.stances.length || k.stances.length > 4) return bad(w, 'стоек от 1 до 4');
        const ids = new Set();
        for (const st of k.stances) {
            const ws = w + ', стойка ' + (st && st.id);
            if (!st || !ID.test(st.id || '')) return bad(ws, 'идентификатор стойки — латиница, цифры, _');
            if (ids.has(st.id)) return bad(ws, 'идентификатор стойки повторяется');
            ids.add(st.id);
            if (!text(st.label, 40) || !st.label.trim()) return bad(ws, 'нет надписи на кнопке');
            for (const [key, f] of Object.entries(STANCE_FIELDS)) {
                const v = st[key];
                if (v == null) continue;
                if (f.kind === 'check' ? !(v === true || v === false || v === 0 || v === 1) : (!num(v) || v < f.min || v > f.max)) return bad(ws, f.label + ': ' + (f.kind === 'check' ? 'да или нет' : 'от ' + f.min + ' до ' + f.max));
            }
            if (!num(st.a) || !num(st.b)) return bad(ws, '«Ударов» и «Блоков» — числа');
            const a = st.a, b = st.b;
            if (a + b < 1) return bad(ws, 'нужен хотя бы удар или блок');
            if (st.span && a < 2) return bad(ws, 'смежные зоны — от двух ударов');
            if (!Array.isArray(st.blows) || (a > 0 && !st.blows.length)) return bad(ws, 'у стойки с ударами нужен хотя бы один удар в списке');
            for (const bl of st.blows) {
                if (!bl || !k.hands.includes(bl.w)) return bad(ws, 'удар — тем, что в руках набора');
                for (const [key, f] of Object.entries(BLOW_FIELDS)) {
                    const v = bl[key];
                    if (v == null) continue;
                    if (!num(v) || v < f.min || v > f.max) return bad(ws, 'удар ' + f.label + ': от ' + f.min + ' до ' + f.max);
                }
            }
        }
        // In a fight the marked zones pick the stance (#54): two with the same counts can't both be picked.
        const counts = new Map();
        for (const st of k.stances) {
            const c = st.a + ':' + st.b;
            if (counts.has(c)) return bad(w, 'стойки ' + counts.get(c) + ' и ' + st.id + ': одинаково ударов и блоков — в бою стойку выбирают зоны, вторую не выбрать');
            counts.set(c, st.id);
        }
        kits.add(k.id);
    }
    const conts = new Set();
    for (const c of db.containers || []) {
        const w = 'контейнер ' + (c && c.id);
        if (!c || !ID.test(c.id || '')) return bad(w, 'идентификатор — латиница, цифры, _ (с буквы)');
        if (conts.has(c.id)) return bad(w, 'идентификатор повторяется');
        if (!text(c.name, 60) || !c.name.trim()) return bad(w, 'нет названия');
        if (!CONTAINER_LOOKS[c.look]) return bad(w, 'вид: ' + Object.keys(CONTAINER_LOOKS).join(', '));
        for (const [k, f] of Object.entries(CONTAINER_FIELDS)) {
            if (f.kind !== 'number') continue;
            if (!num(c[k]) || c[k] < f.min || c[k] > f.max) return bad(w, f.label + ': число от ' + f.min + ' до ' + f.max);
        }
        if (c.coinsMax < c.coinsMin) return bad(w, 'максимум серебра меньше минимума');
        if (c.maxChance > c.minChance) return bad(w, 'шанс максимума больше шанса минимума');
        if (!Array.isArray(c.items)) return bad(w, 'нет списка предметов');
        for (const x of c.items) {
            if (!x || !items.has(x.id)) return bad(w, 'нет такого предмета: ' + (x && x.id));
            if (!num(x.chance) || x.chance < 0 || x.chance > 100) return bad(w, 'шанс предмета ' + x.id + ': от 0 до 100');
        }
        conts.add(c.id);
    }
    return { ok: true };
}

// One record as a line of JSON with the keys in a fixed order (known first, then the rest);
// defaults and empty values are dropped, so the file stays short and diffs stay small.
function line(obj, order, defaults) {
    const out = {};
    const keys = [...order.filter(k => k in obj), ...Object.keys(obj).filter(k => !order.includes(k)).sort()];
    for (const k of keys) {
        const v = obj[k];
        if (v === undefined || v === null || v === '') continue;
        if (defaults && k in defaults && defaults[k] === v) continue;
        out[k] = v;
    }
    return JSON.stringify(out);
}

// a and b are always written (a stance reads at a glance); the rest — only when not the default.
const stanceDefaults = Object.fromEntries(Object.entries(STANCE_FIELDS).filter(([k]) => k !== 'a' && k !== 'b').map(([k, f]) => [k, f.def]));
const blowDefaults = { mul: 1, crit: 0 };

// A blow inside a stance line: { w, mul, crit, pierce } without defaults.
const blowObj = (bl) => JSON.parse(line(bl, ['w', 'mul', 'crit', 'pierce', 'dmul'], blowDefaults));

/** The whole ItemsData.js text for a database (validated first by the caller). */
export function formatItems(db) {
    const ind = '    ';
    const out = [ITEMS_HEADER, '/** @type {any} */', 'const ITEM_DB = {', ind + 'categories: ['];
    db.categories.forEach((c, i) => out.push(ind + ind + line(c, ['id', 'name', 'desc', 'fields']) + (i < db.categories.length - 1 ? ',' : '')));
    out.push(ind + '],', ind + 'groups: [');
    db.groups.forEach((g, i) => out.push(ind + ind + line(g, ['id', 'name', 'hands', 'desc']) + (i < db.groups.length - 1 ? ',' : '')));
    out.push(ind + '],', ind + 'items: [');
    db.items.forEach((it, i) => out.push(ind + ind + line(it, ['id', 'name', 'category', 'desc', ...Object.keys(FIELDS)]) + (i < db.items.length - 1 ? ',' : '')));
    out.push(ind + '],', ind + 'kits: [');
    db.kits.forEach((k, i) => {
        const head = line({ id: k.id, hands: k.hands, name: k.name, trait: k.trait }, ['id', 'hands', 'name', 'trait']);
        out.push(ind + ind + head.slice(0, -1) + ', "stances": [');
        k.stances.forEach((st, j) => {
            const s = Object.assign({}, st, { blows: (st.blows || []).map(blowObj) });
            if (s.span) s.span = 1;
            if (s.critAll) s.critAll = 1;
            out.push(ind + ind + ind + line(s, ['id', 'label', 'a', 'b', 'span', 'blows', ...Object.keys(STANCE_FIELDS)], Object.assign({ blows: undefined }, stanceDefaults)) + (j < k.stances.length - 1 ? ',' : ''));
        });
        out.push(ind + ind + ']}' + (i < db.kits.length - 1 ? ',' : ''));
    });
    if (!db.containers) { out.push(ind + ']', '};', ''); return out.join('\n'); }
    out.push(ind + '],', ind + 'containers: [');
    db.containers.forEach((c, i) => {
        const rec = Object.assign({}, c, { items: (c.items || []).map(x => ({ id: x.id, chance: x.chance })) });
        out.push(ind + ind + line(rec, ['id', 'name', ...Object.keys(CONTAINER_FIELDS), 'items']) + (i < db.containers.length - 1 ? ',' : ''));
    });
    out.push(ind + ']', '};', '');
    return out.join('\n');
}
