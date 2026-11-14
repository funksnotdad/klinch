// BrawlScene.js — the «Зоны» exchange on screen (M19, BB-01 from brows-battles.md): Brawl.js rules,
// BrawlView, the HUD from UILayout.js (brawlHud). The gym (?scene=brawl) — a second fight built to
// compare with M18 «Дистанция» (?scene=duel), which it does not touch: one room, the same three
// enemies with their own habits, keys 1/2/3, a series of all three without rest (4), a tuning
// panel (Tab), a debug overlay (O), its own result screen.
// An exchange: the window opens with the enemy's order already fixed (only its tell shows); within
// ≤10 s you pick where to strike, what to cover and the main action; «Размен» (or the window
// running out) reveals both orders at once — on the two zone columns and on the figure — then the
// next window opens. The clock is the wall clock: a hidden tab does not stop it (BB-01 §5.2).
// Keys (physical codes): A/S/D/F — strike head/arms/body/legs, J/K/L/; — cover, Z X C V B N M , —
// the actions, Space or Enter — «Размен». Gym: 1 goblin, 2 rotter, 3 marauder, 4 series, R
// restart, T slow motion ×0.25 (the reveal only), Tab tuning (the window waits while it is open),
// P copy tuning, O overlay. The panel and the overlay are debug DOM, not game HUD.

/** HUD button id → main action. @type {[string, string][]} */
const BRAWL_ACT_BUTTONS = [['bActStrike', 'strike'], ['bActHeavy', 'heavy'], ['bActUnsettle', 'unsettle'], ['bActCover', 'cover'],
    ['bActRally', 'rally'], ['bActBreathe', 'breathe'], ['bActBandage', 'bandage'], ['bActAntidote', 'antidote']];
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
        /** The hero's order being chosen: zones are remembered between exchanges, the action is not. */
        this.order = { act: 'strike', atk: 'head', block: 'body' };
        this.mode = 'window';            // 'window' — choosing | 'reveal' — the exchange plays | 'result'
        this.deadline = 0;               // performance.now() ms when the window runs out
        this.windowLen = 10;
        this.lastTick = 0;
        this.pausedAt = 0;               // the debug panel holds the window: when it opened
        /** @type {{ t: number, fn: () => void }[]} */
        this.timeline = [];
        this.clock = 0;
        this.timeScale = 1;
        /** @type {{ k: number } | null} a gym series: goblin → rotter → marauder without rest */
        this.series = null;
        /** @type {Record<string, boolean>} */
        this.met = {};
        /** @type {string[]} */
        this.lines = [];
        this.hover = '';
        this.foeHitT = 0;
        this.heroHitT = 0;
        this.hurtT = 0;
        /** @type {{ heroHp: number, heroSt: number, foeHp: number, foeSt: number } | null} numbers the HUD shows while the exchange plays */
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

    // carry — the hero's HP, bandages and antidotes from the previous fight (a series).
    start(enemyId, carry) {
        const e = BRAWL_ENEMIES[enemyId];
        this.seed++;
        this.s = Brawl.start(enemyId, { seed: this.seed, hero: carry || null });
        this.timeline = [];
        this.lines = [];
        this.times = [];
        this.disp = null;
        this.view.spawn(enemyId);
        for (const id of ['bResultDim', 'bFoeHit', 'bHeroHit', 'bHurt']) this.show(id, false);
        this.log(e.name + ' — бой. Размен за ' + this.windowSec() + ' с.');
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
        this.log('Серия: гоблин → Гнилец → Мародёр, HP и бинты не восстанавливаются.');
        this.refresh();
    }

    windowSec() {
        return Math.max(1, Math.min(10, Brawl.params().windowSec));
    }

    // A new decision window: the enemy's order is fixed already (Brawl.plan), its tell shows.
    openWindow() {
        const s = this.s, v = Brawl.visible(s);
        this.mode = 'window';
        this.disp = null;
        this.order.act = 'strike';              // paid actions never repeat by themselves (BB-01 §5.3)
        this.windowLen = this.windowSec();
        this.deadline = performance.now() + this.windowLen * 1000;
        if (this.panel) this.pausedAt = performance.now();   // the debug panel holds a window opened under it
        this.lastTick = Math.ceil(this.windowLen);
        if (this.view.figure) this.view.figure.setPose(v.pose || BRAWL_ENEMIES[s.enemyId].pose, 0.3);
        if (v.act === 'windup') this.seal(BRAWL_SEAL_LINES.windup);
        else if (v.act === 'flee') this.seal(BRAWL_SEAL_LINES.flee);
        else if (v.buff === 'stance' && v.buffLeft === Brawl.params().marauderStanceRounds) this.seal(BRAWL_SEAL_LINES.stance);
        else if (s.hero.broken) this.seal(BRAWL_SEAL_LINES.broken);
        this.show('bReveal', false);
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
        if (!Brawl.attacks(this.order.act)) this.order.act = 'strike';   // a click on «Бить» means a blow
        this.view.sound('step');
        this.refresh();
    }

    pickBlock(zone) {
        if (!this.can()) return;
        if (this.s.hero.broken) { this.seal(BRAWL_SEAL_LINES.broken); return; }
        this.order.block = zone;
        this.view.sound('step');
        this.refresh();
    }

    pickAct(act) {
        if (!this.can()) return;
        const c = Brawl.can(this.s, act);
        if (!c.ok) { this.seal(BRAWL_ACTIONS[act].name + ': ' + c.reason + '.'); this.refresh(); return; }
        this.order.act = this.order.act === act && act !== 'strike' ? 'strike' : act;   // a second click takes it back
        this.view.sound('step');
        this.refresh();
    }

    // «Размен»: manual — the chosen order; the window ran out — null (Brawl: the free defence).
    commit(manual) {
        if (this.mode !== 'window' || !this.s || this.s.phase !== 'choose') return;
        if (manual && this.panel) return;
        const s = this.s, h = s.hero, f = s.foe;
        const used = this.windowLen - Math.max(0, (this.deadline - performance.now()) / 1000);
        if (manual) { this.times.push(used); this.stats.decisions.push(used); } else this.stats.timeouts++;
        this.disp = { heroHp: h.hp, heroSt: h.st, foeHp: f.hp, foeSt: f.st };
        const plan = f.plan, round = s.round;
        const ev = Brawl.resolve(s, manual ? Object.assign({}, this.order) : null);
        this.stats.exchanges++;
        this.mode = 'reveal';
        this.hover = '';
        this.playReveal(ev, plan, round);
        this.refresh();
    }

    // The exchange on screen: both orders open at once on the zone columns and on the figure, then
    // the blows land — yours first by a beat, his after — then the next window.
    playReveal(ev, plan, round) {
        const s = this.s, v = this.view, p = Brawl.params(), e = BRAWL_ENEMIES[s.enemyId], name = e.name;
        const last = s.history[s.history.length - 1], k = p.revealSec / 1.4;
        const heroEv = ev.find(x => x.type === 'heroStrike'), idle = ev.find(x => x.type === 'heroIdle');
        const foeEv = ev.filter(x => x.type === 'foeStrike'), timeout = ev.find(x => x.type === 'timeout');
        // His order revealed beside yours: brass — what he covered, red — where he struck.
        if (last.foe.block) this.show('bA' + BRAWL_ZONE_ID[last.foe.block] + 'Foe', true);
        for (const z of last.foe.atk) this.show('bD' + BRAWL_ZONE_ID[z] + 'Foe', true);
        this.text('bRevealHero', 'Вы: ' + this.heroWords(heroEv, idle, timeout, last.hero.block));
        this.text('bRevealFoe', name + ': ' + this.foeWords(foeEv, plan, last.foe.block));
        this.show('bReveal', true);
        this.log('Размен ' + round + (timeout ? ' — время вышло' : '') + '.');
        if (timeout) this.seal(timeout.n >= 2 ? BRAWL_SEAL_LINES.timeout2 : BRAWL_SEAL_LINES.timeout);
        v.sound('step');
        for (const x of ev) {
            if (x.type === 'bandage' || x.type === 'rally') { v.sound('potion'); this.log((x.type === 'bandage' ? 'Бинт' : 'Собрались') + ': +' + x.hp + ' HP' + (x.st ? ', +' + x.st + ' Ст.' : '')); }
            if (x.type === 'antidote') { v.sound('potion'); this.log('Противоядие: Гниль снята.'); }
            if (x.type === 'cover') this.log('Прикрылись: урон вполовину.');
        }
        // Your blow, a beat after the lock.
        if (heroEv) {
            this.later(0.16 * k, () => {
                v.strike();
                v.blow(!heroEv.blocked);
                if (heroEv.blocked) {
                    if (v.figure) v.figure.jolt();
                    v.showGuard(heroEv.zone, 0.9 * k + 0.3);
                    v.impact(0.1, 3, 'clash');
                    this.foeSt(heroEv.st);
                } else {
                    if (v.figure) v.figure.hit();
                    v.impact(heroEv.heavy ? 0.5 : 0.28, heroEv.heavy ? 6 : 3, 'strike');
                    this.foeHit(heroEv.dmg);
                }
            });
        }
        // His blows: the swing starts with yours, lands a moment later; the goblin's second knife follows.
        if (plan.strikes.length) {
            this.later(0.1 * k, () => v.attack(plan.strikes[0].zone, plan.act));
            if (plan.strikes.length > 1) this.later(0.3 * k, () => v.attack(plan.strikes[1].zone, plan.act));
            foeEv.forEach((x, i) => {
                this.later((0.36 + 0.18 * i) * k, () => {
                    if (x.blocked) { v.impact(0.08, 3, 'clash'); this.heroSt(x.st); }
                    else { v.impact(x.heavy ? 0.7 : 0.55, x.heavy ? 12 : 8, 'hit'); this.heroHit(x.dmg); }
                });
            });
        }
        // What the exchange left: tactics, Гниль, Азарт, a broken guard.
        this.later(0.7 * k, () => {
            for (const x of ev) {
                if (x.type === 'tactic') this.log('+1 ' + x.which + (x.which === 'A' ? ' — за попадание' : ' — за блок'));
                if (x.type === 'rot') this.log('Гниль: −' + p.rotterRotDmg + ' HP в конце ' + x.rounds + ' разменов.');
                if (x.type === 'poison') { this.heroHit(x.dmg); this.log('Гниль −' + x.dmg + (x.left ? ', ещё ' + x.left : '')); }
                if (x.type === 'fury') { this.log('Оба ножа прошли — Азарт.'); this.seal(BRAWL_SEAL_LINES.fury); }
                if (x.type === 'unsettled') { this.log('Настрой сбит: ' + BRAWL_BUFFS[x.buff] + ' снят.'); this.seal(BRAWL_SEAL_LINES.unsettled); }
                if (x.type === 'broken') { this.log(x.who === 'hero' ? 'Ваша Ст. 0 — следующий размен без блока.' : 'У врага Ст. 0 — следующий размен он без блока!'); if (x.who === 'hero') this.seal(BRAWL_SEAL_LINES.broken); }
                if (x.type === 'caught') { this.log('Подрезали ноги — не уйдёт.'); this.seal(BRAWL_SEAL_LINES.caught); }
            }
            this.disp = null;
            this.refresh();
        });
        const end = ev.find(x => x.type === 'end');
        if (end) {
            if (end.phase === 'won' || (end.phase === 'lost' && end.mutual)) this.later(0.8 * k, () => { if (v.figure) v.figure.setPose('dead', 0.5); });
            if (end.phase === 'lost') this.later(0.75 * k, () => v.impact(1, 14, 'hit'));
            if (end.phase === 'fled') this.later(0.8 * k, () => { if (v.figure) v.figure.setPose('stagger', 0.3); this.log('Мародёр ушёл с вашим мешком.'); });
            this.later(1.6 * k + 0.2, () => this.finishFight());
        } else this.later(p.revealSec, () => this.openWindow());
    }

    // «голова — прошло −12 · закрыт корпус»: your half of the reveal.
    heroWords(x, idle, timeout, block) {
        let w;
        if (x) {
            const what = x.act === 'heavy' ? 'тяжёлый ' : x.act === 'unsettle' ? 'сбить настрой ' : '';
            w = '⚔ ' + what + BRAWL_ZONE_TO[x.zone] + (x.blocked ? ' — в блок (ему −' + x.st + ' Ст.)'
                : ' — прошло −' + x.dmg + (x.armor ? ' (броня −' + x.armor + ')' : '') + (x.halved ? ' (Стойка: вполовину)' : ''));
        } else w = timeout ? 'время вышло — без удара' : BRAWL_ACTIONS[idle ? idle.act : 'none'].name.toLowerCase() + ', без удара';
        return w + ' · ' + (block ? '⛉ ' + BRAWL_ZONE_NAMES[block].toLowerCase() : 'без блока');
    }

    // «ноги — в блок · руки — прошло −6 · закрыл руки»: his half.
    foeWords(list, plan, block) {
        const parts = list.map(x => '⚔ ' + BRAWL_ZONE_TO[x.zone] + (x.blocked ? ' — в блок' : ' — прошло −' + x.dmg + (x.halved ? ' (прикрылись)' : '')));
        if (!list.length) parts.push(plan.act === 'windup' ? 'замах, без удара' : plan.act === 'flee' ? 'пятится, без удара' : 'без удара');
        return parts.join(' · ') + ' · ' + (block ? '⛉ ' + BRAWL_ZONE_NAMES[block].toLowerCase() : 'не закрывался');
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
        this.text('bResultText', 'Разменов: ' + s.history.length + ' · получено урона ' + s.taken + ' · HP ' + h.hp + ' / ' + h.hpMax + ' · бинты ' + h.bandages);
        const t = this.times.slice().sort((a, b) => a - b), timeouts = s.history.filter(x => x.timeout).length;
        this.text('bResultText2', t.length ? 'Решали в среднем ' + this.sec(t.reduce((a, b) => a + b, 0) / t.length) + ' с, дольше всего ' + this.sec(t[t.length - 1]) + ' с · таймаутов ' + timeouts
            : 'Ни одного решения вручную · таймаутов ' + timeouts);
        this.text('bResultSeal', 'Печать: ' + (s.phase === 'won' ? (clean ? BRAWL_SEAL_LINES.clean : BRAWL_SEAL_LINES.win)
            : s.phase === 'lost' ? (s.mutual ? BRAWL_SEAL_LINES.mutual : BRAWL_SEAL_LINES.death)
            : s.phase === 'fled' ? BRAWL_SEAL_LINES.fled : s.limit ? BRAWL_SEAL_LINES.limit : BRAWL_SEAL_LINES.retreat));
        const nextId = BRAWL_ORDER[(BRAWL_ORDER.indexOf(s.enemyId) + 1) % BRAWL_ORDER.length];
        const inSeries = this.series && s.phase === 'won' && this.series.k < BRAWL_ORDER.length - 1;
        this.text('bResultA', inSeries ? 'Дальше: ' + BRAWL_ENEMIES[BRAWL_ORDER[this.series.k + 1]].name : 'Ещё бой');
        this.text('bResultB', this.series ? 'Серия заново' : 'Дальше: ' + BRAWL_ENEMIES[nextId].name);
        this.seal('');
        this.show('bReveal', false);
        this.show('bResultDim', true);
        this.refresh();
    }

    onResultA() {
        const s = this.s;
        if (this.series && s.phase === 'won' && this.series.k < BRAWL_ORDER.length - 1) {
            const h = s.hero;
            this.series.k++;
            this.start(BRAWL_ORDER[this.series.k], { hp: h.hp, bandages: h.bandages, antidotes: h.antidotes });
            this.log('Серия: ' + (this.series.k + 1) + ' из ' + BRAWL_ORDER.length + ', без отдыха.');
            this.refresh();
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

    log(line) {
        this.lines.push(line);
        if (this.lines.length > 3) this.lines.shift();
        for (let k = 0; k < 3; k++) this.text('bLog' + (k + 1), this.lines[this.lines.length - 3 + k] || '');
    }

    // The order line: what «Размен» will do now.
    orderWords() {
        const s = this.s, o = this.order, h = s.hero, p = Brawl.params();
        const a = BRAWL_ACTIONS[o.act];
        let w = Brawl.attacks(o.act) ? a.name + ' ' + BRAWL_ZONE_TO[o.atk] + ' −' + Brawl.strikeDmg(s, o.act, o.atk) : this.actWords(o.act) + ', без удара';
        const closed = { head: 'закрыта', arms: 'закрыты', body: 'закрыт', legs: 'закрыты' }[o.block];
        w += ' · ' + (h.broken ? 'блок сорван' : closed + ' ' + BRAWL_ZONE_NAMES[o.block].toLowerCase());
        if (o.act === 'heavy') w += ' · −' + p.heavyA + ' A, −' + p.heavySt + ' Ст.';
        return w;
    }

    actWords(act) {
        const p = Brawl.params();
        switch (act) {
            case 'cover': return 'Прикрыться: урон ×' + (p.coverPct / 100).toString().replace('.', ',');
            case 'rally': return 'Собраться: +' + p.rallyHp + ' HP, +' + p.rallySt + ' Ст.';
            case 'breathe': return 'Перевести дух: +' + p.breatheSt + ' Ст.';
            case 'bandage': return 'Бинт: +' + p.bandageHp + ' HP';
            case 'antidote': return 'Противоядие: Гниль прочь';
            default: return BRAWL_ACTIONS[act].name;
        }
    }

    // Hovering a button: what it does, in one line.
    describe(id) {
        const s = this.s, p = Brawl.params(), e = BRAWL_ENEMIES[s.enemyId];
        if (id.startsWith('atk:')) {
            const z = id.slice(4), act = Brawl.attacks(this.order.act) ? this.order.act : 'strike', armor = e.armor[z] ? p[e.armor[z]] : 0;
            return 'Бить ' + BRAWL_ZONE_TO[z] + ': −' + Brawl.strikeDmg(s, act, z) + (armor ? ' (броня −' + armor + ')' : '') + ' · закроет эту зону — ему −' + (act === 'heavy' ? p.heavyBlockSt : p.blockSt) + ' Ст.';
        }
        if (id.startsWith('def:')) return 'Закрыть ' + BRAWL_ZONE_NAMES[id.slice(4)].toLowerCase() + ': удар туда — 0 HP и −' + p.blockSt + ' Ст. (тяжёлый −' + p.heavyBlockSt + '), +1 Z';
        if (id === 'commit') return 'Размен: оба приказа откроются сразу';
        const c = Brawl.can(s, id), a = BRAWL_ACTIONS[id];
        const what = {
            strike: 'Удар −' + p.weapon + ' в выбранную зону; попал — +1 A',
            heavy: 'Тяжёлый: −' + p.heavyDmg + ' вместо ' + p.weapon + '; в блок — ему −' + p.heavyBlockSt + ' Ст. · цена ' + p.heavyA + ' A и ' + p.heavySt + ' Ст.',
            unsettle: 'Сбить настрой: удар −' + p.weapon + '; попал — снимает Азарт, Замах или Стойку · цена ' + p.unsettleA + ' A + ' + p.unsettleZ + ' Z',
            cover: 'Прикрыться: без удара, урон по вам ×' + (p.coverPct / 100).toString().replace('.', ',') + ' · цена ' + p.coverZ + ' Z',
            rally: 'Собраться: без удара, +' + p.rallyHp + ' HP и +' + p.rallySt + ' Ст. · ' + p.rallyZ + ' Z, раз за бой',
            breathe: 'Перевести дух: без удара, +' + p.breatheSt + ' Ст. в конце размена',
            bandage: 'Бинт: без удара, +' + p.bandageHp + ' HP до ударов',
            antidote: 'Противоядие: без удара, снимает Гниль'
        }[id] || a.name;
        return what + (c.ok ? '' : ' — нельзя: ' + c.reason);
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
        for (const [id, act] of BRAWL_ACT_BUTTONS) { on(id, () => this.pickAct(act)); hover(id, act); }
        on('bCommit', () => this.commit(true));
        hover('bCommit', 'commit');
        on('bResultA', () => this.onResultA());
        on('bResultB', () => this.onResultB());
    }

    text(id, value) { const e = UI.get(id); if (e) e.setText(value); }
    bar(id, value) { const e = UI.get(id); if (e) e.setValue(value); }
    show(id, on) { const e = UI.get(id); if (e) e.show(on); }
    seal(line) { this.text('bSeal', line ? 'Печать: ' + line : ''); }

    foeHit(n) { if (this.disp) this.disp.foeHp -= n; this.text('bFoeHit', '−' + n); this.foeHitT = 0.9; this.show('bFoeHit', true); this.refreshNumbers(); }
    foeSt(n) { if (this.disp) this.disp.foeSt -= n; this.text('bFoeHit', 'блок · −' + n + ' Ст.'); this.foeHitT = 0.9; this.show('bFoeHit', true); this.refreshNumbers(); }
    heroHit(n) { if (this.disp) { this.disp.heroHp -= n; this.disp.heroSt -= n; } this.text('bHeroHit', '−' + n); this.heroHitT = 0.9; this.hurtT = 0.16; this.show('bHeroHit', true); this.show('bHurt', true); this.refreshNumbers(); }
    heroSt(n) { if (this.disp) this.disp.heroSt -= n; this.text('bHeroHit', 'блок · −' + n + ' Ст.'); this.heroHitT = 0.9; this.show('bHeroHit', true); this.refreshNumbers(); }

    refreshNumbers() {
        const s = this.s, h = s.hero, f = s.foe, e = BRAWL_ENEMIES[s.enemyId], q = this.disp;
        const hp = q ? Math.max(0, q.heroHp) : h.hp, st = q ? Math.max(0, q.heroSt) : h.st;
        const foeHp = q ? Math.max(0, q.foeHp) : f.hp, foeSt = q ? Math.max(0, q.foeSt) : f.st;
        this.text('bEnemyName', e.look === 'marauder' ? 'Мародёр — ваш мешок' : e.name);
        this.bar('bEnemyHp', foeHp / f.hpMax);
        this.text('bEnemyHpText', 'HP ' + foeHp + ' / ' + f.hpMax);
        this.bar('bEnemySt', foeSt / f.stMax);
        this.text('bEnemyStText', 'Ст. ' + foeSt + ' / ' + f.stMax);
        this.text('bEnemyTraits', e.traits);
        this.bar('bHeroHp', hp / h.hpMax);
        this.text('bHeroHpText', 'HP ' + hp + ' / ' + h.hpMax);
        this.bar('bHeroSt', st / h.stMax);
        this.text('bHeroStText', 'Ст. ' + st + ' / ' + h.stMax + (h.broken ? ' · срыв' : ''));
        const pips = (n) => '●'.repeat(n) + '○'.repeat(Math.max(0, Brawl.params().tacticMax - n));
        this.text('bHeroTac', 'A ' + pips(h.a) + '   Z ' + pips(h.z));
        this.text('bHeroBag', 'Бинт ×' + h.bandages + ' · Противоядие ×' + h.antidotes + (h.poison ? ' · Гниль ещё ' + h.poison : ''));
    }

    // The three last exchanges beside each zone: gold — good for you, red — bad, dim — information.
    refreshHistory() {
        const hist = this.s.history;
        for (const z of BRAWL_ZONES) {
            for (let n = 1; n <= 3; n++) {
                const x = hist[hist.length - n], Z = BRAWL_ZONE_ID[z];
                let a = ['', ''], d = ['', ''];
                if (x) {
                    // His body: your blow landed ✔ / hit his guard ⛉ (red) / he covered it, you struck elsewhere ⛉ (dim).
                    if (x.hero.atk === z) a = x.hero.landed ? ['✔', 'g'] : ['⛉', 'r'];
                    else if (x.foe.block === z) a = ['⛉', 'n'];
                    // You: his blow landed ✖ / you blocked it ⛉ (gold) / you covered it, he struck elsewhere ▫.
                    if (x.foe.landed.includes(z)) d = ['✖', 'r'];
                    else if (x.foe.atk.includes(z)) d = ['⛉', 'g'];
                    else if (x.hero.block === z) d = ['▫', 'n'];
                }
                for (const k of ['g', 'r', 'n']) {
                    this.show('bA' + Z + n + k, a[1] === k);
                    this.show('bD' + Z + n + k, d[1] === k);
                }
                if (a[1]) this.text('bA' + Z + n + a[1], a[0]);
                if (d[1]) this.text('bD' + Z + n + d[1], d[0]);
            }
        }
    }

    refreshHover() {
        if (!this.s) return;
        this.text('bHover', this.mode === 'window' && this.hover ? this.describe(this.hover) : '');
    }

    refresh() {
        const s = this.s, h = s.hero, live = this.mode === 'window' && s.phase === 'choose';
        this.refreshNumbers();
        this.refreshHistory();
        // What his body shows: frozen while an exchange plays — the next order is already fixed,
        // its tell belongs to the next window.
        if (this.mode === 'window') {
            const v = Brawl.visible(s);
            this.text('bRound', 'РАЗМЕН ' + s.round + ' · ЧТО ВИДНО');
            this.text('bTell', BRAWL_ENEMIES[s.enemyId].poses[v.pose] || '');
            this.text('bTell2', live ? v.tell : '');
            const state = [];
            if (v.buff) state.push(BRAWL_BUFFS[v.buff] + (v.buffLeft ? ' · ещё ' + v.buffLeft : ''));
            if (v.broken) state.push('блок сорван');
            this.text('bEnemyState', state.join(' · '));
        }
        // The order: selection frames, labels, the ring on the figure. While an exchange plays the
        // frames show what was really done (a timeout covers the body without a blow).
        const last = s.history[s.history.length - 1], played = this.mode !== 'window' && last;
        const o = played ? { act: last.hero.act, atk: last.hero.atk, block: last.hero.block } : this.order;
        const broken = played ? !last.hero.block : h.broken;
        const strikes = Brawl.attacks(o.act);
        for (const z of BRAWL_ZONES) {
            const Z = BRAWL_ZONE_ID[z];
            this.show('bA' + Z + 'Sel', strikes && o.atk === z);
            this.show('bD' + Z + 'Sel', !broken && o.block === z);
            this.text('bA' + Z, BRAWL_ZONE_NAMES[z] + ' · ' + 'ASDF'[BRAWL_ZONES.indexOf(z)] + (strikes && !played ? '  −' + Brawl.strikeDmg(s, o.act, z) : ''));
            this.text('bD' + Z, broken ? 'срыв' : BRAWL_ZONE_NAMES[z] + ' · ' + 'JKL;'[BRAWL_ZONES.indexOf(z)]);
        }
        this.text('bAHead', strikes ? 'БИТЬ ⚔ куда' : 'БИТЬ — нет удара');
        this.text('bDHead', broken ? 'ЗАКРЫТЬ — блок сорван' : 'ЗАКРЫТЬ ⛉ что');
        if (this.mode !== 'result') this.view.aim(strikes && live ? o.atk : this.mode === 'reveal' ? this.view.aimZone : '');
        for (const [id, act] of BRAWL_ACT_BUTTONS) {
            const c = Brawl.can(s, act), a = BRAWL_ACTIONS[act];
            this.show(id + 'Sel', o.act === act);
            this.text(id, (a.short || a.name) + ' · ' + a.label + '\n' + (c.ok ? this.effect(act) : c.reason));
        }
        this.text('bOrder', live ? this.orderWords() : '');
        this.show('bChoose', this.mode !== 'result');
        this.show('bCommit', live);
        this.show('bTimer', live);
        this.show('bTimerText', live);
        this.show('bGymHint', true);
        if (!live) this.show('bTimerRed', false);
        this.refreshHover();
        this.publish();
    }

    // The second line of an action button: what it gives and costs.
    effect(act) {
        const p = Brawl.params(), h = this.s.hero;
        switch (act) {
            case 'strike': return '−' + p.weapon + ' · +1 A';
            case 'heavy': return '−' + p.heavyDmg + ' · ' + p.heavyA + 'A ' + p.heavySt + 'Ст';
            case 'unsettle': return '−' + p.weapon + ' · ' + p.unsettleA + 'A ' + p.unsettleZ + 'Z';
            case 'cover': return 'урон ×½ · ' + p.coverZ + 'Z';
            case 'rally': return '+' + p.rallyHp + ' HP · ' + p.rallyZ + 'Z';
            case 'breathe': return '+' + p.breatheSt + ' Ст.';
            case 'bandage': return '+' + p.bandageHp + ' HP · ×' + h.bandages;
            case 'antidote': return 'Гниль прочь · ×' + h.antidotes;
            default: return '';
        }
    }

    publish() {
        const s = this.s, d = this.stats.decisions.slice().sort((a, b) => a - b);
        window.__metrics = Object.assign(window.__metrics || {}, {
            scene: 'brawl', enemy: s.enemyId, phase: s.phase, round: s.round, mode: this.mode,
            left: this.mode === 'window' ? Math.max(0, (this.deadline - performance.now()) / 1000) : 0,
            order: Object.assign({}, this.order), tell: Brawl.visible(s),
            hero: { hp: s.hero.hp, st: s.hero.st, a: s.hero.a, z: s.hero.z, bandages: s.hero.bandages, poison: s.hero.poison, broken: s.hero.broken },
            foe: { hp: s.foe.hp, st: s.foe.st, buff: s.foe.buff, broken: s.foe.broken },
            history: s.history.length, decisionMedian: d.length ? d[Math.floor(d.length / 2)] : 0, stats: this.stats, seed: this.seed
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
        if (this.mode === 'window' && !this.panel) this.tickWindow();
        if (this.foeHitT > 0 && (this.foeHitT -= dt) <= 0) this.show('bFoeHit', false);
        if (this.heroHitT > 0 && (this.heroHitT -= dt) <= 0) this.show('bHeroHit', false);
        if (this.hurtT > 0 && (this.hurtT -= dt) <= 0) this.show('bHurt', false);
        this.view.update(d);
        if (this.overlay && this.s) this.drawOverlay();
    }

    // The window's bar and seconds; the last BRAWL_URGENT_SEC — red and a tick each second.
    tickWindow() {
        const left = Math.max(0, (this.deadline - performance.now()) / 1000);
        const urgent = typeof BRAWL_URGENT_SEC !== 'undefined' ? BRAWL_URGENT_SEC : 3;
        const red = left <= urgent;
        this.bar('bTimer', left / this.windowLen);
        this.bar('bTimerRed', left / this.windowLen);
        this.show('bTimerRed', red);
        this.text('bTimerText', Math.ceil(left) + ' с');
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
            for (const [, act] of BRAWL_ACT_BUTTONS) play[BRAWL_ACTIONS[act].key] = () => this.pickAct(act);
            if (this.mode === 'reveal' && play[e.code]) { e.preventDefault(); this.skip(); return; }
            if (this.mode === 'result' && (e.code === 'Space' || e.code === 'Enter')) { e.preventDefault(); this.onResultA(); return; }
            const fn = gym[e.code] || play[e.code];
            if (fn) { e.preventDefault(); fn(); }
        });
    }

    /** @returns {[string, string, number, number, number][]} key, label, min, max, step */
    static ranges() {
        return [
            ['windowSec', 'Окно решения, с (не больше 10)', 3, 10, 0.5], ['revealSec', 'Раскрытие, с', 0.6, 3, 0.1],
            ['heroHp', 'HP героя', 30, 150, 5], ['heroSt', 'Стойкость героя', 20, 80, 2], ['weapon', 'Удар', 4, 20, 1],
            ['blockSt', 'Блок: −Ст.', 0, 10, 1], ['regenSt', 'Регенерация Ст.', 0, 12, 1], ['breatheSt', 'Перевести дух: Ст.', 4, 24, 1],
            ['heavyDmg', 'Тяжёлый удар', 10, 30, 1], ['coverPct', 'Прикрыться: % урона', 0, 100, 5],
            ['bandages', 'Бинты', 0, 5, 1], ['bandageHp', 'Бинт: HP', 5, 30, 1],
            ['goblinHp', 'Гоблин: HP', 10, 100, 2], ['goblinKnife', 'Гоблин: нож', 1, 15, 1], ['goblinHopPct', 'Гоблин: защита прыгает, %', 0, 100, 5],
            ['goblinFuryPct', 'Гоблин: Азарт, %', 0, 50, 5],
            ['rotterHp', 'Гнилец: HP', 10, 120, 2], ['rotterArmorBody', 'Гнилец: броня брюха', 0, 12, 1], ['rotterSpit', 'Гнилец: плевок', 0, 15, 1],
            ['rotterRotDmg', 'Гнилец: Гниль за размен', 0, 6, 1], ['rotterSwing', 'Гнилец: Размах', 6, 40, 1], ['rotterWindupPct', 'Гнилец: Замах, %', 0, 100, 5],
            ['marauderHp', 'Мародёр: HP', 10, 120, 2], ['marauderSword', 'Мародёр: меч', 1, 20, 1], ['marauderReadPct', 'Мародёр: читает вас, %', 0, 100, 5],
            ['marauderStanceAt', 'Мародёр: Стойка при HP', 0, 80, 1], ['marauderFleeAt', 'Мародёр: бежит при HP', 0, 60, 1]
        ];
    }

    // Debug panel: live numbers (enemy and hero numbers — from the next fight, R; the window — from
    // the next exchange). The open panel holds the window. P copies them; the agent carries them
    // into Constants.js after the playtest.
    togglePanel() {
        if (this.panel) {
            this.panel.remove();
            this.panel = null;
            if (this.pausedAt) { this.deadline += performance.now() - this.pausedAt; this.pausedAt = 0; }
            return;
        }
        if (this.mode === 'window') this.pausedAt = performance.now();
        if (!Brawl.tuning) Brawl.tuning = Object.assign({}, Brawl.params());
        const tuning = Brawl.tuning;
        const d = document.createElement('div');
        d.style.cssText = 'position:fixed;right:12px;top:130px;width:300px;max-height:66vh;overflow:auto;z-index:2000;' +
            'background:rgba(12,10,11,.93);border:1px solid #a8803f;color:#e6d5b8;font:12px system-ui;padding:10px;';
        const head = document.createElement('div');
        head.textContent = 'Числа размена — Tab закрыть (окно ждёт), P скопировать, R новый бой';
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
            '\nhero hp ' + s.hero.hp + ' st ' + s.hero.st + ' A ' + s.hero.a + ' Z ' + s.hero.z + '  foe hp ' + s.foe.hp + ' st ' + s.foe.st + ' ' + (s.foe.buff || '') +
            '\ndecisions ' + d.length + '  median ' + q(0.5) + ' s  p90 ' + q(0.9) + ' s  timeouts ' + st.timeouts +
            '\nfights ' + st.fights + '  won ' + st.won + '  clean ' + st.clean + '  lost ' + st.lost + '  fled ' + st.fled + '  retreats ' + st.retreats +
            '  exchanges ' + st.exchanges + '  taken ' + st.taken;
    }
}
