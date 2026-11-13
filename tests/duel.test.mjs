// Duel.js — the «Клинч» rules (GDD v0.4 §5). The control duel and the edge cases come from
// the playtest protocol (Материалы/04): a damage formula that drifts breaks the game silently.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadScripts } from './browser-scripts.mjs';

const load = () => loadScripts(['js/Constants.js', 'js/DuelData.js', 'js/Duel.js']).get('Duel');
const B = (sector) => ({ kind: 'block', sector });
const DODGE = { kind: 'dodge' }, SHOVE = { kind: 'shove' };
const snap = (s) => [s.enemy.hp, s.enemy.posture, s.hero.hp, s.hero.posture, s.hero.charges];

// The protocol's control duel (GDD v0.4) with the PT-01 change: «Присмотреться» also costs a charge.
test('контрольная дуэль протокола: 48/24 → 48/28 → 36/9 → 24/0 → победа, герой 100/36', () => {
  const Duel = load();
  const s = Duel.start('goblin', { seed: 7, script: ['chop_top', 'thrust', 'grab', 'feint'] });
  assert.equal(s.poseId, 'overhead');
  Duel.clash(s, B('top'));
  assert.deepEqual(snap(s), [48, 24, 100, 50, 3], 'ход 1: Удар + Блок Верх против Рубящего Верха');
  assert.equal(s.poseId, 'weight_right');
  assert.equal(Duel.inspect(s), true);
  assert.equal(s.intent, 'thrust', 'присмотрелся — раскрыт Тычок');
  Duel.clash(s, DODGE);
  assert.deepEqual(snap(s), [48, 28, 100, 50, 1], 'ход 2: Присмотреться (заряд) + Уклон (заряд) — без удара, враг +4');
  assert.equal(s.poseId, 'crouch');
  Duel.clash(s, SHOVE);
  assert.deepEqual(snap(s), [36, 9, 100, 40, 1], 'ход 3: Удар + Толчок против Захвата, регенерации нет');
  assert.equal(s.poseId, 'overhead');
  Duel.clash(s, SHOVE);
  assert.deepEqual(snap(s), [24, 0, 100, 30, 1], 'ход 4: Удар + Толчок против Обманки — враг ошеломлён');
  assert.equal(s.phase, 'opportunity');
  assert.equal(s.poseId, null, 'на ходу возможности позы нет');
  const ev = Duel.finisher(s);
  assert.equal(s.phase, 'won');
  assert.ok(ev.some(e => e.type === 'victory'));
  assert.equal(s.hero.posture, 36, 'герой 100/36 после +6');
});

test('Толчок: при Стойкости 10 нельзя, при 11 — платит 10 и остаётся с 1 до атаки', () => {
  const Duel = load();
  const s = Duel.start('goblin', { script: ['thrust'] });
  s.hero.posture = 10;
  assert.equal(Duel.canRespond(s, SHOVE).ok, false);
  s.hero.posture = 11;
  assert.equal(Duel.canRespond(s, SHOVE).ok, true);
  assert.equal(Duel.outcome(s, 'thrust', SHOVE).cost.posture, 10);
});

test('неверный Блок против рубящего D12: 7 HP и 7 Стойкости', () => {
  const Duel = load();
  const s = Duel.start('goblin', { script: ['chop_top'] });
  const o = Duel.outcome(s, 'chop_top', B('left'));
  assert.equal(o.heroHp, 7);
  assert.equal(o.heroPosture, 7);
  assert.equal(o.enemyPosture, 0);
});

test('Захват D12 против Уклона: 12 HP + 32 Стойкости, заряд расходуется', () => {
  const Duel = load();
  const s = Duel.start('goblin', { script: ['grab'] });
  s.poseId = 'crouch';
  Duel.clash(s, DODGE);
  assert.equal(s.hero.hp, 88);
  assert.equal(s.hero.posture, 18);
  assert.equal(s.hero.charges, 2);
});

test('Уклон без зарядов недоступен; заряд тратится и при неудаче', () => {
  const Duel = load();
  const s = Duel.start('goblin', { script: ['chop_top', 'chop_top', 'chop_top', 'chop_top'] });
  for (let i = 0; i < 3; i++) Duel.clash(s, DODGE);
  assert.equal(s.hero.charges, 0);
  assert.equal(Duel.canRespond(s, DODGE).ok, false);
});

test('HP героя 0 завершает ход до его удара; HP врага 0 — победа без хода возможности', () => {
  const Duel = load();
  const a = Duel.start('goblin', { script: ['thrust'] });
  a.hero.hp = 5;
  const enemyHp = a.enemy.hp;
  Duel.clash(a, B('top'));
  assert.equal(a.phase, 'lost');
  assert.equal(a.enemy.hp, enemyHp, 'мёртвый герой не бьёт');

  const b = Duel.start('goblin', { script: ['chop_top'] });
  b.enemy.hp = 10;
  b.enemy.posture = 2;
  Duel.clash(b, B('top'));
  assert.equal(b.phase, 'won', 'посмертного добивания и хода возможности нет');
});

test('сбитый с равновесия: своего удара нет, в конце хода +20 вместо регенерации', () => {
  const Duel = load();
  const s = Duel.start('goblin', { script: ['grab'] });
  s.hero.posture = 20;
  const enemyHp = s.enemy.hp;
  const ev = Duel.clash(s, B('top'));   // grab vs block: 12 HP + 32 Posture -> 0
  assert.ok(ev.some(e => e.type === 'heroStagger'));
  assert.equal(s.enemy.hp, enemyHp);
  assert.equal(s.hero.posture, 20);
});

test('ход возможности: враг пережил добивание — 40% Стойкости, не меньше 1', () => {
  const Duel = load();
  const s = Duel.start('goblin', { script: ['feint'] });
  s.enemy.hp = 60;
  s.enemy.posture = 5;
  s.hero.posture = 50;
  Duel.clash(s, SHOVE);
  assert.equal(s.phase, 'opportunity');
  Duel.finisher(s);
  assert.equal(s.phase, 'choose');
  assert.equal(s.enemy.posture, 16);
  assert.equal(s.enemy.hp, 60 - 12 - 30);
});

test('намерение фиксируется до показа позы: тот же seed — те же атаки, просмотр не перебрасывает', () => {
  const Duel = load();
  const run = (seed) => {
    const s = Duel.start('goblin', { seed });
    const seen = [];
    for (let i = 0; i < 6 && s.phase === 'choose'; i++) {
      Duel.variants(s);
      Duel.outcome(s, s.intent, B('top'));
      seen.push(s.intent);
      Duel.clash(s, B('top'));
    }
    return seen;
  };
  assert.deepEqual(run(42), run(42));
  const s = Duel.start('goblin', { seed: 3 });
  const before = s.intent;
  Duel.inspect(s);
  assert.equal(s.intent, before);
});

test('Гнилец: свои атаки; первый ход — точный удар сверху', () => {
  const Duel = load();
  const s = Duel.start('rotter', { seed: 5 });
  assert.equal(s.intent, 'rot_slam');
  Duel.clash(s, B('top'));
  assert.equal(s.poseId, 'hunch');
  assert.deepEqual(Array.from(s.pair), ['rot_lurch', 'rot_rake']);
  assert.ok(s.pair.includes(s.intent));
});

test('тени: по умолчанию видна только настоящая атака; режим 50/50 — обе до осмотра', () => {
  const Duel = load();
  const s = Duel.start('goblin', { seed: 9 });
  assert.deepEqual(Array.from(Duel.variants(s), v => v.attackId), [s.intent]);
  Duel.tuning = Object.assign({}, Duel.params(), { exactShadow: 0 });
  assert.deepEqual(Array.from(Duel.variants(s), v => v.chance), [0.5, 0.5]);
  Duel.inspect(s);
  assert.deepEqual(Array.from(Duel.variants(s), v => v.chance).sort(), [0, 1]);
  Duel.tuning = null;
});

test('«Присмотреться» тратит заряд; без зарядов недоступно', () => {
  const Duel = load();
  const s = Duel.start('goblin', { script: ['chop_top', 'chop_top'] });
  s.hero.charges = 1;
  assert.equal(Duel.inspect(s), true);
  assert.equal(s.hero.charges, 0);
  assert.equal(s.action, 'inspect', 'свой удар отменён (DUEL_INSPECT_CANCELS_STRIKE = 1)');
  Duel.clash(s, B('top'));
  assert.equal(Duel.canInspect(s).ok, false);
  assert.equal(Duel.inspect(s), false);
});

test('таймер вышел — сшибка без защиты: полный урон, у захвата ещё −20 Ст.', () => {
  const Duel = load();
  const a = Duel.start('goblin', { script: ['chop_top'] });
  Duel.clash(a, { kind: 'none' });
  assert.equal(a.hero.hp, 88);
  assert.equal(a.hero.posture, 38);
  const g = Duel.start('goblin', { script: ['grab'] });
  const o = Duel.outcome(g, 'grab', { kind: 'none' });
  assert.equal(o.heroHp, 12);
  assert.equal(o.heroPosture, 32);
});

// M02: the healing potion (portions over turns), the chain, the retreat (GDD §5.2 + decisions #24–#28).
test('зелье: +5 сразу и по +5 в начале двух следующих ходов; удар остаётся; одно за ход; потолок HP', () => {
  const Duel = load();
  const s = Duel.start('goblin', { script: ['chop_top', 'chop_top', 'chop_top', 'chop_top'] });
  s.hero.hp = 70;
  assert.equal(Duel.drink(s).length, 1);
  assert.equal(s.hero.hp, 75, 'первая порция сразу');
  assert.equal(s.hero.potions, 1);
  assert.equal(Duel.canDrink(s).ok, false, 'второе зелье в тот же ход нельзя');
  const enemyHp = s.enemy.hp;
  Duel.clash(s, B('top'));
  assert.equal(s.enemy.hp, enemyHp - 12, 'бесплатное зелье не отнимает удар');
  assert.equal(s.hero.hp, 80, 'вторая порция — в начале хода 2');
  Duel.clash(s, B('top'));
  assert.equal(s.hero.hp, 85, 'третья порция — в начале хода 3');
  Duel.clash(s, B('top'));
  assert.equal(s.hero.hp, 85, 'курс закончился');
  s.hero.hp = 98;
  Duel.drink(s);
  assert.equal(s.hero.hp, 100);
  assert.equal(Duel.canDrink(s).ok, false, 'зелий больше нет');
});

test('цепь: −16 Ст.; обрушила до 0 — атака отменена и сразу ход возможности; иначе враг без регенерации', () => {
  const Duel = load();
  const a = Duel.start('goblin', { env: { chain: 1 }, script: ['thrust', 'chop_top'] });
  a.enemy.posture = 14;
  const ev = Duel.pullChain(a);
  assert.ok(ev.some(e => e.type === 'attackCancelled'));
  assert.equal(a.phase, 'opportunity');
  assert.deepEqual([a.hero.hp, a.hero.posture, a.enemy.hp], [100, 50, 60], 'тычок не прошёл, своего удара нет');
  assert.equal(Duel.canChain(a).ok, false, 'один раз за дуэль');

  const b = Duel.start('goblin', { env: { chain: 1 }, script: ['thrust'] });
  Duel.pullChain(b);
  assert.equal(b.enemy.posture, 24);
  assert.equal(Duel.canInspect(b).ok, false, 'действие хода уже занято цепью');
  Duel.clash(b, DODGE);
  assert.deepEqual([b.enemy.hp, b.enemy.posture], [60, 24], 'без удара и без +4 регенерации');
});

test('отступление: пережить атаку без удара → вернуться в ту же дуэль; на ходе возможности — уход без атаки', () => {
  const Duel = load();
  const s = Duel.start('goblin', { script: ['chop_top', 'chop_right'] });
  Duel.retreat(s);
  assert.equal(s.action, 'retreat');
  Duel.retreat(s);
  assert.equal(s.action, 'strike', 'отступление можно отменить до конца хода');
  Duel.retreat(s);
  s.hero.charges = 1;
  Duel.clash(s, B('left'));   // wrong block: 7 HP, 7 Posture
  assert.equal(s.phase, 'retreated');
  assert.deepEqual([s.enemy.hp, s.hero.hp, s.hero.posture], [60, 93, 43]);
  Duel.resume(s);
  assert.equal(s.phase, 'choose');
  assert.equal(s.poseId, 'weight_right', 'цикл поз продолжается');
  assert.deepEqual([s.hero.charges, s.hero.potions], [1, 2], 'возврат не пополняет заряды и зелья');

  const o = Duel.start('goblin', { script: ['feint'] });
  o.enemy.posture = 5;
  Duel.clash(o, SHOVE);
  assert.equal(o.phase, 'opportunity');
  Duel.retreat(o);
  assert.equal(o.phase, 'retreated');
  assert.equal(o.enemy.posture, 16, 'конец хода возможности: 40% Стойкости');
  Duel.resume(o);
  assert.equal(o.phase, 'choose');
});

test('PT-05: одно быстрое действие за ход — зелье или отступление; отмена отступления возвращает право', () => {
  const Duel = load();
  const s = Duel.start('goblin', { script: ['chop_top', 'chop_top'] });
  s.hero.hp = 60;
  Duel.drink(s);
  assert.equal(Duel.canRetreat(s).ok, false, 'после зелья отступить в этот ход нельзя');
  Duel.clash(s, B('top'));
  Duel.retreat(s);
  assert.equal(s.action, 'retreat');
  assert.equal(Duel.canDrink(s).ok, false, 'отступление отмечено — зелье нельзя');
  Duel.retreat(s);
  assert.equal(s.action, 'strike');
  assert.equal(Duel.canDrink(s).ok, true, 'отмена отступления возвращает быстрое действие');
});
