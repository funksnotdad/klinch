// Inventory.js — the bag grid, the hands and the belt (M20). A wrong footprint or a lost item on a
// failed swap breaks the game silently: an item vanishes, two overlap, a weapon is in the hand and the bag.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadScripts } from './browser-scripts.mjs';

const load = () => {
  const s = loadScripts(['js/Constants.js', 'js/ItemsData.js', 'js/BrawlData.js', 'js/Inventory.js']);
  return s.get('Inventory');
};
const profile = (Inv) => ({ bag: [], belt: new Array(Inv.params().belt).fill(''), hands: { r: 'fist', l: 'fist' }, uid: 1 });

test('размеры: нож 1×2, меч 1×3, двуручное 1×4, щит 2×2; повёрнутая — h×w; мешок 8×5', () => {
  const Inv = load();
  assert.deepEqual([Inv.size('knife'), Inv.size('iron_sword'), Inv.size('axe2h'), Inv.size('shield')].map(s => s.w + 'x' + s.h), ['1x2', '1x3', '1x4', '2x2']);
  assert.deepEqual({ ...Inv.dims('iron_sword', 1) }, { w: 3, h: 1 });
  assert.deepEqual([Inv.params().w, Inv.params().h, Inv.params().belt], [8, 5, 3]);
});

test('сетка: вещи не перекрываются и не выходят за край; поворот; два бинта — две вещи', () => {
  const Inv = load();
  const p = profile(Inv);
  const sword = Inv.add(p, 'iron_sword', null, { x: 0, y: 0, rot: 0 });
  assert.ok(sword);
  assert.equal(Inv.add(p, 'knife', null, { x: 0, y: 2, rot: 0 }), null, 'на клинке меча — нельзя');
  assert.equal(Inv.add(p, 'axe2h', null, { x: 1, y: 2, rot: 0 }), null, 'за нижний край — нельзя');
  assert.ok(Inv.add(p, 'axe2h', null, { x: 1, y: 2, rot: 1 }), 'повёрнутый — лёг поперёк');
  assert.equal(Inv.move(p, sword.uid, 6, 0, 1).reason, 'здесь не помещается', 'меч поперёк за правый край');
  assert.equal(Inv.move(p, sword.uid, 5, 0, 1).ok, true);
  const a = Inv.add(p, 'bandage'), b = Inv.add(p, 'bandage');
  assert.ok(a && b && a.uid !== b.uid && (a.x !== b.x || a.y !== b.y), 'бинты лежат отдельно');
});

test('авторазмещение: первое место, где влезает, при нужде — повёрнутым; полный мешок — null', () => {
  const Inv = load();
  const p = profile(Inv);
  for (let x = 0; x < 8; x++) Inv.add(p, 'knife', null, { x, y: 0, rot: 0 });   // rows 0–1 full
  Inv.add(p, 'shield', null, { x: 0, y: 2, rot: 0 });
  for (let x = 2; x < 8; x++) Inv.add(p, 'knife', null, { x, y: 2, rot: 0 });  // rows 2–3 full
  const spot = Inv.spot(p.bag, 'axe2h');
  assert.deepEqual({ ...spot }, { x: 0, y: 4, rot: 1 }, 'двуручное 1×4 — только поперёк в последнем ряду');
  Inv.add(p, 'axe2h');
  Inv.add(p, 'axe2h');
  assert.equal(Inv.spot(p.bag, 'bandage'), null, 'мешок полон');
});

test('руки: двуручное занимает обе; одноручное в руку с двуручным — двуручное в мешок; снять без места — нельзя, ничего не теряется', () => {
  const Inv = load();
  const p = profile(Inv);
  const axe = Inv.add(p, 'axe2h');
  assert.equal(Inv.equip(p, axe.uid, 'r').ok, true);
  assert.deepEqual([p.hands.r, p.hands.l, p.bag.length], ['axe2h', 'axe2h', 0]);
  const sword = Inv.add(p, 'iron_sword');
  assert.equal(Inv.equip(p, sword.uid, 'r').ok, true);
  assert.deepEqual([p.hands.r, p.hands.l, p.bag.map(x => x.id).join()], ['iron_sword', 'fist', 'axe2h'], 'топор ушёл в мешок');
  const shield = Inv.add(p, 'shield');
  assert.equal(Inv.quick(p, { bag: shield.uid }).ok, true, 'щит — в левую');
  assert.deepEqual([p.hands.r, p.hands.l], ['iron_sword', 'shield']);
  for (let k = 0; k < 40; k++) Inv.add(p, 'bandage');
  assert.equal(Inv.unequip(p, 'r', null).reason, 'нет места');
  const axeBack = p.bag.find(x => x.id === 'axe2h');
  assert.equal(Inv.equip(p, axeBack.uid, 'r').reason, 'в мешке нет места для: Щит');
  assert.deepEqual([p.hands.r, p.hands.l, p.bag.some(x => x.id === 'axe2h')], ['iron_sword', 'shield', true], 'неудачная замена ничего не потеряла');
});

test('пояс: только снадобья, в мешке места не занимает; с пояса — в мешок; занятый слот меняется местами', () => {
  const Inv = load();
  const p = profile(Inv);
  const b = Inv.add(p, 'bandage'), d = Inv.add(p, 'draught'), k = Inv.add(p, 'knife');
  assert.equal(Inv.toBelt(p, k.uid, 0).reason, 'на пояс — только снадобья');
  assert.equal(Inv.toBelt(p, b.uid, 0).ok, true);
  assert.equal(Inv.used(p), 3, 'бинт на поясе места не занимает (нож 2 + настой 1)');
  assert.equal(Inv.toBelt(p, d.uid, 0).ok, true);
  assert.deepEqual([[...p.belt].join(','), p.bag.filter(x => x.id === 'bandage').length], ['draught,,', 1], 'бинт вернулся в мешок');
  assert.equal(Inv.fromBelt(p, 0, null).ok, true);
  assert.deepEqual({ ...Inv.beltCounts(['bandage', 'bandage', 'draught']) }, { bandage: 2, draught: 1 });
});

test('контейнер (#61): перенос в обе стороны, «взять всё» — что влезает, крупное первым; «упорядочить» укладывает плотно', () => {
  const Inv = load();
  const p = profile(Inv);
  const box = { w: 4, h: 4, items: [] }, B = Inv.boxGrid(box), bag = Inv.bagGrid(p);
  Inv.addIn(p, B, 'axe2h');
  Inv.addIn(p, B, 'bandage');
  const knife = Inv.add(p, 'knife');
  assert.equal(Inv.transfer(p, bag, B, knife.uid).ok, true);
  assert.equal(p.bag.length, 0);
  for (let k = 0; k < 37; k++) Inv.add(p, 'bandage');                   // 3 cells left in the bag
  assert.deepEqual({ ...Inv.takeAll(p, B) }, { moved: 2, left: 1 }, 'двуручное 1×4 не влезло, нож и бинт — да');
  assert.equal(box.items[0].id, 'axe2h');
  const q = profile(Inv);
  Inv.add(q, 'shield', null, { x: 3, y: 2, rot: 0 });
  Inv.add(q, 'axe2h', null, { x: 7, y: 0, rot: 0 });
  Inv.add(q, 'knife', null, { x: 0, y: 4, rot: 1 });
  assert.equal(Inv.sort(Inv.bagGrid(q)), true);
  // 2026-11-25 by kinds: the weapons, the shields, the armour, the remedies; where that does not fit — just tight
  assert.deepEqual(q.bag.map(x => x.id + '@' + x.x + ',' + x.y + (x.rot ? 'r' : '')).join(' '), 'axe2h@0,0 knife@1,0 shield@2,0');
  const tight = { w: 2, h: 4, items: [] }, G = Inv.boxGrid(tight);
  for (const id of ['bandage', 'shield', 'knife']) assert.ok(Inv.addIn(q, G, id), id);
  Inv.addIn(q, G, 'bandage');
  const ids = tight.items.map(x => x.id).sort().join(' ');
  assert.equal(Inv.sort(G), true);
  assert.equal(tight.items.map(x => x.id).sort().join(' '), ids, 'ничего не пропало');
  const full = { w: 2, h: 2, items: [] }, F = Inv.boxGrid(full);
  Inv.addIn(q, F, 'knife', null, { x: 1, y: 0, rot: 0 });
  Inv.addIn(q, F, 'bandage');
  Inv.addIn(q, F, 'bandage');
  assert.equal(Inv.sort(F), true);
  assert.equal(full.items.length, 3);
});

test('стопки (#62): кошели складываются в один — при добыче, переносе и если положить на кошель; два бинта — нет', () => {
  const Inv = load();
  const p = profile(Inv);
  const a = Inv.add(p, 'silver_pouch', { coins: 20 });
  assert.equal(Inv.add(p, 'silver_pouch', { coins: 8 }), a, 'второй кошель влился в первый');
  assert.deepEqual([p.bag.length, a.coins], [1, 28]);
  const box = { w: 4, h: 4, items: [] }, B = Inv.boxGrid(box), bag = Inv.bagGrid(p);
  const c = Inv.addIn(p, B, 'silver_pouch', { coins: 12 }, { x: 2, y: 2, rot: 0 });
  assert.equal(Inv.transfer(p, B, bag, c.uid).ok, true);
  assert.deepEqual([p.bag.length, a.coins, box.items.length], [1, 40, 0], 'из сундука — в тот же кошель');
  const d = Inv.add(p, 'silver_pouch', { coins: 5 }, { x: 5, y: 3, rot: 0 });
  assert.equal(Inv.move(p, d.uid, a.x, a.y, 0).ok, true, 'положить кошель на кошель');
  assert.deepEqual([p.bag.length, a.coins], [1, 45]);
  Inv.add(p, 'bandage'); Inv.add(p, 'bandage');
  assert.equal(p.bag.filter(x => x.id === 'bandage').length, 2, 'бинты не складываются');
});
