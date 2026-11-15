// SortieScene.js — one descent (M05–M06): ExploreScene walking layout A or B of this Moon, the fight
// «Зоны» (BrawlScene, embedded, #52/#56) right in the room — the enemy steps in front of the hero,
// the hands and the belt come from the town — the loot of the rooms, Привал that heals, the exit at
// the entrance and the Marauder with your bag. Money and death are Sortie.js; the flow between the
// town and the Vault is KlinchGame.
// sortieHud: the hero's HP, the belt, the bag (M12: it rings on every step), the room action (mark
// the stairs, go up), the tracked quest (M21). M20: the gear is the profile's (Inventory.js) — loot
// goes into the bag where it fits, the fight takes the belt's slots and gives back what is left; the
// Marauder's bag comes back into yours, what does not fit lies in G as a sack.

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
        this.fight = new BrawlScene(app, level, { embedded: true, onEnd: (kind, bs) => this.onFightEnd(kind, bs) });
        // Beaten enemies of this Moon lie where they fell; the Marauder carries your bag in G (M14).
        for (const room of Object.keys(this.enemies)) {
            if (this.profile.defeated[room]) this.enemies[room].setPose('dead', 0);
        }
        const mar = this.profile.marauder;
        if (mar && this.enemies.G && !this.profile.defeated.G) {
            const old = this.enemies.G, d = (level.dummies || []).find(x => x.room === 'G');
            old.root.setEnabled(false);
            const p = this.dungeon.cellCenter(d.i, d.j);
            const m = new StandIn3D(this.dungeon.view, 'goblin', p.x, p.y, Dungeon3D.headingOf(d.facing), 'marauder');
            m.setPose(d.pose || 'overhead', 0);
            this.dungeon.dummies.push(m);
            this.enemies.G = m;
            if (this.walkers.G) this.walkers.G.fig = m;          // he walks — and runs (#68)
            if (this.s.patrols.G) this.s.patrols.G.flee = true;
            const r = this.world.rooms.G;
            this.map.marks = [{ i: r.i, j: r.j, text: '◉ мешок' }];
        }
        // Containers opened this Moon (#61): chests stand open, emptied crates and sacks are gone.
        for (const [id, box] of Object.entries(this.profile.containers)) {
            if (!box) continue;
            if (id === 'marauder_sack') { if (box.items.length) this.dropSack(); continue; }
            this.arches.openLoot(id, true);
            if (box.look !== 'chest' && !box.items.length) this.arches.hideLoot(id);
        }
        this.show('sortieHud', true);
        const sack = this.profile.containers.marauder_sack;
        this.seal(mar ? 'Ваш мешок у Мародёра — он побежит: загоните его в тупик или отрежьте закрытой дверью.' : sack && sack.items.length ? 'Ваш мешок лежит в комнате Мародёра.' : 'Спуск. Выход — во Входе, расчёт — наверху.');
        this.refresh();
    }

    dispose() {
        super.dispose();
        this.fight.active = false;
    }

    // The beaten Marauder's sack lies in his room: a container to open (#61).
    dropSack() {
        if (this.world.loot.some(l => l.source === 'marauder_sack')) return;
        const d = (this.level.dummies || []).find(x => x.room === 'G');
        if (!d) return;
        const l = { source: 'marauder_sack', look: 'sack', i: d.i, j: d.j, dx: -0.25, dy: 0.25, facing: 0, room: 'G' };
        this.world.loot.push(l);
        this.arches.addLoot(l);
    }

    // --- The fight in the room -------------------------------------------------------

    showEncounter(room, enemy) {
        this.queue = [];
        this.encounter = room;
        const s = this.s, w = this.world;
        // The enemy steps into the cell before the hero; if that is not the room, the hero turns to it.
        // A patrol (M17): the hero turns to it — or, in his own cell, toward where it came from.
        let [dx, dy] = Explore.DIRS[s.facing];
        const ps = s.patrols[room];
        const near = ps && (ps.i === s.i && ps.j === s.j || Math.abs(ps.i - s.i) + Math.abs(ps.j - s.j) === 1);
        if (near) {
            const want = ps.i === s.i && ps.j === s.j ? (ps.facing + 2) % 4 : Explore.dirTo(s.i, s.j, ps.i, ps.j);
            const d = (want - s.facing + 4) % 4;
            if (d) { Explore.turn(s, d); this.hero.command(d === 3 ? 'left' : 'right'); if (d === 2) this.hero.command('right'); }
        } else if (!(w.roomAt[s.j + dy] && w.roomAt[s.j + dy][s.i + dx] === room)) {
            const f = Explore.DIRS.findIndex(([x, y]) => w.roomAt[s.j + y] && w.roomAt[s.j + y][s.i + x] === room);
            if (f >= 0) { const d = (f - s.facing + 4) % 4; Explore.turn(s, d); this.hero.command(d === 3 ? 'left' : 'right'); if (d === 2) this.hero.command('right'); }
            [dx, dy] = Explore.DIRS[s.facing];
        }
        const dummy = this.enemies[room];
        if (dummy) dummy.root.setEnabled(false);
        const so = this.sortie, marauder = room === 'G' && !!this.profile.marauder;
        this.locked = true;
        this.setHover('');
        this.show('exploreHud', false);
        this.show('sortieHud', false);
        this.fight.engage(marauder ? 'marauder' : enemy === 'rotter' ? 'rotter' : 'goblin', { i: s.i, j: s.j, facing: s.facing },
            { hero: { hp: so.hp, belt: this.profile.belt }, hands: this.profile.hands, resume: this.profile.duels[room] || null });
        if (marauder) this.fight.seal('Мародёр. На нём ваш мешок — тот самый ремень.');
    }

    // The fight is over: 'won' | 'lost' | 'retreated' (a step back, the enemy waits) | 'fled' (the
    // Marauder ran with your bag: gone this descent, back in his room the next one).
    onFightEnd(kind, bs) {
        const room = this.encounter, so = this.sortie, h = bs.hero;
        so.hp = h.hp;
        this.profile.belt = this.fight.beltSlots.slice();
        this.show('exploreHud', true);
        this.show('sortieHud', true);
        this.encounter = '';
        this.locked = false;
        if (kind === 'lost') { this.locked = true; this.game.onDeath(room, bs); return; }
        if (kind === 'won') {
            this.profile.defeated[room] = true;
            this.s.defeated[room] = true;
            delete this.profile.duels[room];
            this.fight.view.detach();
            let line = this.world.rooms[room] ? 'Победа. ' + this.world.rooms[room].name + ' свободен.' : 'Победа. Патруль больше не ходит.';
            if (room === 'G' && this.profile.marauder) {
                Sortie.dropBag(this.profile);
                this.map.marks = [];
                this.dropSack();
                line = 'Мародёр повержен. Ваш мешок лежит здесь — откройте его.';
                this.jingle(1);
            }
            this.seal(line);
        }
        if (kind === 'fled') {
            this.s.defeated[room] = true;          // this descent only: the profile does not count him beaten
            delete this.profile.duels[room];
            if (this.fight.view.figure) this.fight.view.figure.dispose();
            this.fight.view.detach();
            this.seal('Мародёр ушёл с вашим мешком. К следующему спуску он снова будет на своём месте.');
        }
        if (kind === 'retreated') {
            this.profile.duels[room] = bs;
            if (this.s.patrols[room]) this.s.waiting[room] = true;      // a patrol waits where it stood
            const ev = Explore.step(this.world, this.s, true);
            if (ev[0].type === 'step') { this.hero.command('back'); this.afterStep(ev); }
            this.seal('Отступили. Враг ждёт — повторный вход продолжит бой.');
        }
        this.refresh();
    }

    // --- Room actions: the stairs, the exit, Привал; loot is clicked in the world (#59) ----------

    roomAction() {
        const r = this.world.rooms[this.s.room];
        if (!r || this.encounter) return null;
        if (r.kind === 'exit') return { label: 'Подняться в Кромку · расчёт', fn: () => this.game.exitSortie() };
        if (r.kind === 'stairs' && !this.profile.depthOpen) return { label: 'Отметить спуск · глубина 2', fn: () => this.markStairs() };
        return null;
    }

    // A click on a container in reach (#61): it opens — its grid next to the bag in the hero window.
    takeLoot(l) {
        if (!this.game.heroWin.openBox(l.source)) return;
        if (!this.arches.loot[l.source] || !this.arches.loot[l.source].opened) {
            this.arches.openLoot(l.source);
            if (l.look === 'chest') try { Sound3D.play('assets/sounds/door.wav', { volume: 0.5 }); } catch (e) { /* no audio */ }
        }
    }

    // The container's window closed: an emptied crate or sack is carried off; the bag rings.
    afterBox(source) {
        const box = this.profile.containers[source];
        if (box && box.look !== 'chest' && !box.items.length) this.arches.hideLoot(source);
        const coins = Sortie.bagCoins(this.profile);
        if (coins > 0) this.jingle(Math.min(1, 0.2 + coins / 120));
        if (Sortie.carried(this.profile) && source === 'contract_f') this.seal('Пакет железа для Радима — в мешке, привязан: смерть его не отнимет.');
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
            this.seal('Привал: HP полны. Гнёт растёт. Кострище этой Луны погасло.');
            this.refresh();
        }
    }

    // M12: the bag rings on every step — louder the heavier it is.
    afterStep(ev) {
        super.afterStep(ev);
        const coins = Sortie.bagCoins(this.profile);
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
        const hb = UI.get('sHpBar');
        if (hb) hb.setValue(so.hp / so.hpMax);
        // the belt: three slots — a click or 1/2/3 uses one out of a fight (#62)
        p.belt.forEach((id, k) => { const it = id ? BRAWL_ITEM_DB[id] : null; this.text('sBelt' + k, (k + 1) + ' · ' + (it ? (it.short || it.name) + ' +' + it.heal : '—')); });
        const coins = Sortie.bagCoins(p), ip = Inventory.params();
        this.text('sBagText', 'Мешок ' + Inventory.used(p) + '/' + ip.w * ip.h + (coins ? ' · ' + coins + ' сер.' : ''));
        this.text('sBagText2', Sortie.carried(p) ? '✉ пакет железа (контракт)' : p.marauder ? '◉ ваш мешок — у Мародёра' : '');
        this.text('sMoon', 'Луна ' + Klinch.roman(p.moon) + ' · долг ' + p.debt);
        // M21: the tracked quest's current step in the corner
        const tl = this.game.heroWin ? this.game.heroWin.trackLine() : null;
        this.show('sQuest', !!tl);
        if (tl) {
            this.text('sQuestT', tl.title);
            this.text('sQuestS', Talk.wrap(tl.step, 30).split('\n').slice(0, 2).join('\n'));
        }
        const act = this.roomAction();
        this.show('sAct', !!act && !this.locked);
        if (act) { this.text('sAct', act.label); this.actFn = act.fn; }
    }

    // A belt slot used out of a fight (#62): heals now, the slot is empty.
    useBelt(k) {
        if (this.dead || this.locked || this.encounter) return;
        const id = this.profile.belt[k];
        if (!id) { this.seal('Слот ' + (k + 1) + ' пуст — пояс собирают в снаряжении (I).'); return; }
        const r = Sortie.useItem(this.profile, this.sortie, { belt: k });
        this.seal(r.ok ? Inventory.name(id) + ': +' + r.healed + ' HP.' : 'Не сейчас: ' + r.reason + '.');
        if (r.ok) try { Sound3D.play('assets/sounds/step.wav', { volume: 0.4 }); } catch (e) { /* no audio */ }
        this.refresh();
    }

    bindUI() {
        super.bindUI();
        for (let k = 0; k < 3; k++) { const b = UI.get('sBelt' + k); if (b) b.onClick(() => this.useBelt(k)); }
        window.addEventListener('keydown', (e) => {
            const k = ['Digit1', 'Digit2', 'Digit3'].indexOf(e.code);
            if (k >= 0 && !e.repeat && !this.dead && !this.locked && !this.fight.active) { e.preventDefault(); this.useBelt(k); }
        });
        const e = UI.get('sAct');
        if (e) e.onClick(() => { if (!this.dead && !this.locked && this.actFn) this.actFn(); });
    }

    update(dt) {
        super.update(dt);
        this.fight.update(dt);
    }
}
