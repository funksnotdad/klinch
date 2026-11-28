// Cracks.js, Floods.js, Statues.js (list 7, 8, 15) in the sortie's whole chain, and Trade.js (list 36-41): nothing
// of it shuts the hero off from what the tier needs; each works as told and holds till the new Moon.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadScripts } from './browser-scripts.mjs';

const g = loadScripts(['js/Constants.js', 'js/Levels.js', 'js/LevelsTier1.js', 'js/LevelsDeep.js', 'js/Storeys.js', 'js/LevelsTier1Low.js', 'js/LevelEditsData.js', 'js/LevelEdits.js', 'js/Explore.js', 'js/ItemsData.js', 'js/BrawlData.js', 'js/Inventory.js', 'js/Brawl.js', 'js/Sortie.js', 'js/Trade.js', 'js/Fires.js', 'js/Traps.js', 'js/Devices.js', 'js/Locks.js', 'js/Shortcuts.js', 'js/Vistas.js', 'js/Hazards.js', 'js/Cracks.js', 'js/Floods.js', 'js/Statues.js']);
const [Vistas, Shortcuts, Cracks, Floods, Statues, Fires, Devices, Locks, Traps, Hazards, Sortie, Trade, Explore, Inv, T] =
  ['Vistas', 'Shortcuts', 'Cracks', 'Floods', 'Statues', 'Fires', 'Devices', 'Locks', 'Traps', 'Hazards', 'Sortie', 'Trade', 'Explore', 'Inventory', 'LEVEL_TIERS'].map(n => g.get(n));
const same = (a, b, m) => assert.equal(JSON.stringify(a), JSON.stringify(b), m);
// KlinchGame.sortieLevel
const make = (tier, v, moon = 1) => {
  const p = Object.assign(Sortie.newProfile(), { moon }), dug = Vistas.lay(p, Shortcuts.lay(p, T[tier][v], tier), tier);
  const works = Floods.lay(p, Cracks.lay(p, dug, tier), tier), lv = Statues.lay(p, Devices.lay(p, Fires.light(p, works, tier)), tier);
  const level = Hazards.lay(p, Traps.lay(p, Locks.lay(p, lv, tier), tier), tier), world = Explore.build(level);
  return { p, level, world, s: Explore.start(world, level) };
};
const all = (fn) => { for (const tier of [1, 2, 3, 4, 5]) for (const v of ['A', 'B']) fn(tier, v); };
const rich = (p, n) => Inv.add(p, 'silver_pouch', { coins: n });

test('цепочка целиком: весь пол ведёт к выходу, рычаги, тайники и колёса достижимы, на трещинах и в воде ловушек нет', () => all((tier, v) => {
  const { level, world } = make(tier, v), at = tier + v;
  const floor = world.rows.join('').split('').filter(c => '.,:;=/'.includes(c)).length;
  const reach = Explore.reachableAll(world, Object.fromEntries(world.gates.map(q => [q.id, !!q.open])));
  assert.equal(Object.keys(reach).length, floor, at + ': пол');
  for (const q of world.gates) if (q.lever) assert.ok(reach[q.lever.i + ',' + q.lever.j], at + ': рычаг ' + q.id);
  for (const c of level.caches) assert.ok(reach[c.i + ',' + c.j], at + ': тайник ' + c.id);
  const bad = new Set([...(level.cracks || []).map(c => c.ci + ',' + c.cj), ...Object.values(level.flood || {}).flatMap(f => f.cells.map(([i, j]) => i + ',' + j))]);
  for (const t of level.traps || []) assert.ok(!bad.has(t.i + ',' + t.j), at + ': ловушка ' + t.id);
  assert.ok(level.locks.filter(L => L.kind === 'door').length <= 1, at);
}));

test('трещина: две на ярус, за ней тайник; кулаком не взять, тяжёлым 2 удара, мечом 4; каждый удар слышен, обвал +1 Чутьё', () => {
  all((tier, v) => {
    const { level, world } = make(tier, v), at = tier + v;
    assert.equal(level.cracks.length, 2, at);
    for (const c of level.cracks) {
      assert.ok(level.loot.some(l => l.source === c.source && l.i === c.ci && l.j === c.cj), at + ': тайник');
      assert.equal(world.gates.find(q => q.id === c.id).kind, 'crack');
    }
  });
  const { level, world, s } = make(2, 'A'), c = level.cracks[0], gate = world.gates.find(q => q.id === c.id);
  same(Cracks.power({ r: 'fist', l: 'fist' }).n, 0);
  same([Cracks.power({ r: 'maul', l: 'fist' }).n, Cracks.power({ r: 'iron_sword', l: 'fist' }).n], [2, 4]);
  Object.assign(s, { i: c.i, j: c.j, facing: c.dir });
  assert.equal(Explore.canStep(world, s, false).reason, 'стена в трещинах, её можно проломить');
  assert.match(Cracks.hit(world, s, gate, { r: 'fist', l: 'fist' }).why, /кулаком/);
  const p0 = s.pressure, a = Cracks.hit(world, s, gate, { r: 'maul', l: 'fist' });
  same([a.left, a.broke, s.pressure], [1, false, p0]);
  const b = Cracks.hit(world, s, gate, { r: 'maul', l: 'fist' });
  same([b.broke, s.pulled[c.id], s.pressure], [true, true, p0 + 1]);
  assert.ok(Explore.canStep(world, s, false).ok, 'проход в нишу');
});

test('вода: на ярусах 2 и 3 отвод под водой, заслонка у входа, колесо далеко и достижимо; спущенная держится до новой Луны', () => {
  for (const tier of [2, 3]) for (const v of ['A', 'B']) {
    const { level, world, s } = make(tier, v), at = tier + v, f = level.floods[0];
    assert.ok(f, at + ': нет воды');
    const gate = world.gates.find(q => q.id === f.id), shut = Object.fromEntries(world.gates.map(q => [q.id, !!q.open && !q.lever]));
    same([gate.kind, gate.lever.wheel], ['sluice', true], at);
    assert.ok(Explore.reachable(world, shut)[gate.lever.i + ',' + gate.lever.j], at + ': колесо достижимо');
    assert.ok(Vistas.walk(world, shut, gate.lever.i, gate.lever.j, f.mouth[0], f.mouth[1]) >= Floods.params().far, at + ': колесо далеко');
    assert.ok(!Explore.reachable(world, shut)[f.wet[0][0] + ',' + f.wet[0][1]], at + ': вода держит');
    assert.ok(level.loot.some(l => l.source === 't' + tier + '_flood_chest'), at + ': сундук за водой');
    Object.assign(s, { i: gate.lever.i, j: gate.lever.j });
    Explore.pull(world, s, gate.id);
    assert.ok(s.pulled[gate.id] && Explore.reachable(world, s.gates)[f.wet[0][0] + ',' + f.wet[0][1]], at + ': спущена');
  }
});

test('статуи: три в тихом зале, фреска недалеко; повёрнутые как на фреске открывают нишу; новая Луна ставит заново', () => {
  let n = 0;
  all((tier, v) => {
    const { p, level, world, s } = make(tier, v), st = level.statues, at = tier + v;
    if (!st) return;
    n++;
    assert.equal(st.cells.length, 3, at);
    const shut = Object.fromEntries(world.gates.map(q => [q.id, !!q.open && !q.lever]));
    assert.ok(Vistas.walk(world, shut, st.fresco.i, st.fresco.j, st.cells[0][0], st.cells[0][1]) <= Statues.params().near, at + ': фреска далеко');
    assert.ok(!Statues.right(p, st), at + ': сразу верно');
    world.rooms[st.room].enemy = null;
    for (const d of Object.keys(world.enemies)) if (d === st.room) s.defeated[d] = true;
    let opened = false;
    for (let k = 0; k < 3; k++) {
      Object.assign(s, { i: st.cells[k][0], j: st.cells[k][1], room: st.room });
      for (let t = 0; t < 4 && Statues.facing(p, st, k) !== Statues.goal(p, st, k); t++) opened = Statues.turn(p, world, s, st, k).opened || opened;
    }
    assert.ok(opened && Statues.solved(p, st), at + ': ниша');
    assert.match(Statues.hint(p, st), /^с рыбой на /);
    Sortie.newMoon(p);
    assert.ok(!Statues.solved(p, st), at + ': новая Луна');
  });
  assert.ok(n >= 8, 'статуи на ярусах: ' + n);
});

test('торговля: своё ремесло по полной доле, чужое дешевле, Каспар берёт всё; доверие даёт скидку и место на полке', () => {
  const p = Sortie.newProfile();
  same([Sortie.sellPrice('radim', 'axe', p), Sortie.sellPrice('veda', 'axe', p), Sortie.sellPrice('kaspar', 'axe', p)], [17, 8, 13]);
  same([Sortie.sellPrice('veda', 'draught', p), Sortie.sellPrice('radim', 'draught', p)], [6, 3]);
  p.forgeLit = true;
  const base = Sortie.shopGoods(p, 'radim')[0].price;
  Trade.deal(p, 'radim', Trade.params().trust1);
  assert.equal(Trade.level(p, 'radim'), 1);
  assert.equal(Sortie.stock(p, 'radim').length, 3, 'на полке на одну больше');
  assert.ok(Sortie.shopGoods(p, 'radim').some(x => x.price < Inv.item(x.id).price || x.price === 1), 'скидка');
  assert.ok(base > 0);
});

test('полки по Луне: у Веды пять бинтов и два настоя, кончились до новой Луны; у Ждана иногда вещь с покойника, одна', () => {
  const p = Sortie.newProfile();
  for (let k = 0; k < 5; k++) { assert.ok(Sortie.stock(p, 'veda').includes('bandage'), 'бинт ' + k); Sortie.tookFromShelf(p, 'veda', 'bandage'); }
  assert.ok(!Sortie.stock(p, 'veda').includes('bandage') && Sortie.stock(p, 'veda').includes('draught'), 'бинты кончились');
  p.moon++;
  assert.ok(Sortie.stock(p, 'veda').includes('bandage'), 'новая Луна');
  let dead = 0;
  for (let moon = 1; moon <= 40; moon++) {
    p.moon = moon;
    const d = Trade.deadThing(p);
    if (!d) continue;
    dead++;
    assert.ok(Sortie.stock(p, 'zhdan').includes(d));
    Sortie.tookFromShelf(p, 'zhdan', d);
    assert.ok(!Sortie.stock(p, 'zhdan').includes(d), 'одна');
  }
  assert.ok(dead > 10 && dead < 35, 'вещь с покойника ' + dead + ' Лун из 40');
});

test('продать и выкупить обратно (ночной прогон 27.11): серебро на месте, доверие тоже где было', () => {
  const p = Sortie.newProfile();
  rich(p, 10);
  Trade.deal(p, 'radim', 5);                       // what was across his counter before stays
  for (let k = 0; k < 20; k++) {
    Sortie.sold(p, 'radim', 'cuirass');
    const x = p.buyback.radim[0];
    assert.ok(Sortie.pay(p, x.price));
    Sortie.boughtBack(p, 'radim', 0);
  }
  same([Sortie.wallet(p), p.trade.radim, Trade.level(p, 'radim'), p.buyback.radim.length], [10, 5, 0, 0]);
  Sortie.sold(p, 'radim', 'cuirass');              // a sale that stays counts
  assert.equal(p.trade.radim, 5 + p.buyback.radim[0].price);
});

test('обмен у Радима: две простые вещи на лучшую, раз в Луну', () => {
  const p = Sortie.newProfile();
  p.forgeLit = true;
  const o = Trade.offer(p);
  assert.ok(o.give[0] !== o.give[1] && Inv.item(o.get).price > Inv.item(o.give[0]).price);
  assert.equal(Trade.canBarter(p).ok, false);
  for (const id of o.give) Inv.add(p, id);
  assert.ok(Trade.canBarter(p).ok);
  same(Trade.barter(p).get, o.get);
  same([p.bag.some(x => x.id === o.get), o.give.some(id => p.bag.some(x => x.id === id))], [true, false]);
  for (const id of o.give) Inv.add(p, id);
  assert.match(Trade.canBarter(p).reason, /уже был/);
});

test('Каспар: слух отмечает богатый сундук яруса, карта прорисовывает весь ярус; до новой Луны', () => {
  const p = Sortie.newProfile();
  p.depth = 2;
  rich(p, 60);
  const { level, world } = make(2, 'A');
  const r = Trade.buyRumor(p, level);
  assert.ok(r && level.loot.concat(level.spots).some(l => l.source === r.source), 'сундук есть на ярусе');
  same(Trade.rumorMark(p, 2), { i: r.i, j: r.j, text: 'слух: сундук' });
  assert.equal(Trade.rumorMark(p, 1), null, 'на другом ярусе нет');
  assert.ok(Trade.buyMap(p, world) > 100);
  assert.ok(Trade.hasMap(p) && !Trade.canMap(p).ok);
  Sortie.newMoon(p);
  same([Trade.rumorMark(p, 2), Trade.hasMap(p)], [null, false], 'новая Луна');
});

test('страховка: дорогая вещь из мешка после смерти уходит в кладовую, а не Тени; страховка одна', () => {
  const p = Sortie.newProfile();
  Inv.add(p, 'mail');
  Inv.add(p, 'knife');
  rich(p, 100);
  const x = Trade.insureTarget(p);
  assert.equal(x.id, 'mail');
  const r = Trade.insure(p);
  same([r.id, r.price], ['mail', Math.ceil(Inv.item('mail').price * Trade.params().insureRate)]);
  const d = Sortie.die(p, Sortie.begin(p, 1));
  same([...d.insured], ['mail']);
  assert.ok(p.stash.pages.some(pg => pg.items.some(q => q.id === 'mail' && !q.insured)), 'в кладовой');
  assert.ok(p.shade.items.some(q => q.id === 'knife') && !p.shade.items.some(q => q.id === 'mail'), 'Тени нож, кольчуги нет');
});
