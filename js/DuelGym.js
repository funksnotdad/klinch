// DuelGym.js — the M01 gym (studioigor phase 6): one room, one enemy, the duel in production
// code (Duel.js rules, DuelView, the HUD from UILayout.js) plus gym scaffolding: restart, enemy
// presets, a gauntlet, slow motion, a tuning panel (Tab) and a debug overlay (O).
// The turn after PT-03: read the pose, pick a response (it can be changed); the decision timer
// resolves the turn with the picked response — none picked: no defence. «Присмотреться» costs
// a charge (and the own strike), shows the attack on a plate and lights the right answer.
// «Быстрое действие» is an active pause for now (quick items and scrolls come later).
// The tuning panel and the overlay are debug DOM, not game HUD (the HUD is UILayout.js only).
// Keys (physical codes): W/A/D — block top/left/right, S — dodge, F — shove, I — inspect,
// Space — «Быстрое действие» (pause; on an opportunity turn — the finisher), Enter — finisher,
// R — restart, 1 — goblin, 2 — rotter, G — a gauntlet of 4 goblins without rest,
// H — attack shadows (debug, off), T — slow motion ×0.25, Tab — tuning, P — copy tuning, O — overlay.

/** Response ids on the HUD: button, highlight panel, the response itself, the label.
 *  @type {[string, string, { kind: string, sector?: string }, string][]} */
const DUEL_GYM_RESPONSES = [
    ['resBlockLeft', 'hlBlockLeft', { kind: 'block', sector: 'left' }, 'Блок ←'],
    ['resBlockTop', 'hlBlockTop', { kind: 'block', sector: 'top' }, 'Блок ↑'],
    ['resBlockRight', 'hlBlockRight', { kind: 'block', sector: 'right' }, 'Блок →'],
    ['resDodge', 'hlDodge', { kind: 'dodge' }, 'Уклон'],
    ['resShove', 'hlShove', { kind: 'shove' }, 'Толчок']
];

class DuelGym {
    /**
     * @param {{ dungeon: Dungeon3D, hero: FirstPerson }} app
     * @param {LevelDef} level
     * @param {{ seed?: number }} opts
     */
    constructor(app, level, opts) {
        this.dungeon = app.dungeon;
        this.hero = app.hero;
        this.view = new DuelView(this.dungeon, this.hero, level.duel);
        this.view.shadowsOn = false;   // PT-03: the pose alone tells the attack
        this.seed = (opts.seed >>> 0) || 1;
        /** @type {any} */
        this.s = null;
        /** @type {{ kind: string, sector?: string } | null} */
        this.response = null;
        this.busy = false;
        this.paused = false;
        /** @type {{ t: number, fn: () => void }[]} */
        this.timeline = [];
        this.clock = 0;
        this.timeScale = 1;
        this.gauntlet = 0;
        this.timeLeft = 0;          // s of the decision timer; real time, not slowed by T
        this.shownSec = -1;
        this.stats = { duels: 0, won: 0, lost: 0, turns: 0, timeouts: 0 };
        /** @type {HTMLDivElement | null} */
        this.panel = null;
        /** @type {HTMLDivElement | null} */
        this.overlay = null;
        this.bindUI();
        this.bindKeys();
        this.hero.setAdvance(typeof DUEL_CAMERA_ADVANCE !== 'undefined' ? DUEL_CAMERA_ADVANCE : 180,
            typeof DUEL_CAMERA_PITCH_DEG !== 'undefined' ? DUEL_CAMERA_PITCH_DEG : 18);
        this.start('goblin');
    }

    // --- Duel flow -------------------------------------------------------------

    start(enemyId, carry) {
        this.s = Duel.start(enemyId, { seed: this.seed, hero: carry });
        this.view.spawn(enemyId);
        this.view.setPose(this.s.poseId, 0);
        this.response = null;
        this.busy = false;
        this.paused = false;
        this.timeline = [];
        this.show('resultDim', false);
        this.seal(enemyId === 'rotter' ? 'Первый ход учебный: Гнилец бьёт сверху.' : '');
        this.resetTimer();
        this.refresh();
    }

    restart(enemyId) {
        this.seed++;
        this.gauntlet = 0;
        this.start(enemyId || this.s.enemyId);
    }

    resetTimer() {
        this.timeLeft = Duel.params().decisionSec;
        this.shownSec = -1;
    }

    // A response can be picked and changed until the timer runs out (also during the pause).
    pick(r) {
        if (this.busy || this.s.phase !== 'choose') return;
        const can = Duel.canRespond(this.s, r);
        if (!can.ok) { this.seal('Недоступно: ' + can.reason + '.'); return; }
        this.response = r;
        this.refresh();
    }

    // «Присмотреться»: one click, no confirmation (PT-03); the plate and the highlight follow.
    inspect() {
        const s = this.s;
        if (this.busy || s.phase !== 'choose') return;
        const can = Duel.canInspect(s);
        if (!can.ok) { if (!s.revealed && !s.exact) this.seal('Присмотреться нельзя: ' + can.reason + '.'); return; }
        Duel.inspect(s);
        this.seal(DUEL_SEAL_LINES.inspect);
        this.refresh();
    }

    // «Быстрое действие»: an active pause for now.
    quick() {
        if (this.s.phase === 'opportunity') { this.finish(); return; }
        if (this.busy || this.s.phase !== 'choose') return;
        this.paused = !this.paused;
        this.seal(this.paused ? 'Пауза: время стоит, можно подумать.' : '');
        this.refresh();
    }

    // The timer ran out: the picked response is resolved; none picked — no defence.
    resolveTurn() {
        const s = this.s;
        if (this.busy || s.phase !== 'choose') return;
        const r = this.response || { kind: 'none' };
        if (r.kind === 'none') {
            this.stats.timeouts++;
            this.seal(DUEL_SEAL_LINES.timeout);
        }
        const attackId = s.intent;
        const ev = Duel.clash(s, r);
        if (ev.length && ev[0].type === 'rejected') {   // e.g. charges spent after the pick
            this.response = null;
            this.resolveTurn();
            return;
        }
        this.response = null;
        this.stats.turns++;
        this.playClash(ev, attackId, r);
    }

    finish() {
        const s = this.s;
        if (this.busy || s.phase !== 'opportunity') return;
        const ev = Duel.finisher(s);
        this.stats.turns++;
        this.busy = true;
        this.show('oppPanel', false);
        const fig = this.view.figure;
        this.at(0.05, () => { this.view.impact(0.3, 3, 'strike'); fig.hit(); this.refreshNumbers(); });
        if (ev.some(e => e.type === 'victory')) this.at(0.35, () => this.view.setPose('dead', 0.5));
        this.at(0.9, () => this.endBeat());
    }

    // The clash on screen: the attack, the impact (numbers update), the hero's strike, the result.
    playClash(ev, attackId, r) {
        const fig = this.view.figure;
        const clash = ev.find(e => e.type === 'clash');
        if (r.kind !== 'none') this.seal('');
        this.busy = true;
        this.show('choicePanel', false);
        this.show('inspectPlate', false);
        this.view.clearShadows();
        this.text('poseHint', DUEL_ATTACKS[attackId].name + '!');
        this.at(0, () => fig.attack(attackId));
        this.at(0.24, () => {
            if (clash.heroHp > 0) this.view.impact(0.55, 8, 'hit');
            else if (r.kind === 'dodge') this.view.impact(0, 0, 'step');
            else this.view.impact(0.25, 2, 'clash');
            this.text('poseHint', DUEL_ATTACKS[attackId].name + ' против «' + Duel.responseName(r) + '» — ' + this.describe(clash));
            this.refreshNumbers();
        });
        if (ev.some(e => e.type === 'strike')) this.at(0.5, () => { this.view.impact(0.12, 0, 'strike'); fig.hit(); this.refreshNumbers(); });
        if (ev.some(e => e.type === 'heroStagger')) this.at(0.55, () => this.seal(DUEL_SEAL_LINES.stagger));
        if (ev.some(e => e.type === 'enemyStagger')) this.at(0.65, () => { this.view.setPose('stagger', 0.3); this.seal(DUEL_SEAL_LINES.opportunity); });
        if (ev.some(e => e.type === 'victory')) this.at(0.65, () => this.view.setPose('dead', 0.5));
        if (ev.some(e => e.type === 'death')) this.at(0.3, () => this.view.impact(1, 14, 'hit'));
        this.at(1.2, () => this.endBeat());
    }

    endBeat() {
        this.busy = false;
        const s = this.s;
        if (s.phase === 'won' || s.phase === 'lost') { this.showResult(); return; }
        this.view.setPose(s.phase === 'opportunity' ? 'stagger' : s.poseId, 0.3);
        this.resetTimer();
        this.refresh();
    }

    showResult() {
        const s = this.s, won = s.phase === 'won';
        this.stats.duels++;
        if (won) this.stats.won++; else this.stats.lost++;
        this.text('resultTitle', won ? 'Победа' : 'Гибель');
        this.text('resultText', 'Ходов: ' + s.turn + ' · HP ' + s.hero.hp + ' / ' + s.hero.hpMax +
            ' · Ст. ' + s.hero.posture + ' / ' + s.hero.postureMax + ' · зарядов осталось ' + s.hero.charges);
        this.text('resultSeal', 'Печать: ' + (won ? DUEL_SEAL_LINES.win : DUEL_SEAL_LINES.death));
        this.seal('');
        const next = won && this.gauntlet > 1;
        this.text('resultRestart', next ? 'Следующий (' + (this.gauntlet - 1) + ')' : 'Ещё дуэль');
        this.show('choicePanel', false);
        this.show('oppPanel', false);
        this.show('resultDim', true);
        this.publish();
    }

    onResultRestart() {
        const s = this.s;
        if (s.phase === 'won' && this.gauntlet > 1) {
            const left = this.gauntlet - 1;
            this.seed++;
            this.start('goblin', { hp: s.hero.hp, posture: s.hero.posture });
            this.gauntlet = left;
            this.seal('Серия: без отдыха, осталось гоблинов — ' + this.gauntlet + '.');
            return;
        }
        this.restart();
    }

    startGauntlet() {
        this.seed++;
        this.gauntlet = 4;
        this.start('goblin');
        this.seal('Серия из 4 гоблинов: HP и Стойкость не восстанавливаются, заряды — да.');
    }

    // The answers that take the least HP, then the least Posture, of what is available now.
    bestResponses() {
        const s = this.s;
        const ok = DUEL_GYM_RESPONSES.map(x => x[2]).filter(r => Duel.canRespond(s, r).ok);
        const score = (r) => { const o = Duel.outcome(s, s.intent, r); return o.heroHp * 1000 + o.heroPosture; };
        const min = Math.min(...ok.map(score));
        return ok.filter(r => score(r) === min);
    }

    // --- HUD (UILayout.js elements only) -------------------------------------------

    bindUI() {
        const on = (id, fn) => { const e = UI.get(id); if (e) e.onClick(fn); };
        for (const [id, , r] of DUEL_GYM_RESPONSES) on(id, () => this.pick(r));
        on('actStrike', () => {});
        on('actInspect', () => this.inspect());
        on('quick', () => this.quick());
        on('finisher', () => this.finish());
        on('resultRestart', () => this.onResultRestart());
        on('resultSwitch', () => this.restart(this.s.enemyId === 'goblin' ? 'rotter' : 'goblin'));
    }

    text(id, value) { const e = UI.get(id); if (e) e.setText(value); }
    bar(id, value) { const e = UI.get(id); if (e) e.setValue(value); }
    show(id, on) { const e = UI.get(id); if (e) e.show(on); }
    seal(line) { this.text('sealLine', line ? 'Печать: ' + line : ''); }

    // "−7 HP · −10 Ст. · враг −12 Ст." — an outcome in words.
    describe(o) {
        const parts = [o.heroHp ? '−' + o.heroHp + ' HP' : 'без раны'];
        if (o.heroPosture - o.heroHp > 0) parts.push('−' + (o.heroPosture - o.heroHp) + ' Ст.');
        if (o.enemyPosture) parts.push('враг −' + o.enemyPosture + ' Ст.');
        return parts.join(' · ');
    }

    refreshNumbers() {
        const s = this.s, h = s.hero, e = s.enemy;
        this.text('enemyName', DUEL_ENEMIES[s.enemyId].name);
        this.bar('enemyHp', e.hp / e.hpMax);
        this.text('enemyHpText', 'HP ' + e.hp + ' / ' + e.hpMax);
        this.bar('enemyPosture', e.posture / e.postureMax);
        this.text('enemyPostureText', 'Ст. ' + e.posture + ' / ' + e.postureMax);
        this.bar('heroHp', h.hp / h.hpMax);
        this.text('heroHpText', 'HP ' + h.hp + ' / ' + h.hpMax);
        this.bar('heroPosture', h.posture / h.postureMax);
        this.text('heroPostureText', 'Ст. ' + h.posture + ' / ' + h.postureMax);
        this.text('heroCharges', 'Заряды уклона: ' + h.charges);
        const log = s.log.slice(-3);
        while (log.length < 3) log.unshift('');
        this.text('log1', log[0]);
        this.text('log2', log[1]);
        this.text('log3', log[2]);
        this.publish();
    }

    // The pose line: what to do and how much time is left.
    hintLine() {
        const s = this.s, p = Duel.params();
        const left = p.decisionSec > 0 ? ' · ' + Math.max(0, Math.ceil(this.timeLeft)) + ' с' : '';
        if (this.paused) return 'Пауза — время стоит';
        if (s.exact) return 'Учебный ход: Гнилец бьёт сверху' + left;
        if (this.response) return 'Ответ: ' + Duel.responseName(this.response) + ' — сработает, когда выйдет время' + left;
        return 'Прочитайте позу и выберите ответ' + left;
    }

    refresh() {
        const s = this.s, p = Duel.params();
        this.refreshNumbers();
        for (const [, hl] of DUEL_GYM_RESPONSES) this.show(hl, false);
        if (s.phase === 'opportunity') {
            this.show('choicePanel', false);
            this.show('oppPanel', true);
            this.show('inspectPlate', false);
            this.text('poseName', 'Враг сбит с равновесия');
            this.text('poseHint', 'Ход возможности: атаки не будет');
            this.text('finisher', 'Добивание · ' + Math.floor(p.swordHp * p.finisherMult + 0.5) + ' HP');
            this.show('timerBar', false);
            this.view.clearShadows();
            return;
        }
        if (s.phase !== 'choose') return;
        this.show('oppPanel', false);
        this.show('choicePanel', true);
        this.text('poseName', '«' + DUEL_POSES[s.poseId].name + '»');
        this.text('poseHint', this.hintLine());
        this.show('timerBar', p.decisionSec > 0);
        // «Присмотреться» bought: the plate names the attack, the right answers light up.
        const atk = DUEL_ATTACKS[s.intent];
        this.show('inspectPlate', s.revealed && !this.busy);
        if (s.revealed) {
            this.text('inspectName', atk.name);
            this.text('inspectHint', 'Закрывайтесь: ' + atk.hint);
            const best = this.bestResponses();
            for (const [, hl, r] of DUEL_GYM_RESPONSES) {
                if (best.some(b => b.kind === r.kind && b.sector === r.sector)) this.show(hl, true);
            }
        }
        const sel = (r) => this.response && this.response.kind === r.kind && this.response.sector === r.sector ? '● ' : '';
        for (const [id, , r, base] of DUEL_GYM_RESPONSES) {
            let label = base;
            if (r.kind === 'dodge') label = s.hero.charges > 0 ? 'Уклон · ' + s.hero.charges : 'Уклон · нет';
            if (r.kind === 'shove') label = s.hero.posture > p.shoveCost ? 'Толчок · −' + p.shoveCost : 'Толчок · нет Ст.';
            this.text(id, sel(r) + label);
        }
        this.text('actStrike', s.revealed && p.inspectNoStrike ? 'Удар — отменён' : '● Удар');
        const price = (p.inspectCharge ? 'заряд' : '') + (p.inspectNoStrike ? (p.inspectCharge ? ' и удар' : 'удар') : '');
        this.text('actInspect', s.exact ? 'Присмотреться: не нужно'
            : s.revealed ? '● Присмотрелся'
            : s.hero.charges < p.inspectCharge ? 'Присмотреться: нет зарядов'
            : 'Присмотреться · ' + price);
        this.text('quick', this.paused ? 'Продолжить ▶' : 'Быстрое действие');
        if (!this.busy) this.view.showShadows(Duel.variants(s));
    }

    publish() {
        const s = this.s;
        window.__metrics = Object.assign(window.__metrics || {}, {
            scene: 'duel', enemy: s.enemyId, phase: s.phase, turn: s.turn, pose: s.poseId,
            hero: { hp: s.hero.hp, posture: s.hero.posture, charges: s.hero.charges },
            foe: { hp: s.enemy.hp, posture: s.enemy.posture },
            response: this.response, busy: this.busy, paused: this.paused, timeLeft: this.timeLeft,
            stats: this.stats, seed: this.seed
        });
    }

    // --- Gym scaffolding ---------------------------------------------------------

    at(delay, fn) {
        this.timeline.push({ t: this.clock + delay, fn });
    }

    update(dt) {
        // The decision timer: real time; stopped by the pause, the clash, the tuning panel,
        // the result screen and a hidden tab.
        const p = Duel.params(), s = this.s;
        if (p.decisionSec > 0 && s.phase === 'choose' && !this.busy && !this.paused && !this.panel && !document.hidden) {
            this.timeLeft -= dt;
            this.bar('timerBar', Math.max(0, this.timeLeft / p.decisionSec));
            const sec = Math.ceil(this.timeLeft);
            if (sec !== this.shownSec) { this.shownSec = sec; this.text('poseHint', this.hintLine()); }
            if (this.timeLeft <= 0) this.resolveTurn();
        }
        const d = dt * this.timeScale;
        this.clock += d;
        const due = this.timeline.filter(k => k.t <= this.clock);
        this.timeline = this.timeline.filter(k => k.t > this.clock);
        for (const k of due) k.fn();
        this.view.update(d);
        if (this.overlay) this.drawOverlay();
    }

    bindKeys() {
        window.addEventListener('keydown', (e) => {
            const t = /** @type {HTMLElement} */ (e.target);
            if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return;
            if (e.repeat) return;
            const map = {
                KeyW: () => this.pick({ kind: 'block', sector: 'top' }),
                KeyA: () => this.pick({ kind: 'block', sector: 'left' }),
                KeyD: () => this.pick({ kind: 'block', sector: 'right' }),
                KeyS: () => this.pick({ kind: 'dodge' }),
                KeyF: () => this.pick({ kind: 'shove' }),
                KeyI: () => this.inspect(),
                Space: () => this.quick(),
                Enter: () => this.finish(),
                KeyR: () => this.restart(),
                Digit1: () => this.restart('goblin'),
                Digit2: () => this.restart('rotter'),
                KeyG: () => this.startGauntlet(),
                KeyH: () => { this.view.shadowsOn = !this.view.shadowsOn; this.seal('Тени удара (отладка): ' + (this.view.shadowsOn ? 'вкл' : 'выкл')); this.refresh(); },
                KeyT: () => { this.timeScale = this.timeScale === 1 ? 0.25 : 1; this.seal('Скорость анимации ×' + this.timeScale); },
                Tab: () => this.togglePanel(),
                KeyP: () => this.dumpTuning(),
                KeyO: () => this.toggleOverlay()
            };
            const fn = map[e.code];
            if (fn) { e.preventDefault(); fn(); }
        });
    }

    /** @returns {[string, string, number, number, number][]} key, label, min, max, step */
    static ranges() {
        return [
            ['decisionSec', 'Таймер хода, с (0 — нет)', 0, 20, 0.5],
            ['heroHp', 'HP героя', 40, 200, 5], ['heroPosture', 'Стойкость героя', 20, 100, 5],
            ['charges', 'Заряды уклона', 0, 6, 1], ['swordHp', 'Меч: HP', 4, 30, 1],
            ['swordPosture', 'Меч: Стойкость', 0, 15, 1], ['shoveCost', 'Цена Толчка', 0, 25, 1],
            ['regenHero', 'Реген героя', 0, 15, 1], ['regenEnemy', 'Реген врага', 0, 15, 1],
            ['staggerRecover', 'Сбитый: +Ст.', 0, 50, 1], ['finisherMult', 'Добивание ×', 1, 5, 0.1],
            ['opportunityPosture', 'Ст. после возможности', 0.1, 1, 0.05],
            ['inspectCharge', 'Присмотреться: заряды', 0, 3, 1],
            ['inspectNoStrike', 'Присмотреться отменяет удар (1/0)', 0, 1, 1],
            ['goblinHp', 'Гоблин: HP', 20, 120, 2], ['goblinPosture', 'Гоблин: Ст.', 10, 80, 2],
            ['goblinDmg', 'Гоблин: урон', 4, 24, 1], ['rotterHp', 'Гнилец: HP', 10, 80, 2],
            ['rotterPosture', 'Гнилец: Ст.', 8, 60, 2], ['rotterDmg', 'Гнилец: урон', 2, 20, 1]
        ];
    }

    // Debug panel: live numbers (the timer at once, the rest — from the next duel, R). P copies
    // them; the agent carries them into Constants.js after the playtest.
    togglePanel() {
        if (this.panel) { this.panel.remove(); this.panel = null; return; }
        if (!Duel.tuning) Duel.tuning = Object.assign({}, Duel.params());
        const tuning = Duel.tuning;
        const d = document.createElement('div');
        d.style.cssText = 'position:fixed;right:12px;top:118px;width:300px;max-height:70vh;overflow:auto;z-index:2000;' +
            'background:rgba(12,10,11,.93);border:1px solid #a8803f;color:#e6d5b8;font:12px system-ui;padding:10px;';
        const head = document.createElement('div');
        head.textContent = 'Настройки дуэли — Tab закрыть, P скопировать, R новая дуэль';
        head.style.marginBottom = '8px';
        d.appendChild(head);
        for (const [key, label, min, max, step] of DuelGym.ranges()) {
            const row = document.createElement('label');
            row.style.cssText = 'display:block;margin:4px 0;';
            const val = document.createElement('span');
            val.textContent = ' ' + tuning[key];
            const input = document.createElement('input');
            input.type = 'range';
            input.min = String(min); input.max = String(max); input.step = String(step);
            input.value = String(tuning[key]);
            input.style.width = '100%';
            input.addEventListener('input', () => { tuning[key] = Number(input.value); val.textContent = ' ' + input.value; });
            row.append(label, val, input);
            d.appendChild(row);
        }
        document.body.appendChild(d);
        this.panel = d;
    }

    dumpTuning() {
        const json = JSON.stringify(Duel.params(), null, 2);
        console.log('TUNING M01 ' + json);
        try { navigator.clipboard.writeText(json).catch(() => {}); } catch (e) { /* no clipboard */ }
        this.seal('Настройки скопированы (консоль и буфер обмена).');
    }

    toggleOverlay() {
        if (this.overlay) { this.overlay.remove(); this.overlay = null; return; }
        const d = document.createElement('div');
        d.style.cssText = 'position:fixed;right:12px;bottom:130px;z-index:2000;background:rgba(12,10,11,.8);' +
            'color:#9fd0a0;font:11px monospace;padding:6px 8px;white-space:pre;pointer-events:none;';
        document.body.appendChild(d);
        this.overlay = d;
    }

    drawOverlay() {
        const s = this.s;
        this.overlay.textContent = 'seed ' + this.seed + '  turn ' + s.turn + '  phase ' + s.phase +
            '\nhidden ' + (s.intent || '—') + '  t ' + this.timeLeft.toFixed(1) + '  ×' + this.timeScale + '  fps ' + Math.round(World3D.engine.getFps()) +
            '\nduels ' + this.stats.duels + '  won ' + this.stats.won + '  lost ' + this.stats.lost + '  timeouts ' + this.stats.timeouts;
    }
}
