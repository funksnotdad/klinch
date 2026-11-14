// Brawl.js — the rules of the «Зоны» exchange (M19): BB-01 from brows-battles.md, a second fight
// built to compare with M18 «Дистанция». Pure logic, no 3D: the state is plain data, the view plays
// the events. After PT-11 — the four zones only: where to strike and what to cover; tactics,
// techniques, healing and Стойкость come back in later iterations. PT-12 — the hero's kit (the
// hands, BRAWL_KITS) sets the stances: how many blows and guards an exchange takes, their
// multipliers, a knife's crit chance, an axe cutting through a guard, a guard that stops only part.
//
// An exchange: the enemy's order is fixed before the hero chooses (its habit, seeded) and never
// reads the hero's current clicks; the hero picks a stance, the zones to strike and to cover; both
// orders resolve at once: a blow into a covered zone is stopped (an axe still cuts a share through;
// the hero's weak guard lets a share in), any other lands (times the zone's armor %); the damage is
// dealt at the same time, so a mutual knockout is possible. Random: the enemy's choice inside its
// habit and a knife's crit (its chance is shown on the stance) — nothing else.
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
            fistDmg: typeof BRAWL_FIST_DMG !== U ? BRAWL_FIST_DMG : 4,
            knifeDmg: typeof BRAWL_KNIFE_DMG !== U ? BRAWL_KNIFE_DMG : 5,
            axeDmg: typeof BRAWL_AXE_DMG !== U ? BRAWL_AXE_DMG : 14,
            bashDmg: typeof BRAWL_BASH_DMG !== U ? BRAWL_BASH_DMG : 4,
            sword2hDmg: typeof BRAWL_SWORD2H_DMG !== U ? BRAWL_SWORD2H_DMG : 18,
            axe2hDmg: typeof BRAWL_AXE2H_DMG !== U ? BRAWL_AXE2H_DMG : 22,
            critPct: typeof BRAWL_CRIT_PCT !== U ? BRAWL_CRIT_PCT : 200,
            axeCleavePct: typeof BRAWL_AXE_CLEAVE_PCT !== U ? BRAWL_AXE_CLEAVE_PCT : 35,
            axe2hCleavePct: typeof BRAWL_AXE2H_CLEAVE_PCT !== U ? BRAWL_AXE2H_CLEAVE_PCT : 50,
            roundLimit: typeof BRAWL_ROUND_LIMIT !== U ? BRAWL_ROUND_LIMIT : 24,
            goblinHp: typeof BRAWL_GOBLIN_HP !== U ? BRAWL_GOBLIN_HP : 40,
            goblinKnife: typeof BRAWL_GOBLIN_KNIFE !== U ? BRAWL_GOBLIN_KNIFE : 7,
            goblinHopPct: typeof BRAWL_GOBLIN_HOP_PCT !== U ? BRAWL_GOBLIN_HOP_PCT : 90,
            rotterHp: typeof BRAWL_ROTTER_HP !== U ? BRAWL_ROTTER_HP : 72,
            rotterBodyPct: typeof BRAWL_ROTTER_BODY_PCT !== U ? BRAWL_ROTTER_BODY_PCT : 50,
            rotterSpit: typeof BRAWL_ROTTER_SPIT !== U ? BRAWL_ROTTER_SPIT : 6,
            rotterSwing: typeof BRAWL_ROTTER_SWING !== U ? BRAWL_ROTTER_SWING : 22,
            rotterWindupPct: typeof BRAWL_ROTTER_WINDUP_PCT !== U ? BRAWL_ROTTER_WINDUP_PCT : 50,
            marauderHp: typeof BRAWL_MARAUDER_HP !== U ? BRAWL_MARAUDER_HP : 66,
            marauderSword: typeof BRAWL_MARAUDER_SWORD !== U ? BRAWL_MARAUDER_SWORD : 10,
            marauderReadPct: typeof BRAWL_MARAUDER_READ_PCT !== U ? BRAWL_MARAUDER_READ_PCT : 85,
            marauderFleePct: typeof BRAWL_MARAUDER_FLEE_PCT !== U ? BRAWL_MARAUDER_FLEE_PCT : 30
        };
    },

    // A fresh fight. opts: { seed?, hero? — carried over from a series { hp }, kit? — BRAWL_KITS key
    // (default: a sword, the other hand free), script? — forced enemy orders (tests):
    // [{ act, strikes: [{ zone, dmg, heavy? }], block, half?, windup? }] }.
    start(enemyId, opts) {
        const o = opts || {}, p = this.params(), e = BRAWL_ENEMIES[enemyId];
        if (!e) throw new Error('Brawl: unknown enemy ' + enemyId);
        const c = o.hero || null;
        const s = {
            enemyId, phase: 'choose', round: 1, rng: (o.seed >>> 0) || 1,
            hero: { hp: c ? Math.min(c.hp, p.heroHp) : p.heroHp, hpMax: p.heroHp, timeouts: 0, kit: BRAWL_KITS[o.kit] ? o.kit : 'sword+fist' },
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

    // --- The hero's kit -----------------------------------------------------------------

    // The kit's key for two hands (BRAWL_ITEMS ids; '' — empty): a two-handed item alone, otherwise
    // both hands sorted by BRAWL_HAND_RANK ('shield' + 'sword' -> 'sword+shield').
    kitKey(right, left) {
        const r = right || 'fist', l = left || 'fist';
        if (BRAWL_ITEMS[r] && BRAWL_ITEMS[r].two) return r;
        if (BRAWL_ITEMS[l] && BRAWL_ITEMS[l].two) return l;
        return [r, l].sort((a, b) => BRAWL_HAND_RANK.indexOf(a) - BRAWL_HAND_RANK.indexOf(b)).join('+');
    },

    kit(s) {
        return BRAWL_KITS[s.hero.kit];
    },

    // The kit's stance by id (the default — the first one).
    stance(s, id) {
        const k = this.kit(s);
        return k.stances.find(x => x.id === id) || k.stances[0];
    },

    // The i-th blow of a stance: { w — item, dmg — base after the stance's multiplier (unrounded),
    // crit — % chance, cleave — % through a guard }.
    blow(st, i) {
        const p = this.params(), b = st.blows[Math.min(i, st.blows.length - 1)], it = BRAWL_ITEMS[b.w];
        return { w: b.w, dmg: p[it.dmg] * (b.mul || 1), crit: b.crit || 0, cleave: it.cleave ? p[it.cleave] : 0 };
    },

    // % of a blow this enemy's zone takes (the Rotter's slimy belly — 50).
    zonePct(s, zone) {
        const e = BRAWL_ENEMIES[s.enemyId];
        return e.armor[zone] ? this.params()[e.armor[zone]] : 100;
    },

    // What the stance's i-th blow does to this zone if it is not blocked (no crit, no bonus).
    strikeDmg(s, zone, st, i) {
        const x = this.blow(st || this.stance(s, ''), i || 0);
        return Math.round(x.dmg * this.zonePct(s, zone) / 100);
    },

    // The hero's order made legal for the kit: { st, atk: [], block: [] } — zones unique, cut to the
    // stance's counts. A plain { atk: 'head', block: 'body' } is the default stance.
    normalize(s, order) {
        const st = this.stance(s, order.stance);
        const list = (v) => [...new Set((Array.isArray(v) ? v : [v]).filter(z => BRAWL_ZONES.includes(z)))];
        return { st, atk: list(order.atk).slice(0, st.a), block: list(order.block).slice(0, st.b) };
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

    // Reads the hero: covers where the hero struck last exchange (one of those zones), strikes where
    // the hero covered least over the last three (marauderReadPct, otherwise at random). Wounded (flee set), he backs
    // away: no blows, the same guard, gone when the count runs out — unless his legs are cut.
    planMarauder(s) {
        const p = this.params(), f = s.foe;
        const hist = s.history.slice(-3), last = hist[hist.length - 1];
        const read = () => this.rand(s) * 100 < p.marauderReadPct;
        const struck = last ? last.hero.atk : [];
        const block = struck.length && read() ? (struck.length === 1 ? struck[0] : this.pick(s, struck)) : this.pick(s, BRAWL_ZONES);
        if (f.flee > 0) {
            return { act: 'back', strikes: [], block, pose: 'stagger', open: true,
                tell: 'Пятится к выходу — ' + (f.flee === 1 ? 'уйдёт после этого размена' : 'уйдёт через ' + f.flee + ' размена') };
        }
        /** @type {Record<string, number>} */
        const count = { head: 0, arms: 0, body: 0, legs: 0 };
        for (const x of hist) for (const z of x.hero.block) count[z]++;
        const least = Math.min(...BRAWL_ZONES.map(z => count[z]));
        const zone = hist.length && read() ? this.pick(s, BRAWL_ZONES.filter(z => count[z] === least)) : this.pick(s, BRAWL_ZONES);
        return { act: 'strike', strikes: [{ zone, dmg: p.marauderSword }], block, pose: 'neutral', tell: '', open: false };
    },

    // --- The exchange -------------------------------------------------------------------

    // Resolves the exchange. order: { stance, atk: zone | zones, block: zone | zones } — or null:
    // the window ran out (when the gym's timer is on): no blow, the body covered; the second timeout
    // in a row — a retreat. Returns events for the view, in the order they happen.
    resolve(s, order) {
        if (s.phase !== 'choose') return [];
        const p = this.params(), h = s.hero, f = s.foe, e = BRAWL_ENEMIES[s.enemyId], pl = f.plan, ev = [];
        const timeout = !order;
        const o = order ? this.normalize(s, order) : null, st = o ? o.st : null;
        const atk = o ? o.atk : [], heroGuard = o ? o.block : ['body'];
        const guardQ = st && st.guard != null ? st.guard : 1;
        if (timeout) { h.timeouts++; ev.push({ type: 'timeout', n: h.timeouts }); } else h.timeouts = 0;
        const foeGuard = pl.block;

        // Both orders on one snapshot. The hero's blows: into his guard — stopped (an axe cuts its
        // share through), elsewhere — the blow times the zone's %, a knife may crit; all of them
        // landed — the stance's bonus.
        const blows = atk.map((zone, i) => {
            const b = this.blow(st, i), blocked = foeGuard === zone;
            let raw = b.dmg * this.zonePct(s, zone) / 100, crit = false;
            if (blocked) raw *= b.cleave / 100;
            else if (b.crit >= 100 || (b.crit > 0 && this.rand(s) * 100 < b.crit)) { crit = true; raw *= p.critPct / 100; }
            return { zone, w: b.w, blocked, raw, crit, cleave: blocked && b.cleave > 0, bonus: false, dmg: 0 };
        });
        const all = !!(st && st.all && blows.length >= 2 && blows.every(x => !x.blocked));
        let toFoe = 0;
        for (const x of blows) {
            if (all) { x.raw *= st.all; x.bonus = true; }
            x.dmg = Math.round(x.raw);
            toFoe += x.dmg;
            ev.push({ type: 'heroStrike', zone: x.zone, w: x.w, blocked: x.blocked, dmg: x.dmg, crit: x.crit, cleave: x.cleave, bonus: x.bonus });
        }
        const heroLanded = blows.some(x => !x.blocked);
        // His blows: into a covered zone — stopped, or partly when the hero's guard is weak (fists,
        // an axe, a haft).
        let toHero = 0;
        /** @type {string[]} */
        const foeLanded = [];
        const foeBlows = [];
        for (const k of pl.strikes) {
            const covered = heroGuard.includes(k.zone), dmg = covered ? Math.round(k.dmg * (1 - guardQ)) : k.dmg;
            toHero += dmg;
            if (!covered) foeLanded.push(k.zone);
            foeBlows.push({ zone: k.zone, blocked: covered, dmg });
            ev.push({ type: 'foeStrike', zone: k.zone, blocked: covered, dmg, heavy: !!k.heavy });
        }

        // At the same time.
        h.hp -= toHero;
        f.hp -= toFoe;
        s.taken += toHero;
        s.dealt += toFoe;
        const caught = pl.act === 'back' && blows.some(x => x.zone === 'legs' && !x.blocked);
        if (caught) { f.flee = 0; f.caught = true; ev.push({ type: 'caught' }); }
        s.history.push({
            round: s.round, timeout,
            hero: { kit: h.kit, stance: st ? st.id : '', atk, block: heroGuard, guard: guardQ, landed: heroLanded, dmg: toFoe, all,
                blows: blows.map(x => ({ zone: x.zone, w: x.w, blocked: x.blocked, dmg: x.dmg, crit: x.crit, cleave: x.cleave, bonus: x.bonus })) },
            foe: { act: pl.act, atk: pl.strikes.map(k => k.zone), landed: foeLanded, dmg: toHero, block: foeGuard, caught, blows: foeBlows }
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
