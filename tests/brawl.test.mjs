// Brawl.js — the «Зоны» exchange rules (M19, BB-01, after PT-11: the four zones only). A blow into
// the covered zone is stopped, any other lands minus the zone's armor, both at once; each enemy's
// way to attack and defend; bots: standing still and random zones lose more than reading, and each
// enemy has its own key.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { load, sim } from './brawl-bots.mjs';

// One forced enemy order: blows { zone: dmg } and a guarded zone.
const order = (blows, block, extra) => Object.assign({ act: 'strike', strikes: Object.entries(blows).map(([zone, dmg]) => ({ zone, dmg })), block }, extra || {});

test('размен: удар мимо блока проходит, в блок — нет; оба удара одновременно', () => {
  const { Brawl } = load();
  const s = Brawl.start('marauder', { script: [order({ body: 10 }, 'arms'), order({ legs: 10 }, 'head')] });
  Brawl.resolve(s, { atk: 'head', block: 'body' });
  assert.deepEqual([s.hero.hp, s.foe.hp], [100, 66 - 12], 'его удар в блок, мой — прошёл');
  Brawl.resolve(s, { atk: 'head', block: 'body' });
  assert.deepEqual([s.hero.hp, s.foe.hp], [90, 54], 'мой удар в его блок, его — прошёл');
  const last = s.history[1];
  assert.equal(JSON.stringify([last.hero.atk, last.hero.landed, last.foe.atk, last.foe.landed, last.foe.block]), JSON.stringify(['head', false, ['legs'], ['legs'], 'head']));
});

test('взаимный нокаут — поражение без награды', () => {
  const { Brawl } = load();
  const s = Brawl.start('marauder', { hero: { hp: 5 }, script: [order({ head: 10 }, 'legs')] });
  s.foe.hp = 5;
  Brawl.resolve(s, { atk: 'arms', block: 'body' });
  assert.deepEqual([s.phase, s.mutual], ['lost', true]);
});

test('гоблин: два ножа в разные зоны, до головы не достаёт; не закрывает одно и то же дважды почти никогда', () => {
  const { Brawl } = load();
  let repeats = 0, n = 0;
  for (let seed = 1; seed <= 200; seed++) {
    const s = Brawl.start('goblin', { seed });
    for (let k = 0; k < 6 && s.phase === 'choose'; k++) {
      const pl = s.foe.plan, zones = pl.strikes.map(x => x.zone);
      assert.equal(zones.length, 2);
      assert.notEqual(zones[0], zones[1]);
      assert.ok(!zones.includes('head'), 'нож до головы не достаёт');
      if (s.foe.lastBlock) { n++; if (pl.block === s.foe.lastBlock) repeats++; }
      Brawl.resolve(s, { atk: 'arms', block: 'legs' });
    }
  }
  assert.ok(repeats / n < 0.1, 'повторы блока ' + repeats + ' из ' + n);
});

test('Гнилец: удар в корпус вязнет (12 − 6); на Замахе не бьёт и не закрывается; Размах — в показанную половину', () => {
  const { Brawl } = load();
  const s = Brawl.start('rotter', { script: [order({ arms: 6 }, 'head')] });
  Brawl.resolve(s, { atk: 'body', block: 'legs' });
  assert.equal(s.foe.hp, 72 - 6);
  for (const half of ['high', 'low']) {
    const t = Brawl.start('rotter', { seed: 5, script: [{ act: 'windup', strikes: [], block: '', windup: half, open: true }] });
    Brawl.resolve(t, { atk: 'head', block: 'body' });
    assert.deepEqual([t.hero.hp, t.foe.hp], [100, 60], 'замах: не бил и не закрывался');
    const pl = t.foe.plan;
    assert.equal(pl.act, 'swing');
    assert.equal(Brawl.visible(t).half, half);
    assert.ok((half === 'high' ? ['head', 'arms'] : ['body', 'legs']).includes(pl.strikes[0].zone));
  }
});

test('Мародёр: при 30% HP пятится 1–2 размена и уходит; удар по ногам ловит — дальше бьётся до конца', () => {
  const { Brawl } = load();
  const counts = new Set();
  for (let seed = 1; seed <= 40; seed++) {
    const s = Brawl.start('marauder', { seed, script: [order({ head: 10 }, 'arms')] });
    s.foe.hp = 31;
    Brawl.resolve(s, { atk: 'head', block: 'body' });
    assert.equal(s.foe.hp, 19, '19 из 66 — меньше 30%');
    assert.ok([1, 2].includes(s.foe.flee), 'уйдёт через 1–2 размена');
    counts.add(s.foe.flee);
    const v = Brawl.visible(s);
    assert.equal(v.act, 'back');
    assert.equal(s.foe.plan.strikes.length, 0, 'пятясь, не бьёт');
    const left = s.foe.flee;
    for (let k = 0; k < left; k++) Brawl.resolve(s, { atk: s.foe.plan.block === 'head' ? 'arms' : 'head', block: 'body' });
    assert.ok(['fled', 'won'].includes(s.phase), 'не подрезали — ушёл (или добит): ' + s.phase);
  }
  assert.deepEqual([...counts].sort(), [1, 2]);
  const t = Brawl.start('marauder', { seed: 3, script: [order({ head: 10 }, 'arms'), { act: 'back', strikes: [], block: 'head', open: true }] });
  t.foe.hp = 31;
  Brawl.resolve(t, { atk: 'head', block: 'body' });
  t.foe.flee = 1;
  Brawl.resolve(t, { atk: 'legs', block: 'body' });
  assert.deepEqual([t.phase, t.foe.caught, t.foe.flee, t.foe.hp], ['choose', true, 0, 7]);
  assert.equal(t.foe.plan.act, 'strike', 'пойман — снова бьёт');
});

test('боты: стоять на месте и случайные зоны теряют больше, чем чтение; у каждого врага свой ключ', () => {
  const { Brawl } = load();
  for (const enemy of ['goblin', 'rotter', 'marauder']) {
    const own = sim(Brawl, enemy, enemy, 300), still = sim(Brawl, enemy, 'still', 300), random = sim(Brawl, enemy, 'random', 300);
    const tag = enemy + ': чтение ' + own.hpLost.toFixed(1) + ' HP, ' + (own.win * 100).toFixed(0) + '%';
    assert.ok(own.win >= 0.95, tag);
    assert.ok(own.hpLost <= 40, tag);
    assert.ok(own.hpLost <= random.hpLost * 0.75, tag + ' против случайных ' + random.hpLost.toFixed(1));
    assert.ok(still.hpLost > own.hpLost + 8 || still.win < own.win - 0.2, tag + ' против стоящего ' + still.hpLost.toFixed(1));
    for (const other of ['goblin', 'rotter', 'marauder']) {
      if (other === enemy) continue;
      const x = sim(Brawl, enemy, other, 300);
      assert.ok(x.hpLost > own.hpLost + 10 || x.win < own.win - 0.2, tag + ': ключ «' + other + '» — ' + x.hpLost.toFixed(1) + ' HP');
    }
  }
});
