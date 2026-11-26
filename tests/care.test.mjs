// Hazards.js, the wounds (Brawl.wound) and the town's care (Sortie.eat, Sortie.mend) — 2026-11-26, list 21, 26, 27:
// a stretch that hurts never lies on what the tier needs and the map goes round it; a crit leaves a wound that stays
// till Веда sews it up (a bed does not, a death does); a meal is more HP the next sortie and only that one.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadScripts } from './browser-scripts.mjs';

const g = loadScripts(['js/Constants.js', 'js/Levels.js', 'js/LevelsTier1.js', 'js/LevelsDeep.js', 'js/Storeys.js', 'js/LevelsTier1Low.js', 'js/LevelEditsData.js', 'js/LevelEdits.js', 'js/Explore.js', 'js/ItemsData.js', 'js/BrawlData.js', 'js/Inventory.js', 'js/Brawl.js', 'js/Sortie.js', 'js/Trade.js', 'js/Fires.js', 'js/Traps.js', 'js/Devices.js', 'js/Locks.js', 'js/Shortcuts.js', 'js/Vistas.js', 'js/Hazards.js']);
const Hazards = g.get('Hazards'), Vistas = g.get('Vistas'), Shortcuts = g.get('Shortcuts'), Locks = g.get('Locks'), Devices = g.get('Devices'), Fires = g.get('Fires'), Traps = g.get('Traps');
const Sortie = g.get('Sortie'), Explore = g.get('Explore'), Brawl = g.get('Brawl'), Inv = g.get('Inventory'), T = g.get('LEVEL_TIERS');
const same = (a, b, m) => assert.equal(JSON.stringify(a), JSON.stringify(b), m);
// the sortie's own chain (KlinchGame.sortieLevel)
const make = (tier, v, moon = 1) => {
  const p = Object.assign(Sortie.newProfile(), { moon });
  const dug = Vistas.lay(p, Shortcuts.lay(p, T[tier][v], tier), tier);
  const level = Hazards.lay(p, Traps.lay(p, Locks.lay(p, Devices.lay(p, Fires.light(p, dug, tier)), tier), tier), tier);
  return { p, level, world: Explore.build(level) };
};
const all = (fn) => { for (const tier of [1, 2, 3, 4, 5]) for (const v of ['A', 'B']) for (const moon of [1, 2, 5]) fn(tier, v, moon); };
const rich = (p, n) => Inv.add(p, 'silver_pouch', { coins: n });

test('опасные клетки: на каждом ярусе свои, в прямом проходе, не на ловушках, рычагах, тайниках и кострах; путь не перекрывают', () => all((tier, v, moon) => {
  const { level, world } = make(tier, v, moon), at = tier + v + ' Луна ' + moon, P = Hazards.params(tier);
  assert.ok(level.hazards.length >= 1 && level.hazards.length <= P.n, at + ': участков ' + level.hazards.length);
  const taken = Traps.taken(level, world), traps = new Set((level.traps || []).map(t => t.i + ',' + t.j));
  for (const h of level.hazards) {
    assert.ok(P.kinds.includes(h.kind), at + ': вид ' + h.kind);
    assert.ok(h.cells.length >= 2 && h.cells.length <= P.len, at + ': длина ' + h.cells.length);
    for (const [i, j] of h.cells) {
      assert.ok(!taken.has(i + ',' + j) && !traps.has(i + ',' + j), at + ': занятая клетка ' + i + ',' + j);
      assert.ok(Explore.isFloor(world, i, j) && !world.roomAt[j][i], at + ': не проход ' + i + ',' + j);
    }
  }
  // walkable: they shut nothing (every floor cell still leads to the entrance)
  const floor = world.rows.join('').split('').filter(c => '.,:;=/'.includes(c)).length;
  assert.equal(Object.keys(Explore.reachableAll(world, Object.fromEntries(world.gates.map(q => [q.id, !!q.open])))).length, floor, at);
}));

test('опасные клетки: каждое действие в них стоит HP своего вида; карта ведёт в обход, если обход есть', () => {
  const { level, world } = make(2, 'A'), h = level.hazards[0], [i, j] = h.cells[0];
  assert.equal(Hazards.at(level, i, j).id, h.id);
  assert.equal(Hazards.at(level, 0, 0), null);
  assert.equal(Hazards.cost(h, 3), 3 * Hazards.kind(h).dmg);
  // a way through it and round it: the map's route keeps off it while it can
  world.avoid = Hazards.avoid(level);
  const s = Explore.start(world, level);
  for (let b = 0; b < world.h; b++) for (let a = 0; a < world.w; a++) s.inked[a + ',' + b] = true;
  const [dx, dy] = h.axis === 'x' ? [1, 0] : [0, 1], last = h.cells[h.cells.length - 1];
  Object.assign(s, { i: h.cells[0][0] - dx, j: h.cells[0][1] - dy, room: '' });
  const goal = [last[0] + dx, last[1] + dy], path = Explore.route(world, s, goal[0], goal[1]), through = Explore.routeBy(world, s, goal[0], goal[1], null);
  assert.ok(path && through, 'путь есть');
  const inside = (p) => p.some(([a, b]) => world.avoid.has(a + ',' + b));
  assert.ok(inside(through), 'напрямую через участок');
  if (path.length > through.length) assert.ok(!inside(path), 'в обход, раз он есть');
});

test('рана: крит оставляет рану в своей зоне, одну на зону; голова и бок дают КД хуже, рука слабее бьёт, нога медленнее', () => {
  const W = Brawl.woundParams();
  const crit = (zone, hurt) => {
    const s = Brawl.start('shnyr', { seed: 1, kit: 'swords+fists', hands: ['iron_sword', 'fist'], rolls: [20, 2, 2], hurt });
    const o = { st: null, heroGuard: [], guardQ: 1, pl: { act: 'strike', strikes: [{ zone, dmg: 3 }] }, reeling: true }, ev = [];
    Brawl.foeBlowsDnd(s, o, false, { reaction: false }, ev);
    return { s, ev };
  };
  const a = crit('head');
  same(a.ev.filter(e => e.type === 'wound'), [{ type: 'wound', zone: 'head' }]);
  assert.equal(Brawl.heroAc(a.s, 'head'), Brawl.params().heroAc - W.ac, 'КД головы');
  assert.equal(crit('head', { head: 1 }).ev.filter(e => e.type === 'wound').length, 0, 'вторая в ту же зону не ложится');
  const plain = Brawl.start('shnyr', { kit: 'swords+fists', hands: ['iron_sword', 'fist'] });
  const legs = Brawl.start('shnyr', { kit: 'swords+fists', hands: ['iron_sword', 'fist'], hurt: { legs: 1, arms: 1, body: 1 } });
  assert.equal(Brawl.initBonus(plain) - Brawl.initBonus(legs), W.slow, 'нога: инициатива');
  assert.equal(legs.hero.weak, W.dmg, 'рука: удар слабее');
  assert.equal(Brawl.heroAc(legs, 'body'), Brawl.heroAc(plain, 'body') - W.ac, 'бок: КД');
  // a plain hit (no crit, not heavy) leaves none
  const s = Brawl.start('shnyr', { seed: 1, kit: 'swords+fists', hands: ['iron_sword', 'fist'], rolls: [15, 2, 2] }), ev = [];
  Brawl.foeBlowsDnd(s, { st: null, heroGuard: [], guardQ: 1, pl: { act: 'strike', strikes: [{ zone: 'arms', dmg: 3 }] }, reeling: true }, false, { reaction: false }, ev);
  assert.equal(ev.filter(e => e.type === 'wound').length, 0);
});

test('Веда шьёт раны за серебро, кровать их не лечит, смерть снимает', () => {
  const p = Sortie.newProfile(), price = Sortie.careParams().mendPrice;
  p.hurt = { arms: 1, legs: 1 };
  assert.equal(Sortie.hurtWords(p), 'рука, нога');
  assert.equal(Sortie.mendPrice(p), 2 * price);
  assert.equal(Sortie.canMend(p).ok, false, 'без денег');
  rich(p, 100);
  const night = Sortie.sleep(p);
  assert.ok(night.ok);
  assert.equal(Sortie.hurtZones(p).length, 2, 'кровать раны не шьёт');
  const r = Sortie.mend(p);
  same([r.ok, r.price, Sortie.hurtZones(p).length], [true, 2 * price, 0]);
  assert.equal(Sortie.canMend(p).reason, 'ран нет');
  p.hurt = { head: 1 };
  Sortie.die(p, Sortie.begin(p, 1));
  assert.equal(Sortie.hurtZones(p).length, 0, 'Печать возвращает целым');
});

test('еда у Кармы: +HP сверх полного на один следующий спуск; второй раз до спуска не накормит', () => {
  const p = Sortie.newProfile(), C = Sortie.careParams(), max = Sortie.params().heroHp;
  assert.equal(Sortie.canEat(p).ok, false, 'без денег');
  rich(p, 20);
  const e = Sortie.eat(p);
  same([e.ok, e.hp, p.fed], [true, C.foodHp, C.foodHp]);
  assert.equal(Sortie.canEat(p).ok, false, 'сыт');
  const so = Sortie.begin(p, 1);
  same([so.hp, so.hpMax, p.fed], [max + C.foodHp, max + C.foodHp, 0]);
  // the fight takes his sortie's maximum
  const s = Brawl.start('shnyr', { hero: { hp: so.hp, hpMax: so.hpMax }, hands: ['iron_sword', 'fist'] });
  same([s.hero.hp, s.hero.hpMax], [max + C.foodHp, max + C.foodHp]);
  // home: what is over full is gone; the next sortie is plain again
  Sortie.home(p, so);
  assert.equal(Sortie.hpOf(p), max);
  same([Sortie.begin(p, 1).hpMax], [max]);
  assert.ok(Sortie.canEat(p).ok, 'можно снова');
});
