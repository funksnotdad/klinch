// Brawl.js — the rules of the «Зоны» exchange (M19): BB-01 from brows-battles.md, a second fight
// built to compare with M18 «Дистанция». Pure logic, no 3D: the state is plain data, the view plays
// the events. After PT-11 — the four zones only: where to strike and what to cover; tactics,
// techniques, healing and Стойкость come back in later iterations.
//
// An exchange: the enemy's order is fixed before the hero chooses (its habit, seeded) and never
// reads the hero's current clicks; the hero picks a zone to strike and a zone to cover; both orders
// resolve at once: a blow into the covered zone is stopped, any other lands (minus the zone's
// armor); the damage is dealt at the same time, so a mutual knockout is possible. No random misses
// or crits: only the enemy's choice inside its habit is random.
// Phases: 'choose' — waiting for the hero; 'won' | 'lost' | 'fled' | 'retreated' — over.
// Numbers — Brawl.params() (Constants.js BRAWL_*, or Brawl.tuning from the gym's panel); tables —
// BrawlData.js.

/** @satisfies {Record<string, any>} */
const Brawl = {
    /** @type {Record<string, any> | null} the gym's live tuning; null — Constants.js */
    tuning: null,

    // All the exchange's numbers with their defaults (tests run without Constants.js too).
    params() {
        if (this.tuning) return this.tuning;
        const U = 'undefined';
        return {
            windowSec: typeof BRAWL_WINDOW_SEC !== U ? BRAWL_WINDOW_SEC : 0,
            revealSec: typeof BRAWL_REVEAL_SEC !== U ? BRAWL_REVEAL_SEC : 1.4,
            heroHp: typeof BRAWL_HERO_HP !== U ? BRAWL_HERO_HP : 100,
            weapon: typeof BRAWL_WEAPON_DMG !== U ? BRAWL_WEAPON_DMG : 12,
            roundLimit: typeof BRAWL_ROUND_LIMIT !== U ? BRAWL_ROUND_LIMIT : 24,
            goblinHp: typeof BRAWL_GOBLIN_HP !== U ? BRAWL_GOBLIN_HP : 40,
            goblinKnife: typeof BRAWL_GOBLIN_KNIFE !== U ? BRAWL_GOBLIN_KNIFE : 7,
            goblinHopPct: typeof BRAWL_GOBLIN_HOP_PCT !== U ? BRAWL_GOBLIN_HOP_PCT : 90,
            rotterHp: typeof BRAWL_ROTTER_HP !== U ? BRAWL_ROTTER_HP : 72,
            rotterArmorBody: typeof BRAWL_ROTTER_ARMOR_BODY !== U ? BRAWL_ROTTER_ARMOR_BODY : 6,
            rotterSpit: typeof BRAWL_ROTTER_SPIT !== U ? BRAWL_ROTTER_SPIT : 6,
            rotterSwing: typeof BRAWL_ROTTER_SWING !== U ? BRAWL_ROTTER_SWING : 22,
            rotterWindupPct: typeof BRAWL_ROTTER_WINDUP_PCT !== U ? BRAWL_ROTTER_WINDUP_PCT : 50,
            marauderHp: typeof BRAWL_MARAUDER_HP !== U ? BRAWL_MARAUDER_HP : 66,
            marauderSword: typeof BRAWL_MARAUDER_SWORD !== U ? BRAWL_MARAUDER_SWORD : 10,
            marauderReadPct: typeof BRAWL_MARAUDER_READ_PCT !== U ? BRAWL_MARAUDER_READ_PCT : 85,
            marauderFleePct: typeof BRAWL_MARAUDER_FLEE_PCT !== U ? BRAWL_MARAUDER_FLEE_PCT : 30
        };
    },

    // A fresh fight. opts: { seed?, hero? — carried over from a series { hp }, script? — forced enemy
    // orders (tests): [{ act, strikes: [{ zone, dmg, heavy? }], block, half?, windup? }] }.
    start(enemyId, opts) {
        const o = opts || {}, p = this.params(), e = BRAWL_ENEMIES[enemyId];
        if (!e) throw new Error('Brawl: unknown enemy ' + enemyId);
        const c = o.hero || null;
        const s = {
            enemyId, phase: 'choose', round: 1, rng: (o.seed >>> 0) || 1,
            hero: { hp: c ? Math.min(c.hp, p.heroHp) : p.heroHp, hpMax: p.heroHp, timeouts: 0 },
            foe: {
                hp: p[e.hp], hpMax: p[e.hp], lastBlock: '', windup: '', flee: 0, fleeing: false, caught: false,
                /** @type {any} the order fixed for this exchange: hidden from the hero except its tell */
                plan: null
            },
            script: o.script ? o.script.slice() : null,
            /** @type {any[]} every resolved exchange, oldest first */
            history: [],
            taken: 0, dealt: 0, mutual: false, limit: false
        };
        this.plan(s);
        return s;
    },

    // Seeded random 0..1 (mulberry32 over s.rng): the same seed replays the same fight.
    rand(s) {
        let t = (s.rng = (s.rng + 0x6D2B79F5) >>> 0);
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },

    pick(s, list) {
        return list[Math.min(list.length - 1, Math.floor(this.rand(s) * list.length))];
    },

    pickW(s, weights) {
        const keys = Object.keys(weights);
        let r = this.rand(s) * keys.reduce((a, k) => a + weights[k], 0);
        for (const k of keys) if ((r -= weights[k]) < 0) return k;
        return keys[keys.length - 1];
    },

    // What the hero's blow does to this enemy if it is not blocked (the zone's armor).
    strikeDmg(s, zone) {
        const p = this.params(), e = BRAWL_ENEMIES[s.enemyId];
        return Math.max(0, p.weapon - (e.armor[zone] ? p[e.armor[zone]] : 0));
    },

    // Can this enemy's weapon reach the zone at all (a short goblin never reaches the head)?
    reaches(s, zone) {
        return BRAWL_ENEMIES[s.enemyId].reach.includes(zone);
    },

    // What the hero sees of the enemy's fixed order: the pose and its tell. act/half only when the
    // habit shows them on the body (a wind-up, a swing, backing away).
    visible(s) {
        const f = s.foe, pl = f.plan || {};
        return { pose: pl.pose || '', tell: pl.tell || '', act: pl.open ? pl.act : '', half: pl.open ? pl.half || '' : '', flee: f.flee };
    },

    // --- The enemy's order (fixed before the hero chooses; never reads the current clicks) -----

    plan(s) {
        const e = BRAWL_ENEMIES[s.enemyId];
        let pl;
        if (s.script && s.script.length) {
            const x = s.script.shift();
            if (x.windup) s.foe.windup = x.windup;
            pl = Object.assign({ act: 'strike', strikes: [], block: '', pose: e.pose, tell: '', open: false }, x);
            pl.strikes = (x.strikes || []).map(k => Object.assign({}, k));
        } else if (e.ai === 'goblin') pl = this.planGoblin(s);
        else if (e.ai === 'rotter') pl = this.planRotter(s);
        else pl = this.planMarauder(s);
        s.foe.plan = pl;
    },

    // Two knives into two different zones he can reach (the first mostly low). The guard hops:
    // what he covered last exchange stays open (goblinHopPct), otherwise any zone.
    planGoblin(s) {
        const p = this.params(), f = s.foe, e = BRAWL_ENEMIES.goblin;
        const k1 = this.pickW(s, e.knife1);
        const k2 = this.pick(s, e.reach.filter(z => z !== k1));
        const hop = f.lastBlock && this.rand(s) * 100 < p.goblinHopPct;
        const block = this.pick(s, hop ? BRAWL_ZONES.filter(z => z !== f.lastBlock) : BRAWL_ZONES);
        return { act: 'strike', strikes: [{ zone: k1, dmg: p.goblinKnife }, { zone: k2, dmg: p.goblinKnife }], block, pose: e.pose, tell: '', open: false };
    },

    // Slow: a spit with a random guard, or a wind-up — no blow, no guard, the pose tells the half
    // (high: head/arms, low: body/legs) of next exchange's heavy swing.
    planRotter(s) {
        const p = this.params(), f = s.foe;
        if (f.windup) {
            const high = f.windup === 'high', half = f.windup;
            f.windup = '';
            return { act: 'swing', strikes: [{ zone: this.pick(s, high ? ['head', 'arms'] : ['body', 'legs']), dmg: p.rotterSwing, heavy: true }],
                block: '', half, pose: high ? 'overhead' : 'crouch', open: true,
                tell: 'Размах ' + (high ? 'сверху — в голову или по рукам' : 'снизу — в корпус или по ногам') };
        }
        const last = s.history.length ? s.history[s.history.length - 1].foe.act : '';
        const chance = !last || last === 'swing' ? p.rotterWindupPct / 2 : p.rotterWindupPct;
        if (this.rand(s) * 100 < chance) {
            const high = this.rand(s) < 0.5;
            f.windup = high ? 'high' : 'low';
            return { act: 'windup', strikes: [], block: '', half: f.windup, pose: high ? 'overhead' : 'crouch', open: true,
                tell: 'Замах ' + (high ? 'вверх' : 'вниз') + ': не бьёт, не закрывается · дальше Размах' };
        }
        return { act: 'spit', strikes: [{ zone: this.pick(s, BRAWL_ZONES), dmg: p.rotterSpit }], block: this.pick(s, BRAWL_ZONES),
            pose: 'hunch', tell: '', open: false };
    },

    // Reads the hero: covers where the hero struck last exchange, strikes where the hero covered
    // least over the last three (marauderReadPct, otherwise at random). Wounded (flee set), he backs
    // away: no blows, the same guard, gone when the count runs out — unless his legs are cut.
    planMarauder(s) {
        const p = this.params(), f = s.foe;
        const hist = s.history.slice(-3), last = hist[hist.length - 1];
        const read = () => this.rand(s) * 100 < p.marauderReadPct;
        const block = last && last.hero.atk && read() ? last.hero.atk : this.pick(s, BRAWL_ZONES);
        if (f.flee > 0) {
            return { act: 'back', strikes: [], block, pose: 'stagger', open: true,
                tell: 'Пятится к выходу — ' + (f.flee === 1 ? 'уйдёт после этого размена' : 'уйдёт через ' + f.flee + ' размена') };
        }
        /** @type {Record<string, number>} */
        const count = { head: 0, arms: 0, body: 0, legs: 0 };
        for (const x of hist) if (x.hero.block) count[x.hero.block]++;
        const least = Math.min(...BRAWL_ZONES.map(z => count[z]));
        const zone = hist.length && read() ? this.pick(s, BRAWL_ZONES.filter(z => count[z] === least)) : this.pick(s, BRAWL_ZONES);
        return { act: 'strike', strikes: [{ zone, dmg: p.marauderSword }], block, pose: 'neutral', tell: '', open: false };
    },

    // --- The exchange -------------------------------------------------------------------

    // Resolves the exchange. order: { atk, block } — or null: the window ran out (when the gym's
    // timer is on): no blow, the body covered; the second timeout in a row — a retreat.
    // Returns events for the view, in the order they happen.
    resolve(s, order) {
        if (s.phase !== 'choose') return [];
        const p = this.params(), h = s.hero, f = s.foe, e = BRAWL_ENEMIES[s.enemyId], pl = f.plan, ev = [];
        const timeout = !order;
        const atk = order && BRAWL_ZONES.includes(order.atk) ? order.atk : '';
        const heroGuard = order ? (BRAWL_ZONES.includes(order.block) ? order.block : '') : 'body';
        if (timeout) { h.timeouts++; ev.push({ type: 'timeout', n: h.timeouts }); } else h.timeouts = 0;
        const foeGuard = pl.block;

        // Both blows on one snapshot.
        let toFoe = 0, heroLanded = false;
        if (atk) {
            if (foeGuard === atk) ev.push({ type: 'heroStrike', zone: atk, blocked: true, dmg: 0 });
            else {
                const armor = e.armor[atk] ? p[e.armor[atk]] : 0;
                toFoe = Math.max(0, p.weapon - armor);
                heroLanded = true;
                ev.push({ type: 'heroStrike', zone: atk, blocked: false, dmg: toFoe, armor });
            }
        }
        let toHero = 0;
        /** @type {string[]} */
        const foeLanded = [];
        for (const k of pl.strikes) {
            if (heroGuard === k.zone) ev.push({ type: 'foeStrike', zone: k.zone, blocked: true, dmg: 0, heavy: !!k.heavy });
            else {
                toHero += k.dmg;
                foeLanded.push(k.zone);
                ev.push({ type: 'foeStrike', zone: k.zone, blocked: false, dmg: k.dmg, heavy: !!k.heavy });
            }
        }

        // At the same time.
        h.hp -= toHero;
        f.hp -= toFoe;
        s.taken += toHero;
        s.dealt += toFoe;
        const caught = pl.act === 'back' && heroLanded && atk === 'legs';
        if (caught) { f.flee = 0; f.caught = true; ev.push({ type: 'caught' }); }
        s.history.push({
            round: s.round, timeout,
            hero: { atk, block: heroGuard, landed: heroLanded, dmg: toFoe },
            foe: { act: pl.act, atk: pl.strikes.map(k => k.zone), landed: foeLanded, dmg: toHero, block: foeGuard, caught }
        });

        // The outcome: a mutual knockout is a loss without reward in PvE (BB-01 §5.5 p.6).
        const heroDead = h.hp <= 0, foeDead = f.hp <= 0;
        h.hp = Math.max(0, h.hp);
        f.hp = Math.max(0, f.hp);
        if (pl.act === 'back' && !caught) f.flee--;
        if (heroDead && foeDead) { s.phase = 'lost'; s.mutual = true; }
        else if (heroDead) s.phase = 'lost';
        else if (foeDead) s.phase = 'won';
        else if (pl.act === 'back' && !caught && f.flee <= 0) s.phase = 'fled';
        else if (timeout && h.timeouts >= 2) s.phase = 'retreated';
        else if (s.round >= p.roundLimit) { s.phase = 'retreated'; s.limit = true; }
        if (s.phase !== 'choose') { ev.push({ type: 'end', phase: s.phase, mutual: s.mutual, limit: s.limit }); return ev; }

        // Wounded to marauderFleePct of his HP, the Marauder starts backing away: gone in 1 or 2
        // exchanges (shown), unless a blow to the legs lands first. Once — a cut leg ends it.
        if (e.ai === 'marauder' && !f.fleeing && f.hp * 100 <= f.hpMax * p.marauderFleePct) {
            f.fleeing = true;
            f.flee = this.rand(s) < 0.5 ? 1 : 2;
            ev.push({ type: 'backing', n: f.flee });
        }
        f.lastBlock = foeGuard;
        s.round++;
        this.plan(s);
        return ev;
    }
};
