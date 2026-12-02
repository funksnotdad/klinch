// ExploreScene.js — walking a level with the mouse (M03–M04). gym (?scene=explore) — layout A
// with gym keys; the sortie (SortieScene, M05) extends it: opts.gym false, opts.restore fills the
// state from the Moon's memory, `locked` stops input while a duel or a report holds the screen. Rules — Explore.js (the state decides at once, FirstPerson only animates, GDD §8.1);
// view — Dungeon3D + Arch3D (arches, doors, omens, props); HUD — UILayout.js exploreHud + InkMap.
// #59: no omens on screen — a room is a surprise; loot stands in the halls: a click on a chest in
// reach takes it (takeLoot — the sortie pays, the gym only opens it); a seam is found closed by
// walking into it. Forward is a click on the lit floor of the cell ahead (or on the door there — it opens); the
// arrows and «Назад» are always on screen; «Карта» opens the parchment, a click on an inked cell
// draws a route, «Идти» walks it step by step, «Стоп» halts. A room with a living enemy stops the
// hero; the duel joins the sortie in M05 — here «Победить (гим)» skips it.
// M04: Чутьё on the HUD; at 3 the Шевеление warning (pair, countdown, exit direction), dust at both
// seams, then the slabs switch; «Привал» in the campfire room.
// Keys (physical codes): W — forward, S — back, A/Q — left, D/E — right, M — map, Space — stop,
// Escape — close the map, G — +1 Чутьё, K — the switch now, R — restart the sortie, O — overlay.

class ExploreScene {
    /**
     * @param {{ dungeon: Dungeon3D, hero: FirstPerson }} app
     * @param {LevelDef} level
     * @param {{ gym?: boolean, restore?: (s: any) => void }} [opts]
     */
    constructor(app, level, opts) {
        const o = opts || {};
        this.gym = o.gym !== false;
        this.dead = false;              // a disposed scene ignores input left on window and canvas
        this.locked = false;            // a duel or a report holds the screen
        this.dungeon = app.dungeon;
        this.hero = app.hero;
        this.level = level;
        this.world = Explore.build(level);
        this.s = Explore.start(this.world, level);
        if (o.restore) o.restore(this.s);
        this.arches = new Arch3D(this.dungeon, this.world);
        this.arches.addSeams(this.world.gates, this.s.gates);
        for (const id of Object.keys(this.s.open)) if (this.s.open[id]) this.arches.open(id, true);   // the Moon remembers open doors
        this.shiftShownT = 0;           // s the «Шевеление прошло» panel stays up
        this.map = new InkMap(this.world, (i, j) => this.planRoute(i, j));
        /** @type {Record<string, StandIn3D>} the stand-in of each room's enemy */
        this.enemies = {};
        this.dungeon.dummies.forEach((f, k) => { const d = (level.dummies || [])[k]; if (d && d.room) this.enemies[d.room] = f; });
        // M17 (#66): the patrols — a figure each, sliding from cell to cell as the rules move them
        /** @type {Record<string, { fig: StandIn3D, x0: number, y0: number, x1: number, y1: number, h0: number, h1: number, t: number, f0: number, f1: number, r0: boolean, r1: boolean, j: number, next?: Record<string, any>[], fast?: boolean, shape?: string }>} */
        this.walkers = {};
        for (const pt of this.world.patrols) {
            const ps = this.s.patrols[pt.id], p = this.dungeon.cellCenter(ps.i, ps.j), h = Dungeon3D.headingOf(ps.facing);
            // a room's guard (#68) walks in its own figure; a patrol gets one
            let fig = pt.guard ? this.enemies[pt.id] : null;
            if (!fig) {
                fig = new StandIn3D(this.dungeon.view, pt.kind || 'shnyr', p.x, p.y, h, pt.look);
                fig.setPose(pt.pose || 'overhead', 0);
                fig.root.position.y = p.h;
                this.dungeon.dummies.push(fig);
                this.enemies[pt.id] = fig;
            } else if (ps.i !== pt.route[0][0] || ps.j !== pt.route[0][1]) {
                // a guard away from his post (a restored sortie, #79): his figure stands where he is
                fig.root.position.x = p.x;
                fig.root.position.z = p.y;
                fig.root.position.y = p.h;
                fig.root.rotation.y = -h;
            }
            if (this.s.defeated[pt.id]) fig.setPose('dead', 0);
            this.walkers[pt.id] = { fig, x0: p.x, y0: p.y, x1: p.x, y1: p.y, h0: h, h1: h, t: 1, f0: p.h, f1: p.h, r0: false, r1: false, j: ps.j };
        }
        /** @type {string[]} autopath moves left */
        this.queue = [];
        /** @type {number[][] | null} */
        this.route = null;
        this.pause = 0;
        this.hover = '';                // 'floor' | 'door' | 'shut' | 'loot' | ''
        this.hoverDoor = '';            // an open door under the cursor (#61: a click shuts it)
        this.hoverLoot = '';            // the loot source under the cursor
        this.hoverFire = '';            // the campfire under the cursor (Fires.js)
        this.hoverLever = '';           // PT 2026-11-20: the lever (or hidden button) under the cursor
        this.encounter = '';            // the room whose enemy stopped the hero
        this.stats = { steps: 0, doors: 0, autopaths: 0, maps: 0, rests: 0, shifts: 0 };
        /** @type {HTMLDivElement | null} */
        this.overlay = null;
        this.show('duelHud', false);
        this.show('exploreHud', true);
        this.show('exHint', this.gym);
        /** every listener on what outlives the scene (the window, the canvas) takes this signal: dispose takes them off */
        this.ears = new AbortController();
        this.bindUI();
        this.bindKeys();
        this.bindPointer();
        this.seal('Вход открыт. Что за арками — увидите сами.');
        this.refresh();
    }

    // --- Moves (the rules first, the animation follows) --------------------------------------

    // One move may wait for the current animation; more clicks are dropped (no drift between them).
    canAct() {
        return !this.dead && !this.locked && !this.encounter && !this.map.isOpen && !(this.hero.move && this.hero.queued.length);
    }

    // (a listener left on the window holds the whole old scene in memory, its level with it: 2026-11-27)
    dispose() {
        this.dead = true;
        this.ears.abort();
        this.map.dispose();
    }

    forward() {
        if (!this.canAct()) return false;
        const door = Explore.doorAhead(this.world, this.s);
        if (door) { this.openDoor(); return false; }
        const ev = Explore.step(this.world, this.s, false);
        if (ev[0].type !== 'step') { this.seal('Дальше не пройти: ' + ev[0].reason + '.'); return false; }
        this.hero.command('forward');
        this.afterStep(ev);
        return true;
    }

    back() {
        if (this.dead || this.locked || (!this.canAct() && !this.encounter)) return;
        const ev = Explore.step(this.world, this.s, true);
        if (ev[0].type !== 'step') { this.seal('Назад не пройти: ' + ev[0].reason + '.'); return; }
        this.hideEncounter();
        this.hero.command('back');
        this.afterStep(ev);
    }

    turn(d) {
        if (!this.canAct()) return;
        Explore.turn(this.s, d);
        this.hero.command(d < 0 ? 'left' : 'right');
        this.refresh();
    }

    openDoor() {
        const ev = Explore.openDoor(this.world, this.s);
        if (!ev.length) return;
        this.arches.open(ev[0].arch);
        this.stats.doors++;
        const secret = this.world.arches.some(a => a.id === ev[0].arch && a.secret);
        Sfx.play(secret ? 'doorStone' : 'door');
        this.seal(secret ? 'Кладка подалась внутрь: за ней кто-то устроил тайник.' : 'Дверь открыта.');
        this.handle(ev);
        this.refresh();
        this.encounterIn(ev);
    }

    // A patrol's step on screen (M17): the figure slides to its new cell (as long as a hero's step)
    // and turns; its footsteps carry three cells — louder the nearer.
    walk(e) {
        const wk = this.walkers[e.id];
        if (!wk) return;
        // a run of several cells at once (the Shade breaking away) plays one cell after another
        if (e.run && wk.t < 1) { (wk.next = wk.next || []).push(e); return; }
        const p = this.dungeon.cellCenter(e.i, e.j), r = wk.fig.root;
        const level = this.level, ramp = !!level.storeys && Storeys.isRamp(level, e.i, e.j);
        // relief: steps by an edge lift the feet at the steps, not over the whole cell (the cell it leaves is where it was going)
        const pi = Math.floor(wk.x1 / this.dungeon.c.cell), pj = wk.j;
        const shape = level.rise && pj != null && Math.abs(e.i - pi) + Math.abs(e.j - pj) === 1 ? Storeys.edgeShape(level, pi, pj, e.i, e.j) : 'flat';
        Object.assign(wk, { x0: r.position.x, y0: r.position.z, x1: p.x, y1: p.y, h0: -r.rotation.y, h1: Dungeon3D.headingOf(e.facing), t: 0, fast: !!e.run, f0: wk.f1, f1: p.h, r0: wk.r1, r1: ramp, j: e.j, shape });
        // how far he sounds: over the plan, a floor counts as two cells
        const row = (j) => (level.storeys ? Storeys.fold(level, j) : j), lay = (j) => (level.storeys ? Storeys.layer(level, j) : 0);
        const d = Math.max(Math.abs(e.i - this.s.i), Math.abs(row(e.j) - row(this.s.j))) + 2 * Math.abs(lay(e.j) - lay(this.s.j));
        if (d <= 3 && !e.blocked) Sfx.play('walker', { volume: 0.25 + 0.6 * (3 - d) / 3 });
    }

    // A world action other than a step may bring a patrol to the hero: its fight starts.
    encounterIn(ev) {
        const e = ev.find(x => x.type === 'encounter');
        if (e && !this.encounter) this.showEncounter(e.room, e.enemy);
    }

    // An open door by the hero shut (#61): a world action, like opening.
    shutDoor(archId) {
        if (!this.canAct()) return;
        const ev = Explore.closeDoor(this.world, this.s, archId);
        if (!ev.length) return;
        this.arches.close(archId);
        Sfx.play('doorClose');
        this.seal('Дверь закрыта.');
        this.handle(ev);
        this.refresh();
        this.encounterIn(ev);
    }

    // Привал at the campfire: +1 Чутьё, once a sortie (HP and Стойкость return with the sortie, M05).
    rest() {
        if (!this.canAct()) return;
        const can = Explore.canRest(this.world, this.s);
        if (!can.ok) { this.seal('Привал нельзя: ' + can.reason + '.', 'rest'); return; }
        const ev = Explore.rest(this.world, this.s);
        this.stats.rests++;
        this.seal('Привал. Огонь погас до следующей Луны. Чутьё растёт.', 'rest');
        this.handle(ev);
        this.refresh();
        this.encounterIn(ev);
    }

    // M04 events of any world action: Чутьё, the warning, the countdown, the switch; M17 — patrols walk.
    handle(ev) {
        const w = this.world, sh = w.shift;
        for (const e of ev) {
            if (e.type === 'patrolMove') this.walk(e);
            if (e.type === 'chase' && !e.hunt) this.seal((typeof BRAWL_ENEMIES !== 'undefined' && BRAWL_ENEMIES[e.kind] ? BRAWL_ENEMIES[e.kind].short : 'Шнырь') + (e.heard ? ' услышал вас и идёт на звук.' : ' заметил вас и идёт следом.'), 'foes');
            if (e.type === 'hunt') { Sfx.play('hunt'); this.seal('Хранилище проснулось: все, кто жив на ярусе, идут к вам.', 'foes'); }
            // the Shade opens a door as she goes (PT 2026-11-20)
            if (e.type === 'walkerDoor') { this.arches.open(e.arch); Sfx.play('doorSmall', { volume: 0.6 }); }
            if (e.type === 'pressure' && e.pressure === 3) Sfx.play('sense');
            if (e.type === 'pressure') this.seal(e.by === 'fight' ? 'Новый бой, Чутьё ' + e.pressure + '.' : e.by === 'rest' ? 'Привал, Чутьё ' + e.pressure + '.' : 'Чутьё ' + e.pressure + '.', 'pressure');
            if (e.type === 'shiftWarn') {
                this.queue = [];
                this.arches.setDust(0.3);
                this.rumble(0.6);
                this.seal('Камень стонет. Где-то в Хранилище сыплется песок.', 'shift');
            }
            if (e.type === 'shiftTick') this.arches.setDust(1 - (e.left - 1) / Math.max(1, sh.countdown));
            if (e.type === 'shiftHeld') this.seal('Шов ждёт: вы стоите в проходе, который закроется.', 'shift');
            if (e.type === 'shift') {
                this.queue = [];
                for (const id of e.closed) this.arches.setSeam(id, false);
                for (const id of e.opened) this.arches.setSeam(id, true);
                this.arches.setDust(0);
                Sfx.play('shift');
                this.hero.shake(7, 0.35);
                this.stats.shifts++;
                this.shiftShownT = 4;
                this.seal('Шевеление: где-то сдвинулся камень.', 'shift');
                // GDD §8.4 invariant: every floor cell still leads to the entrance.
                let floor = 0;
                for (const row of w.rows) for (const ch of row) if ('.,:;=/'.includes(ch)) floor++;
                const reach = Object.keys(Explore.reachableAll(w, this.s.gates)).length;
                if (reach !== floor) console.error('Explore: после Шевеления ко входу ведут ' + reach + ' из ' + floor + ' клеток');
            }
        }
    }

    rumble(volume) {
        Sfx.play('rumble', { volume });
    }

    afterStep(ev) {
        this.stats.steps++;                // the footfalls sound in FirstPerson (M25)
        this.handle(ev);
        for (const e of ev) {
            if (e.type === 'step' && e.way === 'drop') this.landed(e);
            if (e.type === 'enterRoom') {
                this.chronRoom(this.world.rooms[e.room], e.first);
            }
            if (e.type === 'encounter') this.showEncounter(e.room, e.enemy);
        }
        this.refresh();
    }

    // Jumped down over a broken parapet (the sortie takes the HP).
    landed(e) {
        this.seal('Прыжок вниз. Колени гудят: ' + e.hurt + ' HP.');
    }

    // --- The encounter (the duel itself — M05) --------------------------------------------

    showEncounter(room, enemy) {
        this.queue = [];
        this.encounter = room;
        this.text('encTitle', 'Бой: ' + (enemy === 'rotter' ? 'Гнилец' : 'Шнырь'));
        this.show('encPanel', true);
        this.seal('Враг заметил вас. Движение остановлено до боя.');
    }

    hideEncounter() {
        this.encounter = '';
        this.show('encPanel', false);
    }

    skipDuel() {
        const room = this.encounter;
        if (!room) return;
        this.s.defeated[room] = true;
        const f = this.enemies[room];
        if (f) f.setPose('dead', 0.5);
        this.hideEncounter();
        this.seal('Гим: бой засчитан. Дорога свободна.');
        this.refresh();
    }

    // --- Autopath --------------------------------------------------------------------------

    planRoute(i, j) {
        const path = Explore.route(this.world, this.s, i, j);
        this.route = path && path.length ? path : null;
        this.map.setRoute(this.route);
        this.show('mapGo', !!this.route);
        this.text('mapHint', path === null ? 'Туда нет известного пути: только через тушь и открытые двери, мимо живых врагов'
            : !path.length ? 'Вы уже здесь' : 'Путь: ' + path.length + ' шаг. — «Идти»');
    }

    go() {
        if (!this.route) return;
        let f = this.s.facing, i = this.s.i, j = this.s.j;
        this.queue = [];
        for (const [ni, nj] of this.route) {
            const dir = Explore.dirTo(i, j, ni, nj, this.world);
            this.queue.push(...Explore.movesTo(f, dir));
            f = dir; i = ni; j = nj;
        }
        this.stats.autopaths++;
        this.route = null;
        this.map.setRoute(null);
        this.closeMap();
        this.seal('Иду по туши. «Стоп» — остановиться.');
    }

    stop() {
        if (!this.queue.length) return;
        this.queue = [];
        this.seal('Остановился.');
        this.refresh();
    }

    // --- Map --------------------------------------------------------------------------------

    toggleMap() {
        if (this.encounter || this.locked || this.dead) return;
        if (this.map.isOpen) { this.closeMap(); return; }
        this.queue = [];
        this.stats.maps++;
        Sfx.play('mapOpen');
        this.map.open(this.s);
        this.route = null;
        this.map.setRoute(null);
        this.show('mapGo', false);
        this.text('mapHint', this.map.floorLine() || 'Нажмите на клетку с тушью — проложу путь');
        const ex = this.escapeInfo();
        this.show('mapExit', !!ex);
        if (ex) this.text('mapExit', ex.label);
    }

    // «Идти к выходу» (PT 2026-11-20): the sortie simulates the way out; the gym has no exit to go to.
    /** @returns {{ label: string } | null} */
    escapeInfo() { return null; }
    escape() { /* the sortie (SortieScene) */ }

    // PT 2026-11-20: a lever pulled (a hidden button pressed) from its cell: the bridge goes down over
    // the pit, the grate goes up; a world action, like a door.
    pullLever(id) {
        if (!this.canAct()) return;
        const can = Explore.canPull(this.world, this.s, id);
        if (!can.ok) { if (can.reason) this.seal(can.reason[0].toUpperCase() + can.reason.slice(1) + '.'); return; }
        const g = Explore.lever(this.world, id), ev = Explore.pull(this.world, this.s, id);
        this.arches.setLever(id, true);
        Sfx.play(g.kind === 'bridge' ? 'lever' : g.kind === 'bolt' || g.kind === 'ladder' ? 'door' : 'grate');
        if (g.kind === 'sluice') this.rumble(0.7);
        this.seal(g.kind === 'bridge' ? 'Рычаг подался, цепь пошла. Мостки легли через яму.' : g.kind === 'sluice' ? 'Колесо пошло туго. Загудела вода, где-то поползли вверх доски.' + ((/** @type {any} */ (this.level).pool || {}).gate === id ?' Под площадью с шумом уходит вода из бассейна.' : '') : g.kind === 'bolt' ? 'Засов снят. Теперь здесь можно ходить в обе стороны, до новой Луны.' : g.kind === 'ladder' ? 'Лестница встала под люк. Наверх и обратно теперь можно без обхода, до новой Луны.' : g.far ? 'Рычаг пошёл вниз, под полом потянулась цепь. Далеко загремела решётка: ' + g.far + '.' : 'Камень ушёл в стену. Где-то рядом заскрипела решётка.');
        this.handle(ev);
        this.refresh();
        this.encounterIn(ev);
    }

    // A trap seen and in reach under the pointer (the sortie: SortieScene): its id or ''.
    trapUnder(px, py) { void px; void py; return ''; }
    disarmTrap(id) { void id; }

    // A campfire clicked (the sortie: SortieScene sits the hero down).
    sitBy(id) { void id; }

    // The exit gate clicked (the sortie: up and settled; the gym says where it is).
    exitGate(roomId) { this.seal('Ворота выхода: ' + (this.world.rooms[roomId] ? this.world.rooms[roomId].name : roomId) + '.'); }

    // The warning before the way out (the sortie: SortieScene); asked again — go.
    escapeAsk() { /* the sortie */ }
    escapeCancel() {
        this.asking = false;
        this.show('escAsk', false);
    }

    closeMap() {
        this.escapeCancel();
        if (this.map.isOpen) Sfx.play('mapClose');
        this.map.close();
        this.refresh();
    }

    // --- Loot (#59): a click on it, in reach ------------------------------------------------

    lootClick(id) {
        if (!this.canAct()) return;
        const l = this.world.loot.find(x => x.source === id);
        const can = Explore.lootReach(this.world, this.s, l);
        if (!can.ok) { this.seal('Не взять: ' + can.reason + '.'); return; }
        this.takeLoot(l);
    }

    // The gym only opens it; the sortie opens its grid (SortieScene).
    takeLoot(l) {
        this.arches.openLoot(l.source);
        Sfx.play('chest');
        this.seal('Гим: открыто.');
        this.refresh();
    }

    // --- Pointer: the lit floor ahead, the door, the loot -----------------------------------

    bindPointer() {
        const canvas = this.dungeon.scene.getEngine().getRenderingCanvas();
        if (!canvas) return;
        this.canvas = canvas;
        const own = { signal: this.ears.signal };
        canvas.addEventListener('pointermove', (e) => { if (!this.dead) this.hoverAt(e.offsetX, e.offsetY); }, own);
        canvas.addEventListener('pointerleave', () => { if (!this.dead) this.setHover(''); }, own);
        canvas.addEventListener('pointerdown', (e) => {
            if (e.button !== 0 || !this.canAct()) return;
            this.hoverAt(e.offsetX, e.offsetY);
            if (this.hover === 'loot') this.lootClick(this.hoverLoot);
            else if (this.hover === 'exit') this.exitGate(this.hoverExit);
            else if (this.hover === 'lever') this.pullLever(this.hoverLever);
            else if (this.hover === 'fire') this.sitBy(this.hoverFire);
            else if (this.hover === 'trap') this.disarmTrap(this.hoverTrap);
            else if (this.hover === 'shut') this.shutDoor(this.hoverDoor);
            else if (this.hover === 'left' || this.hover === 'right') this.turn(this.hover === 'left' ? -1 : 1);
            else if (this.hover === 'back') this.back();
            else this.forward();
        }, own);
    }

    // PT 2026-11-19: the screen is the controls, as in the prologue — its sides turn, its bottom
    // steps back, the rest steps forward (or opens the door ahead). No buttons, no ring on the floor.
    zoneAt(px, py) {
        const c = this.canvas, u = px / ((c && c.clientWidth) || 1), v = py / ((c && c.clientHeight) || 1);
        const side = typeof EXPLORE_TAP_SIDE !== 'undefined' ? EXPLORE_TAP_SIDE : 0.2;
        const low = typeof EXPLORE_TAP_BACK !== 'undefined' ? EXPLORE_TAP_BACK : 0.85;
        return u < side ? 'left' : u > 1 - side ? 'right' : v > low ? 'back' : 'forward';
    }

    // What a click here would do: take the loot, shut the open door by the hero, or the screen's
    // zone — turn, step back, step forward ('floor'), open the door ahead ('door'), nothing ('wall').
    hoverAt(px, py) {
        if (!this.canAct() || this.queue.length) { this.setHover(''); return; }
        const s = this.s;
        const loot = this.arches.pickLoot(px, py);
        if (loot) { this.hoverLoot = loot; this.setHover('loot'); return; }
        const gate = this.arches.pickExit(px, py);
        if (gate) { this.hoverExit = gate; this.setHover('exit'); return; }
        const lever = this.arches.pickLever(px, py);
        if (lever && !s.gates[lever]) { this.hoverLever = lever; this.setHover('lever'); return; }
        const fire = this.arches.pickFire(px, py);
        if (fire) { this.hoverFire = fire; this.setHover('fire'); return; }
        const trap = this.trapUnder(px, py);
        if (trap) { this.hoverTrap = trap; this.setHover('trap'); return; }
        const picked = this.arches.pickDoor(px, py), door = Explore.doorAhead(this.world, s);
        if (picked && !(door && picked === door.id) && Explore.canCloseDoor(this.world, s, picked)) { this.hoverDoor = picked; this.setHover('shut'); return; }
        const z = this.zoneAt(px, py);
        if (z !== 'forward') { this.setHover(z); return; }
        this.setHover(door ? 'door' : Explore.canStep(this.world, s, false).ok ? 'floor' : 'wall');
    }

    setHover(kind) {
        this.hover = kind;
        if (this.canvas) this.canvas.style.cursor = kind && kind !== 'wall' ? 'pointer' : '';
        // The loot glows when a click would take it.
        const l = kind === 'loot' ? this.world.loot.find(x => x.source === this.hoverLoot) : null;
        this.arches.glowLoot(l && Explore.lootReach(this.world, this.s, l).ok ? l.source : '');
        this.arches.glowExit(kind === 'exit' && this.s.room === this.hoverExit ? this.hoverExit : '');
        this.arches.glowFire(kind === 'fire' ? this.hoverFire : '');
        this.arches.glowLever(kind === 'lever' && Explore.canPull(this.world, this.s, this.hoverLever).ok ? this.hoverLever : '');
        this.placeMarker();
    }

    // The faint arrow of the zone under the cursor (a touch screen has no hover: none shows there).
    placeMarker() {
        this.show('tapLeft', this.hover === 'left');
        this.show('tapRight', this.hover === 'right');
        this.show('tapBack', this.hover === 'back');
    }

    // --- HUD ----------------------------------------------------------------------------------

    bindUI() {
        const on = (id, fn) => { const e = UI.get(id); if (e) e.onClick(fn); };
        on('turnLeft', () => this.turn(-1));
        on('turnRight', () => this.turn(1));
        on('stepBack', () => this.back());
        on('miniClick', () => this.toggleMap());     // #62: the minimap opens the map (and M)
        on('mapClose', () => this.closeMap());
        on('mapGo', () => this.go());
        on('mapExit', () => this.escapeAsk());
        on('escAskGo', () => this.escape());
        on('escAskNo', () => this.escapeCancel());
        on('stopBtn', () => this.stop());
        on('encSkip', () => this.skipDuel());
        on('restBtn', () => this.rest());
        on('encBack', () => this.back());
    }

    text(id, v) { const e = UI.get(id); if (e) e.setText(v); }
    show(id, on) { const e = UI.get(id); if (e) e.show(on); }
    // 2026-12-02 what used to be the Seal's line goes to the Chronicle: src — its source (Chronicle.js),
    // the hero's deeds by default.
    seal(line, src) { Chronicle.add(src || 'deed', line); }

    // The Chronicle: the room the hero is in, once per change (a corridor is its own source, off at first);
    // the landmark's side after a room's name.
    chronRoom(room, first) {
        const s = this.s, key = (this.level.tier || 1) + ':' + (room ? s.room : 'corr');
        if (room) Chronicle.state('room', key, (first ? 'Новое помещение: ' : '') + room.name, 'room');
        else Chronicle.state('room', key, 'Коридор', 'corridor');
        if (this.chronAt === key) return;
        this.chronAt = key;
        const v = room ? Vistas.line(this.world, this.level, s) : '';
        if (v) Chronicle.add('landmark', v);
    }

    omenLine(kinds) {
        return kinds.map(k => EXPLORE_OMENS[k].glyph + ' ' + EXPLORE_OMENS[k].name).join(' · ');
    }

    refresh() {
        const s = this.s, w = this.world, room = w.rooms[s.room];
        this.chronRoom(room, false);
        // #59: no omens — what lies ahead is seen, not read.
        const [dx, dy] = Explore.DIRS[s.facing];
        const way = Explore.link(w, s.i, s.j, s.facing);
        const door = Explore.doorAhead(w, s);
        const ahead = Explore.next(w, s.i, s.j, s.facing), g = Explore.gate(w, s.i, s.j, ahead[0], ahead[1]);
        const lv = g && g.lever && g.lever.i === s.i && g.lever.j === s.j;
        // Tier relief (2026-12-02): a ledge up, a channel with no bridge, an edge to jump off.
        const flat = !way && w.relief && Explore.isFloor(w, ahead[0], ahead[1]);
        const cut = flat ? Explore.edge(w, s.i, s.j, ahead[0], ahead[1]) : '';
        const jump = flat && !cut && Explore.edge(w, ahead[0], ahead[1], s.i, s.j) === 'ledge';
        this.text('doorHint', g && !s.gates[g.id] ? (g.kind === 'bridge' ? (lv ? 'Мостки подняты. Рычаг в стене рядом' : 'Мостки подняты, через яму не перейти')
            : g.kind === 'grate' ? 'Решётка опущена' : g.kind === 'sluice' ? (way && way.water ? (way.kind === 'drop' ? 'Парапет сломан. Внизу стоит вода, на дне видна решётка' : 'Скобы уходят под воду') : 'Доски держат воду. Её надо спустить') : g.kind === 'bolt' ? (lv ? 'Дверь на засове: клик по засову' : 'Дверь на засове с той стороны. Её можно открыть оттуда')
            : g.kind === 'ladder' ? (lv ? 'Лестница лежит у стены: клик, поставить к люку' : 'Люк в полу, лестницы под ним нет')
            : g.kind === 'crack' ? 'Стена в трещинах, за ней пусто. Клик: ударить, тяжёлым оружием быстрее' : 'Проход завален камнем')
            : Vistas.isWindow(w, s.i + dx, s.j + dy) ? 'Решётка вмурована в камень. Туда ведёт другой путь' : door && door.secret ? 'Кладка здесь свежее остальной — толкнуть?'
            : door ? 'Дверь — клик, чтобы открыть'
            : way && way.kind === 'ladder' ? (way.need ? (way.up ? 'Лестница наверх: клик, чтобы подняться' : 'Лестница вниз: клик, чтобы спуститься') : way.up ? 'Скобы наверх: клик, чтобы подняться' : 'Скобы вниз: клик, чтобы спуститься')
            : way && way.kind === 'drop' ? (way.water ? 'Парапет сломан. Прыжок в яму: ' + way.hurt + ' HP, обратно по скобам' : (way.hole ? 'Провал в полу' : 'Парапет сломан') + '. Прыжок вниз: ' + way.hurt + ' HP, обратно не залезть')
            : way && way.kind === 'stair' ? (way.up ? 'Ступени наверх' : 'Ступени вниз')
            : cut === 'bank' ? 'Канал. Мостика тут нет' : cut === 'ledge' ? 'Уступ. Ступени в другом месте'
            : jump ? 'Уступ вниз: можно спрыгнуть, обратно тут не залезть' : '');
        // Чутьё and the Шевеление warning.
        const max = typeof EXPLORE_PRESSURE_MAX !== 'undefined' ? EXPLORE_PRESSURE_MAX : 6;
        this.text('pressureTitle', 'Чутьё ' + s.pressure + ' / ' + max);
        // PT 2026-11-20: what Чутьё means now — how far the enemies hear the hero
        const hear = Explore.hearing(s);
        this.text('pressureNote', hear === Infinity ? 'все враги яруса идут к вам' : hear ? 'враги слышат вас за ' + hear + (hear % 10 === 1 && hear !== 11 ? ' клетку' : hear % 10 > 1 && hear % 10 < 5 && (hear < 12 || hear > 14) ? ' клетки' : ' клеток') : 'бой +1, костёр дотла +1');
        const bar = UI.get('pressureBar');
        if (bar) bar.setValue(s.pressure / max);
        const sh = w.shift;
        if (sh && s.shift.phase === 'warn') {
            this.text('shiftTitle', s.shift.left > 0 ? 'Шевеление через ' + s.shift.left + ' ' + (s.shift.left === 1 ? 'действие' : 'действия') : 'Шевеление ждёт: отойдите от шва');
            this.text('shiftText', 'Где-то сдвинется камень: один проход закроется, другой откроется');
            this.text('shiftExit', 'Выход: ' + Explore.exitDirection(w, s) + ' · считаются шаги, двери и Привал');
            this.show('shiftPanel', true);
        } else if (sh && s.shift.phase === 'done' && this.shiftShownT > 0) {
            this.text('shiftTitle', 'Шевеление прошло');
            this.text('shiftText', 'Где-то сдвинулся камень');
            this.text('shiftExit', 'Выход: ' + Explore.exitDirection(w, s));
            this.show('shiftPanel', true);
        } else this.show('shiftPanel', false);
        const restRoom = room && room.kind === 'rest';
        const rest = Explore.canRest(w, s);
        this.show('restBtn', !!restRoom && !this.encounter);
        if (restRoom) this.text('restBtn', rest.ok ? 'Привал · +1 Чутьё' : s.rested ? 'Привал: использован' : 'Привал: Чутьё ' + max);
        this.show('stopBtn', this.queue.length > 0);
        this.map.drawMini(s);
        if (this.map.isOpen) this.map.drawFull(s);
        this.placeMarker();
        this.publish();
    }

    publish() {
        const s = this.s;
        window.__metrics = Object.assign(window.__metrics || {}, {
            scene: 'explore', cell: [s.i, s.j], facing: s.facing, room: s.room,
            inked: Object.keys(s.inked).length, open: Object.keys(s.open).length, entered: Object.keys(s.entered),
            defeated: Object.keys(s.defeated), actions: s.actions, queue: this.queue.length,
            encounter: this.encounter, mapOpen: this.map.isOpen, stats: this.stats
        });
    }

    // --- Frame --------------------------------------------------------------------------------

    update(dt) {
        this.arches.update(dt);
        this.keepEye();
        for (const id in this.walkers) {
            const wk = this.walkers[id];
            if (wk.t >= 1 && wk.next && wk.next.length) this.walk(wk.next.shift());
            if (wk.t >= 1) continue;
            if (wk.f1 == null) wk.f0 = wk.f1 = wk.fig.root.position.y;
            const dur = (this.hero.stepSec || 0.5) * (wk.fast ? 0.6 : 1);
            wk.t = Math.min(1, wk.t + dt / dur);
            const e = wk.t * wk.t * (3 - 2 * wk.t);
            let dh = wk.h1 - wk.h0;
            while (dh > Math.PI) dh -= 2 * Math.PI;
            while (dh < -Math.PI) dh += 2 * Math.PI;
            wk.fig.root.position.x = wk.x0 + (wk.x1 - wk.x0) * e;
            wk.fig.root.position.z = wk.y0 + (wk.y1 - wk.y0) * e;
            // M25: it walks in strides too — a bounce per stride, not a glide
            const foot = wk.f0 === wk.f1 ? wk.f1 : wk.shape && wk.shape !== 'flat' && !wk.r0 && !wk.r1
                ? Storeys.alongEdge(wk.f0, wk.f1, wk.shape, e, this.dungeon.c.cell) : Storeys.along(wk.f0, wk.r0, wk.f1, wk.r1, e);
            wk.fig.root.position.y = foot + (wk.t < 1 ? 3 * Math.abs(Math.sin(Math.PI * (this.hero.strides || 4) * e)) : 0);
            wk.fig.root.rotation.y = -(wk.h0 + dh * Math.min(1, e * 2));
        }
        if (this.shiftShownT > 0) { this.shiftShownT -= dt; if (this.shiftShownT <= 0) this.refresh(); }
        // Autopath: the next move when the previous animation is over, after a short pause.
        if (this.queue.length && !this.hero.move && !this.encounter && !this.map.isOpen) {
            this.pause -= dt;
            if (this.pause <= 0) {
                this.pause = typeof EXPLORE_AUTOPATH_PAUSE !== 'undefined' ? EXPLORE_AUTOPATH_PAUSE : 0.05;
                const m = this.queue.shift();
                if (m === 'left' || m === 'right') this.turn(m === 'left' ? -1 : 1);
                else if (!this.forward()) this.queue = [];
                if (!this.queue.length) this.refresh();
            }
        }
        if (this.overlay) this.overlay.textContent = 'cell ' + this.s.i + ',' + this.s.j + '  facing ' + this.s.facing +
            '  room ' + (this.s.room || '—') + '\nactions ' + this.s.actions + '  inked ' + Object.keys(this.s.inked).length +
            '  queue ' + this.queue.length + '  fps ' + Math.round(World3D.engine.getFps());
    }

    // The eye at rest stands where the rules put the hero (PT 2026-11-19): if anything ever leaves
    // them apart — the fight would spawn off to the side, the lit cell ahead would be far away — it
    // is put back at once (and said in the console: that is a bug to find).
    keepEye() {
        const h = this.hero, s = this.s;
        if (h.move || h.queued.length || (h.i === s.i && h.j === s.j && h.facing === s.facing)) return;
        console.warn('ExploreScene: глаз (' + h.i + ',' + h.j + ' ' + h.facing + ') не там, где герой (' + s.i + ',' + s.j + ' ' + s.facing + ') — поставлен на место');
        h.place(s.i, s.j, s.facing);
        this.placeMarker();
    }

    bindKeys() {
        window.addEventListener('keydown', (e) => {
            const t = /** @type {HTMLElement} */ (e.target);
            if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return;
            if (e.repeat || this.dead || this.locked) return;
            // #81: the open parchment — WASD and the arrows move its window over a big level
            const pan = { KeyW: [0, -1], ArrowUp: [0, -1], KeyS: [0, 1], ArrowDown: [0, 1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] }[e.code];
            if (pan && this.map.isOpen) { e.preventDefault(); this.map.pan(pan[0], pan[1], this.s); return; }
            const gym = !this.gym ? {} : {
                KeyG: () => { this.handle(Explore.debugPressure(this.world, this.s, 1)); this.refresh(); },
                KeyK: () => { this.handle(Explore.debugShift(this.world, this.s)); this.refresh(); },
                KeyR: () => window.location.reload(),
                KeyO: () => this.toggleOverlay()
            };
            const map = {
                KeyW: () => this.forward(), ArrowUp: () => this.forward(),
                KeyS: () => this.back(), ArrowDown: () => this.back(),
                KeyA: () => this.turn(-1), KeyQ: () => this.turn(-1), ArrowLeft: () => this.turn(-1),
                KeyD: () => this.turn(1), KeyE: () => this.turn(1), ArrowRight: () => this.turn(1),
                KeyM: () => this.toggleMap(),
                // the other floors of the level on the open map
                PageUp: () => { if (this.map.isOpen) this.map.showFloor(1, this.s); },
                PageDown: () => { if (this.map.isOpen) this.map.showFloor(-1, this.s); },
                // «Идти к выходу» (PT 2026-11-20): only on the open map; first the warning, F again — go
                KeyF: () => { if (this.map.isOpen) this.escapeAsk(); },
                Escape: () => { if (this.asking) this.escapeCancel(); else if (this.map.isOpen) this.closeMap(); },
                Space: () => this.stop(),
                ...gym
            };
            const fn = map[e.code];
            if (fn) { e.preventDefault(); fn(); }
        }, { signal: this.ears.signal });
    }

    toggleOverlay() {
        if (this.overlay) { this.overlay.remove(); this.overlay = null; return; }
        const d = document.createElement('div');
        d.style.cssText = 'position:fixed;right:12px;bottom:100px;z-index:2000;background:rgba(12,10,11,.8);' +
            'color:#9fd0a0;font:11px monospace;padding:6px 8px;white-space:pre;pointer-events:none;';
        document.body.appendChild(d);
        this.overlay = d;
    }
}
