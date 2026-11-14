// FightScene.js — the «Дистанция» fight on screen (M18): Fight.js rules, FightView, the HUD from
// UILayout.js (fightHud). The gym (?scene=duel): one room with the lamp on a chain over «Далеко»,
// three enemies on keys, a series of all three without rest, slow motion, a tuning panel (Tab), a
// debug overlay (O), its own result screen. Embedding into the sortie comes after the gym is
// played (DESIGN.md M18).
// Every hero action applies at once (the enemy slides, numbers change) and can be undone until
// «Конец хода»; the enemy's turn plays as a short timeline — a click or a key skips it. Hovering an
// action tells its outcome (Fight.previewAct), the line of distances always shows where the turn
// may end safely (Fight.preview).
// Keys (physical codes): W Вперёд, S Назад, Space Удар, F Толчок, C Встречный, G Захват, L лампа,
// Q зелье, Z or Backspace отменить, Enter конец хода. Gym: 1 goblin, 2 rotter, 3 marauder, 4 a
// series of all three without rest, R restart, T slow motion ×0.25, Tab tuning, P copy tuning,
// O overlay. The tuning panel and the overlay are debug DOM, not game HUD.

/** HUD button id → action. @type {[string, string][]} */
const FIGHT_BUTTONS = [['fForward', 'forward'], ['fBack', 'back'], ['fStrike', 'strike'], ['fPush', 'push'],
    ['fCounter', 'counter'], ['fGrab', 'grab'], ['fLamp', 'lamp']];
const FIGHT_ORDER = ['goblin', 'rotter', 'marauder'];

class FightScene {
    /**
     * @param {{ dungeon: Dungeon3D, hero: FirstPerson }} app
     * @param {LevelDef} level
     * @param {{ seed?: number, embedded?: boolean, onEnd?: (kind: string, s: any) => void }} opts
     */
    constructor(app, level, opts) {
        const o = opts || {};
        this.dungeon = app.dungeon;
        this.hero = app.hero;
        this.embedded = !!o.embedded;
        /** @type {((kind: string, s: any) => void) | null} */
        this.onEnd = o.onEnd || null;
        this.active = !this.embedded;
        this.spot = { i: level.start.i, j: level.start.j, facing: level.start.facing };
        this.view = new FightView(this.dungeon, this.hero, this.spot);
        this.lampRoom = (level.env || []).some(e => e.kind === 'chain');
        this.seed = (o.seed >>> 0) || 1;
        /** @type {any} */
        this.s = null;
        this.busy = false;
        this.outside = false;            // the hero stepped out of the room (a retreat)
        /** @type {{ t: number, fn: () => void }[]} */
        this.timeline = [];
        this.clock = 0;
        this.timeScale = 1;
        /** @type {{ k: number } | null} a gym series: goblin → rotter → marauder without rest */
        this.series = null;
        /** @type {Record<string, boolean>} */
        this.met = {};
        this.hover = '';
        this.lampHover = false;
        /** @type {string[]} */
        this.lines = [];
        this.foeHitT = 0;
        this.heroHitT = 0;
        this.hurtT = 0;
        this.healShown = 0;
        this.healT = 0;
        /** @type {{ heroHp: number, foeHp: number, rot: number, intent: string } | null} what the HUD shows while the enemy's turn plays */
        this.disp = null;
        this.stats = { fights: 0, won: 0, lost: 0, clean: 0, fled: 0, retreats: 0, turns: 0, taken: 0, undos: 0 };
        /** @type {HTMLDivElement | null} */
        this.panel = null;
        /** @type {HTMLDivElement | null} */
        this.overlay = null;
        /** @type {HTMLCanvasElement | null} */
        this.canvas = null;
        this.bindUI();
        this.bindKeys();
        this.bindPointer();
        if (!this.embedded) {
            this.show('fightHud', true);
            this.start('goblin');
        }
    }

    // --- Fight flow --------------------------------------------------------------------

    // carry — the hero's HP, Гниль, potions and courses from the previous fight (a series).
    start(enemyId, carry) {
        const e = FIGHT_ENEMIES[enemyId];
        if (this.outside) { this.outside = false; this.hero.command('forward'); }
        this.seed++;
        this.s = Fight.start(enemyId, { seed: this.seed, lamp: this.lampRoom, hero: carry || null });
        this.busy = false;
        this.timeline = [];
        this.lines = [];
        this.view.spawn(enemyId, this.s.d);
        this.view.makeLamp(this.s.lamp === 'hang', enemyId);
        this.view.figure.setPose(Fight.intent(this.s).pose || 'neutral', 0);
        this.show('fResultDim', false);
        this.log(e.name + ' — бой. Дистанция: ' + FIGHT_DIST[this.s.d] + '.');
        const first = !this.met[enemyId];
        this.met[enemyId] = true;
        this.seal(first ? e.first : this.s.lamp === 'hang' ? FIGHT_SEAL_LINES.lamp : '');
        this.refresh();
    }

    restart(enemyId) {
        this.series = null;
        this.start(enemyId || this.s.enemyId);
    }

    startSeries() {
        this.series = { k: 0 };
        this.start(FIGHT_ORDER[0]);
        this.log('Серия: гоблин → Гнилец → Мародёр, HP и зелья не восстанавливаются.');
        this.refresh();
    }

    can() {
        return this.active && !this.busy && !this.panel && this.s && this.s.phase === 'hero';
    }

    act(a) {
        if (!this.can()) return;
        const ev = Fight.act(this.s, a);
        if (ev.length && ev[0].type === 'rejected') {
            this.seal(FIGHT_ACTIONS[a].name + ': ' + ev[0].reason + '.');
            this.refresh();
            return;
        }
        this.seal('');
        this.playHero(ev);
        this.refresh();
    }

    undo() {
        if (!this.can()) return;
        const d0 = this.s.d;
        if (!Fight.undo(this.s)) return;
        this.stats.undos++;
        if (this.s.d !== d0) this.view.setDistance(this.s.d, 0.16);
        this.log('Отменено.');
        this.refresh();
    }

    // The hero's action on screen: at once, short; the lamp and a kill hold the turn a moment.
    playHero(ev) {
        const v = this.view, fig = v.figure, p = Fight.params();
        for (const e of ev) {
            switch (e.type) {
                case 'move':
                    v.setDistance(e.to, 0.22);
                    if (e.by === 'hero') { v.step(e.to < e.from ? 1 : -1); v.sound('step'); this.log('Вы: шаг ' + (e.to < e.from ? 'вперёд' : 'назад') + ' → ' + FIGHT_DIST[e.to]); }
                    else { fig.jolt(); v.step(1); v.impact(0.08, 2, 'step'); this.log('Толчок: враг → ' + FIGHT_DIST[e.to]); }
                    break;
                case 'strike':
                    fig.hit();
                    v.impact(0.25, 3, 'strike');
                    this.foeHit(e.dmg);
                    this.log('Удар ' + (e.weapon === 'sword' ? 'мечом' : 'эфесом') + (e.doubled ? ' ×2' : '') + ': враг −' + e.dmg);
                    break;
                case 'parry':
                    fig.jolt();
                    v.impact(0.5, 9, 'clash');
                    this.heroHit(e.dmg);
                    this.log('Стойка отбила удар: вы −' + e.dmg);
                    this.seal(FIGHT_SEAL_LINES.parry);
                    break;
                case 'counterReady':
                    v.sound('step');
                    this.log('Встречный: ждёте, когда он сунется.');
                    break;
                case 'grab':
                    fig.jolt();
                    v.step(1);
                    v.impact(0.12, 4, 'clash');
                    this.log('Захват: он не двинется, следующий удар ×2.');
                    this.seal(FIGHT_SEAL_LINES.held);
                    break;
                case 'lamp':
                    this.busy = true;
                    v.sound('chain');
                    v.chain.hit.h = (this.s.enemyId === 'rotter' ? 1.3 : 1) * 100;
                    v.chain.onImpact = () => { fig.hit(); v.impact(0.5, 10, ''); this.foeHit(e.dmg); fig.setPose('stagger', 0.2); };
                    v.chain.drop();
                    this.log('Лампа рухнула: враг −' + e.dmg + ', пропустит ход.');
                    this.seal(FIGHT_SEAL_LINES.lampUsed);
                    this.later(Chain3D.IMPACT_SEC + 0.5, () => { if (this.s.phase === 'hero') { this.busy = false; this.refresh(); } });
                    break;
                case 'potion':
                    v.sound('potion');
                    this.healFlash(e.hp);
                    this.log('Зелье: +' + e.hp + ' HP, ещё ' + (p.potionTicks - 1) + ' порции в начале ходов.');
                    this.seal(FIGHT_SEAL_LINES.potion);
                    break;
                case 'victory':
                    this.busy = true;
                    this.later(0.25, () => fig.setPose('dead', 0.5));
                    this.later(1.0, () => this.finishFight());
                    break;
                case 'death':
                    this.busy = true;
                    this.later(0.2, () => v.impact(1, 14, 'hit'));
                    this.later(0.9, () => this.finishFight());
                    break;
                case 'retreat':
                    this.leaveRoom();
                    break;
            }
        }
    }

    // «Конец хода»: the enemy's turn plays as a timeline; a click or a key skips it.
    endTurn() {
        if (!this.can()) return;
        const s = this.s, it = Fight.intent(s), name = it.name;
        this.disp = { heroHp: s.hero.hp, foeHp: s.foe.hp, rot: s.hero.rot, intent: s.foe.intent };
        const ev = Fight.endTurn(s);
        this.stats.turns++;
        this.busy = true;
        this.hover = '';
        this.seal('');
        this.playEnemy(ev, it, name);
        this.refresh();
    }

    playEnemy(ev, it, name) {
        const v = this.view, fig = v.figure;
        let t = 0.05;
        for (const e of ev) {
            switch (e.type) {
                case 'held':
                    this.later(t, () => { fig.jolt(); this.log(name + ': держите — не двинулся.'); });
                    t += 0.35;
                    break;
                case 'stunned':
                    this.later(t, () => this.log(name + ': оглушён лампой — ход пропущен.'));
                    t += 0.3;
                    break;
                case 'move': {
                    const dur = 0.08 + 0.12 * Math.abs(e.to - e.from);
                    this.later(t, () => {
                        v.setDistance(e.to, dur);
                        v.sound('step');
                        if (e.by === 'shove') { v.step(-1); this.log(name + ': отпихнул — вы на «' + FIGHT_DIST[e.to] + '».'); }
                        else this.log(name + ': ' + (e.to < e.from ? 'сближается' : 'отходит') + ' → ' + FIGHT_DIST[e.to]);
                    });
                    t += dur + 0.05;
                    break;
                }
                case 'counter':
                    this.later(t, () => { fig.hit(); fig.setPose('stagger', 0.15); v.impact(0.45, 6, 'clash'); this.foeHit(e.dmg); this.log('Встречный! Враг −' + e.dmg + ', атака сорвана.'); });
                    t += 0.4;
                    break;
                case 'parry':
                    this.later(t, () => { fig.jolt(); v.impact(0.5, 9, 'clash'); this.heroHit(e.dmg); this.log('Встречный в Стойку: отбит, вы −' + e.dmg); this.seal(FIGHT_SEAL_LINES.parry); });
                    t += 0.4;
                    break;
                case 'attack':
                case 'miss': {
                    const hit = e.type === 'attack';
                    this.later(t, () => fig.attack(it.anim || 'thrust'));
                    if (it.ranged) this.later(t + 0.12, () => v.missile(it.ranged, hit));
                    const land = t + (it.ranged ? 0.34 : 0.2);
                    this.later(land, () => {
                        if (hit) { v.impact(0.55, 8, 'hit'); this.heroHit(e.dmg); this.log(name + ': вы −' + e.dmg); }
                        else { v.sound('step'); this.log(name + ': мимо — не достал.'); }
                    });
                    t = land + 0.3;
                    break;
                }
                case 'rot':
                    this.later(t, () => { if (this.disp) this.disp.rot += e.n; this.log('Гниль: −' + e.n + ' к макс. HP до Привала.'); });
                    t += 0.1;
                    break;
                case 'caught':
                    this.later(t, () => { this.log('Мародёр загнан — уйти не вышло.'); this.seal(FIGHT_SEAL_LINES.caught); });
                    t += 0.1;
                    break;
                case 'fled':
                    this.later(t, () => { v.leave(0.6); v.sound('step'); this.log('Мародёр ушёл с вашим мешком.'); });
                    t += 0.7;
                    break;
                case 'victory':
                    this.later(t, () => fig.setPose('dead', 0.5));
                    t += 0.7;
                    break;
                case 'death':
                    this.later(t, () => v.impact(1, 14, 'hit'));
                    t += 0.6;
                    break;
                case 'potionTick':
                    this.later(t, () => this.healFlash(e.hp));
                    t += 0.05;
                    break;
            }
        }
        this.later(t, () => this.endBeat());
    }

    endBeat() {
        this.busy = false;
        this.disp = null;
        const s = this.s;
        if (s.phase !== 'hero') { this.finishFight(); return; }
        if (this.view.figure) this.view.figure.setPose(Fight.intent(s).pose || 'neutral', 0.3);
        this.refresh();
    }

    // A click or a key while the enemy acts: play the rest at once.
    skip() {
        if (!this.busy || !this.timeline.length) return;
        let guard = 0;
        while (this.timeline.length && guard++ < 50) {
            const due = this.timeline;
            this.timeline = [];
            for (const k of due) k.fn();
        }
        this.view.finish();
        this.disp = null;
    }

    // The hero steps back into the corridor; the fight waits as it is.
    leaveRoom() {
        this.busy = true;
        this.hero.setAdvance(0, 0);
        this.hero.command('back');
        this.view.sound('step');
        this.outside = true;
        this.stats.retreats++;
        this.log('Вы вышли из боя.');
        if (this.embedded) { this.later(0.4, () => this.endEmbedded('retreated')); return; }
        this.later(0.6, () => this.finishFight());
    }

    comeBack() {
        this.show('fResultDim', false);
        this.busy = true;
        this.outside = false;
        this.hero.command('forward');
        this.view.sound('step');
        this.later(0.4, () => {
            const ev = Fight.resume(this.s);
            this.view.setDistance(this.s.d, 0.01);
            this.view.figure.setPose(Fight.intent(this.s).pose || 'neutral', 0.2);
            for (const e of ev) if (e.type === 'potionTick') this.healFlash(e.hp);
            this.seal(FIGHT_SEAL_LINES.back);
            this.busy = false;
            this.refresh();
        });
    }

    endEmbedded(kind) {
        this.active = false;
        this.busy = false;
        this.timeline = [];
        this.hero.setAdvance(0, 0);
        if (this.onEnd) this.onEnd(kind, this.s);
    }

    finishFight() {
        const s = this.s, e = FIGHT_ENEMIES[s.enemyId], h = s.hero;
        if (this.embedded) { this.endEmbedded(s.phase); return; }
        if (s.phase !== 'retreated') {
            this.stats.fights++;
            this.stats.taken += s.taken;
            if (s.phase === 'won') { this.stats.won++; if (s.taken === 0) this.stats.clean++; }
            if (s.phase === 'lost') this.stats.lost++;
            if (s.phase === 'fled') this.stats.fled++;
        }
        const clean = s.phase === 'won' && s.taken === 0;
        const title = { won: clean ? 'Победа · Чисто' : 'Победа', lost: 'Гибель', fled: 'Мародёр ушёл с мешком', retreated: 'Отступили' }[s.phase];
        this.text('fResultTitle', title);
        this.text('fResultText', s.phase === 'retreated'
            ? e.name + ' ждёт: HP ' + s.foe.hp + ' / ' + s.foe.hpMax + ' · у вас HP ' + h.hp + ' · зелья ' + h.potions
            : 'Ходов: ' + s.turn + ' · получено урона ' + s.taken + ' · HP ' + h.hp + ' / ' + Fight.heroMax(s) + (h.rot ? ' (Гниль −' + h.rot + ')' : '') + ' · зелья ' + h.potions);
        this.text('fResultSeal', 'Печать: ' + (s.phase === 'won' ? (clean ? FIGHT_SEAL_LINES.clean : FIGHT_SEAL_LINES.win)
            : s.phase === 'lost' ? FIGHT_SEAL_LINES.death : s.phase === 'fled' ? FIGHT_SEAL_LINES.fled : FIGHT_SEAL_LINES.retreat));
        const nextId = FIGHT_ORDER[(FIGHT_ORDER.indexOf(s.enemyId) + 1) % FIGHT_ORDER.length];
        const inSeries = this.series && s.phase === 'won' && this.series.k < FIGHT_ORDER.length - 1;
        this.text('fResultA', s.phase === 'retreated' ? 'Вернуться' : inSeries ? 'Дальше: ' + FIGHT_ENEMIES[FIGHT_ORDER[this.series.k + 1]].name : 'Ещё бой');
        this.text('fResultB', s.phase === 'retreated' ? 'Новый бой' : this.series ? 'Серия заново' : 'Дальше: ' + FIGHT_ENEMIES[nextId].name);
        this.seal('');
        this.show('fResultDim', true);
        this.busy = false;
        this.refresh();
    }

    onResultA() {
        const s = this.s;
        if (s.phase === 'retreated') { this.comeBack(); return; }
        if (this.series && s.phase === 'won' && this.series.k < FIGHT_ORDER.length - 1) {
            const h = s.hero;
            this.series.k++;
            this.start(FIGHT_ORDER[this.series.k], { hp: h.hp, rot: h.rot, potions: h.potions, courses: h.courses });
            this.log('Серия: ' + (this.series.k + 1) + ' из ' + FIGHT_ORDER.length + ', без отдыха.');
            this.refresh();
            return;
        }
        if (this.series) { this.startSeries(); return; }
        this.restart();
    }

    onResultB() {
        const s = this.s;
        if (s.phase === 'retreated') { this.restart(); return; }
        if (this.series) { this.startSeries(); return; }
        this.restart(FIGHT_ORDER[(FIGHT_ORDER.indexOf(s.enemyId) + 1) % FIGHT_ORDER.length]);
    }

    // --- Words --------------------------------------------------------------------------

    log(line) {
        this.lines.push(line);
        if (this.lines.length > 3) this.lines.shift();
    }

    // What the enemy's turn does if it ended at a distance: preview entry → words.
    sumUp(x) {
        if (!x) return '';
        if (x.phase === 'fled') return 'уйдёт с мешком!';
        if (x.phase === 'lost') return 'вы погибнете';
        if (x.phase === 'won') return 'Встречный добьёт!';
        if (x.hp > 0) return 'получите ' + x.hp + (x.rot ? ' и Гниль' : '');
        if (x.foe > 0) return 'Встречный: враг −' + x.foe;
        if (x.ev.includes('held')) return 'он не двинется';
        if (x.ev.includes('stunned')) return 'он пропустит ход';
        if (x.ev.includes('caught')) return 'не уйдёт — загнан';
        return 'враг не достанет';
    }

    // Hovering an action: what it does now and what the enemy's turn does after it.
    describe(a) {
        const s = this.s, name = FIGHT_ACTIONS[a].name;
        if (a === 'end') return 'Конец хода: ' + this.sumUp(Fight.preview(s)[s.d]);
        const r = Fight.previewAct(s, a);
        if (!r.ok) return name + ' — нельзя: ' + r.reason;
        const parts = [];
        if (r.phase === 'retreated') return name + ': выйти из боя — враг подождёт, вернуться можно';
        if (r.d !== s.d) parts.push('дистанция → ' + FIGHT_DIST[r.d]);
        if (r.foeHp > 0) parts.push('враг −' + r.foeHp);
        if (r.heroHp > 0) parts.push(a === 'strike' ? 'Стойка отобьёт: вы −' + r.heroHp : 'вы −' + r.heroHp);
        if (r.heroHp < 0) parts.push('+' + (-r.heroHp) + ' HP');
        if (r.phase === 'won') parts.push('добьёте!');
        if (r.phase === 'lost') parts.push('вы погибнете');
        let line = name + ': ' + (parts.join(' · ') || 'готово');
        if (r.turn) line += ' — ' + (r.breath > 0 ? 'если затем конец хода: ' : 'конец хода: ') + this.sumUp(r.turn);
        return line;
    }

    // --- HUD (UILayout.js elements only) ------------------------------------------------

    bindUI() {
        const on = (id, fn) => { const e = UI.get(id); if (e) e.onClick(() => { if (this.active) fn(); }); };
        for (const [id, a] of FIGHT_BUTTONS) on(id, () => this.act(a));
        on('fPotion', () => this.act('potion'));
        on('fUndo', () => this.undo());
        on('fEnd', () => this.endTurn());
        on('fResultA', () => this.onResultA());
        on('fResultB', () => this.onResultB());
        // Hover tells the outcome: the listener only reads the pointer, the element stays the layout's.
        const hover = (id, a) => {
            const e = UI.get(id);
            if (!e) return;
            e.el.addEventListener('mouseenter', () => { this.hover = a; this.refreshOutcome(); });
            e.el.addEventListener('mouseleave', () => { if (this.hover === a) { this.hover = ''; this.refreshOutcome(); } });
        };
        for (const [id, a] of FIGHT_BUTTONS) hover(id, a);
        hover('fPotion', 'potion');
        hover('fEnd', 'end');
    }

    text(id, value) { const e = UI.get(id); if (e) e.setText(value); }
    bar(id, value) { const e = UI.get(id); if (e) e.setValue(value); }
    show(id, on) { const e = UI.get(id); if (e) e.show(on); }
    seal(line) { this.text('fSeal', line ? 'Печать: ' + line : ''); }

    foeHit(n) { if (this.disp) this.disp.foeHp -= n; this.text('fFoeHit', '−' + n); this.foeHitT = 0.9; this.show('fFoeHit', true); this.refreshNumbers(); }
    heroHit(n) { if (this.disp) this.disp.heroHp -= n; this.text('fHeroHit', '−' + n); this.heroHitT = 0.9; this.hurtT = 0.16; this.show('fHeroHit', true); this.show('fHurt', true); this.refreshNumbers(); }
    healFlash(hp) { if (!hp) return; if (this.disp) this.disp.heroHp += hp; this.healShown = hp; this.healT = 1.4; this.refreshNumbers(); }

    refreshNumbers() {
        const s = this.s, h = s.hero, f = s.foe, e = FIGHT_ENEMIES[s.enemyId], p = Fight.params(), q = this.disp;
        const hp = q ? Math.max(0, q.heroHp) : h.hp, foeHp = q ? Math.max(0, q.foeHp) : f.hp, rot = q ? q.rot : h.rot;
        this.text('fEnemyName', e.look === 'marauder' ? 'Мародёр — ваш мешок' : e.name);
        this.bar('fEnemyHp', foeHp / f.hpMax);
        this.text('fEnemyHpText', 'HP ' + foeHp + ' / ' + f.hpMax);
        this.text('fEnemyTraits', e.traits);
        this.bar('fHeroHp', hp / h.hpMax);
        this.text('fHeroHpText', 'HP ' + hp + ' / ' + Math.max(1, h.hpMax - rot) + (this.healT > 0 ? '  +' + this.healShown : ''));
        const left = h.courses.reduce((a, n) => a + n, 0) * p.potionTickHp;
        this.text('fHeroPotions', 'Зелья: ' + h.potions + (left ? ' · лечит ещё +' + left : '') + (rot ? ' · Гниль −' + rot : ''));
        for (let k = 0; k < 3; k++) this.text('fLog' + (k + 1), this.lines[this.lines.length - 3 + k] || '');
    }

    refreshOutcome() {
        if (!this.s) return;
        const s = this.s;
        let line = '';
        if (s.phase === 'hero' && !this.busy) {
            if (this.hover) line = this.describe(this.hover);
            else if (this.lampHover) line = this.describe('lamp');
            else line = 'Если закончить ход сейчас: ' + this.sumUp(Fight.preview(s)[s.d]);
        }
        this.text('fOutcome', line);
    }

    refresh() {
        const s = this.s, p = Fight.params(), e = FIGHT_ENEMIES[s.enemyId], h = s.hero, f = s.foe;
        const it = FIGHT_INTENTS[this.disp ? this.disp.intent : s.foe.intent], live = s.phase === 'hero' && !this.busy;
        this.refreshNumbers();
        // The enemy's state and intent.
        const state = [];
        if (Fight.guarding(s)) state.push('⛉ Стойка: удар отобьёт, ответ ' + p.marauderRiposte);
        if (f.held) state.push('✊ держите: этот ход не действует');
        if (f.grabbed) state.push('следующий удар ×2');
        if (f.flee === 'running') state.push('⇡ уходит с мешком');
        if (f.flee === 'cornered') state.push('загнан');
        if (s.counter) state.push('Встречный наготове');
        this.text('fEnemyState', this.busy ? '' : state.join(' · '));
        this.text('fIntentName', (it.icon ? it.icon + ' ' : '') + it.name + (it.dmg ? ' · ' + p[it.dmg] : ''));
        this.text('fIntentDesc', it.desc || '');
        const pv = Fight.preview(s), red = [];
        const looks = ['base', 'base', 'base', 'base'];
        for (let d = 1; d <= 3; d++) {
            const x = pv[d], danger = x.hp > 0 || x.phase === 'fled' || x.phase === 'lost', gold = !danger && x.foe > 0;
            if (danger) red.push(FIGHT_DIST[d]);
            looks[d] = live ? (danger ? 'red' : gold ? 'gold' : 'base') : 'base';
            this.show('fCell' + d + 'Red', live && danger);
            this.show('fCell' + d + 'Gold', live && gold);
            this.text('fCell' + d + 'Dmg', !live ? '' : x.phase === 'fled' ? 'уйдёт' : x.hp > 0 ? '−' + x.hp + (x.rot ? ' Гниль' : '')
                : x.foe > 0 ? 'Встречный −' + x.foe : x.ev.includes('caught') ? 'поймаете' : '');
            this.text('fCell' + d + 'Foe', s.d === d ? '◆' : '');
        }
        if (!this.busy) this.view.setTiles(looks);
        this.text('fIntentReach', !live ? '' : red.length ? 'опасно: ' + red.join(' · ') : 'опасных клеток нет');
        this.show('fCell3Lamp', s.lamp === 'hang');
        // The hero's turn.
        const canAct = live && !this.busy;
        this.text('fBreath', 'Дыхание ' + '●'.repeat(Math.max(0, h.breath)) + '○'.repeat(Math.max(0, p.breath - h.breath)));
        for (const [id, a] of FIGHT_BUTTONS) {
            const c = Fight.can(s, a);
            this.text(id, FIGHT_ACTIONS[a].name + '\n' + (c.ok ? this.effect(a) : c.reason));
        }
        const drink = Fight.can(s, 'potion');
        this.text('fPotion', 'Зелье ×' + h.potions + ' · ' + (drink.ok ? '+' + p.potionTickHp + ' × ' + p.potionTicks + ' хода' : drink.reason));
        this.show('fUndo', canAct && s.undo.length > 0);
        this.show('fEnd', canAct);
        this.text('fEnd', 'Конец хода\n' + this.sumUp(pv[s.d]));
        for (const [id] of FIGHT_BUTTONS) this.show(id, canAct && (id !== 'fLamp' || s.lamp === 'hang'));
        this.show('fPotion', canAct);
        this.show('fGymHint', !this.embedded);
        if (this.lampHover) this.setLampHover(true);
        this.refreshOutcome();
        this.publish();
    }

    // The second line of an available action's button: what it will do.
    effect(a) {
        const s = this.s, p = Fight.params(), e = FIGHT_ENEMIES[s.enemyId];
        switch (a) {
            case 'forward': return '→ ' + FIGHT_DIST[s.d - 1];
            case 'back': return s.d === 3 ? 'выйти из боя' : '→ ' + FIGHT_DIST[s.d + 1];
            case 'strike': return Fight.guarding(s) ? 'в Стойку!' : (s.d === 2 ? 'меч −' : 'эфес −') + Fight.strikeDmg(s);
            case 'push': return 'враг → ' + FIGHT_DIST[s.d + 1];
            case 'counter': return Fight.intent(s).stance ? 'в Стойку!' : 'весь ход · −' + p[e.counter];
            case 'grab': return 'весь ход · ×2';
            case 'lamp': return '−' + p.lampDmg + ' и пропуск';
            default: return '';
        }
    }

    publish() {
        const s = this.s;
        window.__metrics = Object.assign(window.__metrics || {}, {
            scene: 'fight', enemy: s.enemyId, phase: s.phase, turn: s.turn, d: s.d, intent: s.foe.intent,
            breath: s.hero.breath, hero: { hp: s.hero.hp, rot: s.hero.rot, potions: s.hero.potions },
            foe: { hp: s.foe.hp, held: s.foe.held, grabbed: s.foe.grabbed, flee: s.foe.flee },
            lamp: s.lamp, counter: s.counter, undo: s.undo.length, busy: this.busy, outside: this.outside,
            preview: Fight.preview(s).slice(1).map(x => x.hp), stats: this.stats, seed: this.seed
        });
    }

    // --- The lamp under the cursor, skipping the enemy's turn ---------------------------

    bindPointer() {
        const canvas = this.dungeon.scene.getEngine().getRenderingCanvas();
        if (!canvas) return;
        this.canvas = canvas;
        canvas.addEventListener('pointermove', (e) => {
            const chain = this.view.chain;
            if (!this.active || this.panel || this.outside || !chain || !this.s) { this.setLampHover(false); return; }
            this.setLampHover(chain.pick(e.offsetX, e.offsetY));
        });
        canvas.addEventListener('pointerleave', () => this.setLampHover(false));
        canvas.addEventListener('pointerdown', (e) => {
            if (!this.active || e.button !== 0) return;
            if (this.busy) { this.skip(); return; }
            if (this.lampHover) this.act('lamp');
        });
    }

    // The lamp warms up only when it can be dropped; the outcome line tells why not otherwise.
    setLampHover(on) {
        const was = this.lampHover;
        this.lampHover = on;
        const chain = this.view.chain;
        if (!chain || !this.s) return;
        const live = on && !this.busy && Fight.can(this.s, 'lamp').ok;
        chain.setHover(live);
        if (this.canvas) this.canvas.style.cursor = live ? 'pointer' : '';
        if (was !== on) this.refreshOutcome();
    }

    // --- Gym scaffolding ----------------------------------------------------------------

    later(delay, fn) {
        this.timeline.push({ t: this.clock + delay, fn });
    }

    update(dt) {
        const d = dt * this.timeScale;
        this.clock += d;
        const due = this.timeline.filter(k => k.t <= this.clock);
        this.timeline = this.timeline.filter(k => k.t > this.clock);
        for (const k of due) k.fn();
        if (this.foeHitT > 0 && (this.foeHitT -= dt) <= 0) this.show('fFoeHit', false);
        if (this.heroHitT > 0 && (this.heroHitT -= dt) <= 0) this.show('fHeroHit', false);
        if (this.hurtT > 0 && (this.hurtT -= dt) <= 0) this.show('fHurt', false);
        if (this.healT > 0 && (this.healT -= dt) <= 0 && this.s) this.refreshNumbers();
        this.view.update(d);
        if (this.overlay && this.s) this.drawOverlay();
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
                Digit3: () => this.restart('marauder'),
                Digit4: () => this.startSeries(),
                KeyT: () => { this.timeScale = this.timeScale === 1 ? 0.25 : 1; this.seal('Скорость анимации ×' + this.timeScale); },
                Tab: () => this.togglePanel(),
                KeyP: () => this.dumpTuning(),
                KeyO: () => this.toggleOverlay()
            };
            const play = {
                KeyW: () => this.act('forward'), KeyS: () => this.act('back'), Space: () => this.act('strike'),
                KeyF: () => this.act('push'), KeyC: () => this.act('counter'), KeyG: () => this.act('grab'),
                KeyL: () => this.act('lamp'), KeyQ: () => this.act('potion'), KeyZ: () => this.undo(),
                Backspace: () => this.undo(), Enter: () => this.endTurn(), NumpadEnter: () => this.endTurn()
            };
            if (this.busy && play[e.code]) { e.preventDefault(); this.skip(); return; }
            const fn = gym[e.code] || play[e.code];
            if (fn) { e.preventDefault(); fn(); }
        });
    }

    /** @returns {[string, string, number, number, number][]} key, label, min, max, step */
    static ranges() {
        return [
            ['heroHp', 'HP героя', 6, 60, 1], ['breath', 'Дыхание за ход', 1, 4, 1],
            ['swordDmg', 'Меч (Рядом)', 0, 6, 1], ['hiltDmg', 'Эфес (Клинч)', 0, 6, 1],
            ['counterDmg', 'Встречный', 0, 8, 1], ['lampDmg', 'Лампа', 0, 8, 1],
            ['potions', 'Зелья', 0, 5, 1], ['potionTickHp', 'Зелье: HP за порцию', 1, 6, 1], ['potionTicks', 'Зелье: порций', 1, 5, 1],
            ['goblinHp', 'Гоблин: HP', 2, 30, 1], ['goblinDash', 'Гоблин: рывок', 0, 8, 1], ['goblinThrow', 'Гоблин: нож броском', 0, 8, 1],
            ['goblinStep', 'Гоблин: подшаг', 0, 8, 1], ['goblinCut', 'Гоблин: режет', 0, 8, 1], ['goblinCutHop', 'Гоблин: полоснул', 0, 8, 1],
            ['goblinChase', 'Гоблин: вдогон', 0, 8, 1],
            ['rotterHp', 'Гнилец: HP', 2, 30, 1], ['rotterSword', 'Гнилец: меч по нему', 0, 6, 1], ['rotterHilt', 'Гнилец: эфес по нему', 0, 8, 1],
            ['rotterSpit', 'Гнилец: плевок', 0, 8, 1], ['rotterSwing', 'Гнилец: размах', 0, 12, 1], ['rotterBite', 'Гнилец: хватка', 0, 8, 1],
            ['rotterRot', 'Гнилец: Гниль', 0, 4, 1],
            ['marauderHp', 'Мародёр: HP', 2, 30, 1], ['marauderStrike', 'Мародёр: широкий удар', 0, 8, 1], ['marauderLunge', 'Мародёр: выпад', 0, 8, 1],
            ['marauderHilt', 'Мародёр: эфес', 0, 8, 1], ['marauderShove', 'Мародёр: отпихивает', 0, 8, 1],
            ['marauderRiposte', 'Мародёр: ответ из Стойки', 0, 8, 1], ['marauderFleeAt', 'Мародёр: бежит при HP', 0, 20, 1]
        ];
    }

    // Debug panel: live numbers (from the next fight, R). P copies them; the agent carries them
    // into Constants.js after the playtest.
    togglePanel() {
        if (this.panel) { this.panel.remove(); this.panel = null; return; }
        if (!Fight.tuning) Fight.tuning = Object.assign({}, Fight.params());
        const tuning = Fight.tuning;
        const d = document.createElement('div');
        d.style.cssText = 'position:fixed;right:12px;top:130px;width:300px;max-height:66vh;overflow:auto;z-index:2000;' +
            'background:rgba(12,10,11,.93);border:1px solid #a8803f;color:#e6d5b8;font:12px system-ui;padding:10px;';
        const head = document.createElement('div');
        head.textContent = 'Числа боя — Tab закрыть, P скопировать, R новый бой';
        head.style.marginBottom = '8px';
        d.appendChild(head);
        for (const [key, label, min, max, step] of FightScene.ranges()) {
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
        const json = JSON.stringify(Fight.params(), null, 2);
        console.log('TUNING M18 ' + json);
        try { navigator.clipboard.writeText(json).catch(() => {}); } catch (e) { /* no clipboard */ }
        this.seal('Числа скопированы (консоль и буфер обмена).');
    }

    toggleOverlay() {
        if (this.overlay) { this.overlay.remove(); this.overlay = null; return; }
        const d = document.createElement('div');
        d.style.cssText = 'position:fixed;left:12px;top:132px;z-index:2000;background:rgba(12,10,11,.8);' +
            'color:#9fd0a0;font:11px monospace;padding:6px 8px;white-space:pre;pointer-events:none;';
        document.body.appendChild(d);
        this.overlay = d;
    }

    drawOverlay() {
        const s = this.s, st = this.stats;
        this.overlay.textContent = 'seed ' + this.seed + '  turn ' + s.turn + '  d ' + s.d + '  phase ' + s.phase + '  intent ' + s.foe.intent +
            '\nbreath ' + s.hero.breath + '  undo ' + s.undo.length + '  counter ' + s.counter + '  lamp ' + s.lamp + '  ×' + this.timeScale +
            '  fps ' + Math.round(World3D.engine.getFps()) +
            '\nfights ' + st.fights + '  won ' + st.won + '  clean ' + st.clean + '  lost ' + st.lost + '  fled ' + st.fled +
            '  turns ' + st.turns + '  taken ' + st.taken + '  undos ' + st.undos;
    }
}
