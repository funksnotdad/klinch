// Fight.js — the «Дистанция» rules (M18). The red cells and the hover texts are previews: if they
// drift from the real enemy turn, the game lies silently. Plus the keys of each enemy and a bot
// check that doing nothing loses and reading beats mashing.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadScripts } from './browser-scripts.mjs';

const load = () => {
  const { get } = loadScripts(['js/Constants.js', 'js/FightData.js', 'js/Fight.js']);
  return { Fight: get('Fight'), INTENTS: get('FIGHT_INTENTS'), ENEMIES: get('FIGHT_ENEMIES') };
};

test('превью = настоящему ходу врага: каждое намерение, каждая дистанция, с Встречным и без', () => {
  const { Fight, INTENTS, ENEMIES } = load();
  for (const enemy of Object.keys(ENEMIES)) {
    const ids = new Set(Object.values(ENEMIES[enemy].ai).flatMap(t => Object.keys(t)));
    for (const id of [...ids]) if (INTENTS[id].next) ids.add(INTENTS[id].next);
    if (ENEMIES[enemy].fleeAt) { ids.add('m_flee'); ids.add('m_escape'); }
    for (const id of ids) for (let d = 1; d <= 3; d++) for (const counter of [false, true]) {
      const s = Fight.start(enemy, { script: [id], seed: 3 });
      s.d = d;
      if (counter) Fight.act(s, 'counter');
      const pv = Fight.preview(s)[d];
      const hp0 = s.hero.hp, foe0 = s.foe.hp;
      Fight.endTurn(s);
      const why = enemy + ' ' + id + ' d=' + d + (counter ? ' +Встречный' : '');
      assert.equal(hp0 - s.hero.hp, pv.hp, why + ': урон герою');
      assert.equal(foe0 - s.foe.hp, pv.foe, why + ': урон врагу');
    }
  }
});

test('Встречный: рывок гоблина сорван (−3, стоит Рядом); сближение Мародёра в Стойке — отбит, ответ 3', () => {
  const { Fight } = load();
  const s = Fight.start('goblin', { script: ['g_dash'] });
  assert.equal(s.d, 3);
  Fight.act(s, 'counter');
  assert.equal(s.hero.breath, 0);
  Fight.endTurn(s);
  assert.deepEqual([s.foe.hp, s.hero.hp, s.d], [5, 20, 2]);
  const m = Fight.start('marauder', { script: ['m_approach'] });
  Fight.act(m, 'counter');
  Fight.endTurn(m);
  assert.deepEqual([m.foe.hp, m.hero.hp, m.d], [10, 17, 2]);
  const late = Fight.start('goblin', { script: ['g_dash'] });
  Fight.act(late, 'forward');
  assert.equal(Fight.can(late, 'counter').ok, false, 'Встречный — только с начала хода');
});

test('Стойка: удар отбит с ответом 3; Захват в Клинче ломает её, враг не действует, следующий удар ×2', () => {
  const { Fight } = load();
  const s = Fight.start('marauder', { script: ['m_stance', 'm_hilt'], dist: 1 });
  Fight.act(s, 'strike');
  assert.deepEqual([s.foe.hp, s.hero.hp], [10, 17], 'удар в Стойку');
  assert.equal(Fight.undo(s), true);
  assert.deepEqual([s.foe.hp, s.hero.hp, s.hero.breath], [10, 20, 2], 'откат вернул всё');
  Fight.act(s, 'grab');
  assert.equal(Fight.guarding(s), false);
  Fight.endTurn(s);
  assert.equal(s.hero.hp, 20, 'захваченный не бил');
  Fight.act(s, 'back');
  Fight.act(s, 'strike');
  assert.equal(s.foe.hp, 6, 'меч ×2 = 4');
  const r = Fight.start('rotter', { dist: 1 });
  assert.equal(Fight.can(r, 'grab').ok, false, 'Гнильца не удержать');
  assert.equal(Fight.can(r, 'push').ok, false, 'и не сдвинуть');
});

test('Гнилец: меч вязнет (1), эфес 3; Хватка тянется на шаг и даёт Гниль', () => {
  const { Fight } = load();
  const s = Fight.start('rotter', { script: ['r_grab', 'r_windup'], dist: 2 });
  Fight.act(s, 'strike');
  assert.equal(s.foe.hp, 11);
  Fight.act(s, 'forward');
  Fight.undo(s);
  Fight.endTurn(s);
  assert.deepEqual([s.d, s.hero.hp, s.hero.rot], [1, 18, 1], 'дотянулся с Рядом: укус 2, Гниль 1');
  assert.equal(Fight.heroMax(s), 19);
  Fight.act(s, 'strike');
  assert.equal(s.foe.hp, 8, 'эфес 3');
});

test('лампа: только на «Далеко», 3 урона и пропуск хода, раз за бой, не откатывается', () => {
  const { Fight } = load();
  const s = Fight.start('goblin', { script: ['g_dash', 'g_dash'], lamp: true });
  assert.equal(Fight.can(Fight.start('goblin', { dist: 2, lamp: true }), 'lamp').ok, false);
  Fight.act(s, 'lamp');
  assert.equal(s.foe.hp, 5);
  assert.equal(Fight.undo(s), false);
  Fight.endTurn(s);
  assert.deepEqual([s.hero.hp, s.d], [20, 3], 'оглушён — не рванул');
  assert.equal(Fight.can(s, 'lamp').ok, false, 'лампа уже упала');
});

test('Мародёр бежит при HP ≤ 5 и уходит, если вы не вплотную; в Клинче — загнан', () => {
  const { Fight } = load();
  const run = (catchHim) => {
    const s = Fight.start('marauder', { script: ['m_stance'], dist: 2 });
    s.foe.hp = 5;
    Fight.endTurn(s);
    assert.equal(s.foe.intent, 'm_flee');
    Fight.endTurn(s);
    assert.equal(s.d, 3);
    assert.equal(s.foe.intent, 'm_escape');
    if (catchHim) { Fight.act(s, 'forward'); Fight.act(s, 'forward'); }
    Fight.endTurn(s);
    return s;
  };
  assert.equal(run(false).phase, 'fled');
  const caught = run(true);
  assert.deepEqual([caught.phase, caught.foe.flee], ['hero', 'cornered']);
});

test('баланс: бездействие проигрывает каждому; читающий бот теряет меньше HP, чем «жми Удар»', () => {
  const { Fight } = load();
  const ACTS = ['forward', 'back', 'strike', 'push', 'counter', 'grab', 'lamp'];
  const lines = (s, depth, seq, out) => {
    out.push({ s, seq });
    if (!depth || s.phase !== 'hero') return out;
    for (const a of ACTS) {
      if ((a === 'back' && s.d === 3) || !Fight.can(s, a).ok) continue;
      const c = Fight.clone(s);
      Fight.act(c, a);
      lines(c, depth - 1, seq.concat([a]), out);
    }
    return out;
  };
  const value = (s0, c) => {
    const e = Fight.clone(c);
    if (e.phase === 'hero') Fight.enemyAct(e, []);
    return (s0.foe.hp - e.foe.hp) - 1.7 * (s0.hero.hp - e.hero.hp) - 2 * (e.hero.rot - s0.hero.rot)
      + (e.foe.grabbed ? 2 : 0) + (e.phase === 'won' ? 50 : 0) - (e.phase === 'lost' ? 100 : 0) - (e.phase === 'fled' ? 40 : 0);
  };
  const bots = {
    idle: () => [],
    greedy: (s) => { const c = Fight.clone(s), out = []; for (let k = 0; k < 3; k++) { const a = Fight.can(c, 'strike').ok ? 'strike' : Fight.can(c, 'forward').ok ? 'forward' : ''; if (a) { Fight.act(c, a); out.push(a); } } return out; },
    reader: (s) => { let best = null; for (const x of lines(Fight.clone(s), 2, [], [])) { const v = value(s, x.s); if (!best || v > best.v) best = { v, seq: x.seq }; } return best.seq; }
  };
  const play = (enemy, bot, seed) => {
    const s = Fight.start(enemy, { seed, lamp: enemy === 'marauder' });
    for (let k = 0; s.phase === 'hero' && k < 40; k++) {
      for (const a of bots[bot](s)) if (s.phase === 'hero') Fight.act(s, a);
      if (s.phase === 'hero') Fight.endTurn(s);
    }
    return s;
  };
  for (const enemy of ['goblin', 'rotter', 'marauder']) {
    const N = 40, sum = { idle: 0, greedy: 0, reader: 0 }, turns = [];
    for (let k = 1; k <= N; k++) {
      assert.equal(play(enemy, 'idle', k * 97).phase, 'lost', enemy + ': бездействие должно проигрывать');
      sum.greedy += play(enemy, 'greedy', k * 97).taken;
      const r = play(enemy, 'reader', k * 97);
      assert.equal(r.phase, 'won', enemy + ': читающий бот побеждает');
      sum.reader += r.taken;
      turns.push(r.turn);
    }
    assert.ok(sum.greedy >= 3 * sum.reader + 2 * N, enemy + ': «жми Удар» ' + sum.greedy / N + ' против чтения ' + sum.reader / N);
    const avg = turns.reduce((a, b) => a + b, 0) / N;
    assert.ok(avg >= 2.5 && avg <= 7, enemy + ': бой ' + avg.toFixed(1) + ' хода (цель 3–6)');
  }
});
