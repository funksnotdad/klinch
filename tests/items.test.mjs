// The item database (js/ItemsData.js) and the items editor's save (_utils/items): the file is
// exactly what the editor writes, broken records are refused before they reach the game, a save
// keeps a backup and the game reads back what was saved.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, test } from 'node:test';
import { formatItems, validateItems } from '../_utils/items/items-format.mjs';
import { saveItems } from '../_utils/items/save-items.mjs';
import vm from 'node:vm';
import { ROOT } from './browser-scripts.mjs';

const temps = [];
after(() => { for (const dir of temps) fs.rmSync(dir, { recursive: true, force: true }); });

// ITEM_DB as the game reads it (a classic script in node:vm), copied out of the vm realm.
const gameDb = (root) => {
  const ctx = vm.createContext({});
  vm.runInContext(fs.readFileSync(path.join(root || ROOT, 'js', 'ItemsData.js'), 'utf8') + '\nglobalThis.__db = ITEM_DB;', ctx);
  return JSON.parse(JSON.stringify(ctx.__db));
};

test('ItemsData.js проходит проверку и записан ровно так, как пишет редактор', () => {
  const db = gameDb();
  assert.deepEqual(validateItems(db), { ok: true });
  assert.equal(formatItems(db), fs.readFileSync(path.join(ROOT, 'js', 'ItemsData.js'), 'utf8'));
});

test('проверка отклоняет кривые записи до того, как они попадут в игру', () => {
  const base = gameDb();
  const broken = (fn) => { const db = JSON.parse(JSON.stringify(base)); fn(db); return validateItems(db); };
  const cases = {
    'повтор идентификатора': (db) => { db.items[1].id = db.items[0].id; },
    'кириллица в идентификаторе': (db) => { db.items[0].id = 'меч'; },
    'нет категории': (db) => { db.items[0].category = 'nope'; },
    'нет группы оружия': (db) => { db.items[0].group = 'nope'; },
    'предмет назван как группа': (db) => { db.items[0].id = 'swords'; },
    'рука — неизвестная группа': (db) => { db.kits[0].hands = ['spears', 'fists']; },
    'урон вне диапазона': (db) => { db.items[1].dmg = 500; },
    'рука — предмет, который не берётся в руку': (db) => { db.items.push({ id: 'coin', name: 'Монета', category: 'valuable' }); db.kits[0].hands = ['coin', 'fist']; },
    'удар предметом не из рук': (db) => { db.kits[0].stances[0].blows[0].w = 'axe'; },
    'ни удара, ни блока': (db) => { db.kits[0].stances[0].a = 0; db.kits[0].stances[0].b = 0; },
    'смежные зоны из одного удара': (db) => { db.kits[0].stances[0].span = 1; },
    'блок больше 100%': (db) => { db.kits[0].stances[0].guard = 150; },
    'те же руки в двух наборах': (db) => { db.kits[1].hands = db.kits[0].hands.slice().reverse(); },
    'две стойки с одним числом зон': (db) => { Object.assign(db.kits[0].stances[1], { a: db.kits[0].stances[0].a, b: db.kits[0].stances[0].b }); },
    'пять стоек': (db) => { const k = db.kits[0]; while (k.stances.length < 5) k.stances.push(Object.assign({}, k.stances[0], { id: 's' + k.stances.length })); },
    'обратная кавычка в тексте': (db) => { db.items[0].desc = 'a`b'; }
  };
  for (const [name, fn] of Object.entries(cases)) assert.equal(broken(fn).ok, false, name);
});

test('сохранение: резервная копия старого файла, игра читает новый; кривая база не пишется', async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'klinch-items-'));
  temps.push(root);
  fs.mkdirSync(path.join(root, 'js'));
  const original = fs.readFileSync(path.join(ROOT, 'js', 'ItemsData.js'), 'utf8');
  fs.writeFileSync(path.join(root, 'js', 'ItemsData.js'), original);
  const db = gameDb(root);
  const sword = db.items.find(x => x.group === 'swords').id;
  db.items.find(x => x.id === sword).dmg = 13;
  db.items.push({ id: 'ruby', name: 'Рубин', category: 'valuable', desc: 'Красный камень.', price: 40, weight: 0.1 });
  const r = await saveItems(root, db);
  assert.equal(r.ok, true);
  assert.match(r.backup, /^_utils\/\.backups\/ItemsData-/);
  assert.equal(fs.readFileSync(path.join(root, r.backup), 'utf8'), original);
  const back = gameDb(root);
  assert.equal(back.items.find(x => x.id === sword).dmg, 13);
  assert.equal(back.items.find(x => x.id === 'ruby').price, 40);
  const same = await saveItems(root, back);
  assert.equal(same.same, true, 'без изменений — файл не трогаем');
  back.kits[0].stances[0].a = 0;
  back.kits[0].stances[0].b = 0;
  const refused = await saveItems(root, back);
  assert.equal(refused.ok, false);
  assert.equal(gameDb(root).kits[0].stances[0].a, 1, 'файл остался прежним');
});
