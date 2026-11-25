// Storeys.js — floors over floors. A wrong link silently traps the hero under a stair, a jump counted as a way
// back would let a level with no way out pass.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadScripts } from './browser-scripts.mjs';

const h = loadScripts(['js/Constants.js', 'js/Storeys.js', 'js/LevelsShaft.js', 'js/Explore.js']);
const Storeys = h.get('Storeys'), Explore = h.get('Explore'), level = h.get('LEVEL_SHAFT');
const go = (world, s, moves) => {
  for (const m of moves) {
    if (m === 'L') Explore.turn(s, -1);
    else if (m === 'R') Explore.turn(s, 1);
    else if (m === 'O') Explore.openDoor(world, s);
    else { const e = Explore.step(world, s, m === 'B')[0]; assert.equal(e.type, 'step', 'шаг ' + m + ' из ' + s.i + ',' + s.j + ': ' + e.reason); }
  }
};
const quiet = () => { const w = Explore.build(level), s = Explore.start(w, level); for (const p of w.patrols) s.defeated[p.id] = true; return { w, s }; };

test('колодец: этажи, ступени, скобы и прыжок записаны верно', () => {
  assert.deepEqual([...Storeys.check(level)], []);
  assert.equal(Storeys.count(level), 3);
  const broken = Object.assign({}, level, { ways: [{ kind: 'stair', i: 7, j: 5, dir: 1, ni: 9, nj: 18 }, { kind: 'drop', i: 9, j: 7, dir: 3, ni: 8, nj: 20 }] });
  assert.ok(Storeys.check(broken).length >= 3, 'ошибки видны');
});

test('колодец: со входа доходят все клетки и рычаги без прыжка; комнаты и враги на полу', () => {
  const w = Explore.build(level), gates = Object.fromEntries(w.gates.map(g => [g.id, false]));
  let floor = 0;
  for (let j = 0; j < w.h; j++) for (let i = 0; i < w.w; i++) if (Explore.isFloor(w, i, j)) floor++;
  assert.equal(Object.keys(Explore.reachableAll(w, gates)).length, floor);
  const shut = Explore.reachable(w, gates);
  assert.ok(!shut['7,11'], 'затопленная камера закрыта, пока вода стоит');
  assert.ok(shut['12,20'], 'за решётку можно попасть по скобам');
  for (const d of level.dummies.concat(level.loot)) assert.ok(Explore.isFloor(w, d.i, d.j), d.room || d.source);
  for (const p of w.patrols) for (const [i, j] of p.route) assert.ok(Explore.isFloor(w, i, j), p.id);
  assert.ok(w.patrols.find(p => p.id === 'mid').route.some(([i]) => i === 7), 'обход идёт по мостику');
});

test('ступени: вниз и обратно шагом, лицом вперёд и спиной; высота посередине пандуса', () => {
  const { w, s } = quiet();
  // the top gallery: south, west, south to the landing, then east down the stair
  go(w, s, ['F', 'F', 'F', 'F', 'R', 'F', 'F', 'L', 'F', 'F', 'F', 'F']);
  assert.deepEqual([s.i, s.j], [5, 35]);
  go(w, s, ['L', 'F']);
  assert.deepEqual([s.i, s.j], [6, 22], 'на ступенях');
  assert.equal(Storeys.floorY(level, s.i, s.j), 480 * 1.5);
  go(w, s, ['F']);
  assert.deepEqual([s.i, s.j], [7, 22], 'внизу');
  assert.equal(Storeys.floorY(level, s.i, s.j), 480);
  go(w, s, ['B', 'B']);
  assert.deepEqual([s.i, s.j], [5, 35], 'спиной вверх по ступеням');
  // the way down both stairs by the autopath, over the inked cells only
  for (let j = 0; j < w.h; j++) for (let i = 0; i < w.w; i++) if (Explore.isFloor(w, i, j)) s.inked[Explore.key(i, j)] = true;
  const path = Explore.route(w, s, 9, 9);
  assert.ok(path && path.some(([i, j]) => i === 8 && j === 5), 'путь на дно идёт по нижним ступеням');
  let [i, j] = [s.i, s.j];
  for (const [ni, nj] of path) { assert.ok(Explore.dirTo(i, j, ni, nj, w) >= 0, i + ',' + j + ' и ' + ni + ',' + nj); [i, j] = [ni, nj]; }
});

test('прыжок: только вперёд и вниз, с ценой; враг по скобам не лезет и не прыгает', () => {
  const { w, s } = quiet();
  Object.assign(s, { i: 9, j: 33, facing: 3 });
  const ev = Explore.step(w, s, false);
  assert.deepEqual([s.i, s.j, ev[0].way, ev[0].hurt], [8, 20, 'drop', 4]);
  Object.assign(s, { facing: 1 });
  assert.equal(Explore.canStep(w, s, false).ok, true, 'с мостика на галерею');
  Object.assign(s, { i: 9, j: 33, facing: 1 });
  assert.equal(Explore.canStep(w, s, true).ok, false, 'спиной в пропасть не шагают');
  Object.assign(s, { i: 9, j: 32, facing: 3 });
  assert.equal(Explore.canStep(w, s, false).reason, 'обрыв');
  const foe = { id: 'x', kind: 'shnyr', route: [[13, 20]] };
  s.gates.grate = false;
  assert.equal(Explore.pathTo(w, s, 13, 20, 13, 33, 60, foe), null, 'за решёткой враг заперт: скобы не для него');
  assert.equal(Explore.pathTo(w, s, 13, 20, 13, 33, 60).length, 1, 'герой поднимается');
  Object.assign(s, { i: 13, j: 20, facing: 1 });
  assert.equal(Explore.step(w, s, false)[0].way, 'ladder');
  assert.deepEqual([s.i, s.j, s.facing], [13, 33, 1]);
});

test('заслонка: колесо наверху спускает воду внизу, проход открыт до конца Луны', () => {
  const { w, s } = quiet();
  Object.assign(s, { i: 7, j: 9, facing: 2 });
  assert.equal(Explore.canStep(w, s, false).reason, 'заслонка держит воду');
  assert.equal(Explore.canPull(w, s, 'sluice').ok, false);
  Object.assign(s, { i: 1, j: 33 });
  assert.equal(Explore.pull(w, s, 'sluice')[0].kind, 'sluice');
  Object.assign(s, { i: 7, j: 9 });
  assert.equal(Explore.canStep(w, s, false).ok, true);
});
