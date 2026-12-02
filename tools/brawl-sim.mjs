// brawl-sim.mjs — a bot that plays any kit of the «Зоны» exchange (M19) and the fights it runs,
// for the balance table. Pure: it gets Brawl (js/Brawl.js with BrawlData.js and ItemsData.js
// loaded) as an argument, so the tests (node:vm) and the items editor page (/_utils/items/, the
// browser) both use it. The bot sees only what the hero sees: past exchanges and the enemy's tell.

const ZONES = ['head', 'arms', 'body', 'legs'];
export const ENEMIES = ['shnyr', 'rotter', 'tibo', 'shade', 'warden', 'chained', 'faceless', 'drowned', 'communicant', 'scribe', 'executioner', 'gatekeeper', 'renye', 'collector', 'judge'];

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
    shnyr: (Brawl, s, r) => {
        const last = s.history[s.history.length - 1];
        return { atk: ranked(last && last.foe.block ? [last.foe.block] : [], r), block: ['legs', 'body', 'arms', 'head'] };
    },
    // (2026-12-02) the slimy belly last, the legs before it: a blow into two adjacent zones then
    // takes the head and the arms, not the legs and the belly
    // (#129) the Гнилец says he waits for the same blows again: strike elsewhere first
    rotter: (Brawl, s, r) => {
        const v = Brawl.visible(s);
        const block = v.act === 'swing' ? ranked(shuffle(r, v.half === 'high' ? ['head', 'arms'] : ['body', 'legs']), r) : shuffle(r, ZONES);
        const used = /ждёт удар/.test(v.tell || '') ? (Brawl.habit(s, Brawl.params().rotterHabit) || {}).atk || [] : [];
        const atk = [...shuffle(r, ['head', 'arms']), 'legs', 'body'];
        return { atk: [...atk.filter(z => !used.includes(z)), ...used], block };
    },
    // Пекарь Тибо is a Rotter grown huge (BrawlData: ai 'rotter', the same belly): read him so
    tibo: (Brawl, s, r) => READ.rotter(Brawl, s, r),
    shade: (Brawl, s, r) => {
        const v = Brawl.visible(s), last = s.history[s.history.length - 1], f = s.foe, p = Brawl.params();
        const nearFlee = !f.fleeing && (f.hp - Brawl.strikeDmg(s, 'head')) * 100 <= f.hpMax * p.shadeFleePct;
        const fresh = shuffle(r, ZONES.filter(z => (!last || !last.hero.atk.includes(z)) && !(nearFlee && z === 'legs')));
        const atk = v.act === 'back' ? ranked(['legs'], r) : ranked(fresh, r);
        const count = { head: 0, arms: 0, body: 0, legs: 0 };
        for (const x of s.history.slice(-3)) for (const z of x.hero.block) count[z]++;
        return { atk, block: ZONES.slice().sort((a, b) => count[a] - count[b] || r() - 0.5) };
    },
    // The deep tiers (#82): one reader for every habit that shows itself — cover what he shows (the
    // exact zones, else the told half), never strike a guard that can be known (the Warden's rota,
    // the book of the Scribe and the Collector, the Communicant's head, the Gatekeeper following
    // the last blow), never the legs under the water, avoid the Faceless's last guard's neighbours.
    deep: (Brawl, s, r) => {
        const v = Brawl.visible(s), e = s.enemyId, hist = s.history, last = hist[hist.length - 1];
        const wet = e === 'drowned' || e === 'renye';
        let block;
        if (v.zones && v.zones.length) block = ranked(v.zones, r);
        else if (v.half) block = ranked(shuffle(r, v.half === 'high' ? ['head', 'arms'] : wet ? ['body', 'arms'] : ['body', 'legs']), r);
        else {
            // (2026-12-02) a blow he does not show (the Communicant's bite): cover where his blows fell so far, the
            // log shows it — a random guard lost to an order that always covered the body
            const seen = { head: 0, arms: 0, body: 0, legs: 0 };
            for (const x of hist) for (const z of x.foe.atk) seen[z]++;
            block = shuffle(r, ZONES).sort((a, b) => seen[b] - seen[a]);
        }
        if (e === 'communicant' && !(v.zones && v.zones.length)) {
            // (2026-12-02) his bite goes into the head or the body, whichever the hero left open last exchange
            const open = ['head', 'body'].filter(z => !(last && last.hero.block.includes(z)));
            block = ranked(shuffle(r, open.length ? open : ['head', 'body']), r);
        }
        if (e === 'scribe' || e === 'collector') {
            // his stylus (his fine) goes where the hero covered least: cover that too
            const cov = { head: 0, arms: 0, body: 0, legs: 0 };
            for (const x of hist) for (const z of x.hero.block) cov[z]++;
            const low = Math.min(...ZONES.map(z => cov[z])), least = ZONES.find(z => cov[z] === low);
            block = e === 'scribe' ? ranked([least], r) : ranked(block.slice(0, 2).concat([least]), r);
        }
        const no = new Set();
        if (e === 'warden') no.add(['head', 'body', 'legs', 'arms'][(s.round - 1) % 4]);
        if (e === 'communicant') no.add('head');
        if (wet) { no.add('legs'); if (v.act === 'windup') no.add('body'); }
        if (e === 'scribe' || e === 'collector') {
            const hit = { head: 0, arms: 0, body: 0, legs: 0 };
            for (const x of hist) for (const z of x.hero.atk) hit[z]++;
            const top = Math.max(...ZONES.map(z => hit[z]));
            if (top) for (const z of ZONES) if (hit[z] === top) no.add(z);
        }
        if (e === 'gatekeeper' && last) for (const z of last.hero.atk) no.add(z);
        let atk = shuffle(r, ZONES.filter(z => !no.has(z)));
        if (!atk.length) atk = shuffle(r, ZONES);
        if (e === 'chained' && last && atk.slice().sort().join() === last.hero.atk.slice().sort().join()) atk.reverse();
        // no — the zones a blow is wasted on (kitBot weighs the stances by them)
        return { atk: ranked(atk, r).filter(z => !(wet && z === 'legs')), block, no: [...no] };
    },
    judge: (Brawl, s, r) => {
        const k = s.foe.hp / s.foe.hpMax;
        return (k > 0.66 ? READ.shnyr : k > 0.33 ? READ.rotter : READ.shade)(Brawl, s, r);
    }
};

// Where a stance's blows go on the reader's zones, and what they are worth (Brawl.strikeDmg: the
// zone's share of a blow, the Rotter's belly a half; a zone the reader rules out — nothing). A blow
// into adjacent zones takes, of the windows around the reader's first zone, the one worth most
// (2026-12-02: a sweep from the legs went into the belly or under the water).
const aim = (Brawl, s, st, z) => {
    if (!st.a) return { atk: [], worth: 0 };
    const no = new Set(z.no || []);
    const worth = (zones) => zones.reduce((a, zone, i) => a + (no.has(zone) ? 0 : Brawl.strikeDmg(s, zone, st, i)), 0);
    if (!st.span) { const atk = z.atk.slice(0, st.a); return { atk, worth: worth(atk) }; }
    let best = null;
    for (let i = 0; i + st.a <= ZONES.length; i++) {
        const atk = ZONES.slice(i, i + st.a), w = worth(atk);
        if (atk.includes(z.atk[0]) && (!best || w > best.worth)) best = { atk, worth: w };
    }
    return best || { atk: Brawl.spanFrom(z.atk[0], st.a), worth: 0 };
};

// A kit bot: `main` — the stance it fights in; it switches when the enemy shows an opening (a
// wind-up, backing away — no blow comes: the stance whose blows are worth most there) or a threat it
// can cover whole (the Rotter's swing — a stance with two guards). A resting stance — the first ready one.
export const kitBot = (Brawl, enemy, main, seed) => {
    const r = dice(seed);
    return (s) => {
        const k = Brawl.kit(s), v = Brawl.visible(s), z = (READ[enemy] || READ.deep)(Brawl, s, r);
        const ready = k.stances.filter(x => Brawl.ready(s, x.id));
        let st = Brawl.readyStance(s, main);
        if (v.act === 'windup' || v.act === 'back') st = ready.reduce((a, b) => (aim(Brawl, s, b, z).worth > aim(Brawl, s, a, z).worth ? b : a), st);
        // (D&D, PT 2026-11-20: a guard lets blows through on the dice — never give up the blows for it)
        // (2026-12-02) two guards only when they cost no blow's worth, or, against a swing, when the pace so
        // far finishes him before the round limit anyway (his HP and the damage dealt are on the screen):
        // a sword and a shield covering every swing of the Drowned struck at half strength till time ran out
        if (v.act === 'swing' || (v.zones && v.zones.length >= 2)) {
            const two = ready.filter(x => x.b >= 2 && (!s.dnd || x.a > 0)).sort((a, b) => b.a - a.a)[0];
            const w1 = aim(Brawl, s, st, z).worth, pace = s.history.length ? s.dealt / s.history.length : w1 * 0.6;
            const left = Brawl.params().roundLimit - s.round + 1;
            if (two && (aim(Brawl, s, two, z).worth >= w1 || (v.act === 'swing' && s.foe.hp <= pace * left * 0.75))) st = two;
        }
        return { stance: st.id, atk: aim(Brawl, s, st, z).atk, block: z.block.slice(0, st.b) };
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
