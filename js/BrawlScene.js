// BrawlScene.js — the «Зоны» exchange on screen (M19, BB-01 from brows-battles.md): Brawl.js rules,
// BrawlView, the HUD from UILayout.js (brawlHud). The gym (?scene=brawl) — a second fight built to
// compare with M18 «Дистанция» (?scene=duel), which it does not touch: one room, the same three
// enemies with their own ways to attack and defend, keys 1/2/3, a series of all three without rest
// (4), a tuning panel (Tab), a debug overlay (O), its own result screen.
// After PT-11 — the four zones only: pick where to strike and what to cover, «Размен» reveals both
// orders at once — on the two zone columns and on the figure — and the log says in words what each
// side did and what came of it. No timer by default (BRAWL_WINDOW_SEC = 0); the panel can turn a
// ≤10-s window back on — then the clock is the wall clock and a window that runs out covers the
// body without a blow (BB-01 §5.2).
// Keys (physical codes): A/S/D/F — strike head/arms/body/legs, J/K/L/; — cover, Space or Enter —
// «Размен». Gym: 1 goblin, 2 rotter, 3 marauder, 4 series, R restart, T slow motion ×0.25 (the
// reveal), Tab tuning (a running window waits while it is open), P copy tuning, O overlay. The
// panel and the overlay are debug DOM, not game HUD.

const BRAWL_ORDER = ['goblin', 'rotter', 'marauder'];
/** Zone → its letter in the HUD ids (bAH, bDL…). @type {Record<string, string>} */
const BRAWL_ZONE_ID = { head: 'H', arms: 'A', body: 'B', legs: 'L' };
const BRAWL_KEYS_ATK = ['KeyA', 'KeyS', 'KeyD', 'KeyF'];
const BRAWL_KEYS_DEF = ['KeyJ', 'KeyK', 'KeyL', 'Semicolon'];

class BrawlScene {
    /**
     * @param {{ dungeon: Dungeon3D, hero: FirstPerson }} app
     * @param {LevelDef} level
     * @param {{ seed?: number }} opts
     */
    constructor(app, level, opts) {
        const o = opts || {};
        this.dungeon = app.dungeon;
        this.hero = app.hero;
        this.view = new BrawlView(this.dungeon, this.hero, level.start);
        this.seed = (o.seed >>> 0) || 1;
        /** @type {any} */
        this.s = null;
        /** The hero's order: both zones are remembered from the last exchange. */
        this.order = { atk: 'head', block: 'body' };
        this.mode = 'window';            // 'window' — choosing | 'reveal' — the exchange plays | 'result'
        this.opened = 0;                 // performance.now() ms when the choice opened
        this.deadline = 0;               // ms when a timed window runs out; 0 — no timer
        this.windowLen = 0;
        this.lastTick = 0;
        this.pausedAt = 0;               // the debug panel holds a timed window: when it opened
        /** @type {{ t: number, fn: () => void }[]} */
        this.timeline = [];
        this.clock = 0;
        this.timeScale = 1;
        /** @type {{ k: number } | null} a gym series: goblin → rotter → marauder without rest */
        this.series = null;
        /** @type {Record<string, boolean>} */
        this.met = {};
        /** @type {{ hero: string, foe: string }[]} the log: one entry per exchange */
        this.entries = [];
        this.hover = '';
        this.foeHitT = 0;
        this.heroHitT = 0;
        this.hurtT = 0;
        /** @type {{ heroHp: number, foeHp: number } | null} numbers the HUD shows while the exchange plays */
        this.disp = null;
        /** @type {number[]} seconds each manual decision took (fight) */
        this.times = [];
        this.stats = { fights: 0, won: 0, lost: 0, fled: 0, retreats: 0, clean: 0, exchanges: 0, timeouts: 0, taken: 0, decisions: /** @type {number[]} */ ([]) };
        /** @type {HTMLDivElement | null} */
        this.panel = null;
        /** @type {HTMLDivElement | null} */
        this.overlay = null;
        this.bindUI();
        this.bindKeys();
        this.bindPointer();
        this.show('brawlHud', true);
        this.start('goblin');
    }

    // --- Fight flow --------------------------------------------------------------------

    // carry — the hero's HP from the previous fight (a series).
    start(enemyId, carry) {
        const e = BRAWL_ENEMIES[enemyId];
        this.seed++;
        this.s = Brawl.start(enemyId, { seed: this.seed, hero: carry || null });
        this.timeline = [];
        this.entries = [];
        this.times = [];
        this.disp = null;
        this.view.spawn(enemyId);
        for (const id of ['bResultDim', 'bFoeHit', 'bHeroHit', 'bHurt']) this.show(id, false);
        const first = !this.met[enemyId];
        this.met[enemyId] = true;
        this.seal(first ? e.first : '');
        this.openWindow();
    }

    restart(enemyId) {
        this.series = null;
        this.start(enemyId || this.s.enemyId);
    }

    startSeries() {
        this.series = { k: 0 };
        this.start(BRAWL_ORDER[0]);
        this.seal('Серия: гоблин → Гнилец → Мародёр, HP не восстанавливается.');
    }

    // A new choice: the enemy's order is fixed already (Brawl.plan), its pose and tell show.
    openWindow() {
        const s = this.s, v = Brawl.visible(s), now = performance.now();
        this.mode = 'window';
        this.disp = null;
        this.opened = now;
        this.windowLen = Math.max(0, Math.min(10, Brawl.params().windowSec));
        this.deadline = this.windowLen ? now + this.windowLen * 1000 : 0;
        if (this.panel && this.deadline) this.pausedAt = now;   // the debug panel holds a window opened under it
        this.lastTick = Math.ceil(this.windowLen);
        if (this.view.figure) this.view.figure.setPose(v.pose || BRAWL_ENEMIES[s.enemyId].pose, 0.3);
        if (v.act === 'windup') this.seal(BRAWL_SEAL_LINES.windup);
        else if (v.act === 'swing') this.seal('');
        for (const z of BRAWL_ZONES) { this.show('bA' + BRAWL_ZONE_ID[z] + 'Foe', false); this.show('bD' + BRAWL_ZONE_ID[z] + 'Foe', false); }
        this.view.showGuard('', 0);
        this.refresh();
    }

    can() {
        return this.mode === 'window' && !this.panel && this.s && this.s.phase === 'choose';
    }

    pickAtk(zone) {
        if (!this.can()) return;
        this.order.atk = zone;
        this.view.sound('step');
        this.refresh();
    }

    pickBlock(zone) {
        if (!this.can()) return;
        this.order.block = zone;
        this.view.sound('step');
        this.refresh();
    }

    // «Размен»: manual — the chosen order; a timed window ran out — null (Brawl: the free defence).
    commit(manual) {
        if (this.mode !== 'window' || !this.s || this.s.phase !== 'choose') return;
        if (manual && this.panel) return;
        const s = this.s;
        const used = (performance.now() - this.opened) / 1000;
        if (manual) { this.times.push(used); this.stats.decisions.push(used); } else this.stats.timeouts++;
        this.disp = { heroHp: s.hero.hp, foeHp: s.foe.hp };
        const plan = s.foe.plan;
        const ev = Brawl.resolve(s, manual ? Object.assign({}, this.order) : null);
        this.stats.exchanges++;
        this.mode = 'reveal';
        this.hover = '';
        this.playReveal(ev, plan);
        this.refresh();
    }

    // The exchange on screen: both orders open at once on the zone columns and on the figure, then
    // the blows land — yours first by a beat, his after — the log gets its two lines, then the
    // next choice.
    playReveal(ev, plan) {
        const s = this.s, v = this.view, p = Brawl.params(), k = p.revealSec / 1.4;
        const last = s.history[s.history.length - 1];
        const heroEv = ev.find(x => x.type === 'heroStrike'), foeEv = ev.filter(x => x.type === 'foeStrike');
        const timeout = ev.find(x => x.type === 'timeout');
        // His order revealed beside yours: brass — what he covered, red — where he struck.
        if (last.foe.block) this.show('bA' + BRAWL_ZONE_ID[last.foe.block] + 'Foe', true);
        for (const z of last.foe.atk) this.show('bD' + BRAWL_ZONE_ID[z] + 'Foe', true);
        this.entries.push(this.entry(last, plan, !!timeout));
        this.refreshLog();
        if (timeout) this.seal(timeout.n >= 2 ? BRAWL_SEAL_LINES.timeout2 : BRAWL_SEAL_LINES.timeout);
        v.sound('step');
        // Your blow, a beat after the lock.
        if (heroEv) {
            this.later(0.16 * k, () => {
                v.strike();
                v.blow(!heroEv.blocked);
                if (heroEv.blocked) {
                    if (v.figure) v.figure.jolt();
                    v.showGuard(heroEv.zone, 0.9 * k + 0.3);
                    v.impact(0.1, 3, 'clash');
                    this.flash('bFoeHit', 'в блок');
                } else {
                    if (v.figure) v.figure.hit();
                    v.impact(0.3, 3, 'strike');
                    if (this.disp) this.disp.foeHp -= heroEv.dmg;
                    this.flash('bFoeHit', '−' + heroEv.dmg);
                }
                this.refreshNumbers();
            });
        }
        // His blows: the swing starts with yours and lands a moment later; the second knife follows.
        if (plan.strikes.length) {
            this.later(0.1 * k, () => v.attack(plan.strikes[0].zone, plan.act));
            if (plan.strikes.length > 1) this.later(0.3 * k, () => v.attack(plan.strikes[1].zone, plan.act));
            foeEv.forEach((x, i) => {
                this.later((0.36 + 0.18 * i) * k, () => {
                    if (x.blocked) { v.impact(0.08, 3, 'clash'); this.flash('bHeroHit', 'блок'); }
                    else {
                        v.impact(x.heavy ? 0.7 : 0.55, x.heavy ? 12 : 8, 'hit');
                        if (this.disp) this.disp.heroHp -= x.dmg;
                        this.flash('bHeroHit', '−' + x.dmg);
                        this.hurtT = 0.16;
                        this.show('bHurt', true);
                    }
                    this.refreshNumbers();
                });
            });
        }
        this.later(0.7 * k, () => {
            for (const x of ev) {
                if (x.type === 'caught') this.seal(BRAWL_SEAL_LINES.caught);
                if (x.type === 'backing') this.seal(BRAWL_SEAL_LINES.flee);
            }
            this.disp = null;
            this.refreshNumbers();
        });
        const end = ev.find(x => x.type === 'end');
        if (end) {
            if (end.phase === 'won' || (end.phase === 'lost' && end.mutual)) this.later(0.8 * k, () => { if (v.figure) v.figure.setPose('dead', 0.5); });
            if (end.phase === 'lost') this.later(0.75 * k, () => v.impact(1, 14, 'hit'));
            if (end.phase === 'fled') this.later(0.8 * k, () => { if (v.figure) v.figure.setPose('stagger', 0.3); });
            this.later(1.6 * k + 0.2, () => this.finishFight());
        } else this.later(p.revealSec, () => this.openWindow());
    }

    // The log's two lines for one exchange: where you struck and covered and what came of it, then
    // the same for him.
    entry(x, plan, timeout) {
        const e = BRAWL_ENEMIES[this.s.enemyId];
        let hero = x.round + ' · Вы: ';
        if (!x.hero.atk) hero += timeout ? 'время вышло — не били' : 'не били';
        else hero += BRAWL_ZONE_TO[x.hero.atk] + (x.hero.landed ? ' — попали, −' + x.hero.dmg : ' — в его блок');
        if (x.foe.caught) hero += ', подрезали — не уйдёт';
        hero += ' · ' + (x.hero.block ? 'закрыли ' + BRAWL_ZONE_COVER[x.hero.block] : 'без блока');
        const blows = x.foe.atk.map(z => BRAWL_ZONE_TO[z] + (x.foe.landed.includes(z) ? ' — попал, −' + plan.strikes.find(k => k.zone === z).dmg : ' — в ваш блок'));
        if (!blows.length) blows.push(plan.act === 'windup' ? 'не бил — замах ' + (plan.half === 'high' ? 'вверх' : 'вниз') : plan.act === 'back' ? 'не бил — пятится к выходу' : 'не бил');
        const foe = '     ' + e.short + ': ' + blows.join(', ') + ' · ' + (x.foe.block ? 'закрыл ' + BRAWL_ZONE_COVER[x.foe.block] : 'не закрывался');
        return { hero, foe };
    }

    refreshLog() {
        const list = this.entries.slice(-3);
        while (list.length < 3) list.unshift({ hero: '', foe: '' });
        list.forEach((x, i) => { this.text('bLog' + (i * 2 + 1), x.hero); this.text('bLog' + (i * 2 + 2), x.foe); });
    }

    // A click or a key while the exchange plays: play the rest at once.
    skip() {
        if (this.mode !== 'reveal' || !this.timeline.length) return;
        let guard = 0;
        while (this.timeline.length && guard++ < 50) {
            const due = this.timeline;
            this.timeline = [];
            for (const k of due) k.fn();
        }
    }

    finishFight() {
        const s = this.s, h = s.hero, st = this.stats;
        this.mode = 'result';
        this.timeline = [];
        this.view.aim('');
        st.fights++;
        st.taken += s.taken;
        if (s.phase === 'won') { st.won++; if (s.taken === 0) st.clean++; }
        if (s.phase === 'lost') st.lost++;
        if (s.phase === 'fled') st.fled++;
        if (s.phase === 'retreated') st.retreats++;
        const clean = s.phase === 'won' && s.taken === 0;
        const title = s.phase === 'won' ? (clean ? 'Победа · Чисто' : 'Победа') : s.phase === 'lost' ? (s.mutual ? 'Взаимный нокаут' : 'Гибель')
            : s.phase === 'fled' ? 'Мародёр ушёл с мешком' : s.limit ? 'Отход: 24 размена' : 'Отход';
        this.text('bResultTitle', title);
        this.text('bResultText', 'Разменов: ' + s.history.length + ' · получено урона ' + s.taken + ' · нанесено ' + s.dealt + ' · HP ' + h.hp + ' / ' + h.hpMax);
        const t = this.times;
        this.text('bResultText2', t.length ? 'Решали в среднем ' + this.sec(t.reduce((a, b) => a + b, 0) / t.length) + ' с, дольше всего ' + this.sec(Math.max(...t)) + ' с' : '');
        this.text('bResultSeal', 'Печать: ' + (s.phase === 'won' ? (clean ? BRAWL_SEAL_LINES.clean : BRAWL_SEAL_LINES.win)
            : s.phase === 'lost' ? (s.mutual ? BRAWL_SEAL_LINES.mutual : BRAWL_SEAL_LINES.death)
            : s.phase === 'fled' ? BRAWL_SEAL_LINES.fled : s.limit ? BRAWL_SEAL_LINES.limit : BRAWL_SEAL_LINES.retreat));
        const nextId = BRAWL_ORDER[(BRAWL_ORDER.indexOf(s.enemyId) + 1) % BRAWL_ORDER.length];
        const inSeries = this.series && s.phase === 'won' && this.series.k < BRAWL_ORDER.length - 1;
        this.text('bResultA', inSeries ? 'Дальше: ' + BRAWL_ENEMIES[BRAWL_ORDER[this.series.k + 1]].name : 'Ещё бой');
        this.text('bResultB', this.series ? 'Серия заново' : 'Дальше: ' + BRAWL_ENEMIES[nextId].name);
        this.seal('');
        this.show('bResultDim', true);
        this.refresh();
    }

    onResultA() {
        const s = this.s;
        if (this.series && s.phase === 'won' && this.series.k < BRAWL_ORDER.length - 1) {
            this.series.k++;
            this.start(BRAWL_ORDER[this.series.k], { hp: s.hero.hp });
            this.seal('Серия: ' + (this.series.k + 1) + ' из ' + BRAWL_ORDER.length + ', без отдыха.');
            return;
        }
        if (this.series) { this.startSeries(); return; }
        this.restart();
    }

    onResultB() {
        if (this.series) { this.startSeries(); return; }
        this.restart(BRAWL_ORDER[(BRAWL_ORDER.indexOf(this.s.enemyId) + 1) % BRAWL_ORDER.length]);
    }

    // --- Words --------------------------------------------------------------------------

    sec(x) {
        return (Math.round(x * 10) / 10).toString().replace('.', ',');
    }

    // Hovering a zone: what striking or covering it does against this enemy.
    describe(id) {
        const s = this.s, p = Brawl.params(), e = BRAWL_ENEMIES[s.enemyId], z = id.slice(4);
        if (id === 'commit') return 'Размен: оба приказа откроются сразу';
        if (id.startsWith('atk:')) {
            const dmg = Brawl.strikeDmg(s, z);
            return 'Бить ' + BRAWL_ZONE_TO[z] + ': −' + dmg + (dmg < p.weapon ? ' вместо ' + p.weapon + ' — ' + (z === 'body' ? 'брюхо вязкое' : 'броня') : '') + ', если он эту зону не закроет';
        }
        if (!Brawl.reaches(s, z)) return e.short + ' до ' + (z === 'head' ? 'головы' : BRAWL_ZONE_COVER[z]) + ' не достаёт — закрывать незачем';
        return 'Закрыть ' + BRAWL_ZONE_COVER[z] + ': его удар туда не пройдёт';
    }

    // --- HUD (UILayout.js elements only) ------------------------------------------------

    bindUI() {
        const on = (id, fn) => { const e = UI.get(id); if (e) e.onClick(fn); };
        const hover = (id, key) => {
            const e = UI.get(id);
            if (!e) return;
            e.el.addEventListener('mouseenter', () => { this.hover = key; this.refreshHover(); });
            e.el.addEventListener('mouseleave', () => { if (this.hover === key) { this.hover = ''; this.refreshHover(); } });
        };
        for (const z of BRAWL_ZONES) {
            on('bA' + BRAWL_ZONE_ID[z], () => this.pickAtk(z));
            on('bD' + BRAWL_ZONE_ID[z], () => this.pickBlock(z));
            hover('bA' + BRAWL_ZONE_ID[z], 'atk:' + z);
            hover('bD' + BRAWL_ZONE_ID[z], 'def:' + z);
        }
        on('bCommit', () => this.commit(true));
        hover('bCommit', 'commit');
        on('bResultA', () => this.onResultA());
        on('bResultB', () => this.onResultB());
    }

    text(id, value) { const e = UI.get(id); if (e) e.setText(value); }
    bar(id, value) { const e = UI.get(id); if (e) e.setValue(value); }
    show(id, on) { const e = UI.get(id); if (e) e.show(on); }
    seal(line) { this.text('bSeal', line ? 'Печать: ' + line : ''); }

    // A number over the figure or by the hero panel for a moment.
    flash(id, value) {
        this.text(id, value);
        this.show(id, true);
        if (id === 'bFoeHit') this.foeHitT = 0.9; else this.heroHitT = 0.9;
    }

    refreshNumbers() {
        const s = this.s, h = s.hero, f = s.foe, e = BRAWL_ENEMIES[s.enemyId], q = this.disp;
        const hp = q ? Math.max(0, q.heroHp) : h.hp, foeHp = q ? Math.max(0, q.foeHp) : f.hp;
        this.text('bEnemyName', e.look === 'marauder' ? 'Мародёр — ваш мешок' : e.name);
        this.bar('bEnemyHp', foeHp / f.hpMax);
        this.text('bEnemyHpText', 'HP ' + foeHp + ' / ' + f.hpMax);
        this.text('bEnemyAtk', 'Бьёт: ' + e.attack);
        this.text('bEnemyDef', 'Защита: ' + e.defense);
        this.bar('bHeroHp', hp / h.hpMax);
        this.text('bHeroHpText', 'HP ' + hp + ' / ' + h.hpMax);
    }

    refreshHover() {
        if (!this.s) return;
        this.text('bHover', this.mode === 'window' && this.hover ? this.describe(this.hover) : '');
    }

    refresh() {
        const s = this.s, live = this.mode === 'window' && s.phase === 'choose';
        this.refreshNumbers();
        this.refreshLog();
        // What his body shows: frozen while an exchange plays — the next order is already fixed,
        // its tell belongs to the next choice.
        if (this.mode === 'window') {
            const v = Brawl.visible(s), f = s.foe;
            this.text('bRound', 'РАЗМЕН ' + s.round + ' · ЧТО ВИДНО');
            this.text('bTell', BRAWL_ENEMIES[s.enemyId].poses[v.pose] || '');
            this.text('bTell2', live ? v.tell : '');
            this.text('bEnemyState', v.act === 'back' ? 'Пятится к выходу: ' + (f.flee === 1 ? 'уйдёт после этого размена' : 'уйдёт через ' + f.flee + ' размена') + ' — по ногам!'
                : f.caught ? 'Подрезан — уже не уйдёт' : v.act === 'windup' ? 'Замах ' + (v.half === 'high' ? 'вверх' : 'вниз') : v.act === 'swing' ? 'Размах!' : '');
        }
        // The order: selection frames and the ring on the figure. While an exchange plays the frames
        // show what was really done (a timeout covers the body without a blow).
        const last = s.history[s.history.length - 1], played = this.mode !== 'window' && last;
        const o = played ? { atk: last.hero.atk, block: last.hero.block } : this.order;
        for (const z of BRAWL_ZONES) {
            const Z = BRAWL_ZONE_ID[z], reach = Brawl.reaches(s, z);
            this.show('bA' + Z + 'Sel', o.atk === z);
            this.show('bD' + Z + 'Sel', o.block === z);
            this.text('bD' + Z, reach ? BRAWL_ZONE_NAMES[z] : BRAWL_ZONE_NAMES[z] + ' — не достанет');
        }
        if (this.mode !== 'result') this.view.aim(live ? o.atk : this.mode === 'reveal' ? this.view.aimZone : '');
        this.text('bOrder', live ? 'Бьёте ' + BRAWL_ZONE_TO[o.atk] + ' · закрываете ' + BRAWL_ZONE_COVER[o.block] : '');
        this.show('bChoose', this.mode !== 'result');
        this.show('bCommit', live);
        this.show('bTimer', live && this.deadline > 0);
        if (!live || !this.deadline) { this.show('bTimerRed', false); this.text('bCommit', 'РАЗМЕН · Пробел'); }
        this.refreshHover();
        this.publish();
    }

    publish() {
        const s = this.s, d = this.stats.decisions.slice().sort((a, b) => a - b);
        window.__metrics = Object.assign(window.__metrics || {}, {
            scene: 'brawl', enemy: s.enemyId, phase: s.phase, round: s.round, mode: this.mode,
            order: Object.assign({}, this.order), tell: Brawl.visible(s),
            hero: { hp: s.hero.hp }, foe: { hp: s.foe.hp, flee: s.foe.flee, caught: s.foe.caught },
            history: s.history.length, log: this.entries.slice(-3), decisionMedian: d.length ? d[Math.floor(d.length / 2)] : 0,
            stats: this.stats, seed: this.seed
        });
    }

    // --- The clock, skipping the reveal -------------------------------------------------

    bindPointer() {
        const canvas = this.dungeon.scene.getEngine().getRenderingCanvas();
        if (!canvas) return;
        canvas.addEventListener('pointerdown', (e) => { if (e.button === 0 && this.mode === 'reveal') this.skip(); });
    }

    later(delay, fn) {
        this.timeline.push({ t: this.clock + delay, fn });
    }

    update(dt) {
        const d = dt * this.timeScale;
        this.clock += d;
        const due = this.timeline.filter(k => k.t <= this.clock);
        this.timeline = this.timeline.filter(k => k.t > this.clock);
        for (const k of due) k.fn();
        if (this.mode === 'window' && this.deadline && !this.panel) this.tickWindow();
        if (this.foeHitT > 0 && (this.foeHitT -= dt) <= 0) this.show('bFoeHit', false);
        if (this.heroHitT > 0 && (this.heroHitT -= dt) <= 0) this.show('bHeroHit', false);
        if (this.hurtT > 0 && (this.hurtT -= dt) <= 0) this.show('bHurt', false);
        this.view.update(d);
        if (this.overlay && this.s) this.drawOverlay();
    }

    // A timed window (the panel's «Окно решения» > 0): the bar, the seconds on «Размен»; the last
    // BRAWL_URGENT_SEC — red and a tick each second; at zero — the free defence.
    tickWindow() {
        const left = Math.max(0, (this.deadline - performance.now()) / 1000);
        const red = left <= (typeof BRAWL_URGENT_SEC !== 'undefined' ? BRAWL_URGENT_SEC : 3);
        this.bar('bTimer', left / this.windowLen);
        this.bar('bTimerRed', left / this.windowLen);
        this.show('bTimerRed', red);
        this.text('bCommit', 'РАЗМЕН · Пробел · ' + Math.ceil(left) + ' с');
        const whole = Math.ceil(left);
        if (whole < this.lastTick) {
            this.lastTick = whole;
            if (red && whole > 0) this.view.sound('tick');
        }
        if (left <= 0) this.commit(false);
    }

    bindKeys() {
        window.addEventListener('keydown', (e) => {
            const t = /** @type {HTMLElement} */ (e.target);
            if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return;
            if (e.repeat) return;
            const gym = {
                KeyR: () => this.restart(),
                Digit1: () => this.restart('goblin'),
                Digit2: () => this.restart('rotter'),
                Digit3: () => this.restart('marauder'),
                Digit4: () => this.startSeries(),
                KeyT: () => { this.timeScale = this.timeScale === 1 ? 0.25 : 1; this.seal('Скорость раскрытия ×' + this.timeScale); },
                Tab: () => this.togglePanel(),
                KeyP: () => this.dumpTuning(),
                KeyO: () => this.toggleOverlay()
            };
            /** @type {Record<string, () => void>} */
            const play = { Space: () => this.commit(true), Enter: () => this.commit(true), NumpadEnter: () => this.commit(true) };
            BRAWL_KEYS_ATK.forEach((code, k) => { play[code] = () => this.pickAtk(BRAWL_ZONES[k]); });
            BRAWL_KEYS_DEF.forEach((code, k) => { play[code] = () => this.pickBlock(BRAWL_ZONES[k]); });
            if (this.mode === 'reveal' && play[e.code]) { e.preventDefault(); this.skip(); return; }
            if (this.mode === 'result' && (e.code === 'Space' || e.code === 'Enter')) { e.preventDefault(); this.onResultA(); return; }
            const fn = gym[e.code] || play[e.code];
            if (fn) { e.preventDefault(); fn(); }
        });
    }

    /** @returns {[string, string, number, number, number][]} key, label, min, max, step */
    static ranges() {
        return [
            ['windowSec', 'Окно решения, с (0 — без таймера, не больше 10)', 0, 10, 1], ['revealSec', 'Раскрытие, с', 0.6, 3, 0.1],
            ['heroHp', 'HP героя', 30, 150, 5], ['weapon', 'Удар героя', 4, 20, 1],
            ['goblinHp', 'Гоблин: HP', 10, 100, 2], ['goblinKnife', 'Гоблин: нож', 1, 15, 1], ['goblinHopPct', 'Гоблин: защита прыгает, %', 0, 100, 5],
            ['rotterHp', 'Гнилец: HP', 10, 120, 2], ['rotterArmorBody', 'Гнилец: брюхо гасит', 0, 12, 1], ['rotterSpit', 'Гнилец: плевок', 0, 15, 1],
            ['rotterSwing', 'Гнилец: размах', 6, 40, 1], ['rotterWindupPct', 'Гнилец: замах, %', 0, 100, 5],
            ['marauderHp', 'Мародёр: HP', 10, 120, 2], ['marauderSword', 'Мародёр: меч', 1, 20, 1], ['marauderReadPct', 'Мародёр: читает вас, %', 0, 100, 5],
            ['marauderFleePct', 'Мародёр: бежит при % HP', 0, 80, 5]
        ];
    }

    // Debug panel: live numbers (enemy and hero numbers — from the next fight, R; the window — from
    // the next choice). The open panel holds a running window. P copies them; the agent carries
    // them into Constants.js after the playtest.
    togglePanel() {
        if (this.panel) {
            this.panel.remove();
            this.panel = null;
            if (this.pausedAt) { this.deadline += performance.now() - this.pausedAt; this.pausedAt = 0; }
            return;
        }
        if (this.mode === 'window' && this.deadline) this.pausedAt = performance.now();
        if (!Brawl.tuning) Brawl.tuning = Object.assign({}, Brawl.params());
        const tuning = Brawl.tuning;
        const d = document.createElement('div');
        d.style.cssText = 'position:fixed;right:12px;top:130px;width:300px;max-height:66vh;overflow:auto;z-index:2000;' +
            'background:rgba(12,10,11,.93);border:1px solid #a8803f;color:#e6d5b8;font:12px system-ui;padding:10px;';
        const head = document.createElement('div');
        head.textContent = 'Числа размена — Tab закрыть, P скопировать, R новый бой';
        head.style.marginBottom = '8px';
        d.appendChild(head);
        for (const [key, label, min, max, step] of BrawlScene.ranges()) {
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
        const json = JSON.stringify(Brawl.params(), null, 2);
        console.log('TUNING M19 ' + json);
        try { navigator.clipboard.writeText(json).catch(() => {}); } catch (e) { /* no clipboard */ }
        this.seal('Числа скопированы (консоль и буфер обмена).');
    }

    toggleOverlay() {
        if (this.overlay) { this.overlay.remove(); this.overlay = null; return; }
        const d = document.createElement('div');
        d.style.cssText = 'position:fixed;left:12px;top:150px;z-index:2000;background:rgba(12,10,11,.8);' +
            'color:#9fd0a0;font:11px monospace;padding:6px 8px;white-space:pre;pointer-events:none;';
        document.body.appendChild(d);
        this.overlay = d;
    }

    drawOverlay() {
        const s = this.s, st = this.stats, d = st.decisions.slice().sort((a, b) => a - b);
        const q = (f) => d.length ? this.sec(d[Math.min(d.length - 1, Math.floor(f * d.length))]) : '—';
        this.overlay.textContent = 'seed ' + this.seed + '  round ' + s.round + '  phase ' + s.phase + '  mode ' + this.mode + '  ×' + this.timeScale +
            '  fps ' + Math.round(World3D.engine.getFps()) +
            '\nhero hp ' + s.hero.hp + '  foe hp ' + s.foe.hp + '  flee ' + s.foe.flee + (s.foe.caught ? ' caught' : '') +
            '\ndecisions ' + d.length + '  median ' + q(0.5) + ' s  p90 ' + q(0.9) + ' s  timeouts ' + st.timeouts +
            '\nfights ' + st.fights + '  won ' + st.won + '  clean ' + st.clean + '  lost ' + st.lost + '  fled ' + st.fled + '  retreats ' + st.retreats +
            '  exchanges ' + st.exchanges + '  taken ' + st.taken;
    }
}
