// Save.js (M08, the save-systems skill): a broken or failed save silently costs the player the whole
// game — the round trip, the backup, the version chain and the refusal of a newer build.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { loadScripts, ROOT } from './browser-scripts.mjs';

const load = () => loadScripts(['js/Save.js']).get('Save');
// The game's Store over a Map; fail — the next set() fails (a full browser storage).
const memStore = () => {
  const m = new Map();
  return { m, fail: false, get(k) { return m.has(k) ? m.get(k) : null; }, set(k, v) { if (this.fail) return false; m.set(k, v); return true; }, remove(k) { m.delete(k); } };
};
const KEY = 'klinch.save.v1';
const rec = (moon, debt) => ({ at: 'town', when: 1, profile: { moon, debt, bag: [], hands: { r: 'fist', l: 'fist' }, met: {} } });

test('запись и чтение: последняя запись читается, предыдущая лежит резервной копией', () => {
  const Save = load(), st = memStore();
  assert.ok(Save.write(st, KEY, rec(1, 0)).ok);
  assert.ok(Save.write(st, KEY, rec(2, 40)).ok);
  const r = Save.read(st, KEY);
  assert.equal(r.from, 'main');
  assert.equal(r.rec.profile.moon, 2);
  assert.equal(r.rec.v, 7, 'записано с текущей версией');
  assert.equal(JSON.parse(st.get(KEY + '.bak')).profile.moon, 1, 'предыдущая — в резервной копии');
});

test('повреждённая запись: читается резервная копия, ничего не стирается', () => {
  const Save = load(), st = memStore();
  Save.write(st, KEY, rec(1, 0));
  Save.write(st, KEY, rec(2, 40));
  st.m.set(KEY, '{"v":2,"at":"town","prof');          // обрыв посреди записи
  const r = Save.read(st, KEY);
  assert.equal(r.from, 'bak');
  assert.equal(r.error, 'broken');
  assert.equal(r.rec.profile.moon, 1);
  assert.ok(st.get(KEY) !== null, 'битая запись не удалена — её можно разобрать');
  // the next write does not push the broken record over the good backup
  Save.write(st, KEY, rec(3, 0));
  assert.equal(JSON.parse(st.get(KEY + '.bak')).profile.moon, 1);
});

test('не та форма (нет профиля, Луна не число) — как повреждение; запись из новой версии — отказ', () => {
  const Save = load(), st = memStore();
  Save.write(st, KEY, rec(1, 0));
  Save.write(st, KEY, rec(2, 0));
  st.m.set(KEY, JSON.stringify({ v: 2, at: 'town', profile: { moon: 'x', debt: 0, bag: [], hands: {} } }));
  assert.equal(Save.read(st, KEY).error, 'shape');
  assert.equal(Save.read(st, KEY).rec.profile.moon, 1);
  st.m.set(KEY, JSON.stringify(Object.assign(rec(9, 0), { v: 99 })));
  const r = Save.read(st, KEY);
  assert.equal(r.error, 'newer');
  assert.equal(r.rec, null, 'не читается и резервная копия: она старше того, что игрок видел');
});

test('запись не удалась (места нет) — старая остаётся на месте', () => {
  const Save = load(), st = memStore();
  Save.write(st, KEY, rec(1, 0));
  st.fail = true;
  const w = Save.write(st, KEY, rec(2, 40));
  assert.equal(w.ok, false);
  assert.equal(w.error, 'write');
  st.fail = false;
  assert.equal(Save.read(st, KEY).rec.profile.moon, 1);
});

test('сохранение версии 1 (до переименования лора) поднимается до текущей: goblin → shnyr, marauder → shade, agafya → karma, gnet → pressure; пролог пройден', () => {
  const Save = load(), st = memStore();
  const raw = fs.readFileSync(path.join(ROOT, 'tests/fixtures/save-v1.json'), 'utf8');
  st.m.set(KEY, raw);
  const r = Save.read(st, KEY);
  assert.equal(r.from, 'main');
  assert.equal(r.rec.v, 7);
  const p = r.rec.profile;
  assert.equal(p.prologue, 'done', 'игра до пролога (M24) считается прошедшей его');
  assert.deepEqual([p.moon, p.debt, p.deaths, p.layout], [2, 40, 1, 'B'], 'числа на месте');
  assert.equal(p.met.karma, true);
  assert.equal(p.shade.coins, 12, 'мешок у Тени');
  assert.equal(JSON.stringify([p.maps, p.defeated]), '[{},{}]', 'память Луны о старой планировке ушла (#81)');
  assert.ok(!/goblin|marauder|agafya|gnet/.test(JSON.stringify(p)), 'старых имён не осталось');
  // written back — as the current version, the old one in the backup
  Save.write(st, KEY, r.rec);
  assert.equal(JSON.parse(st.get(KEY)).v, 7);
  assert.equal(JSON.parse(st.get(KEY + '.bak')).v, 1);
});

test('сохранение версии 3 (малая планировка) — в ярус под городом (#81): вылазка посреди пути кончается, карта и битые враги Луны забыты, сундуки и мешок Тени на месте', () => {
  const Save = load(), st = memStore();
  const profile = { moon: 3, debt: 40, bag: [], hands: { r: 'fist', l: 'fist' }, layout: 'B', prologue: 'done',
    map: { inked: { '6,17': true } }, defeated: { C: true, P1: true }, fallen: { C: { x: 1, y: 2, h: 0 } }, duels: { G: {} },
    containers: { chest_a: { name: 'Сундук', look: 'chest', w: 6, h: 4, items: [{ id: 'knife' }] } }, shade: { coins: 9, items: [], moon: 2 } };
  st.m.set(KEY, JSON.stringify({ v: 3, at: 'sortie', when: 1, profile, run: { explore: { i: 6, j: 17 }, sortie: { hp: 30 } } }));
  const r = Save.read(st, KEY), p = r.rec.profile;
  assert.equal(r.rec.v, 7);
  assert.equal(r.rec.run, undefined, 'вылазка старой планировки не продолжается');
  assert.equal(r.rec.at, 'sortie', 'меню скажет: вылазка прервана');
  assert.equal(JSON.stringify([p.maps, p.defeated, p.fallen, p.duels]), '[{},{},{},{}]');
  assert.equal(p.containers.chest_a.items[0].id, 'knife', 'оставленное в сундуке — там же');
  assert.equal(p.shade.coins, 9, 'мешок у Тени');
  assert.deepEqual([p.moon, p.debt, p.layout], [3, 40, 'B']);
});

test('новая игра стирает и запись, и резервную копию', () => {
  const Save = load(), st = memStore();
  Save.write(st, KEY, rec(1, 0));
  Save.write(st, KEY, rec(2, 0));
  Save.clear(st, KEY);
  assert.equal(Save.read(st, KEY).rec, null);
});

// #82 the deep tiers: the one ink map becomes tier 1's, the marked stairs become the depth reached,
// a sortie written mid-way goes on — on tier 1.
test('сохранение версии 4 — к ярусам (#82): карта Луны становится картой яруса I, отмеченная лестница — глубиной, вылазка продолжается на ярусе I', () => {
  const Save = load(), st = memStore();
  const profile = { moon: 2, debt: 0, bag: [], hands: { r: 'fist', l: 'fist' }, layout: 'A', prologue: 'done', depthOpen: true,
    map: { inked: { '66,28': true } }, defeated: { P1: true }, fallen: {}, duels: {} };
  st.m.set(KEY, JSON.stringify({ v: 4, at: 'sortie', when: 1, profile, run: { explore: { i: 66, j: 28 }, sortie: { hp: 70, hpMax: 100 } } }));
  // the step 4 → 5 alone: the map becomes tier 1's, the sortie goes on there
  const v5 = Save.MIGRATIONS[4](JSON.parse(st.m.get(KEY)));
  assert.equal(v5.profile.map, undefined);
  assert.equal(JSON.stringify(v5.profile.maps), JSON.stringify({ 1: { inked: { '66,28': true } } }), 'карта яруса I');
  assert.equal(v5.profile.depth, 2, 'лестница была отмечена — глубина II');
  assert.equal(v5.run.sortie.tier, 1, 'вылазка — на ярусе I');
  assert.deepEqual([Save.MIGRATIONS[5](v5).run.sortie.hp, Save.MIGRATIONS[5](v5).run.sortie.hpMax], [21, 30], 'PT 2026-11-20: 70 из 100 становится 21 из 30 (правила D&D)');
  // to the current: tier 1 compact (2026-11-21) forgets its old map and ends the sortie there
  const r = Save.read(st, KEY), p = r.rec.profile;
  assert.equal(r.rec.v, 7);
  assert.equal(JSON.stringify(p.maps), '{}');
  assert.equal(r.rec.run, undefined);
  assert.equal(JSON.stringify(p.defeated), '{"P1":true}', 'битые враги Луны на месте');
});

test('сохранение версии 5 — к правилам D&D (PT 2026-11-20): вылазка 60 из 100 становится 18 из 30, дневник пуст, Тень на первом ярусе с руками героя', () => {
  const Save = load(), st = memStore();
  const profile = { moon: 2, debt: 0, bag: [], hands: { r: 'iron_sword', l: 'fist' }, layout: 'A', prologue: 'done', maps: {}, depth: 3,
    defeated: {}, fallen: {}, duels: {}, shade: { coins: 5, items: [], moon: 2, tier: 3 } };
  st.m.set(KEY, JSON.stringify({ v: 5, at: 'sortie', when: 1, profile, run: { explore: { i: 1, j: 1 }, sortie: { hp: 60, hpMax: 100, tier: 2 } } }));
  const r = Save.read(st, KEY), p = r.rec.profile;
  assert.equal(r.rec.v, 7);
  assert.deepEqual([r.rec.run.sortie.hp, r.rec.run.sortie.hpMax], [18, 30]);
  assert.deepEqual([JSON.stringify(p.diary), JSON.stringify(p.foesMet)], ['{"foes":{},"thoughts":[]}', '{}']);
  assert.deepEqual([p.shade.tier, p.shade.hands.r], [1, 'iron_sword']);
});

test('сохранение версии 6 — к компактному ярусу I с кольцом (2026-11-21): память яруса I сброшена, глубокие ярусы целы, вылазка на ярусе I закончена', () => {
  const Save = load(), st = memStore();
  const profile = { moon: 3, debt: 10, bag: [], hands: { r: 'shovel', l: '' }, layout: 'B', prologue: 'done', depth: 2,
    maps: { 1: { inked: { '40,20': true } }, 2: { inked: { '5,5': true } } }, defeated: { BK: true, '2C2': true },
    fallen: { BK: { x: 1, y: 2, h: 0 }, '2C2': { x: 3, y: 4, h: 0 } }, duels: { P1: { round: 2 } } };
  st.m.set(KEY, JSON.stringify({ v: 6, at: 'sortie', when: 1, profile, run: { explore: { i: 60, j: 30 }, sortie: { hp: 20, hpMax: 30, tier: 1 } } }));
  const r = Save.read(st, KEY), p = r.rec.profile;
  assert.equal(r.rec.v, 7);
  assert.equal(r.rec.run, undefined, 'вылазка на ярусе I закончена');
  assert.deepEqual(Object.keys(p.maps), ['2']);
  assert.deepEqual(Object.keys(p.fallen), ['2C2']);
  assert.deepEqual(Object.keys(p.duels), []);
  assert.equal(p.defeated.BK, true, 'побеждённые этой Луны остаются побеждёнными');
  // a sortie on a deep tier goes on
  st.m.set(KEY, JSON.stringify({ v: 6, at: 'sortie', when: 1, profile, run: { explore: { i: 5, j: 5 }, sortie: { hp: 20, hpMax: 30, tier: 2 } } }));
  assert.equal(Save.read(st, KEY).rec.run.sortie.tier, 2);
});
