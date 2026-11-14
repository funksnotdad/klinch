// Sortie.js — money, debt and death (M05–M07). A drifting formula silently breaks the economy of
// P0: the GDD example of the withholding, the death result, the Marauder's bag, the forge.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadScripts } from './browser-scripts.mjs';

const load = () => loadScripts(['js/Constants.js', 'js/Sortie.js']).get('Sortie');

test('удержание долга по примеру GDD: долг 40, доход 80 → 20 Печати, 60 герою; затем 120 → удержано 20', () => {
  const Sortie = load();
  const p = Sortie.newProfile();
  p.debt = 40;
  const a = Sortie.begin(p);
  a.bag.push({ source: 'x', coins: 80 });
  const r1 = Sortie.settle(p, a);
  assert.deepEqual([r1.income, r1.withheld, r1.paid, p.debt, p.silver], [80, 20, 60, 20, 60]);
  const b = Sortie.begin(p);
  b.bag.push({ source: 'y', coins: 120 });
  const r2 = Sortie.settle(p, b);
  assert.deepEqual([r2.withheld, r2.paid, p.debt, p.silver], [20, 100, 0, 160]);
});

test('контракт: пакет в складе один раз, привязан (смерть не отнимает), 80 серебра и железо — за живой выход', () => {
  const Sortie = load();
  const p = Sortie.newProfile();
  const s = Sortie.begin(p);
  assert.ok(Sortie.take(p, s, 'contract_f'));
  assert.equal(Sortie.canTake(p, 'contract_f').ok, false);
  Sortie.die(p, s);
  assert.equal(p.contract, 'carried', 'ключевой предмет остаётся у героя');
  assert.equal(Sortie.canTake(p, 'contract_f').ok, false, 'ящик контракта не возвращается и с новой Луной');
  const s2 = Sortie.begin(p);
  assert.equal(s2.contract, true);
  const r = Sortie.settle(p, s2);
  assert.deepEqual([r.contract, r.iron, p.iron, p.contract], [80, 1, 1, 'done']);
});

test('гибель: +40 долга до 120, новая Луна и другая планировка, мешок — Мародёру, новый мешок заменяет старый', () => {
  const Sortie = load();
  const p = Sortie.newProfile();
  const s = Sortie.begin(p);
  Sortie.take(p, s, 'cache_e');
  const d = Sortie.die(p, s);
  assert.deepEqual([d.debt, d.moon, d.layout, d.bagCoins, d.marauder], [40, 2, 'B', 20, true]);
  assert.equal(Sortie.canTake(p, 'cache_e').ok, true, 'новая Луна — подземелье перестроено, сундуки снова закрыты (#58)');
  const s2 = Sortie.begin(p);
  Sortie.take(p, s2, 'cache_g');
  const d2 = Sortie.die(p, s2);
  assert.deepEqual([p.marauder.coins, d2.lostOld, p.layout], [40, 20, 'A'], 'старый мешок потерян, новый у Мародёра');
  Sortie.die(p, Sortie.begin(p));
  assert.equal(p.marauder, null, 'пустой мешок — Мародёра нет, старый всё равно потерян');
  p.debt = 100;
  Sortie.die(p, Sortie.begin(p));
  assert.equal(p.debt, 120, 'потолок долга 120');
});

test('мешок Мародёра возвращается тем же содержимым и считается доходом при следующем живом выходе', () => {
  const Sortie = load();
  const p = Sortie.newProfile();
  const s = Sortie.begin(p);
  Sortie.take(p, s, 'cache_g');
  Sortie.die(p, s);
  const s2 = Sortie.begin(p);
  assert.equal(Sortie.recoverBag(p, s2), 40);
  assert.equal(p.marauder, null);
  const r = Sortie.settle(p, s2);
  assert.deepEqual([r.income, r.withheld, r.paid, p.debt], [40, 10, 30, 30]);
});

test('Привал один на Луну; горн — 60 серебра и пакет железа; ручное погашение — только после горна', () => {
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
  assert.equal(Sortie.buildForge(p), true);
  assert.deepEqual([p.silver, p.iron, p.forgeLit, p.hands.r, p.hands.l], [20, 0, true, 'iron_sword', 'fist'], 'горн горит — Радим отдал меч');
  assert.equal(Sortie.repay(p, 50), 20, 'погасить можно не больше кошелька');
  assert.deepEqual([p.debt, p.silver], [20, 0]);
});

test('пояс (#56): бинты и настои у Ждана за серебро, не больше трёх каждого; что осталось — домой с живым выходом, гибель — пояс потерян', () => {
  const Sortie = load();
  const p = Sortie.newProfile();
  const bandage = { id: 'bandage', heal: 15, price: 3 }, draught = { id: 'draught', heal: 25, price: 12 };
  assert.equal(Sortie.canBuy(p, bandage).reason, 'нужно 3 серебра');
  p.silver = 30;
  for (let k = 0; k < 4; k++) Sortie.buy(p, bandage);
  assert.deepEqual([p.belt.bandage, p.silver, Sortie.canBuy(p, bandage).reason], [3, 21, 'на поясе места нет']);
  assert.equal(Sortie.buy(p, draught), true);
  assert.equal(Sortie.buy(p, { id: 'coin', price: 1 }), false, 'ценности на пояс не идут');
  const s = Sortie.begin(p);
  s.belt.bandage = 1;
  const r = Sortie.settle(p, s);
  assert.deepEqual([p.belt.bandage, p.belt.draught, r.belt], [1, 1, 2]);
  const d = Sortie.die(p, Sortie.begin(p));
  assert.deepEqual([d.beltLost, Sortie.beltCount(p.belt)], [2, 0]);
});

test('первый разговор со Жданом (#58): лопата в обе руки и два бинта, один раз; сундуки этой Луны не закрываются после живого выхода', () => {
  const Sortie = load();
  const p = Sortie.newProfile();
  p.belt.bandage = 2;
  assert.deepEqual({ ...Sortie.zhdanGift(p) }, { hands: 'shovel', bandages: 1 }, 'на поясе не больше трёх');
  assert.deepEqual([p.hands.r, p.hands.l, p.belt.bandage], ['shovel', 'shovel', 3]);
  assert.equal(Sortie.zhdanGift(p), null, 'подарок — один раз');
  const s = Sortie.begin(p);
  Sortie.take(p, s, 'cache_e');
  Sortie.settle(p, s);
  assert.equal(Sortie.canTake(p, 'cache_e').reason, 'уже взято', 'та же Луна — тот же сундук, открытый');
  assert.equal(Sortie.buildForge(Object.assign(p, { silver: 60, iron: 1 })), true);
  assert.deepEqual([p.hands.r, p.hands.l], ['iron_sword', 'fist'], 'меч Радима вместо лопаты');
});
