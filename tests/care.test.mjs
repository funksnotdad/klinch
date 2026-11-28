// Hazards.js, the wounds (Brawl.wound) and the town's care (Sortie.eat, Sortie.mend) — 2026-11-26, list 21, 26, 27:
// a stretch that hurts never lies on what the tier needs and the map goes round it; a crit leaves a wound that stays
// till Веда sews it up (a bed does not, a death does); a meal is more HP the next sortie and only that one.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadScripts } from './browser-scripts.mjs';

const g = loadScripts(['js/Constants.js', 'js/Levels.js', 'js/LevelsTier1.js', 'js/LevelsDeep.js', 'js/Storeys.js', 'js/LevelsTier1Low.js', 'js/LevelEditsData.js', 'js/LevelEdits.js', 'js/Explore.js', 'js/ItemsData.js', 'js/BrawlData.js', 'js/Inventory.js', 'js/Brawl.js', 'js/Sortie.js', 'js/Trade.js', 'js/Fires.js', 'js/Traps.js', 'js/Devices.js', 'js/Locks.js', 'js/Shortcuts.js', 'js/Vistas.js', 'js/Hazards.js', 'js/Goods.js']);
const Hazards = g.get('Hazards'), Vistas = g.get('Vistas'), Shortcuts = g.get('Shortcuts'), Locks = g.get('Locks'), Devices = g.get('Devices'), Fires = g.get('Fires'), Traps = g.get('Traps');
const Inventory = g.get('Inventory'), Goods = g.get('Goods'), Sortie = g.get('Sortie'), Explore = g.get('Explore'), Brawl = g.get('Brawl'), Inv = g.get('Inventory'), T = g.get('LEVEL_TIERS');
const same = (a, b, m) => assert.equal(JSON.stringify(a), JSON.stringify(b), m);
// the sortie's own chain (KlinchGame.sortieLevel)
const make = (tier, v, moon = 1) => {
  const p = Object.assign(Sortie.newProfile(), { moon });
  const dug = Vistas.lay(p, Shortcuts.lay(p, T[tier][v], tier), tier);
  const level = Hazards.lay(p, Traps.lay(p, Locks.lay(p, Devices.lay(p, Fires.light(p, dug, tier)), tier), tier), tier);
  return { p, level, world: Explore.build(level) };
};
const all = (fn) => { for (const tier of [1, 2, 3, 4, 5]) for (const v of ['A', 'B']) for (const moon of [1, 2, 5]) fn(tier, v, moon); };
const rich = (p, n) => Inv.add(p, 'silver_pouch', { coins: n });

test('опасные клетки: на каждом ярусе свои, в прямом проходе, не на ловушках, рычагах, тайниках и кострах; путь не перекрывают', () => all((tier, v, moon) => {
  const { level, world } = make(tier, v, moon), at = tier + v + ' Луна ' + moon, P = Hazards.params(tier);
  assert.ok(level.hazards.length >= 1 && level.hazards.length <= P.n, at + ': участков ' + level.hazards.length);
  const taken = Traps.taken(level, world), traps = new Set((level.traps || []).map(t => t.i + ',' + t.j));
  for (const h of level.hazards) {
    assert.ok(P.kinds.includes(h.kind), at + ': вид ' + h.kind);
    assert.ok(h.cells.length >= 2 && h.cells.length <= P.len, at + ': длина ' + h.cells.length);
    for (const [i, j] of h.cells) {
      assert.ok(!taken.has(i + ',' + j) && !traps.has(i + ',' + j), at + ': занятая клетка ' + i + ',' + j);
      assert.ok(Explore.isFloor(world, i, j) && !world.roomAt[j][i], at + ': не проход ' + i + ',' + j);
    }
  }
  // walkable: they shut nothing (every floor cell still leads to the entrance)
  const floor = world.rows.join('').split('').filter(c => '.,:;=/'.includes(c)).length;
  assert.equal(Object.keys(Explore.reachableAll(world, Object.fromEntries(world.gates.map(q => [q.id, !!q.open])))).length, floor, at);
}));

test('опасные клетки: каждое действие в них стоит HP своего вида; карта ведёт в обход, если обход есть', () => {
  const { level, world } = make(2, 'A'), h = level.hazards[0], [i, j] = h.cells[0];
  assert.equal(Hazards.at(level, i, j).id, h.id);
  assert.equal(Hazards.at(level, 0, 0), null);
  assert.equal(Hazards.cost(h, 3), 3 * Hazards.kind(h).dmg);
  // a way through it and round it: the map's route keeps off it while it can
  world.avoid = Hazards.avoid(level);
  const s = Explore.start(world, level);
  for (let b = 0; b < world.h; b++) for (let a = 0; a < world.w; a++) s.inked[a + ',' + b] = true;
  const [dx, dy] = h.axis === 'x' ? [1, 0] : [0, 1], last = h.cells[h.cells.length - 1];
  Object.assign(s, { i: h.cells[0][0] - dx, j: h.cells[0][1] - dy, room: '' });
  const goal = [last[0] + dx, last[1] + dy], path = Explore.route(world, s, goal[0], goal[1]), through = Explore.routeBy(world, s, goal[0], goal[1], null);
  assert.ok(path && through, 'путь есть');
  const inside = (p) => p.some(([a, b]) => world.avoid.has(a + ',' + b));
  assert.ok(inside(through), 'напрямую через участок');
  if (path.length > through.length) assert.ok(!inside(path), 'в обход, раз он есть');
});

test('рана: крит оставляет рану в своей зоне, одну на зону; голова и бок дают КД хуже, рука слабее бьёт, нога медленнее', () => {
  const W = Brawl.woundParams();
  const crit = (zone, hurt) => {
    const s = Brawl.start('shnyr', { seed: 1, kit: 'swords+fists', hands: ['iron_sword', 'fist'], rolls: [20, 2, 2], hurt });
    const o = { st: null, heroGuard: [], guardQ: 1, pl: { act: 'strike', strikes: [{ zone, dmg: 3 }] }, reeling: true }, ev = [];
    Brawl.foeBlowsDnd(s, o, false, { reaction: false }, ev);
    return { s, ev };
  };
  const a = crit('head');
  same(a.ev.filter(e => e.type === 'wound'), [{ type: 'wound', zone: 'head' }]);
  assert.equal(Brawl.heroAc(a.s, 'head'), Brawl.params().heroAc - W.ac, 'КД головы');
  assert.equal(crit('head', { head: 1 }).ev.filter(e => e.type === 'wound').length, 0, 'вторая в ту же зону не ложится');
  const plain = Brawl.start('shnyr', { kit: 'swords+fists', hands: ['iron_sword', 'fist'] });
  const legs = Brawl.start('shnyr', { kit: 'swords+fists', hands: ['iron_sword', 'fist'], hurt: { legs: 1, arms: 1, body: 1 } });
  assert.equal(Brawl.initBonus(plain) - Brawl.initBonus(legs), W.slow, 'нога: инициатива');
  assert.equal(legs.hero.weak, W.dmg, 'рука: удар слабее');
  assert.equal(Brawl.heroAc(legs, 'body'), Brawl.heroAc(plain, 'body') - W.ac, 'бок: КД');
  // a plain hit (no crit, not heavy) leaves none
  const s = Brawl.start('shnyr', { seed: 1, kit: 'swords+fists', hands: ['iron_sword', 'fist'], rolls: [15, 2, 2] }), ev = [];
  Brawl.foeBlowsDnd(s, { st: null, heroGuard: [], guardQ: 1, pl: { act: 'strike', strikes: [{ zone: 'arms', dmg: 3 }] }, reeling: true }, false, { reaction: false }, ev);
  assert.equal(ev.filter(e => e.type === 'wound').length, 0);
});

test('Веда шьёт раны за серебро, кровать их не лечит, смерть снимает', () => {
  const p = Sortie.newProfile(), price = Sortie.careParams().mendPrice;
  p.hurt = { arms: 1, legs: 1 };
  assert.equal(Sortie.hurtWords(p), 'рука, нога');
  assert.equal(Sortie.mendPrice(p), 2 * price);
  assert.equal(Sortie.canMend(p).ok, false, 'без денег');
  rich(p, 100);
  const night = Sortie.sleep(p);
  assert.ok(night.ok);
  assert.equal(Sortie.hurtZones(p).length, 2, 'кровать раны не шьёт');
  const r = Sortie.mend(p);
  same([r.ok, r.price, Sortie.hurtZones(p).length], [true, 2 * price, 0]);
  assert.equal(Sortie.canMend(p).reason, 'ран нет');
  p.hurt = { head: 1 };
  Sortie.die(p, Sortie.begin(p, 1));
  assert.equal(Sortie.hurtZones(p).length, 0, 'Печать возвращает целым');
});

test('еда у Кармы: +HP сверх полного на один следующий спуск; второй раз до спуска не накормит', () => {
  const p = Sortie.newProfile(), C = Sortie.careParams(), max = Sortie.params().heroHp;
  assert.equal(Sortie.canEat(p).ok, false, 'без денег');
  rich(p, 20);
  const e = Sortie.eat(p);
  same([e.ok, e.hp, p.fed], [true, C.foodHp, C.foodHp]);
  assert.equal(Sortie.canEat(p).ok, false, 'сыт');
  const so = Sortie.begin(p, 1);
  same([so.hp, so.hpMax, p.fed], [max + C.foodHp, max + C.foodHp, 0]);
  // the fight takes his sortie's maximum
  const s = Brawl.start('shnyr', { hero: { hp: so.hp, hpMax: so.hpMax }, hands: ['iron_sword', 'fist'] });
  same([s.hero.hp, s.hero.hpMax], [max + C.foodHp, max + C.foodHp]);
  // home: what is over full is gone; the next sortie is plain again
  Sortie.home(p, so);
  assert.equal(Sortie.hpOf(p), max);
  same([Sortie.begin(p, 1).hpMax], [max]);
  assert.ok(Sortie.canEat(p).ok, 'можно снова');
});

// 2026-11-28 (decision 128) the townsfolk's goods: Карма's dish and drink, Веда's belt things (Goods.js)
test('Карма: одно блюдо и одно питьё до спуска, цены автора; на спуске они становятся бонусами вылазки и съедены', () => {
  const p = Sortie.newProfile();
  same(['stew', 'roast', 'bread', 'beer', 'sbiten'].map(id => Goods.mealPrice(id)), [8, 20, 12, 10, 14], 'цены (удвоены автором)');
  assert.equal(Goods.canMeal(p, 'roast').ok, false, 'без денег');
  rich(p, 100);
  assert.ok(Goods.takeMeal(p, 'roast').ok);
  assert.equal(Goods.canMeal(p, 'stew').ok, false, 'второе блюдо нельзя');
  assert.ok(Goods.canMeal(p, 'beer').ok, 'питьё можно');
  assert.ok(Goods.takeMeal(p, 'beer').ok);
  assert.ok(Goods.mealFull(p) && !Goods.canMeal(p, 'sbiten').ok, 'одно питьё');
  assert.equal(Sortie.wallet(p), 100 - 20 - 10);
  const so = Sortie.begin(p, 1), P = Goods.params();
  same(so.boons, { hit: P.roastHit, init: P.beerInit, ac: -P.beerAc }, 'жаркое и пиво');
  assert.ok(!Goods.mealFull(p) && Goods.canMeal(p, 'stew').ok, 'после спуска снова');
  // the fight takes them: to hit, initiative, armor class
  const plain = Brawl.start('shnyr', { kit: 'swords+fists', hands: ['iron_sword', 'fist'] });
  const fed = Brawl.start('shnyr', { kit: 'swords+fists', hands: ['iron_sword', 'fist'], boons: so.boons });
  assert.equal(Brawl.initBonus(fed) - Brawl.initBonus(plain), P.beerInit);
  assert.equal(Brawl.heroAc(fed, 'body'), Brawl.heroAc(plain, 'body') - P.beerAc);
  assert.equal(fed.hero.hitPlus, P.roastHit);
  // bread: the first two growths of Чутьё swallowed; sbiten: the first wound of the sortie does not open
  Goods.takeMeal(p, 'bread'); Goods.takeMeal(p, 'sbiten');
  const so2 = Sortie.begin(p, 1);
  same([Devices.hush(so2), Devices.hush(so2), Devices.hush(so2)], [true, true, false], 'хлеб: два раза');
  const crit = (boons) => {
    const s = Brawl.start('shnyr', { seed: 1, kit: 'swords+fists', hands: ['iron_sword', 'fist'], rolls: [20, 2, 2, 20, 2, 2], boons }), ev = [];
    const o = { st: null, heroGuard: [], guardQ: 1, pl: { act: 'strike', strikes: [{ zone: 'head', dmg: 3 }, { zone: 'body', dmg: 3 }] }, reeling: true };
    Brawl.foeBlowsDnd(s, o, false, { reaction: false }, ev);
    return ev.filter(e => e.type === 'wound' || e.type === 'warded').map(e => e.type + ':' + e.zone);
  };
  same(crit(so2.boons), ['warded:head', 'wound:body'], 'сбитень держит одну рану');
  same(crit({}), ['wound:head', 'wound:body']);
});

test('Веда: противоядие, тишина и взгляд считают действия; жгут держит одну рану; путь один; боевые вещи вне боя не применить', () => {
  const p = Sortie.newProfile(), so = Sortie.begin(p, 1), P = Goods.params();
  const use = (id) => { p.belt[0] = id; return Sortie.useItem(p, so, { belt: 0 }); };
  p.belt[0] = 'antidote';
  assert.equal(Sortie.useItem(p, null, { belt: 0 }).ok, false, 'в Кромке не пьют');
  assert.ok(use('antidote').ok && p.belt[0] === '', 'выпито с пояса');
  assert.ok(use('quiet_tincture').ok && use('sight_tincture').ok);
  same([so.boons.antidote, so.boons.quiet, so.boons.sight], [P.antidote, P.quiet, P.sight]);
  for (let k = 0; k < P.antidote; k++) Goods.tick(so);
  same([so.boons.antidote, so.boons.quiet], [0, P.quiet - P.antidote], 'по действию');
  assert.ok(Devices.hush(so) && Devices.hush(so) && so.boons.hushBy === 'quiet', 'тишина держит Чутьё, пока идут действия');
  assert.ok(use('path_tincture').ok && !use('path_tincture').ok, 'путь виден, второй не нужен');
  assert.equal(use('tourniquet').reason, 'ран нет');
  p.hurt = { legs: 1, body: 1 };
  assert.ok(use('tourniquet').ok && use('tourniquet').ok && !use('tourniquet').ok, 'две раны, два жгута');
  same(so.boons.tied, ['body', 'legs']);
  const tied = Brawl.start('shnyr', { kit: 'swords+fists', hands: ['iron_sword', 'fist'], hurt: p.hurt, boons: so.boons });
  const plain = Brawl.start('shnyr', { kit: 'swords+fists', hands: ['iron_sword', 'fist'] });
  same([Brawl.heroAc(tied, 'body'), Brawl.initBonus(tied), tied.hero.hurt.body], [Brawl.heroAc(plain, 'body'), Brawl.initBonus(plain), 1], 'перетянутые раны есть, но не мешают');
  for (const id of ['blind_powder', 'ward_scroll', 'fire_scroll']) assert.equal(use(id).ok, false, id + ' только в бою');
  // her shelf: a few of each a Moon
  assert.equal(Sortie.shelfLeft(p, 'veda', 'quiet_tincture'), 1);
  Sortie.tookFromShelf(p, 'veda', 'quiet_tincture');
  assert.ok(!Sortie.stock(p, 'veda').includes('quiet_tincture'), 'кончилась до новой Луны');
});

test('бой: порошок даёт врагу помеху на два размена, свиток крепости КД +2 один раз, свиток жара 2d6 сразу и может добить', () => {
  const P = Goods.params(), start = (belt, extra) => Brawl.start('shnyr', Object.assign({ seed: 3, kit: 'swords+fists', hands: ['iron_sword', 'fist'], hero: { hp: 30, belt } }, extra || {}));
  const s = start({ blind_powder: 1, ward_scroll: 2, fire_scroll: 1 });
  assert.equal(Brawl.whyNoUse(s, 'blind_powder'), '');
  assert.ok(Brawl.isBonus(s, 'fire_scroll'), 'удары остаются');
  Brawl.useEffect(s, 'blind_powder', []);
  assert.equal(Brawl.advantage(s.hero, s.foe, []), -1, 'помеха врагу');
  Brawl.tickConditions(s, []);
  assert.equal(Brawl.advantage(s.hero, s.foe, []), -1, 'и в следующий размен');
  Brawl.tickConditions(s, []);
  assert.equal(Brawl.advantage(s.hero, s.foe, []), 0, 'потом прошла');
  const ac = Brawl.heroAc(s, 'body');
  Brawl.useEffect(s, 'ward_scroll', []);
  assert.equal(Brawl.heroAc(s, 'body'), ac + P.ward);
  assert.equal(Brawl.whyNoUse(s, 'ward_scroll'), 'свиток уже действует');
  const f = start({ fire_scroll: 1 }, { rolls: [6, 6] }), hp = f.foe.hp, e2 = [];
  Brawl.useEffect(f, 'fire_scroll', e2);
  same([e2[0].dmg, f.foe.hp], [Math.min(12, hp), Math.max(0, hp - 12)], 'два кубика');
  // a whole exchange with the scroll of heat that burns him down: nobody strikes, the fight is won
  const w = start({ fire_scroll: 1 }, { rolls: [6, 6] });
  w.foe.hp = 5;
  const r = Brawl.resolve(w, { stance: Brawl.kit(w).stances[0].id, atk: [], block: [], use: 'fire_scroll' });
  assert.equal(w.phase, 'won', JSON.stringify(r.map(x => x.type)));
  assert.equal(w.hero.belt.fire_scroll, 0);
  assert.equal(Brawl.whyNoUse(start({ antidote: 1 }), 'antidote'), 'это не для боя');
});

test('Радим: заточка 30, двуручное 50, два клинка вдвое; +1 к попаданию только этим оружием; подгонка 20 за вещь, КД +1 на её месте; всё до конца вылазки', () => {
  const p = Sortie.newProfile(), W = Goods.workParams();
  same([W.hone, W.hone2h, W.fit], [30, 50, 20], 'цены автора');
  p.hands = { r: 'fist', l: 'fist' };
  assert.equal(Goods.canHone(p).reason, 'точить нечего', 'кулаки не точат');
  p.hands = { r: 'axe', l: 'handaxe' };
  assert.equal(Goods.honePrice(p), 2 * W.hone, 'два одноручных');
  p.hands = { r: 'iron_sword', l: 'shield' };
  assert.equal(Goods.honePrice(p), W.hone, 'щит не точат');
  p.hands = { r: 'old_sword2h', l: 'old_sword2h' };
  assert.equal(Goods.honePrice(p), W.hone2h, 'двуручное');
  rich(p, 200);
  assert.ok(Goods.hone(p).ok && !Goods.canHone(p).ok, 'наточено, второй раз не нужно');
  same(Goods.honed(p), ['old_sword2h']);
  const ac0 = Inventory.armorAc(p).body;
  p.armor = { head: '', body: 'mail', arms: '', legs: '' };
  const worn = Inventory.armorAc(p).body;
  assert.equal(Goods.fitPrice(p), W.fit);
  assert.ok(Goods.fit(p).ok);
  assert.equal(Inventory.armorAc(p).body, worn + W.fitAc, 'КД корпуса +1');
  assert.ok(worn > ac0);
  // the fight: +1 to hit with that weapon only
  const hit = (honed) => {
    const s = Brawl.start('shnyr', { seed: 2, kit: 'swords2h', hands: ['old_sword2h'], rolls: [10, 3, 3, 10, 3, 3], honed });
    return Brawl.heroBlowsDnd(s, { st: Brawl.kit(s).stances[0], atk: ['body'], pl: null, foeGuard: '' }, false, {}, [])[0].roll.total;
  };
  assert.equal(hit(Goods.honed(p)) - hit([]), W.honeHit, '+1 к попаданию');
  // a sortie over: worn off
  const so = Sortie.begin(p, 1);
  Sortie.settle(p, so);
  same([Goods.honed(p), Inventory.armorAc(p).body], [[], worn], 'после вылазки снова тупое');
});

test('Мартен: свиток возврата 500, один на Луну, доверие не сбавляет ни цену, ни лимит; при смертельном ударе горит только с пояса', () => {
  const g2 = loadScripts(['js/Constants.js', 'js/ItemsData.js', 'js/BrawlData.js', 'js/Inventory.js', 'js/Brawl.js', 'js/Sortie.js', 'js/Trade.js', 'js/Goods.js']);
  const S = g2.get('Sortie'), G = g2.get('Goods'), Tr = g2.get('Trade'), p = S.newProfile();
  same(S.shopGoods(p, 'marten').map(x => x.id + ':' + x.price), ['recall_scroll:500']);
  p.trade = { marten: 100000 };
  assert.equal(Tr.level(p, 'marten'), 2, 'свой человек');
  same(S.shopGoods(p, 'marten').map(x => x.price), [500], 'цена твёрдая');
  assert.equal(S.shelfLeft(p, 'marten', 'recall_scroll'), 1, 'один');
  S.tookFromShelf(p, 'marten', 'recall_scroll');
  same([S.shelfLeft(p, 'marten', 'recall_scroll'), S.stock(p, 'marten').length], [0, 0], 'до новой Луны больше нет');
  p.moon++;
  assert.equal(S.shelfLeft(p, 'marten', 'recall_scroll'), 1, 'новая Луна');
  // the deadly blow: only the belt's scroll burns
  g2.get('Inventory').add(p, 'recall_scroll');
  assert.equal(G.recallAtDeath(p), false, 'в мешке не спасает');
  p.belt = ['bandage', 'recall_scroll', ''];
  assert.ok(G.recallAtDeath(p));
  same(p.belt, ['bandage', '', ''], 'сгорел с пояса');
  assert.equal(G.recallParams().hp, 1);
});

test('находки яруса I за Луну (решение 128): серебра в контейнерах вдвое меньше, бинтов около 6, настоев около 4', () => {
  const SOURCES = g.get('SORTIE_SOURCES'), sum = { coins: 0, bandage: 0, draught: 0 };
  let n = 0;
  for (const v of ['A', 'B']) for (let moon = 1; moon <= 4; moon++) {
    const { p, level } = make(1, v, moon), ids = new Set();
    JSON.stringify(level, (k, val) => { if (typeof val === 'string' && SOURCES[val]) ids.add(val); return val; });
    for (const id of ids) for (const it of (Sortie.box(p, id) || { items: [] }).items) {
      if (it.coins) sum.coins += it.coins;
      if (it.id in sum) sum[it.id]++;
    }
    n++;
  }
  const avg = { coins: sum.coins / n, bandage: sum.bandage / n, draught: sum.draught / n };
  assert.ok(avg.coins > 330 && avg.coins < 560, 'серебро ' + avg.coins + ' (было около 870)');
  assert.ok(avg.bandage > 3.5 && avg.bandage < 8.5, 'бинты ' + avg.bandage + ' (было около 15)');
  assert.ok(avg.draught > 2.5 && avg.draught < 6.5, 'настои ' + avg.draught + ' (было около 10)');
  same([Sortie.coinShare(20), Sortie.coinShare(1), Sortie.coinShare(0)], [10, 1, 0]);
});
