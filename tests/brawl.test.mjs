// Brawl.js — the «Зоны» exchange rules (M19, BB-01, after PT-11: the four zones only). A blow into
// the covered zone is stopped, any other lands minus the zone's armor, both at once; each enemy's
// way to attack and defend; bots: standing still and random zones lose more than reading, and each
// enemy has its own key. PT-12: the kits — stances, multipliers, crits, an axe through a guard;
// #50: weapons with a shield at half, crits only when all blows land, one knife, sweeps, a rest, a skipped turn.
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
  assert.equal(JSON.stringify([last.hero.atk, last.hero.landed, last.foe.atk, last.foe.landed, last.foe.block]), JSON.stringify([['head'], false, ['legs'], ['legs'], 'head']));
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

test('Гнилец: удар в корпус вязнет (вполсилы: 12 → 6); на Замахе не бьёт и не закрывается; Размах — в показанную половину', () => {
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

// --- PT-12: the hero's kit ------------------------------------------------------------------

// One exchange with a kit against a forced enemy order: the history entry.
const once = (Brawl, kit, ord, foe, enemy) => {
  const s = Brawl.start(enemy || 'marauder', { seed: 1, kit, script: [foe] });
  Brawl.resolve(s, ord);
  return s.history[0];
};
const dmgs = (x) => JSON.stringify(x.hero.blows.map(b => b.dmg));

test('снаряжение: у любых двух рук есть набор, у стоек верные числа, G перебирает все; пары без набора — удар и блок', () => {
  const { Brawl, KITS, CYCLE } = load();
  const items = ['fist', 'sword', 'knife', 'axe', 'shield'];
  for (const r of items) for (const l of items) {
    if (r === 'shield' && l === 'shield') continue;
    const key = Brawl.kitKey(r, l);
    assert.ok(KITS[key] && KITS[key].stances.length >= 2, r + ' + ' + l + ' → ' + key);
  }
  assert.equal(Brawl.kitKey('shield', 'sword'), 'sword+shield');
  assert.equal(Brawl.kitKey('', ''), 'fist+fist');
  assert.equal(Brawl.kitKey('knife', 'axe2h'), 'axe2h');
  const n = Object.keys(KITS).length;
  assert.equal(new Set(CYCLE.map(([r, l]) => Brawl.kitKey(r, l))).size, n);
  for (const [key, k] of Object.entries(KITS)) {
    assert.equal(new Set(k.stances.map(x => x.id)).size, k.stances.length, key);
    for (const st of k.stances) {
      assert.ok(st.a + st.b >= 1 && st.a <= 4 && st.b <= 2, key + ' ' + st.id);
      assert.ok(st.a === 0 || st.blows.length >= 1, key + ' ' + st.id);
      assert.ok(st.guard == null || (st.guard > 0 && st.guard <= 100), key + ' ' + st.id);
    }
  }
  const odd = Brawl.kitKey('shield', 'shield');
  assert.deepEqual([odd, KITS[odd].stances.length, KITS[odd].stances[0].a, KITS[odd].stances[0].b], ['shield+shield', 1, 1, 1]);
});

test('меч: два удара по ½, два блока без штрафа; лишняя зона сверх стойки не бьёт', () => {
  const { Brawl } = load();
  const foe = order({ head: 10 }, 'legs');
  assert.equal(dmgs(once(Brawl, 'sword+fist', { stance: 'a2', atk: ['head', 'arms'], block: [] }, foe)), '[6,6]');
  assert.equal(once(Brawl, 'sword+fist', { stance: 'b2', atk: [], block: ['head', 'body'] }, foe).foe.dmg, 0);
  const x = once(Brawl, 'sword+fist', { stance: 'a1b1', atk: ['head', 'arms'], block: ['body'] }, foe);
  assert.equal(JSON.stringify([x.hero.atk, x.hero.dmg, x.foe.dmg]), JSON.stringify([['head'], 12, 10]));
});

test('оружие со щитом (#50): удар вполсилы и два блока; два удара вполсилы и блок', () => {
  const { Brawl } = load();
  const x = once(Brawl, 'sword+shield', { stance: 'a1b2', atk: 'arms', block: ['head', 'body'] }, order({ head: 10 }, 'legs'));
  assert.deepEqual([x.hero.dmg, x.foe.dmg], [6, 0]);
  assert.equal(dmgs(once(Brawl, 'sword+shield', { stance: 'a2b1', atk: ['head', 'arms'], block: 'legs' }, order({ head: 10 }, 'legs'))), '[6,6]');
  assert.equal(once(Brawl, 'axe+shield', { stance: 'a1b2', atk: 'legs', block: ['head', 'body'] }, order({}, 'legs')).hero.dmg, 2, 'топор вполсилы, сквозь блок 35%: 7 × 0,35');
});

test('два ножа (#50): крит только если ни один удар не ушёл в блок; один удар — всегда крит; четыре — без крита', () => {
  const { Brawl } = load();
  const open = { act: 'strike', strikes: [], block: '' };
  const one = once(Brawl, 'knife+knife', { stance: 'a1b1', atk: 'head', block: 'body' }, open);
  assert.deepEqual([one.hero.dmg, one.hero.blows[0].crit], [10, true]);
  assert.equal(dmgs(once(Brawl, 'knife+knife', { stance: 'a4', atk: ['head', 'arms', 'body', 'legs'] }, order({}, 'body'))), '[5,5,0,5]');
  let both = 0, half = 0;
  for (let seed = 1; seed <= 300; seed++) {
    const s = Brawl.start('marauder', { seed, kit: 'knife+knife', script: [open, order({}, 'legs')] });
    Brawl.resolve(s, { stance: 'a2b1', atk: ['head', 'arms'], block: 'body' });
    both += s.history[0].hero.blows.filter(b => b.crit).length;
    Brawl.resolve(s, { stance: 'a2b1', atk: ['head', 'legs'], block: 'body' });
    half += s.history[1].hero.blows.filter(b => b.crit).length;
  }
  assert.ok(both / 600 > 0.42 && both / 600 < 0.58, 'оба прошли — крит ' + both + ' из 600');
  assert.equal(half, 0, 'один ушёл в блок — крита нет');
});

test('один нож (#50): три удара по трети без блока; два — крит, если оба прошли, блок 75%; один — всегда крит и сквозь блок 30%', () => {
  const { Brawl, KITS } = load();
  assert.equal(KITS['knife+fist'].stances.map(x => x.a + '+' + x.b).sort().join(' '), '1+1 2+1 3+0');
  const open = { act: 'strike', strikes: [], block: '' };
  const three = once(Brawl, 'knife+fist', { stance: 'a3', atk: ['head', 'arms', 'body'], block: 'legs' }, open);
  assert.deepEqual([dmgs(three), three.hero.block.length, three.hero.blows.some(b => b.crit)], ['[2,2,2]', 0, false]);
  const cut1 = once(Brawl, 'knife+fist', { stance: 'a1b1', atk: 'legs', block: 'head' }, order({ head: 10 }, 'legs'));
  assert.deepEqual([cut1.hero.dmg, cut1.hero.blows[0].cleave, cut1.foe.dmg], [3, true, 3], 'крит 10 × 30% сквозь блок; блок 75%: 10 → 3');
  assert.equal(once(Brawl, 'knife+fist', { stance: 'a1b1', atk: 'head', block: 'body' }, open).hero.dmg, 10);
});

test('двуручный меч (#50): удар 15 и блок; размах по трём соседним зонам по 5 — через ход', () => {
  const { Brawl } = load();
  assert.deepEqual([Brawl.spanFrom('head', 3), Brawl.spanFrom('arms', 3), Brawl.spanFrom('body', 3), Brawl.spanFrom('legs', 3)].map(x => x.join(' ')),
    ['head arms body', 'head arms body', 'arms body legs', 'arms body legs']);
  assert.deepEqual(['head', 'arms', 'body', 'legs'].map(z => Brawl.spanFrom(z, 2).join(' ')), ['head arms', 'arms body', 'body legs', 'body legs']);
  const open = { act: 'strike', strikes: [], block: '' };
  assert.equal(once(Brawl, 'sword2h', { stance: 'a1b1', atk: 'head', block: 'body' }, open).hero.dmg, 15);
  const s = Brawl.start('marauder', { seed: 2, kit: 'sword2h', script: [open, open, open] });
  Brawl.resolve(s, { stance: 'sweep', atk: ['legs'], block: 'head' });
  assert.equal(JSON.stringify([s.history[0].hero.atk, s.history[0].hero.blows.map(b => b.dmg)]), JSON.stringify([['arms', 'body', 'legs'], [5, 5, 5]]));
  assert.equal(Brawl.ready(s, 'sweep'), false, 'следующий размен — размах отдыхает');
  Brawl.resolve(s, { stance: 'sweep', atk: ['legs'], block: 'head' });
  assert.equal(s.history[1].hero.stance, 'a1b1', 'просил размах — получил обычный удар');
  assert.equal(Brawl.ready(s, 'sweep'), true, 'через ход размах снова готов');
  Brawl.resolve(s, { stance: 'sweep', atk: ['head'], block: 'head' });
  assert.equal(s.history[2].hero.stance, 'sweep');
});

test('двуручный топор (#50): две соседние зоны по 9, блок врага не пробивает; «Всем весом» по 10, сквозь блок 30%, потом пропуск хода', () => {
  const { Brawl } = load();
  const x = once(Brawl, 'axe2h', { stance: 'a2b1', atk: ['arms'], block: 'head' }, order({}, 'body'));
  assert.equal(JSON.stringify([x.hero.atk, x.hero.blows.map(b => b.dmg)]), JSON.stringify([['arms', 'body'], [9, 0]]));
  const s = Brawl.start('marauder', { seed: 2, kit: 'axe2h', script: [order({}, 'legs'), order({ head: 10 }, 'arms'), order({ head: 10 }, 'arms')] });
  Brawl.resolve(s, { stance: 'heavy', atk: ['body'], block: 'head' });
  assert.equal(JSON.stringify(s.history[0].hero.blows.map(b => b.zone + ':' + b.dmg)), JSON.stringify(['body:10', 'legs:3']));
  assert.equal(s.hero.skip, 1);
  Brawl.resolve(s, { stance: 'a2b1', atk: ['head'], block: 'head' });
  const h = s.history[1];
  assert.deepEqual([h.hero.skip, h.hero.atk.length, h.hero.block.length, h.foe.dmg], [true, 0, 0, 10], 'пропуск: ни удара, ни блока — его удар в голову прошёл');
  Brawl.resolve(s, { stance: 'a2b1', atk: ['head'], block: 'head' });
  assert.deepEqual([s.history[2].hero.skip, s.history[2].foe.dmg, s.history[2].hero.atk.length], [false, 0, 2], 'дальше — снова в бою');
});

test('Гнилец: брюхо берёт половину любого удара; Мародёр закрывает одну из зон прошлых ударов', () => {
  const { Brawl } = load();
  assert.equal(once(Brawl, 'fist+fist', { stance: 'a1b1', atk: 'body', block: 'legs' }, order({}, 'head'), 'rotter').hero.dmg, 2);
  assert.equal(once(Brawl, 'axe+fist', { stance: 'a1b1', atk: 'body', block: 'legs' }, order({}, 'head'), 'rotter').hero.dmg, 7);
  let read = 0;
  for (let seed = 1; seed <= 200; seed++) {
    const s = Brawl.start('marauder', { seed, kit: 'sword+sword' });
    Brawl.resolve(s, { stance: 'a2', atk: ['head', 'legs'] });
    if (['head', 'legs'].includes(s.foe.plan.block)) read++;
  }
  assert.ok(read / 200 > 0.8, 'закрыл одну из ваших зон ' + read + ' из 200');
});
