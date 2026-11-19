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
  assert.equal(r.rec.v, 3, 'записано с текущей версией');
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
  assert.equal(r.rec.v, 3);
  const p = r.rec.profile;
  assert.equal(p.prologue, 'done', 'игра до пролога (M24) считается прошедшей его');
  assert.deepEqual([p.moon, p.debt, p.deaths, p.layout], [2, 40, 1, 'B'], 'числа на месте');
  assert.equal(p.defeated.shnyr, true);
  assert.equal(p.met.karma, true);
  assert.equal(p.shade.coins, 12, 'мешок у Тени');
  assert.equal(p.map.pressureSeen, 1);
  assert.ok(!/goblin|marauder|agafya|gnet/.test(JSON.stringify(p)), 'старых имён не осталось');
  // written back — as the current version, the old one in the backup
  Save.write(st, KEY, r.rec);
  assert.equal(JSON.parse(st.get(KEY)).v, 3);
  assert.equal(JSON.parse(st.get(KEY + '.bak')).v, 1);
});

test('новая игра стирает и запись, и резервную копию', () => {
  const Save = load(), st = memStore();
  Save.write(st, KEY, rec(1, 0));
  Save.write(st, KEY, rec(2, 0));
  Save.clear(st, KEY);
  assert.equal(Save.read(st, KEY).rec, null);
});
