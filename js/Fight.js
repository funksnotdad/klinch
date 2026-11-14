// Fight.js — the rules of the «Дистанция» fight (M18, replaces the M01–M02 duel; pitch —
// .studioigor/research/combat-v2-pitch.md). Pure logic, no 3D: the state is plain data (cloned
// for undo and for previews), the view plays the events.
//
// The turn: the enemy's intent is on show (what, how much, where it reaches); the hero spends 2
// Дыхание — every action applies at once and can be undone until «Конец хода»; then the enemy
// carries the intent out at the distance the hero left it at, and picks the next one.
// Distance s.d: 1 — Клинч, 2 — Рядом, 3 — Далеко. Phases: 'hero' — the hero's turn; 'won' |
// 'lost' | 'retreated' (resume() goes on) | 'fled' (the Marauder ran with the bag) — over.
// Preview = the same enemyAct() run on a copy of the state: red cells cannot lie (research M18).
// Numbers — Fight.params() (Constants.js FIGHT_*, or Fight.tuning from the gym's panel); tables —
// FightData.js.

/** @satisfies {Record<string, any>} */
const Fight = {
    /** @type {Record<string, any> | null} the gym's live tuning; null — Constants.js */
    tuning: null,

    // All fight numbers with the pitch's defaults (tests run without Constants.js too).
    params() {
        if (this.tuning) return this.tuning;
        const U = 'undefined';
        return {
            heroHp: typeof FIGHT_HERO_HP !== U ? FIGHT_HERO_HP : 20,
            breath: typeof FIGHT_BREATH !== U ? FIGHT_BREATH : 2,
            startDist: typeof FIGHT_START_DIST !== U ? FIGHT_START_DIST : 3,
            swordDmg: typeof FIGHT_SWORD_DMG !== U ? FIGHT_SWORD_DMG : 2,
            hiltDmg: typeof FIGHT_HILT_DMG !== U ? FIGHT_HILT_DMG : 1,
            counterDmg: typeof FIGHT_COUNTER_DMG !== U ? FIGHT_COUNTER_DMG : 3,
            lampDmg: typeof FIGHT_LAMP_DMG !== U ? FIGHT_LAMP_DMG : 3,
            potions: typeof FIGHT_POTIONS !== U ? FIGHT_POTIONS : 2,
            potionTickHp: typeof FIGHT_POTION_TICK_HP !== U ? FIGHT_POTION_TICK_HP : 2,
            potionTicks: typeof FIGHT_POTION_TICKS !== U ? FIGHT_POTION_TICKS : 3,
            goblinHp: typeof FIGHT_GOBLIN_HP !== U ? FIGHT_GOBLIN_HP : 8,
            goblinDash: typeof FIGHT_GOBLIN_DASH !== U ? FIGHT_GOBLIN_DASH : 3,
            goblinThrow: typeof FIGHT_GOBLIN_THROW !== U ? FIGHT_GOBLIN_THROW : 2,
            goblinStep: typeof FIGHT_GOBLIN_STEP !== U ? FIGHT_GOBLIN_STEP : 2,
            goblinCut: typeof FIGHT_GOBLIN_CUT !== U ? FIGHT_GOBLIN_CUT : 3,
            goblinCutHop: typeof FIGHT_GOBLIN_CUT_HOP !== U ? FIGHT_GOBLIN_CUT_HOP : 1,
            goblinChase: typeof FIGHT_GOBLIN_CHASE !== U ? FIGHT_GOBLIN_CHASE : 2,
            rotterHp: typeof FIGHT_ROTTER_HP !== U ? FIGHT_ROTTER_HP : 12,
            rotterSword: typeof FIGHT_ROTTER_SWORD !== U ? FIGHT_ROTTER_SWORD : 1,
            rotterHilt: typeof FIGHT_ROTTER_HILT !== U ? FIGHT_ROTTER_HILT : 3,
            rotterSpit: typeof FIGHT_ROTTER_SPIT !== U ? FIGHT_ROTTER_SPIT : 2,
            rotterSwing: typeof FIGHT_ROTTER_SWING !== U ? FIGHT_ROTTER_SWING : 5,
            rotterBite: typeof FIGHT_ROTTER_BITE !== U ? FIGHT_ROTTER_BITE : 2,
            rotterRot: typeof FIGHT_ROTTER_ROT !== U ? FIGHT_ROTTER_ROT : 1,
            marauderHp: typeof FIGHT_MARAUDER_HP !== U ? FIGHT_MARAUDER_HP : 10,
            marauderStrike: typeof FIGHT_MARAUDER_STRIKE !== U ? FIGHT_MARAUDER_STRIKE : 3,
            marauderLunge: typeof FIGHT_MARAUDER_LUNGE !== U ? FIGHT_MARAUDER_LUNGE : 3,
            marauderHilt: typeof FIGHT_MARAUDER_HILT !== U ? FIGHT_MARAUDER_HILT : 2,
            marauderShove: typeof FIGHT_MARAUDER_SHOVE !== U ? FIGHT_MARAUDER_SHOVE : 1,
            marauderRiposte: typeof FIGHT_MARAUDER_RIPOSTE !== U ? FIGHT_MARAUDER_RIPOSTE : 3,
            marauderFleeAt: typeof FIGHT_MARAUDER_FLEE_AT !== U ? FIGHT_MARAUDER_FLEE_AT : 5
        };
    },

    // A fresh fight. opts: { seed?, dist? — the starting distance, lamp? — the room has the lamp on
    // a chain, hero? — carried over { hp, rot, potions, courses }, script? — forced intents (tests) }.
    start(enemyId, opts) {
        const o = opts || {}, p = this.params(), e = FIGHT_ENEMIES[enemyId];
        if (!e) throw new Error('Fight: unknown enemy ' + enemyId);
        const c = o.hero || null;
        const s = {
            enemyId, phase: 'hero', turn: 1, d: o.dist || p.startDist, rng: (o.seed >>> 0) || 1,
            hero: {
                hp: c ? c.hp : p.heroHp, hpMax: p.heroHp, rot: c ? c.rot || 0 : 0, breath: p.breath,
                potions: c ? c.potions : p.potions, courses: c ? (c.courses || []).slice() : [], drank: false
            },
            foe: { hp: p[e.hp], hpMax: p[e.hp], intent: '', next: '', last: [], flee: '', grabbed: false, held: false, stunned: false },
            counter: false, lamp: o.lamp ? 'hang' : 'none', taken: 0, dealt: 0,
            script: o.script ? o.script.slice() : null,
            /** @type {string[]} */
            log: [],
            /** @type {string[]} */
            undo: []
        };
        this.pickIntent(s);
        return s;
    },

    enemy(s) { return FIGHT_ENEMIES[s.enemyId]; },
    intent(s) { return FIGHT_INTENTS[s.foe.intent]; },
    heroMax(s) { return Math.max(1, s.hero.hpMax - s.hero.rot); },

    // Is the enemy guarding during this turn (a stance not broken by Захват or the lamp)?
    guarding(s) {
        const it = this.intent(s);
        return !!(it && it.stance && !s.foe.held && !s.foe.stunned);
    },

    // What the hero's Удар deals right now (before Стойка): sword at «Рядом», hilt in «Клинч».
    strikeDmg(s) {
        const p = this.params(), e = this.enemy(s);
        const base = s.d === 2 ? p[e.sword] : s.d === 1 ? p[e.hilt] : 0;
        return base * (s.foe.grabbed ? 2 : 1);
    },

    // --- Choosing the intent -------------------------------------------------------------

    rand(s) {
        // mulberry32 on the state: a clone continues the same sequence.
        let t = (s.rng = (s.rng + 0x6D2B79F5) >>> 0);
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },

    pickIntent(s) {
        const f = s.foe, e = this.enemy(s), p = this.params();
        let id = '';
        if (s.script && s.script.length) id = s.script.shift();
        else if (f.next) id = f.next;
        else if (e.fleeAt && f.flee === '' && f.hp <= p[e.fleeAt]) id = 'm_flee';
        else {
            // Weighted by distance; never the same intent three times in a row (if there is another).
            const table = e.ai[s.d] || e.ai[2];
            const ids = Object.keys(table);
            const tired = f.last.length >= 2 && f.last[0] === f.last[1] ? f.last[1] : '';
            let w = ids.map(k => (k === tired && ids.length > 1 ? 0 : table[k]));
            let sum = w.reduce((a, b) => a + b, 0);
            let r = this.rand(s) * sum;
            id = ids[ids.length - 1];
            for (let k = 0; k < ids.length; k++) { r -= w[k]; if (r < 0) { id = ids[k]; break; } }
        }
        f.next = '';
        f.intent = id;
        f.last = f.last.concat([id]).slice(-2);
    },

    // --- The hero's actions --------------------------------------------------------------

    no(reason) { return { ok: false, reason }; },

    // Can the hero do this now? { ok, reason }.
    can(s, act) {
        if (s.phase !== 'hero') return this.no('бой окончен');
        const a = FIGHT_ACTIONS[act], h = s.hero, f = s.foe, e = this.enemy(s), p = this.params();
        if (!a) return this.no('нет такого действия');
        if (act === 'potion') {
            if (h.potions <= 0) return this.no('нет зелий');
            if (h.drank) return this.no('одно за ход');
            if (h.hp >= this.heroMax(s)) return this.no('HP полны');
            return { ok: true, reason: '' };
        }
        if (s.counter) return this.no('Встречный — на весь ход');
        if (act === 'counter' && h.breath < p.breath) return this.no('только с начала хода');
        if (a.cost > h.breath) return this.no('нет Дыхания');
        switch (act) {
            case 'forward': return s.d === 1 ? this.no('уже вплотную') : { ok: true, reason: '' };
            case 'strike': return s.d === 3 ? this.no('далеко — не достать') : { ok: true, reason: '' };
            case 'push':
                if (s.d === 3) return this.no('и так далеко');
                if (e.heavy) return this.no('тяжёлый — не сдвинуть');
                return { ok: true, reason: '' };
            case 'grab':
                if (s.d !== 1) return this.no('только в Клинче');
                if (e.heavy) return this.no('тяжёлый — не удержать');
                if (f.held) return this.no('уже держите');
                return { ok: true, reason: '' };
            case 'lamp':
                if (s.lamp === 'none') return this.no('лампы нет');
                if (s.lamp !== 'hang') return this.no('лампа уже упала');
                if (s.d !== 3) return this.no('висит над «Далеко»');
                return { ok: true, reason: '' };
            default: return { ok: true, reason: '' };
        }
    },

    // A copy of the state without its undo stack (for undo and previews).
    snap(s) {
        const u = s.undo;
        s.undo = [];
        const j = JSON.stringify(s);
        s.undo = u;
        return j;
    },

    clone(s) { return JSON.parse(this.snap(s)); },

    // Do an action: applies at once, returns events. Undoable until «Конец хода», except the
    // lamp (it fell), a kill and a death.
    act(s, act) {
        const c = this.can(s, act);
        if (!c.ok) return [{ type: 'rejected', act, reason: c.reason }];
        const p = this.params(), h = s.hero, f = s.foe, ev = [];
        s.undo.push(this.snap(s));
        h.breath -= FIGHT_ACTIONS[act].cost;
        switch (act) {
            case 'forward':
                ev.push({ type: 'move', by: 'hero', from: s.d, to: s.d - 1 });
                s.d--;
                break;
            case 'back':
                if (s.d === 3) { s.phase = 'retreated'; ev.push({ type: 'retreat' }); break; }
                ev.push({ type: 'move', by: 'hero', from: s.d, to: s.d + 1 });
                s.d++;
                break;
            case 'push':
                ev.push({ type: 'move', by: 'push', from: s.d, to: s.d + 1 });
                s.d++;
                break;
            case 'strike':
                if (this.guarding(s)) {
                    f.grabbed = false;
                    ev.push({ type: 'parry', dmg: p.marauderRiposte });
                    this.hurtHero(s, p.marauderRiposte, ev);
                    break;
                }
                {
                    const dmg = this.strikeDmg(s), doubled = f.grabbed;
                    f.grabbed = false;
                    ev.push({ type: 'strike', weapon: s.d === 2 ? 'sword' : 'hilt', dmg, doubled });
                    this.hurtFoe(s, dmg, ev);
                }
                break;
            case 'counter':
                s.counter = true;
                ev.push({ type: 'counterReady' });
                break;
            case 'grab':
                f.held = true;
                f.grabbed = true;
                ev.push({ type: 'grab' });
                break;
            case 'lamp':
                s.lamp = 'down';
                f.stunned = true;
                ev.push({ type: 'lamp', dmg: p.lampDmg });
                this.hurtFoe(s, p.lampDmg, ev);
                s.undo = [];
                break;
            case 'potion': {
                h.potions--;
                h.drank = true;
                if (p.potionTicks > 1) h.courses.push(p.potionTicks - 1);
                ev.push({ type: 'potion', hp: this.heal(s, p.potionTickHp) });
                break;
            }
        }
        if (s.phase === 'won' || s.phase === 'lost') s.undo = [];
        return ev;
    },

    // Back to the state before the last action of this turn.
    undo(s) {
        if (!s.undo.length || s.phase === 'won' || s.phase === 'lost') return false;
        const stack = s.undo, prev = JSON.parse(stack.pop());
        for (const k of Object.keys(s)) delete s[k];
        Object.assign(s, prev);
        s.undo = stack;
        return true;
    },

    heal(s, n) {
        const got = Math.max(0, Math.min(n, this.heroMax(s) - s.hero.hp));
        s.hero.hp += got;
        return got;
    },

    hurtHero(s, n, ev) {
        if (n <= 0) return;
        s.hero.hp = Math.max(0, s.hero.hp - n);
        s.taken += n;
        if (s.hero.hp <= 0 && s.phase === 'hero') { s.phase = 'lost'; ev.push({ type: 'death' }); }
    },

    hurtFoe(s, n, ev) {
        if (n <= 0) return;
        s.foe.hp = Math.max(0, s.foe.hp - n);
        s.dealt += n;
        if (s.foe.hp <= 0 && s.phase === 'hero') { s.phase = 'won'; ev.push({ type: 'victory', clean: s.taken === 0 }); }
    },

    // --- The enemy's turn ------------------------------------------------------------------

    // «Конец хода»: the enemy carries out its intent, picks the next one, a new hero turn begins.
    endTurn(s) {
        if (s.phase !== 'hero') return [];
        s.undo = [];
        const ev = [];
        this.enemyAct(s, ev);
        if (s.phase !== 'hero') return ev;
        s.turn++;
        this.pickIntent(s);
        this.startTurn(s, ev);
        return ev;
    },

    // The intent at the current distance. Deterministic (no dice): previews run it on a copy.
    enemyAct(s, ev) {
        const p = this.params(), f = s.foe, it = this.intent(s), e = this.enemy(s);
        let cancelled = false;
        if (f.held) { ev.push({ type: 'held' }); cancelled = true; }
        else if (f.stunned) { ev.push({ type: 'stunned' }); cancelled = true; }
        if (!cancelled && it.move > 0) {
            const steps = Math.min(it.move, s.d - 1);
            if (steps > 0) {
                const to = s.d - steps;
                if (s.counter && to <= 2) {
                    if (it.stance) {
                        // Встречный into a guarded approach: parried and answered; he comes on.
                        ev.push({ type: 'parry', dmg: p.marauderRiposte, counter: true });
                        this.hurtHero(s, p.marauderRiposte, ev);
                        ev.push({ type: 'move', by: 'foe', from: s.d, to });
                        s.d = to;
                    } else {
                        // Встречный: the hero strikes first, the attack is broken, he stops at «Рядом».
                        if (s.d !== 2) ev.push({ type: 'move', by: 'foe', from: s.d, to: 2 });
                        s.d = 2;
                        ev.push({ type: 'counter', dmg: p[e.counter] });
                        this.hurtFoe(s, p[e.counter], ev);
                        cancelled = true;
                    }
                } else {
                    ev.push({ type: 'move', by: 'foe', from: s.d, to });
                    s.d = to;
                }
            }
        } else if (!cancelled && it.move < 0) {
            const to = Math.min(3, s.d - it.move);
            if (to !== s.d) { ev.push({ type: 'move', by: 'foe', from: s.d, to }); s.d = to; }
        }
        if (s.phase !== 'hero') return;
        if (cancelled) {
            if (it.escape) f.next = 'm_escape';      // the lamp only delays the run
        } else {
            if (it.flee) { f.flee = 'running'; f.next = 'm_escape'; }
            if (it.escape) {
                if (s.d >= 2) { s.phase = 'fled'; ev.push({ type: 'fled' }); }
                else { f.flee = 'cornered'; ev.push({ type: 'caught' }); }
            }
            if (it.next) f.next = it.next;
            if (it.dmg) {
                if (it.reach.includes(s.d)) {
                    const dmg = p[it.dmg];
                    ev.push({ type: 'attack', intent: f.intent, dmg });
                    this.hurtHero(s, dmg, ev);
                    if (it.rot && s.phase === 'hero') {
                        s.hero.rot += p[it.rot];
                        s.hero.hp = Math.min(s.hero.hp, this.heroMax(s));
                        ev.push({ type: 'rot', n: p[it.rot] });
                    }
                } else {
                    ev.push({ type: 'miss', intent: f.intent });
                }
            }
            if (s.phase === 'hero' && it.after) {
                const to = Math.max(1, Math.min(3, s.d + Math.abs(it.after)));
                if (to !== s.d) { ev.push({ type: 'move', by: it.after > 0 ? 'shove' : 'foe', from: s.d, to }); s.d = to; }
            }
        }
        f.held = false;
        f.stunned = false;
        s.counter = false;
    },

    // A new hero turn: Дыхание back, the potion's next portions.
    startTurn(s, ev) {
        const p = this.params(), h = s.hero;
        h.breath = p.breath;
        h.drank = false;
        s.counter = false;
        let healed = 0;
        for (let k = 0; k < h.courses.length; k++) { healed += this.heal(s, p.potionTickHp); h.courses[k]--; }
        h.courses = h.courses.filter(n => n > 0);
        if (healed) ev.push({ type: 'potionTick', hp: healed });
    },

    // Back into the room after a retreat: the same enemy, «Далеко», a fresh look at you.
    resume(s) {
        if (s.phase !== 'retreated') return [];
        s.phase = 'hero';
        s.d = this.params().startDist;
        s.foe.held = false;
        s.foe.stunned = false;
        s.turn++;
        this.pickIntent(s);
        const ev = [];
        this.startTurn(s, ev);
        return ev;
    },

    // --- Previews -----------------------------------------------------------------------------

    // For every distance the turn could end at: what the enemy's intent does to the hero
    // (hp, rot), to itself (foe — a Встречный) and the notable events. Index 1..3.
    preview(s) {
        const out = [null];
        for (let d = 1; d <= 3; d++) {
            const c = this.clone(s), ev = [];
            c.d = d;
            this.enemyAct(c, ev);
            out.push({ hp: s.hero.hp - c.hero.hp, rot: c.hero.rot - s.hero.rot, foe: s.foe.hp - c.foe.hp,
                end: c.d, phase: c.phase, ev: ev.map(x => x.type) });
        }
        return out;
    },

    // An action on a copy, then the enemy's turn at the distance it leaves: { ok, reason, act — the
    // action's events, d — the distance after it, turn — the enemy's events if the turn ended then }.
    previewAct(s, act) {
        const c = this.clone(s), ev = this.act(c, act);
        if (ev.length && ev[0].type === 'rejected') return { ok: false, reason: ev[0].reason };
        const r = { ok: true, reason: '', act: ev, d: c.d, phase: c.phase, foeHp: s.foe.hp - c.foe.hp,
            heroHp: s.hero.hp - c.hero.hp, breath: c.hero.breath, turn: null };
        if (c.phase === 'hero') {
            const h0 = c.hero.hp, f0 = c.foe.hp, tev = [];
            this.enemyAct(c, tev);
            r.turn = { hp: h0 - c.hero.hp, foe: f0 - c.foe.hp, phase: c.phase, end: c.d, ev: tev.map(x => x.type) };
        }
        return r;
    }
};
