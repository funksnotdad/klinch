// Fires.js — the campfires: a fire in the wall or in a chest, a fire that heals for ever or never goes out would
// break the rule that nothing heals by itself.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadScripts } from './browser-scripts.mjs';

const g = loadScripts(['js/Constants.js', 'js/Levels.js', 'js/LevelsTier1.js', 'js/LevelsDeep.js', 'js/Storeys.js', 'js/LevelsTier1Low.js', 'js/Explore.js', 'js/ItemsData.js', 'js/BrawlData.js', 'js/Inventory.js', 'js/Sortie.js', 'js/Fires.js']);
const Fires = g.get('Fires'), Sortie = g.get('Sortie'), Explore = g.get('Explore'), T = g.get('LEVEL_TIERS'), ROOMS = g.get('FIRE_ROOMS');

test('костры: привал яруса горит всегда, тихие комнаты по броску Луны; стоят на полу своей комнаты, поодаль от вещей', () => {
  let n = 0, all = 0;
  for (const tier of [1, 2, 3, 4, 5]) for (const v of ['A', 'B']) {
    const level = T[tier][v], world = Explore.build(level);
    for (const id of ROOMS[tier]) assert.ok(world.rooms[id] && !world.enemies[id], 'ярус ' + tier + ': комната ' + id + ' есть и без стража');
    for (let moon = 1; moon <= 40; moon++) {
      const p = Object.assign(Sortie.newProfile(), { moon }), fires = Fires.of(p, level, tier);
      assert.ok(fires.some(f => world.rooms[f.room].kind === 'rest'), 'привал горит');
      n += fires.length - 1;
      all += ROOMS[tier].length;
      for (const f of fires) {
        assert.ok(Explore.isFloor(world, f.i, f.j) && world.roomAt[f.j][f.i] === f.room, f.id);
        for (const l of level.loot.concat(level.spots)) if (l.i === f.i && l.j === f.j && f.dx !== 0.5) assert.ok(Math.hypot(l.dx - f.dx, l.dy - f.dy) > 0.1, f.id + ' не в сундуке ' + l.source);
      }
      assert.equal(new Set(fires.map(f => f.id)).size, fires.length);
    }
  }
  const share = n / all;
  assert.ok(share > 0.22 && share < 0.38, 'тихих костров ' + Math.round(share * 100) + '%');
});

test('у костра: с нуля до полных за минуту, раненый сидит меньше; полные HP или дрова кончились: погас до новой Луны', () => {
  const p = Sortie.newProfile(), so = Sortie.begin(p), st = { acc: 0 };
  const sit = (sec, s, id, state) => { let r; for (let t = 0; t < sec * 20; t++) { r = Fires.sit(p, s, id, state, 0.05); if (r.out) return { r, t: (t + 1) / 20 }; } return { r, t: sec }; };
  so.hp = 0;
  const a = sit(90, so, 'fire_D', st);
  assert.ok(a.r.full && Math.abs(a.t - 60) < 1.5, 'с нуля за ' + a.t + ' с');
  assert.equal(Fires.left(p, 'fire_D'), 0);
  so.hp = 20;
  assert.ok(Math.abs(Fires.secondsLeft(p, so, 'fire_X', null) - 20) < 0.01, '10 из 30 это треть минуты');
  const b = sit(90, so, 'fire_X', { acc: 0 });
  assert.ok(b.r.full && Math.abs(b.t - 20) < 1, 'с 20 за ' + b.t + ' с');
  // in parts: the wood is one minute in all
  so.hp = 5;
  sit(30, so, 'fire_Y', { acc: 0 });
  assert.ok(Math.abs(Fires.left(p, 'fire_Y') - 30) < 0.2 && so.hp === 20);
  so.hp = 1;
  const c = sit(60, so, 'fire_Y', { acc: 0 });
  assert.deepEqual([c.r.out, c.r.full, so.hp], [true, false, 16], 'осталось дров на полминуты');
  Sortie.newMoon(p);
  assert.equal(Fires.left(p, 'fire_D'), Fires.params().sec, 'новая Луна, новые дрова');
});

test('у костра: садятся в его комнате, без врага и не при полных HP; шум один раз, время идёт, ходоки ходят', () => {
  const p = Sortie.newProfile(), level = Fires.light(p, T[1].A, 1), world = Explore.build(level), s = Explore.start(world, level), so = Sortie.begin(p);
  assert.ok(level.lights.some(l => l.fire === 'fire_D') && T[1].A.lights.every(l => !l.fire), 'исходный уровень не тронут');
  const can = () => Fires.canSit(p, so, level, world, s, 'fire_D').reason;
  so.hp = 10;
  assert.equal(can(), 'далеко, подойдите ближе');
  s.room = 'D';
  Object.assign(s, { i: 25, j: 23 });
  assert.equal(can(), '');
  so.hp = so.hpMax;
  assert.equal(can(), 'HP и так полны');
  so.hp = 10;
  const acts = s.actions;
  for (const id of Object.keys(s.patrols)) if (id !== 'TB') s.defeated[id] = true;
  Explore.sitDown(world, s, true);
  assert.deepEqual([s.pressure, s.actions], [1, acts + 1]);
  Explore.sitDown(world, s, false);
  assert.equal(s.pressure, 1, 'второй раз у того же огня тихо');
  const at = s.patrols.TB.i + ',' + s.patrols.TB.j;
  for (let k = 0; k < 6; k++) Explore.wait(world, s);
  assert.notEqual(s.patrols.TB.i + ',' + s.patrols.TB.j, at, 'ходок прошёл дальше');
  p.fires.fire_D = 0;
  assert.equal(can(), 'костёр догорел, до следующей Луны его не разжечь');
});
