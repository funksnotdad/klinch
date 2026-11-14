// Bots for the «Зоны» exchange (M19): they see only what the hero sees — the history of past
// exchanges, the enemy's tell (Brawl.visible), the hero's own numbers. Used by tests/brawl.test.mjs
// to check that doing nothing loses, that reading beats random zones and that each enemy has its
// own key (one enemy's reader does worse against the others).
import { loadScripts } from './browser-scripts.mjs';

export const load = () => {
  const { get } = loadScripts(['js/Constants.js', 'js/BrawlData.js', 'js/Brawl.js']);
  return { Brawl: get('Brawl'), ZONES: get('BRAWL_ZONES'), ENEMIES: get('BRAWL_ENEMIES') };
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

// What any sensible hero does regardless of the enemy: patch up when low, breathe before a break.
function survive(Brawl, s, order) {
  const h = s.hero;
  if (h.hp <= 30 && Brawl.can(s, 'bandage').ok) return Object.assign(order, { act: 'bandage' });
  if (h.poison >= 2 && Brawl.can(s, 'antidote').ok) return Object.assign(order, { act: 'antidote' });
  if (h.st <= 10 && Brawl.can(s, 'breathe').ok && order.act === 'strike') return Object.assign(order, { act: 'breathe' });
  return order;
}

// Least-covered zone of the hero's last three exchanges (what the Marauder strikes).
const leastCovered = (s, r) => {
  const count = { head: 0, arms: 0, body: 0, legs: 0 };
  for (const x of s.history.slice(-3)) if (x.hero.block) count[x.hero.block]++;
  const min = Math.min(...ZONES.map(z => count[z]));
  return pick(r, ZONES.filter(z => count[z] === min));
};

export const BOTS = {
  idle: () => () => null,

  // Random zones, plain blows, a heavy one when it is there; bandages like everyone.
  random: (Brawl, seed) => {
    const r = dice(seed);
    return (s) => survive(Brawl, s, { act: Brawl.can(s, 'heavy').ok && r() < 0.5 ? 'heavy' : 'strike', atk: pick(r, ZONES), block: pick(r, ZONES) });
  },

  // Goblin key: cover the legs (the first knife), strike what he covered last time (his guard hops).
  goblin: (Brawl, seed) => {
    const r = dice(seed);
    return (s) => {
      const last = s.history[s.history.length - 1];
      const atk = last && last.foe.block ? last.foe.block : pick(r, ZONES);
      const v = Brawl.visible(s);
      const act = v.buff === 'fury' && Brawl.can(s, 'unsettle').ok ? 'unsettle' : Brawl.can(s, 'heavy').ok ? 'heavy' : 'strike';
      return survive(Brawl, s, { act, atk, block: 'legs' });
    };
  },

  // Rotter key: on a wind-up he neither strikes nor covers — a heavy blow (or knock the wind-up
  // off); on the swing cover the told half (or Прикрыться); never the slimy belly.
  rotter: (Brawl, seed) => {
    const r = dice(seed);
    return (s) => {
      const v = Brawl.visible(s), open = ['head', 'arms', 'legs'];
      if (v.act === 'windup') {
        const act = Brawl.can(s, 'heavy').ok ? 'heavy' : Brawl.can(s, 'unsettle').ok ? 'unsettle' : 'strike';
        return survive(Brawl, s, { act, atk: pick(r, open), block: 'body' });
      }
      if (v.act === 'swing') {
        const block = pick(r, v.half === 'high' ? ['head', 'arms'] : ['body', 'legs']);
        if (Brawl.can(s, 'cover').ok) return { act: 'cover', atk: '', block };
        return survive(Brawl, s, { act: 'strike', atk: pick(r, open), block });
      }
      return survive(Brawl, s, { act: 'strike', atk: pick(r, open), block: pick(r, ZONES) });
    };
  },

  // Marauder key: cover the zone you covered least lately (he strikes there), never strike the
  // same zone twice (he covers it), knock his Стойка off, cut the legs when he backs away.
  marauder: (Brawl, seed) => {
    const r = dice(seed);
    return (s) => {
      const v = Brawl.visible(s), last = s.history[s.history.length - 1];
      if (v.act === 'flee') return { act: Brawl.can(s, 'heavy').ok ? 'heavy' : 'strike', atk: 'legs', block: 'body' };
      const atk = pick(r, ZONES.filter(z => !last || z !== last.hero.atk));
      const act = v.buff === 'stance' && Brawl.can(s, 'unsettle').ok ? 'unsettle' : Brawl.can(s, 'heavy').ok ? 'heavy' : 'strike';
      return survive(Brawl, s, { act, atk, block: leastCovered(s, r) });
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
