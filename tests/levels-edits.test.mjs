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

test('правки строения: клетки, потолок, стены внутрь, сундуки, рычаги, двери, враги ложатся на уровень; исходный не тронут', () => {
  const l = Object.assign(level(['#####', '#...#', '#####']), {
    rooms: [{ id: 'R', i: 1, j: 1, w: 3, h: 1 }], loot: [{ source: 'c1', i: 1, j: 1, dx: 0.3, dy: 0, facing: 2 }], spots: [{ source: 's1', i: 2, j: 1, dx: 0, dy: 0, facing: 0 }],
    gates: [{ id: 'g1', kind: 'grate', i: 1, j: 1, ni: 2, nj: 1, lever: { i: 1, j: 1, dir: 0, hidden: true } }], doorsAt: ['1,1>1,0'], secretAt: [], dummies: [{ room: 'R', i: 3, j: 1, facing: 0, kind: 'shnyr' }],
    start: { i: 1, j: 1 }
  });
  const out = LevelEdits.applyStruct(l, {
    cells: { '2,0': '.', '4,1': '.' }, rooms: { R: { vault: 300, inset: { n: 50 } } }, loot: { c1: { i: 3, j: 1, dx: 0, dy: 0, facing: 1 } }, spots: { s1: { i: 1, j: 1, dx: 0.1, dy: 0, facing: 3 } },
    gates: { g1: { lever: { i: 2, j: 1, dir: 2, hidden: false } } }, doors: { '1,1>1,0': 'none', '2,1>2,0': 'secret' }, dummies: { R: { i: 2, j: 1, facing: 1 } }
  });
  assert.equal(out.map[0], '##.##');
  assert.deepEqual(JSON.parse(JSON.stringify(out.rooms[0])), { id: 'R', i: 1, j: 1, w: 3, h: 1, vault: 300, inset: { n: 50 } });
  assert.deepEqual([out.loot[0].i, out.loot[0].facing, out.spots[0].dx, out.gates[0].lever.dir, out.gates[0].lever.hidden, out.dummies[0].i], [3, 1, 0.1, 2, false, 2]);
  assert.deepEqual([[...out.doorsAt], [...out.secretAt]], [[], ['2,1>2,0']]);
  assert.equal(l.map[0], '#####');
  assert.deepEqual([l.loot[0].i, l.gates[0].lever.dir, [...l.doorsAt]], [1, 0, ['1,1>1,0']], 'исходный уровень не тронут');
});

test('проверка правки: стена посреди пути, рычаг без дороги, вещь в стене', () => {
  const l = Object.assign(level(['.....', '.###.', '.....']), { start: { i: 0, j: 0 }, loot: [{ source: 'c', i: 2, j: 2 }], gates: [], dummies: [] });
  assert.deepEqual([...LevelEdits.check(l)], []);
  const cut = LevelEdits.applyStruct(l, { cells: { '0,1': '#', '4,1': '#' } });
  assert.match([...LevelEdits.check(cut)].join(), /не дойти до/);
  assert.match([...LevelEdits.check(LevelEdits.applyStruct(l, { loot: { c: { i: 1, j: 1, dx: 0, dy: 0 } } }))].join(), /вещь c стоит в стене/);
  const lever = Object.assign({}, l, { map: ['..#', '..#', '..#'], gates: [{ id: 'g', kind: 'grate', i: 1, j: 1, ni: 2, nj: 1, lever: { i: 2, j: 2, dir: 0 } }] });
  assert.match([...LevelEdits.check(lever)].join(), /рычаг или кнопку g не достать/);
});

test('формат строения: диапазоны и круговая запись', () => {
  const src = { 1: { cells: { '2,0': '.', '3,4': ':' }, rooms: { R: { vault: 300.4, inset: { n: 60.2, e: 0 } }, Q: {} }, loot: { c1: { i: 1, j: 1, dx: 0.12345, dy: 0, facing: 2 } }, gates: { g1: { lever: { i: 1, j: 2, dir: 3, hidden: true } }, g2: { lever: { i: 4, j: 2, dir: 0, hidden: false, u: -66.14, y: 20 } } }, spots: { s1: { i: 2, j: 2, dx: 0, dy: 0, facing: 1, a: 30.04 } }, doors: { '1,1>1,0': 'secret' }, dummies: { R: { i: 2, j: 1, facing: 0 } } } };
  const c = cleanEdits(src);
  assert.ok(c.ok, c.error);
  assert.deepEqual(c.value[1].gates, { g1: { lever: { i: 1, j: 2, dir: 3, hidden: true } }, g2: { lever: { i: 4, j: 2, dir: 0, hidden: false, u: -66.1, y: 20 } } }, 'место рычага на стене');
  assert.equal(c.value[1].spots.s1.a, 30, 'поворот сундука');
  assert.deepEqual(c.value[1].rooms, { R: { vault: 300, inset: { n: 60 } } });
  const ctx = vm.createContext({});
  vm.runInContext(formatEdits(c.value).replace('const LEVEL_EDITS', 'globalThis.LEVEL_EDITS'), ctx);
  assert.deepEqual(cleanEdits(JSON.parse(JSON.stringify(ctx.LEVEL_EDITS))).value, c.value);
  for (const bad of [{ cells: { '2,0': 'x' } }, { cells: { a: '#' } }, { rooms: { R: { vault: 2000 } } }, { rooms: { R: { inset: { n: 999 } } } }, { loot: { c: { i: -1, j: 0 } } }, { gates: { g: {} } }, { gates: { g: { lever: { i: 1, j: 1, dir: 0, u: 900 } } } }, { loot: { c: { i: 1, j: 1, a: 999 } } }, { doors: { '1,1>1,0': 'glass' } }, { dummies: { R: { i: 1, j: 1 } } }]) assert.equal(cleanEdits({ 1: bad }).ok, false, JSON.stringify(bad));
});

// A kind of prop the catalog does not name cannot be placed; a name without a builder would place nothing.
test('каталог редактора: каждый вид предмета из Arch3D и Props3D назван, лишних нет', () => {
  const read = (p) => fs.readFileSync(new URL('../' + p, import.meta.url), 'utf8');
  const arch = read('js/Arch3D.js'), props = read('js/Props3D.js'), cat = read('_utils/levels/catalog.js'), house = read('js/HouseWays3D.js');
  const kinds = (s) => [...s.matchAll(/^ {12}(\w+): \(/gm)].map(m => m[1]);
  const built = new Set([...kinds(arch.slice(arch.indexOf('const T = {'), arch.indexOf('Object.assign(T'))), ...kinds(props.slice(props.indexOf('    kit(k) {'))), ...kinds(house.slice(house.indexOf('    kit(k) {')))]);
  const named = new Set([...cat.slice(cat.indexOf('LEVEL_CATALOG'), cat.indexOf('LEVEL_PARAMS')).matchAll(/(\w+): '/g)].map(m => m[1]));
  assert.ok(built.size > 80, 'видов ' + built.size);
  assert.deepEqual([...built].filter(k => !named.has(k)), [], 'вид без имени в каталоге');
  assert.deepEqual([...named].filter(k => !built.has(k)), [], 'имя без вида');
});

// 2026-11-25 every house cellar of tier 1 leads up into its house (tools/house-ways.mjs): against a solid wall, the hole
// and the room of the house over it inside the cell, the two layouts furnished alike.
test('ходы наверх из погребов: у стены, дыра и комната дома в своей клетке; планы A и B обставлены одинаково', () => {
  const h = loadScripts(['js/Constants.js', 'js/Levels.js', 'js/LevelsTier1.js', 'js/LevelsDeep.js', 'js/HouseWays3D.js']);
  const H = h.get('HouseWays3D'), T = h.get('LEVEL_TIERS')[1], D = [[0, -1], [1, 0], [0, 1], [-1, 0]];
  for (const l of [T.A, T.B]) {
    const ways = l.props.filter(p => p.t.startsWith('house_'));
    assert.ok(ways.length >= 24, l.name + ': ходов ' + ways.length);
    assert.equal(new Set(ways.map(w => w.i + ',' + w.j + ',' + w.t)).size, ways.length, 'ход стоит дважды');
    for (const w of ways) {
      const [dx, dy] = D[w.r];
      assert.equal(l.map[w.j + dy][w.i + dx], '#', w.t + ' ' + w.i + ',' + w.j + ': стена за ним не сплошная');
      for (const r of [H.hole(w), H.room(w)]) {
        if (!r) continue;
        const [x0, y0, x1, y1] = H.toMap(w, r, 800);
        assert.ok(x0 >= w.i * 800 - 1 && x1 <= (w.i + 1) * 800 + 1 && y0 >= w.j * 800 - 1 && y1 <= (w.j + 1) * 800 + 1, w.t + ' ' + w.i + ',' + w.j + ': выходит за клетку');
      }
    }
  }
  // the same furniture in both layouts: a cellar is dressed by hand once (the keys the edits hold on to)
  const keys = (l) => new Set(LevelEdits.keysOf(l.props, LevelEdits.key)), a = keys(T.A), b = keys(T.B);
  assert.ok([...a].filter(k => b.has(k)).length / a.size > 0.6, 'общих предметов ' + [...a].filter(k => b.has(k)).length + ' из ' + a.size);
});
