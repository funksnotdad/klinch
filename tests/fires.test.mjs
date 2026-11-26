// Fires.js — the campfires: a fire in the wall or in a chest, a fire that heals for ever or never goes out would
// break the rule that nothing heals by itself.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadScripts } from './browser-scripts.mjs';

const g = loadScripts(['js/Constants.js', 'js/Levels.js', 'js/LevelsTier1.js', 'js/LevelsDeep.js', 'js/Storeys.js', 'js/LevelsTier1Low.js', 'js/Explore.js', 'js/ItemsData.js', 'js/BrawlData.js', 'js/Inventory.js', 'js/Sortie.js', 'js/Trade.js', 'js/Fires.js']);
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

test('у костра: с нуля до полных за минуту, раненый сидит меньше; встал или долечился, костёр горит; отдал 60 HP, погас до новой Луны', () => {
  const p = Sortie.newProfile(), so = Sortie.begin(p), st = { acc: 0 };
  const sit = (sec, s, id, state) => { let r; for (let t = 0; t < sec * 20; t++) { r = Fires.sit(p, s, id, state, 0.05); if (r.out || r.full) return { r, t: (t + 1) / 20 }; } return { r, t: sec }; };
  so.hp = 0;
  const a = sit(90, so, 'fire_D', st);
  assert.ok(a.r.full && !a.r.out && Math.abs(a.t - 60) < 1.5, 'с нуля за ' + a.t + ' с, костёр не погас');
  assert.equal(Fires.left(p, 'fire_D'), 60 - so.hpMax, 'отдал сколько вылечил');
  so.hp = 20;
  assert.ok(Math.abs(Fires.secondsLeft(p, so, 'fire_X', null) - 20) < 0.01, '10 из 30 это треть минуты');
  const b = sit(90, so, 'fire_X', { acc: 0 });
  assert.ok(b.r.full && Math.abs(b.t - 20) < 1, 'с 20 за ' + b.t + ' с');
  assert.equal(Fires.left(p, 'fire_X'), 50);
  // broken off and come back to: it gives its 60 in parts, then it is out
  so.hp = 5;
  sit(30, so, 'fire_Y', { acc: 0 });
  assert.deepEqual([so.hp, Fires.left(p, 'fire_Y')], [20, 45]);
  so.hp = 1;
  assert.equal(sit(90, so, 'fire_Y', { acc: 0 }).r.out, false);
  assert.deepEqual([so.hp, Fires.left(p, 'fire_Y')], [30, 16]);
  so.hp = 1;
  const c = sit(90, so, 'fire_Y', { acc: 0 });
  assert.deepEqual([c.r.out, c.r.full, so.hp, Fires.left(p, 'fire_Y')], [true, false, 17, 0], 'последние 16 отданы');
  // the last of it and whole at once
  p.fires.fire_Z = 4;
  so.hp = so.hpMax - 4;
  const z = sit(60, so, 'fire_Z', { acc: 0 });
  assert.deepEqual([z.r.out, z.r.full], [true, true]);
  Sortie.newMoon(p);
  assert.equal(Fires.left(p, 'fire_Y'), Fires.params().hp, 'новая Луна, новый огонь');
});

test('у костра: садятся в его комнате, без врага и не при полных HP; шум только когда догорел, время идёт, ходоки ходят', () => {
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
  Explore.wait(world, s, false);
  assert.deepEqual([s.pressure, s.actions], [0, acts + 1], 'сесть и сидеть тихо');
  const ev = Explore.wait(world, s, true);
  assert.deepEqual([s.pressure, ev.some(e => e.type === 'pressure' && e.by === 'fire')], [1, true], 'догорел: Чутьё +1');
  const at = s.patrols.TB.i + ',' + s.patrols.TB.j;
  for (let k = 0; k < 6; k++) Explore.wait(world, s);
  assert.notEqual(s.patrols.TB.i + ',' + s.patrols.TB.j, at, 'ходок прошёл дальше');
  p.fires.fire_D = 0;
  assert.equal(can(), 'костёр догорел, до следующей Луны его не разжечь');
});
