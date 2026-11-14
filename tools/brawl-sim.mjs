// brawl-sim.mjs — a bot that plays any kit of the «Зоны» exchange (M19) and the fights it runs,
// for the balance table. Pure: it gets Brawl (js/Brawl.js with BrawlData.js and ItemsData.js
// loaded) as an argument, so the tests (node:vm) and the items editor page (/_utils/items/, the
// browser) both use it. The bot sees only what the hero sees: past exchanges and the enemy's tell.

const ZONES = ['head', 'arms', 'body', 'legs'];
export const ENEMIES = ['goblin', 'rotter', 'marauder'];

// The bot's own dice: seeded, separate from the fight's.
export const dice = (seed) => {
    let t = seed >>> 0;
    return () => {
        t = (t + 0x6D2B79F5) >>> 0;
        let x = Math.imul(t ^ (t >>> 15), t | 1);
        x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
        return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
    };
};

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
        const nearFlee = !f.fleeing && (f.hp - Brawl.strikeDmg(s, 'head')) * 100 <= f.hpMax * p.marauderFleePct;
        const fresh = shuffle(r, ZONES.filter(z => (!last || !last.hero.atk.includes(z)) && !(nearFlee && z === 'legs')));
        const atk = v.act === 'back' ? ranked(['legs'], r) : ranked(fresh, r);
        const count = { head: 0, arms: 0, body: 0, legs: 0 };
        for (const x of s.history.slice(-3)) for (const z of x.hero.block) count[z]++;
        return { atk, block: ZONES.slice().sort((a, b) => count[a] - count[b] || r() - 0.5) };
    }
};

// A kit bot: `main` — the stance it fights in; it switches when the enemy shows an opening (a
// wind-up, backing away — no blow comes: the stance with the most blows) or a threat it can cover
// whole (the Rotter's swing — a stance with two guards). A resting stance — the first ready one.
export const kitBot = (Brawl, enemy, main, seed) => {
    const r = dice(seed);
    return (s) => {
        const k = Brawl.kit(s), v = Brawl.visible(s), z = READ[enemy](Brawl, s, r);
        const ready = k.stances.filter(x => Brawl.ready(s, x.id));
        let st = Brawl.readyStance(s, main);
        const most = ready.reduce((a, b) => (b.a > a.a ? b : a), st);
        if (v.act === 'windup' || v.act === 'back') st = most;
        if (v.act === 'swing') st = ready.filter(x => x.b >= 2).sort((a, b) => b.a - a.a)[0] || st;
        return { stance: st.id, atk: z.atk.slice(0, st.a), block: z.block.slice(0, st.b) };
    };
};

// Many fights with one kit against one enemy, for every main stance; the best one —
// { stance, win, hpLost, rounds }, and all of them in `all`. hands — the items in the hands
// (default: the kit's own items, or each group's first item).
export function simKit(Brawl, enemy, kit, n = 200, hands) {
    let best = null;
    const all = [];
    for (const st of Brawl.kit({ hero: { kit } }).stances) {
        let won = 0, lost = 0, rounds = 0;
        for (let k = 1; k <= n; k++) {
            const s = Brawl.start(enemy, { seed: k, kit, hands });
            const bot = kitBot(Brawl, enemy, st.id, k * 7 + 1);
            let guard = 0;
            while (s.phase === 'choose' && guard++ < 100) Brawl.resolve(s, bot(s));
            if (s.phase === 'won') won++;
            lost += s.hero.hpMax - s.hero.hp;
            rounds += s.history.length;
        }
        const x = { stance: st.id, label: st.label, win: won / n, hpLost: lost / n, rounds: rounds / n };
        all.push(x);
        if (!best || x.win > best.win + 0.02 || (Math.abs(x.win - best.win) <= 0.02 && x.hpLost < best.hpLost)) best = x;
    }
    return Object.assign({}, best, { all });
}
