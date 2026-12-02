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

// The lower drains under tier 1 (LevelsTier1Low.js): the tier above keeps its cells (the hand edits hold on to
// them), both layouts get the same floor below, all of it reached without the jump.
test('нижние стоки: верх на месте, всё внизу достижимо без прыжка в обеих планировках, имена и тайники свои', () => {
  const g = loadScripts(['js/Constants.js', 'js/Levels.js', 'js/LevelsTier1.js', 'js/LevelsDeep.js', 'js/Storeys.js', 'js/LevelsTier1Low.js', 'js/Explore.js', 'js/Inventory.js', 'js/ItemsData.js', 'js/Sortie.js', 'js/Trade.js']);
  // (the edits apart: LevelEdits lays them over the registry as it loads)
  const e = loadScripts(['js/Storeys.js', 'js/LevelEditsData.js', 'js/LevelEdits.js']);
  const St = g.get('Storeys'), Ex = g.get('Explore'), Ed = e.get('LevelEdits'), T = g.get('LEVEL_TIERS'), SRC = g.get('SORTIE_SOURCES'), EDITS = e.get('LEVEL_EDITS');
  const kinds = new Set(g.get('ITEM_DB').containers.map(c => c.id));
  for (const [v, name] of [['A', 'LEVEL_TIER1_A'], ['B', 'LEVEL_TIER1_B']]) {
    const base = g.get(name), l = T[1][v];
    assert.deepEqual([...St.check(l)], [], v);
    // above: the same cells but two, the same rooms, every prop that stays keeps its key
    const changed = [];
    base.map.forEach((row, j) => [...row].forEach((c, i) => { if (l.map[j][i] !== c) changed.push(i + ',' + j); }));
    assert.deepEqual(changed, ['26,16', '23,18']);
    // (the cave-in of the gravediggers' stair is added: top.props)
    const added = g.get('LEVEL_TIER1_LOW').top.props;
    const was = new Set(Ed.keysOf(base.props, Ed.key)), now = Ed.keysOf(l.props.filter(p => p.j < base.map.length && !added.includes(p)), Ed.key);
    assert.ok([...now].every(k => was.has(k)), v + ': ключи предметов прежние');
    const edits = EDITS[1];
    for (const k of Object.keys(edits.mod).concat(edits.del)) if (was.has(k)) assert.ok([...now].includes(k), v + ': правка автора нашла свой предмет ' + k);
    const w = Ex.build(l), gates = Object.fromEntries(w.gates.map(x => [x.id, !!x.open]));
    let floor = 0;
    for (let j = 0; j < w.h; j++) for (let i = 0; i < w.w; i++) if (Ex.isFloor(w, i, j)) floor++;
    for (const flip of [false, true]) {
      const open = Object.assign({}, gates);
      if (flip) for (const id of l.shift.pair) open[id] = !open[id];
      assert.equal(Object.keys(Ex.reachableAll(w, open)).length, floor, v + ': дойти можно всюду');
    }
    assert.deepEqual([...Ed.check(Ed.apply(l, EDITS[1]))], [], v + ': с правками автора всё достижимо');
    for (const x of l.loot) assert.ok(SRC[x.source] && Ex.isFloor(w, x.i, x.j), x.source);
    for (const x of l.spots) assert.ok(kinds.has(x.type) && Ex.isFloor(w, x.i, x.j), x.source);
    assert.equal(l.spots.filter(x => x.sure).length, w.gates.filter(x => x.kind === 'grate').length);
    for (const p of l.props) assert.ok(Ed.isFloor(l, p.i, p.j) || ['beam', 'timber_arch', 'skyhole', 'vines', 'lantern_hang', 'post'].includes(p.t), p.t + ' ' + p.i + ',' + p.j);
    for (const d of l.doorsAt.concat(l.secretAt)) assert.ok(w.arches.some(a => a.i + ',' + a.j + '>' + a.ci + ',' + a.cj === d), 'дверь на арке ' + d);
    for (const p of w.patrols) { assert.ok(p.route.length > 1 || p.guard, p.id); for (const [i, j] of p.route) assert.ok(Ex.isFloor(w, i, j), p.id); }
    // the barred door opens from the west side only
    const s = Ex.start(w, l);
    for (const p of w.patrols) s.defeated[p.id] = true;
    Object.assign(s, { i: 22, j: 48, facing: 3 });
    assert.equal(Ex.canStep(w, s, false).reason, 'дверь на засове с той стороны');
    assert.equal(Ex.canPull(w, s, 't1lowB').ok, false);
    Object.assign(s, { i: 21, j: 48 });
    Ex.pull(w, s, 't1lowB');
    Object.assign(s, { i: 22, j: 48 });
    assert.equal(Ex.canStep(w, s, false).ok, true);
  }
  const ids = Object.values(T).flatMap(x => x.A.rooms.map(r => r.id));
  assert.equal(new Set(ids).size, ids.length, 'имена комнат не совпадают');
});

// 2026-12-02 (the author's list 4) the pit under the pool, a floor under the lower drains: shut while the water
// stands (the wheel of the pump room lets it out), in by the jump or the rungs, back up by the rungs; nobody
// else goes there; the hatch to tier 2 is in it.
test('яма под бассейном: третий этаж, вода держит прыжок и скобы, после колеса вниз и обратно по скобам', () => {
  const g = loadScripts(['js/Constants.js', 'js/Levels.js', 'js/LevelsTier1.js', 'js/LevelsDeep.js', 'js/Storeys.js', 'js/LevelsTier1Low.js', 'js/Explore.js']);
  const St = g.get('Storeys'), Ex = g.get('Explore'), T = g.get('LEVEL_TIERS');
  for (const v of ['A', 'B']) {
    const l = T[1][v], rows = l.storeys.rows, w = Ex.build(l), at = (i, j, f) => [i, j + f * rows];
    assert.equal(St.count(l), 3, v);
    assert.equal(St.elevation(l, 2), -2 * l.storeys.height, v + ': яма глубиной в этаж под нижними стоками');
    const qw = w.rooms.QW, hatch = [qw.i + qw.hatch[0], qw.j + qw.hatch[1]];
    assert.ok(Ex.isFloor(w, ...hatch) && w.roomAt[hatch[1]][hatch[0]] === 'QW', v + ': люк на полу ямы');
    assert.equal(St.layer(l, hatch[1]), 2);
    const pit = [];
    for (let j = 2 * rows; j < 3 * rows; j++) for (let i = 0; i < w.w; i++) if (Ex.isFloor(w, i, j)) pit.push(i + ',' + j);
    // the cells of the water are the pit's
    assert.deepEqual([...l.pool.cells.map(c => c.join(',')).filter(k => !pit.includes(k))], []);
    // while the water stands the pit is out of reach; with the levers pulled, all of it
    const shut = Ex.reachable(w, { t1lowS: false }), all = Ex.reachableAll(w, {});
    assert.ok(pit.every(k => !shut[k]), v + ': пока вода стоит, в яму не попасть');
    assert.ok(pit.every(k => all[k]), v + ': после колеса яма вся достижима');
    // the jump over the broken parapet: shut by the water, then 4 HP, one way
    const s = Ex.start(w, l);
    for (const p of w.patrols) s.defeated[p.id] = true;
    Object.assign(s, { i: 27, j: at(27, 14, 1)[1], facing: 2 });
    assert.equal(Ex.canStep(w, s, false).reason, 'внизу вода, её держит заслонка');
    s.gates.t1lowS = true;
    const jump = Ex.canStep(w, s, false);
    assert.ok(jump.ok && jump.link.kind === 'drop' && jump.link.hurt === 4, v + ': прыжок в яму');
    assert.deepEqual([jump.ni, jump.nj], at(27, 15, 2));
    // the rungs: from the hatch in the walk down to the alcove and back up; a walker does not climb them
    Object.assign(s, { i: 24, j: at(24, 15, 1)[1], facing: 3 });
    const down = Ex.canStep(w, s, false);
    assert.ok(down.ok && down.link.kind === 'ladder' && !down.link.up, v + ': скобы вниз');
    Object.assign(s, { i: 24, j: at(24, 15, 2)[1], facing: 3 });
    const up = Ex.canStep(w, s, false);
    assert.ok(up.ok && up.link.kind === 'ladder' && up.link.up, v + ': скобы наверх');
    assert.deepEqual([up.ni, up.nj], at(24, 15, 1));
    s.gates.t1lowS = false;
    assert.equal(Ex.canStep(w, s, false).ok, false, v + ': вода вернулась, скобы под водой');
    assert.ok(!Ex.near(w, ...at(24, 15, 2), true).some(([i, j]) => j < 2 * rows), v + ': враг по скобам не лезет');
    for (const p of w.patrols) for (const [i, j] of p.route) assert.ok(St.layer(l, j) < 2, p.id + ': в яме никто не ходит');
  }
});
