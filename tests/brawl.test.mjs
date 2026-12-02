// Brawl.js — the «Зоны» exchange rules (M19, BB-01, after PT-11: the four zones only). A blow into
// the covered zone is stopped, any other lands minus the zone's armor, both at once; each enemy's
// way to attack and defend; bots: standing still and random zones lose more than reading, and each
// enemy has its own key. PT-12: the kits — stances, multipliers, crits, an axe through a guard;
// #50: weapons with a shield at half, crits only when all blows land, one knife, sweeps, a rest, a skipped turn.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { load, sim, simKit } from './brawl-bots.mjs';

// One forced enemy order: blows { zone: dmg } and a guarded zone.
const order = (blows, block, extra) => Object.assign({ act: 'strike', strikes: Object.entries(blows).map(([zone, dmg]) => ({ zone, dmg })), block }, extra || {});

test('размен: удар мимо блока проходит, в блок — нет; оба удара одновременно', () => {
  const { Brawl } = load();
  const s = Brawl.start('shade', { script: [order({ body: 10 }, 'arms'), order({ legs: 10 }, 'head')] });
  Brawl.resolve(s, { atk: 'head', block: 'body' });
  assert.deepEqual([s.hero.hp, s.foe.hp], [100, 66 - 12], 'его удар в блок, мой — прошёл');
  Brawl.resolve(s, { atk: 'head', block: 'body' });
  assert.deepEqual([s.hero.hp, s.foe.hp], [90, 54], 'мой удар в его блок, его — прошёл');
  const last = s.history[1];
  assert.equal(JSON.stringify([last.hero.atk, last.hero.landed, last.foe.atk, last.foe.landed, last.foe.block]), JSON.stringify([['head'], false, ['legs'], ['legs'], 'head']));
});

test('взаимный нокаут — поражение без награды', () => {
  const { Brawl } = load();
  const s = Brawl.start('shade', { hero: { hp: 5 }, script: [order({ head: 10 }, 'legs')] });
  s.foe.hp = 5;
  Brawl.resolve(s, { atk: 'arms', block: 'body' });
  assert.deepEqual([s.phase, s.mutual], ['lost', true]);
});

test('Шнырь: два ножа в разные зоны, до головы не достаёт; не закрывает одно и то же дважды почти никогда', () => {
  const { Brawl } = load();
  let repeats = 0, n = 0;
  for (let seed = 1; seed <= 200; seed++) {
    const s = Brawl.start('shnyr', { seed });
    for (let k = 0; k < 6 && s.phase === 'choose'; k++) {
      if (s.foe.broken) break;                 // PT 2026-11-20: his Стойкость broke on your guard — he kneels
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

test('Тень: при 30% HP пятится 1–2 размена и уходит; удар по ногам ловит — дальше бьётся до конца', () => {
  const { Brawl } = load();
  const counts = new Set();
  for (let seed = 1; seed <= 40; seed++) {
    const s = Brawl.start('shade', { seed, script: [order({ head: 10 }, 'arms')] });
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
  const t = Brawl.start('shade', { seed: 3, script: [order({ head: 10 }, 'arms'), { act: 'back', strikes: [], block: 'head', open: true }] });
  t.foe.hp = 31;
  Brawl.resolve(t, { atk: 'head', block: 'body' });
  t.foe.flee = 1;
  Brawl.resolve(t, { atk: 'legs', block: 'body' });
  assert.deepEqual([t.phase, t.foe.caught, t.foe.flee, t.foe.hp], ['choose', true, 0, 7]);
  assert.equal(t.foe.plan.act, 'strike', 'пойман — снова бьёт');
});

test('боты: стоять на месте и случайные зоны теряют больше, чем чтение; у каждого врага свой ключ', () => {
  const { Brawl } = load();
  for (const enemy of ['shnyr', 'rotter', 'shade']) {
    const own = sim(Brawl, enemy, enemy, 300), still = sim(Brawl, enemy, 'still', 300), random = sim(Brawl, enemy, 'random', 300);
    const tag = enemy + ': чтение ' + own.hpLost.toFixed(1) + ' HP, ' + (own.win * 100).toFixed(0) + '%';
    assert.ok(own.win >= 0.95, tag);
    assert.ok(own.hpLost <= 40, tag);
    assert.ok(own.hpLost <= random.hpLost * 0.75, tag + ' против случайных ' + random.hpLost.toFixed(1));
    // PT 2026-11-20: the initiative lowered every side's damage; the gap is measured as a share too
    assert.ok(still.hpLost > own.hpLost + 8 || still.hpLost > own.hpLost * 1.2 || still.win < own.win - 0.2, tag + ' против стоящего ' + still.hpLost.toFixed(1));
    for (const other of ['shnyr', 'rotter', 'shade']) {
      if (other === enemy) continue;
      const x = sim(Brawl, enemy, other, 300);
      assert.ok(x.hpLost > own.hpLost + 10 || x.win < own.win - 0.2, tag + ': ключ «' + other + '» — ' + x.hpLost.toFixed(1) + ' HP');
    }
  }
});

// --- PT-12: the hero's kit ------------------------------------------------------------------

// One exchange with a kit against a forced enemy order: the history entry.
const once = (Brawl, kit, ord, foe, enemy) => {
  const s = Brawl.start(enemy || 'shade', { seed: 1, kit, script: [foe] });
  Brawl.resolve(s, ord);
  return s.history[0];
};
const dmgs = (x) => JSON.stringify(x.hero.blows.map(b => b.dmg));

test('снаряжение: у любых двух рук есть набор, у стоек верные числа, G перебирает все; пары без набора — удар и блок', () => {
  const { Brawl, KITS, CYCLE, BASE } = load();
  const items = ['fists', 'swords', 'knives', 'axes', 'shields'].map(g => BASE[g]);
  for (const r of items) for (const l of items) {
    if (r === BASE.shields && l === BASE.shields) continue;
    const key = Brawl.kitKey(r, l);
    assert.ok(KITS[key] && KITS[key].stances.length >= 2, r + ' + ' + l + ' → ' + key);
  }
  assert.equal(Brawl.kitKey(BASE.shields, BASE.swords), 'swords+shields');
  assert.equal(Brawl.kitKey('', ''), 'fists+fists');
  assert.equal(Brawl.kitKey(BASE.knives, BASE.axes2h), 'axes2h');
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
  const odd = Brawl.kitKey(BASE.shields, BASE.shields);
  assert.deepEqual([odd, KITS[odd].stances.length, KITS[odd].stances[0].a, KITS[odd].stances[0].b], ['shields+shields', 1, 1, 1]);
});

test('группы: новое оружие сразу в наборах своей группы и бьёт своими числами; набор на сам предмет — главнее группового', () => {
  const { Brawl, DB, index, KITS, BASE } = load();
  const sword = DB.items.find(x => x.id === BASE.swords);
  DB.items.push(Object.assign({}, sword, { id: 'steel_sword', name: 'Стальной меч', dmg: 14 }));
  DB.items.push(Object.assign({}, DB.items.find(x => x.id === BASE.knives), { id: 'dagger', name: 'Кинжал', dmg: 7 }));
  index(DB);
  assert.equal(Brawl.kitKey('steel_sword', BASE.shields), 'swords+shields');
  assert.equal(Brawl.kitKey(BASE.axes, 'steel_sword'), 'swords+axes');
  assert.equal(Brawl.kitKey('dagger', 'dagger'), 'knives+knives');
  const hit = (kit, hands, ord, foe) => {
    const s = Brawl.start('shade', { seed: 1, kit, hands, script: [foe] });
    Brawl.resolve(s, ord);
    return JSON.stringify(s.history[0].hero.blows.map(b => b.w + ':' + b.dmg));
  };
  const open = { act: 'strike', strikes: [], block: '' };
  assert.equal(hit('swords+shields', ['steel_sword', BASE.shields], { stance: 'a1b2', atk: 'head', block: ['arms', 'body'] }, open), JSON.stringify(['steel_sword:7']), 'со щитом вполсилы: 14 → 7');
  assert.equal(hit('swords+swords', ['steel_sword', BASE.swords], { stance: 'a2', atk: ['head', 'arms'] }, open),
    JSON.stringify(['steel_sword:17', BASE.swords + ':14']), 'два меча: каждый своим уроном, оба прошли — ×1,2 (14 → 17, 12 → 14)');
  assert.equal(hit('swords+knives', [BASE.swords, 'dagger'], { stance: 'a2', atk: ['head', 'arms'] }, open).includes('dagger:'), true, 'второй удар — кинжалом из левой руки');
  // A kit of the very item: the steel sword with any knife has its own stance.
  DB.kits.push({ id: 'steel_sword+knives', hands: ['steel_sword', 'knives'], name: 'Стальной меч и нож', trait: '', stances: [
    { id: 'lunge', label: 'Выпад', a: 1, b: 1, blows: [{ w: 'steel_sword', mul: 1.5 }] }] });
  index(DB);
  assert.equal(Brawl.kitKey('steel_sword', 'dagger'), 'steel_sword+knives');
  assert.equal(Brawl.kitKey(BASE.swords, 'dagger'), 'swords+knives', 'обычный меч — по-прежнему групповой набор');
  assert.equal(KITS['steel_sword+knives'].stances[0].id, 'lunge');
});

test('меч: два удара по ½, два блока без штрафа; лишняя зона сверх стойки не бьёт', () => {
  const { Brawl } = load();
  const foe = order({ head: 10 }, 'legs');
  assert.equal(dmgs(once(Brawl, 'swords+fists', { stance: 'a2', atk: ['head', 'arms'], block: [] }, foe)), '[6,6]');
  assert.equal(once(Brawl, 'swords+fists', { stance: 'b2', atk: [], block: ['head', 'body'] }, foe).foe.dmg, 0);
  const x = once(Brawl, 'swords+fists', { stance: 'a1b1', atk: ['head', 'arms'], block: ['body'] }, foe);
  assert.equal(JSON.stringify([x.hero.atk, x.hero.dmg, x.foe.dmg]), JSON.stringify([['head'], 12, 10]));
});

test('оружие со щитом (#50): удар вполсилы и два блока; два удара вполсилы и блок', () => {
  const { Brawl } = load();
  const x = once(Brawl, 'swords+shields', { stance: 'a1b2', atk: 'arms', block: ['head', 'body'] }, order({ head: 10 }, 'legs'));
  assert.deepEqual([x.hero.dmg, x.foe.dmg], [6, 0]);
  assert.equal(dmgs(once(Brawl, 'swords+shields', { stance: 'a2b1', atk: ['head', 'arms'], block: 'legs' }, order({ head: 10 }, 'legs'))), '[6,6]');
  assert.equal(once(Brawl, 'axes+shields', { stance: 'a1b2', atk: 'legs', block: ['head', 'body'] }, order({}, 'legs')).hero.dmg, 2, 'топор вполсилы, сквозь блок 35%: 7 × 0,35');
});

test('два ножа (#50): крит только если ни один удар не ушёл в блок; один удар — всегда крит; четыре — без крита', () => {
  const { Brawl } = load();
  const open = { act: 'strike', strikes: [], block: '' };
  const one = once(Brawl, 'knives+knives', { stance: 'a1b1', atk: 'head', block: 'body' }, open);
  assert.deepEqual([one.hero.dmg, one.hero.blows[0].crit], [10, true]);
  assert.equal(dmgs(once(Brawl, 'knives+knives', { stance: 'a4', atk: ['head', 'arms', 'body', 'legs'] }, order({}, 'body'))), '[5,5,0,5]');
  let both = 0, half = 0;
  for (let seed = 1; seed <= 300; seed++) {
    const s = Brawl.start('shade', { seed, kit: 'knives+knives', script: [open, order({}, 'legs')] });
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
  assert.equal(KITS['knives+fists'].stances.map(x => x.a + '+' + x.b).sort().join(' '), '1+1 2+1 3+0');
  const open = { act: 'strike', strikes: [], block: '' };
  const three = once(Brawl, 'knives+fists', { stance: 'a3', atk: ['head', 'arms', 'body'], block: 'legs' }, open);
  assert.deepEqual([dmgs(three), three.hero.block.length, three.hero.blows.some(b => b.crit)], ['[2,2,2]', 0, false]);
  const cut1 = once(Brawl, 'knives+fists', { stance: 'a1b1', atk: 'legs', block: 'head' }, order({ head: 10 }, 'legs'));
  assert.deepEqual([cut1.hero.dmg, cut1.hero.blows[0].cleave, cut1.foe.dmg], [3, true, 3], 'крит 10 × 30% сквозь блок; блок 75%: 10 → 3');
  assert.equal(once(Brawl, 'knives+fists', { stance: 'a1b1', atk: 'head', block: 'body' }, open).hero.dmg, 10);
});

test('двуручный меч (#50): удар 15 и блок; размах по трём соседним зонам по 5 — через ход', () => {
  const { Brawl } = load();
  assert.deepEqual([Brawl.spanFrom('head', 3), Brawl.spanFrom('arms', 3), Brawl.spanFrom('body', 3), Brawl.spanFrom('legs', 3)].map(x => x.join(' ')),
    ['head arms body', 'head arms body', 'arms body legs', 'arms body legs']);
  assert.deepEqual(['head', 'arms', 'body', 'legs'].map(z => Brawl.spanFrom(z, 2).join(' ')), ['head arms', 'arms body', 'body legs', 'body legs']);
  const open = { act: 'strike', strikes: [], block: '' };
  assert.equal(once(Brawl, 'swords2h', { stance: 'a1b1', atk: 'head', block: 'body' }, open).hero.dmg, 15);
  const s = Brawl.start('shade', { seed: 2, kit: 'swords2h', script: [open, open, open] });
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
  const x = once(Brawl, 'axes2h', { stance: 'a2b1', atk: ['arms'], block: 'head' }, order({}, 'body'));
  assert.equal(JSON.stringify([x.hero.atk, x.hero.blows.map(b => b.dmg)]), JSON.stringify([['arms', 'body'], [9, 0]]));
  const s = Brawl.start('shade', { seed: 2, kit: 'axes2h', script: [order({}, 'legs'), order({ head: 10 }, 'arms'), order({ head: 10 }, 'arms')] });
  Brawl.resolve(s, { stance: 'heavy', atk: ['body'], block: 'head' });
  assert.equal(JSON.stringify(s.history[0].hero.blows.map(b => b.zone + ':' + b.dmg)), JSON.stringify(['body:10', 'legs:3']));
  assert.equal(s.hero.skip, 1);
  Brawl.resolve(s, { stance: 'a2b1', atk: ['head'], block: 'head' });
  const h = s.history[1];
  assert.deepEqual([h.hero.skip, h.hero.atk.length, h.hero.block.length, h.foe.dmg], [true, 0, 0, 10], 'пропуск: ни удара, ни блока — его удар в голову прошёл');
  Brawl.resolve(s, { stance: 'a2b1', atk: ['head'], block: 'head' });
  assert.deepEqual([s.history[2].hero.skip, s.history[2].foe.dmg, s.history[2].hero.atk.length], [false, 0, 2], 'дальше — снова в бою');
});

test('Гнилец: брюхо берёт половину любого удара; Тень закрывает одну из зон прошлых ударов', () => {
  const { Brawl } = load();
  assert.equal(once(Brawl, 'fists+fists', { stance: 'a1b1', atk: 'body', block: 'legs' }, order({}, 'head'), 'rotter').hero.dmg, 2);
  assert.equal(once(Brawl, 'axes+fists', { stance: 'a1b1', atk: 'body', block: 'legs' }, order({}, 'head'), 'rotter').hero.dmg, 7);
  let read = 0;
  for (let seed = 1; seed <= 200; seed++) {
    const s = Brawl.start('shade', { seed, kit: 'swords+swords' });
    Brawl.resolve(s, { stance: 'a2', atk: ['head', 'legs'] });
    if (['head', 'legs'].includes(s.foe.plan.block)) read++;
  }
  assert.ok(read / 200 > 0.8, 'закрыл одну из ваших зон ' + read + ' из 200');
});

// --- #52: the belt (BB-01 §6.1) ---------------------------------------------------------------

test('пояс (2026-11-25): бинт половину хитов за три размена, удар его срывает; настой три четверти за четыре, удар сбивает один глоток; при полном HP не тратится', () => {
  const { Brawl, get } = load();
  const parts = (id, max) => get('BRAWL_HEAL').parts(id, max), sum = (l) => l.reduce((a, b) => a + b, 0), plain = (x) => JSON.parse(JSON.stringify(x));
  const s = Brawl.start('shade', { seed: 1, hero: { hp: 10 }, script: [order({ head: 20 }, 'legs'), order({ arms: 10 }, 'legs'), order({}, 'legs'), order({ head: 5 }, 'legs'), order({}, 'legs')] });
  const max = s.hero.hpMax, band = parts('bandage', max), dr = parts('draught', max);
  assert.deepEqual([band.length, sum(band), dr.length, sum(dr)], [3, Math.round(max / 2), 4, Math.round(max * 0.75)]);
  Brawl.resolve(s, { stance: 'a1b1', atk: 'head', block: 'body', use: 'bandage' });
  const x = s.history[0];
  assert.deepEqual([x.hero.use, x.hero.healed, x.hero.atk.length, s.hero.hp], ['bandage', band[0], 1, 10 + band[0] - 20], 'бинт до удара, свой удар остаётся');
  assert.deepEqual(plain(x.hero.spilled), [{ id: 'bandage', torn: true, lost: band[1] + band[2] }], 'удар прошёл: бинт сорван');
  Brawl.resolve(s, { stance: 'a1b1', atk: 'head', block: 'arms', use: 'draught' });
  assert.deepEqual([s.history[1].hero.regen, s.history[1].hero.healed, s.hero.belt.draught, s.history[1].hero.spilled.length], [0, dr[0], 0, 0], 'первый глоток сразу; удар в блок ничего не сбивает');
  Brawl.resolve(s, { stance: 'a1b1', atk: 'head', block: 'arms' });
  assert.equal(s.history[2].hero.regen, dr[1], 'второй глоток');
  Brawl.resolve(s, { stance: 'a1b1', atk: 'head', block: 'arms' });
  assert.deepEqual([s.history[3].hero.regen, plain(s.history[3].hero.spilled)], [dr[2], [{ id: 'draught', torn: false, lost: dr[3] }]], 'третий дошёл, удар сбил последний');
  assert.equal(s.hero.regen.length, 0);
  // two parts to come: a blow spills the nearest, the other heals on
  const h = { hp: 10, hpMax: 100, regen: [{ id: 'draught', left: [7, 8] }, { id: 'bandage', left: [5] }] }, H = get('BRAWL_HEAL');
  assert.deepEqual([plain(H.hurt(h)), plain(h.regen), H.left(h)], [[{ id: 'draught', torn: false, lost: 7 }, { id: 'bandage', torn: true, lost: 5 }], [{ id: 'draught', left: [8] }], 8]);
  assert.deepEqual(plain(H.copy([3, 4])), { id: 'bandage', left: [3, 4] }, 'старое сохранение: список частей считается бинтом');
  const full = Brawl.start('shade', { seed: 1, script: [order({}, 'legs')] });
  Brawl.resolve(full, { stance: 'a1b1', atk: 'head', block: 'body', use: 'bandage' });
  assert.deepEqual([full.history[0].hero.use, full.hero.belt.bandage, full.history[0].hero.atk.length], ['', 2, 1], 'полное HP: бинт не тратится');
});

test('пояс: в серии не пополняется; на пропуске хода бинт наложить можно (2026-11-22: в любой момент)', () => {
  const { Brawl } = load();
  const a = Brawl.start('shnyr', { seed: 1, hero: { hp: 50 }, script: [order({}, 'legs')] });
  Brawl.resolve(a, { stance: 'a1b1', atk: 'head', block: 'body', use: 'draught' });
  const b = Brawl.start('rotter', { seed: 1, hero: { hp: a.hero.hp, belt: a.hero.belt }, script: [order({}, 'legs')] });
  Brawl.resolve(b, { stance: 'a1b1', atk: 'head', block: 'body', use: 'draught' });
  assert.deepEqual([b.history[0].hero.use, b.hero.belt.draught, b.history[0].hero.atk.length], ['', 0, 1], 'настой уже выпит в прошлом бою серии');
  const s = Brawl.start('shade', { seed: 2, kit: 'axes2h', hero: { hp: 40 }, script: [order({}, 'legs'), order({ head: 10 }, 'arms')] });
  Brawl.resolve(s, { stance: 'heavy', atk: ['body'], block: 'head' });
  Brawl.resolve(s, { stance: 'a2b1', atk: ['head'], block: 'head', use: 'bandage' });
  assert.deepEqual([s.history[1].hero.skip, s.history[1].hero.use, s.hero.belt.bandage], [true, 'bandage', 1], 'пропуск хода: бинт наложен');
  // a bandage carried into the next fight goes on healing there
  const c = Brawl.start('shnyr', { seed: 3, hero: { hp: 20, regen: [[4, 4]] }, script: [order({}, 'legs')] });
  Brawl.resolve(c, { stance: 'a1b1', atk: 'head', block: 'body' });
  assert.deepEqual([c.history[0].hero.regen, c.hero.regen.length], [4, 1]);
});

// --- #54: no stance buttons — the marked zones pick the stance -------------------------------

// Clicks one by one from nothing marked: ['a:head', 'b:body', …] → each step's { atk, block, stance }.
const clicks = (Brawl, s, list) => {
  let o = { atk: [], block: [] };
  return list.map(c => {
    const [side, zone] = c.split(':');
    o = Brawl.toggle(s, o, side === 'a' ? 'atk' : 'block', zone);
    const st = Brawl.fit(s, o.atk, o.block);
    return o.atk.join(',') + '|' + o.block.join(',') + '|' + (st ? st.id : '-');
  });
};

test('зоны выбирают стойку: нож — третий удар снимает блок, блок снимает старый удар; снова нажать — снять', () => {
  const { Brawl } = load();
  const s = Brawl.start('shade', { kit: 'knives+fists' });
  assert.deepEqual(clicks(Brawl, s, ['a:head', 'a:arms', 'b:body', 'a:legs', 'b:body', 'a:legs', 'b:head']),
    ['head||a1b1', 'head,arms||a2b1', 'head,arms|body|a2b1', 'head,arms,legs||a3', 'arms,legs|body|a2b1', 'arms|body|a1b1', 'arms|head|a1b1']);
  const two = Brawl.start('shade', { kit: 'knives+knives' });
  assert.deepEqual(clicks(Brawl, two, ['a:head', 'a:arms', 'a:body', 'a:legs', 'b:head']).slice(-2), ['head,arms,body,legs||a4', 'body,legs|head|a2b1']);
});

test('зоны выбирают стойку: меч — два удара, два блока, удар и блок; лишняя зона вытесняет старую', () => {
  const { Brawl } = load();
  const s = Brawl.start('shade', { kit: 'swords+fists' });
  assert.deepEqual(clicks(Brawl, s, ['a:head', 'a:arms', 'a:body', 'b:legs', 'b:head', 'a:body', 'b:arms']),
    ['head||a1b1', 'head,arms||a2', 'arms,body||a2', 'body|legs|a1b1', '|legs,head|b2', 'body|head|a1b1', '|head,arms|b2']);
  const sh = Brawl.start('shade', { kit: 'swords+shields' });
  assert.deepEqual(clicks(Brawl, sh, ['b:head', 'b:body', 'a:legs', 'a:arms']), ['|head|a1b2', '|head,body|a1b2', 'legs|head,body|a1b2', 'legs,arms|body|a2b1']);
});

test('зоны выбирают стойку: двуручные — соседние зоны вокруг клика; «Всем весом» — без блока; отдыхающий размах не набрать', () => {
  const { Brawl } = load();
  const ax = Brawl.start('shade', { kit: 'axes2h' });
  assert.deepEqual(clicks(Brawl, ax, ['a:arms', 'b:head', 'a:legs', 'b:head', 'a:body']),
    ['arms,body||heavy', 'arms,body|head|a2b1', 'body,legs|head|a2b1', 'body,legs||heavy', '||heavy']);
  const sw = Brawl.start('shade', { kit: 'swords2h', script: [{ act: 'strike', strikes: [], block: '' }, { act: 'strike', strikes: [], block: '' }] });
  assert.deepEqual(clicks(Brawl, sw, ['a:head', 'a:body', 'b:legs', 'a:legs', 'a:arms']),
    ['head||a1b1', 'head,arms,body||sweep', 'head,arms,body|legs|sweep', 'arms,body,legs|legs|sweep', '|legs|a1b1']);
  Brawl.resolve(sw, { atk: ['head', 'arms', 'body'], block: ['legs'] });
  assert.equal(sw.history[0].hero.stance, 'sweep', 'без имени стойки её берут по зонам');
  assert.deepEqual(clicks(Brawl, sw, ['a:head', 'a:body']), ['head||a1b1', 'body||a1b1'], 'размах отдыхает — второй удар вытесняет первый');
});

test('пояс не платит цену стойки (M20): бинт с лопатой без отмеченных зон — без пропуска хода и без перезарядки', () => {
  const { Brawl } = load();
  const s = Brawl.start('shnyr', { seed: 3, kit: 'shovel', hands: ['shovel'], hero: { hp: 50, belt: { bandage: 1 } } });
  const ev = Brawl.resolve(s, { stance: '', atk: [], block: [], use: 'bandage' });
  assert.ok(ev.some(e => e.type === 'heal'), 'бинт сработал');
  assert.deepEqual([s.hero.skip, Object.keys(s.hero.cool).length], [0, 0]);
});

// #82 the deep tiers: every new habit can be read — a bot that reads only what the hero sees wins
// with a sword and a shield or a two-handed axe; a boss is harder but beatable.
test('ярусы 2–5 (#82): каждого нового врага читающий бот побеждает мечом со щитом или двуручным топором', () => {
  const { Brawl, ENEMIES } = load();
  for (const enemy of ['warden', 'chained', 'faceless', 'drowned', 'communicant', 'scribe', 'executioner', 'gatekeeper', 'renye', 'collector', 'judge']) {
    const best = Math.max(...['swords+shields', 'axes2h'].map(k => simKit(Brawl, enemy, k, 60).win));
    assert.ok(best >= (ENEMIES[enemy].boss ? 0.6 : 0.9), enemy + ': ' + (best * 100).toFixed(0) + '%');
  }
});

// PT 2026-11-20 Стойкость and initiative: the numbers that silently decide fights.
test('Стойкость: удар в блок стоит бьющему остановленное, в броню — её долю; без потерь — возвращается', () => {
  const { Brawl } = load();
  const p = Brawl.params();
  const s = Brawl.start('shade', { script: [order({ body: 10 }, 'head'), order({ legs: 10 }, 'arms')] });
  const sword = Math.round(Brawl.blow(Brawl.stance(s, ''), 0, s.hero.items).dmg);
  Brawl.resolve(s, { atk: 'head', block: 'body' });
  assert.equal(s.foe.posture, s.foe.postureMax - 10, 'его удар в мой блок');
  assert.equal(s.hero.posture, s.hero.postureMax - sword, 'мой удар в его блок');
  Brawl.resolve(s, { atk: 'head', block: 'body' });
  assert.equal(s.foe.posture, s.foe.postureMax - 10 + p.postureRegen, 'ничего не остановлено: возвращается');
  assert.equal(s.hero.posture, s.hero.postureMax - sword + p.postureRegen);
  // the Rotter's belly takes half: half the blow costs the striker
  const r = Brawl.start('rotter', { script: [order({}, 'legs')] });
  Brawl.resolve(r, { atk: 'body', block: 'head' });
  assert.equal(r.hero.posture, r.hero.postureMax - Math.round(sword / 2));
});

test('Стойкость на нуле: враг на коленях, добивание убивает; хозяин яруса теряет долю HP и встаёт', () => {
  const { Brawl } = load();
  const p = Brawl.params();
  const s = Brawl.start('shade', { script: [order({ body: 10 }, 'legs'), order({ head: 10 }, 'legs')] });
  s.foe.posture = 6;
  const ev = Brawl.resolve(s, { atk: 'head', block: 'body' });
  assert.ok(ev.some(e => e.type === 'broken' && e.who === 'foe') && s.foe.broken);
  assert.equal(s.foe.plan.act, 'broken', 'не бьёт и не закрывается');
  assert.equal(s.foe.plan.strikes.length, 0);
  assert.equal(s.init.who, 'hero');
  assert.equal(s.script.length, 1, 'приказ из сценария не потрачен');
  const fin = Brawl.resolve(s, { atk: 'legs', block: 'head' });
  assert.ok(fin.some(e => e.type === 'finisher' && e.dead));
  assert.equal(s.phase, 'won');
  const b = Brawl.start('gatekeeper', { script: [order({ body: 10 }, 'legs')] });
  b.foe.posture = 1;
  Brawl.resolve(b, { atk: 'head', block: 'body' });
  const before = b.foe.hp;
  Brawl.resolve(b, null);
  assert.equal(before - b.foe.hp, Math.round(b.foe.hpMax * p.finishBossPct / 100));
  assert.equal(b.phase, 'choose');
  assert.equal(b.foe.broken, false);
  assert.equal(b.foe.posture, Math.round(b.foe.postureMax * p.postureAfterPct / 100));
});

test('Стойкость героя на нуле: размен без удара и блока, его удары сильнее; потом встаёт с половиной', () => {
  const { Brawl } = load();
  const p = Brawl.params();
  const s = Brawl.start('shade', { script: [order({}, 'head'), order({ body: 10 }, 'legs')] });
  s.hero.posture = 3;
  const ev = Brawl.resolve(s, { atk: 'head', block: 'body' });
  assert.ok(ev.some(e => e.type === 'broken' && e.who === 'hero') && s.hero.broken);
  assert.equal(s.init.who, 'foe');
  const hp = s.hero.hp, foeHp = s.foe.hp;
  Brawl.resolve(s, { atk: 'arms', block: 'body' });
  assert.equal(hp - s.hero.hp, Math.round(10 * p.brokenHitPct / 100), 'блока нет, удар сильнее');
  assert.equal(s.foe.hp, foeHp, 'своего удара нет');
  assert.equal(s.hero.broken, false);
  assert.equal(s.hero.posture, Math.round(s.hero.postureMax * p.postureAfterPct / 100));
});

test('инициатива: первый попал — второй бьёт вполсилы; первый убил — второй не бьёт; поровну — разом', () => {
  const { Brawl } = load();
  const p = Brawl.params();
  const s = Brawl.start('shade', { script: [order({ body: 10 }, 'legs', { init: 'hero' }), order({ body: 10 }, 'legs', { init: 'foe' })] });
  const sword = Math.round(Brawl.blow(Brawl.stance(s, ''), 0, s.hero.items).dmg);
  Brawl.resolve(s, { atk: 'head', block: 'arms' });
  assert.equal(s.hero.hp, 100 - Math.round(10 * p.initCutPct / 100), 'его удар после моего попадания');
  assert.equal(s.foe.hp, s.foe.hpMax - sword);
  const foeHp = s.foe.hp;
  Brawl.resolve(s, { atk: 'head', block: 'arms' });
  assert.equal(foeHp - s.foe.hp, Math.round(sword * p.initCutPct / 100), 'мой удар после его попадания');
  const k = Brawl.start('shade', { hero: { hp: 5 }, script: [order({ head: 10 }, 'legs', { init: 'hero' })] });
  k.foe.hp = 5;
  Brawl.resolve(k, { atk: 'arms', block: 'body' });
  assert.deepEqual([k.phase, k.mutual, k.hero.hp], ['won', false, 5], 'убил первым — его удара нет');
});

test('инициатива: бросок скрыт и свой — привычки врагов не меняются; нож быстрее двуручного', () => {
  const { Brawl } = load();
  for (let seed = 1; seed <= 50; seed++) {
    const a = Brawl.start('shnyr', { seed }), b = Brawl.start('shnyr', { seed, init: 'both' });
    assert.equal(JSON.stringify(a.foe.plan), JSON.stringify(b.foe.plan), 'бросок инициативы не трогает его кости');
  }
  const share = (kit) => {
    let mine = 0, n = 0;
    for (let seed = 1; seed <= 400; seed++) { const s = Brawl.start('shade', { seed, kit }); n++; if (s.init.who === 'hero') mine++; }
    return mine / n;
  };
  const knives = share('knives+knives'), axe = share('axes2h');
  assert.ok(knives > axe + 0.15, 'ножи ' + knives.toFixed(2) + ', двуручный ' + axe.toFixed(2));
});

// --- PT 2026-11-20 the D&D 5 rules (SRD 5.1): the dice are set by hand (opts.rolls: d20s and
// damage dice in the order they fall), the enemy's orders by the script.
test('D&D: d20 + 5 против КД; закрытая зона +5 (в блок, удар стоит Стойкости); 20 — крит сквозь блок, кубики дважды; 1 — промах', () => {
  const { Brawl } = load({ dnd: true, plain: true });
  const s = Brawl.start('warden', { kit: 'swords+fists', script: [order({}, 'legs'), order({}, 'legs'), order({}, 'legs'), order({}, 'legs')], rolls: [10, 6, 12, 5, 20, 4, 4, 1] });
  assert.deepEqual([s.hero.hp, s.foe.hp, s.foe.hpMax, Brawl.heroAc(s)], [30, 30, 30, 13]);
  Brawl.resolve(s, { atk: 'arms', block: 'body' });        // 10 + 5 = 15 против КД 15: меч свободной рукой 1d10 = 6, +3
  assert.equal(s.foe.hp, 21);
  const post = s.hero.posture;
  Brawl.resolve(s, { atk: 'legs', block: 'body' });        // 12 + 5 = 17: по КД 15 попал бы, но ноги закрыты (20) — в блок
  const b = s.history[1].hero.blows[0];
  assert.deepEqual([b.blocked, b.miss, s.foe.hp, s.hero.posture], [true, false, 21, post - 8], 'в блок: остановленные 5 + 3 стоят Стойкости');
  Brawl.resolve(s, { atk: 'legs', block: 'body' });        // натуральная 20: сквозь блок, 2d10 = 4 + 4, +3
  assert.deepEqual([s.history[2].hero.blows[0].crit, s.foe.hp], [true, 10]);
  Brawl.resolve(s, { atk: 'arms', block: 'body' });        // натуральная 1: мимо
  assert.deepEqual([s.history[3].hero.blows[0].miss, s.foe.hp], [true, 10]);
});

test('D&D: преимущество (враг сбит с ног) — больший из двух d20; помеха (отравлен) — меньший', () => {
  const { Brawl } = load({ dnd: true, plain: true });
  const s = Brawl.start('warden', { kit: 'swords+fists', script: [order({}, 'head'), order({}, 'head')], rolls: [3, 15, 6, 15, 3] });
  s.foe.cond.prone = 1;
  Brawl.resolve(s, { atk: 'arms', block: 'body' });
  const r = s.history[0].hero.blows[0].roll;
  assert.deepEqual([r.adv, r.nat, s.foe.hp], [1, 15, 30 - 9]);
  assert.equal(s.foe.cond.prone, undefined, 'встал после размена');
  s.hero.cond.poisoned = 1;
  Brawl.resolve(s, { atk: 'arms', block: 'body' });
  assert.deepEqual([s.history[1].hero.blows[0].roll.adv, s.history[1].hero.blows[0].miss], [-1, true]);
});

test('D&D: его удар против КД героя, закрытая зона +5; реакция — парирование оружием; 20 не парируется', () => {
  const { Brawl } = load({ dnd: true, plain: true });
  const hit = (zone) => order({ [zone]: 10 }, 'head');      // 10 по «Зонам» — 1d4 по D&D
  const s = Brawl.start('warden', { kit: 'swords+fists', script: [hit('legs'), hit('legs'), hit('legs'), hit('legs')], rolls: [9, 3, 12, 4, 12, 2, 20, 3, 4] });
  assert.equal(Brawl.foeDice(10), '1d4');
  Brawl.resolve(s, { block: 'body' });                       // 9 + 4 = 13 против 13: попал бы, но парирование (+2)
  assert.deepEqual([s.history[0].foe.blows[0].parried, s.hero.hp, s.foe.posture], [true, 30, s.foe.postureMax - 3]);
  Brawl.resolve(s, { block: 'body' });                       // 16: и с парированием попал
  assert.equal(s.hero.hp, 26);
  Brawl.resolve(s, { block: 'legs' });                       // 16 против 13 + 5: в блок
  assert.deepEqual([s.history[2].foe.blows[0].blocked, s.hero.hp], [true, 26]);
  Brawl.resolve(s, { block: 'legs' });                       // 20: сквозь блок и парирование, кубик дважды
  assert.deepEqual([s.history[3].foe.blows[0].crit, s.hero.hp], [true, 19]);
});

test('D&D: тяжёлый размах попал — спасбросок Силы, провал — сбит с ног: следующий размен бьёте с помехой', () => {
  const { Brawl } = load({ dnd: true, plain: true });
  const swing = { act: 'swing', strikes: [{ zone: 'head', dmg: 22, heavy: true }], block: '' };
  const s = Brawl.start('rotter', { kit: 'fists+fists', script: [swing, order({}, 'legs')], rolls: [15, 5, 3, 18, 4] });
  Brawl.resolve(s, { block: 'body' });                       // 15 + 3 попал; 1d8+1 = 6; спасбросок 3 + 5 против 11 — провал
  assert.deepEqual([s.hero.hp, s.hero.cond.prone], [24, 1]);
  Brawl.resolve(s, { atk: 'arms', block: 'body' });          // с помехой: 18 и 4 — берётся 4; 4 + 5 = 9 против КД 8 — попал, кулак 1 + 3
  const r = s.history[1].hero.blows[0].roll;
  assert.deepEqual([r.adv, r.nat, s.foe.hp, s.hero.cond.prone], [-1, 4, 30 - 4, undefined]);
});

test('D&D (2026-11-25): настой по глоткам, бинт треть сейчас; удар остаётся у обоих; вторая рука без модификатора', () => {
  const { Brawl } = load({ dnd: true, plain: true });
  const s = Brawl.start('warden', { kit: 'swords+fists', hero: { hp: 10 }, script: [order({}, 'legs'), order({}, 'legs')], rolls: [3, 2, 10, 6, 4, 3, 2, 10, 6, 4] });
  Brawl.resolve(s, { atk: 'arms', block: 'body', use: 'draught' });
  assert.deepEqual([s.history[0].hero.healed, s.hero.hp, s.history[0].hero.atk.length], [5, 15, 1], '23 хита: глотки 5, 6, 6, 6');
  Brawl.resolve(s, { atk: 'arms', block: 'body', use: 'bandage' });
  assert.deepEqual([s.history[1].hero.regen, s.history[1].hero.healed, s.hero.hp, s.history[1].hero.atk.length, s.hero.regen.length], [6, 5, 26, 1, 2]);
  const k = Brawl.start('chained', { kit: 'knives+knives', script: [order({}, '')], rolls: [15, 15, 15, 15, 2, 2, 2, 2] });
  Brawl.resolve(k, { stance: 'a4', atk: ['head', 'arms', 'body', 'legs'], block: [] });
  assert.deepEqual(Array.from(k.history[0].hero.blows, x => x.dmg), [5, 2, 5, 2], 'нож правой 1d4+3, левой 1d4');
});

test('D&D: у каждого врага блок характеристик и хиты, у каждого оружия кубик; новые группы в своих наборах', () => {
  const { Brawl, ENEMIES, ITEMS, KITS } = load({ dnd: true });
  for (const id of Object.keys(ENEMIES)) {
    const s = Brawl.start(id, {});
    assert.ok(s.foe.hpMax > 0 && s.foe.hpMax <= 80, id + ': хиты ' + s.foe.hpMax);
  }
  for (const n of [2.1, 3, 5.9, 11.4, 20]) assert.ok(Math.abs(Brawl.avgDice(Brawl.diceFor(n)) - n) <= 1.01, 'кубики для ' + n + ': ' + Brawl.diceFor(n));
  const weapons = Object.values(ITEMS).filter(it => it.category === 'weapon');
  assert.ok(weapons.length >= 30, 'оружия ' + weapons.length);
  for (const it of weapons) assert.ok(/^(\d+d\d+|\d+)$/.test(it.dice || ''), it.id + ': кубик ' + it.dice);
  for (const id of ['club', 'mace', 'warhammer', 'flail', 'spear', 'quarterstaff', 'glaive', 'halberd', 'pike', 'maul', 'greatclub', 'whip', 'rapier', 'scimitar', 'shortsword', 'handaxe', 'sickle']) {
    const two = Brawl.handsOf(id) === 2, k = Brawl.kitKey(id, two ? '' : 'fist');
    assert.ok(KITS[k] && !/набора нет/.test(KITS[k].trait || ''), id + ': свой набор, а не запасной (' + k + ')');
  }
});

test('D&D баланс (25.11, Шнырь 15 и Гнилец 20 хитов): кулаки около 60%, меч и топор около 73%, двуручный меч около 90%, бой кулаками 4..7 разменов, оборона без ударов не выигрывает; глубокие ярусы как были', () => {
  const { Brawl, KITS } = load({ dnd: true });
  const w = (e, k, n) => simKit(Brawl, e, k, n).win, p100 = (x) => (x * 100).toFixed(0) + '%';
  for (const e of ['shnyr', 'rotter']) {
    const fists = w(e, 'fists+fists', 300);
    assert.ok(fists >= 0.5 && fists <= 0.72, e + ', кулаки: ' + p100(fists));
    const long = simKit(Brawl, e, 'fists+fists', 200).rounds;
    assert.ok(long >= 4 && long <= 7, e + ', разменов кулаками: ' + long.toFixed(1));
    const mace = w(e, 'maces+fists', 200);
    assert.ok(mace >= 0.53 && mace <= 0.72, e + ', булава: ' + p100(mace));
    const one = ['swords+fists', 'axes+fists'].map(k => w(e, k, 200));
    for (const x of one) assert.ok(x >= 0.65 && x <= 0.82, e + ', меч и топор: ' + one.map(p100));
    const guard = w(e, 'swords+shields', 200), best = w(e, 'swords2h', 200);
    assert.ok(best >= 0.78 && best <= 0.97, e + ', двуручный меч: ' + p100(best));
    const avg = one.reduce((a, b) => a + b, 0) / one.length;
    assert.ok(fists < avg && mace < avg && avg < guard && guard < best, e + ': лесенка ' + [fists, mace, avg, guard, best].map(p100).join(' < '));
  }
  // a stance without blows (two guards) breaking his Стойкость alone must not win the fight for you
  const turtle = simKit(Brawl, 'shnyr', 'swords+fists', 200).all.filter(x => KITS['swords+fists'].stances.find(st => st.id === x.stance).a === 0);
  assert.ok(turtle.length && turtle.every(x => x.win <= 0.43), 'оборона без ударов против Шныря: ' + turtle.map(x => p100(x.win)));
  // the user (22.11): the Shnyr took the hero in two or three blows; a knife takes a sixth or less (25.11: 4.5 of 30)
  const knife = Brawl.avgDice(Brawl.foeDice(Brawl.params().shnyrKnife, Brawl.statsOf('shnyr')));
  assert.ok(knife * 6 <= Brawl.params().dndHeroHp, 'нож Шныря в среднем ' + knife);
  // (25.11) the Rotter's swing leaves a fresh hero alive on the average
  const swing = Brawl.avgDice(Brawl.foeDice(Brawl.params().rotterSwing, Brawl.statsOf('rotter')));
  assert.ok(swing < Brawl.params().dndHeroHp * 0.9, 'размах Гнильца в среднем ' + swing);
  // the deep tiers and the masters are not tuned yet (harder: the hero comes there better equipped)
  for (const e of ['warden', 'chained', 'faceless', 'drowned', 'communicant', 'scribe', 'executioner', 'gatekeeper', 'renye', 'collector', 'judge']) {
    // (2026-12-02) 120 fights: with 40 the best of four kits strayed by ten points either way
    const best = Math.max(...['swords+shields', 'axes2h', 'knives+knives', 'polearms'].map(k => w(e, k, 120)));
    // (2026-12-02) 0.65, was 0.6: the kit bot reads better now (no sweep under the water), the game is the same —
    // Ренье with a two-handed axe measured 46%, now 62%
    assert.ok(best >= 0.12 && best <= 0.65, e + ': лучшая связка ' + (best * 100).toFixed(0) + '%');
  }
});


test('Тень (PT 2026-11-20): характеристики героя и оружие, с которым он погиб', () => {
  const { Brawl } = load({ dnd: true });
  const s = Brawl.start('shade', { mirror: { r: 'old_sword2h', l: '' } });
  const m = s.foe.mirror;
  assert.deepEqual([s.foe.hpMax, m.ac, m.atk, m.dice, s.foe.postureMax], [30, 13, 5, '2d6+3', s.hero.postureMax]);
  const t = Brawl.start('shade', { mirror: { r: 'iron_sword', l: 'shield' } });
  assert.deepEqual([t.foe.mirror.ac, t.foe.mirror.dice], [15, '1d8+3'], 'со щитом КД 15, меч одной рукой 1d8');
  assert.equal(Brawl.foeStats(t).ac, 15);
  // his blow rolls the hero's weapon
  const u = Brawl.start('shade', { mirror: { r: 'old_sword2h', l: '' }, kit: 'fists+fists', script: [order({ head: 10 }, 'legs')], rolls: [15, 4, 5] });
  Brawl.resolve(u, { block: 'body' });
  assert.equal(u.history[0].foe.blows[0].dmg, Math.round((4 + 5 + 3) * u.foe.mirror.mul));
  // as many blows as the hero's stance with those hands: the shovel sweeps two adjacent zones
  const v = Brawl.start('shade', { mirror: { r: 'shovel', l: '' } });
  const zones = v.foe.plan.strikes.map(x => x.zone), at = zones.map(z => ['head', 'arms', 'body', 'legs'].indexOf(z));
  assert.equal(zones.length, 2);
  assert.equal(Math.abs(at[0] - at[1]), 1, 'соседние зоны: ' + zones);
  assert.equal(Brawl.start('shade', { mirror: { r: 'iron_sword', l: 'shield' } }).foe.plan.strikes.length, 1);
});

// #129 (2026-12-02): the stubborn order won as much as reading against the Гнилец. Now he gets used to it.
test('Гнилец (#129): после двух одинаковых приказов плевок прикрывает ту зону, бьёт мимо блока и говорит об этом; Тибо так не делает', () => {
  const { Brawl } = load({ dnd: true });
  let spits = 0;
  for (let seed = 1; seed <= 80; seed++) for (const enemy of ['rotter', 'tibo']) {
    const s = Brawl.start(enemy, { seed });
    for (let k = 0; k < 2 && s.phase === 'choose'; k++) Brawl.resolve(s, { atk: ['head'], block: ['legs'] });
    const pl = s.foe.plan, same = s.history.length === 2 && s.history.every(x => x.hero.atk.join() === 'head' && x.hero.block.join() === 'legs');
    if (s.phase !== 'choose' || pl.act !== 'spit' || !same) continue;
    if (enemy === 'tibo') { assert.doesNotMatch(pl.tell, /ждёт/); continue; }
    spits++;
    assert.equal(pl.block, 'head');
    assert.notEqual(pl.strikes[0].zone, 'legs');
    assert.match(pl.tell, /ждёт удара в голову/);
  }
  assert.ok(spits >= 5, 'плевков после повтора: ' + spits);
});

// 2026-12-02 (the author): the Communicant bites where the hero was open last exchange.
test('Причастник кусает в голову или корпус, туда, что герой не закрыл в прошлом размене', () => {
  const { Brawl } = load({ dnd: true });
  let bites = 0;
  for (let seed = 1; seed <= 80; seed++) for (const guard of ['body', 'head']) {
    const s = Brawl.start('communicant', { seed });
    Brawl.resolve(s, { atk: ['arms'], block: [guard] });
    const pl = s.foe.plan;
    if (s.phase !== 'choose' || pl.act === 'hug' || s.history[0].hero.block.join() !== guard) continue;
    bites++;
    assert.equal(pl.strikes[0].zone, guard === 'body' ? 'head' : 'body');
    assert.match(pl.tell, /где вы открылись/);
  }
  assert.ok(bites >= 20, 'укусов ' + bites);
});

// #129 (2026-12-02): the weapons' own faces under the D&D rules.
test('оружие (#129): молот сбивает с ног любым попавшим ударом (одна попытка за размен), копьё и древковое бьют первыми, булава проходит шлем, но не брюхо', () => {
  const { Brawl } = load({ dnd: true });
  // a hammer: every landed blow — his save of Сила, once an exchange
  let tries = 0, landed = 0;
  for (let seed = 1; seed <= 60; seed++) {
    const s = Brawl.start('chained', { seed, kit: 'mauls', hands: ['maul'], init: 'hero' });
    const ev = Brawl.resolve(s, { stance: 'a2b1', atk: ['arms', 'body'], block: ['head'] });
    const hits = ev.filter(x => x.type === 'heroStrike' && !x.miss && !x.blocked).length;
    const saves = ev.filter(x => x.type === 'gain' && x.who === 'foe' && x.cond === 'prone').length;
    if (hits && s.foe.hp > 0) landed++;
    assert.ok(saves <= 1, 'сбит дважды за размен');
    tries += saves;
  }
  assert.ok(landed > 20 && tries > 3, 'попаданий ' + landed + ', сбит ' + tries);
  // a spear reaches first: the hero's initiative bonus; a sword has none
  const spear = Brawl.start('shnyr', { kit: 'spears+fists', hands: ['spear', 'fist'] }), sword = Brawl.start('shnyr', { kit: 'swords+fists' });
  assert.equal(Brawl.initBonus(spear) - Brawl.initBonus(sword), Brawl.params().initReach);
  assert.match(Brawl.weaponRule('pike'), /первым/);
  // a mace through the Warden's helmet whole; the Rotter's belly still takes half
  const warden = Brawl.start('warden', { kit: 'maces+fists', hands: ['mace', 'fist'] }), rotter = Brawl.start('rotter', { kit: 'maces+fists', hands: ['mace', 'fist'] });
  assert.equal(Brawl.zonePct(warden, 'head', 'mace'), 100);
  assert.ok(Brawl.zonePct(warden, 'head', 'iron_sword') < 100);
  assert.ok(Brawl.zonePct(rotter, 'body', 'mace') < 100);
});
