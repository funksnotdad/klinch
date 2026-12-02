// Relief of tier 1 (2026-12-02): steps up and down, ledges, the channel by the wall. A wrong edge silently traps the
// hero on a platform or behind the water, or lets a walker climb where the hero cannot.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadScripts } from './browser-scripts.mjs';

const g = loadScripts(['js/Constants.js', 'js/Levels.js', 'js/LevelsTier1.js', 'js/LevelsDeep.js', 'js/Storeys.js', 'js/LevelsTier1Low.js', 'js/Explore.js']);
const [Explore, Storeys, T] = ['Explore', 'Storeys', 'LEVEL_TIERS'].map(n => g.get(n));
const at = (world, level, i, j, facing) => Object.assign(Explore.start(world, level), { i, j, facing });

test('ступени ведут вверх и вниз, с уступа только спрыгнуть, канал без мостика не перейти', () => {
  for (const v of ['A', 'B']) {
    const level = T[1][v], world = Explore.build(level);
    const s = (i, j, f) => { const x = at(world, level, i, j, f); for (const p of world.patrols) x.defeated[p.id] = true; return x; };
    // the slope chamber's tunnel up to the gravediggers' stair: steps
    assert.ok(Explore.canStep(world, s(17, 10, 0), false).ok, v + ': по ступеням вверх');
    assert.ok(Explore.canStep(world, s(17, 9, 2), false).ok, v + ': по ступеням вниз');
    // a platform in the first ravine: up only by its steps, down anywhere (a jump)
    assert.equal(Explore.canStep(world, s(37, 11, 1), false).reason, 'уступ, ступени в другом месте', v);
    assert.ok(Explore.canStep(world, s(37, 12, 1), false).ok, v + ': ступени к площадке');
    const down = s(38, 11, 3), ev = Explore.step(world, down, false);
    assert.equal(ev[0].type, 'step', v);
    assert.equal(ev[0].ledge, true, v + ': прыжок с уступа');
    // the ring's channel: no bridge to the west spoke, a bridge to the north one
    assert.equal(Explore.canStep(world, s(22, 16, 3), false).reason, 'канал, мостика тут нет', v);
    assert.equal(Explore.canStep(world, s(21, 16, 1), false).reason, 'канал, мостика тут нет', v);
    assert.ok(Explore.canStep(world, s(26, 12, 2), false).ok, v + ': мостик');
    // heights: the floor's own and the step's
    assert.equal(Storeys.floorY(level, 17, 9), 120);
    assert.equal(Storeys.floorY(level, 25, 23), -60);
    assert.equal(Storeys.edgeShape(level, 17, 9, 17, 10), 'treads');
    assert.equal(Storeys.edgeShape(level, 38, 11, 37, 11), 'ledge');
    // the walkers keep to ways there and back: Тибо's ring is flat, every round goes both ways
    for (const p of world.patrols) for (let k = 1; k < p.route.length; k++) {
      const [a, b] = [p.route[k - 1], p.route[k]];
      if (Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) === 1) assert.ok(Explore.twoWay(world, a[0], a[1], b[0], b[1]), v + ': ' + p.id + ' ' + a + ' ' + b);
    }
    for (const [i, j] of level.ring) assert.equal(Storeys.rise(level, i, j), 0);
  }
});

test('шаг по ступеням и прыжок: высота у края, а не посреди клетки', () => {
  const up = (t) => Storeys.alongEdge(0, 120, 'treads', t, 800), down = (t) => Storeys.alongEdge(120, 0, 'ledge', t, 800);
  assert.equal(up(0.2), 0);
  assert.equal(up(0.5), 120);
  assert.ok(up(0.4) > 0 && up(0.4) < 120);
  assert.equal(down(0.45), 120);
  assert.equal(down(0.7), 0);
  assert.equal(Storeys.alongEdge(0, 0, 'flat', 0.5, 800), 0);
});
