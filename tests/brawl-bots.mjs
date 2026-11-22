// Bots for the «Зоны» exchange (M19): they see only what the hero sees — the history of past
// exchanges, the enemy's tell (Brawl.visible), the hero's own numbers. Used by tests/brawl.test.mjs
// to check that standing still loses, that reading beats random zones and that each enemy has its
// own key (one enemy's reader does worse against the others). PT-12: the kit bot (any kit) lives in
// tools/brawl-sim.mjs — the items editor runs it too.
import { loadScripts } from './browser-scripts.mjs';
export { kitBot, simKit } from '../tools/brawl-sim.mjs';

// The «Зоны» rules (BRAWL_DND 0) unless asked: load({ dnd: true }) — the D&D 5 rules (PT 2026-11-20).
export const load = (o) => {
  const { get } = loadScripts(['js/Constants.js', 'js/ItemsData.js', 'js/BrawlData.js', 'js/Brawl.js']);
  const B = get('Brawl');
  B.tuning = Object.assign({}, B.params(), { dnd: o && o.dnd ? 1 : 0 });
  // plain: the rules without the balance — fixed stat blocks, no kit's D&D damage factor (PT 2026-11-20)
  if (o && o.plain) {
    const S = get('BRAWL_DND_STATS');
    Object.assign(S.warden, { ac: 15, hp: 30, atk: 4, dmg: 1 });
    Object.assign(S.rotter, { ac: 8, hp: 30, atk: 3, dmg: 1 });
    Object.assign(S.chained, { ac: 11, hp: 34, atk: 5, dmg: 1 });
    for (const k of Object.values(get('BRAWL_KITS'))) for (const st of k.stances) for (const b of st.blows) delete b.dmul;
  }
  return { Brawl: B, get, ZONES: get('BRAWL_ZONES'), ENEMIES: get('BRAWL_ENEMIES'), KITS: get('BRAWL_KITS'), CYCLE: get('BRAWL_KIT_CYCLE'),
    ITEMS: get('BRAWL_ITEMS'), DB: get('ITEM_DB'), index: get('brawlIndex'), BASE: get('BRAWL_GROUP_BASE') };
};

const ZONES = ['head', 'arms', 'body', 'legs'];

// The bot's own dice: seeded, separate from the fight's.
const dice = (seed) => {
  let t = seed >>> 0;
  return () => {
    t = (t + 0x6D2B79F5) >>> 0;
    let x = Math.imul(t ^ (t >>> 15), t | 1);
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
};
const pick = (r, list) => list[Math.floor(r() * list.length) % list.length];

// Least-covered zone of the hero's last three exchanges (what the Shade strikes).
const leastCovered = (s, r) => {
  const count = { head: 0, arms: 0, body: 0, legs: 0 };
  for (const x of s.history.slice(-3)) for (const z of x.hero.block) count[z]++;
  const min = Math.min(...ZONES.map(z => count[z]));
  return pick(r, ZONES.filter(z => count[z] === min));
};

export const BOTS = {
  // Never changes the order it was given: the strike to the head, the body covered.
  still: () => () => ({ atk: 'head', block: 'body' }),

  random: (Brawl, seed) => {
    const r = dice(seed);
    return () => ({ atk: pick(r, ZONES), block: pick(r, ZONES) });
  },

  // Shnyr key: cover the legs (his first knife, never the head), strike what he covered last.
  shnyr: (Brawl, seed) => {
    const r = dice(seed);
    return (s) => {
      const last = s.history[s.history.length - 1];
      return { atk: last && last.foe.block ? last.foe.block : pick(r, ZONES), block: 'legs' };
    };
  },

  // Rotter key: on a wind-up he neither strikes nor covers; on the swing cover the told half;
  // never the slimy belly.
  rotter: (Brawl, seed) => {
    const r = dice(seed);
    return (s) => {
      const v = Brawl.visible(s), open = ['head', 'arms', 'legs'];
      const block = v.act === 'swing' ? pick(r, v.half === 'high' ? ['head', 'arms'] : ['body', 'legs']) : pick(r, ZONES);
      return { atk: pick(r, open), block };
    };
  },

  // Shade key: cover the zone you covered least lately (he strikes there), never strike the
  // same zone twice (he covers it), cut the legs when he backs away.
  shade: (Brawl, seed) => {
    const r = dice(seed);
    return (s) => {
      const v = Brawl.visible(s), last = s.history[s.history.length - 1], p = Brawl.params(), f = s.foe;
      // One blow from backing away: keep the legs fresh — he covers your last blow's zone.
      const nearFlee = !f.fleeing && (f.hp - Brawl.strikeDmg(s, 'head')) * 100 <= f.hpMax * p.shadeFleePct;
      const fresh = ZONES.filter(z => (!last || !last.hero.atk.includes(z)) && !(nearFlee && z === 'legs'));
      const atk = v.act === 'back' ? 'legs' : pick(r, fresh);
      return { atk, block: leastCovered(s, r) };
    };
  }
};

// One fight to the end: { phase, hpLost, rounds }.
export function fight(Brawl, enemy, botName, seed) {
  const s = Brawl.start(enemy, { seed });
  const bot = BOTS[botName](Brawl, seed * 7 + 1);
  let guard = 0;
  while (s.phase === 'choose' && guard++ < 100) Brawl.resolve(s, bot(s));
  return { phase: s.phase, hpLost: s.hero.hpMax - s.hero.hp, rounds: s.history.length };
}

// Many fights: share of wins, mean HP lost, mean exchanges.
export function sim(Brawl, enemy, botName, n = 300) {
  let won = 0, lost = 0, rounds = 0;
  for (let k = 1; k <= n; k++) {
    const x = fight(Brawl, enemy, botName, k);
    if (x.phase === 'won') won++;
    lost += x.hpLost;
    rounds += x.rounds;
  }
  return { win: won / n, hpLost: lost / n, rounds: rounds / n };
}
