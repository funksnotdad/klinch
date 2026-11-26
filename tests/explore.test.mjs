// Explore.js — exploration on the grid (M03). A map typo or a wrong arch silently breaks the
// sortie: rooms that do not connect, an omen that lies, an autopath through the unknown.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { loadScripts, ROOT } from './browser-scripts.mjs';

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
  assert.deepEqual([...pairs].sort(), ['A–B', 'B–C', 'B–E', 'C–D', 'D–F', 'E–F', 'E–G', 'F–H', 'G–H'], 'E–F — проход пары Шевеления, замурован до смены');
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

// M04 Чутьё и Шевеление (GDD §8.4): the pair must switch exactly when promised and never trap the hero.
const TO_C_DOOR = ['F', 'F', 'F', 'F', 'F', 'L', 'F', 'F', 'F', 'R', 'F', 'F'];   // A → B → (3,10) facing C's door

test('Чутьё: первый бой +1 один раз, Привал +1 один раз, при 6 Привал запрещён', () => {
  const { Explore, level, world } = load();
  const s = Explore.start(world, level);
  walk(Explore, world, s, TO_C_DOOR.concat(['O', 'F']));
  assert.equal(s.pressure, 1, 'вход к Гнильцу — +1');
  walk(Explore, world, s, ['B', 'F']);
  assert.equal(s.pressure, 1, 'повтор того же боя не добавляет');
  s.room = 'D';
  assert.equal(Explore.canRest(world, s).ok, true);
  Explore.rest(world, s);
  assert.deepEqual([s.pressure, s.rested], [2, true]);
  assert.equal(Explore.canRest(world, s).reason, 'кострище уже использовано');
  s.rested = false; s.pressure = 6;
  assert.equal(Explore.canRest(world, s).ok, false, 'Чутьё 6 — отдых запрещён');
});

test('Шевеление: порог 3 → предупреждение; отсчёт только действиями мира; смена раньше боя', () => {
  const { Explore, level, world } = load();
  const s = Explore.start(world, level);
  walk(Explore, world, s, TO_C_DOOR.slice(0, -1));          // (3,11), facing north
  const warn = Explore.debugPressure(world, s, 3);
  assert.ok(warn.some(e => e.type === 'shiftWarn' && e.left === 3));
  Explore.turn(s, 1); Explore.turn(s, -1);
  assert.equal(s.shift.left, 3, 'повороты не тратят отсчёт');
  walk(Explore, world, s, ['F']);                            // (3,10): 2 left
  Explore.openDoor(world, s);                                // 1 left
  assert.equal(s.shift.left, 1);
  const ev = Explore.step(world, s);                         // into C: the third action
  const kinds = ev.map(e => e.type);
  assert.ok(kinds.indexOf('shift') >= 0 && kinds.indexOf('shift') < kinds.indexOf('encounter'), 'смена раньше боя: ' + kinds);
  assert.deepEqual([s.gates.CD, s.gates.EF, s.hatch.CD, s.hatch.EF], [false, true, true, true]);
});

test('смена ждёт, пока герой стоит у закрывающегося шва; путь ко входу есть в обоих состояниях пары', () => {
  const { Explore, level, world } = load();
  const s = Explore.start(world, level);
  s.i = 2; s.j = 8; s.room = 'C';                             // in C, at the seam C–D
  assert.ok(Explore.debugShift(world, s).some(e => e.type === 'shiftHeld'));
  assert.equal(s.gates.CD, true, 'проход не захлопнулся «внутри» героя');
  s.i = 3;
  Explore.debugShift(world, s);
  assert.deepEqual([s.gates.CD, s.gates.EF], [false, true]);
  s.i = 2; s.facing = 0;
  assert.equal(Explore.canStep(world, s, false).reason, 'проход замурован');
  let floor = 0;
  for (const row of level.map) for (const ch of row) if ('.,:;'.includes(ch)) floor++;    // ',' — a narrow tunnel (#59)
  assert.equal(Object.keys(Explore.reachable(world, { CD: true, EF: false })).length, floor, 'до смены: каждая клетка ведёт ко входу');
  assert.equal(Object.keys(Explore.reachable(world, { CD: false, EF: true })).length, floor, 'после смены: тоже');
});

test('планировка B (M06): граф Материалы/04, пара E–D / C–F, путь ко входу в обоих состояниях', () => {
  const s = loadScripts(['js/Constants.js', 'js/Levels.js', 'js/Explore.js']);
  const Explore = s.get('Explore'), level = s.get('LEVEL_LAYOUT_B');
  const world = Explore.build(level);
  for (const row of level.map) assert.equal(row.length, 20);
  const pairs = new Set(world.arches.map(a => [a.room, a.far].sort().join('–')));
  assert.deepEqual([...pairs].sort(), ['A–B', 'B–C', 'B–E', 'C–F', 'C–G', 'D–E', 'D–F', 'F–H', 'G–H']);
  let floor = 0;
  for (const row of level.map) for (const ch of row) if ('.,:;'.includes(ch)) floor++;    // ',' — a narrow tunnel (#59)
  assert.equal(Object.keys(Explore.reachable(world, { ED: true, CF: false })).length, floor);
  assert.equal(Object.keys(Explore.reachable(world, { ED: false, CF: true })).length, floor);
  const st = Explore.start(world, level);
  assert.equal(world.roomAt[st.j][st.i], 'A');
});

test('добыча в мире (#59): сундук в коридоре — со своей клетки или соседней, в комнате — из комнаты и не при живом враге', () => {
  const { Explore, level, world } = load();
  const s = Explore.start(world, level);
  const chest = world.loot.find(l => l.source === 'chest_a'), crate = world.loot.find(l => l.source === 'contract_f');
  assert.equal(chest.room, '', 'сундук стоит в коридоре');
  Object.assign(s, { i: 4, j: 3, room: '' });
  assert.equal(Explore.lootReach(world, s, chest).reason, 'далеко — подойдите');
  s.i = 5;
  assert.equal(Explore.lootReach(world, s, chest).ok, true, 'соседняя клетка — можно');
  Object.assign(s, { i: 9, j: 3, room: 'F' });
  assert.equal(Explore.lootReach(world, s, crate).reason, 'сначала враг');
  s.defeated.F = true;
  assert.equal(Explore.lootReach(world, s, crate).ok, true, 'после победы — из любой клетки комнаты');
});

test('шов без знака (#59): герой знает его таким, каким видел; закрылся за спиной — автопуть ведёт, проход встречает завалом', () => {
  const { Explore, level, world } = load();
  const s = Explore.start(world, level);
  Object.assign(s, { i: 2, j: 8, room: 'C' });
  s.defeated.C = true;
  Explore.arrive(world, s);
  assert.equal(s.gateSaw.CD, true, 'у шва — видел открытым');
  for (const k of ['2,7', '2,9', '3,8', '3,9']) s.inked[k] = true;
  Object.assign(s, { i: 3, j: 9 });
  s.gates.CD = false;                                        // Шевеление закрыло его, пока герой не смотрел
  assert.ok(Explore.route(world, s, 2, 7), 'карта верит в открытый проход');
  Object.assign(s, { i: 2, j: 8, facing: 0 });
  assert.equal(Explore.canStep(world, s, false).reason, 'проход замурован', 'дошёл — а там закрыто');
  Explore.arrive(world, s);
  assert.equal(Explore.route(world, s, 2, 7), null, 'теперь знает');
});

test('патруль (M17, #66): ходит по маршруту на каждое действие героя, закрытая дверь его разворачивает, встреча — бой, после отступления даёт фору', () => {
  const { Explore, level, world } = load();
  const s = Explore.start(world, level);
  const ps = s.patrols.P1;
  assert.deepEqual([ps.i, ps.j, ps.dir], [16, 9, -1], 'стартует с дальнего конца коридора G–E');
  const ev = [];
  for (let k = 0; k < 6; k++) Explore.patrolTurn(world, s, ev);
  assert.deepEqual([ps.i, ps.j], [10, 9], 'дошёл до Тайника E');
  Explore.patrolTurn(world, s, ev);
  assert.deepEqual([ps.i, ps.j, ps.dir], [10, 9, 1], 'дверь E на юг закрыта — развернулся, не открыв её');
  const door = world.arches.find(a => a.room === 'E' && a.door);
  s.open[door.id] = true;
  ps.dir = -1; Explore.patrolTurn(world, s, ev);
  assert.deepEqual([ps.i, ps.j], [10, 10], 'дверь открыта — вышел через неё');
  Object.assign(s, { i: 10, j: 11, facing: 0 });
  const out = [];
  Explore.patrolContact(world, s, out);
  assert.equal(out.find(e => e.type === 'encounter').room, 'P1', 'смотрит на героя в упор — бой');
  s.waiting.P1 = true;
  Object.assign(s, { i: 10, j: 12 });
  const before = [ps.i, ps.j];
  Explore.patrolTurn(world, s, ev);
  assert.deepEqual([ps.i, ps.j], before, 'после отступления, пока герой в двух клетках, стоит на месте');
  s.defeated.P1 = true;
  Object.assign(s, { i: 10, j: 10 });
  const none = [];
  Explore.patrolContact(world, s, none);
  assert.equal(none.length, 0, 'побеждённый не дерётся');
});

// A world action of the hero standing still: the walkers take their step, a meeting is a fight.
const tick = (Explore, world, s) => { const ev = [], out = []; Explore.patrolTurn(world, s, ev); Explore.patrolContact(world, s, out); return out.find(e => e.type === 'encounter') || null; };

test('погоня (#68): страж замечает героя в 3 клетках, выходит из комнаты и догоняет; потерял — возвращается на пост', () => {
  const { Explore, level, world } = load();
  const s = Explore.start(world, level);
  s.pressure = 3;                 // PT 2026-11-20: from Чутьё 3 the enemies hear the hero 3 cells off
  s.defeated.P1 = true;
  Object.assign(s, { i: 15, j: 9, facing: 1 });
  const g = s.patrols.G;
  assert.deepEqual([g.i, g.j, g.mode], [18, 9, 'idle']);
  assert.equal(tick(Explore, world, s), null);
  assert.deepEqual([g.i, g.j, g.mode], [17, 9, 'chase'], 'заметил — вышел навстречу');
  const enc = tick(Explore, world, s);
  assert.deepEqual([g.i, g.j, enc && enc.room], [16, 9, 'G'], 'догнал — бой');
  Object.assign(s, { i: 2, j: 3 });                 // the hero is far away now
  for (let k = 0; k < 3; k++) tick(Explore, world, s);
  assert.equal(g.mode, 'home', 'потерял — идёт назад');
  for (let k = 0; k < 4; k++) tick(Explore, world, s);
  assert.deepEqual([g.i, g.j, g.mode], [18, 9, 'idle'], 'снова на посту');
});

test('Гнилец медлительный (#68): за героем — через ход; ожидающий после отступления враг поворачивается к герою', () => {
  const { Explore, level, world } = load();
  const s = Explore.start(world, level);
  s.pressure = 3;                 // PT 2026-11-20: from Чутьё 3 the enemies hear the hero 3 cells off
  s.open[world.arches.find(a => a.room === 'C' && a.door).id] = true;
  Object.assign(s, { i: 3, j: 11, facing: 0 });
  const r = s.patrols.C, seen = [r.i + ',' + r.j];
  for (let k = 0; k < 4; k++) { tick(Explore, world, s); seen.push(r.i + ',' + r.j); }
  assert.equal(seen.filter((x, k) => k && x !== seen[k - 1]).length, 2, 'за 4 действия — 2 шага: ' + seen.join(' '));
  const p = s.patrols.P1;
  Object.assign(p, { i: 13, j: 9, facing: 1 });
  s.waiting.P1 = true;
  Object.assign(s, { i: 12, j: 9 });
  assert.equal(tick(Explore, world, s).room, 'P1', 'герой рядом — повернулся и бой продолжается');
  assert.equal(p.facing, 3, 'лицом к герою');
});

test('отступление (PT-18): враг пропускает шаг назад, даёт фору и гонится; закрытая дверь его останавливает', () => {
  const { Explore, level, world } = load();
  const s = Explore.start(world, level);
  for (const pt of world.patrols) if (pt.id !== 'P1') s.defeated[pt.id] = true;
  const p = s.patrols.P1, door = world.arches.find(a => a.room === 'E' && a.door);
  const fightIn = (ev) => ev.some(e => e.type === 'encounter');
  // face to face in the corridor G–E: a fight, then «Отступить»
  Object.assign(p, { i: 14, j: 9, facing: 3 });
  Object.assign(s, { i: 13, j: 9, facing: 1 });
  const out = []; Explore.patrolContact(world, s, out);
  assert.ok(fightIn(out), 'встретились — бой');
  const back = Explore.retreat(world, s, 'P1');
  assert.equal(back[0].type, 'step');
  assert.ok(!fightIn(back), 'шаг назад враг пропускает');
  assert.deepEqual([s.i, p.i], [12, 14], 'герой отошёл, враг на месте');
  Explore.turn(s, 2);
  const away = Explore.step(world, s, false);
  assert.ok(!fightIn(away));
  assert.deepEqual([s.i, p.i, p.mode], [11, 13, 'chase'], 'отошёл дальше — враг пошёл следом');
  assert.ok(away.some(e => e.type === 'chase' && e.id === 'P1'), 'погоня началась — вид скажет об этом (герой может не видеть врага за спиной)');
  assert.ok(!fightIn(Explore.step(world, s, false)));
  assert.deepEqual([s.i, s.j, p.i, p.j], [10, 9, 12, 9], 'держится в двух клетках позади');
  // through the open door of E to the south, then shut it in its face
  s.open[door.id] = true;
  Explore.turn(s, -1);
  assert.equal(s.facing, 2, 'лицом на юг, к двери');
  assert.ok(!fightIn(Explore.step(world, s, false)));
  assert.deepEqual([s.i, s.j, p.i, p.j], [10, 10, 11, 9]);
  Explore.turn(s, 2);
  assert.ok(!fightIn(Explore.closeDoor(world, s, door.id)), 'дверь закрыта перед ним — боя нет');
  for (let k = 0; k < 3; k++) assert.equal(tick(Explore, world, s), null);
  assert.equal(p.mode, 'home', 'потерял героя за дверью — идёт назад');
  assert.ok(p.j === 9 && p.i > 10, 'дверь не открыл: ' + p.i + ',' + p.j);
  // in the walker's own cell: the step back leaves him beside it — it waits until he is farther
  const s2 = Explore.start(world, level);
  for (const pt of world.patrols) if (pt.id !== 'P1') s2.defeated[pt.id] = true;
  const p2 = s2.patrols.P1;
  Object.assign(p2, { i: 13, j: 9, facing: 3 });
  Object.assign(s2, { i: 13, j: 9, facing: 1 });
  assert.ok(!fightIn(Explore.retreat(world, s2, 'P1')), 'шаг назад из его клетки — без боя');
  Explore.turn(s2, 2);
  assert.ok(!fightIn(Explore.step(world, s2, false)));
  assert.deepEqual([s2.i, p2.i], [11, 13], 'в двух клетках — ещё стоит');
  assert.ok(!fightIn(Explore.step(world, s2, false)));
  assert.deepEqual([s2.i, p2.i], [10, 12], 'дальше — пошёл следом, в двух клетках позади');
});

test('Тень с мешком (#68) бежит от героя; двери закрыты — загнана в тупик (склад F) и дерётся', () => {
  const { Explore, level, world } = load();
  const s = Explore.start(world, level);
  s.defeated.P1 = true;
  const m = s.patrols.G;
  m.flee = true;
  Object.assign(s, { i: 15, j: 9, facing: 1 });
  let enc = null, far = 0;
  for (let k = 0; k < 60 && !enc; k++) {
    const way = Explore.pathTo(world, s, s.i, s.j, m.i, m.j, 40);
    if (way && way.length) { s.i = way[0][0]; s.j = way[0][1]; }
    const met = []; Explore.patrolContact(world, s, met);   // the hero's step itself may corner him
    if (met.length) { enc = met.find(e => e.type === 'encounter'); break; }
    enc = tick(Explore, world, s);
    far = Math.max(far, Math.abs(m.j - 9));
  }
  assert.ok(enc && enc.room === 'G', 'пойман');
  assert.ok(far >= 5, 'сначала убегал на север, к H и F');
});

test('Тень вырвалась из боя (PT 2026-11-19): не исчезает — отбегает на две клетки, бежит дальше, загнана — бой снова', () => {
  const { Explore, level, world } = load();
  const s = Explore.start(world, level);
  s.defeated.P1 = true;
  const m = s.patrols.G;
  m.flee = true;
  // face to face, the fight ends with «fled»: the Shade breaks away
  Object.assign(m, { i: 16, j: 9, facing: 3 });
  Object.assign(s, { i: 15, j: 9, facing: 1 });
  const ev = Explore.bolt(world, s, 'G', 2);
  assert.equal(ev.filter(e => e.type === 'patrolMove' && !e.blocked).length, 2, 'два шага форы');
  assert.ok(!s.defeated.G, 'не списан — бегает по ярусу');
  const d = Explore.pathTo(world, s, s.i, s.j, m.i, m.j, 40).length;
  assert.ok(d >= 3, 'отбежал: ' + d);
  const met = []; Explore.patrolContact(world, s, met);
  assert.equal(met.length, 0, 'сразу боя нет');
  let enc = null;
  for (let k = 0; k < 80 && !enc; k++) {
    const way = Explore.pathTo(world, s, s.i, s.j, m.i, m.j, 40);
    if (way && way.length) { s.i = way[0][0]; s.j = way[0][1]; }
    const c = []; Explore.patrolContact(world, s, c);
    if (c.length) { enc = c.find(e => e.type === 'encounter'); break; }
    enc = tick(Explore, world, s);
  }
  assert.ok(enc && enc.room === 'G', 'загнан и пойман');
});

// M04 + level-design (2026-11-19): every layout with seams, in every state its seams can take (the
// start and after its pair switches — read from the level, not written here), keeps a way from each
// floor cell to the entrance, so no seam can wall the hero in; a new layout is covered by itself.
test('каждая планировка со швами: в любом положении, которое швы могут принять, из каждой клетки есть путь ко входу', () => {
  const s = loadScripts(['js/Constants.js', 'js/Levels.js', 'js/LevelsTier1.js', 'js/LevelsDeep.js', 'js/Explore.js']);
  const Explore = s.get('Explore');
  // every LEVEL_* of Levels.js, LevelsTier1.js and LevelsDeep.js (top-level consts are not fields of the vm context: found in the source)
  const names = ['js/Levels.js', 'js/LevelsTier1.js', 'js/LevelsDeep.js'].flatMap(f => [...fs.readFileSync(path.join(ROOT, f), 'utf8').matchAll(/^const (LEVEL_\w+)/gm)].map(m => m[1]));
  const withGates = names.map(n => s.get(n)).filter(l => l && Array.isArray(l.gates) && l.gates.length);
  assert.ok(withGates.length >= 4, 'A и B, ярус 1 A и B — со швами');
  for (const level of withGates) {
    const world = Explore.build(level);
    let floor = 0;
    for (const row of level.map) for (const ch of row) if ('.,:;'.includes(ch)) floor++;
    const start = {};
    for (const g of level.gates) start[g.id] = !!g.open;
    const states = [start];
    if (level.shift && level.shift.pair) {
      const after = Object.assign({}, start);
      for (const id of level.shift.pair) after[id] = !after[id];
      states.push(after);
    }
    for (const shut of states) {
      // PT 2026-11-20: a lever gate (a bridge, a grate) is shut until the hero pulls its lever; every
      // lever is reached with all of them shut, and once the reached ones are pulled, every cell
      const gates = Object.assign({}, shut), levers = level.gates.filter(g => g.lever);
      let reach = Explore.reachable(world, gates);
      for (const g of levers) assert.ok(reach[g.lever.i + ',' + g.lever.j], level.name + ': рычаг ' + g.id + ' достать');
      for (let more = true; more;) {
        more = false;
        for (const g of levers) if (!gates[g.id] && reach[g.lever.i + ',' + g.lever.j]) { gates[g.id] = true; more = true; }
        reach = Explore.reachable(world, gates);
      }
      assert.equal(Object.keys(reach).length, floor, level.name + ' ' + JSON.stringify(shut) + ': каждая клетка ведёт ко входу');
      for (const id of Object.keys(world.rooms)) {
        const r = world.rooms[id];
        assert.ok(reach[r.i + ',' + r.j], level.name + ': комната ' + id + ' достижима');
      }
    }
  }
});

// M17 + game-ai (2026-11-19): walkers over many hero actions in both layouts — the hero (doors
// open) walks to random cells by the shortest way, stands still now and then, steps back from every
// fight: no walker ever stands in a wall, crosses a shut door or a sealed seam, or moves more than a
// cell an action. (The chase itself — the deterministic tests above: #68 and «Отступить».)
test('ходоки на 400 действий героя в A и B и в ярусе 1: не в стене, не сквозь закрытое и шов, не больше клетки за ход', () => {
  const s = loadScripts(['js/Constants.js', 'js/Levels.js', 'js/LevelsTier1.js', 'js/LevelsDeep.js', 'js/Explore.js']);
  const Explore = s.get('Explore');
  let meetings = 0;
  for (const name of ['LEVEL_EXPLORE', 'LEVEL_LAYOUT_B', 'LEVEL_TIER1_A', 'LEVEL_TIER1_B', 'LEVEL_TIER2_A', 'LEVEL_TIER3_B', 'LEVEL_TIER4_A', 'LEVEL_TIER5_B']) {
    const level = s.get(name), world = Explore.build(level);
    let seed = 7;
    const rnd = () => (seed = (Math.imul(seed, 1103515245) + 12345) >>> 0) / 4294967296;
    const st = Explore.start(world, level);
    for (const a of world.arches) if (a.door) st.open[a.id] = true;
    const floor = [];
    level.map.forEach((row, j) => [...row].forEach((ch, i) => { if ('.,:;'.includes(ch)) floor.push([i, j]); }));
    let path = [], pending = '';
    for (let n = 0; n < 400; n++) {
      const before = {};
      for (const pt of world.patrols) { const ps = st.patrols[pt.id]; before[pt.id] = [ps.i, ps.j]; }
      let ev;
      if (pending) {                              // the fight of the last action: «Отступить» — an action of its own
        ev = Explore.retreat(world, st, pending);
        pending = '';
      } else if (rnd() < 0.25) {
        ev = [];                                  // standing still is a world action too
        Explore.patrolTurn(world, st, ev);
        Explore.patrolContact(world, st, ev);
      } else {
        if (!path.length) { const t = floor[Math.floor(rnd() * floor.length)]; path = Explore.pathTo(world, st, st.i, st.j, t[0], t[1], 80) || []; }
        if (!path.length) continue;
        const [ni, nj] = path.shift();
        Explore.turn(st, (Explore.dirTo(st.i, st.j, ni, nj) - st.facing + 4) % 4);
        ev = Explore.step(world, st, false);
        if (ev[0].type !== 'step') path = [];
      }
      const e = ev.find(x => x.type === 'encounter');
      if (e) {                                    // a meeting: «Отступить» next — then it chases
        meetings++;
        path = [];
        if (st.patrols[e.room]) pending = e.room;
        else st.defeated[e.room] = true;
      }
      for (const pt of world.patrols) {
        const ps = st.patrols[pt.id], [bi, bj] = before[pt.id];
        assert.ok(Explore.isFloor(world, ps.i, ps.j), name + ': ' + pt.id + ' в стене');
        const moved = Math.abs(ps.i - bi) + Math.abs(ps.j - bj);
        assert.ok(moved <= 1, name + ': ' + pt.id + ' прыгнул на ' + moved);
        if (moved === 1) assert.ok(Explore.passable(world, st, bi, bj, ps.i, ps.j), name + ': ' + pt.id + ' прошёл сквозь закрытое');
      }
    }
  }
  assert.ok(meetings > 0, 'ходоки встречали героя: ' + meetings);
});

test('закрытая дверь прячет героя от стража: сквозь неё не замечает, открыта — замечает', () => {
  const { Explore, level, world } = load();
  const st = Explore.start(world, level);
  st.pressure = 3;                 // PT 2026-11-20: from Чутьё 3 the enemies hear the hero 3 cells off
  for (const pt of world.patrols) if (pt.id !== 'P1') st.defeated[pt.id] = true;
  const p = st.patrols.P1, door = world.arches.find(a => a.room === 'E' && a.door);
  Object.assign(p, { i: 10, j: 9, facing: 0, mode: 'idle', k: 2 });
  Object.assign(st, { i: 10, j: 11, facing: 0 });
  const ev = [];
  Explore.patrolTurn(world, st, ev);
  assert.notEqual(p.mode, 'chase', 'за закрытой дверью — не видит');
  st.open[door.id] = true;
  Explore.patrolTurn(world, st, ev);
  assert.equal(p.mode, 'chase', 'дверь открыта — две клетки, заметил');
});

// #81 tier 1 under the whole town (tools/make-tier1.mjs): the Vdokh re-digs only the breaks between
// cellars — the rooms, their enemies and containers stay; every container is a known source; every
// door stands on an arch; the gravediggers' cellars are a second way up; the stairs are far from the
// entrance.
test('ярус 1: A и B — те же погреба и враги, другие проломы; тайники известны, двери на арках, два выхода', () => {
  const s = loadScripts(['js/Constants.js', 'js/Levels.js', 'js/LevelsTier1.js', 'js/Explore.js', 'js/Inventory.js', 'js/Sortie.js', 'js/Trade.js']);
  const Explore = s.get('Explore'), A = s.get('LEVEL_TIER1_A'), B = s.get('LEVEL_TIER1_B'), SOURCES = s.get('SORTIE_SOURCES');
  assert.equal(JSON.stringify(A.rooms), JSON.stringify(B.rooms), 'погреба на тех же местах');
  assert.equal(JSON.stringify(A.dummies), JSON.stringify(B.dummies), 'стражи те же');
  assert.equal(JSON.stringify(A.loot), JSON.stringify(B.loot), 'тайники те же');
  assert.notEqual(A.map.join(''), B.map.join(''), 'проломы другие');
  // 2026-11-21: a compact district round the ring under the square: short ways between rooms
  assert.ok(A.map.length <= 34 && A.map[0].length <= 48, 'район компактный');
  for (const level of [A, B]) {
    const world = Explore.build(level);
    for (const l of level.loot) {
      assert.ok(SOURCES[l.source], level.name + ': тайник ' + l.source + ' описан в Sortie.js');
      assert.ok(Explore.isFloor(world, l.i, l.j), level.name + ': ' + l.source + ' на полу');
    }
    assert.equal(new Set(level.loot.map(l => l.source)).size, level.loot.length, 'источники не повторяются');
    for (const d of level.doorsAt) assert.ok(world.arches.some(a => a.door && a.i + ',' + a.j + '>' + a.ci + ',' + a.cj === d), level.name + ': дверь ' + d + ' на арке');
    for (const pt of world.patrols) for (const [i, j] of pt.route) assert.ok(Explore.isFloor(world, i, j), level.name + ': ' + pt.id + ' ходит по полу');
    assert.equal(world.exits.map(r => r.id).sort().join(), 'A,ML,Z', 'Пролом — вход; погреба Земляных и лаз Мартена — ещё два выхода');
    assert.equal(world.exit.id, 'A');
    const st = Explore.start(world, level);
    assert.equal(st.room, 'A', 'вылазка начинается на ступенях Пролома');
    const h = world.rooms.H, path = Explore.pathTo(world, Object.assign(st, { open: Object.fromEntries(world.arches.map(a => [a.id, true])) }), st.i, st.j, h.i, h.j, 400);
    assert.ok(path && path.length >= 20 && path.length <= 40, level.name + ': до лестницы вниз через кольцо, но не бесконечно (' + (path && path.length) + ' клеток)');
    // the nearest way up is named: from by the crypt — the gravediggers' cellars
    const z = world.rooms.Z;
    Object.assign(st, { i: z.i + 2, j: z.j + 3, facing: 0 });
    assert.notEqual(Explore.exitDirection(world, st), '', 'направление к выходу есть');
  }
});

// #82 the deep tiers (tools/make-tiers.mjs): A and B keep the rooms, their masters and containers;
// each tier has its stair up (the start), the lift up, a Привал, its master and the way down behind
// him (tier 5 — the Door); every container is a known source; doors on arches; the landing (back up
// from below) is on the floor of the way down; the lair holds a guard (the Shade waits there).
test('ярусы 2–5 (#82): наверх, подъёмник, Привал, хозяин и путь вниз за ним; тайники известны, двери на арках', () => {
  const s = loadScripts(['js/Constants.js', 'js/Levels.js', 'js/LevelsTier1.js', 'js/LevelsDeep.js', 'js/Explore.js', 'js/Inventory.js', 'js/Sortie.js', 'js/BrawlData.js']);
  const Explore = s.get('Explore'), TIERS = s.get('LEVEL_TIERS'), SOURCES = s.get('SORTIE_SOURCES'), ENEMIES = s.get('BRAWL_ENEMIES');
  assert.deepEqual(Object.keys(TIERS).map(Number), [1, 2, 3, 4, 5]);
  const ids = new Set();
  for (const n of [2, 3, 4, 5]) {
    const { A, B } = TIERS[n];
    const named = (l) => JSON.stringify(l.rooms.filter(r => !/M\d|SN\d/.test(r.id)));
    assert.equal(named(A), named(B), 'ярус ' + n + ': комнаты те же');
    assert.equal(JSON.stringify(A.dummies), JSON.stringify(B.dummies), 'ярус ' + n + ': стражи те же');
    assert.notEqual(A.map.join(''), B.map.join(''), 'ярус ' + n + ': ходы другие');
    for (const level of [A, B]) {
      assert.equal(level.tier, n);
      const world = Explore.build(level), kinds = level.rooms.map(r => r.kind);
      for (const k of ['up', 'exit', 'rest', n < 5 ? 'stairs' : 'door']) assert.ok(kinds.includes(k), level.name + ': есть ' + k);
      const boss = level.rooms.find(r => r.boss), down = level.rooms.find(r => r.kind === 'stairs' || r.kind === 'door');
      assert.ok(boss && ENEMIES[level.dummies.find(d => d.room === boss.id).kind].boss, level.name + ': хозяин яруса');
      // the way down opens only into the master's hall
      // (through the small chambers that break a long corridor — they are part of the way)
      const far = new Set(), seen = new Set([down.id]), todo = [down.id];
      while (todo.length) {
        const id = todo.pop();
        for (const a of world.arches.filter(x => x.room === id)) {
          if (seen.has(a.far)) continue;
          seen.add(a.far);
          if (/M[0-9]/.test(a.far)) todo.push(a.far); else far.add(a.far);
        }
      }
      assert.deepEqual([...far], [boss.id], level.name + ': путь вниз — только через ' + boss.name);
      assert.ok(level.rooms.some(r => r.lair && level.dummies.some(d => d.room === r.id)), level.name + ': логово со стражем');
      for (const d of level.dummies) assert.ok(ENEMIES[d.kind], level.name + ': враг ' + d.kind);
      for (const pt of level.patrols) assert.ok(ENEMIES[pt.kind], level.name + ': ходок ' + pt.kind);
      for (const l of level.loot) { assert.ok(SOURCES[l.source], level.name + ': ' + l.source); assert.ok(Explore.isFloor(world, l.i, l.j)); }
      for (const d of level.doorsAt) assert.ok(world.arches.some(a => a.door && a.i + ',' + a.j + '>' + a.ci + ',' + a.cj === d), level.name + ': дверь ' + d);
      assert.ok(Explore.isFloor(world, level.landing.i, level.landing.j) && world.roomAt[level.landing.j][level.landing.i] === down.id, level.name + ': площадка у пути вниз');
      const st = Explore.start(world, level);
      assert.equal(world.rooms[st.room].kind, 'up', level.name + ': начало — у лестницы наверх');
      for (const r of level.rooms) { assert.ok(!ids.has(n + ':' + r.id) || level === B); ids.add(n + ':' + r.id); }
    }
  }
  // room ids never clash between tiers (the profile keeps beaten enemies by room id)
  const all = Object.values(TIERS).flatMap(T => T.A.rooms.map(r => r.id));
  assert.equal(new Set(all).size, all.length, 'имена комнат разных ярусов не совпадают');
});

// PT 2026-11-20 levers: a raised bridge or a lowered grate stops the hero (and says which); its lever
// works only from its own cell, opens it for good, is a world action; the loot spots of every tier are
// known container kinds on the floor, the one behind a grate is always there.
test('рычаги и места под ящики: мостки и решётка не пускают, рычаг из своей клетки открывает навсегда; места на полу', () => {
  const s = loadScripts(['js/Constants.js', 'js/Levels.js', 'js/LevelsTier1.js', 'js/LevelsDeep.js', 'js/Explore.js', 'js/ItemsData.js']);
  const Explore = s.get('Explore'), TIERS = s.get('LEVEL_TIERS'), DB = s.get('ITEM_DB');
  const kinds = new Set(DB.containers.map(c => c.id));
  for (const n of Object.keys(TIERS)) for (const v of ['A', 'B']) {
    const level = TIERS[n][v], world = Explore.build(level);
    for (const kind of ['bridge', 'grate']) {
      const g = world.gates.find(x => x.kind === kind);
      assert.ok(g, level.name + ': есть ' + kind);
      const st = Explore.start(world, level), dir = Explore.dirTo(g.i, g.j, g.ni, g.nj);
      for (const pt of world.patrols) st.defeated[pt.id] = true;     // the hero is set down by hand: no walker under him
      Object.assign(st, { i: g.i, j: g.j, facing: dir });
      const blocked = Explore.step(world, st, false)[0];
      assert.equal(blocked.type, 'blocked');
      assert.equal(blocked.reason, kind === 'bridge' ? 'мостки подняты' : 'решётка опущена');
      Object.assign(st, { i: g.ni, j: g.nj });
      assert.equal(Explore.canPull(world, st, g.id).ok, false, 'с другой клетки не дотянуться');
      Object.assign(st, { i: g.lever.i, j: g.lever.j, facing: dir });
      const acts = st.actions, ev = Explore.pull(world, st, g.id);
      assert.ok(ev.some(e => e.type === 'lever') && st.gates[g.id] && st.pulled[g.id] && st.actions === acts + 1);
      Object.assign(st, { i: g.i, j: g.j, facing: dir });
      assert.equal(Explore.step(world, st, false)[0].type, 'step', level.name + ': ' + g.id + ' открыт');
    }
    assert.equal(new Set(level.spots.map(x => x.source)).size, level.spots.length, level.name + ': места не повторяются');
    for (const sp of level.spots) {
      assert.ok(kinds.has(sp.type), level.name + ': вид ' + sp.type + ' есть в ITEM_DB.containers');
      assert.ok(Explore.isFloor(world, sp.i, sp.j), level.name + ': ' + sp.source + ' на полу');
    }
    assert.equal(level.spots.filter(x => x.sure).length, world.gates.filter(x => x.kind === 'grate').length, level.name + ': за каждой решёткой сундук');
    for (const p of level.props) assert.ok(Explore.isFloor(world, p.i, p.j), level.name + ': пропс ' + p.t + ' на полу');
  }
});

// PT 2026-11-20 Чутьё as hearing: below 3 only right beside the hero; 3 — 3 cells, 4 — 5, 5 — 10; at the
// top every walker of the tier hunts him and the Шевеление comes again. The Shade opens doors.
test('Чутьё: враги слышат героя за 0 / 3 / 5 / 10 клеток, на шести идут все; на шести второе Шевеление', () => {
  const s = loadScripts(['js/Constants.js', 'js/Levels.js', 'js/LevelsTier1.js', 'js/Explore.js']);
  const Explore = s.get('Explore'), level = s.get('LEVEL_TIER1_A'), world = Explore.build(level);
  const pt = world.patrols.find(p => !p.guard), base = Explore.start(world, level);
  const ps0 = base.patrols[pt.id];
  // cells the hero can stand on k steps from the walker, along a long way through the tier
  const far = level.map.flatMap((row, j) => [...row].map((ch, i) => [i, j])).filter(([i, j]) => Explore.isFloor(world, i, j))
    .map(c => ({ c, p: Explore.pathTo(world, base, ps0.i, ps0.j, c[0], c[1], 80) })).filter(x => x.p && x.p.length >= 30)[0].p;
  const heard = (pressure, k) => {
    const st = Explore.start(world, level);
    for (const q of world.patrols) if (q.id !== pt.id) st.defeated[q.id] = true;
    st.pressure = pressure;
    const [i, j] = far[k - 1];
    Object.assign(st, { i, j });
    const ev = [];
    Explore.patrolTurn(world, st, ev);
    return st.patrols[pt.id].mode === 'chase';
  };
  assert.deepEqual([heard(2, 2), heard(3, 3), heard(3, 5), heard(4, 5), heard(4, 7), heard(5, 10), heard(5, 13), heard(6, 28)],
    [false, true, false, true, false, true, false, true]);
  assert.deepEqual([0, 1, 2, 3, 4, 5, 6].map(p => Explore.hearing({ pressure: p })), [0, 0, 0, 3, 5, 10, Infinity]);
  // the top: the hunt and the second Шевеление (the first already spent)
  const g = s.get('LEVEL_EXPLORE'), gw = Explore.build(g), st = Explore.start(gw, g);
  st.pressure = 5;
  st.shift.phase = 'done';
  const ev = [];
  Explore.addPressure(gw, st, 1, 'fight', ev);
  Explore.afterAction(gw, st, ev, 5);
  assert.ok(ev.some(e => e.type === 'hunt') && ev.some(e => e.type === 'shift'), 'охота и второе Шевеление');
  assert.equal(st.shift.second, true);
});

test('Тень открывает двери: проходит закрытую, дверь остаётся открытой; другие ходоки — нет', () => {
  const s = loadScripts(['js/Constants.js', 'js/Levels.js', 'js/LevelsTier1.js', 'js/Explore.js']);
  const Explore = s.get('Explore'), level = s.get('LEVEL_TIER1_A'), world = Explore.build(level), st = Explore.start(world, level);
  const a = world.arches.find(x => x.door && !x.secret);
  assert.equal(Explore.passable(world, st, a.ci, a.cj, a.i, a.j), false);
  assert.equal(Explore.passable(world, st, a.ci, a.cj, a.i, a.j, { doors: true }), true);
  const ps = { i: a.ci, j: a.cj, facing: 0 }, ev = [];
  Explore.moveWalker(ps, [a.i, a.j], 'G', ev, world, st, { doors: true });
  assert.ok(st.open[a.id] && ev.some(e => e.type === 'walkerDoor' && e.arch === a.id));
});

// 2026-11-21 the ring under the square (tools/make-tier1.mjs): a loop of the main collector round the
// central chamber, no door, seam, bridge or grate on it; Тибо, the tier's master, walks it round and
// round and, left alone, never leaves it.
test('ярус 1: кольцо без дверей и решёток; Тибо ходит по нему кругом и с него не сходит', () => {
  const s = loadScripts(['js/Constants.js', 'js/Levels.js', 'js/LevelsTier1.js', 'js/Explore.js']);
  const Explore = s.get('Explore');
  for (const level of [s.get('LEVEL_TIER1_A'), s.get('LEVEL_TIER1_B')]) {
    const world = Explore.build(level), ring = new Set(level.ring.map(c => c.join(',')));
    assert.ok(ring.size >= 24, level.name + ': кольцо ' + ring.size + ' клеток');
    // each ring cell has two ring neighbours: a closed loop
    for (const c of level.ring) assert.equal(Explore.DIRS.filter(([dx, dy]) => ring.has((c[0] + dx) + ',' + (c[1] + dy))).length, 2, level.name + ': петля в ' + c);
    for (const g of world.gates) assert.ok(!ring.has(g.i + ',' + g.j) && !ring.has(g.ni + ',' + g.nj), level.name + ': ' + g.id + ' не на кольце');
    for (const a of world.arches) if (a.door) assert.ok(!ring.has(a.ci + ',' + a.cj) || !ring.has(a.i + ',' + a.j), level.name + ': дверь на кольце');
    const tb = world.patrols.find(p => p.id === 'TB');
    assert.ok(tb && tb.kind === 'tibo' && tb.loop, level.name + ': Тибо на кольце');
    assert.equal(tb.route.length, ring.size, level.name + ': его круг и есть кольцо');
    for (const c of tb.route) assert.ok(ring.has(c.join(',')), level.name + ': Тибо ходит по кольцу');
    // the hero far away (in the Пролом): two full rounds, and he is still on the ring, never turning back
    const st = Explore.start(world, level);
    for (const p of world.patrols) if (p.id !== 'TB') st.defeated[p.id] = true;
    const seen = new Set();
    for (let k = 0; k < tb.route.length * 4 + 4; k++) {
      Explore.patrolTurn(world, st, []);
      const ps = st.patrols.TB;
      assert.ok(ring.has(ps.i + ',' + ps.j), level.name + ': сошёл с кольца в ' + ps.i + ',' + ps.j);
      seen.add(ps.i + ',' + ps.j);
    }
    assert.equal(seen.size, ring.size, level.name + ': обошёл всё кольцо');
  }
});
