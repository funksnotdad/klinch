// Explore.js — exploration on the grid (M03). A map typo or a wrong arch silently breaks the
// sortie: rooms that do not connect, an omen that lies, an autopath through the unknown.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadScripts } from './browser-scripts.mjs';

const load = () => {
  const s = loadScripts(['js/Constants.js', 'js/Levels.js', 'js/Explore.js']);
  const Explore = s.get('Explore'), level = s.get('LEVEL_EXPLORE');
  return { Explore, level, world: Explore.build(level) };
};
const walk = (Explore, world, s, moves) => {
  for (const m of moves) {
    if (m === 'L') Explore.turn(s, -1);
    else if (m === 'R') Explore.turn(s, 1);
    else if (m === 'O') Explore.openDoor(world, s);
    else assert.equal(Explore.step(world, s, m === 'B')[0].type, 'step', 'шаг ' + m + ' из ' + s.i + ',' + s.j);
  }
};

test('планировка A: каждая строка 20 клеток, граф комнат как в Материалы/04', () => {
  const { level, world } = load();
  for (const row of level.map) assert.equal(row.length, 20);
  const pairs = new Set(world.arches.map(a => [a.room, a.far].sort().join('–')));
  assert.deepEqual([...pairs].sort(), ['A–B', 'B–C', 'B–E', 'C–D', 'D–F', 'E–G', 'F–H', 'G–H']);
  assert.ok(world.arches.every(a => a.far), 'у каждой арки есть комната на том конце');
});

test('знамения: снаружи — эта комната, изнутри — комната за коридором; двери только где указаны', () => {
  const { Explore, world } = load();
  const bc = world.arches.find(a => a.room === 'B' && a.far === 'C');
  assert.deepEqual(Array.from(Explore.omenFace(world, bc, true)), ['fight'], 'из развилки к Гнильцу — Бой');
  assert.deepEqual(Array.from(Explore.omenFace(world, bc, false)), ['fork']);
  const fd = world.arches.find(a => a.room === 'F' && a.far === 'D');
  assert.deepEqual(Array.from(Explore.omenFace(world, fd, false)), ['fight', 'contract']);
  assert.equal(bc.door, false);
  assert.equal(world.arches.find(a => a.room === 'A').door, false);
  assert.equal(world.arches.find(a => a.room === 'C' && a.far === 'B').door, true);
  assert.equal(world.arches.find(a => a.room === 'C' && a.far === 'D').door, false, 'PT-07: не каждый проход за дверью');
  assert.equal(world.arches.filter(a => a.door).length, 4);
});

test('тушь: старт наносит весь вход A; коридор — по клетке; комната — целиком при входе', () => {
  const { Explore, level, world } = load();
  const s = Explore.start(world, level);
  assert.equal(Object.keys(s.inked).length, 4, 'вход A 2×2');
  walk(Explore, world, s, ['F', 'F', 'F']);           // A(6,17) → A(6,16) → (6,15) → (6,14)
  assert.equal(s.inked['6,13'], undefined, 'развилка ещё не видна');
  const ev = Explore.step(world, s);
  assert.ok(ev.some(e => e.type === 'enterRoom' && e.room === 'B' && e.first));
  assert.equal(Object.keys(s.inked).length, 4 + 2 + 9);
  assert.ok(world.arches.filter(a => a.room === 'B').every(a => s.seen[a.id]), 'арки развилки и их знамения видны с порога');
});

test('дверь: закрытая не пускает и не входит в маршрут; открытие — действие мира', () => {
  const { Explore, level, world } = load();
  const s = Explore.start(world, level);
  // A → B → corridor west to C: (5,12) → (4,12) → (3,12) → (3,11) → (3,10), facing north at C's door
  walk(Explore, world, s, ['F', 'F', 'F', 'F', 'F', 'L', 'F', 'F', 'F', 'R', 'F', 'F']);
  assert.deepEqual([s.i, s.j, s.facing], [3, 10, 0]);
  assert.equal(Explore.step(world, s)[0].reason, 'дверь закрыта');
  assert.ok(Explore.doorAhead(world, s));
  const acts = s.actions;
  Explore.openDoor(world, s);
  assert.equal(s.actions, acts + 1);
  const ev = Explore.step(world, s);
  assert.ok(ev.some(e => e.type === 'encounter' && e.room === 'C' && e.enemy === 'rotter'), 'вход к Гнильцу — бой');
});

test('автопуть: только по нанесённой туши, не в комнату с живым врагом; после победы — можно', () => {
  const { Explore, level, world } = load();
  const s = Explore.start(world, level);
  assert.equal(Explore.route(world, s, 6, 13), null, 'неизвестная клетка — пути нет');
  walk(Explore, world, s, ['F', 'F', 'F', 'F', 'F', 'L', 'F', 'F', 'F', 'R', 'F', 'F', 'O', 'F']);  // into C
  Explore.turn(s, 2);
  walk(Explore, world, s, ['F', 'F']);                // back out to (3,11)
  const back = Explore.route(world, s, 6, 17);
  assert.ok(back && back.length > 0, 'домой — по известному');
  assert.ok(back.every(([i, j]) => s.inked[Explore.key(i, j)]));
  assert.equal(Explore.route(world, s, 3, 8), null, 'в комнату с Гнильцом автопуть не ведёт');
  s.defeated.C = true;
  assert.deepEqual(Array.from(Explore.route(world, s, 3, 8)).map(c => c.join(',')), ['3,10', '3,9', '3,8']);
  assert.deepEqual(Array.from(Explore.movesTo(0, 2)), ['right', 'right', 'forward']);
});
