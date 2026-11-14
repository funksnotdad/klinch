// Bots for the «Зоны» exchange (M19): they see only what the hero sees — the history of past
// exchanges, the enemy's tell (Brawl.visible), the hero's own numbers. Used by tests/brawl.test.mjs
// to check that standing still loses, that reading beats random zones and that each enemy has its
// own key (one enemy's reader does worse against the others). PT-12: the kit bot plays any kit — the
// same reading, ranked zones filled into a stance, the stance picked by what the enemy shows.
import { loadScripts } from './browser-scripts.mjs';

export const load = () => {
  const { get } = loadScripts(['js/Constants.js', 'js/BrawlData.js', 'js/Brawl.js']);
  return { Brawl: get('Brawl'), ZONES: get('BRAWL_ZONES'), ENEMIES: get('BRAWL_ENEMIES'), KITS: get('BRAWL_KITS'), CYCLE: get('BRAWL_KIT_CYCLE') };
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

// Least-covered zone of the hero's last three exchanges (what the Marauder strikes).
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

  // Goblin key: cover the legs (his first knife, never the head), strike what he covered last.
  goblin: (Brawl, seed) => {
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

  // Marauder key: cover the zone you covered least lately (he strikes there), never strike the
  // same zone twice (he covers it), cut the legs when he backs away.
  marauder: (Brawl, seed) => {
    const r = dice(seed);
    return (s) => {
      const v = Brawl.visible(s), last = s.history[s.history.length - 1], p = Brawl.params(), f = s.foe;
      // One blow from backing away: keep the legs fresh — he covers your last blow's zone.
      const nearFlee = !f.fleeing && (f.hp - p.weapon) * 100 <= f.hpMax * p.marauderFleePct;
      const fresh = ZONES.filter(z => (!last || !last.hero.atk.includes(z)) && !(nearFlee && z === 'legs'));
      const atk = v.act === 'back' ? 'legs' : pick(r, fresh);
      return { atk, block: leastCovered(s, r) };
    };
  }
};

// --- Any kit -------------------------------------------------------------------------------

const shuffle = (r, list) => {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
};
const ranked = (first, r) => [...new Set([...first, ...shuffle(r, ZONES)])];

// The enemy's reading as ranked zones: where to strike first, what to cover first.
const READ = {
  goblin: (Brawl, s, r) => {
    const last = s.history[s.history.length - 1];
    return { atk: ranked(last && last.foe.block ? [last.foe.block] : [], r), block: ['legs', 'body', 'arms', 'head'] };
  },
  rotter: (Brawl, s, r) => {
    const v = Brawl.visible(s);
    const block = v.act === 'swing' ? ranked(shuffle(r, v.half === 'high' ? ['head', 'arms'] : ['body', 'legs']), r) : shuffle(r, ZONES);
    return { atk: [...shuffle(r, ['head', 'arms', 'legs']), 'body'], block };
  },
  marauder: (Brawl, s, r) => {
    const v = Brawl.visible(s), last = s.history[s.history.length - 1], f = s.foe, p = Brawl.params();
    const nearFlee = !f.fleeing && (f.hp - p.weapon) * 100 <= f.hpMax * p.marauderFleePct;
    const fresh = shuffle(r, ZONES.filter(z => (!last || !last.hero.atk.includes(z)) && !(nearFlee && z === 'legs')));
    const atk = v.act === 'back' ? ranked(['legs'], r) : ranked(fresh, r);
    const count = { head: 0, arms: 0, body: 0, legs: 0 };
    for (const x of s.history.slice(-3)) for (const z of x.hero.block) count[z]++;
    return { atk, block: ZONES.slice().sort((a, b) => count[a] - count[b] || r() - 0.5) };
  }
};

// A kit bot: `main` — the stance it fights in; it switches when the enemy shows an opening (a
// wind-up, backing away — no blow comes: the stance with the most blows) or a threat it can cover
// whole (the Rotter's swing — a stance with two guards).
export const kitBot = (Brawl, enemy, main, seed) => {
  const r = dice(seed);
  return (s) => {
    const k = Brawl.kit(s), v = Brawl.visible(s), z = READ[enemy](Brawl, s, r);
    let st = Brawl.stance(s, main);
    const most = k.stances.reduce((a, b) => (b.a > a.a ? b : a));
    if (v.act === 'windup' || v.act === 'back') st = most;
    if (v.act === 'swing') st = k.stances.filter(x => x.b >= 2).sort((a, b) => b.a - a.a)[0] || st;
    return { stance: st.id, atk: z.atk.slice(0, st.a), block: z.block.slice(0, st.b) };
  };
};

// Many fights with one kit: the best main stance against this enemy — { stance, win, hpLost, rounds }.
export function simKit(Brawl, enemy, kit, n = 200) {
  let best = null;
  for (const st of Brawl.kit({ hero: { kit } }).stances) {
    let won = 0, lost = 0, rounds = 0;
    for (let k = 1; k <= n; k++) {
      const s = Brawl.start(enemy, { seed: k, kit });
      const bot = kitBot(Brawl, enemy, st.id, k * 7 + 1);
      let guard = 0;
      while (s.phase === 'choose' && guard++ < 100) Brawl.resolve(s, bot(s));
      if (s.phase === 'won') won++;
      lost += s.hero.hpMax - s.hero.hp;
      rounds += s.history.length;
    }
    const x = { stance: st.id, win: won / n, hpLost: lost / n, rounds: rounds / n };
    if (!best || x.win > best.win + 0.02 || (Math.abs(x.win - best.win) <= 0.02 && x.hpLost < best.hpLost)) best = x;
  }
  return best;
}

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
