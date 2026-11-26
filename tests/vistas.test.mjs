// Vistas.js and Shortcuts.js (2026-11-26, list 2, 3, 5): every tier has its landmark, two chests seen behind bars and
// reached the long way, crawls barred from the far side that save a walk and stay open till the new Moon; nothing of
// it shuts the hero off from what the other things of the tier (levers, locks, keys, traps) need.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadScripts } from './browser-scripts.mjs';

const g = loadScripts(['js/Constants.js', 'js/Levels.js', 'js/LevelsTier1.js', 'js/LevelsDeep.js', 'js/Storeys.js', 'js/LevelsTier1Low.js', 'js/LevelEditsData.js', 'js/LevelEdits.js', 'js/Explore.js', 'js/ItemsData.js', 'js/BrawlData.js', 'js/Inventory.js', 'js/Brawl.js', 'js/Sortie.js', 'js/Fires.js', 'js/Traps.js', 'js/Devices.js', 'js/Locks.js', 'js/Shortcuts.js', 'js/Vistas.js']);
const Vistas = g.get('Vistas'), Shortcuts = g.get('Shortcuts'), Locks = g.get('Locks'), Devices = g.get('Devices'), Fires = g.get('Fires'), Traps = g.get('Traps'), Sortie = g.get('Sortie'), Explore = g.get('Explore'), T = g.get('LEVEL_TIERS');
// the sortie's own chain (KlinchGame.sortieLevel)
const make = (tier, v, moon = 1) => {
  const p = Object.assign(Sortie.newProfile(), { moon });
  const dug = Vistas.lay(p, Shortcuts.lay(p, T[tier][v], tier), tier);
  const level = Traps.lay(p, Locks.lay(p, Devices.lay(p, Fires.light(p, dug, tier)), tier), tier), world = Explore.build(level);
  return { p, level, world, s: Explore.start(world, level) };
};
const all = (fn) => { for (const tier of [1, 2, 3, 4, 5]) for (const v of ['A', 'B']) fn(tier, v); };
const shut = (world) => Object.fromEntries(world.gates.map(q => [q.id, !!q.open && !q.lever]));
const floorCount = (world) => world.rows.join('').split('').filter(c => '.,:;=/'.includes(c)).length;

test('ориентир на каждом ярусе: зал из гида, достижим, виден из своих окон; окна не проходимы и прозрачны', () => all((tier, v) => {
  const { level, world } = make(tier, v), at = tier + v, L = level.landmark;
  assert.ok(L, at + ': нет ориентира');
  assert.ok(Vistas.LANDMARKS[tier].names.includes(world.rooms[L.room].name), at + ': ' + world.rooms[L.room].name);
  const hall = Vistas.cellsOf(world, world.rooms[L.room]), r0 = Explore.reachable(world, shut(world));
  assert.ok(hall.some(([i, j]) => r0[i + ',' + j]), at + ': зал ориентира не достижим');
  for (const w of level.windows) {
    for (const [i, j] of w.cells) assert.equal(world.rows[j][i], '!', at + ': окно ' + i + ',' + j);
    assert.ok(Explore.isFloor(world, w.i, w.j) && Explore.isFloor(world, w.ai, w.aj), at + ': концы окна на полу');
    assert.ok(Vistas.sightLine(world, w.ai, w.aj, w.i, w.j), at + ': сквозь окно не видно');
    const s = Object.assign(Explore.start(world, level), { i: w.ai, j: w.aj, facing: (w.dir + 2) % 4 });
    const can = Explore.canStep(world, s, false);
    assert.equal(can.ok, false, at + ': в окно можно войти');
    assert.match(can.reason, /решётка вмурована/);
  }
  // seen from within its hall and named on the room plate once seen, from a cell that hears it
  const s = Explore.start(world, level);
  Object.assign(s, { i: L.i, j: L.j, room: L.room });
  assert.ok(Vistas.sees(world, level, s));
  s.seen['vista:' + L.room] = true;
  assert.equal(JSON.stringify(Vistas.mark(level, s)), JSON.stringify({ i: L.i, j: L.j, text: L.name }));
  Object.assign(s, { room: '' });
  const near = Object.keys(Explore.reachable(world, shut(world))).map(k => k.split(',').map(Number)).find(([i, j]) => !world.roomAt[j][i] && Vistas.far(world, level, { i, j }) < 8);
  if (near) { Object.assign(s, { i: near[0], j: near[1] }); assert.match(Vistas.line(world, level, s), new RegExp('^' + L.name + ': ')); }
}));

test('сундук за решёткой: два на ярус, виден сквозь продух, дойти до него не меньше 15 клеток; он заперт как все', () => all((tier, v) => {
  const { p, level, world } = make(tier, v), at = tier + v, gl = level.glimpses;
  assert.equal(gl.length, 2, at + ': сундуков за решёткой ' + gl.length);
  const reach = Explore.reachable(world, shut(world));
  for (const x of gl) {
    const chest = level.loot.find(l => l.source === x.source);
    assert.ok(chest && chest.i === x.i && chest.j === x.j, at + ': сундук ' + x.source);
    assert.ok(reach[x.i + ',' + x.j] && reach[x.ai + ',' + x.aj], at + ': не достижим ' + x.source);
    assert.ok(Vistas.sightLine(world, x.ai, x.aj, x.i, x.j), at + ': не виден ' + x.source);
    assert.ok(Vistas.walk(world, shut(world), x.ai, x.aj, x.i, x.j) >= 15, at + ': близко ' + x.source);
    assert.equal(Locks.chestLocked(p, level, chest), true, at + ': не заперт');
  }
}));

test('лаз с засовом: с ближней стороны не пройти, засов с дальней; снятый, путь короче на 20 клеток и держится до новой Луны', () => all((tier, v) => {
  const { level, world } = make(tier, v), at = tier + v;
  assert.ok(level.shortcuts.length >= 1, at + ': нет короткого пути');
  for (const c of level.shortcuts) {
    const gt = world.gates.find(q => q.id === c.id), s = Explore.start(world, level), first = c.cells[0];
    assert.equal(gt.kind, 'bolt');
    assert.deepEqual([gt.lever.i, gt.lever.j], [...c.far], at + ': засов не с дальней стороны');
    // the near end: walk the crawl up to the bar, it does not give
    const dir = Explore.DIRS.findIndex(([dx, dy]) => c.near[0] + dx === first[0] && c.near[1] + dy === first[1]);
    Object.assign(s, { i: c.cells[c.cells.length - 1][0], j: c.cells[c.cells.length - 1][1], facing: dir });
    assert.equal(Explore.canStep(world, s, false).reason, 'дверь на засове с той стороны', at);
    assert.equal(Explore.canPull(world, s, c.id).ok, false, at + ': засов снят с ближней стороны');
    const before = Vistas.walk(world, s.gates, c.near[0], c.near[1], c.far[0], c.far[1]);
    Object.assign(s, { i: c.far[0], j: c.far[1] });
    assert.ok(Explore.canPull(world, s, c.id).ok, at + ': засов не снять с дальней стороны');
    Explore.pull(world, s, c.id);
    const after = Vistas.walk(world, s.gates, c.near[0], c.near[1], c.far[0], c.far[1]);
    assert.ok(before - after >= 20, at + ': выигрыш ' + (before - after));
    assert.ok(s.pulled[c.id], at + ': не записан до конца Луны');
  }
  // every floor cell still leads to the entrance once the hero is through
  assert.equal(Object.keys(Explore.reachableAll(world, Object.fromEntries(world.gates.map(q => [q.id, !!q.open])))).length, floorCount(world), at);
}));

test('первый ярус: лестница лежит внизу, снизу её ставят, сверху спуститься нельзя, пока не поставлена; новая Луна её убирает', () => {
  for (const v of ['A', 'B']) {
    const { p, level, world, s } = make(1, v), gt = world.gates.find(q => q.id === 't1lowL');
    assert.ok(gt && gt.kind === 'ladder', v);
    assert.equal(g.get('Storeys').check(level).join('; '), '', v);
    Object.assign(s, { i: gt.ni, j: gt.nj, facing: gt.lever.dir });        // on top, at the hatch
    assert.equal(Explore.canStep(world, s, false).reason, 'под люком нет лестницы', v);
    assert.equal(Explore.canPull(world, s, gt.id).ok, false, v + ': сверху не поставить');
    Object.assign(s, { i: gt.i, j: gt.j });
    assert.equal(Explore.canStep(world, s, false).reason, 'лестница лежит у стены, её надо поставить', v);
    Explore.pull(world, s, gt.id);
    const ev = Explore.step(world, s, false);
    assert.ok(ev.some(e => e.type === 'step' && e.way === 'ladder'), v + ': не поднялся');
    assert.deepEqual([s.i, s.j], [gt.ni, gt.nj], v);
    // the map of the Moon keeps it; the new Moon forgets the map
    p.maps[1] = { pulled: Object.assign({}, s.pulled) };
    Sortie.newMoon(p);
    assert.ok(!p.maps[1], v + ': карта Луны не забыта');
  }
});

test('новое ничего не запирает: всё нужное ключам, рычагам и тайникам достижимо, ловушки не на окнах и не в лазах', () => all((tier, v) => {
  const { level, world } = make(tier, v), at = tier + v;
  const reach = Explore.reachableAll(world, Object.fromEntries(world.gates.map(q => [q.id, !!q.open])));
  for (const c of level.caches) assert.ok(reach[c.i + ',' + c.j], at + ': тайник ' + c.id);
  for (const q of world.gates) if (q.lever) assert.ok(reach[q.lever.i + ',' + q.lever.j], at + ': рычаг ' + q.id);
  const dug = new Set(level.shortcuts.flatMap(c => c.cells.map(([i, j]) => i + ',' + j)));
  for (const t of level.traps || []) assert.ok(!dug.has(t.i + ',' + t.j), at + ': ловушка в лазе');
  assert.equal(level.locks.filter(L => L.kind === 'door').length, ['4A', '5A', '5B'].includes(at) ? 0 : 1, at + ': запертая дверь');
}));

test('раскладка одна для планировки во все Луны', () => {
  for (const moon of [1, 2, 5]) {
    const a = make(2, 'A', moon).level, b = make(2, 'A', 1).level;
    for (const k of ['map', 'glimpses', 'shortcuts', 'windows']) assert.equal(JSON.stringify(a[k]), JSON.stringify(b[k]), k);
  }
});
