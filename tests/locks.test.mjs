// Locks.js (2026-11-26, list 16): every key lies where the hero gets to without its own lock, the locked door shuts
// in nothing the way on needs, and a pick's dice do not change on a reload.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadScripts } from './browser-scripts.mjs';

const g = loadScripts(['js/Constants.js', 'js/Levels.js', 'js/LevelsTier1.js', 'js/LevelsDeep.js', 'js/Storeys.js', 'js/LevelsTier1Low.js', 'js/LevelEditsData.js', 'js/LevelEdits.js', 'js/Explore.js', 'js/ItemsData.js', 'js/BrawlData.js', 'js/Inventory.js', 'js/Brawl.js', 'js/Sortie.js', 'js/Fires.js', 'js/Traps.js', 'js/Devices.js', 'js/Locks.js']);
const Locks = g.get('Locks'), Devices = g.get('Devices'), Fires = g.get('Fires'), Traps = g.get('Traps'), Sortie = g.get('Sortie'), Explore = g.get('Explore'), Inv = g.get('Inventory'), T = g.get('LEVEL_TIERS');
const make = (tier, v, moon = 1) => {
  const p = Object.assign(Sortie.newProfile(), { moon }), level = Locks.lay(p, Devices.lay(p, Fires.light(p, T[tier][v], tier)), tier), world = Explore.build(level);
  return { p, level, world, s: Explore.start(world, level) };
};
const all = (fn) => { for (const tier of [1, 2, 3, 4, 5]) for (const v of ['A', 'B']) for (const moon of [1, 2, 3, 7]) fn(tier, v, moon); };

test('на каждом ярусе одна запертая дверь в тупик или отвод, за ней нет ничего нужного для пути; ключи 2..3, каждый достать без своего замка', () => all((tier, v, moon) => {
  const { level, world } = make(tier, v, moon), at = tier + v + ' Луна ' + moon;
  const doors = level.locks.filter(L => L.kind === 'door');
  // 4A: its only side room is the Echo's; V: every spur leads to the Door. They have no locked door.
  assert.equal(doors.length, ['4A', '5A', '5B'].includes(tier + v) ? 0 : 1, at + ': запертая дверь');
  const behind = new Set(doors.length ? doors[0].behind : []), r = doors.length ? world.rooms[doors[0].room] : null;
  assert.ok(!doors.length || (behind.size > 0 && behind.size <= 40), at + ': за дверью ' + behind.size + ' клеток');
  const inside = (x) => x && behind.has(x.i + ',' + x.j);
  if (doors.length) assert.ok(level.loot.some(l => l.source === 't' + tier + '_locked_room' && inside(l)), at + ': за дверью сундук');
  for (const x of [...world.gates.flatMap(q => [q.lever, ...(q.levers || [])]), ...(level.notes || []), level.shrine, level.altar, ...(level.fires || [])]) assert.ok(!inside(x), at + ': за дверью ' + JSON.stringify(x));
  assert.ok(!r || (!['exit', 'up', 'stairs', 'door'].includes(r.kind) && !r.boss), at);
  // every floor still leads to the entrance once the hero is through (the door counts open there)
  const floor = world.rows.join('').split('').filter(c => '.,:;=/'.includes(c)).length;
  assert.equal(Object.keys(Explore.reachableAll(world, Object.fromEntries(world.gates.map(q => [q.id, !!q.open])))).length, floor, at);
  const keyed = level.locks.filter(L => L.key);
  assert.ok(keyed.length >= 2 && keyed.length <= 3, at + ': ключей ' + keyed.length);
  const reach = Explore.reachableAll(world, Object.fromEntries(world.gates.map(q => [q.id, !!q.open])));
  for (const L of keyed) {
    if (L.key.at === 'cache') {
      const c = level.caches.find(x => x.id === L.key.id);
      assert.ok(c && reach[c.i + ',' + c.j] && !inside(c), at + ': тайник ' + L.id);
    } else {
      const pt = world.patrols.find(x => x.id === L.key.id), cell = pt.route[pt.start || 0];
      assert.ok(reach[cell[0] + ',' + cell[1]] && !behind.has(cell[0] + ',' + cell[1]), at + ': ключ у ' + pt.id);
    }
  }
  assert.ok(!doors.length || keyed[0].kind === 'door', at + ': первый ключ от двери');
  const traps = Traps.of(Sortie.newProfile(), level, tier);
  for (const c of level.caches) assert.ok(!traps.some(t => t.i === c.i && t.j === c.j), at + ': ловушка на тайнике');
}));

test('запертая дверь: не открыть, Тень не пройдёт; ключ открывает тихо и уходит из мешка', () => {
  const { p, level, world, s } = make(1, 'A');
  world.locked = (id) => Traps.state(p, id) !== 'off';
  const L = level.locks.find(x => x.kind === 'door'), a = world.archAt[L.arch];
  Object.assign(s, { i: a.ci, j: a.cj, facing: Explore.DIRS.findIndex(([dx, dy]) => a.ci + dx === a.i && a.cj + dy === a.j) });
  assert.equal(Explore.doorAhead(world, s).id, a.id);
  assert.equal(Explore.openDoor(world, s).length, 0, 'заперто');
  assert.equal(Explore.passable(world, s, a.ci, a.cj, a.i, a.j, { doors: true }), false, 'Тень без ключа');
  assert.equal(Locks.open(p, L).reason, 'заперто: нужен ключ или отмычка');
  Inv.add(p, 'key', Locks.keyData(L));
  const r = Locks.open(p, L);
  assert.deepEqual([r.ok, r.how, r.heard], [true, 'key', 0]);
  assert.ok(!p.bag.some(x => x.id === 'key'), 'ключ остался в замке');
  assert.ok(Explore.openDoor(world, s).length > 0, 'теперь открывается');
});

test('отмычка: бросок тот же после перезагрузки; промах шумит и может сломать; сундук, открытый раньше, не заперт', () => {
  const { p, level } = make(2, 'B', 4), L = level.locks.find(x => x.kind === 'chest');
  let ok = 0, broke = 0;
  for (let k = 0; k < 40 && !ok; k++) {
    if (!Locks.pick(p)) Inv.add(p, 'lockpick');
    const copy = JSON.parse(JSON.stringify(p)), a = Locks.open(p, L), b = Locks.open(copy, L);
    assert.deepEqual([a.roll, a.ok, a.broke], [b.roll, b.ok, b.broke], 'тот же бросок');
    if (a.ok) ok++; else { assert.equal(a.heard, Locks.params().heard); if (a.broke) broke++; }
  }
  assert.equal(ok, 1, 'рано или поздно открыл');
  assert.ok(Locks.isOpen(p, L));
  const l = { source: 'chest_x', look: 'chest' };
  assert.equal(Locks.chestLocked(p, level, l), true);
  p.containers.chest_x = { items: [] };
  assert.equal(Locks.chestLocked(p, level, l), false, 'открыт в старом сохранении');
  assert.equal(Locks.chestLocked(p, level, { source: 'body_A', look: 'body' }), false, 'тела не заперты');
  assert.ok(Locks.chance(L) > 0.3 && Locks.chance(L) < 0.8, 'шанс ' + Locks.chance(L));
  Sortie.newMoon(p);
  Inv.add(p, 'key', Locks.keyData(L));
  Sortie.newMoon(p);
  assert.ok(!p.bag.some(x => x.id === 'key'), 'с новой Луной ключи пропадают');
});
