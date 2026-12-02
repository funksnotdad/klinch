// The Chronicle (js/Chronicle.js): what is written, counted, kept and shown in a tab. It lives in the save,
// so a slip here quietly breaks every saved game's log.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadScripts } from './browser-scripts.mjs';

const fresh = () => {
  const page = loadScripts(['js/Constants.js', 'js/Chronicle.js']);
  const C = page.get('Chronicle');
  C.prefs = { off: {}, tab: 'all', big: false };
  C.bind([]);
  return { C, max: page.get('CHRONICLE_MAX'), chars: page.get('CHRONICLE_ROW_CHARS') };
};

test('запись берёт тип из источника, ярус и Луну из at()', () => {
  const { C } = fresh();
  C.at({ tier: 2, moon: 3 });
  const e = C.add('room', 'Колонный зал');
  assert.equal(e.type, 'place');
  assert.equal(e.tier, 2);
  assert.equal(e.moon, 3);
  assert.equal(C.add('world', 'Где-то сыплется песок').type, 'world', 'голый тип пишется как есть');
  assert.equal(C.add('roll', 'Отмычка: 14 против 12').type, 'roll');
  assert.equal(C.add('что-то новое', 'текст').type, 'deed', 'незнакомый источник идёт в Дела');
  assert.equal(C.add('deed', '   '), null, 'пустая строка не пишется');
});

test('одинаковая строка подряд считается, а не повторяется', () => {
  const { C } = fresh();
  for (let k = 0; k < 3; k++) C.add('deed', 'Не тот рычаг.');
  assert.equal(C.list.length, 1);
  assert.equal(C.label(C.list[0]), 'Не тот рычаг. (3 раза)');
  for (let k = 0; k < 2; k++) C.add('deed', 'Не тот рычаг.');
  assert.equal(C.label(C.list[0]), 'Не тот рычаг. (5 раз)');
  C.sep('Ярус I, Луна I');
  C.sep('Ярус I, Луна I');
  assert.equal(C.list.length, 2, 'разделитель не повторяется и не считается');
  assert.equal(C.list[1].n, 1);
});

test('хранит последние CHRONICLE_MAX записей в том же массиве', () => {
  const { C, max } = fresh();
  const list = [];
  C.bind(list);
  for (let k = 0; k < max + 25; k++) C.add('deed', 'шаг ' + k);
  assert.equal(list.length, max, 'массив профиля обрезан на месте');
  assert.equal(list[0].text, 'шаг 25');
});

test('state пишет только перемену, ключ общий для двух источников, помнит после перезагрузки', () => {
  const { C } = fresh();
  assert.ok(C.state('room', 'r1', 'Колонный зал'));
  assert.equal(C.state('room', 'r1', 'Колонный зал'), null);
  C.state('room', 'corr', 'Коридор', 'corridor');            // the corridor is off by default: not written
  assert.equal(C.list.length, 1);
  assert.ok(C.state('room', 'r1', 'Колонный зал'), 'вернулся в ту же комнату через коридор');
  const saved = C.list;
  C.bind(saved);                                              // a reload: the same entries, the memory is gone
  assert.equal(C.state('room', 'r1', 'Колонный зал'), null, 'последнее значение взято из записей');
  assert.ok(C.state('room', 'r2', 'Склад'));
});

test('выключенный источник не пишется, коридор выключен сразу', () => {
  const { C } = fresh();
  assert.equal(C.enabled('corridor'), false);
  assert.equal(C.enabled('room'), true);
  C.prefs.off.room = true;
  C.prefs.off.corridor = false;
  assert.equal(C.add('room', 'Склад'), null);
  assert.ok(C.add('corridor', 'Коридор'));
  assert.equal(C.enabled('sep'), true, 'разделитель не выключается');
});

test('вкладка показывает свой тип и разделители, последняя порция яркая', () => {
  // (the arrays come from the page's own realm: spread them before deepEqual)
  const { C } = fresh();
  C.sep('Ярус I, Луна I');
  C.add('roll', 'Отмычка: 9 против 12');
  C.list[1].t -= 60000;                                       // a minute ago
  C.add('deed', 'Вы садитесь к огню.');
  const rolls = C.lines('roll');
  assert.deepEqual([...rolls].map(x => x.tpl), ['chrRow_sep', 'chrRow_roll']);
  const all = C.lines('all');
  assert.deepEqual([...all].map(x => x.tpl), ['chrRow_sep', 'chrRow_roll', 'chrRowB_deed']);
});

test('перенос: ни одна строка не длиннее CHRONICLE_ROW_CHARS, хвост с отступом', () => {
  const { C, chars } = fresh();
  const text = 'Вы: голова 14 против КД 12, попали, -6 HP; руки 3 против КД 13, мимо. Закрыли корпус и ноги, враг бил дважды и оба раза в щит, щит выдержал.';
  const lines = C.wrap(text, chars);
  assert.ok(lines.length >= 2);
  for (const l of lines) assert.ok(l.length <= chars, l);
  assert.ok(lines[1].startsWith('  '));
  assert.equal(lines.map(l => l.trim()).join(' '), text);
  assert.deepEqual([...C.wrap('строка\nвторая', chars)], ['строка', 'вторая']);
});

test('размер рамки: не уже CHRONICLE_MIN_W и не больше экрана, сохранённое читается без мусора', () => {
  const { C } = fresh();
  assert.deepEqual({ ...C.clampSize(100, 50, 1000, 600) }, { w: 300, h: 120 });
  assert.deepEqual({ ...C.clampSize(5000, 5000, 1000, 600) }, { w: 1000, h: 600 });
  assert.equal(C.clampSize(400, 300, 200, 100).w, 300, 'экран уже минимума: всё равно 300');
  assert.equal(JSON.stringify(C.sizesFrom({ chrS: { w: 410, h: 200 }, chrB: { w: 'x', h: 1 }, other: { w: 1, h: 1 } })), '{"chrS":{"w":410,"h":200}}');
});
