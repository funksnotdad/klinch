// Traps.js and the far levers (2026-11-25): a trap that nobody can see or go round, a floor that cuts the tier in two,
// a chest behind a grate whose lever is behind the same grate break a sortie silently.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadScripts } from './browser-scripts.mjs';

const g = loadScripts(['js/Constants.js', 'js/Levels.js', 'js/LevelsTier1.js', 'js/LevelsDeep.js', 'js/Storeys.js', 'js/LevelsTier1Low.js', 'js/Explore.js', 'js/ItemsData.js', 'js/BrawlData.js', 'js/Inventory.js', 'js/Brawl.js', 'js/Sortie.js', 'js/Trade.js', 'js/Fires.js', 'js/Traps.js']);
const Traps = g.get('Traps'), Sortie = g.get('Sortie'), Explore = g.get('Explore'), Fires = g.get('Fires'), T = g.get('LEVEL_TIERS'), TIERS = g.get('TRAP_TIERS');
const same = (a, b, m) => assert.deepEqual(JSON.parse(JSON.stringify(a)), b, m);
const start = (tier, v, moon) => {
  const p = Object.assign(Sortie.newProfile(), { moon }), level = Traps.lay(p, Fires.light(p, T[tier][v], tier), tier), world = Explore.build(level);
  return { p, level, world, s: Explore.start(world, level) };
};
const gates = (w) => Object.fromEntries(w.gates.map(x => [x.id, !!x.open]));

test('ловушки: сколько положено ярусу, на свету, не у входа и не вплотную, шнур только в прямом ходе со стенами', () => {
  for (const tier of [1, 2, 3, 4, 5]) for (const v of ['A', 'B']) for (let moon = 1; moon <= 8; moon++) {
    const { level, world } = start(tier, v, moon), list = level.traps, at = tier + v + ' Луна ' + moon;
    assert.ok(list.length >= TIERS[tier].n - 4 && list.length <= TIERS[tier].n, at + ': ' + list.length);
    const taken = Traps.taken(level, world);
    for (const t of list) {
      assert.ok(Explore.isFloor(world, t.i, t.j) && !taken.has(t.i + ',' + t.j), at + ' ' + t.id);
      assert.ok(Math.abs(t.i - level.start.i) + Math.abs(t.j - level.start.j) > 2, at + ': у входа');
      for (const u of list) if (u !== t) assert.ok(Math.abs(t.i - u.i) + Math.abs(t.j - u.j) >= 4, at + ': рядом');
      if (t.kind === 'bolt' || t.kind === 'bell') assert.ok(t.axis && Traps.way(world, t.i, t.j).n === 2, at + ': шнуру нужны стены');
      assert.equal(t.kind === 'rot', t.nj != null);
      if (t.kind === 'rot') assert.equal(tier, 1);
    }
    if (tier === 1) assert.equal(list.filter(t => t.kind === 'rot').length, 1, at);
    same(Traps.of(start(tier, v, moon).p, level, tier), JSON.parse(JSON.stringify(list)), 'та же Луна, те же ловушки');
  }
});

test('ловушка бьёт броском против КД места; сделана, и больше её нет; новая Луна кладёт новые', () => {
  const { p, level } = start(3, 'A', 1), t = level.traps.find(x => x.kind === 'spikes');
  assert.equal(Traps.at(p, level.traps, t.i, t.j), t);
  const q = JSON.parse(JSON.stringify(p)), soft = Traps.spring(p, t, 3, () => 1), hard = Traps.spring(q, t, 3, () => 99);
  assert.ok(soft.hit && soft.dmg >= 3 && soft.dmg <= 18 && soft.place === 'legs', JSON.stringify(soft));
  assert.equal(hard.roll.nat, soft.roll.nat, 'кости Луны: перезапуск не перебросит');
  assert.equal(hard.hit, hard.roll.nat === 20);
  assert.equal(Traps.at(p, level.traps, t.i, t.j), null);
  Sortie.newMoon(p);
  same(p.traps, {});
  let dmg = 0;
  for (let k = 0; k < 300; k++) dmg += Traps.spring({ moon: k }, { id: 'x', kind: 'bolt' }, 1, () => 1).dmg;
  assert.ok(dmg / 300 > 4.4 && dmg / 300 < 6.2, 'болт первого яруса в среднем ' + (dmg / 300).toFixed(1));
});

test('снять можно с соседней клетки лицом к ней; потом по ней ходят', () => {
  const { p, level, world, s } = start(1, 'A', 3), t = level.traps.find(x => x.kind === 'bolt');
  const dir = t.axis === 'x' ? 1 : 2, [dx, dy] = Explore.DIRS[dir];
  Object.assign(s, { i: t.i - dx, j: t.j - dy, facing: dir });
  const can = () => Traps.canDisarm(p, level.traps, world, s, t.id);
  assert.ok(can().ok);
  s.facing = (dir + 2) % 4;
  assert.equal(can().reason, 'далеко, подойдите вплотную и станьте лицом');
  s.facing = dir;
  Traps.disarm(p, t);
  assert.ok(!can().ok && !Traps.at(p, level.traps, t.i, t.j) && Explore.canStep(world, s, false).ok);
});

test('колокольчик: Чутьё +1, ближние идут на звук, дальние и Тень нет', () => {
  const { world, s } = start(1, 'A', 1), pt = world.patrols.find(x => s.patrols[x.id]), ps = s.patrols[pt.id];
  const beside = Explore.near(world, ps.i, ps.j, true).find(([i, j]) => Explore.isFloor(world, i, j));
  Object.assign(s, { i: beside[0], j: beside[1] });
  const ev = Explore.ring(world, s, 10);
  assert.equal(s.pressure, 1);
  assert.equal(ps.mode, 'chase');
  const near = ev.filter(e => e.type === 'chase').map(e => e.id);
  for (const x of world.patrols) {
    const path = Explore.pathTo(world, s, s.patrols[x.id].i, s.patrols[x.id].j, s.i, s.j, 10, x);
    assert.equal(near.includes(x.id), !!(path && path.length) && !s.patrols[x.id].flee, x.id);
  }
});

test('гнилой пол: провал не режет ярус, вниз ведёт с любой стороны, снизу есть выход', () => {
  for (const v of ['A', 'B']) for (let moon = 1; moon <= 6; moon++) {
    const { level, world } = start(1, v, moon), t = level.traps.find(x => x.kind === 'rot'), before = Object.keys(Explore.reachableAll(world, gates(world))).length;
    assert.ok(Explore.reachable(world, gates(world))[t.i + ',' + t.nj], v + moon + ': внизу не тупик');
    Traps.collapse(world, t);
    assert.ok(!Explore.isFloor(world, t.i, t.j) && T[1][v].map[t.j][t.i] !== 'o', 'исходный уровень не тронут');
    assert.equal(Object.keys(Explore.reachableAll(world, gates(world))).length, before - 1);
    const s = Explore.start(world, level), dir = [0, 1, 2, 3].find(d => Explore.isFloor(world, t.i - Explore.DIRS[d][0], t.j - Explore.DIRS[d][1]));
    Object.assign(s, { i: t.i - Explore.DIRS[dir][0], j: t.j - Explore.DIRS[dir][1], facing: dir });
    const ev = Explore.step(world, s, false);
    same([ev[0].way, s.i, s.j], ['drop', t.i, t.nj]);
  }
});

test('далёкие рычаги: за решёткой сундуки, рычаг по эту сторону и не рядом', () => {
  for (const v of ['A', 'B']) {
    const level = T[1][v], world = Explore.build(level), shut = Explore.reachable(world, gates(world));
    const far = world.gates.filter(x => x.far);
    assert.equal(far.length, 2, v);
    for (const x of far) {
      const behind = x.ni + ',' + x.nj;
      assert.ok(!shut[behind], v + ' ' + x.id + ': за решёткой');
      assert.ok(shut[x.lever.i + ',' + x.lever.j], v + ' ' + x.id + ': рычаг по эту сторону');
      assert.ok(Math.abs(x.lever.i - x.i) + Math.abs(x.lever.j - x.j) >= 12, v + ' ' + x.id + ': не рядом');
      assert.ok(level.spots.some(c => c.type === 'rich_chest' && !shut[c.i + ',' + c.j] && Math.abs(c.i - x.ni) <= 1 && c.j === x.nj), v + ' ' + x.id + ': есть за чем идти');
      const [dx, dy] = Explore.DIRS[x.lever.dir];
      assert.ok(!Explore.isFloor(world, x.lever.i + dx, x.lever.j + dy), 'рычаг в стене');
      const open = Object.assign(gates(world), { [x.id]: true });
      assert.ok(Explore.reachable(world, open)[behind]);
    }
  }
});

test('враг в погоне наступает на ловушку: рана ждёт боя, может убить, хозяина не убивает, дальний и Тень целы', () => {
  const { p, level, world, s } = start(1, 'A', 1), t = level.traps.find(x => x.kind === 'bolt');
  const run = (moon, o, d = 1, duel = null) => {
    const q = JSON.parse(JSON.stringify(Object.assign({}, p, { moon }))), ev = [], st = Object.assign({}, s, { defeated: {} });
    if (duel) q.duels.w = { foe: { hp: duel } };
    const r = Traps.snare(q, level, 1, world, st, Object.assign({ id: 'w', kind: 'shnyr' }, o), Object.assign({ i: t.i, j: t.j, mode: 'chase' }, o.ps), d, ev);
    return { q, r, ev, st };
  };
  let hits = 0, kills = 0;
  for (let m = 1; m <= 40; m++) {
    const a = run(m, {});
    assert.equal(a.q.traps[t.id], 'sprung');
    if (!a.r.hit) { assert.equal(a.r.dmg, 0); continue; }
    hits++;
    assert.equal(a.q.wounds.w, a.r.dmg);
    const b = run(m, {}, 1, 1);
    if (b.r.dead && b.q.defeated.w && b.st.defeated.w && !b.q.duels.w) kills++;
    assert.equal(run(m, { tether: 2 }, 1, 1).q.duels.w.foe.hp, 1, 'хозяин жив');
  }
  assert.ok(hits > 10 && kills === hits, hits + ' ' + kills);
  assert.equal(run(1, {}, 20).r, null);
  assert.equal(run(1, { ps: { flee: true } }).r, null);
});

test('погоня доходит до ловушки: ходок по ту сторону шнура, герой по эту', () => {
  const { p, level, world, s } = start(1, 'A', 3), t = level.traps.find(x => x.kind === 'bolt'), pt = world.patrols.find(x => s.patrols[x.id] && x.tether == null && x.kind !== 'rotter');
  const dir = t.axis === 'x' ? 1 : 2, [dx, dy] = Explore.DIRS[dir], ps = s.patrols[pt.id], ev = [];
  world.patrols = [pt];
  Object.assign(s, { i: t.i + dx, j: t.j + dy });
  Object.assign(ps, { i: t.i - dx, j: t.j - dy, facing: dir, mode: 'chase' });
  world.snare = (a, b, d, e) => Traps.snare(p, level, 1, world, s, a, b, d, e);
  Explore.patrolTurn(world, s, ev);
  assert.equal(ev.filter(e => e.type === 'snared').length, 1);
});

test('сундук-обманка: редкий, стук выдаёт, укус один раз', () => {
  const chests = Explore.build(T[1].A).loot.filter(l => l.look === 'chest');
  let n = 0, all = 0, bites = 0;
  for (let moon = 1; moon <= 60; moon++) for (const l of chests) {
    const p = Object.assign(Sortie.newProfile(), { moon });
    all++;
    if (!Traps.isMimic(p, l)) { assert.ok(!Traps.knock(p, l) && !Traps.bite(p, l, 1, () => 1)); continue; }
    n++;
    const q = JSON.parse(JSON.stringify(p));
    assert.ok(Traps.canKnock(p, l) && Traps.knock(p, l) && !Traps.canKnock(p, l) && !Traps.bite(p, l, 1, () => 1));
    const r = Traps.bite(q, l, 1, () => 1);
    if (r.hit) bites++;
    assert.ok(r.place === 'arms' && r.dmg <= 8 && !Traps.bite(q, l, 1, () => 1) && !Traps.canKnock(q, l));
  }
  assert.ok(n / all > 0.04 && n / all < 0.1 && bites > 0, n + ' из ' + all);
});
