// The armour (2026-11-25): a piece that vanishes on a swap, protects the wrong place or lies in every chest
// breaks the game silently.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadScripts } from './browser-scripts.mjs';

const g = loadScripts(['js/Constants.js', 'js/Levels.js', 'js/LevelsTier1.js', 'js/LevelsDeep.js', 'js/Storeys.js', 'js/LevelsTier1Low.js', 'js/Explore.js', 'js/ItemsData.js', 'js/BrawlData.js', 'js/Inventory.js', 'js/Brawl.js', 'js/Sortie.js', 'js/Trade.js']);
const Inv = g.get('Inventory'), Brawl = g.get('Brawl'), Sortie = g.get('Sortie'), Explore = g.get('Explore'), DB = g.get('ITEM_DB'), SOURCES = g.get('SORTIE_SOURCES'), SHOPS = g.get('SORTIE_SHOPS');
const ARMOR = DB.items.filter(x => x.category === 'armor');
const same = (a, b, m) => assert.deepEqual(JSON.parse(JSON.stringify(a)), b, m);

test('броня: надевается на своё место, замена кладёт снятое туда, откуда взяли; нет места, всё как было', () => {
  const p = Sortie.newProfile(), cap = Inv.add(p, 'leather_cap'), hat = Inv.add(p, 'kettle_hat');
  assert.equal(Inv.wear(p, cap.uid, 'body').reason, 'это надевают не сюда');
  assert.ok(Inv.wear(p, cap.uid, 'head').ok);
  assert.ok(Inv.quick(p, { bag: hat.uid }).ok, 'ПКМ меняет шлем');
  same([p.armor.head, p.bag.map(x => x.id)], ['kettle_hat', ['leather_cap']]);
  assert.equal(Inv.wear(p, Inv.add(p, 'knife').uid).reason, 'это не броня');
  // the bag is full but for the cell row a smaller piece leaves: a bigger one does not come back into it
  const q = Sortie.newProfile();
  Inv.wear(q, Inv.add(q, 'gauntlets').uid);
  const small = Inv.add(q, 'bracers', null, { x: 0, y: 0, rot: 0 });
  for (let k = 0; k < 40; k++) Inv.add(q, 'bandage');
  const was = JSON.stringify([q.bag.length, q.armor]);
  assert.equal(Inv.wear(q, small.uid).reason, 'нет места для: Латные рукавицы');
  assert.equal(JSON.stringify([q.bag.length, q.armor]), was);
  assert.equal(Inv.takeOff(q, 'arms', null).reason, 'нет места');
  assert.ok(Inv.takeOff(p, 'head', null).ok && !p.armor.head);
  assert.equal(Inv.takeOff(p, 'legs', null).reason, 'здесь ничего не надето');
  const old = { bag: [], belt: ['', '', ''], hands: { r: 'fist', l: 'fist' }, uid: 1 };
  same(Inv.armorAc(old), { head: 0, body: 0, arms: 0, legs: 0 }, 'старая запись без брони');
});

test('бой: КД растёт только на своём месте, бросок в шлем и в голую ногу один и тот же, исход разный', () => {
  const s = Brawl.start('shnyr', { seed: 1, kit: 'swords+fists', hands: ['iron_sword', 'fist'], armor: { head: 3 }, slow: 1, init: 'hero' });
  same(['head', 'body', 'arms', 'legs'].map(z => Brawl.heroAc(s, z)), [16, 13, 13, 13]);
  assert.equal(Brawl.heroAc(s), 13, 'без места, без брони');
  const shield = Brawl.start('shnyr', { kit: 'swords+shields', hands: ['iron_sword', 'shield'], armor: { legs: 2 } });
  same([Brawl.heroAc(shield, 'legs'), Brawl.heroAc(shield, 'head')], [17, 15]);
  const blow = (zone) => {
    const f = Brawl.start('shnyr', { seed: 1, kit: 'swords+fists', hands: ['iron_sword', 'fist'], armor: { head: 3 }, rolls: [10, 3, 3] });
    const o = { st: null, heroGuard: [], guardQ: 1, pl: { act: 'strike', strikes: [{ zone, dmg: 7 }] }, reeling: true };
    return Brawl.foeBlowsDnd(f, o, false, { reaction: false }, [])[0];
  };
  same([blow('legs').miss, blow('legs').roll.ac, blow('head').miss, blow('head').roll.ac], [false, 13, true, 16], 'd20 10+4=14');
});

test('цена тяжёлого: инициатива хуже, слышно дальше; кожа не звенит', () => {
  const s = Brawl.start('shnyr', { hands: ['iron_sword', 'fist'], slow: 3 }), t = Brawl.start('shnyr', { hands: ['iron_sword', 'fist'] });
  assert.equal(Brawl.initBonus(t) - Brawl.initBonus(s), 3);
  const wear = (ids) => { const p = Sortie.newProfile(); for (const id of ids) assert.ok(Inv.wear(p, Inv.add(p, id).uid).ok, id); return p; };
  const soft = wear(['leather_cap', 'gambeson', 'bracers', 'tall_boots']), hard = wear(['great_helm', 'cuirass', 'gauntlets', 'greaves']);
  same([Inv.noiseCells(soft), Inv.armorSum(soft, 'slow'), Inv.noiseCells(hard), Inv.armorSum(hard, 'slow')], [0, 0, 3, 3]);
  same([0, 1, 2, 3].map(noise => Explore.hearing({ pressure: 0, noise })), [0, 2, 3, 4], 'и в тихом Хранилище');
  assert.equal(Explore.hearing({ pressure: 3, noise: 2 }), Explore.hearing({ pressure: 3 }) + 2);
  assert.equal(Explore.hearing({ pressure: 6, noise: 2 }), Infinity);
});

test('находки: только сундуки Хранилища и редко; в лавках брони нет; глубже чаще тяжёлая', () => {
  for (const id of Object.keys(SHOPS)) for (let moon = 1; moon <= 30; moon++) {
    const p = Object.assign(Sortie.newProfile(), { moon, forgeLit: true });
    for (const x of Sortie.shopGoods(p, id)) assert.notEqual(Inv.item(x.id).category, 'armor', id);
  }
  let chests = 0, found = 0;
  for (let moon = 1; moon <= 120; moon++) {
    const p = Object.assign(Sortie.newProfile(), { moon });
    for (const [source, src] of Object.entries(SOURCES)) {
      if (src.type) continue;
      const n = Sortie.box(p, source).items.filter(x => Inv.slotOf(x.id)).length;
      if (src.look === 'chest') { chests++; found += n; } else assert.equal(n, 0, source + ': не сундук');
    }
  }
  const share = found / chests;
  assert.ok(share > 0.02 && share < 0.04, 'броня в ' + (share * 100).toFixed(1) + '% сундуков');
  const heavy = (id) => { let n = 0; for (let moon = 1; moon <= 600; moon++) if (Inv.item(Sortie.armorPick({ moon }, id)).ac >= 3) n++; return n / 600; };
  const top = heavy('chest_a'), deep = heavy('t5_chest_1');
  assert.ok(top < 0.12 && deep > 0.28, 'тяжёлой ' + Math.round(top * 100) + '% и ' + Math.round(deep * 100) + '%');
  for (const x of ARMOR) assert.ok(Inv.SLOTS.includes(x.slot) && x.ac >= 1, x.id);
  for (const z of Inv.SLOTS) assert.ok(ARMOR.some(x => x.slot === z && !x.noise && !x.slow) && ARMOR.some(x => x.slot === z && x.noise), z + ': есть тихая и звонкая');
});

test('смерть: надетое и оружие пропадают с героя, Тень бьётся в его броне', () => {
  const p = Sortie.newProfile(), so = Sortie.begin(p);
  Inv.wear(p, Inv.add(p, 'mail').uid);
  Inv.add(p, 'bandage');
  Sortie.die(p, so);
  same([p.armor.body, p.shade.armor.body, p.hands.r], ['', 'mail', 'fist']);
  const s = Brawl.start('shade', { hands: ['iron_sword', 'fist'], mirror: Object.assign({}, p.shade.hands, { armor: Inv.armorAc({ armor: p.shade.armor }), slow: 1 }) });
  same([Brawl.foeAc(s, 'body'), Brawl.foeAc(s, 'head'), s.foe.mirror.dex], [16, 13, 1]);
  same([Brawl.foeAc(Brawl.start('rotter', {}), 'body')], [10], 'у прочих как было');
});
