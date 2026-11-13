// Duel.js — the rules of the «Клинч» duel (GDD v0.4 §5), pure JS: no Babylon, no DOM, no clock.
// The state is a plain object; every command returns events for the view. Randomness is seeded:
// the hidden attack of turn N is rolled from (seed, N) when the turn starts — BEFORE the pose
// is shown — and is never re-rolled by inspecting, hovering or previewing (§5.1).
// Numbers — Duel.params() (Constants.js DUEL_*, or Duel.tuning from the gym's panel);
// tables — DuelData.js.
//
// Response: { kind: 'block', sector: 'top' | 'left' | 'right' } | { kind: 'dodge' } | { kind: 'shove' }.
// Phases: 'choose' — a normal turn; 'opportunity' — the enemy is off balance (§5.5);
// 'won' | 'lost' — the duel is over.

/** @satisfies {Record<string, any>} */
const Duel = {
    /** @type {Record<string, any> | null} the gym's live tuning; null — Constants.js */
    tuning: null,

    // All duel numbers with GDD defaults (Constants.js may be older than the code, tests run without it).
    params() {
        if (this.tuning) return this.tuning;
        const U = 'undefined';
        return {
            heroHp: typeof DUEL_HERO_HP !== U ? DUEL_HERO_HP : 100,
            heroPosture: typeof DUEL_HERO_POSTURE !== U ? DUEL_HERO_POSTURE : 50,
            charges: typeof DUEL_CHARGES !== U ? DUEL_CHARGES : 3,
            swordHp: typeof DUEL_SWORD_HP !== U ? DUEL_SWORD_HP : 12,
            swordPosture: typeof DUEL_SWORD_POSTURE !== U ? DUEL_SWORD_POSTURE : 4,
            shoveCost: typeof DUEL_SHOVE_COST !== U ? DUEL_SHOVE_COST : 10,
            regenHero: typeof DUEL_REGEN_HERO !== U ? DUEL_REGEN_HERO : 6,
            regenEnemy: typeof DUEL_REGEN_ENEMY !== U ? DUEL_REGEN_ENEMY : 4,
            staggerRecover: typeof DUEL_STAGGER_RECOVER !== U ? DUEL_STAGGER_RECOVER : 20,
            finisherMult: typeof DUEL_FINISHER_MULT !== U ? DUEL_FINISHER_MULT : 2.5,
            opportunityPosture: typeof DUEL_OPPORTUNITY_POSTURE !== U ? DUEL_OPPORTUNITY_POSTURE : 0.4,
            decisionSec: typeof DUEL_DECISION_SEC !== U ? DUEL_DECISION_SEC : 15,
            exactShadow: typeof DUEL_EXACT_SHADOW !== U ? DUEL_EXACT_SHADOW : 1,
            inspectCharge: typeof DUEL_INSPECT_CHARGE !== U ? DUEL_INSPECT_CHARGE : 1,
            inspectNoStrike: typeof DUEL_INSPECT_CANCELS_STRIKE !== U ? DUEL_INSPECT_CANCELS_STRIKE : 1,
            goblinHp: typeof DUEL_GOBLIN_HP !== U ? DUEL_GOBLIN_HP : 60,
            goblinPosture: typeof DUEL_GOBLIN_POSTURE !== U ? DUEL_GOBLIN_POSTURE : 40,
            goblinDmg: typeof DUEL_GOBLIN_DMG !== U ? DUEL_GOBLIN_DMG : 12,
            rotterHp: typeof DUEL_ROTTER_HP !== U ? DUEL_ROTTER_HP : 32,
            rotterPosture: typeof DUEL_ROTTER_POSTURE !== U ? DUEL_ROTTER_POSTURE : 24,
            rotterDmg: typeof DUEL_ROTTER_DMG !== U ? DUEL_ROTTER_DMG : 8
        };
    },

    // A fresh duel. opts: { seed?, script?: attackId[] — forced hidden attacks for normal
    // turns (tests, the control duel), hero?: { hp, posture } — carried over (a gauntlet) }.
    start(enemyId, opts) {
        const o = opts || {}, p = this.params();
        if (!DUEL_ENEMIES[enemyId]) throw new Error('Duel: unknown enemy ' + enemyId);
        const hp = p[enemyId + 'Hp'], posture = p[enemyId + 'Posture'];
        const s = {
            enemyId,
            seed: (o.seed >>> 0) || 1,
            turn: 0,
            phase: 'choose',
            hero: {
                hp: o.hero ? o.hero.hp : p.heroHp, hpMax: p.heroHp,
                posture: o.hero ? o.hero.posture : p.heroPosture, postureMax: p.heroPosture,
                charges: p.charges
            },
            enemy: { hp, hpMax: hp, posture, postureMax: posture, dmg: p[enemyId + 'Dmg'] },
            poseIndex: -1,
            /** @type {string | null} */
            poseId: null,
            /** @type {string[]} the two attacks the pose hides: [a, b] */
            pair: [],
            /** @type {string | null} */
            intent: null,
            exact: false,
            revealed: false,
            action: 'strike',
            /** @type {string[] | null} */
            script: o.script ? o.script.slice() : null,
            /** @type {string[]} */
            history: [],
            /** @type {string[]} */
            log: []
        };
        this.nextTurn(s);
        return s;
    },

    // §5.1: the next pose of the cycle and its hidden attack. An opportunity turn has neither.
    nextTurn(s) {
        s.turn++;
        s.revealed = false;
        s.action = 'strike';
        s.exact = false;
        if (s.phase === 'opportunity') { s.poseId = null; s.pair = []; s.intent = null; return; }
        const e = DUEL_ENEMIES[s.enemyId];
        s.poseIndex = (s.poseIndex + 1) % e.cycle.length;
        const entry = e.cycle[s.poseIndex];
        s.poseId = entry.pose;
        s.pair = [entry.a, entry.b];
        if (s.turn === 1 && e.tutorialFirst) {
            s.intent = e.tutorialFirst;
            s.exact = true;
        } else if (s.script && s.script.length) {
            s.intent = s.script.shift();
        } else {
            s.intent = this.rand(s.seed, s.turn) < 0.5 ? entry.a : entry.b;
        }
    },

    // Deterministic 0..1 from (seed, turn): the same duel replays the same hidden attacks.
    rand(seed, turn) {
        let a = (Math.imul(seed ^ 0x9e3779b9, 0x85ebca6b) + Math.imul(turn + 1, 0xc2b2ae35)) >>> 0;
        a = (a + 0x6D2B79F5) >>> 0;
        let t = Math.imul(a ^ (a >>> 15), a | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },

    // What the shadows show: by default (PT-02) only the attack the enemy really prepares; with
    // exactShadow = 0 — both attacks of the pose at 50/50 until the tutorial turn or «Присмотреться».
    variants(s) {
        if (!s.poseId) return [];
        if (this.params().exactShadow) return [{ attackId: s.intent, chance: 1 }];
        if (s.exact || s.revealed) {
            return s.pair.map(id => ({ attackId: id, chance: id === s.intent ? 1 : 0 }));
        }
        return s.pair.map(id => ({ attackId: id, chance: 0.5 }));
    },

    // Can this response be confirmed now? { ok, reason }. 'none' — only the decision timer sends it.
    canRespond(s, r) {
        if (!r) return { ok: false, reason: 'нет ответа' };
        if (r.kind === 'none') return { ok: true, reason: '' };
        if (r.kind === 'dodge' && s.hero.charges <= 0) return { ok: false, reason: 'нет зарядов уклона' };
        if (r.kind === 'shove' && s.hero.posture <= this.params().shoveCost) return { ok: false, reason: 'Стойкость не выше ' + this.params().shoveCost };
        if (r.kind === 'block' && !['top', 'left', 'right'].includes(r.sector)) return { ok: false, reason: 'нет сектора' };
        if (!['block', 'dodge', 'shove', 'none'].includes(r.kind)) return { ok: false, reason: 'неизвестный ответ' };
        return { ok: true, reason: '' };
    },

    // One attack against one response, no state change (cards, previews, tests). Response
    // costs (a charge, Shove's Posture) are reported separately in `cost`.
    outcome(s, attackId, r) {
        const atk = DUEL_ATTACKS[attackId], p = this.params();
        const row = DUEL_MATRIX[atk.type];
        let cell;
        if (r.kind === 'block') cell = (atk.type !== 'chop' || atk.sector === r.sector) ? row.blockOk : row.blockBad;
        else cell = row[r.kind];
        const hp = Math.floor(s.enemy.dmg * cell.hp + 0.5);
        return {
            heroHp: hp,
            heroPosture: hp + (cell.heroExtra || 0),     // HP lost also costs as much Posture (§5.3)
            enemyPosture: cell.enemyLoss || 0,
            cost: { charges: r.kind === 'dodge' ? 1 : 0, posture: r.kind === 'shove' ? p.shoveCost : 0 }
        };
    },

    // Can «Присмотреться» be bought now? It costs a dodge charge (PT-01) and, by default, the
    // hero's own strike this turn (GDD §5.2) — both are tunable.
    canInspect(s) {
        const p = this.params();
        if (s.phase !== 'choose') return { ok: false, reason: 'не время' };
        if (s.revealed || s.exact) return { ok: false, reason: 'атака уже известна' };
        if (s.hero.charges < p.inspectCharge) return { ok: false, reason: 'нет зарядов' };
        return { ok: true, reason: '' };
    },

    // «Присмотреться»: an irreversible purchase for this turn; reveals the hidden attack.
    inspect(s) {
        if (!this.canInspect(s).ok) return false;
        const p = this.params();
        s.hero.charges -= p.inspectCharge;
        s.action = p.inspectNoStrike ? 'inspect' : 'strike';
        s.revealed = true;
        s.log.push('Ход ' + s.turn + ': присмотрелся — ' + DUEL_ATTACKS[s.intent].name +
            (p.inspectCharge ? ', −' + p.inspectCharge + ' заряд' : '') + (p.inspectNoStrike ? ', своего удара не будет.' : '.'));
        return true;
    },

    // «Клинч!»: one confirmed command, resolved in the order of GDD §5.4. Returns events.
    clash(s, r) {
        /** @type {Record<string, any>[]} */
        const ev = [];
        if (s.phase !== 'choose') return ev;
        const can = this.canRespond(s, r);
        if (!can.ok) return [{ type: 'rejected', reason: can.reason }];
        const p = this.params(), h = s.hero, e = s.enemy, attackId = s.intent;
        const o = this.outcome(s, attackId, r);
        let heroLost = 0, enemyLost = 0;
        // 2. The response's price is paid first.
        h.charges -= o.cost.charges;
        if (o.cost.posture) { h.posture -= o.cost.posture; heroLost += o.cost.posture; }
        // 3. The enemy's attack through the matrix.
        h.hp = Math.max(0, h.hp - o.heroHp);
        const hpBefore = h.posture;
        h.posture = Math.max(0, h.posture - o.heroPosture);
        heroLost += hpBefore - h.posture;
        const epBefore = e.posture;
        e.posture = Math.max(0, e.posture - o.enemyPosture);
        enemyLost += epBefore - e.posture;
        ev.push({ type: 'clash', attackId, response: r, heroHp: o.heroHp, heroPosture: o.heroPosture, enemyPosture: o.enemyPosture });
        s.history.push(r.kind === 'block' ? 'block_' + r.sector : r.kind);
        const line = 'Ход ' + s.turn + ': ' + DUEL_ATTACKS[attackId].name + ' против «' + this.responseName(r) + '» — ' +
            (o.heroHp ? '−' + o.heroHp + ' HP' : 'без раны') + (o.heroPosture - o.heroHp > 0 ? ', −' + (o.heroPosture - o.heroHp) + ' Ст.' : '') +
            (o.enemyPosture ? ', враг −' + o.enemyPosture + ' Ст.' : '');
        s.log.push(line.endsWith('.') ? line : line + '.');
        // 4. Death ends the turn before the hero's strike.
        if (h.hp <= 0) {
            s.phase = 'lost';
            ev.push({ type: 'death' });
            return ev;
        }
        // 5. Knocked off balance: no own strike this turn.
        const staggered = h.posture <= 0;
        if (staggered) ev.push({ type: 'heroStagger' });
        // 6. The hero's clean strike (P0-A: automatic, ×1.0).
        if (s.action === 'strike' && !staggered) {
            e.hp = Math.max(0, e.hp - p.swordHp);
            const before = e.posture;
            e.posture = Math.max(0, e.posture - p.swordPosture);
            enemyLost += before - e.posture;
            ev.push({ type: 'strike', hp: p.swordHp, posture: p.swordPosture });
        }
        // 7. Victory at once — no posthumous finisher.
        if (e.hp <= 0) {
            s.phase = 'won';
            ev.push({ type: 'victory' });
            s.log.push('Враг повержен.');
            return ev;
        }
        // 8. The enemy is alive at 0 Posture: the next turn is an opportunity.
        const opportunity = e.posture <= 0;
        // 9–10. Recovery: a staggered hero gets +20 and no regular regen; otherwise +6/+4 only
        // to a side that lost no Posture this turn; an enemy at 0 waits for the opportunity.
        if (staggered) h.posture = Math.min(h.postureMax, h.posture + p.staggerRecover);
        else if (heroLost === 0) h.posture = Math.min(h.postureMax, h.posture + p.regenHero);
        if (!opportunity && enemyLost === 0) e.posture = Math.min(e.postureMax, e.posture + p.regenEnemy);
        // 11. Next turn's intent only after the result is final.
        if (opportunity) {
            s.phase = 'opportunity';
            ev.push({ type: 'enemyStagger' });
            s.log.push('Враг сбит с равновесия: ход возможности.');
        }
        this.nextTurn(s);
        return ev;
    },

    // §5.5: the opportunity turn — the enemy neither attacks nor picks a pose. Finisher: sword
    // HP × DUEL_FINISHER_MULT, no ring. Items and retreat arrive with M02.
    finisher(s) {
        /** @type {Record<string, any>[]} */
        const ev = [];
        if (s.phase !== 'opportunity') return ev;
        const p = this.params(), e = s.enemy, h = s.hero;
        const dmg = Math.floor(p.swordHp * p.finisherMult + 0.5);
        e.hp = Math.max(0, e.hp - dmg);
        h.posture = Math.min(h.postureMax, h.posture + p.regenHero);   // the hero lost nothing this turn
        ev.push({ type: 'finisher', hp: dmg });
        s.log.push('Ход ' + s.turn + ': добивание — −' + dmg + ' HP врагу.');
        if (e.hp <= 0) {
            s.phase = 'won';
            ev.push({ type: 'victory' });
            s.log.push('Враг повержен.');
            return ev;
        }
        e.posture = Math.max(1, Math.floor(e.postureMax * p.opportunityPosture));
        s.phase = 'choose';
        this.nextTurn(s);
        return ev;
    },

    responseName(r) {
        if (r.kind === 'block') return 'Блок ' + ({ top: '↑', left: '←', right: '→' })[r.sector];
        return ({ dodge: 'Уклон', shove: 'Толчок', none: 'без защиты' })[r.kind] || r.kind;
    }
};
