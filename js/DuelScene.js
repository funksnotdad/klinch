// DuelScene.js — the «Клинч» duel on screen (M01–M02): Duel.js rules, DuelView, Chain3D, the HUD
// from UILayout.js (duelHud). Two modes:
//   gym (?scene=duel) — one room, one enemy, plus scaffolding: restart, enemy presets, a gauntlet,
//                      slow motion, a tuning panel (Tab), a debug overlay (O), its own result screen;
//   embedded (the sortie, M05) — sleeps until engage(enemy, cell, facing): the enemy stands in the
//                      cell before the hero, the lamp hangs if the room has one; the end of the duel
//                      goes to onEnd('won' | 'lost' | 'retreated', state) — the sortie decides.
// The turn (M01 after PT-03): read the pose, pick a response (it can be changed); the decision
// timer resolves the turn with the picked response — none picked: no defence. «Присмотреться»
// costs a charge (and the own strike), shows the attack on a plate and lights the right answer.
// M02: «Быстрое действие» is an active pause that opens the bag — the healing potion (portions
// over 3 turns, keeps the strike) and «Отступить» (survive this attack, then step out; «Вернуться»
// continues the same duel). The lamp on a chain hangs in the room: click it — «Рвануть цепь».
// PT-05: a picked response cuts the turn timer to 3 s (never extends it); in the pause only the
// bag works; one quick action per turn, after it the bag closes and time runs on.
// The tuning panel and the overlay are debug DOM, not game HUD (the HUD is UILayout.js only).
// Keys (physical codes): W/A/D — block top/left/right, S — dodge, F — shove, I — inspect,
// Space — «Быстрое действие» (the bag and the pause), Q — potion, C — the chain, X — retreat,
// Enter — finisher, R — restart, 1 — goblin, 2 — rotter, G — a gauntlet of 4 goblins without
// rest, H — attack shadows (debug, off), T — slow motion ×0.25, Tab — tuning, P — copy tuning,
// O — overlay.

/** Response ids on the HUD: button, highlight panel, the response itself, the label.
 *  @type {[string, string, { kind: string, sector?: string }, string][]} */
const DUEL_GYM_RESPONSES = [
    ['resBlockLeft', 'hlBlockLeft', { kind: 'block', sector: 'left' }, 'Блок ←'],
    ['resBlockTop', 'hlBlockTop', { kind: 'block', sector: 'top' }, 'Блок ↑'],
    ['resBlockRight', 'hlBlockRight', { kind: 'block', sector: 'right' }, 'Блок →'],
    ['resDodge', 'hlDodge', { kind: 'dodge' }, 'Уклон'],
    ['resShove', 'hlShove', { kind: 'shove' }, 'Толчок']
];

class DuelScene {
    /**
     * @param {{ dungeon: Dungeon3D, hero: FirstPerson }} app
     * @param {LevelDef} level
     * @param {{ seed?: number, embedded?: boolean, onEnd?: (kind: string, s: any) => void }} opts
     */
    constructor(app, level, opts) {
        this.dungeon = app.dungeon;
        this.hero = app.hero;
        this.embedded = !!opts.embedded;
        /** @type {((kind: string, s: any) => void) | null} */
        this.onEnd = opts.onEnd || null;
        this.active = !this.embedded;
        this.heroFacing = 0;            // the gym hero looks north; a sortie duel — wherever he looks
        this.cell = level.duel || { i: 0, j: 0 };
        this.view = new DuelView(this.dungeon, this.hero, this.cell);
        this.view.shadowsOn = false;   // PT-03: the pose alone tells the attack
        const chainDef = this.embedded ? null : (level.env || []).find(e => e.kind === 'chain') || null;
        /** @type {Chain3D | null} */
        this.chain = chainDef ? new Chain3D(this.dungeon, chainDef, this.chainHit('goblin')) : null;
        this.seed = (opts.seed >>> 0) || 1;
        /** @type {any} */
        this.s = null;
        /** @type {{ kind: string, sector?: string } | null} */
        this.response = null;
        this.busy = false;
        this.paused = false;            // the bag is open and the decision timer stands
        this.outside = false;           // the hero stepped out of the room (a retreat)
        this.chainHover = false;
        this.healShown = 0;             // HP of the last heal, flashed next to the HP bar
        this.healT = 0;
        /** @type {{ t: number, fn: () => void }[]} */
        this.timeline = [];
        this.clock = 0;
        this.timeScale = 1;
        this.gauntlet = 0;
        this.timeLeft = 0;          // s of the decision timer; real time, not slowed by T
        this.shownSec = -1;
        this.stats = { duels: 0, won: 0, lost: 0, turns: 0, timeouts: 0, potions: 0, chains: 0, retreats: 0 };
        /** @type {HTMLDivElement | null} */
        this.panel = null;
        /** @type {HTMLDivElement | null} */
        this.overlay = null;
        this.bindUI();
        this.bindKeys();
        this.bindPointer();
        if (!this.embedded) this.start('goblin');
    }

    // --- Duel flow -------------------------------------------------------------

    // The sortie: a duel in the cell before the hero. opts: { carry — hero HP, Стойкость, potions,
    // potion courses; resume — the state a retreat left; chain — the room has the lamp; look —
    // 'marauder' (the goblin carrying your bag, M14) }.
    engage(enemyId, cell, heroFacing, opts) {
        const o = opts || {};
        this.cell = cell;
        this.heroFacing = heroFacing;
        this.view.cell = cell;
        this.view.facing = (heroFacing + 2) % 4;
        this.view.look = o.look || '';
        if (this.chain) { this.chain.dispose(); this.chain = null; }
        if (o.chain && (!o.resume || o.resume.env.chain > 0)) this.chain = new Chain3D(this.dungeon, this.chainDef(), this.chainHit(enemyId));
        this.active = true;
        this.show('gymHint', false);
        this.start(enemyId, o.carry, o.resume);
    }

    start(enemyId, carry, resume) {
        if (this.outside) { this.outside = false; this.hero.command('forward'); }
        this.hero.setAdvance(typeof DUEL_CAMERA_ADVANCE !== 'undefined' ? DUEL_CAMERA_ADVANCE : 180,
            typeof DUEL_CAMERA_PITCH_DEG !== 'undefined' ? DUEL_CAMERA_PITCH_DEG : 18);
        if (this.chain) {
            this.chain.hit = this.chainHit(enemyId);
            if (this.chain.state !== 'hang') this.chain.reset();
        }
        if (resume) {
            this.s = resume;
            if (this.s.phase === 'retreated') Duel.resume(this.s);
        } else {
            this.s = Duel.start(enemyId, { seed: this.seed, hero: carry, env: { chain: this.chain ? 1 : 0 } });
        }
        this.view.spawn(enemyId);
        this.view.setPose(this.s.poseId, 0);
        this.response = null;
        this.busy = false;
        this.paused = false;
        this.timeline = [];
        this.show('resultDim', false);
        this.seal(enemyId === 'rotter' ? 'Первый ход учебный: Гнилец бьёт сверху.'
            : this.chain && this.stats.chains === 0 ? DUEL_SEAL_LINES.lamp : '');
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

    // Where the falling lamp strikes (the enemy's shoulder on the lamp's side, by its height) and
    // where it lies after: behind and right of the enemy, on floor the HUD does not cover. Screen
    // right and «toward the hero» follow the hero's facing (the gym: north).
    chainHit(enemyId) {
        const c = this.dungeon.cellCenter(this.cell.i, this.cell.j);
        const [rx, ry] = FirstPerson.dir(this.heroFacing + 1), [tx, ty] = FirstPerson.dir(this.heroFacing + 2);
        return { x: c.x + rx * 14 + tx * 6, y: c.y + ry * 14 + ty * 6, h: (enemyId === 'rotter' ? 1.3 : 1) * 100,
            restX: c.x + rx * 78 - tx * 70, restY: c.y + ry * 78 - ty * 70 };
    }

    // The lamp of a sortie room: low on the hero's screen-right of the enemy (as in the gym).
    chainDef() {
        const [rx, ry] = FirstPerson.dir(this.heroFacing + 1), [tx, ty] = FirstPerson.dir(this.heroFacing + 2);
        return { i: this.cell.i, j: this.cell.j, dx: rx * 80 + tx * 45, dy: ry * 80 + ty * 45, h: 150 };
    }

    // The sortie takes over at the end of the duel; the scene sleeps until the next engage.
    endEmbedded(kind) {
        this.active = false;
        this.busy = false;
        this.paused = false;
        this.timeline = [];
        this.setChainHover(false);
        this.hero.setAdvance(0, 0);
        if (this.onEnd) this.onEnd(kind, this.s);
    }

    // In the pause only quick actions work (PT-05): no response, no «Присмотреться», no chain.
    blockedByPause() {
        if (!this.paused || this.s.phase !== 'choose') return false;
        this.seal('Пауза: сейчас только быстрое действие. Защита — после «Продолжить».');
        return true;
    }

    // A response can be picked and changed until the timer runs out. Picking it cuts the timer to
    // DUEL_RESPONSE_SEC if more is left, and never adds time (PT-05).
    pick(r) {
        if (this.busy || this.s.phase !== 'choose' || this.blockedByPause()) return;
        const can = Duel.canRespond(this.s, r);
        if (!can.ok) { this.seal('Недоступно: ' + can.reason + '.'); return; }
        this.response = r;
        const cut = Duel.params().responseSec;
        if (cut > 0 && this.timeLeft > cut) { this.timeLeft = cut; this.shownSec = -1; }
        this.refresh();
    }

    // «Присмотреться»: one click, no confirmation (PT-03); the plate and the highlight follow.
    inspect() {
        const s = this.s;
        if (this.busy || s.phase !== 'choose' || this.blockedByPause()) return;
        const can = Duel.canInspect(s);
        if (!can.ok) { if (!s.revealed && !s.exact) this.seal('Присмотреться нельзя: ' + can.reason + '.'); return; }
        Duel.inspect(s);
        this.seal(DUEL_SEAL_LINES.inspect);
        this.refresh();
    }

    // «Быстрое действие»: the active pause and the bag (also on an opportunity turn, without a timer).
    quick() {
        const s = this.s;
        if (this.busy || (s.phase !== 'choose' && s.phase !== 'opportunity')) return;
        this.paused = !this.paused;
        this.seal(this.paused ? (s.phase === 'choose' ? 'Пауза: время стоит. Одно быстрое действие за ход.' : 'Сумка открыта: одно быстрое действие.') : '');
        this.refresh();
    }

    // The healing potion: the first portion at once, the next ones at the start of the next turns.
    drink() {
        const s = this.s;
        if (this.busy) return;
        const can = Duel.canDrink(s);
        if (!can.ok) { this.seal('Зелье: ' + can.reason + '.'); return; }
        const ev = Duel.drink(s);
        this.stats.potions++;
        this.paused = false;            // the turn's one quick action is spent: back to the fight
        this.view.sound('potion');
        this.healFlash(ev[0].hp);
        this.seal(DUEL_SEAL_LINES.potion);
        this.refresh();
    }

    // «Рвануть цепь»: the lamp falls onto the enemy. Broke its Posture — the attack is cancelled
    // and the turn ends right after the impact; otherwise the turn goes on without the own strike.
    pullChain() {
        const s = this.s;
        if (!this.chain || this.busy || this.blockedByPause()) return;
        const can = Duel.canChain(s);
        if (!can.ok) { this.seal('Цепь: ' + can.reason + '.'); return; }
        const ev = Duel.pullChain(s);
        const chainEv = ev.find(e => e.type === 'chain');
        const broke = ev.some(e => e.type === 'attackCancelled');
        const won = ev.some(e => e.type === 'victory');
        const tick = ev.find(e => e.type === 'potionTick');
        this.stats.chains++;
        this.paused = false;
        this.busy = true;
        this.setChainHover(false);
        this.show('bagPanel', false);
        this.show('quick', false);
        if (broke) { this.show('choicePanel', false); this.show('inspectPlate', false); this.response = null; }
        this.seal('');
        this.text('poseHint', 'Рванули цепь!');
        this.view.sound('chain');
        this.chain.onImpact = () => {
            this.view.impact(0.5, 10, '');
            this.view.figure.hit();
            this.refreshNumbers(tick ? -tick.hp : 0);
            this.text('poseHint', 'Лампа на враге: −' + chainEv.posture + ' Ст.' + (broke ? ' — атака сорвана!' : ''));
        };
        this.chain.drop();
        const I = Chain3D.IMPACT_SEC;
        if (broke) {
            this.at(I + 0.25, () => { this.view.setPose(won ? 'dead' : 'stagger', 0.3); this.seal(won ? '' : DUEL_SEAL_LINES.chainBreak); });
            this.at(I + 1.0, () => { this.endBeat(); if (tick) this.healFlash(tick.hp); });
        } else {
            this.at(I + 0.35, () => { this.busy = false; this.seal(DUEL_SEAL_LINES.chain); this.refresh(); });
        }
    }

    // «Отступить»: a normal turn — marks the turn (click again to cancel); the opportunity turn — at once.
    retreat() {
        const s = this.s;
        if (this.busy) return;
        const can = Duel.canRetreat(s);
        if (!can.ok) { this.seal('Отступить нельзя: ' + can.reason + '.'); return; }
        const ev = Duel.retreat(s);
        if (ev.some(e => e.type === 'retreat')) { if (this.embedded) this.endEmbedded('retreated'); else this.leaveRoom(); return; }
        if (s.action === 'retreat') this.paused = false;   // marked: the quick action is spent
        this.seal(s.action === 'retreat' ? DUEL_SEAL_LINES.retreat : 'Отступление отменено: удар снова ваш.');
        this.refresh();
    }

    // The hero steps back into the corridor; the duel waits as it is.
    leaveRoom() {
        this.busy = true;
        this.paused = false;
        for (const id of ['choicePanel', 'oppPanel', 'bagPanel', 'quick', 'inspectPlate', 'timerBar']) this.show(id, false);
        this.text('poseHint', 'Отход');
        this.hero.setAdvance(0, 0);
        this.hero.command('back');
        this.view.sound('step');
        this.outside = true;
        this.stats.retreats++;
        this.at(0.6, () => this.showRetreat());
    }

    showRetreat() {
        const s = this.s, e = s.enemy, h = s.hero;
        this.text('resultTitle', 'Отступили');
        this.text('resultText', DUEL_ENEMIES[s.enemyId].name + ' ждёт: HP ' + e.hp + ' / ' + e.hpMax + ' · Ст. ' + e.posture + ' / ' + e.postureMax);
        this.text('resultSeal', 'У вас: HP ' + h.hp + ' · Ст. ' + h.posture + ' · заряды ' + h.charges + ' · зелья ' + h.potions);
        this.text('resultRestart', 'Вернуться');
        this.text('resultSwitch', 'Новая дуэль');
        this.show('resultDim', true);
        this.publish();
    }

    // «Вернуться»: a step forward, and the same duel goes on with the next turn.
    comeBack() {
        this.show('resultDim', false);
        this.busy = true;
        this.outside = false;
        this.hero.command('forward');
        this.view.sound('step');
        this.at(0.4, () => {
            this.hero.setAdvance(typeof DUEL_CAMERA_ADVANCE !== 'undefined' ? DUEL_CAMERA_ADVANCE : 180,
                typeof DUEL_CAMERA_PITCH_DEG !== 'undefined' ? DUEL_CAMERA_PITCH_DEG : 18);
            const ev = Duel.resume(this.s);
            const tick = ev.find(e => e.type === 'potionTick');
            this.seal(DUEL_SEAL_LINES.back);
            this.endBeat();
            if (tick) this.healFlash(tick.hp);
        });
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
        const tick = ev.find(e => e.type === 'potionTick');
        this.stats.turns++;
        this.busy = true;
        this.paused = false;
        this.show('oppPanel', false);
        this.show('bagPanel', false);
        this.show('quick', false);
        const fig = this.view.figure;
        this.at(0.05, () => { this.view.impact(0.3, 3, 'strike'); fig.hit(); this.refreshNumbers(tick ? -tick.hp : 0); });
        if (ev.some(e => e.type === 'victory')) this.at(0.35, () => this.view.setPose('dead', 0.5));
        this.at(0.9, () => { this.endBeat(); if (tick) this.healFlash(tick.hp); });
    }

    // The clash on screen: the attack, the impact (numbers update), the hero's strike, the result.
    // A potion portion of the next turn shows only when that turn begins.
    playClash(ev, attackId, r) {
        const fig = this.view.figure;
        const clash = ev.find(e => e.type === 'clash');
        const tick = ev.find(e => e.type === 'potionTick');
        const lag = tick ? -tick.hp : 0;
        if (r.kind !== 'none') this.seal('');
        this.busy = true;
        this.paused = false;
        for (const id of ['choicePanel', 'inspectPlate', 'bagPanel', 'quick']) this.show(id, false);
        this.setChainHover(false);
        this.view.clearShadows();
        this.text('poseHint', DUEL_ATTACKS[attackId].name + '!');
        this.at(0, () => fig.attack(attackId));
        this.at(0.24, () => {
            if (clash.heroHp > 0) this.view.impact(0.55, 8, 'hit');
            else if (r.kind === 'dodge') this.view.impact(0, 0, 'step');
            else this.view.impact(0.25, 2, 'clash');
            this.text('poseHint', DUEL_ATTACKS[attackId].name + ' против «' + Duel.responseName(r) + '» — ' + this.describe(clash));
            this.refreshNumbers(lag);
        });
        if (ev.some(e => e.type === 'strike')) this.at(0.5, () => { this.view.impact(0.12, 0, 'strike'); fig.hit(); this.refreshNumbers(lag); });
        if (ev.some(e => e.type === 'heroStagger')) this.at(0.55, () => this.seal(DUEL_SEAL_LINES.stagger));
        if (ev.some(e => e.type === 'enemyStagger')) this.at(0.65, () => { this.view.setPose('stagger', 0.3); this.seal(DUEL_SEAL_LINES.opportunity); });
        if (ev.some(e => e.type === 'victory')) this.at(0.65, () => this.view.setPose('dead', 0.5));
        if (ev.some(e => e.type === 'death')) this.at(0.3, () => this.view.impact(1, 14, 'hit'));
        this.at(1.2, () => { this.endBeat(); if (tick) this.healFlash(tick.hp); });
    }

    endBeat() {
        this.busy = false;
        const s = this.s;
        if (this.embedded && (s.phase === 'won' || s.phase === 'lost' || s.phase === 'retreated')) { this.endEmbedded(s.phase); return; }
        if (s.phase === 'won' || s.phase === 'lost') { this.showResult(); return; }
        if (s.phase === 'retreated') { this.leaveRoom(); return; }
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
            ' · Ст. ' + s.hero.posture + ' / ' + s.hero.postureMax + ' · заряды ' + s.hero.charges + ' · зелья ' + s.hero.potions);
        this.text('resultSeal', 'Печать: ' + (won ? DUEL_SEAL_LINES.win : DUEL_SEAL_LINES.death));
        this.seal('');
        const next = won && this.gauntlet > 1;
        this.text('resultRestart', next ? 'Следующий (' + (this.gauntlet - 1) + ')' : 'Ещё дуэль');
        this.text('resultSwitch', 'Сменить врага');
        for (const id of ['choicePanel', 'oppPanel', 'bagPanel', 'quick']) this.show(id, false);
        this.show('resultDim', true);
        this.publish();
    }

    onResultRestart() {
        const s = this.s;
        if (s.phase === 'retreated') { this.comeBack(); return; }
        if (s.phase === 'won' && this.gauntlet > 1) {
            const left = this.gauntlet - 1, h = s.hero;
            this.seed++;
            this.start('goblin', { hp: h.hp, posture: h.posture, potions: h.potions, courses: h.courses });
            this.gauntlet = left;
            this.seal('Серия: без отдыха, осталось гоблинов — ' + this.gauntlet + '.');
            return;
        }
        this.restart();
    }

    onResultSwitch() {
        if (this.s.phase === 'retreated') { this.restart(); return; }
        this.restart(this.s.enemyId === 'goblin' ? 'rotter' : 'goblin');
    }

    startGauntlet() {
        this.seed++;
        this.gauntlet = 4;
        this.start('goblin');
        this.seal('Серия из 4 гоблинов: HP, Стойкость и зелья не восстанавливаются, заряды — да.');
    }

    // The answers that take the least HP, then the least Posture, of what is available now.
    bestResponses() {
        const s = this.s;
        const ok = DUEL_GYM_RESPONSES.map(x => x[2]).filter(r => Duel.canRespond(s, r).ok);
        const score = (r) => { const o = Duel.outcome(s, s.intent, r); return o.heroHp * 1000 + o.heroPosture; };
        const min = Math.min(...ok.map(score));
        return ok.filter(r => score(r) === min);
    }

    // --- The chain under the cursor ------------------------------------------------

    bindPointer() {
        const canvas = this.dungeon.scene.getEngine().getRenderingCanvas();
        if (!canvas || !this.chain) return;
        this.canvas = canvas;
        canvas.addEventListener('pointermove', (e) => {
            if (!this.active || this.panel || this.outside) { this.setChainHover(false); return; }
            this.setChainHover(this.chain.pick(e.offsetX, e.offsetY));
        });
        canvas.addEventListener('pointerleave', () => this.setChainHover(false));
        canvas.addEventListener('pointerdown', (e) => {
            if (this.active && e.button === 0 && this.chainHover) this.pullChain();
        });
    }

    // The label tells what the chain does or why not now; the lamp warms up only when it can be pulled.
    setChainHover(on) {
        this.chainHover = on;
        if (!this.chain) return;
        const p = Duel.params();
        const can = !this.s ? { ok: false, reason: '' }
            : this.paused ? { ok: false, reason: 'пауза — только быстрое действие' } : Duel.canChain(this.s);
        const live = on && can.ok && !this.busy;
        this.chain.setHover(live);
        if (this.canvas) this.canvas.style.cursor = live ? 'pointer' : '';
        this.show('envLabel', on && this.chain.state === 'hang');
        if (on) this.text('envText', can.ok
            ? '−' + p.chainPosture + ' Ст. врагу · ' + (p.chainNoStrike ? 'вместо удара' : 'удар остаётся') + ' · раз за бой'
            : 'Сейчас нельзя: ' + can.reason);
    }

    // --- HUD (UILayout.js elements only) -------------------------------------------

    bindUI() {
        const on = (id, fn) => { const e = UI.get(id); if (e) e.onClick(() => { if (this.active) fn(); }); };
        for (const [id, , r] of DUEL_GYM_RESPONSES) on(id, () => this.pick(r));
        on('actStrike', () => { if (this.s.action === 'retreat') this.retreat(); });
        on('actInspect', () => this.inspect());
        on('quick', () => this.quick());
        on('bagPotion', () => this.drink());
        on('bagRetreat', () => this.retreat());
        on('finisher', () => this.finish());
        on('resultRestart', () => this.onResultRestart());
        on('resultSwitch', () => this.onResultSwitch());
    }

    text(id, value) { const e = UI.get(id); if (e) e.setText(value); }
    bar(id, value) { const e = UI.get(id); if (e) e.setValue(value); }
    show(id, on) { const e = UI.get(id); if (e) e.show(on); }
    seal(line) { this.text('sealLine', line ? 'Печать: ' + line : ''); }

    // "+5" next to the HP bar for a moment: the potion worked.
    healFlash(hp) {
        if (!hp) return;
        this.healShown = hp;
        this.healT = 1.4;
        this.view.impact(0.12, 0, '');
        this.refreshNumbers();
    }

    // "−7 HP · −10 Ст. · враг −12 Ст." — an outcome in words.
    describe(o) {
        const parts = [o.heroHp ? '−' + o.heroHp + ' HP' : 'без раны'];
        if (o.heroPosture - o.heroHp > 0) parts.push('−' + (o.heroPosture - o.heroHp) + ' Ст.');
        if (o.enemyPosture) parts.push('враг −' + o.enemyPosture + ' Ст.');
        return parts.join(' · ');
    }

    // hpLag (≤ 0): a potion portion of the next turn is already in the state but not on screen yet.
    refreshNumbers(hpLag) {
        const s = this.s, h = s.hero, e = s.enemy, p = Duel.params();
        const hp = h.hp + (hpLag || 0);
        this.text('enemyName', this.view.look === 'marauder' ? 'Мародёр — ваш мешок' : DUEL_ENEMIES[s.enemyId].name);
        this.bar('enemyHp', e.hp / e.hpMax);
        this.text('enemyHpText', 'HP ' + e.hp + ' / ' + e.hpMax);
        this.bar('enemyPosture', e.posture / e.postureMax);
        this.text('enemyPostureText', 'Ст. ' + e.posture + ' / ' + e.postureMax);
        this.bar('heroHp', hp / h.hpMax);
        this.text('heroHpText', 'HP ' + hp + ' / ' + h.hpMax + (this.healT > 0 ? '  +' + this.healShown : ''));
        this.bar('heroPosture', h.posture / h.postureMax);
        this.text('heroPostureText', 'Ст. ' + h.posture + ' / ' + h.postureMax);
        const left = h.courses.reduce((a, n) => a + n, 0) * p.potionTickHp;
        this.text('heroCharges', 'Заряды уклона: ' + h.charges);
        this.text('heroPotions', 'Зелья: ' + h.potions + (left ? ' · лечит ещё +' + left + ' HP' : ''));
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
        if (this.paused) return 'Пауза — время стоит · только быстрое действие' + (this.response ? ' · ответ: ' + Duel.responseName(this.response) : '');
        if (s.exact) return 'Учебный ход: Гнилец бьёт сверху' + left;
        if (s.action === 'retreat') return (this.response ? 'Отступаете с ответом «' + Duel.responseName(this.response) + '»' : 'Отступаете: выберите ответ') + ' — после атаки шаг назад' + left;
        if (this.response) return 'Ответ: ' + Duel.responseName(this.response) + ' — сработает, когда выйдет время' + left;
        return 'Прочитайте позу и выберите ответ' + left;
    }

    // What the turn's action row says: the strike, or what took its place.
    actionLabel() {
        const s = this.s;
        return ({ strike: '● Удар', inspect: 'Удар — отменён', chain: 'Цепь — вместо удара',
            retreat: 'Отступление · отменить', item: 'Зелье — вместо удара' })[s.action] || '● Удар';
    }

    refresh() {
        const s = this.s, p = Duel.params();
        this.refreshNumbers();
        for (const [, hl] of DUEL_GYM_RESPONSES) this.show(hl, false);
        const live = !this.busy && (s.phase === 'choose' || s.phase === 'opportunity');
        // «Быстрое действие» and the bag.
        this.show('quick', live);
        this.text('quick', this.paused ? (s.phase === 'choose' ? 'Продолжить ▶' : 'Закрыть сумку') : 'Быстрое действие');
        this.show('bagPanel', live && this.paused);
        const drink = Duel.canDrink(s), away = Duel.canRetreat(s);
        const why = (c) => c.reason === Duel.QUICK_USED ? 'уже было в этот ход' : c.reason;
        this.text('bagPotion', 'Зелье ×' + s.hero.potions + ' · ' +
            (drink.ok ? '+' + p.potionTickHp + ' HP × ' + p.potionTicks + ' хода' : why(drink)));
        this.text('bagRetreat', s.phase === 'choose' && s.action === 'retreat' ? '● Отступаю · отменить'
            : !away.ok ? 'Отступить · ' + why(away)
            : s.phase === 'opportunity' ? 'Отступить · сейчас, без атаки' : 'Отступить · после атаки');
        if (this.chainHover) this.setChainHover(true);
        if (s.phase === 'opportunity') {
            this.show('choicePanel', false);
            this.show('oppPanel', !this.busy);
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
        this.show('choicePanel', !this.busy && !this.paused);   // PT-05: the pause is for the bag only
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
        this.text('actStrike', this.actionLabel());
        const price = (p.inspectCharge ? 'заряд' : '') + (p.inspectNoStrike ? (p.inspectCharge ? ' и удар' : 'удар') : '');
        this.text('actInspect', s.exact ? 'Присмотреться: не нужно'
            : s.revealed ? '● Присмотрелся'
            : s.action !== 'strike' ? 'Присмотреться: ход занят'
            : s.hero.charges < p.inspectCharge ? 'Присмотреться: нет зарядов'
            : 'Присмотреться · ' + price);
        if (!this.busy) this.view.showShadows(Duel.variants(s));
    }

    publish() {
        const s = this.s;
        window.__metrics = Object.assign(window.__metrics || {}, {
            scene: 'duel', enemy: s.enemyId, phase: s.phase, turn: s.turn, pose: s.poseId, action: s.action,
            hero: { hp: s.hero.hp, posture: s.hero.posture, charges: s.hero.charges, potions: s.hero.potions, courses: s.hero.courses },
            foe: { hp: s.enemy.hp, posture: s.enemy.posture },
            chain: this.chain ? this.chain.state : 'none', outside: this.outside,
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
        // the result screen and a hidden tab. A sleeping embedded scene only animates its view.
        const p = Duel.params(), s = this.s;
        if (this.active && s && p.decisionSec > 0 && s.phase === 'choose' && !this.busy && !this.paused && !this.panel && !document.hidden) {
            this.timeLeft -= dt;
            this.bar('timerBar', Math.max(0, this.timeLeft / p.decisionSec));
            const sec = Math.ceil(this.timeLeft);
            if (sec !== this.shownSec) { this.shownSec = sec; this.text('poseHint', this.hintLine()); }
            if (this.timeLeft <= 0) this.resolveTurn();
        }
        if (this.healT > 0) {
            this.healT -= dt;
            if (this.healT <= 0) this.refreshNumbers();
        }
        const d = dt * this.timeScale;
        this.clock += d;
        const due = this.timeline.filter(k => k.t <= this.clock);
        this.timeline = this.timeline.filter(k => k.t > this.clock);
        for (const k of due) k.fn();
        this.view.update(d);
        if (this.chain) this.chain.update(d);
        if (this.overlay && s) this.drawOverlay();
    }

    bindKeys() {
        window.addEventListener('keydown', (e) => {
            const t = /** @type {HTMLElement} */ (e.target);
            if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return;
            if (e.repeat || !this.active) return;
            const gym = this.embedded ? {} : {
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
            const map = {
                KeyW: () => this.pick({ kind: 'block', sector: 'top' }),
                KeyA: () => this.pick({ kind: 'block', sector: 'left' }),
                KeyD: () => this.pick({ kind: 'block', sector: 'right' }),
                KeyS: () => this.pick({ kind: 'dodge' }),
                KeyF: () => this.pick({ kind: 'shove' }),
                KeyI: () => this.inspect(),
                Space: () => this.quick(),
                KeyQ: () => this.drink(),
                KeyC: () => this.pullChain(),
                KeyX: () => this.retreat(),
                Enter: () => this.finish(),
                ...gym
            };
            const fn = map[e.code];
            if (fn) { e.preventDefault(); fn(); }
        });
    }

    /** @returns {[string, string, number, number, number][]} key, label, min, max, step */
    static ranges() {
        return [
            ['decisionSec', 'Таймер хода, с (0 — нет)', 0, 20, 0.5],
            ['responseSec', 'Таймер после выбора ответа, с (0 — нет)', 0, 10, 0.5],
            ['heroHp', 'HP героя', 40, 200, 5], ['heroPosture', 'Стойкость героя', 20, 100, 5],
            ['charges', 'Заряды уклона', 0, 6, 1], ['swordHp', 'Меч: HP', 4, 30, 1],
            ['swordPosture', 'Меч: Стойкость', 0, 15, 1], ['shoveCost', 'Цена Толчка', 0, 25, 1],
            ['regenHero', 'Реген героя', 0, 15, 1], ['regenEnemy', 'Реген врага', 0, 15, 1],
            ['staggerRecover', 'Сбитый: +Ст.', 0, 50, 1], ['finisherMult', 'Добивание ×', 1, 5, 0.1],
            ['opportunityPosture', 'Ст. после возможности', 0.1, 1, 0.05],
            ['inspectCharge', 'Присмотреться: заряды', 0, 3, 1],
            ['inspectNoStrike', 'Присмотреться отменяет удар (1/0)', 0, 1, 1],
            ['potions', 'Зелья на дуэль', 0, 5, 1], ['potionTickHp', 'Зелье: HP за порцию', 1, 20, 1],
            ['potionTicks', 'Зелье: порций (ходов)', 1, 5, 1], ['potionNoStrike', 'Зелье отменяет удар (1/0)', 0, 1, 1],
            ['chainPosture', 'Цепь: Ст. врагу', 4, 40, 1], ['chainNoStrike', 'Цепь вместо удара (1/0)', 0, 1, 1],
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
        for (const [key, label, min, max, step] of DuelScene.ranges()) {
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
        console.log('TUNING M02 ' + json);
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
        this.overlay.textContent = 'seed ' + this.seed + '  turn ' + s.turn + '  phase ' + s.phase + '  action ' + s.action +
            '\nhidden ' + (s.intent || '—') + '  t ' + this.timeLeft.toFixed(1) + '  ×' + this.timeScale + '  fps ' + Math.round(World3D.engine.getFps()) +
            '\npotions ' + s.hero.potions + ' [' + s.hero.courses.join(',') + ']  chain ' + (this.chain ? this.chain.state : '—') +
            '\nduels ' + this.stats.duels + '  won ' + this.stats.won + '  lost ' + this.stats.lost + '  timeouts ' + this.stats.timeouts +
            '  potions ' + this.stats.potions + '  chains ' + this.stats.chains + '  retreats ' + this.stats.retreats;
    }
}
