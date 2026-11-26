// Devices.js: a chest behind three levers or a slab must be reachable every Moon, and nobody may shut himself in.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadScripts } from './browser-scripts.mjs';

const g = loadScripts(['js/Constants.js', 'js/Levels.js', 'js/LevelsTier1.js', 'js/LevelsDeep.js', 'js/Storeys.js', 'js/LevelsTier1Low.js', 'js/LevelEditsData.js', 'js/LevelEdits.js', 'js/Explore.js', 'js/ItemsData.js', 'js/BrawlData.js', 'js/Inventory.js', 'js/Brawl.js', 'js/Sortie.js', 'js/Trade.js', 'js/Fires.js', 'js/Traps.js', 'js/Devices.js']);
const Devices = g.get('Devices'), Traps = g.get('Traps'), Sortie = g.get('Sortie'), Explore = g.get('Explore'), T = g.get('LEVEL_TIERS');
const make = (tier, v, moon = 1) => {
  const p = Object.assign(Sortie.newProfile(), { moon }), level = Devices.lay(p, T[tier][v]), world = Explore.build(level);
  return { p, level, world, s: Explore.start(world, level) };
};
const all = (fn) => { for (const tier of [1, 2, 3, 4, 5]) for (const v of ['A', 'B']) fn(tier, v); };

test('на каждом ярусе три рычага с рисунком и плита; всё достаётся при закрытых решётках', () => all((tier, v) => {
  const { level, world } = make(tier, v), at = tier + v, shut = Explore.reachable(world, Object.fromEntries(world.gates.map(x => [x.id, !!x.open && !x.lever])));
  const combo = world.gates.filter(x => x.levers), plate = world.gates.filter(x => x.plate);
  assert.equal(combo.length + ' ' + plate.length + ' ' + level.notes.length, '1 1 1', at);
  for (const x of [...combo[0].levers, ...level.notes, ...plate]) assert.ok(shut[x.i + ',' + x.j], at + ' не достать ' + JSON.stringify(x));
  assert.equal(new Set(combo[0].levers.map(x => x.i + ',' + x.j + ':' + x.dir)).size, 3, at);
  for (const x of [...combo, ...plate]) assert.ok(!shut[x.ni + ',' + x.nj], at + ' за решёткой');
  const traps = Traps.of(Sortie.newProfile(), level, tier);
  for (const x of combo[0].levers) assert.ok(!traps.some(t => t.i === x.i && t.j === x.j), at);
  const floor = world.rows.join('').split('').filter(c => '.,:;=/'.includes(c)).length;
  assert.equal(Object.keys(Explore.reachableAll(world, Object.fromEntries(world.gates.map(q => [q.id, !!q.open])))).length, floor, at);
}));

test('три рычага: верный порядок открывает, неверный сбрасывает, даёт Чутьё; порядок меняется по Луне', () => {
  const seen = new Set();
  for (let moon = 1; moon <= 20; moon++) {
    const { p, world, s } = make(1, 'A', moon), x = world.gates.find(q => q.levers), order = Devices.order(p, x.id);
    world.patrols = [];
    seen.add(order.join());
    const go = (k) => { Object.assign(s, { i: x.levers[k].i, j: x.levers[k].j }); return Devices.pull(p, world, s, x.id + '#' + k).result; };
    assert.equal(go(order[0]), 'next');
    assert.equal(go(order[0]), '', 'дважды один не тянут');
    assert.equal(go(order[2]), 'wrong');
    assert.equal(s.pressure, 1);
    assert.equal(s.combo[x.id].length, 0);
    assert.deepEqual([go(order[0]), go(order[1]), go(order[2])], ['next', 'next', 'open']);
    assert.ok(s.gates[x.id] && s.pulled[x.id]);
  }
  assert.ok(seen.size >= 4);
});

test('плита: груз держит решётку, снятый роняет; дотянуться можно только стоя у неё', () => all((tier, v) => {
  const { p, world, s } = make(tier, v), x = world.gates.find(q => q.plate), l = world.loot.find(q => q.source === x.plate);
  const box = Sortie.box(p, x.plate);
  assert.equal(box.items.length, 0);
  assert.equal(Devices.weigh(p, world, s).length, 0);
  box.items.push({ id: 'silver_pouch', coins: 1 }, { id: 'bandage' }, { id: 'bandage' });
  assert.equal(Devices.weigh(p, world, s).length, 0);
  while (Devices.load(p, x.plate) < Devices.need()) box.items.push({ id: 'bandage' });
  assert.equal(Devices.weigh(p, world, s)[0].open, true);
  assert.ok(!s.pulled[x.id]);
  box.items.length = 0;
  assert.equal(Devices.weigh(p, world, s)[0].open, false);
  Object.assign(s, { i: x.ni, j: x.nj, room: world.roomAt[x.nj][x.ni] });
  assert.ok(!Explore.lootReach(world, s, l).ok, 'изнутри не снять');
  s.defeated[l.room] = true;
  Object.assign(s, { i: x.i, j: x.j });
  assert.ok(Explore.lootReach(world, s, l).ok);
}));
