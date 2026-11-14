// Sortie.js — money, debt and death (M05–M07) over the gear of M20. A drifting formula silently breaks
// the economy of P0: the GDD example of the withholding, the death result, the Marauder's bag, the forge.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadScripts } from './browser-scripts.mjs';

const load = () => {
  const s = loadScripts(['js/Constants.js', 'js/ItemsData.js', 'js/BrawlData.js', 'js/Inventory.js', 'js/Sortie.js']);
  return Object.assign(s.get('Sortie'), { Inventory: s.get('Inventory') });
};
// A pouch of coins straight into the bag (a source the test makes up).
const pouch = (Sortie, p, coins, source) => Sortie.Inventory.add(p, 'silver_pouch', { coins, source: source || 'x' });

test('удержание долга по примеру GDD: долг 40, доход 80 → 20 Печати, 60 герою; затем 120 → удержано 20', () => {
  const Sortie = load();
  const p = Sortie.newProfile();
  p.debt = 40;
  pouch(Sortie, p, 80);
  const r1 = Sortie.settle(p, Sortie.begin(p));
  assert.deepEqual([r1.income, r1.withheld, r1.paid, p.debt, p.silver, p.bag.length], [80, 20, 60, 20, 60, 0]);
  pouch(Sortie, p, 120, 'y');
  const r2 = Sortie.settle(p, Sortie.begin(p));
  assert.deepEqual([r2.withheld, r2.paid, p.debt, p.silver], [20, 100, 0, 160]);
});

test('контракт: пакет железа в мешке (2×2, привязан — смерть не отнимает), 80 серебра и железо — за живой выход', () => {
  const Sortie = load();
  const p = Sortie.newProfile();
  const s = Sortie.begin(p);
  assert.equal(Sortie.take(p, 'contract_f').item, 'contract');
  const pack = p.bag.find(x => x.id === 'iron_pack');
  assert.ok(pack && pack.bound, 'пакет лежит в мешке и привязан');
  assert.equal(Sortie.canTake(p, 'contract_f').ok, false);
  Sortie.die(p, s);
  assert.equal(p.contract, 'carried', 'ключевой предмет остаётся у героя');
  assert.ok(Sortie.carried(p), 'пакет — всё ещё в мешке');
  assert.equal(Sortie.canTake(p, 'contract_f').ok, false, 'ящик контракта не возвращается и с новой Луной');
  const r = Sortie.settle(p, Sortie.begin(p));
  assert.deepEqual([r.contract, r.iron, p.iron, p.contract, Sortie.carried(p)], [80, 1, 1, 'done', false]);
});

test('гибель: +40 долга до 120, новая Луна, всё непривязанное — Мародёру, новый мешок заменяет старый, пояс потерян', () => {
  const Sortie = load();
  const p = Sortie.newProfile();
  Sortie.take(p, 'cache_e');
  Sortie.Inventory.add(p, 'knife');
  p.belt = ['bandage', '', 'draught'];
  const d = Sortie.die(p, Sortie.begin(p));
  assert.deepEqual([d.debt, d.moon, d.layout, d.bagCoins, d.marauder, d.items, d.beltLost], [40, 2, 'B', 20, true, 2, 2]);
  assert.deepEqual([p.bag.length, p.belt.join(',')], [0, ',,'], 'мешок и пояс пусты');
  assert.equal(Sortie.canTake(p, 'cache_e').ok, true, 'новая Луна — подземелье перестроено, сундуки снова закрыты (#58)');
  Sortie.take(p, 'cache_g');
  const d2 = Sortie.die(p, Sortie.begin(p));
  assert.deepEqual([p.marauder.coins, d2.lostOld, p.layout], [40, 20, 'A'], 'старый мешок потерян, новый у Мародёра');
  Sortie.die(p, Sortie.begin(p));
  assert.equal(p.marauder, null, 'пустой мешок — Мародёра нет, старый всё равно потерян');
  p.debt = 100;
  Sortie.die(p, Sortie.begin(p));
  assert.equal(p.debt, 120, 'потолок долга 120');
});

test('мешок Мародёра: что влезло — в ваш мешок и в доход при следующем живом выходе, остальное лежит в его комнате', () => {
  const Sortie = load();
  const p = Sortie.newProfile();
  Sortie.take(p, 'cache_g');
  Sortie.Inventory.add(p, 'old_sword2h');
  Sortie.die(p, Sortie.begin(p));
  assert.deepEqual({ ...Sortie.recoverBag(p) }, { coins: 40, placed: 2, left: 0 });
  assert.equal(p.marauder, null);
  const r = Sortie.settle(p, Sortie.begin(p));
  assert.deepEqual([r.income, r.withheld, r.paid, p.debt], [40, 10, 30, 30]);
  // a full bag: the axe does not fit and stays in the sack
  const q = Sortie.newProfile();
  Sortie.Inventory.add(q, 'axe2h');
  Sortie.die(q, Sortie.begin(q));
  for (let k = 0; k < 40; k++) Sortie.Inventory.add(q, 'bandage');
  assert.deepEqual({ ...Sortie.recoverBag(q) }, { coins: 0, placed: 0, left: 1 });
  assert.ok(q.marauder.dropped, 'мешок лежит в комнате Мародёра');
});

test('Привал один на Луну; горн — 60 серебра и пакет железа, меч Радима в руку, лопата — в мешок; погашение — после горна', () => {
  const Sortie = load();
  const p = Sortie.newProfile();
  const s = Sortie.begin(p);
  s.hp = 20;
  assert.equal(Sortie.rest(p, s), true);
  assert.equal(s.hp, 100);
  assert.equal(Sortie.rest(p, Sortie.begin(p)), false, 'та же Луна — кострище использовано');
  p.silver = 80; p.debt = 40;
  assert.equal(Sortie.canRepay(p, 10).reason, 'Сначала исполним заказ Радима');
  assert.equal(Sortie.canBuildForge(p).ok, false, 'нет железа');
  p.iron = 1;
  assert.deepEqual([p.hands.r, p.hands.l], ['fist', 'fist'], 'игра начинается без оружия');
  Sortie.zhdanGift(p);
  assert.deepEqual([p.hands.r, p.hands.l], ['shovel', 'shovel'], 'лопата Ждана — в обе руки');
  assert.equal(Sortie.buildForge(p), true);
  assert.deepEqual([p.silver, p.iron, p.forgeLit, p.hands.r, p.hands.l], [20, 0, true, 'iron_sword', 'fist'], 'горн горит — Радим отдал меч');
  assert.ok(p.bag.some(x => x.id === 'shovel'), 'лопата — в мешке');
  assert.equal(Sortie.repay(p, 50), 20, 'погасить можно не больше кошелька');
  assert.deepEqual([p.debt, p.silver], [20, 0]);
});

test('Ждан (#56, #58): подарок один раз — лопата и 2 бинта на пояс; лавка — на свободный слот пояса, иначе в мешок', () => {
  const Sortie = load();
  const p = Sortie.newProfile();
  assert.deepEqual({ ...Sortie.zhdanGift(p) }, { hands: 'shovel', bag: '', bandages: 2 });
  assert.deepEqual([...p.belt], ['bandage', 'bandage', '']);
  assert.equal(Sortie.zhdanGift(p), null, 'подарок — один раз');
  const bandage = { id: 'bandage', heal: 15, price: 3 }, draught = { id: 'draught', heal: 25, price: 12 };
  assert.equal(Sortie.canBuy(p, draught).reason, 'нужно 12 серебра');
  p.silver = 30;
  assert.equal(Sortie.buy(p, draught), 'belt');
  assert.equal(Sortie.buy(p, bandage), 'bag', 'пояс полон — в мешок');
  assert.equal(Sortie.buy(p, { id: 'coin', price: 1 }), '', 'ценности не продаются как снадобья');
  assert.deepEqual([p.silver, [...p.belt].join(','), p.bag.length], [15, 'bandage,bandage,draught', 1]);
  Sortie.take(p, 'cache_e');
  Sortie.settle(p, Sortie.begin(p));
  assert.equal(Sortie.canTake(p, 'cache_e').reason, 'уже взято', 'та же Луна — тот же сундук, открытый');
  assert.deepEqual([[...p.belt].join(','), p.bag.length], ['bandage,bandage,draught', 1], 'пояс и мешок едут домой');
});

test('добыча (M20): кошель — 1 ячейка, пакет — 2×2; полный мешок — сундук не берётся', () => {
  const Sortie = load();
  const p = Sortie.newProfile();
  for (let k = 0; k < 39; k++) Sortie.Inventory.add(p, 'bandage');
  assert.equal(Sortie.canTake(p, 'contract_f').reason, 'мешок полон — освободите место');
  assert.ok(Sortie.take(p, 'chest_a'), 'кошель влезает в последнюю ячейку');
  assert.equal(Sortie.canTake(p, 'chest_b').reason, 'мешок полон — освободите место');
});
