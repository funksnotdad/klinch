// The merchants' chains, the Seal's order of a Moon and the finds (2026-11-26, the author's list 42, 43, 44):
// a chain that cannot be handed in, a reward paid twice, an order paid at a death or a find that drops forever
// breaks the economy without a word. Quests.js with Sortie.js and the data, as the game loads them.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadScripts } from './browser-scripts.mjs';

const load = () => {
  const g = loadScripts(['js/Constants.js', 'js/Levels.js', 'js/LevelsTier1.js', 'js/LevelsDeep.js', 'js/Storeys.js', 'js/LevelsTier1Low.js', 'js/Explore.js',
    'js/ItemsData.js', 'js/BrawlData.js', 'js/Inventory.js', 'js/Sortie.js', 'js/Trade.js', 'js/Quests.js', 'js/DiaryData.js', 'js/QuestData.js']);
  return { g, Sortie: g.get('Sortie'), Inventory: g.get('Inventory'), Quests: g.get('Quests'), Trade: g.get('Trade'), TIERS: g.get('LEVEL_TIERS'),
    QUESTS: g.get('QUESTS'), FINDS: g.get('DIARY_FINDS'), Diary: g.get('Diary'), CHAINS: g.get('QUEST_CHAINS') };
};

const fresh = (Sortie) => Object.assign(Sortie.newProfile(), { prologue: 'done' });
const silver = (Sortie, p) => Sortie.wallet(p);

test('цепочка Радима: два оружия из Хранилища (купленное не в счёт), два Надзирателя после взятия, молот в отмеченном сундуке и выбор', () => {
  const { Sortie, Inventory, Quests, Trade, TIERS } = load();
  const p = fresh(Sortie);
  assert.ok(Quests.is(p, 'radim', 'end'), 'горн холодный: работы нет');
  p.forgeLit = true;
  assert.ok(Quests.is(p, 'radim', '1') && !Quests.is(p, 'radim', 'on'));
  assert.ok(Quests.take(p, 'radim') && Quests.is(p, 'radim', 'on'));
  assert.ok(p.took.chain_radim, 'в журнале');
  Inventory.add(p, 'axe');                                  // bought: no source
  Inventory.add(p, 'knife', { source: 't2_chest' });
  assert.ok(!Quests.ready(p, 'radim'), 'купленное не считается');
  assert.equal(Quests.give(p, 'radim'), null);
  Inventory.add(p, 'mace', { source: 'body_2W' });
  assert.ok(Quests.is(p, 'radim', 'ready'));
  const before = Sortie.stock(p, 'radim').length;
  assert.ok(Quests.give(p, 'radim'));
  assert.deepEqual([...p.bag.map(x => x.id)].sort(), ['axe'], 'отдал два из Хранилища, купленное осталось');
  assert.equal(Sortie.stock(p, 'radim').length, before + 1, 'на полке вещью больше');
  assert.equal(Quests.give(p, 'radim'), null, 'второй раз не сдать');
  // link 2: the wardens killed before it was taken do not count
  Quests.killed(p, 'warden', 2);
  assert.ok(Quests.take(p, 'radim'));
  Quests.killed(p, 'warden', 2);
  assert.ok(!Quests.ready(p, 'radim'));
  Quests.killed(p, 'shnyr', 1);
  Quests.killed(p, 'warden', 2);
  const cash = silver(Sortie, p);
  assert.ok(Quests.give(p, 'radim'));
  assert.equal(silver(Sortie, p), cash + 25);
  assert.equal(Trade.level(p, 'radim'), 1, 'доверие у прилавка');
  // link 3: the hammer lies in the chest marked on tier II this Moon, bound to the hero once taken
  assert.ok(Quests.take(p, 'radim'));
  const level = TIERS[2].A;
  const m = Quests.marks(p, level, 2);
  assert.equal(m.length, 1, 'метка на ярусе II');
  assert.equal(Quests.marks(p, TIERS[1].A, 1).length, 0, 'на первом ярусе метки нет');
  const sp = p.chains.radim.spot;
  assert.deepEqual([m[0].i, m[0].j], [sp.i, sp.j]);
  const box = Sortie.box(p, sp.source);
  const ham = box.items.find(x => x.id === 'radim_hammer');
  assert.ok(ham && ham.bound, 'молот в сундуке, привязан');
  assert.equal(Quests.marks(p, level, 2).length, 0, 'сундук открыт: метка снята');
  Inventory.takeAll(p, Inventory.boxGrid(box));
  assert.ok(Quests.ready(p, 'radim'));
  assert.equal(Quests.give(p, 'radim'), null, 'без выбора не сдать');
  const c2 = silver(Sortie, p);
  assert.ok(Quests.give(p, 'radim', 'b'));
  assert.equal(silver(Sortie, p), c2 + 60, 'шестьдесят от Каспара');
  assert.equal(Trade.level(p, 'radim'), 0, 'Радим больше не знает героя у прилавка');
  assert.ok(p.story.radim_hammer_sold && !p.bag.some(x => x.id === 'radim_hammer'));
  assert.ok(Quests.is(p, 'radim', 'end'), 'цепочка закончена');
});

test('выбор последнего звена: у каждого ответа своё последствие, Эхо и Silence не путаются', () => {
  const { Sortie, Inventory, Quests, Diary } = load();
  const run = (c, item, pick) => {
    const p = fresh(Sortie);
    p.chains[c] = { link: 2, on: true, base: 0, pick: '' };
    Inventory.add(p, item, { source: 'x', bound: true });
    assert.ok(Quests.give(p, c, pick), c + ' ' + pick);
    return p;
  };
  let p = run('veda', 'veda_notes', 'a');
  assert.deepEqual([p.echo, p.silence, p.trust.veda, !!p.story.veda_closed], [0, 1, 1, true]);
  p = run('veda', 'veda_notes', 'b');
  assert.deepEqual([p.echo, p.silence, !!p.story.veda_read], [1, 0, true]);
  p = run('zhdan', 'cage_bones', 'a');
  assert.ok(Diary.thoughts(p).some(t => t.id === 'matis'), 'мысль о Матисе');
  assert.equal(p.silence, 0);
  p = run('zhdan', 'cage_bones', 'b');
  assert.deepEqual([p.silence, Sortie.wallet(p)], [1, 30]);
  p = run('kaspar', 'kontor_ledger', 'b');
  assert.deepEqual([p.trust.tilda, !!p.story.tilda_ledger, p.silence], [1, true, 0]);
});

test('Ждан: четвёртая полка Кладовой за Тибо, одна; она переживает смерть и сохранение', () => {
  const { Sortie, Quests } = load();
  const p = fresh(Sortie);
  p.took.down = true;
  p.chains.zhdan = { link: 1, on: false, base: 0, pick: '' };
  Quests.take(p, 'zhdan');
  Quests.killed(p, 'tibo', 1);
  assert.ok(Quests.give(p, 'zhdan'));
  assert.equal(p.stash.pages.length, 4);
  assert.equal(Quests.addPage(p, 'Кладовая · IV'), false, 'вторая не появится');
  p.stash.pages[3].items.push({ uid: 99, id: 'knife', x: 0, y: 0 });
  Sortie.die(p, Sortie.begin(p, 1));
  const back = JSON.parse(JSON.stringify(p));
  assert.equal(back.stash.pages.length, 4);
  assert.equal(back.stash.pages[3].items[0].id, 'knife');
});

test('Каспар: страховка даром за поручение, одна', () => {
  const { Sortie, Inventory, Trade } = load();
  const p = fresh(Sortie);
  p.freeInsure = 1;
  Inventory.add(p, 'iron_sword');
  assert.equal(Trade.canInsure(p).price, 0);
  assert.ok(Trade.insure(p));
  assert.equal(p.freeInsure, 0);
  Inventory.add(p, 'axe');
  assert.ok(Trade.canInsure(p).price > 0, 'следующая за деньги');
});

test('заказ Печати: три разных на Луну, спрашивает раз в Луну; убитые на своём ярусе; плата один раз при выходе, новая Луна снимает', () => {
  const { Sortie, Quests } = load();
  const p = fresh(Sortie);
  assert.ok(Quests.orderDue(p));
  const offers = Quests.offers(p);
  assert.equal(offers.length, 3);
  assert.equal(new Set(offers.map(o => o.kind)).size, 3, 'разные');
  assert.deepEqual(Quests.offers(p).map(o => o.kind), offers.map(o => o.kind), 'та же Луна, те же заказы');
  // the kill order, whichever place it takes in the offers of some Moon
  let k = -1;
  for (let m = 1; m < 40 && k < 0; m++) { p.moon = m; k = Quests.offers(p).findIndex(o => o.kind === 'kill'); }
  assert.ok(k >= 0, 'заказ на тварей бывает');
  const o = Quests.takeOrder(p, k);
  assert.ok(!Quests.orderDue(p), 'в эту Луну больше не спросит');
  assert.equal(o.tier, 1);
  const so = Sortie.begin(p, 1);
  Quests.killed(p, 'warden', 2);
  for (let n = 0; n < o.n - 1; n++) Quests.killed(p, 'shnyr', 1);
  assert.ok(!Quests.orderProgress(p).done, 'на другом ярусе не в счёт');
  Quests.killed(p, 'rotter', 1);
  assert.ok(Quests.orderProgress(p).done);
  const r = Sortie.settle(p, so);
  assert.equal(r.order, o.pay);
  assert.equal(r.income, o.pay);
  assert.equal(Sortie.wallet(p), o.pay);
  assert.equal(Sortie.settle(p, Sortie.begin(p, 1)).order, 0, 'второй раз не платит');
  Sortie.sleep(p);
  assert.equal(Quests.order(p), null, 'новая Луна снимает заказ');
  assert.ok(Quests.orderDue(p), 'и спросит снова');
  // with a debt the Seal withholds its share of the order's pay too
  const q = fresh(Sortie);
  q.debt = 40;
  let c = -1;
  for (let m = 1; m < 40 && c < 0; m++) { q.moon = m; c = Quests.offers(q).findIndex(x => x.kind === 'chests'); }
  const oc = Quests.takeOrder(q, c);
  for (const id of ['chest_a', 'chest_b', 'chest_c']) Sortie.box(q, id);
  const rc = Sortie.settle(q, Sortie.begin(q, 1));
  assert.equal(rc.order, oc.pay);
  assert.equal(rc.withheld, Math.floor(oc.pay * 0.25));
});

test('заказ "вынести серебро" считается при выходе; смерть заказ не оплачивает', () => {
  const { Sortie, Inventory, Quests } = load();
  const p = fresh(Sortie);
  let k = -1;
  for (let m = 1; m < 40 && k < 0; m++) { p.moon = m; k = Quests.offers(p).findIndex(o => o.kind === 'silver'); }
  const o = Quests.takeOrder(p, k), so = Sortie.begin(p, 1);
  Inventory.add(p, 'silver_pouch', { coins: o.n, source: 'x' });
  const d = fresh(Sortie);
  Object.assign(d, JSON.parse(JSON.stringify(p)));
  Sortie.die(d, Sortie.begin(d, 1));
  assert.equal(Quests.order(d), null, 'смерть: новая Луна, заказа нет');
  assert.equal(Sortie.settle(p, so).order, o.pay);
});

test('находки: трофей хозяина всегда, простой редко; в дневник один раз; найденный больше не выпадает; книги в сундуках своего яруса', () => {
  const { Sortie, Inventory, Quests, FINDS, Diary } = load();
  assert.equal(Object.keys(FINDS).length, 22);
  for (const id of Object.keys(FINDS)) assert.ok(Inventory.item(id) && Inventory.item(id).price > 0, id + ': вещь с ценой');
  const p = fresh(Sortie);
  const box = Sortie.bodyBox(p, '2B', 'gatekeeper', 'Привратник');
  assert.ok(box.items.some(x => x.id === 'trophy_gatekeeper'), 'с хозяина всегда');
  Inventory.takeAll(p, Inventory.boxGrid(box));
  assert.deepEqual([...Sortie.afterGear(p)], ['Ключ от кандалов']);
  assert.deepEqual([...Sortie.afterGear(p)], [], 'второй раз не пишется');
  assert.equal(Diary.finds(p).length, 1);
  assert.ok(Diary.unread(p) > 0);
  Sortie.sleep(p);
  assert.ok(!Sortie.bodyBox(p, '2B', 'gatekeeper', 'Привратник').items.some(x => x.id === 'trophy_gatekeeper'), 'найденный не выпадает');
  // a plain kind: rarely, over many bodies
  let n = 0;
  for (let k = 0; k < 400; k++) { const q = fresh(Sortie); q.moon = k + 1; if (Sortie.bodyBox(q, 'r' + k, 'shnyr', 'Шнырь').items.some(x => x.id === 'trophy_shnyr')) n++; }
  assert.ok(n > 10 && n < 70, 'трофей Шныря редко: ' + n + ' из 400');
  // books: only of the chest's tier
  const seen = new Set();
  for (let k = 0; k < 300; k++) {
    const q = fresh(Sortie); q.moon = k + 1;
    for (const id of ['chest_a', 'chest_b', 'chest_e']) for (const x of Sortie.box(q, id).items) if (FINDS[x.id]) { assert.equal(FINDS[x.id].tier, 1, x.id); seen.add(x.id); }
  }
  assert.deepEqual([...seen].sort(), ['book_bakery', 'book_prayer']);
});

test('журнал: у цепочки видно только сданное и взятое; заказ Печати виден, пока идёт его Луна', () => {
  const { Sortie, Quests, QUESTS } = load();
  const p = fresh(Sortie);
  p.forgeLit = true;
  const q = QUESTS.find(x => x.id === 'chain_radim');
  const shown = () => q.steps.filter(s => s.when(p)).length;
  assert.equal(shown(), 0);
  Quests.take(p, 'radim');
  assert.equal(shown(), 1);
  assert.equal(q.steps[0].count(p), '0 / 2');
  p.chains.radim = { link: 1, on: false, base: 0, pick: '' };
  assert.equal(shown(), 1);
  const o = QUESTS.find(x => x.id === 'order');
  assert.ok(!o.when(p));
  Quests.takeOrder(p, 0);
  assert.ok(o.when(p) && typeof o.steps[0].text === 'function' && o.steps[0].text(p).length > 5);
  Sortie.newMoon(p);
  assert.ok(!o.when(p));
});

// 2026-12-02 (the author's list of 29.11, item 7): the prologue opens Кромка step by step. A place shut
// where the next step waits locks the new game for good, and nothing says so.
test('пролог открывает Кромку по шагам: площадь и таверна, ворота, таверна на ночь, потом всё; тупиков нет', () => {
  const { g, Sortie, QUESTS } = load();
  const shut = g.get('prologueShut'), stages = g.get('PROLOGUE_STAGES');
  const places = Object.keys(loadScripts(['js/TownData.js']).get('TOWN_PLACES')).sort();
  const at = (stage, story) => Object.assign(Sortie.newProfile(), { prologue: stage, story: story || {} });
  const open = (stage, story) => places.filter(id => !shut(at(stage, story), id));
  const base = ['cemetery', 'crypt'];                     // the stash and the slab: never shut
  const want = { cellar: base, slab: base, back: base, road: [...base, 'square', 'tavern'], night: [...base, 'tavern'], morning: [...base, 'tavern'] };
  for (const st of stages) if (st !== 'done') assert.deepEqual(open(st), [...want[st]].sort(), st);
  assert.deepEqual(open('road', { prolog_radim: true }), [...want.road].sort(), 'Радим есть, Кармы нет: таверна открыта');
  assert.deepEqual(open('road', { prolog_karma: true }), [...want.road].sort(), 'Карма есть, Радима нет: площадь открыта');
  assert.deepEqual(open('road', { prolog_radim: true, prolog_karma: true }), [...base, 'gate'].sort(), 'оба разговора: только ворота');
  assert.ok(open('road').indexOf('gate') < 0, 'без разговоров ворота закрыты');
  assert.deepEqual(open('done'), places, 'после ночи открыто всё');
  assert.deepEqual(places.filter(id => !shut({ prologue: undefined }, id)), places, 'игра до пролога: всё открыто');
  for (const st of stages) for (const id of places) {
    const w = shut(at(st, {}), id);
    assert.ok(!w || (w.length > 10 && !/[—–«»]/.test(w)), st + ' ' + id + ': ' + w);
  }
  // the journal: talk to Радим and Карма before the road
  const leave = QUESTS.find(q => q.id === 'leave');
  const steps = (stage, story) => [...leave.steps].map(s => s.done(at(stage, story)));
  assert.deepEqual(steps('road'), [false, false, false, false]);
  assert.deepEqual(steps('road', { prolog_karma: true }), [false, true, false, false]);
  assert.deepEqual(steps('back').slice(0, 2), [true, true], 'сохранение после дороги без флагов: оба шага закрыты');
  assert.ok(steps('done').every(Boolean));
});
