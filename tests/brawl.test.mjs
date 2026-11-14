// Brawl.js — the «Зоны» exchange rules (M19, BB-01). The worked examples of brows-battles.md §9
// must come out exactly; the timeout must not spend anything; plus bots: doing nothing never wins,
// reading beats random zones, and each enemy has its own key.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { load, sim } from './brawl-bots.mjs';

// One forced enemy order: blows { zone: dmg } and a guarded zone.
const order = (blows, block, extra) => Object.assign({ act: 'strike', strikes: Object.entries(blows).map(([zone, dmg]) => ({ zone, dmg })), block }, extra || {});

test('пример A: удар прошёл, блок встал — 100 HP, 46 Ст., A=1, Z=1; враг −12', () => {
  const { Brawl } = load();
  const s = Brawl.start('marauder', { script: [order({ body: 12 }, 'arms')] });
  Brawl.resolve(s, { act: 'strike', atk: 'head', block: 'body' });
  const h = s.hero;
  assert.deepEqual([h.hp, h.st, h.a, h.z], [100, 46, 1, 1]);
  assert.equal(s.foe.hp, s.foe.hpMax - 12);
});

test('пример B: бинт под ударом — 20 → 35 → 23; с верным блоком 35 и −4 Ст.', () => {
  const { Brawl } = load();
  const s = Brawl.start('marauder', { hero: { hp: 20, bandages: 2, antidotes: 1 }, script: [order({ body: 12 }, 'head')] });
  Brawl.resolve(s, { act: 'bandage', atk: '', block: 'arms' });
  assert.deepEqual([s.hero.hp, s.hero.bandages], [23, 1]);
  const t = Brawl.start('marauder', { hero: { hp: 20, bandages: 2, antidotes: 1 }, script: [order({ body: 12 }, 'head')] });
  Brawl.resolve(t, { act: 'bandage', atk: '', block: 'body' });
  assert.deepEqual([t.hero.hp, t.hero.st, t.hero.z], [35, 46, 1]);
});

test('пример C: Тяжёлый в блок — враг −0 HP и −10 Ст., у героя −2 A и −10 Ст., новой A нет', () => {
  const { Brawl } = load();
  const s = Brawl.start('marauder', { script: [order({}, 'head')] });
  s.hero.a = 2;
  s.hero.st = 30;
  Brawl.resolve(s, { act: 'heavy', atk: 'head', block: 'body' });
  assert.deepEqual([s.foe.hp, s.foe.st, s.hero.a, s.hero.st], [s.foe.hpMax, s.foe.stMax - 10, 0, 20]);
  assert.equal(Brawl.can(s, 'heavy').ok, false, 'задержка и нет A');
});

test('пример D: таймаут не тратит бинт; второй подряд — отход; ручной ход сбрасывает счёт', () => {
  const { Brawl } = load();
  const s = Brawl.start('marauder', { script: [order({ legs: 12 }, 'head'), order({ legs: 12 }, 'head'), order({ legs: 12 }, 'head')] });
  Brawl.resolve(s, null);
  assert.deepEqual([s.hero.bandages, s.hero.hp, s.hero.a, s.hero.z, s.phase], [2, 88, 0, 0, 'choose']);
  assert.equal(s.hero.st, 50 - 12, 'без регенерации');
  Brawl.resolve(s, { act: 'strike', atk: 'arms', block: 'legs' });
  assert.equal(s.hero.timeouts, 0);
  Brawl.resolve(s, null);
  assert.equal(s.phase, 'choose', 'один таймаут после ручного хода — ещё не отход');
  const t = Brawl.start('goblin', { script: [order({ legs: 6 }, 'head'), order({ legs: 6 }, 'head')] });
  Brawl.resolve(t, null);
  Brawl.resolve(t, null);
  assert.equal(t.phase, 'retreated');
});

test('Стойкость: 0 — следующий размен без блока, после него не ниже 20; Перевести дух спасает', () => {
  const { Brawl } = load();
  const s = Brawl.start('marauder', { script: [order({ legs: 12 }, 'head'), order({ legs: 12 }, 'head'), order({}, 'head')] });
  s.hero.st = 4;
  Brawl.resolve(s, { act: 'strike', atk: 'arms', block: 'legs' });
  assert.deepEqual([s.hero.st, s.hero.broken, s.hero.hp], [0, true, 100]);
  Brawl.resolve(s, { act: 'strike', atk: 'arms', block: 'legs' });
  assert.equal(s.hero.hp, 88, 'блок сорван — удар в ту же зону прошёл');
  assert.deepEqual([s.hero.broken, s.hero.st], [false, 20]);
  const t = Brawl.start('marauder', { script: [order({ legs: 12 }, 'head')] });
  t.hero.st = 4;
  Brawl.resolve(t, { act: 'breathe', atk: '', block: 'legs' });
  assert.deepEqual([t.hero.st, t.hero.broken], [12, false]);
});

test('Гнилец: броня брюха 6; Сбить настрой на Замах — Размаха не будет; Гниль 2 × 3 и противоядие', () => {
  const { Brawl } = load();
  const s = Brawl.start('rotter', { seed: 5, script: [{ act: 'windup', strikes: [], block: '', buff: 'windup', half: 'high', open: true }] });
  s.hero.a = 1;
  s.hero.z = 1;
  Brawl.resolve(s, { act: 'unsettle', atk: 'body', block: 'head' });
  assert.equal(s.foe.hp, s.foe.hpMax - 6, 'меч вязнет: 12 − 6');
  assert.notEqual(s.foe.plan.act, 'swing');
  const t = Brawl.start('rotter', { seed: 5, script: [{ act: 'windup', strikes: [], block: '', buff: 'windup', half: 'low', open: true }] });
  Brawl.resolve(t, { act: 'strike', atk: 'head', block: 'head' });
  assert.equal(t.foe.plan.act, 'swing');
  assert.ok(['body', 'legs'].includes(t.foe.plan.strikes[0].zone), 'Замах вниз → Размах в низ');
  const u = Brawl.start('rotter', { script: [order({ arms: 5 }, 'head', { rot: true, strikes: [{ zone: 'arms', dmg: 5, rot: true }] }), order({}, 'head'), order({}, 'head')] });
  Brawl.resolve(u, { act: 'strike', atk: 'legs', block: 'legs' });
  assert.deepEqual([u.hero.hp, u.hero.poison], [100 - 5 - 2, 2]);
  Brawl.resolve(u, { act: 'antidote', atk: '', block: 'legs' });
  assert.deepEqual([u.hero.hp, u.hero.poison, u.hero.antidotes], [93, 0, 0]);
});

test('взаимный нокаут — поражение без награды; Мародёр: подрезал ноги — пойман, иначе ушёл', () => {
  const { Brawl } = load();
  const s = Brawl.start('marauder', { hero: { hp: 5, bandages: 0, antidotes: 0 }, script: [order({ head: 12 }, 'legs')] });
  s.foe.hp = 5;
  Brawl.resolve(s, { act: 'strike', atk: 'arms', block: 'body' });
  assert.deepEqual([s.phase, s.mutual], ['lost', true]);
  const run = (atk) => {
    const t = Brawl.start('marauder', { seed: 2 });
    t.foe.hp = 18;
    Brawl.plan(t);
    assert.equal(t.foe.plan.act, 'flee');
    Brawl.resolve(t, { act: 'strike', atk, block: 'body' });
    return t;
  };
  const caught = run('legs');
  assert.deepEqual([caught.phase, caught.foe.caught, caught.foe.hp], ['choose', true, 6]);
  assert.equal(run('head').phase, 'fled');
});

test('боты: бездействие не побеждает; чтение выигрывает чаще и теряет меньше HP, чем случайные зоны; у каждого врага свой ключ', () => {
  const { Brawl } = load();
  for (const enemy of ['goblin', 'rotter', 'marauder']) {
    const idle = sim(Brawl, enemy, 'idle', 60), random = sim(Brawl, enemy, 'random', 300), own = sim(Brawl, enemy, enemy, 300);
    assert.equal(idle.win, 0, enemy + ': бездействие');
    assert.ok(own.win >= 0.95, enemy + ': читающий бот выигрывает ' + own.win);
    assert.ok(own.hpLost <= random.hpLost * 0.7, enemy + ': чтение ' + own.hpLost.toFixed(1) + ' HP против случайных ' + random.hpLost.toFixed(1));
    assert.ok(own.hpLost <= 45, enemy + ': читающий бот теряет ' + own.hpLost.toFixed(1) + ' HP');
    for (const other of ['goblin', 'rotter', 'marauder']) {
      if (other === enemy) continue;
      const x = sim(Brawl, enemy, other, 300);
      assert.ok(x.hpLost > own.hpLost + 10 || x.win < own.win - 0.2, enemy + ': ключ «' + other + '» не должен работать как свой (' + x.hpLost.toFixed(1) + ' / ' + own.hpLost.toFixed(1) + ' HP)');
    }
  }
});
