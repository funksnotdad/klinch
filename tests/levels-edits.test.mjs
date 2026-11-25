// The level editor's hand edits: LevelEdits.apply (js/LevelEdits.js) lays them over a generated level, and
// _utils/levels/levels-format.mjs checks and writes them. A wrong key or a lost record would silently undo
// hand work in every next run of the game.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import { test } from 'node:test';
import { loadScripts } from './browser-scripts.mjs';
import { cleanEdits, formatEdits } from '../_utils/levels/levels-format.mjs';
import { saveLevels } from '../_utils/levels/save-levels.mjs';

const { get } = loadScripts(['js/LevelEditsData.js', 'js/LevelEdits.js']);
const LevelEdits = get('LevelEdits');

const level = (map) => ({
  map: map || ['.....', '.....', '.....'],
  props: [
    { t: 'barrel', i: 1, j: 1, dx: 0.1, dy: 0, r: 0 },
    { t: 'barrel', i: 1, j: 1, dx: 0.1, dy: 0, r: 0 },
    { t: 'crate', i: 2, j: 0, dx: 0, dy: -0.2, r: 3 }
  ],
  lights: [{ i: 0, j: 0, dx: 5, dy: 6, h: 140 }, { i: 1, j: 0, dx: 0, dy: 0, h: 150, color: 10465986 }]
});

test('правки уровня: удаление, замена, добавление предметов и света; одинаковые предметы различаются номером', () => {
  const l = level();
  const keys = LevelEdits.keysOf(l.props, LevelEdits.key);
  assert.deepEqual([...keys], ['barrel@1,1:0.1,0:0', 'barrel@1,1:0.1,0:0#2', 'crate@2,0:0,-0.2:3']);
  const out = LevelEdits.apply(l, {
    del: [keys[2]], mod: { [keys[1]]: { t: 'barrel', i: 1, j: 2, dx: 0, dy: 0, r: 1, a: 15, s: 1.2 } },
    add: [{ t: 'shelf', i: 4, j: 2, dx: 0, dy: 0, r: 2 }],
    lightDel: ['L@0,0:5,6:140'], lightMod: {}, lightAdd: [{ i: 2, j: 2, dx: 0, dy: 0, h: 200, color: 255, scale: 0.5 }]
  });
  assert.deepEqual([...out.props].map(p => p.t + p.i + p.j + (p.a || '')), ['barrel11', 'barrel1215', 'shelf42']);
  assert.deepEqual([...out.lights].map(x => x.i + ',' + x.j), ['1,0', '2,2']);
  assert.equal(out.map, l.map);
  assert.equal(l.props.length, 3, 'исходный уровень не тронут');
  assert.equal(LevelEdits.apply(l, undefined), l, 'без правок уровень тот же самый');
});

test('правки уровня: добавленный предмет не попадает в стену (вариант B яруса), обе планировки берут одни правки', () => {
  const tiers = { 1: { A: level(), B: level(['#####', '#.#..', '.....']) } };
  LevelEdits.install(tiers, { 1: { add: [{ t: 'shelf', i: 1, j: 0, dx: 0, dy: 0, r: 2 }, { t: 'vat', i: 3, j: 2, dx: 0, dy: 0, r: 0 }], del: ['crate@2,0:0,-0.2:3'] } });
  assert.deepEqual([...tiers[1].A.props].map(p => p.t), ['barrel', 'barrel', 'shelf', 'vat']);
  assert.deepEqual([...tiers[1].B.props].map(p => p.t), ['barrel', 'barrel', 'vat'], 'в B клетка 1,0 стена');
});

test('формат правок: чистая запись, диапазоны и пути моделей; что пишется, то и читается', () => {
  const ok = cleanEdits({ 1: { add: [{ t: 'barrel', i: 3, j: 4, dx: 0.1234567, dy: 0, r: 1, a: 45.04, s: 1, y: 10.04, junk: 'x' }, { t: 'model', i: 0, j: 0, src: 'assets/models/cask.glb' }], mod: { 'barrel@1,1:0.1,0:0#2': { t: 'barrel', i: 1, j: 1 } }, del: ['crate@2,0:0,-0.2:3', 'crate@2,0:0,-0.2:3'], lightAdd: [{ i: 1, j: 2, h: 100, color: 0xffaa00 }] } });
  assert.ok(ok.ok, ok.error);
  assert.deepEqual(JSON.parse(JSON.stringify(ok.value[1].add[0])), { t: 'barrel', i: 3, j: 4, dx: 0.123, dy: 0, r: 1, a: 45, y: 10 });
  assert.deepEqual(ok.value[1].del, ['crate@2,0:0,-0.2:3'], 'повтор ключа убран');
  const text = formatEdits(ok.value), ctx = vm.createContext({});
  vm.runInContext(text.replace('const LEVEL_EDITS', 'globalThis.LEVEL_EDITS'), ctx);
  assert.deepEqual(cleanEdits(JSON.parse(JSON.stringify(ctx.LEVEL_EDITS))).value, ok.value);
  assert.equal(formatEdits({}), formatEdits(cleanEdits({ 2: { add: [], mod: {} } }).value), 'пустой ярус не пишется');
  for (const bad of [{ 9: {} }, { 1: { add: [{ t: 'Barrel!', i: 1, j: 1 }] } }, { 1: { add: [{ t: 'barrel', i: -1, j: 1 }] } }, { 1: { add: [{ t: 'model', i: 1, j: 1, src: 'assets/../x.glb' }] } },
    { 1: { add: [{ t: 'barrel', i: 1, j: 1, s: 100 }] } }, { 1: { del: ['plain'] } }, { 1: { lightAdd: [{ i: 1, j: 1, color: -5 }] } }, [], null]) {
    const r = cleanEdits(bad);
    assert.equal(r.ok, false, JSON.stringify(bad));
  }
});

test('запись правок: файл, копия старого, отказ неверного', async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'levels-'));
  fs.mkdirSync(path.join(root, 'js'));
  fs.writeFileSync(path.join(root, 'js', 'LevelEditsData.js'), formatEdits({}));
  const r = await saveLevels(root, { 1: { add: [{ t: 'barrel', i: 1, j: 2 }] } });
  assert.ok(r.ok && r.backup, JSON.stringify(r));
  assert.match(fs.readFileSync(path.join(root, 'js', 'LevelEditsData.js'), 'utf8'), /"t":"barrel"/);
  assert.equal((await saveLevels(root, { 1: { add: [{ t: 'barrel', i: 1, j: 2 }] } })).same, true);
  assert.equal((await saveLevels(root, { 7: {} })).ok, false);
  fs.rmSync(root, { recursive: true, force: true });
});

test('файл правок игры читается и пустой, и с правками', () => {
  const real = fs.readFileSync(new URL('../js/LevelEditsData.js', import.meta.url), 'utf8');
  const ctx = vm.createContext({});
  vm.runInContext(real.replace('const LEVEL_EDITS', 'globalThis.LEVEL_EDITS'), ctx);
  const r = cleanEdits(JSON.parse(JSON.stringify(ctx.LEVEL_EDITS)));
  assert.ok(r.ok, r.where + ': ' + r.error);
});

// A kind of prop the catalog does not name cannot be placed; a name without a builder would place nothing.
test('каталог редактора: каждый вид предмета из Arch3D и Props3D назван, лишних нет', () => {
  const read = (p) => fs.readFileSync(new URL('../' + p, import.meta.url), 'utf8');
  const arch = read('js/Arch3D.js'), props = read('js/Props3D.js'), cat = read('_utils/levels/catalog.js');
  const kinds = (s) => [...s.matchAll(/^ {12}(\w+): \(/gm)].map(m => m[1]);
  const built = new Set([...kinds(arch.slice(arch.indexOf('const T = {'), arch.indexOf('Object.assign(T'))), ...kinds(props.slice(props.indexOf('    kit(k) {')))]);
  const named = new Set([...cat.slice(cat.indexOf('LEVEL_CATALOG'), cat.indexOf('LEVEL_PARAMS')).matchAll(/(\w+): '/g)].map(m => m[1]));
  assert.ok(built.size > 80, 'видов ' + built.size);
  assert.deepEqual([...built].filter(k => !named.has(k)), [], 'вид без имени в каталоге');
  assert.deepEqual([...named].filter(k => !built.has(k)), [], 'имя без вида');
});
