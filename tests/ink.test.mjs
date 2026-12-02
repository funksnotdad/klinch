// The talks in Ink (#73): a broken .ink, a talk that cannot end, a deed the game does not know or a
// task the journal does not have silently breaks the town. The story is compiled the way the game
// compiles it (Talk.compile) and a bot walks every answer of every talk — with the checks true and
// false — then the tasks given in talks are matched with the journal (QuestData) and the world
// bible (../Lore/quests, game_id).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { loadScripts, ROOT } from './browser-scripts.mjs';

const INK = path.join(ROOT, 'assets/story/kromka.ink');
// #82: the Vault's story is joined after the town's, as Talk.load does
const VAULT = path.join(ROOT, 'assets/story/vault.ink');
const source = () => fs.readFileSync(INK, 'utf8') + '\n' + fs.readFileSync(VAULT, 'utf8');
// the knots TownScene starts (talkTo) and the deeds TownScene.deed does
const KNOTS = ['zhdan_first', 'zhdan', 'radim', 'radim_lit', 'karma', 'karma_food',
  // M24 the prologue
  'zhdan_slab', 'zhdan_wait', 'zhdan_back', 'ulrich', 'karma_night', 'night', 'karma_morning', 'karma_day',
  // 2026-11-25 the rest of the author's map
  'beppo', 'kaspar', 'tilda', 'borislav', 'veda', 'ida', 'yoost', 'kornelis', 'marten',
  // #82 the Vault (SortieScene)
  'echo_bakery', 'echo_grave', 'echo_cages', 'echo_church', 'gate_after', 'echo_funeral', 'echo_edge', 'echo_witnesses', 'renye_after',
  'echo_book', 'echo_chutes', 'echo_names', 'collector_after', 'echo_keys', 'echo_block', 'echo_faces', 'judge_after', 'door',
  'janek_found', 'senna_cage', 'altar',
  // 2026-11-26 (list 43) the Seal's orders at the Пролом
  'seal_orders'];
const DEEDS = ['zhdanGift', 'shop:zhdan', 'shop:radim', 'shop:veda', 'repay', 'forge', 'take:down', 'take:fire',
  'stage:road', 'stage:night', 'stage:done', 'road', 'sleep', 'wake', 'flag:prolog_radim', 'flag:prolog_karma',
  'echo:1', 'echo:2', 'silence:1', 'key:word', 'key:gold', 'key:iron', 'flag:gate_freed', 'flag:gate_kept', 'flag:fox_exposed',
  'silver:60', 'cleardebt', 'heal', 'end:break', 'end:accept', 'end:open',
  'follow:janek', 'follow:senna', 'karmaGift', 'flag:karma_thanked', 'flag:karma_chalk', 'take:janek',
  'altar:blood', 'altar:silver', 'altar:remedy', 'mend',
  // 2026-11-28 (decision 128) Карма's dishes and drinks
  'meal:stew', 'meal:roast', 'meal:bread', 'meal:beer', 'meal:sbiten',
  // and Радим's work
  'hone', 'fit', 'shop:marten',
  'shop:kaspar', 'barter', 'rumor', 'map', 'insure', 'order:0', 'order:1', 'order:2'];
// 2026-11-26 (list 42) the merchants' chains: their deeds come up only at the link the talk is at (a test of their own)
const CHAINS = { radim: 'radim_lit', veda: 'veda', zhdan: 'zhdan', kaspar: 'kaspar' };
const CHAIN_DEEDS = Object.keys(CHAINS).flatMap(c => ['ctake:' + c, 'cgive:' + c, 'cpick:' + c + ':a', 'cpick:' + c + ':b']);

const load = () => {
  const s = loadScripts(['libs/ink-full.js', 'js/TalkData.js', 'js/Talk.js', 'js/QuestData.js']);
  return { Talk: s.get('Talk'), inkjs: s.get('inkjs'), people: s.get('TALK_PEOPLE'), quests: s.get('QUESTS') };
};

// Every answer of a talk, depth first from the state before it (a node is its line and answers:
// a hub the talk comes back to is walked once). conds — what the checks answer.
const walk = (Talk, story, knot, conds) => {
  const deeds = new Set();
  let ends = 0, answers = 0;
  Talk.current = { hooks: { when: (c) => (c in conds ? conds[c] : true) }, deed: (d) => deeds.add(d) };
  story.ResetState();
  story.ChoosePathString(knot);
  const seen = new Set();
  const visit = (depth) => {
    let text = '';
    while (story.canContinue) text += story.Continue();
    const choices = story.currentChoices;
    if (!choices.length) { ends++; return; }
    assert.ok(text.trim(), knot + ': перед ответами есть реплика');
    const node = text + '||' + choices.map(c => c.text).join('|');
    if (seen.has(node) || depth > 30) return;
    seen.add(node);
    assert.ok(choices.length <= 5, knot + ': не больше 5 ответов (кнопок 5): ' + text.slice(0, 40));
    const snap = story.state.ToJson();
    for (let i = 0; i < choices.length; i++) {
      story.state.LoadJson(snap);
      assert.ok(story.currentChoices[i].text.trim(), knot + ': у ответа есть текст');
      story.ChooseChoiceIndex(i);
      answers++;
      visit(depth + 1);
    }
  };
  visit(0);
  Talk.current = null;
  return { deeds, ends, answers };
};

test('kromka.ink и vault.ink компилируются без ошибок и предупреждений; у каждого разговора есть узел и человек', () => {
  const { Talk, inkjs, people } = load();
  const src = source();
  const c = new inkjs.Compiler(src);
  c.Compile();
  assert.deepEqual([...c.errors], [], 'ошибки');
  assert.deepEqual([...c.warnings], [], 'предупреждения');
  const story = Talk.compile(src);
  for (const k of KNOTS) {
    assert.doesNotThrow(() => story.ChoosePathString(k), 'узел ' + k);
    assert.ok(people[k.split('_')[0]] || k === 'night', 'человек разговора ' + k);
  }
});

test('бот проходит каждый ответ каждого разговора: всегда можно закончить, дела — известные игре, все дела достижимы', () => {
  const { Talk } = load();
  const story = Talk.compile(source());
  const all = new Set();
  let answers = 0;
  for (const on of [true, false]) {
    const conds = { canRepay: on, canForge: on, 'new:down': on, 'new:fire': on, roadTried: on,
      'stage:road': on, 'stage:night': !on, 'stage:morning': on, 'echo:6': on, 'end:break': on, 'end:open': on,
      'flag:janek_home': on, 'flag:janek_lost': !on, 'flag:karma_thanked': false, 'flag:karma_chalk': false, 'flag:senna_home': on,
      fed: !on, canEat: on, mealFull: !on, hurt: on, canMend: on, canBarter: on, barterDone: !on, canRumor: on, canMap: on, canInsure: on };
    for (const k of KNOTS) {
      const r = walk(Talk, story, k, conds);
      assert.ok(r.ends > 0, k + ': разговор можно закончить (' + JSON.stringify(conds) + ')');
      for (const d of r.deeds) { assert.ok(DEEDS.includes(d) || CHAIN_DEEDS.includes(d), k + ': дело «' + d + '» игре неизвестно'); if (DEEDS.includes(d)) all.add(d); }
      answers += r.answers;
    }
  }
  assert.deepEqual([...all].sort(), [...DEEDS].sort(), 'каждое дело где-то случается');
  assert.ok(answers > 40, 'ответов пройдено: ' + answers);
});

test('первый разговор со Жданом дарит лопату на любом пути; задания из разговоров есть в журнале и в библии мира', () => {
  const { Talk, quests } = load();
  const story = Talk.compile(source());
  // every way through zhdan_first passes the gift: walk each answer path and count the gift
  let paths = 0, gifts = 0;
  story.ResetState();
  story.ChoosePathString('zhdan_first');
  const rec = (gaveBefore, depth) => {
    let gave = gaveBefore;
    Talk.current = { hooks: { when: () => true }, deed: (d) => { if (d === 'zhdanGift') gave = true; } };
    while (story.canContinue) story.Continue();
    const ch = story.currentChoices;
    if (!ch.length || depth > 12) { paths++; if (gave) gifts++; return; }
    const snap = story.state.ToJson();
    for (let i = 0; i < ch.length; i++) { story.state.LoadJson(snap); story.ChooseChoiceIndex(i); rec(gave, depth + 1); }
  };
  rec(false, 0);
  assert.ok(paths > 3 && gifts === paths, 'подарок на каждом пути: ' + gifts + ' из ' + paths);
  // tasks: take:<id> in the story → a QuestData task with take, and a Lore note with game_id
  const src = fs.readFileSync(INK, 'utf8');
  const ids = [...src.matchAll(/take_task\("(\w+)"\)/g)].map(m => m[1]);
  assert.ok(ids.length >= 2);
  const lore = path.join(ROOT, '..', 'Lore', 'quests');
  const notes = fs.existsSync(lore) ? fs.readdirSync(lore).filter(f => f.endsWith('.md')).map(f => fs.readFileSync(path.join(lore, f), 'utf8')) : null;
  for (const id of ids) {
    const q = quests.find(x => x.id === id);
    assert.ok(q && q.take, 'задание «' + id + '» есть в журнале и выдаётся в разговоре');
    if (notes) assert.ok(notes.some(t => new RegExp('^game_id:\\s*"?' + id + '"?\\s*$', 'm').test(t)), 'заметка с game_id «' + id + '» в Lore/quests');
  }
});

// PT 2026-11-20 Орса in the guardhouse: what she knows of every enemy goes into the diary. The talk
// has five answer buttons, so she offers four enemies at a time (ask:<kind>, TownScene.when).
test('Орса рассказывает о каждом враге из дневника, не больше четырёх за раз; разговор всегда можно закончить', () => {
  const s = loadScripts(['libs/ink-full.js', 'js/TalkData.js', 'js/Talk.js', 'js/DiaryData.js']);
  const Talk = s.get('Talk'), kinds = Object.keys(s.get('DIARY_FOES'));
  assert.ok(s.get('TALK_PEOPLE').orsa, 'Орса есть среди людей');
  const story = Talk.compile(source());
  const learned = new Set();
  for (let g = 0; g < kinds.length; g += 4) {
    const conds = { metAny: true };
    kinds.forEach((k, n) => { conds['ask:' + k] = n >= g && n < g + 4; });
    const r = walk(Talk, story, 'orsa', conds);
    assert.ok(r.ends > 0);
    for (const d of r.deeds) {
      assert.ok(d === 'think:orsa' || d.startsWith('learn:') && kinds.includes(d.slice(6)), 'дело ' + d);
      if (d.startsWith('learn:')) learned.add(d.slice(6));
    }
  }
  assert.deepEqual([...learned].sort(), [...kinds].sort(), 'о каждом враге');
  assert.ok(walk(Talk, story, 'orsa', { metAny: false, ...Object.fromEntries(kinds.map(k => ['ask:' + k, false])) }).ends > 0);
});

// 2026-11-26 (list 42) a merchant's chain, link by link and state by state: the offer takes it, the waiting line ends
// the talk, a done link is handed in; the last one only with its choice, both ways. No answer list grows over five.
test('цепочки торговцев: каждое звено берётся и сдаётся в разговоре, последнее только с выбором из двух', () => {
  const { Talk } = load();
  const story = Talk.compile(source());
  for (const [c, knot] of Object.entries(CHAINS)) {
    const got = new Set();
    for (const link of [1, 2, 3]) for (const st of ['offer', 'on', 'ready']) {
      const conds = { ['chain:' + c + ':end']: false, ['chain:' + c + ':1']: link === 1, ['chain:' + c + ':2']: link === 2, ['chain:' + c + ':3']: link === 3,
        ['chain:' + c + ':on']: st !== 'offer', ['chain:' + c + ':ready']: st === 'ready', 'new:down': false };
      const r = walk(Talk, story, knot, conds);
      assert.ok(r.ends > 0, knot + ': разговор можно закончить, звено ' + link + ' ' + st);
      const mine = [...r.deeds].filter(d => CHAIN_DEEDS.includes(d) && d.split(':')[1] === c);
      if (st === 'offer') assert.deepEqual(mine, ['ctake:' + c], knot + ': звено ' + link + ' берётся');
      if (st === 'on') assert.deepEqual(mine, [], knot + ': взятое звено ждёт');
      if (st === 'ready') assert.deepEqual(mine.sort(), link < 3 ? ['cgive:' + c] : ['cpick:' + c + ':a', 'cpick:' + c + ':b'], knot + ': звено ' + link + ' сдаётся');
      for (const d of mine) got.add(d);
    }
    assert.deepEqual([...got].sort(), CHAIN_DEEDS.filter(d => d.split(':')[1] === c).sort(), c + ': все дела цепочки');
    // over, the merchant talks as before
    const end = walk(Talk, story, knot, { ['chain:' + c + ':end']: true, 'new:down': false });
    assert.ok(![...end.deeds].some(d => CHAIN_DEEDS.includes(d)), c + ': законченная цепочка в разговоре не всплывает');
  }
});
