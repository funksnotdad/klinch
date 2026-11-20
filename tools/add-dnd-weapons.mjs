// tools/add-dnd-weapons.mjs — PT 2026-11-20, one-off: the D&D 5 (SRD 5.1) melee weapons into the item
// database through the items editor's own format (formatItems), so ItemsData.js stays the editor's
// file. Adds the fields of the dice rules to the categories, the D&D numbers to the existing weapons
// (Нож is the dagger, Железный меч the longsword, Топор the battleaxe, the two-handed ones the
// greatsword and the greataxe), the new weapons with their groups and kits, healing dice to the belt.
// Run once: node tools/add-dnd-weapons.mjs (a second run changes nothing).
import fs from 'node:fs';
import path from 'node:path';
import url from 'node:url';
import vm from 'node:vm';
import { formatItems, validateItems } from '../_utils/items/items-format.mjs';

const ROOT = path.resolve(path.dirname(url.fileURLToPath(import.meta.url)), '..');
const FILE = path.join(ROOT, 'js/ItemsData.js');
const ctx = {};
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(FILE, 'utf8').replace(/^const ITEM_DB =/m, 'globalThis.ITEM_DB ='), ctx);
const db = JSON.parse(JSON.stringify(ctx.ITEM_DB));

// --- the categories know the new fields
const addFields = (id, list) => { const c = db.categories.find(x => x.id === id); for (const f of list) if (!c.fields.includes(f)) c.fields.push(f); };
addFields('weapon', ['dice', 'vers', 'dtype', 'props']);
addFields('shield', ['dice', 'dtype', 'props']);
addFields('consumable', ['healDice', 'bonus']);
const cons = db.categories.find(x => x.id === 'consumable');
cons.desc = 'Бинты, настои, зелья: на поясе. Бинт занимает действие, настой пьют бонусным действием.';

// --- new weapon groups
const groups = [
    { id: 'maces', name: 'Булавы и молоты', hands: 1, desc: 'Дробящее в одной руке: дубинка, булава, молот, цеп, кирка. Дробящий крит может сбить с ног.' },
    { id: 'spears', name: 'Копья и посохи', hands: 1, desc: 'Копьё, дротик, трезубец, боевой посох. Свободная вторая рука даёт больший кубик.' },
    { id: 'polearms', name: 'Древковое', hands: 2, desc: 'Глефа, алебарда, пика, длинное копьё: тяжёлое, двумя руками, с досягаемостью.' },
    { id: 'mauls', name: 'Тяжёлые молоты', hands: 2, desc: 'Кувалда и палица двумя руками: бьют по двум зонам, сбивают с ног.' },
    { id: 'whips', name: 'Кнуты', hands: 1, desc: 'Кнут: фехтовальное оружие с досягаемостью, урон маленький.' }
];
for (const g of groups) if (!db.groups.some(x => x.id === g.id)) db.groups.push(g);

// --- the existing weapons get their D&D numbers
const set = (id, f) => { const it = db.items.find(x => x.id === id); if (it) Object.assign(it, f); };
set('fist', { dice: '1', dtype: 'дробящий' });
set('iron_sword', { dice: '1d8', vers: '1d10', dtype: 'рубящий', props: 'универсальное' });
set('knife', { dice: '1d4', dtype: 'колющий', props: 'лёгкое фехтовальное метательное' });
set('axe', { dice: '1d8', vers: '1d10', dtype: 'рубящий', props: 'универсальное' });
set('old_sword2h', { dice: '2d6', dtype: 'рубящий', props: 'тяжёлое двуручное' });
set('axe2h', { dice: '1d12', dtype: 'рубящий', props: 'тяжёлое двуручное' });
set('shovel', { dice: '1d8', dtype: 'дробящий', props: 'двуручное' });
set('shield', { dice: '1d4', dtype: 'дробящий', props: '' });
set('bandage', { heal: 15, healDice: '1d4+2', bonus: 0, desc: 'Тугая перевязка: 1d4+2 хита. Перевязка занимает действие: в этот размен не бьёте, блок как в стойке.' });
set('draught', { heal: 25, healDice: '2d4+2', bonus: 1, desc: 'Алхимический настой, зелье лечения из SRD: 2d4+2 хита. Пьётся бонусным действием: бить в этот размен можно.' });

// --- the new ones (SRD 5.1 simple and martial melee weapons; Нож, меч, топор и двуручные уже есть).
// dmg is the old «Зоны» number for the same weapon: (average die + 3) x 1.6
const avg = (d) => { const m = /^(\d+)d(\d+)$/.exec(d); return m ? +m[1] * (+m[2] + 1) / 2 : 1; };
const zonesDmg = (d) => Math.round((avg(d) + 3) * 1.6);
const W = (id, name, group, dice, dtype, props, size, price, short, desc, vers) =>
    Object.assign({ id, name, category: 'weapon', desc, group, dmg: zonesDmg(dice), short, size, count: 1, price, dice, dtype, props }, vers ? { vers } : {});
const weapons = [
    W('club', 'Дубинка', 'maces', '1d4', 'дробящий', 'лёгкое', '1x2', 2, 'дубинка', 'Окованная палка. Простое оружие, лёгкое: дробящий удар 1d4.'),
    W('mace', 'Булава', 'maces', '1d6', 'дробящий', '', '1x3', 10, 'булава', 'Железное навершие на рукояти: дробящий удар 1d6, крит может сбить с ног.'),
    W('light_hammer', 'Лёгкий молот', 'maces', '1d4', 'дробящий', 'лёгкое метательное', '1x2', 4, 'молоток', 'Молот в одну руку: лёгкий, дробящий 1d4.'),
    W('morningstar', 'Моргенштерн', 'maces', '1d8', 'колющий', '', '1x3', 30, 'моргенштерн', 'Шар с шипами на рукояти: колющий 1d8.'),
    W('warhammer', 'Боевой молот', 'maces', '1d8', 'дробящий', 'универсальное', '1x3', 30, 'молот', 'Тяжёлый молот: дробящий 1d8, свободной второй рукой 1d10.', '1d10'),
    W('war_pick', 'Боевая кирка', 'maces', '1d8', 'колющий', '', '1x3', 10, 'кирка', 'Клюв на рукояти пробивает кольчугу: колющий 1d8.'),
    W('flail', 'Цеп', 'maces', '1d8', 'дробящий', '', '1x3', 20, 'цеп', 'Шар на цепи: дробящий 1d8.'),
    W('handaxe', 'Ручной топор', 'axes', '1d6', 'рубящий', 'лёгкое метательное', '1x2', 10, 'топорик', 'Небольшой топор: лёгкий, рубящий 1d6.'),
    W('sickle', 'Серп', 'knives', '1d4', 'рубящий', 'лёгкое', '1x2', 2, 'серп', 'Серп Земляных: лёгкий, рубящий 1d4.'),
    W('shortsword', 'Короткий меч', 'swords', '1d6', 'колющий', 'фехтовальное лёгкое', '1x2', 20, 'кор. меч', 'Короткий клинок: фехтовальный, лёгкий, колющий 1d6.'),
    W('scimitar', 'Скимитар', 'swords', '1d6', 'рубящий', 'фехтовальное лёгкое', '1x3', 50, 'скимитар', 'Изогнутый клинок: фехтовальный, лёгкий, рубящий 1d6.'),
    W('rapier', 'Рапира', 'swords', '1d8', 'колющий', 'фехтовальное', '1x3', 50, 'рапира', 'Длинный узкий клинок: фехтовальный, колющий 1d8.'),
    W('spear', 'Копьё', 'spears', '1d6', 'колющий', 'метательное универсальное', '1x4', 4, 'копьё', 'Древко с наконечником: колющий 1d6, свободной второй рукой 1d8.', '1d8'),
    W('javelin', 'Дротик', 'spears', '1d6', 'колющий', 'метательное', '1x3', 4, 'дротик', 'Короткое метательное копьё: колющий 1d6.'),
    W('trident', 'Трезубец', 'spears', '1d6', 'колющий', 'метательное универсальное', '1x4', 10, 'трезубец', 'Три зубца на древке: колющий 1d6, свободной второй рукой 1d8.', '1d8'),
    W('quarterstaff', 'Боевой посох', 'spears', '1d6', 'дробящий', 'универсальное', '1x4', 2, 'посох', 'Окованный посох: дробящий 1d6, свободной второй рукой 1d8.', '1d8'),
    W('glaive', 'Глефа', 'polearms', '1d10', 'рубящий', 'тяжёлое досягаемость двуручное', '1x4', 40, 'глефа', 'Клинок на длинном древке: рубящий 1d10, двумя руками, бьёт с досягаемостью.'),
    W('halberd', 'Алебарда', 'polearms', '1d10', 'рубящий', 'тяжёлое досягаемость двуручное', '1x4', 40, 'алебарда', 'Топор и шип на древке: рубящий 1d10, двумя руками, с досягаемостью.'),
    W('pike', 'Пика', 'polearms', '1d10', 'колющий', 'тяжёлое досягаемость двуручное', '1x4', 10, 'пика', 'Очень длинное копьё: колющий 1d10, двумя руками, с досягаемостью.'),
    W('lance', 'Длинное копьё', 'polearms', '1d12', 'колющий', 'досягаемость двуручное', '1x4', 20, 'дл. копьё', 'Кавалерийское копьё, пешим двумя руками: колющий 1d12, с досягаемостью.'),
    W('maul', 'Кувалда', 'mauls', '2d6', 'дробящий', 'тяжёлое двуручное', '1x4', 20, 'кувалда', 'Молот двумя руками: дробящий 2d6, сбивает с ног.'),
    W('greatclub', 'Палица', 'mauls', '1d8', 'дробящий', 'двуручное', '1x4', 2, 'палица', 'Тяжёлая дубина двумя руками: дробящий 1d8.'),
    W('whip', 'Кнут', 'whips', '1d4', 'рубящий', 'фехтовальное досягаемость', '1x2', 4, 'кнут', 'Кожаный кнут: фехтовальный, с досягаемостью, рубящий 1d4.')
];
const at = db.items.findIndex(x => x.id === 'shield');
for (const w of weapons) if (!db.items.some(x => x.id === w.id)) db.items.splice(at, 0, w);

// --- kits for the new groups, after the ones they are like
const copy = (from, id, hands, name, trait, swap) => {
    const k = db.kits.find(x => x.id === from);
    const stances = JSON.parse(JSON.stringify(k.stances).split('"' + swap[0] + '"').join('"' + swap[1] + '"'));
    return { id, hands, name, trait, stances };
};
const kits = [
    copy('swords+fists', 'maces+fists', ['maces', 'fists'], 'Булава', 'дробит: крит может сбить с ног', ['swords', 'maces']),
    copy('swords+shields', 'maces+shields', ['maces', 'shields'], 'Булава и щит', 'со щитом удар вполсилы, зато два блока', ['swords', 'maces']),
    copy('swords+fists', 'spears+fists', ['spears', 'fists'], 'Копьё', 'вторая рука свободна: кубик больше', ['swords', 'spears']),
    copy('swords+shields', 'spears+shields', ['spears', 'shields'], 'Копьё и щит', 'со щитом удар вполсилы, зато два блока', ['swords', 'spears']),
    copy('swords2h', 'polearms', ['polearms'], 'Древковое', 'досягаемость: удар издалека; размах по трём соседним зонам через ход', ['swords2h', 'polearms']),
    copy('axes2h', 'mauls', ['mauls'], 'Тяжёлый молот', 'по двум соседним зонам; удар всем весом сбивает с ног, потом ход пропускаете', ['axes2h', 'mauls']),
    copy('swords+fists', 'whips+fists', ['whips', 'fists'], 'Кнут', 'досягаемость, удар слабый', ['swords', 'whips'])
];
for (const k of kits) if (!db.kits.some(x => x.id === k.id)) db.kits.push(k);

// --- an Окованный сундук may hold the martial ones now and then
const rich = (db.containers || []).find(c => c.id === 'rich_chest');
if (rich) for (const [id, chance] of [['rapier', 5], ['warhammer', 5], ['halberd', 4], ['maul', 4], ['morningstar', 5], ['glaive', 3]]) if (!rich.items.some(x => x.id === id)) rich.items.push({ id, chance });

const v = validateItems(db);
if (!v.ok) { console.error('ItemsData не прошёл проверку: ' + v.where + ': ' + v.error); process.exit(1); }
fs.writeFileSync(FILE, formatItems(db));
console.log('ItemsData.js: оружия ' + db.items.filter(x => x.category === 'weapon').length + ', групп ' + db.groups.length + ', наборов ' + db.kits.length);
