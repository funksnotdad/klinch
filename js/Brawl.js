// Brawl.js — the rules of the «Зоны» exchange (M19): BB-01 from brows-battles.md (§5–§7), a second
// fight built to compare with M18 «Дистанция». Pure logic, no 3D: the state is plain data, the
// view plays the events.
//
// An exchange: the enemy's order is fixed when the window opens (its habit, seeded); within ≤10 s
// the hero picks a main action, a zone to strike (if the action strikes) and a zone to cover; then
// both orders resolve on one snapshot (§5.5): costs and preparation → both blows → damage and
// Стойкость lost at the same time (a mutual knockout is possible) → tactics, Стойкость, the next
// order. No random misses or crits: only the enemy's choice inside its habit is random.
// Phases: 'choose' — the window is open; 'won' | 'lost' | 'fled' | 'retreated' — over.
// Numbers — Brawl.params() (Constants.js BRAWL_*, or Brawl.tuning from the gym's panel); tables —
// BrawlData.js.

/** @satisfies {Record<string, any>} */
const Brawl = {
    /** @type {Record<string, any> | null} the gym's live tuning; null — Constants.js */
    tuning: null,

    // All the exchange's numbers with BB-01's defaults (tests run without Constants.js too).
    params() {
        if (this.tuning) return this.tuning;
        const U = 'undefined';
        return {
            windowSec: typeof BRAWL_WINDOW_SEC !== U ? BRAWL_WINDOW_SEC : 10,
            revealSec: typeof BRAWL_REVEAL_SEC !== U ? BRAWL_REVEAL_SEC : 1.4,
            heroHp: typeof BRAWL_HERO_HP !== U ? BRAWL_HERO_HP : 100,
            heroSt: typeof BRAWL_HERO_ST !== U ? BRAWL_HERO_ST : 50,
            weapon: typeof BRAWL_WEAPON_DMG !== U ? BRAWL_WEAPON_DMG : 12,
            blockSt: typeof BRAWL_BLOCK_ST !== U ? BRAWL_BLOCK_ST : 4,
            regenSt: typeof BRAWL_REGEN_ST !== U ? BRAWL_REGEN_ST : 6,
            breatheSt: typeof BRAWL_BREATHE_ST !== U ? BRAWL_BREATHE_ST : 12,
            breakFloor: typeof BRAWL_BREAK_FLOOR !== U ? BRAWL_BREAK_FLOOR : 20,
            tacticMax: typeof BRAWL_TACTIC_MAX !== U ? BRAWL_TACTIC_MAX : 3,
            techCd: typeof BRAWL_TECH_CD !== U ? BRAWL_TECH_CD : 3,
            heavyDmg: typeof BRAWL_HEAVY_DMG !== U ? BRAWL_HEAVY_DMG : 18,
            heavyA: typeof BRAWL_HEAVY_A !== U ? BRAWL_HEAVY_A : 2,
            heavySt: typeof BRAWL_HEAVY_ST !== U ? BRAWL_HEAVY_ST : 10,
            heavyBlockSt: typeof BRAWL_HEAVY_BLOCK_ST !== U ? BRAWL_HEAVY_BLOCK_ST : 10,
            unsettleA: typeof BRAWL_UNSETTLE_A !== U ? BRAWL_UNSETTLE_A : 1,
            unsettleZ: typeof BRAWL_UNSETTLE_Z !== U ? BRAWL_UNSETTLE_Z : 1,
            coverZ: typeof BRAWL_COVER_Z !== U ? BRAWL_COVER_Z : 2,
            coverPct: typeof BRAWL_COVER_PCT !== U ? BRAWL_COVER_PCT : 50,
            rallyZ: typeof BRAWL_RALLY_Z !== U ? BRAWL_RALLY_Z : 2,
            rallyHp: typeof BRAWL_RALLY_HP !== U ? BRAWL_RALLY_HP : 10,
            rallySt: typeof BRAWL_RALLY_ST !== U ? BRAWL_RALLY_ST : 6,
            bandages: typeof BRAWL_BANDAGES !== U ? BRAWL_BANDAGES : 2,
            bandageHp: typeof BRAWL_BANDAGE_HP !== U ? BRAWL_BANDAGE_HP : 15,
            antidotes: typeof BRAWL_ANTIDOTES !== U ? BRAWL_ANTIDOTES : 1,
            roundLimit: typeof BRAWL_ROUND_LIMIT !== U ? BRAWL_ROUND_LIMIT : 24,
            goblinHp: typeof BRAWL_GOBLIN_HP !== U ? BRAWL_GOBLIN_HP : 50,
            goblinSt: typeof BRAWL_GOBLIN_ST !== U ? BRAWL_GOBLIN_ST : 36,
            goblinKnife: typeof BRAWL_GOBLIN_KNIFE !== U ? BRAWL_GOBLIN_KNIFE : 7,
            goblinFuryPct: typeof BRAWL_GOBLIN_FURY_PCT !== U ? BRAWL_GOBLIN_FURY_PCT : 25,
            goblinFuryRounds: typeof BRAWL_GOBLIN_FURY_ROUNDS !== U ? BRAWL_GOBLIN_FURY_ROUNDS : 2,
            goblinHopPct: typeof BRAWL_GOBLIN_HOP_PCT !== U ? BRAWL_GOBLIN_HOP_PCT : 85,
            rotterHp: typeof BRAWL_ROTTER_HP !== U ? BRAWL_ROTTER_HP : 84,
            rotterSt: typeof BRAWL_ROTTER_ST !== U ? BRAWL_ROTTER_ST : 60,
            rotterArmorBody: typeof BRAWL_ROTTER_ARMOR_BODY !== U ? BRAWL_ROTTER_ARMOR_BODY : 6,
            rotterSpit: typeof BRAWL_ROTTER_SPIT !== U ? BRAWL_ROTTER_SPIT : 6,
            rotterRotDmg: typeof BRAWL_ROTTER_ROT_DMG !== U ? BRAWL_ROTTER_ROT_DMG : 2,
            rotterRotRounds: typeof BRAWL_ROTTER_ROT_ROUNDS !== U ? BRAWL_ROTTER_ROT_ROUNDS : 3,
            rotterSwing: typeof BRAWL_ROTTER_SWING !== U ? BRAWL_ROTTER_SWING : 18,
            rotterWindupPct: typeof BRAWL_ROTTER_WINDUP_PCT !== U ? BRAWL_ROTTER_WINDUP_PCT : 50,
            marauderHp: typeof BRAWL_MARAUDER_HP !== U ? BRAWL_MARAUDER_HP : 66,
            marauderSt: typeof BRAWL_MARAUDER_ST !== U ? BRAWL_MARAUDER_ST : 50,
            marauderSword: typeof BRAWL_MARAUDER_SWORD !== U ? BRAWL_MARAUDER_SWORD : 12,
            marauderReadPct: typeof BRAWL_MARAUDER_READ_PCT !== U ? BRAWL_MARAUDER_READ_PCT : 85,
            marauderStanceAt: typeof BRAWL_MARAUDER_STANCE_AT !== U ? BRAWL_MARAUDER_STANCE_AT : 33,
            marauderStancePct: typeof BRAWL_MARAUDER_STANCE_PCT !== U ? BRAWL_MARAUDER_STANCE_PCT : 50,
            marauderStanceRounds: typeof BRAWL_MARAUDER_STANCE_ROUNDS !== U ? BRAWL_MARAUDER_STANCE_ROUNDS : 2,
            marauderFleeAt: typeof BRAWL_MARAUDER_FLEE_AT !== U ? BRAWL_MARAUDER_FLEE_AT : 18
        };
    },

    // A fresh fight. opts: { seed?, hero? — carried over from a series { hp, bandages, antidotes },
    // script? — forced enemy orders (tests): [{ act, strikes: [{ zone, dmg, heavy?, rot? }], block,
    // buff?, half? }] }. Стойкость, tactics and Гниль never carry over (BB-01 §5.4).
    start(enemyId, opts) {
        const o = opts || {}, p = this.params(), e = BRAWL_ENEMIES[enemyId];
        if (!e) throw new Error('Brawl: unknown enemy ' + enemyId);
        const c = o.hero || null;
        const s = {
            enemyId, phase: 'choose', round: 1, rng: (o.seed >>> 0) || 1,
            hero: {
                hp: c ? Math.min(c.hp, p.heroHp) : p.heroHp, hpMax: p.heroHp, st: p.heroSt, stMax: p.heroSt, a: 0, z: 0,
                bandages: c ? c.bandages : p.bandages, antidotes: c ? c.antidotes : p.antidotes, rallied: false,
                cd: { heavy: 0, unsettle: 0, cover: 0 }, poison: 0, broken: false, timeouts: 0
            },
            foe: {
                hp: p[e.hp], hpMax: p[e.hp], st: p[e.st], stMax: p[e.st], broken: false, buff: '', buffLeft: 0, half: '',
                lastBlock: '', stanceUsed: false, fleeTried: false, caught: false,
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

    // round_half_up for non-negative numbers (BB-01 §5.5).
    half(x) {
        return Math.floor(x + 0.5 + 1e-9);
    },

    attacks(act) {
        return !!(BRAWL_ACTIONS[act] && BRAWL_ACTIONS[act].attack);
    },

    // Can the hero choose this main action now? { ok, reason } — the reason is the button's second line.
    can(s, act) {
        const p = this.params(), h = s.hero;
        const ok = { ok: true, reason: '' }, no = (reason) => ({ ok: false, reason });
        if (s.phase !== 'choose') return no('бой окончен');
        const wait = (key) => s.round < h.cd[key] ? 'через ' + (h.cd[key] - s.round) : '';
        switch (act) {
            case 'strike': return ok;
            case 'heavy':
                if (wait('heavy')) return no(wait('heavy'));
                if (h.a < p.heavyA) return no('нужно ' + p.heavyA + ' A');
                if (h.st < p.heavySt) return no('нужно ' + p.heavySt + ' Ст.');
                return ok;
            case 'unsettle':
                if (wait('unsettle')) return no(wait('unsettle'));
                if (h.a < p.unsettleA || h.z < p.unsettleZ) return no('нужно ' + p.unsettleA + ' A + ' + p.unsettleZ + ' Z');
                return ok;
            case 'cover':
                if (wait('cover')) return no(wait('cover'));
                if (h.z < p.coverZ) return no('нужно ' + p.coverZ + ' Z');
                return ok;
            case 'rally':
                if (h.rallied) return no('раз за бой');
                if (h.z < p.rallyZ) return no('нужно ' + p.rallyZ + ' Z');
                return ok;
            case 'breathe': return h.st >= h.stMax ? no('Стойкость полна') : ok;
            case 'bandage':
                if (h.bandages <= 0) return no('бинтов нет');
                return h.hp >= h.hpMax ? no('HP полны') : ok;
            case 'antidote':
                if (h.antidotes <= 0) return no('нет');
                return h.poison ? ok : no('Гнили нет');
        }
        return no('нет такого');
    },

    // What a hero's blow does to this enemy if it is not blocked (armor, the Marauder's Стойка).
    strikeDmg(s, act, zone) {
        const p = this.params(), e = BRAWL_ENEMIES[s.enemyId];
        const raw = act === 'heavy' ? p.heavyDmg : p.weapon, armor = e.armor[zone] ? p[e.armor[zone]] : 0;
        return this.half(Math.max(0, raw - armor) * (s.foe.buff === 'stance' ? p.marauderStancePct / 100 : 1));
    },

    // What the hero sees of the enemy's fixed order: the pose and its tell, the buff, a broken
    // guard. act/half only when the habit shows them on the body (a wind-up, a swing, a retreat).
    visible(s) {
        const f = s.foe, pl = f.plan || {};
        return { pose: pl.pose || '', tell: pl.tell || '', act: pl.open ? pl.act : '', half: pl.open ? pl.half || '' : '',
            buff: f.buff, buffLeft: f.buffLeft, broken: f.broken };
    },

    // --- The enemy's order (fixed when the window opens; never reads the hero's current clicks) ---

    plan(s) {
        const f = s.foe, e = BRAWL_ENEMIES[s.enemyId];
        let pl;
        if (s.script && s.script.length) {
            const x = s.script.shift();
            if (x.buff) { f.buff = x.buff; f.buffLeft = x.buffLeft || 2; f.half = x.half || ''; }
            pl = Object.assign({ act: 'strike', strikes: [], block: '', pose: e.pose, tell: '', open: false }, x);
            pl.strikes = (x.strikes || []).map(k => Object.assign({}, k));
        } else if (e.ai === 'goblin') pl = this.planGoblin(s);
        else if (e.ai === 'rotter') pl = this.planRotter(s);
        else pl = this.planMarauder(s);
        if (f.broken && pl.block) {
            pl.block = '';
            pl.tell = (pl.tell ? pl.tell + ' · ' : '') + 'блок сорван — откроется весь';
        }
        f.plan = pl;
    },

    // Two knives: the first mostly low, the second into another zone. The guard hops: what he
    // covered last exchange stays open (goblinHopPct), otherwise any zone.
    planGoblin(s) {
        const p = this.params(), f = s.foe, e = BRAWL_ENEMIES.goblin;
        const k1 = this.pickW(s, e.knife1);
        const k2 = this.pick(s, BRAWL_ZONES.filter(z => z !== k1));
        const dmg = f.buff === 'fury' ? this.half(p.goblinKnife * (1 + p.goblinFuryPct / 100)) : p.goblinKnife;
        const hop = f.lastBlock && this.rand(s) * 100 < p.goblinHopPct;
        const block = this.pick(s, hop ? BRAWL_ZONES.filter(z => z !== f.lastBlock) : BRAWL_ZONES);
        return { act: 'strike', strikes: [{ zone: k1, dmg }, { zone: k2, dmg }], block, fury: true, pose: e.pose,
            tell: f.buff === 'fury' ? 'Азарт: ножи +' + p.goblinFuryPct + '%' : '', open: false };
    },

    // Slow: a spit (Гниль) with a random guard, or a wind-up — no blow, no guard, the pose tells
    // the half (high: head/arms, low: body/legs) of next exchange's swing.
    planRotter(s) {
        const p = this.params(), f = s.foe;
        if (f.buff === 'windup') {
            const high = f.half === 'high', half = f.half;
            const zone = this.pick(s, high ? ['head', 'arms'] : ['body', 'legs']);
            f.buff = ''; f.buffLeft = 0; f.half = '';
            return { act: 'swing', strikes: [{ zone, dmg: p.rotterSwing, heavy: true }], block: '', half,
                pose: high ? 'overhead' : 'crouch', open: true,
                tell: 'Размах ' + (high ? 'сверху — в голову или по рукам' : 'снизу — в корпус или по ногам') };
        }
        const last = s.history.length ? s.history[s.history.length - 1].foe.act : '';
        const chance = !last || last === 'swing' ? p.rotterWindupPct / 2 : p.rotterWindupPct;
        if (this.rand(s) * 100 < chance) {
            const high = this.rand(s) < 0.5;
            f.buff = 'windup'; f.buffLeft = 0; f.half = high ? 'high' : 'low';
            return { act: 'windup', strikes: [], block: '', half: f.half, pose: high ? 'overhead' : 'crouch', open: true,
                tell: 'Замах ' + (high ? 'вверх' : 'вниз') + ': сейчас не бьёт и не закрывается — следующим разменом Размах' };
        }
        return { act: 'spit', strikes: [{ zone: this.pick(s, BRAWL_ZONES), dmg: p.rotterSpit, rot: true }],
            block: this.pick(s, BRAWL_ZONES), pose: 'hunch', tell: '', open: false };
    },

    // Reads the hero: covers where the hero struck last exchange, strikes where the hero covered
    // least over the last three (marauderReadPct, otherwise at random). Стойка once at low HP;
    // at very low HP — one retreat: no blow, no guard; a blow to the legs stops him.
    planMarauder(s) {
        const p = this.params(), f = s.foe;
        if (!f.fleeTried && f.hp <= p.marauderFleeAt) {
            f.fleeTried = true;
            return { act: 'flee', strikes: [], block: '', pose: 'stagger', open: true, tell: 'Пятится к выходу — уйдёт с вашим мешком' };
        }
        if (!f.stanceUsed && f.hp <= p.marauderStanceAt) { f.stanceUsed = true; f.buff = 'stance'; f.buffLeft = p.marauderStanceRounds; }
        const hist = s.history.slice(-3), last = hist[hist.length - 1];
        const read = () => this.rand(s) * 100 < p.marauderReadPct;
        const block = last && last.hero.atk && read() ? last.hero.atk : this.pick(s, BRAWL_ZONES);
        /** @type {Record<string, number>} */
        const count = { head: 0, arms: 0, body: 0, legs: 0 };
        for (const x of hist) if (x.hero.block) count[x.hero.block]++;
        const least = Math.min(...BRAWL_ZONES.map(z => count[z]));
        const zone = hist.length && read() ? this.pick(s, BRAWL_ZONES.filter(z => count[z] === least)) : this.pick(s, BRAWL_ZONES);
        const stance = f.buff === 'stance';
        return { act: 'strike', strikes: [{ zone, dmg: p.marauderSword }], block, pose: stance ? 'crouch' : 'neutral', open: false,
            tell: stance ? 'Стойка: ваш урон ×' + (p.marauderStancePct / 100).toString().replace('.', ',') : '' };
    },

    // --- The exchange -------------------------------------------------------------------

    // Resolves the exchange. order: { act, atk, block } — or null: the window ran out (BB-01 §5.2:
    // no blow, the body covered, no tactics, no regen; the second timeout in a row — a retreat).
    // Returns events for the view, in the order they happen.
    resolve(s, order) {
        if (s.phase !== 'choose') return [];
        const p = this.params(), h = s.hero, f = s.foe, e = BRAWL_ENEMIES[s.enemyId], pl = f.plan, ev = [];
        const timeout = !order;
        let o = timeout ? { act: 'none', atk: '', block: 'body' } : { act: order.act || 'strike', atk: order.atk || '', block: order.block || '' };
        // 1. An impossible order is replaced by the free defence; nothing unavailable is spent.
        if (!timeout && (!this.can(s, o.act).ok || (this.attacks(o.act) && !BRAWL_ZONES.includes(o.atk)))) {
            ev.push({ type: 'invalid', act: o.act });
            o = { act: 'none', atk: '', block: o.block || 'body' };
        }
        if (!this.attacks(o.act)) o.atk = '';
        if (timeout) { h.timeouts++; ev.push({ type: 'timeout', n: h.timeouts }); } else h.timeouts = 0;
        const retreat = timeout && h.timeouts >= 2;
        const heroGuard = h.broken || !BRAWL_ZONES.includes(o.block) ? '' : o.block;
        const foeGuard = f.broken ? '' : pl.block;

        // 2. Costs, once; preparation: healing, the cure, a cover — before the blows.
        let spent = 0, heroIn = 1;
        const heal = (n) => { const was = h.hp; h.hp = Math.min(h.hpMax, h.hp + n); return h.hp - was; };
        switch (o.act) {
            case 'heavy': h.a -= p.heavyA; h.st -= p.heavySt; spent += p.heavySt; h.cd.heavy = s.round + p.techCd; break;
            case 'unsettle': h.a -= p.unsettleA; h.z -= p.unsettleZ; h.cd.unsettle = s.round + p.techCd; break;
            case 'cover': h.z -= p.coverZ; heroIn = p.coverPct / 100; h.cd.cover = s.round + p.techCd; ev.push({ type: 'cover' }); break;
            case 'rally': {
                h.z -= p.rallyZ; h.rallied = true;
                const st0 = h.st, hp = heal(p.rallyHp);
                h.st = Math.min(h.stMax, h.st + p.rallySt);
                ev.push({ type: 'rally', hp, st: h.st - st0 });
                break;
            }
            case 'bandage': h.bandages--; ev.push({ type: 'bandage', hp: heal(p.bandageHp) }); break;
            case 'antidote': h.antidotes--; h.poison = 0; ev.push({ type: 'antidote' }); break;
        }
        const foeIn = f.buff === 'stance' ? p.marauderStancePct / 100 : 1;

        // 3. Both blows on one snapshot.
        let toFoe = 0, foeStLoss = 0, heroLanded = false;
        if (o.atk) {
            const heavy = o.act === 'heavy';
            if (foeGuard === o.atk) {
                const st = heavy ? p.heavyBlockSt : p.blockSt;
                foeStLoss += st;
                ev.push({ type: 'heroStrike', act: o.act, zone: o.atk, blocked: true, dmg: 0, st, heavy });
            } else {
                const raw = heavy ? p.heavyDmg : p.weapon, armor = e.armor[o.atk] ? p[e.armor[o.atk]] : 0;
                const dmg = this.half(Math.max(0, raw - armor) * foeIn);
                toFoe += dmg;
                foeStLoss += dmg;
                heroLanded = true;
                ev.push({ type: 'heroStrike', act: o.act, zone: o.atk, blocked: false, dmg, armor, halved: foeIn < 1, heavy });
            }
        } else ev.push({ type: 'heroIdle', act: o.act });
        let toHero = 0, heroStLoss = 0, heroBlocks = 0, landed = 0, rot = false;
        /** @type {string[]} */
        const foeLanded = [];
        for (const k of pl.strikes) {
            if (heroGuard === k.zone) {
                const st = k.heavy ? p.heavyBlockSt : p.blockSt;
                heroBlocks++;
                heroStLoss += st;
                ev.push({ type: 'foeStrike', zone: k.zone, blocked: true, dmg: 0, st, heavy: !!k.heavy });
            } else {
                const dmg = this.half(k.dmg * heroIn);
                toHero += dmg;
                heroStLoss += dmg;
                landed++;
                foeLanded.push(k.zone);
                if (k.rot) rot = true;
                ev.push({ type: 'foeStrike', zone: k.zone, blocked: false, dmg, halved: heroIn < 1, heavy: !!k.heavy, rot: !!k.rot });
            }
        }
        if (!pl.strikes.length) ev.push({ type: 'foeIdle', act: pl.act });

        // 4. At the same time: HP and Стойкость; then the effects of this exchange.
        h.hp -= toHero;
        f.hp -= toFoe;
        s.taken += toHero;
        s.dealt += toFoe;
        h.st = Math.max(0, h.st - heroStLoss);
        f.st = Math.max(0, f.st - foeStLoss);
        if (o.act === 'unsettle' && heroLanded && f.buff) {
            ev.push({ type: 'unsettled', buff: f.buff });
            f.buff = ''; f.buffLeft = 0; f.half = '';
        }
        if (rot) { h.poison = p.rotterRotRounds; ev.push({ type: 'rot', rounds: p.rotterRotRounds }); }
        if (h.poison > 0) {
            h.hp -= p.rotterRotDmg;
            s.taken += p.rotterRotDmg;
            h.poison--;
            ev.push({ type: 'poison', dmg: p.rotterRotDmg, left: h.poison });
        }
        if (f.buff && f.buff !== 'windup' && --f.buffLeft <= 0) { f.buff = ''; f.buffLeft = 0; }
        if (pl.fury && pl.strikes.length > 1 && landed === pl.strikes.length) {
            f.buff = 'fury';
            f.buffLeft = p.goblinFuryRounds;
            ev.push({ type: 'fury' });
        }
        const caught = pl.act === 'flee' && heroLanded && o.atk === 'legs';
        if (caught) { f.caught = true; ev.push({ type: 'caught' }); }
        s.history.push({
            round: s.round, timeout,
            hero: { act: o.act, atk: o.atk, block: heroGuard, landed: heroLanded },
            foe: { act: pl.act, atk: pl.strikes.map(k => k.zone), landed: foeLanded, block: foeGuard }
        });

        // 5. The outcome: a mutual knockout is a loss without reward in PvE (BB-01 §5.5 p.6).
        const heroDead = h.hp <= 0, foeDead = f.hp <= 0;
        h.hp = Math.max(0, h.hp);
        f.hp = Math.max(0, f.hp);
        if (heroDead && foeDead) { s.phase = 'lost'; s.mutual = true; }
        else if (heroDead) s.phase = 'lost';
        else if (foeDead) s.phase = 'won';
        else if (pl.act === 'flee' && !caught) s.phase = 'fled';
        else if (retreat) s.phase = 'retreated';
        else if (s.round >= p.roundLimit) { s.phase = 'retreated'; s.limit = true; }
        if (s.phase !== 'choose') { ev.push({ type: 'end', phase: s.phase, mutual: s.mutual, limit: s.limit }); return ev; }

        // 6. Tactics (a manual plain action only: not for techniques, not on a timeout), Стойкость,
        // the next order.
        const plain = !timeout && o.act !== 'none' && !BRAWL_ACTIONS[o.act].tech;
        if (plain && o.act === 'strike' && heroLanded && h.a < p.tacticMax) { h.a++; ev.push({ type: 'tactic', which: 'A' }); }
        if (plain && heroBlocks > 0 && h.z < p.tacticMax) { h.z++; ev.push({ type: 'tactic', which: 'Z' }); }
        const gain = o.act === 'breathe' ? p.breatheSt : !timeout && heroStLoss + spent === 0 ? p.regenSt : 0;
        this.stamina(h, gain, p, ev, 'hero');
        this.stamina(f, foeStLoss === 0 ? p.regenSt : 0, p, ev, 'foe');
        f.lastBlock = foeGuard;
        s.round++;
        this.plan(s);
        return ev;
    },

    // Стойкость at the end of an exchange: the regen, then the break (BB-01 §5.5): at 0 the guard
    // is off for the next exchange; after that one exchange Стойкость is at least breakFloor.
    stamina(x, gain, p, ev, who) {
        const was = x.broken;
        x.st = Math.min(x.stMax, x.st + gain);
        if (was) { x.broken = false; x.st = Math.max(x.st, p.breakFloor); }
        else if (x.st <= 0) { x.st = 0; x.broken = true; ev.push({ type: 'broken', who }); }
    }
};
