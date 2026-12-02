// Sortie.js — money, debt and death (M05–M07) over the gear of M20 and the containers of #61. A
// drifting formula silently breaks the economy of P0: the GDD example of the withholding, the death
// result, the Shade's bag, the forge, what a chest holds and keeps.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadScripts, stub } from './browser-scripts.mjs';

const load = () => {
  const s = loadScripts(['js/Constants.js', 'js/ItemsData.js', 'js/BrawlData.js', 'js/Inventory.js', 'js/Sortie.js', 'js/Trade.js']);
  return Object.assign(s.get('Sortie'), { Inventory: s.get('Inventory') });
};
// A pouch of coins straight into the bag (a source the test makes up).
const pouch = (Sortie, p, coins, source) => Sortie.Inventory.add(p, 'silver_pouch', { coins, source: source || 'x' });
// Everything of a container into the bag.
const loot = (Sortie, p, source) => Sortie.Inventory.takeAll(p, Sortie.Inventory.boxGrid(Sortie.box(p, source)));

test('удержание долга по примеру GDD: долг 40, доход 80 → 20 Печати из кошеля, 60 остаются в мешке; затем 120 → удержано 20 (#63)', () => {
  const Sortie = load();
  const p = Sortie.newProfile();
  p.debt = 40;
  const s1 = Sortie.begin(p);
  pouch(Sortie, p, 80);
  const r1 = Sortie.settle(p, s1);
  assert.deepEqual([r1.income, r1.withheld, r1.paid, p.debt, Sortie.wallet(p), p.bag.length], [80, 20, 60, 20, 60, 1], 'серебро — кошелём в мешке');
  const s2 = Sortie.begin(p);
  pouch(Sortie, p, 120, 'y');
  const r2 = Sortie.settle(p, s2);
  assert.deepEqual([r2.withheld, r2.paid, p.debt, Sortie.wallet(p), p.bag.length], [20, 100, 0, 160, 1]);
  const r3 = Sortie.settle(p, Sortie.begin(p));
  assert.equal(r3.income, 0, 'серебро, взятое с собой и вынесенное обратно, — не доход');
});

test('серебро (#63): только кошели — в мешке и в кладовой; платят из мешка, потом из кладовой; заработанное — кошелём в мешок', () => {
  const Sortie = load(), Inv = Sortie.Inventory;
  const p = Sortie.newProfile();
  pouch(Sortie, p, 10);
  Inv.addIn(p, Inv.boxGrid(p.stash.pages[2]), 'silver_pouch', { coins: 50 });
  assert.equal(Sortie.wallet(p), 60);
  assert.equal(Sortie.pay(p, 25), true);
  assert.deepEqual([Inv.coins(p), Sortie.stashCoins(p), p.bag.length], [0, 35, 0], 'кошель в мешке кончился первым');
  assert.equal(Sortie.pay(p, 100), false, 'не хватает — ничего не берут');
  assert.equal(Sortie.earn(p, 80, 'contract'), 'bag');
  assert.equal(Sortie.wallet(p), 115);
});

test('сундук (#61): своё содержимое в своей сетке; забрать в мешок, оставить своё; лежит до новой Луны', () => {
  const Sortie = load(), Inv = Sortie.Inventory;
  const p = Sortie.newProfile();
  const box = Sortie.box(p, 'cache_e');
  assert.deepEqual([box.w, box.h, box.items.map(x => x.id + (x.coins ? ':' + x.coins : '')).join()], [6, 4, 'silver_pouch:' + Sortie.coinShare(20) + ',bandage']);      // 2026-11-28 the silver at its share (decision 128)
  const knife = Inv.add(p, 'knife');
  assert.equal(Inv.transfer(p, Inv.bagGrid(p), Inv.boxGrid(box), knife.uid).ok, true, 'нож — оставить в сундуке');
  assert.deepEqual({ ...loot(Sortie, p, 'cache_e') }, { moved: 3, left: 0 });
  Inv.transfer(p, Inv.bagGrid(p), Inv.boxGrid(box), p.bag.find(x => x.id === 'knife').uid);
  Sortie.settle(p, Sortie.begin(p));
  assert.equal(Sortie.box(p, 'cache_e').items.map(x => x.id).join(), 'knife', 'живой выход — сундук помнит, что в нём');
  Sortie.die(p, Sortie.begin(p));
  assert.equal(Sortie.opened(p, 'cache_e'), false, 'новая Луна — сундуки закрыты');
  assert.equal(Sortie.box(p, 'cache_e').items.map(x => x.id).join(), 'silver_pouch,bandage', 'и наполнены заново, оставленное пропало');
});

test('контракт: пакет железа в ящике, в мешок — «несёте»; привязан — в сундук не оставить, смерть не отнимает; 80 серебра за живой выход', () => {
  const Sortie = load(), Inv = Sortie.Inventory;
  const p = Sortie.newProfile();
  loot(Sortie, p, 'contract_f');
  Sortie.afterGear(p);
  assert.deepEqual([p.contract, Sortie.carried(p)], ['carried', true]);
  const pack = p.bag.find(x => x.id === 'iron_pack');
  assert.equal(Inv.transfer(p, Inv.bagGrid(p), Inv.boxGrid(Sortie.box(p, 'chest_a')), pack.uid).reason, 'привязан к вам — не оставить');
  Sortie.die(p, Sortie.begin(p));
  assert.ok(Sortie.carried(p), 'пакет — всё ещё в мешке');
  assert.equal(Sortie.box(p, 'contract_f').items.length, 0, 'ящик контракта пуст и с новой Луной');
  const r = Sortie.settle(p, Sortie.begin(p));
  assert.deepEqual([r.contract, r.iron, p.iron, p.contract, Sortie.carried(p), r.where, Sortie.wallet(p)], [80, 1, 1, 'done', false, 'bag', 60], 'плата — кошелём в мешок, Печать взяла 20 в счёт долга 40');
});

test('гибель: +40 долга до 120, новая Луна, всё непривязанное — Тени, новый мешок заменяет старый, пояс потерян', () => {
  const Sortie = load();
  const p = Sortie.newProfile();
  loot(Sortie, p, 'chest_a');
  Sortie.Inventory.add(p, 'knife');
  p.belt = ['bandage', '', 'draught'];
  const d = Sortie.die(p, Sortie.begin(p));
  assert.deepEqual([d.debt, d.moon, d.layout, d.bagCoins, d.shade, d.items, d.beltLost], [40, 2, 'B', Sortie.coinShare(8), true, 2, 2]);
  assert.deepEqual([p.bag.length, p.belt.join(',')], [0, ',,'], 'мешок и пояс пусты');
  loot(Sortie, p, 'cache_g');
  const d2 = Sortie.die(p, Sortie.begin(p));
  assert.deepEqual([p.shade.coins, d2.lostOld, p.layout], [Sortie.coinShare(40), Sortie.coinShare(8), 'A'], 'старый мешок потерян, новый у Тени');
  Sortie.die(p, Sortie.begin(p));
  assert.equal(p.shade, null, 'пустой мешок — Тени нет, старый всё равно потерян');
  p.debt = 100;
  Sortie.die(p, Sortie.begin(p));
  assert.equal(p.debt, 120, 'потолок долга 120');
});

test('Печать при гибели (22.11): долг списывается из Кладовой сколько есть, остаток остаётся долгом; четвёртая смерть подряд с долгом — конец игры; закрытый долг начинает счёт заново', () => {
  const Sortie = load(), I = Sortie.Inventory;
  const stash = (p, coins) => I.addIn(p, I.boxGrid(p.stash.pages[0]), 'silver_pouch', { coins, source: 'x' });
  const p = Sortie.newProfile();
  stash(p, 25);
  pouch(Sortie, p, 10);                                  // the bag goes to the Shade, the Seal does not touch it
  let d = Sortie.die(p, Sortie.begin(p));
  assert.deepEqual([d.due, d.stash, d.sealPaid, d.debt, d.cycle, d.over, Sortie.stashCoins(p), p.shade.coins], [40, 25, 25, 15, 1, false, 0, 10]);
  d = Sortie.die(p, Sortie.begin(p));
  assert.deepEqual([d.due, d.sealPaid, d.debt, d.cycle, d.over], [55, 0, 55, 2, false]);
  d = Sortie.die(p, Sortie.begin(p));
  assert.deepEqual([d.debt, d.cycle, d.over, p.ending || ''], [95, 3, false, '']);
  d = Sortie.die(p, Sortie.begin(p));
  assert.deepEqual([d.debt, d.cycle, d.over, p.ending], [120, 4, true, 'debt'], 'четвёртая смерть с долгом: конец игры');
  // paid in full at the death: no debt, no count
  const q = Sortie.newProfile();
  stash(q, 100);
  d = Sortie.die(q, Sortie.begin(q));
  assert.deepEqual([d.sealPaid, d.debt, d.cycle, d.over, Sortie.stashCoins(q)], [40, 0, 0, false, 60]);
  // the debt cleared between deaths (the crypt, a live exit): the count starts again
  const r = Sortie.newProfile();
  Sortie.die(r, Sortie.begin(r));
  Sortie.die(r, Sortie.begin(r));
  assert.equal(r.cycle, 2);
  r.debt = 0;
  d = Sortie.die(r, Sortie.begin(r));
  assert.deepEqual([d.debt, d.cycle], [40, 1]);
});

test('мешок Тени: побеждена — ваши вещи лежат в её мешке (контейнер), серебро — в доход при следующем живом выходе', () => {
  const Sortie = load();
  const p = Sortie.newProfile();
  pouch(Sortie, p, 40, 'cache_g');
  Sortie.Inventory.add(p, 'old_sword2h');
  Sortie.die(p, Sortie.begin(p));
  const s2 = Sortie.begin(p);
  const sack = Sortie.dropBag(p);
  assert.deepEqual([p.shade, sack.items.map(x => x.id).sort().join()], [null, 'old_sword2h,silver_pouch']);
  assert.deepEqual({ ...loot(Sortie, p, 'shade_sack') }, { moved: 2, left: 0 });
  const r = Sortie.settle(p, s2);
  assert.deepEqual([r.income, r.withheld, r.paid, p.debt], [40, 10, 30, 30]);
  // a bag full of two-handers still goes into his sack (it grows taller)
  const q = Sortie.newProfile();
  for (let k = 0; k < 10; k++) Sortie.Inventory.add(q, 'axe2h');
  Sortie.die(q, Sortie.begin(q));
  assert.equal(Sortie.dropBag(q).items.length, 10);
});

test('Привал один на Луну; горн — 60 серебра и пакет железа, меч Радима — в мешок (#61); погашение — после горна', () => {
  const Sortie = load();
  const p = Sortie.newProfile();
  const s = Sortie.begin(p);
  s.hp = 2;
  assert.equal(Sortie.rest(p, s), true);
  assert.equal(s.hp, s.hpMax);
  assert.equal(Sortie.rest(p, Sortie.begin(p)), false, 'та же Луна — кострище использовано');
  p.debt = 40;
  Sortie.Inventory.addIn(p, Sortie.Inventory.boxGrid(p.stash.pages[0]), 'silver_pouch', { coins: 80 });
  assert.equal(Sortie.canRepay(p, 10).reason, 'Сначала исполним заказ Радима');
  assert.equal(Sortie.canBuildForge(p).ok, false, 'нет железа');
  p.iron = 1;
  for (let k = 0; k < 40; k++) Sortie.Inventory.add(p, 'bandage');
  assert.equal(Sortie.canBuildForge(p).reason, 'освободите в мешке место для меча');
  p.bag.length = 0;
  assert.equal(Sortie.buildForge(p), true);
  assert.deepEqual([Sortie.wallet(p), p.iron, p.forgeLit, p.hands.r, p.bag.map(x => x.id).join()], [20, 0, true, 'fist', 'iron_sword'], 'награда — в мешок, в руки — сами; серебро — из кладовой');
  assert.equal(Sortie.repay(p, 50), 20, 'погасить можно не больше кошелька');
  assert.deepEqual([p.debt, Sortie.wallet(p)], [20, 0]);
});

test('Ждан (#56, #58, #61): подарок один раз — лопата и 2 бинта в мешок; лавка — на свободный слот пояса, иначе в мешок', () => {
  const Sortie = load();
  const p = Sortie.newProfile();
  assert.deepEqual({ ...Sortie.zhdanGift(p) }, { bag: 'shovel', bandages: 2 });
  assert.deepEqual([p.hands.r, [...p.belt].join(','), p.bag.map(x => x.id).join()], ['fist', ',,', 'shovel,bandage,bandage']);
  assert.equal(Sortie.zhdanGift(p), null, 'подарок — один раз');
  const bandage = { id: 'bandage', heal: 15, price: 3 }, draught = { id: 'draught', heal: 25, price: 12 };
  assert.equal(Sortie.canBuy(p, draught).reason, 'нужно 12 серебра');
  Sortie.earn(p, 30);
  p.belt = ['bandage', 'bandage', ''];
  assert.equal(Sortie.buy(p, draught), 'belt');
  assert.equal(Sortie.buy(p, bandage), 'bag', 'пояс полон — в мешок');
  assert.equal(Sortie.buy(p, { id: 'coin', price: 1 }), '', 'ценности не продаются как снадобья');
  assert.deepEqual([Sortie.wallet(p), [...p.belt].join(',')], [15, 'bandage,bandage,draught']);
});

test('снадобья вне боя (2026-11-25): первая часть сейчас, остальное за следующие действия; при полных HP нет; в городе разом', () => {
  const Sortie = load();
  const p = Sortie.newProfile();
  const s = Sortie.begin(p);
  p.belt = ['bandage', '', ''];
  const d = Sortie.Inventory.add(p, 'draught');
  assert.equal(Sortie.useItem(p, s, { belt: 0 }).reason, 'HP и так полны');
  const half = Math.round(s.hpMax / 2), three = Math.round(s.hpMax * 0.75);
  assert.deepEqual([Sortie.healOf('bandage', s.hpMax), Sortie.healOf('draught', s.hpMax)], [half, three]);
  s.hp = 2;
  const r = Sortie.useItem(p, s, { belt: 0 });
  assert.deepEqual([r.ok, r.healed, s.hp, p.belt[0], s.regen.length], [true, Math.floor(half / 3), 2 + Math.floor(half / 3), '', 1]);
  const before = s.hp;
  Sortie.tickRegen(s); Sortie.tickRegen(s);
  assert.deepEqual([s.hp - before, s.regen.length], [half - Math.floor(half / 3), 0], 'остальное за два действия');
  s.hp = s.hpMax - 3;
  assert.equal(Sortie.useItem(p, s, { bag: d.uid }).healed, 3, 'лишнее сверх максимума пропадает');
  assert.deepEqual([s.hp, p.bag.length], [s.hpMax, 0]);
  assert.equal(Sortie.useItem(p, null, { belt: 1 }).ok, false);
  // the town: the whole of it at once, on the hero's own HP
  const b = Sortie.Inventory.add(p, 'draught');
  assert.equal(Sortie.useItem(p, null, { bag: b.uid }).reason, 'HP и так полны');
  p.hp = 2;
  assert.equal(Sortie.useItem(p, null, { bag: b.uid }).healed, three);
  assert.equal(p.hp, 2 + three);
});

// 2026-11-25 (the author's list, 23): nothing heals by itself — HP outlive the sortie; a bed for the night heals,
// turns the Moon and rebuilds the Vault; with a debt it is a step of the Seal's cycle.
test('лечение не само: HP остаются после вылазки; ночь в таверне лечит и сменяет Луну; гибель возвращает целым', () => {
  const Sortie = load();
  const p = Sortie.newProfile(), max = Sortie.params().heroHp;
  assert.equal(Sortie.begin(p).hp, max);
  const s = Sortie.begin(p);
  s.hp = 7;
  s.regen = [{ id: 'bandage', left: [2, 1] }];
  Sortie.home(p, s);
  assert.deepEqual([p.hp, s.regen.length, Sortie.begin(p).hp], [10, 0, 10], 'недолеченное дошло, новый спуск с теми же HP');
  // an old save knows no HP: full
  const old = Sortie.newProfile();
  delete old.hp;
  assert.equal(Sortie.hpOf(old), max);
  const price = Sortie.params().bedPrice;
  assert.deepEqual([Sortie.canSleep(p).ok, Sortie.sleep(p).ok, p.moon, p.hp], [false, false, 1, 10], 'без серебра кровати нет');
  Sortie.earn(p, price + 5, 'test');
  Object.assign(p, { debt: 40, cycle: 2, defeated: { E: true }, containers: { chest_a: { items: [] } }, maps: { 1: {} }, restMoon: 1 });
  const r = Sortie.sleep(p);
  assert.deepEqual([r.ok, r.healed, Sortie.wallet(p), p.hp, p.moon, p.layout], [true, max - 10, 5, null, 2, 'B']);
  assert.deepEqual([Object.keys(p.defeated).length, Object.keys(p.containers).length, Object.keys(p.maps).length, Sortie.canRest(p).ok], [0, 0, 0, true], 'Хранилище перестроено, кострище заново');
  assert.deepEqual([p.debt, p.cycle, p.deaths, r.seal.last, r.seal.over], [40, 3, 0, false, false], 'ночь с долгом приближает срок');
  // the last step: the Seal takes it out of the stash; not enough — the end
  const rich = JSON.parse(JSON.stringify(p)), page = (q, n) => { q.stash.pages[0].items = [{ uid: 900, id: 'silver_pouch', x: 0, y: 0, rot: 0, coins: n }]; };
  page(rich, 60);
  Sortie.earn(rich, price, 'test');
  const ok = Sortie.sleep(rich);
  assert.deepEqual([ok.seal.last, ok.seal.sealPaid, rich.debt, rich.cycle, ok.seal.over, rich.ending || ''], [true, 40, 0, 0, false, '']);
  const poor = JSON.parse(JSON.stringify(p));
  Sortie.earn(poor, price, 'test');
  poor.bag = poor.bag.filter(x => x.coins);
  const bad = Sortie.sleep(poor);
  assert.deepEqual([bad.seal.over, poor.ending, bad.seal.sealPaid], [true, 'debt', 0], 'срок вышел, платить нечем');
  // no debt — the nights cost no time
  const free = Sortie.newProfile();
  Sortie.earn(free, price, 'test');
  assert.deepEqual([Sortie.sleep(free).seal, free.cycle], [null, 0]);
  p.hp = 3;
  Sortie.die(p, Sortie.begin(p));
  assert.equal(Sortie.hpOf(p), max, 'после гибели HP полные');
});

test('кладовая (#62): 3 вкладки 6×7 в Кромке; гибель её не трогает; привязанное туда не положить', () => {
  const Sortie = load(), Inv = Sortie.Inventory;
  const p = Sortie.newProfile();
  assert.deepEqual([p.stash.pages.length, p.stash.pages[0].w, p.stash.pages[0].h], [3, 6, 7]);
  const sword = Inv.add(p, 'iron_sword'), page = Inv.boxGrid(p.stash.pages[1]);
  assert.equal(Inv.transfer(p, Inv.bagGrid(p), page, sword.uid).ok, true);
  Sortie.die(p, Sortie.begin(p));
  assert.equal(p.stash.pages[1].items[0].id, 'iron_sword', 'меч цел после гибели');
  const pack = Inv.add(p, 'iron_pack', { bound: true });
  assert.equal(Inv.transfer(p, Inv.bagGrid(p), page, pack.uid).reason, 'привязан к вам — не оставить');
});

test('лавки (#65): Радим торгует, когда горит горн; скупает оружие и щиты за полцены; проданное — к выкупу по той же цене', () => {
  const Sortie = load();
  const p = Sortie.newProfile();
  assert.equal(Sortie.canBuyFrom(p, 'radim', 'knife', 18).reason, 'горн холодный — кузня не работает');
  p.forgeLit = true;
  assert.equal(Sortie.canBuyFrom(p, 'radim', 'knife', 18).reason, 'нужно 18 серебра');
  assert.deepEqual([Sortie.sellPrice('radim', 'axe'), Sortie.sellPrice('radim', 'bandage'), Sortie.sellPrice('veda', 'bandage'), Sortie.sellPrice('radim', 'iron_pack'), Sortie.sellPrice('zhdan', 'bandage')], [17, 1, 1, 0, 1], '2026-11-26 (list 36): чужое ремесло берут, но дёшево');
  assert.equal(Sortie.sold(p, 'radim', 'axe'), 17);
  assert.deepEqual([Sortie.wallet(p), p.bag[0].coins], [17, 17], 'плата — кошелём в мешок');
  const goods = Sortie.shopGoods(p, 'radim');
  assert.equal(goods.slice(-1).map(x => x.id + ':' + x.price + ':' + x.back).join(), 'axe:17:0', 'топор — к выкупу за 17');
  for (let k = 0; k < 8; k++) Sortie.sold(p, 'radim', 'knife');
  assert.equal(p.buyback.radim.length, 6, 'выкуп помнит последние 6');
});

test('редкая добыча (#56, #67): обычный сундук — оружие редко (~5%), тайник босса — его вещь чаще (~35%); та же Луна — то же содержимое', () => {
  const Sortie = load();
  let rare = 0, boss = 0;
  const N = 400;
  for (let moon = 1; moon <= N; moon++) {
    const p = Object.assign(Sortie.newProfile(), { moon });
    if (Sortie.box(p, 'chest_a').items.length > 1) rare++;
    if (Sortie.box(p, 'cache_g').items.some(x => x.id === 'axe')) boss++;
  }
  assert.ok(rare / N > 0.02 && rare / N < 0.09, 'обычный сундук: ' + rare + ' из ' + N);
  assert.ok(boss / N > 0.27 && boss / N < 0.43, 'тайник Тени: ' + boss + ' из ' + N);
  const a = Object.assign(Sortie.newProfile(), { moon: 7 }), b = Object.assign(Sortie.newProfile(), { moon: 7 });
  assert.equal(Sortie.box(a, 'cache_g').items.map(x => x.id).join(), Sortie.box(b, 'cache_g').items.map(x => x.id).join(), 'бросок привязан к Луне');
});

// roguelike (2026-11-19): what a death wipes is the run — this Moon's map, beaten enemies, fights
// left by a step back, opened containers, the bag (to the Shade) and the belt; what the player built
// in the town is the profile and must come through untouched.
test('гибель стирает забег, но не профиль: кладовая (без списанного Печатью долга), горн, знакомства, задания, лестница, руки и контракт остаются', () => {
  const Sortie = load();
  const p = Sortie.newProfile();
  pouch(Sortie, p, 30, 'x');
  Sortie.Inventory.addIn(p, Sortie.Inventory.boxGrid(p.stash.pages[0]), 'silver_pouch', { coins: 50, source: 'home' });
  Object.assign(p, { forgeLit: true, depthOpen: true, iron: 1, contract: 'done', restMoon: 1 });
  p.met = { zhdan: true, radim: true };
  p.took = { fire: true, down: true };
  p.hands = { r: 'iron_sword', l: 'shield' };
  p.maps = { 1: { inked: { '6,17': true } } };
  p.defeated = { C: true };
  p.duels = { F: { round: 3 } };
  p.containers = { chest_a: { items: [] } };
  const kept = JSON.stringify([p.forgeLit, p.depthOpen, p.iron, p.contract, p.met, p.took, { r: 'fist', l: 'fist' }]);
  Sortie.die(p, Sortie.begin(p));
  assert.equal(JSON.stringify([p.forgeLit, p.depthOpen, p.iron, p.contract, p.met, p.took, p.hands]), kept, 'профиль не тронут, кроме рук: оружие пропало (2026-12-02)');
  assert.deepEqual([Sortie.stashCoins(p), p.debt], [10, 0], 'из кладовой Печать взяла только долг за возврат (2026-11-22)');
  assert.deepEqual([JSON.stringify(p.maps), Object.keys(p.defeated).length, Object.keys(p.duels).length, Object.keys(p.containers).length], ['{}', 0, 0, 0], 'забег этой Луны стёрт');
  assert.equal(p.moon, 2);
});

// PT 2026-11-20: the silver of a container falls off smoothly: at least the minimum with minChance %,
// the maximum with maxChance %, nothing above minChance.
test('серебро контейнера: минимум с шансом 90%, максимум с шансом 2%, между плавно', () => {
  const Sortie = load();
  const t = { coinsMin: 10, coinsMax: 100, minChance: 90, maxChance: 2 };
  assert.equal(Sortie.coinRoll(t, 0.95), 0, 'выше шанса минимума: серебра нет');
  assert.equal(Sortie.coinRoll(t, 0.8999), 10, 'на границе: минимум');
  assert.equal(Sortie.coinRoll(t, 0.02), 100, 'шанс максимума');
  assert.equal(Sortie.coinRoll(t, 0.001), 100, 'реже максимума: не больше максимума');
  let ge50 = 0, any = 0;
  for (let k = 0; k < 10000; k++) { const c = Sortie.coinRoll(t, (k + 0.5) / 10000); if (c > 0) any++; if (c >= 50) ge50++; }
  assert.ok(Math.abs(any / 10000 - 0.9) < 0.01, 'хоть что-то в 90%: ' + any);
  assert.ok(ge50 / 10000 > 0.02 && ge50 / 10000 < 0.9, 'середина реже минимума и чаще максимума: ' + ge50);
});

// PT 2026-11-20 the diary rides in the save: an enemy met once, a thought written once, what Орса
// told; she offers the enemies met in the diary's order.
test('дневник: встреча пишет мысль один раз, Орса рассказывает, новое считается до открытия', () => {
  const s = loadScripts(['js/Constants.js', 'js/ItemsData.js', 'js/BrawlData.js', 'js/Inventory.js', 'js/Sortie.js', 'js/DiaryData.js']);
  const Sortie = s.get('Sortie'), Diary = s.get('Diary');
  const p = Sortie.newProfile();
  assert.equal(Diary.meet(p, 'rotter'), 'Гнилец');
  assert.equal(Diary.meet(p, 'rotter'), '', 'второй раз не пишет');
  assert.equal(Diary.meet(p, 'nobody'), '');
  Diary.meet(p, 'shnyr');
  assert.deepEqual(Array.from(Diary.askable(p)), ['shnyr', 'rotter'], 'в порядке дневника');
  assert.equal(Diary.learn(p, 'rotter'), true);
  assert.equal(Diary.learn(p, 'rotter'), false);
  assert.deepEqual(Array.from(Diary.askable(p)), ['shnyr']);
  assert.deepEqual(Array.from(Diary.foes(p), x => x.id + ':' + x.known), ['shnyr:false', 'rotter:true']);
  Diary.think(p, 'death');
  assert.deepEqual(Array.from(Diary.thoughts(p), x => x.id), ['death', 'foe:shnyr', 'foe:rotter'], 'новые сверху');
  assert.equal(Diary.unread(p), 4);
  Diary.read(p);
  assert.equal(Diary.unread(p), 0);
  assert.equal(JSON.parse(JSON.stringify(p)).diary.seen, 4, 'едет в сохранении');
});

// 2026-11-25 Radim's shelf: two weapons a Moon by its dice, one of each; bought — gone till the next Moon.
test('полка Радима: два разных оружия на Луну, купленное до новой Луны не вернётся, другая Луна даёт другое', () => {
  const Sortie = load(), seen = new Set();
  const p = Sortie.newProfile();
  p.forgeLit = true;
  for (let moon = 1; moon <= 60; moon++) {
    p.moon = moon;
    const st = Sortie.stock(p, 'radim');
    assert.equal(new Set(st).size, 2, 'Луна ' + moon);
    assert.deepEqual([...Sortie.stock(p, 'radim')], [...st], 'та же Луна, тот же товар');
    for (const id of st) { seen.add(id); assert.ok(Sortie.Inventory.item(id).price > 0 && id !== 'fist'); }
  }
  assert.ok(seen.size >= 18, 'за 60 Лун видно ' + seen.size + ' разных вещей');
  const [a, b] = Sortie.stock(p, 'radim');
  Sortie.tookFromShelf(p, 'radim', a);
  assert.deepEqual([...Sortie.stock(p, 'radim')], [b]);
  assert.deepEqual(Array.from(Sortie.shopGoods(p, 'radim'), x => x.id), [b]);
  p.moon++;
  assert.equal(Sortie.stock(p, 'radim').length, 2, 'новая Луна, новая полка');
  assert.equal(Sortie.stock(p, 'zhdan')[0] + ' / ' + Sortie.stock(p, 'veda').join(), 'lockpick / bandage,draught,antidote,quiet_tincture,sight_tincture,path_tincture,tourniquet,blind_powder,ward_scroll,fire_scroll',
    '2026-11-26: у Ждана отмычки (и иногда вещь с покойника), у Веды бинты и настои; 2026-11-28 и её новые товары');
});

// M27, 2026-11-25: back from the tier below the hero stood at the entrance of the first one. 2026-12-02 the tier has
// one way down, the hatch in the pit under the pool: he comes up on it, whatever stairs an old save remembers.
test('возврат снизу: первый ярус, герой на люке в яме под бассейном; с подъёмника и по старой памяти там же', () => {
  const g = loadScripts(['js/Constants.js', 'js/Levels.js', 'js/LevelsTier1.js', 'js/LevelsDeep.js', 'js/Storeys.js', 'js/LevelsTier1Low.js', 'js/Explore.js', 'js/ItemsData.js', 'js/BrawlData.js', 'js/Inventory.js', 'js/Sortie.js', 'js/Trade.js']);
  const Sortie = g.get('Sortie'), Explore = g.get('Explore'), TIERS = g.get('LEVEL_TIERS');
  for (const v of ['A', 'B']) {
    const level = TIERS[1][v], world = Explore.build(level);
    const stairs = level.rooms.filter(r => r.kind === 'stairs');
    assert.deepEqual([...stairs.map(r => r.id)], ['QW']);
    const r = stairs[0], hatch = [r.i + r.hatch[0], r.j + r.hatch[1]];
    for (const remembered of ['QW', 'H', 'H2', '']) {
      const so = Sortie.begin(Sortie.newProfile(), remembered ? 1 : 2);
      if (remembered) Sortie.wentDown(so, 1, remembered);
      for (const s of [so, JSON.parse(JSON.stringify(so))]) {
        const l = Sortie.landing(level, s, 1);
        assert.deepEqual([l.i, l.j], hatch, v + ': на люке (' + (remembered || 'подъёмник') + ')');
        assert.equal(world.roomAt[l.j][l.i], 'QW');
        const [dx, dy] = Explore.DIRS[l.facing];
        assert.ok(Explore.isFloor(world, l.i + dx, l.j + dy), v + ': лицом не в стену');
      }
    }
  }
  // a tier of one stair: the same landing whatever is remembered
  const so = { stairs: { 1: 'H2', 2: '2H' } };
  assert.deepEqual({ ...Sortie.landing(TIERS[2].A, so, 2) }, { ...TIERS[2].A.landing });
});

// M17, 2026-11-25: bodies lay one on another and only the upper one could be searched.
test('тела ложатся рядом: в зале, в коллекторе и в лазу, на полу; разложенные больше не двигаются', () => {
  const g = loadScripts(['js/Constants.js', 'js/ItemsData.js', 'js/BrawlData.js', 'js/Inventory.js', 'js/Dungeon3D.js', 'js/Sortie.js', 'js/Trade.js'], { BABYLON: stub(), World3D: stub() });
  const Sortie = g.get('Sortie'), Dungeon3D = g.get('Dungeon3D'), GAP = g.get('SORTIE_BODY_GAP'), LEN = g.get('SORTIE_BODY_LEN'), HALF = g.get('SORTIE_BODY_HALF');
  const c = { cell: 800, narrow: 400, crawl: 240, wide: 600, narrowCeiling: 300, crawlCeiling: 240, wideCeiling: 400 };
  for (const [ch, n] of [['.', 6], [',', 4], [';', 3]]) {
    const rows = ['#####', '#' + ch.repeat(3) + '#', '#####'];
    const d = Object.assign(Object.create(Dungeon3D.prototype), { c, rows, w: 5, h: 3, level: { map: rows, rooms: [] } });
    const fits = (x, y) => d.hasFloor(2, 1, x, y, HALF, []);
    const mid = (b) => [b.x - Math.cos(b.h) * LEN / 2, b.y - Math.sin(b.h) * LEN / 2];
    const lie = (list, at) => Sortie.layBody(at, list, fits);
    // every one beaten on the same spot, the hero looking east down the passage
    const bodies = [];
    for (let k = 0; k < n; k++) bodies.push(lie(bodies, { x: 2000 + 275, y: 1200, h: Math.PI, s: 1 }));
    assert.deepEqual([bodies[0].x, bodies[0].y], [2275, 1200], 'первый лежит, где упал');
    bodies.forEach((a, k) => {
      const [x, y] = mid(a);
      assert.ok(Math.abs(a.x - 2000) <= 800 && Math.abs(a.y - 1200) <= (ch === '.' ? 400 : ch === ',' ? 200 : 120) - HALF + 1, ch + ': тело ' + k + ' на полу, до него достать с той же клетки');
      bodies.slice(0, k).forEach(b => { const [u, v] = mid(b); assert.ok(Math.hypot(x - u, y - v) >= GAP - 1, ch + ': тело ' + k + ' рядом, а не поверх'); });
    });
    const again = [];
    for (const b of bodies) again.push(lie(again, b));
    assert.deepEqual(again.map(b => [b.x, b.y]), bodies.map(b => [b.x, b.y]), ch + ': при новом спуске лежат там же');
  }
});

test('итог вылазки (перечень 48): добыто по разнице мешка, убитые, глубина; при гибели потеряно то, что ушло Тени', () => {
  const Sortie = load();
  const p = Sortie.newProfile();
  Sortie.Inventory.add(p, 'bandage');
  const so = Sortie.begin(p);
  Sortie.Inventory.add(p, 'bandage');
  Sortie.Inventory.add(p, 'bandage');
  Sortie.Inventory.add(p, 'knife');
  pouch(Sortie, p, 30);
  Sortie.tally(so, 'shnyr');
  Sortie.tally(so, 'shnyr');
  Sortie.tally(so, 'rotter');
  Sortie.reached(so, 2);
  Sortie.reached(so, 1);
  const s = Sortie.summary(p, so, null);
  assert.deepEqual([...s.got].sort(), ['Бинт x2', Sortie.Inventory.name('knife')].sort(), 'бинт, взятый с собой, не добыча');
  assert.equal(s.silver, 30);
  assert.equal(s.deepest, 2);
  assert.equal(s.kills.length, 2);
  assert.match(s.kills.join(' '), /x2/);
  const d = Sortie.die(p, so);
  const sd = Sortie.summary(p, so, d);
  assert.equal(sd.lost[0], 'серебро 30');
  assert.ok(sd.lost.some(x => x === 'Бинт x3'), 'при гибели уходит весь мешок, и взятое с собой');
  const many = Sortie.words({ a: 1, b: 1, c: 1, d: 1 }, 3);
  assert.deepEqual([...many], ['a', 'b', 'и ещё 2']);
});

test('своя метка на карте (перечень 50): ставится и снимается правой кнопкой, не больше 12 на ярус, переживает новую Луну', () => {
  const Sortie = load();
  const p = Sortie.newProfile();
  assert.equal(Sortie.pin(p, 'A', 1, 3, 4), 'on');
  assert.equal(Sortie.pin(p, 'B', 1, 3, 4), 'on', 'у другой планировки свои метки');
  assert.equal(Sortie.pin(p, 'A', 1, 3, 4), 'off');
  assert.deepEqual([...Sortie.pins(p, 'A', 1)], []);
  for (let k = 0; k < Sortie.PINS_MAX; k++) Sortie.pin(p, 'A', 2, k, 0);
  assert.equal(Sortie.pin(p, 'A', 2, 99, 0), 'full');
  Sortie.newMoon(p);
  assert.equal(Sortie.pins(p, 'A', 2).length, Sortie.PINS_MAX, 'новая Луна метки не стирает');
  assert.deepEqual([...Sortie.pins(p, 'B', 1)], ['3,4']);
});
