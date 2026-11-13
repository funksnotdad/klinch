// SortieScene.js — one descent (M05–M06): ExploreScene walking layout A or B of this Moon, the duel
// (DuelScene, embedded) right in the room — the enemy steps into the cell before the hero — the
// loot of the rooms, Привал that heals, the exit at the entrance and the Marauder with your bag.
// Money and death are Sortie.js; the flow between the town and the Vault is KlinchGame.
// sortieHud: the hero's HP and Стойкость, potions, the bag (M12: it rings on every step), the room
// action (take, mark the stairs, go up).

class SortieScene extends ExploreScene {
    /**
     * @param {{ dungeon: Dungeon3D, hero: FirstPerson }} app
     * @param {LevelDef} level
     * @param {KlinchGame} game
     */
    constructor(app, level, game) {
        super(app, level, { gym: false, restore: (s) => game.restoreMap(s) });
        this.game = game;
        this.profile = game.profile;
        this.sortie = game.sortie;
        this.duel = new DuelScene(app, level, { embedded: true, onEnd: (kind, ds) => this.onDuelEnd(kind, ds) });
        // Beaten enemies of this Moon lie where they fell; the Marauder carries your bag in G (M14).
        for (const room of Object.keys(this.enemies)) {
            if (this.profile.defeated[room]) this.enemies[room].setPose('dead', 0);
        }
        if (this.profile.marauder && this.enemies.G && !this.profile.defeated.G) {
            const old = this.enemies.G, d = (level.dummies || []).find(x => x.room === 'G');
            old.root.setEnabled(false);
            const p = this.dungeon.cellCenter(d.i, d.j);
            const m = new StandIn3D(this.dungeon.view, 'goblin', p.x, p.y, Dungeon3D.headingOf(d.facing), 'marauder');
            m.setPose(d.pose || 'overhead', 0);
            this.dungeon.dummies.push(m);
            this.enemies.G = m;
            const r = this.world.rooms.G;
            this.map.marks = [{ i: r.i, j: r.j, text: '◉ мешок' }];
        }
        for (const id of Object.keys(this.profile.taken)) {
            const src = SORTIE_SOURCES[id];
            if (src) this.arches.clearLoot(src.room);
        }
        this.show('sortieHud', true);
        this.seal(this.profile.marauder ? 'Ваш мешок у Мародёра — комната отмечена на карте.' : 'Спуск. Выход — во Входе, расчёт — наверху.');
        this.refresh();
    }

    dispose() {
        super.dispose();
        this.duel.active = false;
    }

    // --- The duel in the room --------------------------------------------------------

    showEncounter(room, enemy) {
        this.queue = [];
        this.encounter = room;
        const s = this.s, w = this.world;
        // The enemy steps into the cell before the hero; if that is not the room, the hero turns to it.
        let [dx, dy] = Explore.DIRS[s.facing];
        if (!(w.roomAt[s.j + dy] && w.roomAt[s.j + dy][s.i + dx] === room)) {
            const f = Explore.DIRS.findIndex(([x, y]) => w.roomAt[s.j + y] && w.roomAt[s.j + y][s.i + x] === room);
            if (f >= 0) { const d = (f - s.facing + 4) % 4; Explore.turn(s, d); this.hero.command(d === 3 ? 'left' : 'right'); if (d === 2) this.hero.command('right'); }
            [dx, dy] = Explore.DIRS[s.facing];
        }
        const dummy = this.enemies[room];
        if (dummy) dummy.root.setEnabled(false);
        const so = this.sortie, carry = { hp: so.hp, posture: so.posture, potions: so.potions, courses: so.courses };
        const resume = this.profile.duels[room] || null;
        if (resume) Object.assign(resume.hero, { hp: so.hp, posture: so.posture, potions: so.potions, courses: so.courses.slice() });
        const marauder = room === 'G' && !!this.profile.marauder;
        this.locked = true;
        this.setHover('');
        this.show('exploreHud', false);
        this.show('sortieHud', false);
        this.show('duelHud', true);
        this.duel.engage(enemy === 'rotter' ? 'rotter' : 'goblin', { i: s.i + dx, j: s.j + dy }, s.facing,
            { carry, resume, chain: !!(w.rooms[room] && w.rooms[room].chain), look: marauder ? 'marauder' : '' });
        if (marauder) this.duel.seal('Мародёр. На нём ваш мешок — тот самый ремень.');
    }

    onDuelEnd(kind, ds) {
        const room = this.encounter, so = this.sortie, h = ds.hero;
        so.hp = h.hp; so.posture = h.posture; so.potions = h.potions; so.courses = h.courses.slice();
        this.show('duelHud', false);
        this.show('exploreHud', true);
        this.show('sortieHud', true);
        this.encounter = '';
        this.locked = false;
        if (kind === 'lost') { this.locked = true; this.game.onDeath(room, ds); return; }
        if (kind === 'won') {
            this.profile.defeated[room] = true;
            this.s.defeated[room] = true;
            delete this.profile.duels[room];
            this.duel.view.detach();
            let line = 'Победа. ' + (this.world.rooms[room] ? this.world.rooms[room].name : '') + ' свободен.';
            if (room === 'G' && this.profile.marauder) {
                const coins = Sortie.recoverBag(this.profile, so);
                this.map.marks = [];
                line = 'Мародёр повержен. Мешок вернулся: ' + coins + ' серебра (в доход при выходе).';
                this.jingle(1);
            }
            this.seal(line);
        }
        if (kind === 'retreated') {
            this.profile.duels[room] = ds;
            const ev = Explore.step(this.world, this.s, true);
            if (ev[0].type === 'step') { this.hero.command('back'); this.afterStep(ev); }
            this.seal('Отступили. Враг ждёт — повторный вход продолжит бой.');
        }
        this.refresh();
    }

    // --- Room actions: loot, the stairs, the exit, Привал ---------------------------------

    roomAction() {
        const r = this.world.rooms[this.s.room];
        if (!r || this.encounter) return null;
        if (r.kind === 'exit') return { label: 'Подняться в Кромку · расчёт', fn: () => this.game.exitSortie() };
        if (r.kind === 'stairs' && !this.profile.depthOpen) return { label: 'Отметить спуск · глубина 2', fn: () => this.markStairs() };
        if (r.loot && (!this.world.enemies[r.id] || this.s.defeated[r.id])) {
            const can = Sortie.canTake(this.profile, r.loot), src = SORTIE_SOURCES[r.loot];
            if (can.ok) return { label: src.item ? 'Взять пакет железа (контракт)' : 'Взять: ' + src.name + ' · ' + src.coins + ' сер.', fn: () => this.take(r) };
        }
        return null;
    }

    take(r) {
        const got = Sortie.take(this.profile, this.sortie, r.loot);
        if (!got) return;
        this.arches.clearLoot(r.id);
        this.jingle(got.coins ? 0.9 : 0.4);
        this.seal(got.item ? 'Пакет железа для Радима — привязан к вам, смерть его не отнимет.' : '+' + got.coins + ' серебра в мешок. Мешок звенит громче.');
        this.refresh();
    }

    markStairs() {
        this.profile.depthOpen = true;
        this.seal('Лестница вниз отмечена: глубина 2 открыта (спуск — после P0).');
        this.refresh();
    }

    // Привал heals too: HP and Стойкость to the maximum, once a Moon (Sortie) and +1 Гнёт (Explore).
    rest() {
        const before = this.s.rested;
        super.rest();
        if (!before && this.s.rested) {
            Sortie.rest(this.profile, this.sortie);
            this.seal('Привал: HP и Стойкость полны. Гнёт растёт. Кострище этой Луны погасло.');
            this.refresh();
        }
    }

    // M12: the bag rings on every step — louder the heavier it is.
    afterStep(ev) {
        super.afterStep(ev);
        const coins = Sortie.bagCoins(this.sortie);
        if (coins > 0) this.jingle(Math.min(1, 0.15 + coins / 120));
    }

    jingle(volume) {
        try { Sound3D.play('assets/sounds/coins.wav', { volume }); } catch (e) { /* no audio */ }
    }

    refresh() {
        super.refresh();
        if (!this.sortie) return;          // the base constructor refreshes before this one is ready
        const so = this.sortie, p = this.profile;
        this.text('sHpText', 'HP ' + so.hp + ' / ' + so.hpMax);
        this.text('sPostText', 'Ст. ' + so.posture + ' / ' + so.postureMax);
        const hb = UI.get('sHpBar'), pb = UI.get('sPostBar');
        if (hb) hb.setValue(so.hp / so.hpMax);
        if (pb) pb.setValue(so.posture / so.postureMax);
        this.text('sPotions', 'Зелья: ' + so.potions + (so.courses.length ? ' · лечит ещё' : ''));
        const coins = Sortie.bagCoins(so);
        this.text('sBagText', coins ? 'Мешок: ' + coins + ' серебра' : 'Мешок: пусто');
        this.text('sBagText2', so.contract ? '✉ пакет железа (контракт)' : p.marauder ? '◉ мешок ' + p.marauder.coins + ' — у Мародёра' : '');
        this.text('sMoon', 'Луна ' + Klinch.roman(p.moon) + ' · долг ' + p.debt + ' · серебро ' + p.silver);
        const act = this.roomAction();
        this.show('sAct', !!act && !this.locked);
        if (act) { this.text('sAct', act.label); this.actFn = act.fn; }
    }

    bindUI() {
        super.bindUI();
        const e = UI.get('sAct');
        if (e) e.onClick(() => { if (!this.dead && !this.locked && this.actFn) this.actFn(); });
    }

    update(dt) {
        super.update(dt);
        this.duel.update(dt);
    }
}
