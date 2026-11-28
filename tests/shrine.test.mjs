// Devices.js (list 13 and 17): the candles and the bowl must stand on every tier where the hero reaches them, the
// niche must open only in the dark, and the gifts must cost and give what they say.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadScripts } from './browser-scripts.mjs';

const g = loadScripts(['js/Constants.js', 'js/Levels.js', 'js/LevelsTier1.js', 'js/LevelsDeep.js', 'js/Storeys.js', 'js/LevelsTier1Low.js', 'js/LevelEditsData.js', 'js/LevelEdits.js', 'js/Explore.js', 'js/ItemsData.js', 'js/BrawlData.js', 'js/Inventory.js', 'js/Brawl.js', 'js/Sortie.js', 'js/Trade.js', 'js/Fires.js', 'js/Traps.js', 'js/Devices.js']);
const Devices = g.get('Devices'), Traps = g.get('Traps'), Sortie = g.get('Sortie'), Explore = g.get('Explore'), Inventory = g.get('Inventory'), T = g.get('LEVEL_TIERS');
const make = (tier, v) => {
  const p = Sortie.newProfile(), level = Devices.lay(p, T[tier][v]), world = Explore.build(level), s = Explore.start(world, level);
  world.patrols = [];
  return { p, level, world, s, sortie: Sortie.begin(p, tier) };
};
const all = (fn) => { for (const tier of [1, 2, 3, 4, 5]) for (const v of ['A', 'B']) fn(tier, v); };

test('свечи и чаша есть на каждом ярусе, в разных комнатах, достаются при закрытых решётках, ловушек под ними нет', () => all((tier, v) => {
  const { p, level, world } = make(tier, v), at = tier + v, shut = Explore.reachable(world, Object.fromEntries(world.gates.map(x => [x.id, !!x.open && !x.lever])));
  assert.ok(level.shrine && level.altar, at);
  assert.notEqual(level.shrine.room, level.altar.room, at);
  for (const x of [level.shrine, level.altar]) assert.ok(shut[x.i + ',' + x.j], at);
  assert.ok(level.lights.some(l => l.candle === level.shrine.id), at);
  const traps = Traps.of(p, level, tier);
  for (const x of [level.shrine, level.altar]) assert.ok(!traps.some(t => t.i === x.i && t.j === x.j), at);
}));

test('ниша открывается только когда погашены все три свечи, и только стоя у них', () => {
  const { p, level, world, s } = make(1, 'A'), sh = level.shrine;
  assert.equal(Devices.reveal(p, world, s, sh), null, 'издалека');
  Object.assign(s, { i: sh.i, j: sh.j, room: sh.room });
  assert.equal(Devices.reveal(p, world, s, sh), null, 'свечи горят');
  assert.equal(Devices.snuff(p, world, s, sh, 0).dark, false);
  assert.equal(Devices.snuff(p, world, s, sh, 2).dark, false);
  assert.equal(Devices.reveal(p, world, s, sh), null, 'одна горит');
  assert.equal(Devices.snuff(p, world, s, sh, 1).dark, true);
  const l = Devices.reveal(p, world, s, sh);
  assert.equal(l.source, sh.niche);
  assert.equal(Devices.reveal(p, world, s, sh), null, 'второй раз нет');
  assert.ok(!Traps.isMimic(p, l), 'в нише не обманка');
  const box = Sortie.box(p, sh.niche);
  assert.ok(box.items.some(x => x.id === 'silver_pouch' && x.coins === Sortie.coinShare(Devices.nicheCoins(1))));      // 2026-11-28 the containers' silver at its share
  Sortie.newMoon(p);
  assert.ok(!Devices.dark(p, sh) && !Devices.opened(p, sh), 'новая Луна зажигает свечи');
});

test('чаша: кровь держит Чутьё три раза, серебро даёт КД от ловушек, лекарство снимает Чутьё; один дар за Луну', () => {
  const P = Devices.altarParams();
  let { p, level, world, s, sortie } = make(2, 'A');
  const a = level.altar;
  world.hush = () => Devices.hush(sortie);
  assert.ok(Devices.canOffer(p, sortie, s, a, 'blood'));
  const hp = sortie.hp, r = Devices.offer(p, sortie, world, s, a, 'blood');
  assert.ok(r.ok);
  assert.equal(sortie.hp, hp - Devices.bloodOf(sortie));
  for (let k = 0; k < P.hush; k++) { const ev = []; Explore.addPressure(world, s, 1, 'test', ev); assert.equal(ev[0].type, 'hushed'); }
  Explore.addPressure(world, s, 1, 'test', []);
  assert.equal(s.pressure, 1);
  assert.ok(!Devices.canOffer(p, sortie, s, a, 'silver'), 'один дар за Луну');
  // silver: out of the bag
  ({ p, level, world, s, sortie } = make(2, 'B'));
  assert.ok(!Devices.canOffer(p, sortie, s, level.altar, 'silver'), 'без серебра нельзя');
  Inventory.add(p, 'silver_pouch', { coins: 30, source: 'test' });
  assert.ok(Devices.offer(p, sortie, world, s, level.altar, 'silver').ok);
  assert.equal(Inventory.coins(p), 30 - Devices.price(2));
  assert.ok(sortie.boons.hands);
  // a remedy: off the belt first
  ({ p, level, world, s, sortie } = make(3, 'A'));
  s.pressure = 3;
  p.belt[1] = 'draught';
  assert.ok(Devices.offer(p, sortie, world, s, level.altar, 'remedy').ok);
  assert.equal(s.pressure, 3 - P.feed);
  assert.equal(p.belt[1], '');
  // blood never takes the last HP
  ({ p, level, world, s, sortie } = make(1, 'A'));
  sortie.hp = Devices.bloodOf(sortie);
  assert.ok(!Devices.canOffer(p, sortie, s, level.altar, 'blood'));
});
