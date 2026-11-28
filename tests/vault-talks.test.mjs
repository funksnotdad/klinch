// Found by the night playtest of 2026-11-27: a death in a fight gave the belt and the wounds back, and a
// talk of the Vault left by Esc lost its Echo or the master's choice for good. Both break the game silently
// (the economy of a death; the Echoes the endings count).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { loadScripts, ROOT } from './browser-scripts.mjs';

const quiet = { event() {}, scene() {}, play() {}, stateJson: () => '' };
const load = () => {
  const s = loadScripts(['js/Constants.js', 'js/ItemsData.js', 'js/BrawlData.js', 'js/Inventory.js', 'js/Brawl.js', 'js/Sortie.js', 'js/ExploreScene.js', 'js/SortieScene.js'],
    { GameLog: quiet, Sfx: quiet, Explore: { retreat: () => [{ type: 'none' }] } });
  return { Sortie: s.get('Sortie'), P: s.get('SortieScene').prototype, ctx: s.ctx };
};
// SortieScene's methods over a bare object: the rules without the 3D.
const scene = (P, profile, more) => Object.assign(Object.create(P), { profile, show() {}, seal() {}, refresh() {}, standUp() {} }, more);

test('гибель в бою: конец боя не возвращает пояс и раны; живой уносит пояс и раны как оставил их бой', () => {
  const { Sortie, P, ctx } = load();
  ctx.Talk = quiet;
  const run = (kind) => {
    const p = Sortie.newProfile();
    p.belt = ['draught', '', 'bandage'];
    const so = Sortie.begin(p);
    if (kind === 'lost') Sortie.die(p, so);            // SortieScene.onExchange: written at the fatal exchange
    const s = scene(P, p, { sortie: so, world: { rooms: {} }, encounter: 'x', fight: { beltSlots: ['draught', '', 'bandage'] }, game: { onDeath() {} } });
    s.onFightEnd(kind, { enemyId: 'shnyr', round: 3, hero: { hp: kind === 'lost' ? 0 : 7, regen: [], hurt: { arms: 1 } } });
    return { belt: [...p.belt], hurt: Object.keys(p.hurt) };
  };
  assert.deepEqual(run('lost'), { belt: ['', '', ''], hurt: [] });
  assert.deepEqual(run('retreated'), { belt: ['draught', '', 'bandage'], hurt: ['arms'] });
});

test('череп: ушли по Esc, не взяв, и Эхо ждёт; взяли (или выпили забвение), и второй раз не предложат', () => {
  const { Sortie, P, ctx } = load();
  ctx.Talk = quiet;
  const p = Sortie.newProfile();
  const s = scene(P, p, { talkKnot: 'echo_bakery' });
  s.talkEnded();
  assert.equal(p.read.bakery, undefined);
  s.talkKnot = 'echo_bakery';
  s.deed('echo:1');
  s.talkEnded();
  assert.deepEqual([p.echo, p.read.bakery], [1, true]);
  s.talkKnot = 'echo_edge';
  s.deed('silence:1');
  assert.equal(p.read.edge, true);
});

test('хозяин яруса: разговор не бросить по Esc, прочитан он только в конце, до того повторится и не пишется', () => {
  const { Sortie, P, ctx } = load();
  ctx.Talk = quiet;
  const p = Sortie.newProfile(), told = [];
  p.defeated['2B'] = true;
  const s = scene(P, p, { world: { rooms: { '2B': { boss: true } }, enemies: { '2B': 'gatekeeper' } }, say: (k) => { told.push(k); return true; } });
  assert.equal(s.bossTalk(), true);
  assert.equal(p.read.boss_gatekeeper, undefined, 'начатый разговор ещё не прочитан');
  s.talkKnot = 'gate_after';
  s.talkEnded();
  assert.equal(p.read.boss_gatekeeper, true);
  assert.deepEqual([s.bossTalk(), told], [false, ['gate_after']]);
  // под этим разговором вылазка не пишется
  let saved = 0;
  const q = scene(P, p, { sortie: {}, talk: { open: true, held: true }, snapshot: () => ({}), game: { save: () => saved++ } });
  delete q.refresh;
  P.checkpoint.call(q);
  q.talk.held = false;
  P.checkpoint.call(q);
  assert.equal(saved, 1);
  // и Esc его не закрывает; другой разговор закрывает
  const key = loadScripts(['js/TalkData.js', 'js/Talk.js']).get('Talk').prototype.key;
  let ended = 0;
  const esc = (held) => key.call({ open: true, held, end: () => ended++ }, { code: 'Escape', repeat: false, preventDefault() {} });
  esc(true);
  esc(false);
  assert.equal(ended, 1);
});

test('у каждого черепа каждый путь при памяти в шесть Эх чем-то кончается: Эхом или Silence', () => {
  const s = loadScripts(['libs/ink-full.js', 'js/TalkData.js', 'js/Talk.js']);
  const Talk = s.get('Talk'), src = ['kromka', 'vault'].map(n => fs.readFileSync(path.join(ROOT, 'assets/story/' + n + '.ink'), 'utf8')).join('\n');
  const story = Talk.compile(src), knots = [...src.matchAll(/^=== (echo_\w+) ===/gm)].map(m => m[1]);
  assert.ok(knots.length >= 13, 'черепов: ' + knots.length);
  for (const knot of knots) {
    let ends = 0;
    const walk = (gained, depth) => {
      let got = gained;
      Talk.current = { hooks: { when: () => true }, deed: (d) => { if (/^(echo|silence):/.test(d)) got = true; } };
      while (story.canContinue) story.Continue();
      const choices = story.currentChoices;
      if (!choices.length || depth > 12) { ends++; assert.ok(got, knot + ': конец без Эха'); return; }
      const snap = story.state.ToJson();
      for (let i = 0; i < choices.length; i++) { story.state.LoadJson(snap); story.ChooseChoiceIndex(i); walk(got, depth + 1); }
    };
    story.ResetState();
    story.ChoosePathString(knot);
    walk(false, 0);
    assert.ok(ends > 0, knot);
  }
});
