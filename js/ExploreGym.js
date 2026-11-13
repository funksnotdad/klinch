// ExploreGym.js — the M03 gym (studioigor phase 6): layout A of the P0 sortie, walked with the
// mouse. Rules — Explore.js (the state decides at once, FirstPerson only animates, GDD §8.1);
// view — Dungeon3D + Arch3D (arches, doors, omens, props); HUD — UILayout.js exploreHud + InkMap.
// Forward is a click on the lit floor of the cell ahead (or on the door there — it opens); the
// arrows and «Назад» are always on screen; «Карта» opens the parchment, a click on an inked cell
// draws a route, «Идти» walks it step by step, «Стоп» halts. A room with a living enemy stops the
// hero; the duel joins the sortie in M05 — here «Победить (гим)» skips it.
// Keys (physical codes): W — forward, S — back, A/Q — left, D/E — right, M — map, Space — stop,
// Escape — close the map, R — restart the sortie, O — overlay.

class ExploreGym {
    /**
     * @param {{ dungeon: Dungeon3D, hero: FirstPerson }} app
     * @param {LevelDef} level
     */
    constructor(app, level) {
        this.dungeon = app.dungeon;
        this.hero = app.hero;
        this.level = level;
        this.world = Explore.build(level);
        this.s = Explore.start(this.world, level);
        this.arches = new Arch3D(this.dungeon, this.world);
        this.map = new InkMap(this.world, (i, j) => this.planRoute(i, j));
        /** @type {Record<string, StandIn3D>} the stand-in of each room's enemy */
        this.enemies = {};
        this.dungeon.dummies.forEach((f, k) => { const d = (level.dummies || [])[k]; if (d && d.room) this.enemies[d.room] = f; });
        /** @type {string[]} autopath moves left */
        this.queue = [];
        /** @type {number[][] | null} */
        this.route = null;
        this.pause = 0;
        this.hover = '';                // 'floor' | 'door' | ''
        this.encounter = '';            // the room whose enemy stopped the hero
        this.stats = { steps: 0, doors: 0, autopaths: 0, maps: 0 };
        /** @type {HTMLDivElement | null} */
        this.overlay = null;
        this.marker = this.makeMarker();
        this.show('duelHud', false);
        this.show('exploreHud', true);
        this.bindUI();
        this.bindKeys();
        this.bindPointer();
        this.seal('Вход открыт. Знамения над арками говорят, что за ними.');
        this.refresh();
    }

    // --- Moves (the rules first, the animation follows) --------------------------------------

    // One move may wait for the current animation; more clicks are dropped (no drift between them).
    canAct() {
        return !this.encounter && !this.map.isOpen && !(this.hero.move && this.hero.queued);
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
        if (!this.canAct() && !this.encounter) return;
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
        try { Sound3D.play('assets/sounds/door.wav'); } catch (e) { /* no audio */ }
        this.seal('Дверь открыта.');
        this.refresh();
    }

    afterStep(ev) {
        this.stats.steps++;
        try { Sound3D.play('assets/sounds/step_stone.mp3', { volume: 0.5 }); } catch (e) { /* no audio */ }
        for (const e of ev) {
            if (e.type === 'enterRoom') {
                const r = this.world.rooms[e.room];
                this.seal(e.first ? 'Новое помещение: ' + r.name + '.' : '');
            }
            if (e.type === 'encounter') this.showEncounter(e.room, e.enemy);
        }
        this.refresh();
    }

    // --- The encounter (the duel itself — M05) --------------------------------------------

    showEncounter(room, enemy) {
        this.queue = [];
        this.encounter = room;
        this.text('encTitle', 'Бой: ' + (enemy === 'rotter' ? 'Гнилец' : 'Гоблин-налётчик'));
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
            const dir = Explore.dirTo(i, j, ni, nj);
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
        if (this.encounter) return;
        if (this.map.isOpen) { this.closeMap(); return; }
        this.queue = [];
        this.stats.maps++;
        this.map.open(this.s);
        this.route = null;
        this.map.setRoute(null);
        this.show('mapGo', false);
        this.text('mapHint', 'Нажмите на клетку с тушью — проложу путь');
    }

    closeMap() {
        this.map.close();
        this.refresh();
    }

    // --- Pointer: the lit floor ahead and the door ----------------------------------------

    makeMarker() {
        const ring = BABYLON.MeshBuilder.CreateTorus('step-marker', { diameter: 210, thickness: 5, tessellation: 40 }, this.dungeon.scene);
        const m = new BABYLON.StandardMaterial('step-marker', this.dungeon.scene);
        m.disableLighting = true;
        m.emissiveColor = World3D.hexColor3(0xe0a35a);
        m.alpha = 0.55;
        ring.material = m;
        ring.isPickable = false;
        ring.isVisible = false;
        return ring;
    }

    bindPointer() {
        const canvas = this.dungeon.scene.getEngine().getRenderingCanvas();
        if (!canvas) return;
        this.canvas = canvas;
        canvas.addEventListener('pointermove', (e) => this.hoverAt(e.offsetX, e.offsetY));
        canvas.addEventListener('pointerleave', () => this.setHover(''));
        canvas.addEventListener('pointerdown', (e) => {
            if (e.button !== 0) return;
            this.hoverAt(e.offsetX, e.offsetY);
            if (this.hover === 'floor' || this.hover === 'door') this.forward();
        });
    }

    // What is under the cursor: the door ahead, or the floor of the cell ahead if it can be entered.
    hoverAt(px, py) {
        if (!this.canAct() || this.queue.length) { this.setHover(''); return; }
        const s = this.s, [dx, dy] = Explore.DIRS[s.facing], ai = s.i + dx, aj = s.j + dy;
        const door = Explore.doorAhead(this.world, s);
        if (door && this.arches.pickDoor(px, py) === door.id) { this.setHover('door'); return; }
        const r = this.dungeon.scene.pick(px, py, (m) => m === this.dungeon.floor);
        if (r && r.hit && r.pickedPoint) {
            const cell = this.dungeon.c.cell;
            const ci = Math.floor(r.pickedPoint.x / cell), cj = Math.floor(r.pickedPoint.z / cell);
            if (ci === ai && cj === aj && Explore.canStep(this.world, s, false).ok) { this.setHover('floor'); return; }
        }
        this.setHover('');
    }

    setHover(kind) {
        this.hover = kind;
        if (this.canvas) this.canvas.style.cursor = kind ? 'pointer' : '';
        this.placeMarker();
    }

    placeMarker() {
        const s = this.s, [dx, dy] = Explore.DIRS[s.facing];
        const on = this.hover === 'floor';
        this.marker.isVisible = on;
        if (on) {
            const p = this.dungeon.cellCenter(s.i + dx, s.j + dy);
            this.marker.position.set(p.x, 2, p.y);
        }
    }

    // --- HUD ----------------------------------------------------------------------------------

    bindUI() {
        const on = (id, fn) => { const e = UI.get(id); if (e) e.onClick(fn); };
        on('turnLeft', () => this.turn(-1));
        on('turnRight', () => this.turn(1));
        on('stepBack', () => this.back());
        on('mapBtn', () => this.toggleMap());
        on('mapClose', () => this.closeMap());
        on('mapGo', () => this.go());
        on('stopBtn', () => this.stop());
        on('encSkip', () => this.skipDuel());
        on('encBack', () => this.back());
    }

    text(id, v) { const e = UI.get(id); if (e) e.setText(v); }
    show(id, on) { const e = UI.get(id); if (e) e.show(on); }
    seal(line) { this.text('exSeal', line ? 'Печать: ' + line : ''); }

    omenLine(kinds) {
        return kinds.map(k => EXPLORE_OMENS[k].glyph + ' ' + EXPLORE_OMENS[k].name).join(' · ');
    }

    refresh() {
        const s = this.s, w = this.world;
        const room = w.rooms[s.room];
        this.text('roomName', room ? room.name : 'Коридор');
        // What lies right ahead through an arch, or what this room is.
        const [dx, dy] = Explore.DIRS[s.facing];
        const a = Explore.arch(w, s.i, s.j, s.i + dx, s.j + dy);
        const ahead = a ? Explore.omenFace(w, a, a.room === s.room) : null;
        this.text('roomOmens', ahead ? 'Впереди: ' + this.omenLine(ahead) : room ? this.omenLine(Explore.omensOf(w, s.room)) : '');
        const door = Explore.doorAhead(w, s);
        this.text('doorHint', door ? 'Дверь: ' + this.omenLine(Explore.omenFace(w, door, false)) + ' — клик по двери, чтобы открыть' : '');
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

    bindKeys() {
        window.addEventListener('keydown', (e) => {
            const t = /** @type {HTMLElement} */ (e.target);
            if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return;
            if (e.repeat) return;
            const map = {
                KeyW: () => this.forward(), ArrowUp: () => this.forward(),
                KeyS: () => this.back(), ArrowDown: () => this.back(),
                KeyA: () => this.turn(-1), KeyQ: () => this.turn(-1), ArrowLeft: () => this.turn(-1),
                KeyD: () => this.turn(1), KeyE: () => this.turn(1), ArrowRight: () => this.turn(1),
                KeyM: () => this.toggleMap(),
                Escape: () => { if (this.map.isOpen) this.closeMap(); },
                Space: () => this.stop(),
                KeyR: () => window.location.reload(),
                KeyO: () => this.toggleOverlay()
            };
            const fn = map[e.code];
            if (fn) { e.preventDefault(); fn(); }
        });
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
