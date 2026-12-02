// SortieScene.js — one descent (M05–M06): ExploreScene walking layout A or B of this Moon, the fight
// «Зоны» (BrawlScene, embedded, #52/#56) right in the room — the enemy steps in front of the hero,
// the hands and the belt come from the town — the loot of the rooms, Привал that heals, the exit at
// the entrance and the Shade with your bag. Money and death are Sortie.js; the flow between the
// town and the Vault is KlinchGame.
// sortieHud: the hero's HP, the belt, the bag (M12: it rings on every step), the room action (mark
// the stairs, go up), the tracked quest (M21). M20: the gear is the profile's (Inventory.js) — loot
// goes into the bag where it fits, the fight takes the belt's slots and gives back what is left; the
// Shade's bag comes back into yours, what does not fit lies in G as a sack.

/** #82 the talk after a master of a tier is beaten, by his enemy id. @type {Record<string, string>} */
const SORTIE_BOSS_TALKS = { gatekeeper: 'gate_after', renye: 'renye_after', collector: 'collector_after', judge: 'judge_after' };

class SortieScene extends ExploreScene {
    /**
     * @param {{ dungeon: Dungeon3D, hero: FirstPerson }} app
     * @param {LevelDef} level
     * @param {KlinchGame} game
     * @param {any} [run] a sortie written mid-way (#79)
     * @param {string} [way] 'up' — come back up from the tier below: the hero stands at the stairs he went down by
     */
    // run — a sortie written mid-way (#79): its whole exploration state, the hero's cell, the fight.
    constructor(app, level, game, run, way) {
        super(app, level, { gym: false, restore: (s) => (run ? SortieScene.resume(s, run.explore) : game.restoreMap(s)) });
        this.game = game;
        this.profile = game.profile;
        this.sortie = game.sortie;
        /** @type {{ id: string, acc: number, wait: number, crackle: number, free?: boolean, turnAcc?: number } | null} sitting by a campfire (Fires.js) */
        this.sitting = null;
        for (const f of level.fires || []) this.arches.setFire(f.id, Fires.high(this.profile, f.id));
        // 2026-11-25 the traps of this Moon (Traps.js); what came of them already stays so
        this.traps = new Traps3D(this.dungeon, this.arches, level.traps || []);
        for (const t of level.traps || []) if (Traps.state(this.profile, t.id)) { this.traps.set(t.id, Traps.state(this.profile, t.id), true); if (t.kind === 'rot') this.openHole(t); }
        /** @type {{ t: number, trap: any, r: any, ev: any[], dead: boolean } | null} a trap went off under him, not shown yet */
        this.trapFx = null;
        // the levers of three and the slabs (Devices.js), as this Moon has them
        this.devices = new Devices3D(this.dungeon, this.arches, level);
        for (const g of this.world.gates) if (g.levers) this.devices.set(g.id, this.s.gates[g.id] ? [0, 1, 2] : (this.s.combo || {})[g.id] || [], true);
        for (const x of Devices.weigh(this.profile, this.world, this.s)) this.arches.setLever(x.id, x.open);
        // 2026-11-26 the three candles over a writing and the bowl (list 13, 17), as this Moon has them
        const sh = level.shrine;
        if (sh) {
            this.devices.setCandles([0, 1, 2].map(k => !Devices.out(this.profile, sh, k)));
            if (Devices.opened(this.profile, sh)) this.addNiche(Devices.niche(sh));
        }
        this.devices.setFed(Devices.fed(this.profile, level.altar));
        // 2026-11-26 the locks of this Moon (Locks.js, list 16): every chest, one door; their keys on walkers and behind stones
        this.world.locked = (id) => Traps.state(this.profile, id) !== 'off';
        this.locks = new Locks3D(this.dungeon, this.arches, level);
        for (const c of level.caches || []) if (Traps.state(this.profile, c.id) === 'off') this.locks.emptyCache(c.id, true);
        this.world.hush = () => Devices.hush(this.sortie);
        // 2026-11-26 the windows, the landmark and its sound (Vistas.js, list 2 and 3)
        this.vistas = new Vistas3D(this.dungeon, this.arches, level);
        this.beaconT = 2;
        this.vistaMark();
        this.pathMark(false);
        // 2026-11-26 gas, an etching water, burning oil (Hazards.js, list 21); the autopath goes round them
        this.hazards = new Hazards3D(this.dungeon, level);
        this.world.avoid = Hazards.avoid(level);
        // 2026-11-26 the flooded side passage, the statues and their fresco (Works3D: list 8, 15)
        this.works = new Works3D(this.dungeon, this.arches, level, this.profile, this.s.gates);
        if (level.statues && Statues.solved(this.profile, level.statues)) this.addNiche(Statues.niche(level.statues));
        // 2026-11-26 Каспар's rumour of a chest on this tier, this Moon (Trade.js, list 40)
        const rumor = Trade.rumorMark(this.profile, level.tier || 1);
        if (rumor) this.map.marks = this.map.marks.concat([rumor]);
        // 2026-11-26 (list 42) the chest a merchant's thing lies in, this Moon
        this.map.marks = this.map.marks.concat(Quests.marks(this.profile, level, level.tier || 1));
        // 2026-11-28 (list 50) the player's own marks: the right button on the parchment, kept for this layout and tier
        const pinTier = level.tier || 1;
        this.map.pins = Sortie.pins(this.profile, this.profile.layout, pinTier);
        this.map.onPin = (i, j) => {
            const r = Sortie.pin(this.profile, this.profile.layout, pinTier, i, j);
            if (r === 'full') this.text('mapHint', 'Меток на ярусе уже ' + Sortie.PINS_MAX + '. Снимите одну правой кнопкой');
            this.map.pins = Sortie.pins(this.profile, this.profile.layout, pinTier);
            GameLog.event('карта: метка', { i, j, r, n: this.map.pins.length });
            this.map.drawFull(this.s);
            this.checkpoint();
        };
        /** @type {{ t: number, e: any }[]} walkers caught by a trap, not there yet */
        this.snares = [];
        this.world.snare = (pt, ps, d, ev) => { if (!this.over) Traps.snare(this.profile, this.level, this.tier, this.world, this.s, pt, ps, d, ev); };
        for (const l of this.world.loot) if (Traps.mimicState(this.profile, l.source)) this.arches.mimic(l.source);
        this.over = false;                 // a death or an exit is written: the sortie no longer writes itself
        /** @type {any} the death applied at the fatal exchange (a reload under the reveal cannot undo it) */
        this.deathRec = null;
        this.encounterKind = '';
        this.fight = new BrawlScene(app, level, { embedded: true, onEnd: (kind, bs) => this.onFightEnd(kind, bs), onExchange: (bs) => this.onExchange(bs) });
        if (run) this.hero.place(this.s.i, this.s.j, this.s.facing);
        // #82 the tier: its number, the lair where the Shade waits with your bag on it
        this.tier = level.tier || 1;
        const lr = (level.rooms || []).find(r => r.lair);
        this.lair = lr ? lr.id : 'G';
        const land = !run && way === 'up' ? Sortie.landing(level, this.sortie, this.tier) : null;
        if (land) {
            Object.assign(this.s, { i: land.i, j: land.j, facing: land.facing });
            this.hero.place(this.s.i, this.s.j, this.s.facing);
            Explore.arrive(this.world, this.s);
        }
        // the memories and the masters of the Vault speak in the talk window (#82, vault.ink)
        this.talk = new Talk({ onDeed: (d) => this.deed(d), onEnd: () => this.talkEnded(), when: (c) => this.when(c), tier: () => this.tier,
            // a master's talk is heard to its end: Esc does not leave it (his choice is offered once)
            holds: (id) => Object.values(SORTIE_BOSS_TALKS).includes(id) });
        /** @type {string} the ending chosen at the Door, played when its talk closes */
        this.endingNext = '';
        game.ambience(this.tier);
        this.setupFollower();
        // Beaten enemies of this Moon lie where they fell; the Shade carries your bag in his lair (M14).
        /** @type {StandIn3D[]} the bodies of the tier */
        this.bodies = [];
        this.fight.view.lie = (fig) => this.lieAt(fig);
        for (const room of Object.keys(this.enemies)) {
            if (!this.profile.defeated[room]) continue;
            const f = this.enemies[room], at = this.profile.fallen && this.profile.fallen[room];
            f.setPose('dead', 0);
            this.bodies.push(f);
            if (at) {
                Object.assign(at, this.lieAt(f, at));      // bodies that lay one on another in an older save come apart (M17)
                // he lies where he fell, not at his post (PT, 2026-11-19)
                f.root.position.x = at.x;
                f.root.position.z = at.y;
                if (at.f != null) f.root.position.y = at.f;
                f.root.rotation.y = -at.h;
                const wk = this.walkers[room];
                if (wk) Object.assign(wk, { x0: at.x, y0: at.y, x1: at.x, y1: at.y, h0: at.h, h1: at.h, t: 1, f0: f.root.position.y, f1: f.root.position.y });
            }
        }
        // 2026-12-02: the Shade stands on the tier and in the cell where the hero fell, and runs from him
        const mar = this.profile.shade, G = this.lair, shadeHere = !!mar && this.tier === (mar.tier || 1);
        if (shadeHere && this.enemies[G] && !this.profile.defeated[G]) {
            const old = this.enemies[G], d = (level.dummies || []).find(x => x.room === G);
            old.root.setEnabled(false);
            const sp = this.s.patrols[G], p = this.dungeon.cellCenter(sp ? sp.i : d.i, sp ? sp.j : d.j);
            const m = new StandIn3D(this.dungeon.view, 'shnyr', p.x, p.y, Dungeon3D.headingOf(d.facing), 'shade');
            m.setPose(d.pose || 'overhead', 0);
            m.root.position.y = p.h;
            this.dungeon.dummies.push(m);
            this.enemies[G] = m;
            if (this.walkers[G]) this.walkers[G].fig = m;          // he walks — and runs (#68)
            if (this.s.patrols[G]) this.s.patrols[G].flee = true;
            this.shadeStands(G, !run);
            Diary.think(this.profile, 'shade');
        }
        // PT 2026-11-20 loot spots (tools/level-kit.mjs): crates, barrels and rich chests. Whether one
        // stands there this Moon is its kind's spawn chance (the Moon's dice); a spot of a crate or a
        // barrel left empty keeps a plain one that holds nothing.
        const plain = [];
        for (const sp of level.spots || []) {
            if (!SORTIE_SOURCES[sp.source]) SORTIE_SOURCES[sp.source] = sp.sure ? { type: sp.type, sure: true } : { type: sp.type };
            if (Sortie.present(this.profile, sp.source)) {
                const l = Object.assign({ room: this.world.roomAt[sp.j][sp.i] || '' }, sp);
                this.world.loot.push(l);
                this.arches.addLoot(l);
                if (Traps.mimicState(this.profile, l.source)) this.arches.mimic(l.source);
            } else if (sp.look !== 'chest') plain.push({ t: sp.look === 'box' ? 'crate' : 'barrel', i: sp.i, j: sp.j, dx: sp.dx, dy: sp.dy, r: (sp.facing + 2) % 4 });
        }
        this.arches.addLevelProps(plain);
        // Containers opened this Moon (#61): chests stand open, emptied crates and sacks are gone.
        for (const [id, box] of Object.entries(this.profile.containers)) {
            if (!box) continue;
            // the bodies of this Moon: the Shade's carries your bag, the others what they had (PT 2026-11-20)
            if (id === 'shade_sack') { if ((box.tier || 1) === this.tier) this.makeBody(this.lair, this.enemies[this.lair], id); continue; }
            if (id.startsWith('body_')) { const room = id.slice(5); if (this.profile.defeated[room]) this.makeBody(room, this.enemies[room], id); continue; }
            if (id.startsWith('drop_')) { if (box.tier === this.tier && box.items.length) this.showPile(id, box); continue; }
            this.arches.openLoot(id, true);
            if (box.look !== 'chest' && box.look !== 'plate' && !box.items.length) this.arches.hideLoot(id);
        }
        for (const l of this.world.loot) if (Locks.chestLocked(this.profile, level, l)) this.locks.padlock(l.source);
        this.show('sortieHud', true);
        const sack = this.profile.containers.shade_sack;
        const here = shadeHere, T = typeof LEVEL_TIERS !== 'undefined' ? LEVEL_TIERS[this.tier] : null;
        this.seal(run ? 'Вылазка продолжается с того места, где прервалась.' : here ? 'Ваш мешок у Тени. Она стоит там, где вы погибли, а увидев вас, побежит. Загоните её в тупик.'
            : sack && sack.items.length && this.tier === (sack.tier || 1) ? 'Ваш мешок на теле Тени: кликните по телу.'
            : this.tier > 1 ? 'Ярус ' + Klinch.roman(this.tier) + ' — ' + (T ? T.name + ', «' + T.short + '»' : '') + '. Наверх — лестница или подъёмник Ордена. Расчёт — наверху.'
            : 'Спуск. Выходы наверх: ступени Пролома, погреба Земляных под склепом, лаз Мартена на Обозный двор. Расчёт — наверху.');
        this.refresh();
        if (run && run.encounter) this.showEncounter(run.encounter, run.enemy || 'shnyr');      // the fight goes on
        else if (run) this.bossTalk();                                    // a reload under a master's talk: it is told again
        else if (!this.tierCard()) this.echoHere(this.s.room);            // #82: a memory where the hero arrives
    }

    // 2026-12-02: the Shade stands where the hero fell (profile.shade.i, j; an older one — in its lair's cell) and
    // does not walk a round: Explore.patrolTurn runs it from the hero (flee) as soon as he comes near.
    // fresh: a new descent puts her there; a reloaded sortie keeps where she has run to.
    shadeStands(G, fresh) {
        const w = this.world, pt = w.patrols.find(p => p.id === G), ps = this.s.patrols[G], mar = this.profile.shade;
        if (!pt || !ps) return;
        const ok = mar.i != null && Explore.isFloor(w, mar.i, mar.j);
        const home = ok ? [mar.i, mar.j] : pt.route[0];
        pt.route = [home];
        pt.loop = false;
        pt.doors = false;
        if (fresh) Object.assign(ps, { k: 0, dir: 1, i: home[0], j: home[1], mode: 'idle', lost: 0 });
        const wk = this.walkers[G];
        if (wk) { const c = this.dungeon.cellCenter(ps.i, ps.j); Object.assign(wk, { x0: c.x, y0: c.y, x1: c.x, y1: c.y, t: 1, f0: c.h, f1: c.h, j: ps.j }); Object.assign(wk.fig.root.position, { x: c.x, y: c.h, z: c.y }); }
    }

    // --- Writing itself (#79): a reload continues from here -----------------------------------------

    // The sortie as data: the sortie record (HP taken from the fight while one goes on), the whole
    // exploration state, the fight in progress (its state already holds the last exchange's outcome)
    // and the belt the fight spends.
    snapshot() {
        const f = this.fight, inFight = !!(f.active && this.encounter && f.s && f.s.phase === 'choose');
        const sortie = Object.assign({}, this.sortie);
        if (inFight) sortie.hp = f.s.hero.hp;
        return { sortie, explore: this.s, encounter: inFight ? this.encounter : '', enemy: inFight ? this.encounterKind : '',
            fight: inFight ? f.s : null, belt: inFight ? f.beltSlots.slice() : null };
    }

    checkpoint() {
        // nor under a master's talk: its Key and Echo are written with its end, or not at all (bossTalk)
        if (this.over || this.dead || !this.sortie || (this.talk && this.talk.open && this.talk.held)) return;
        this.game.save('sortie', this.snapshot());
    }

    // After every exchange: its outcome is written at once. A fatal one applies the death right
    // away — the reveal still plays, the report comes after it.
    onExchange(bs) {
        // (2026-11-28 the belt and the wounds as the fight left them: a scroll of return takes him up with them)
        if (bs.phase === 'lost') {
            this.profile.belt = this.fight.beltSlots.slice();
            if (bs.hero.hurt) this.profile.hurt = Object.assign({}, this.profile.hurt, bs.hero.hurt);
            this.deathRec = this.game.applyDeath();
            return;
        }
        if (bs.phase === 'choose') this.checkpoint();
    }

    dispose() {
        super.dispose();
        this.fight.dispose();
        this.talk.dispose();
    }

    // --- The Vault's story (#82, vault.ink): Echoes, the masters, the Door ----------------------------

    // --- Who follows the hero (#82, Lore quests): Янек sleepwalking to the stairs down (q-melovye-
    // metki: a step for every two of the hero's actions, one chance — past the stairs he is gone),
    // Сенна let out of her cage at the Gates (q-senna-kletka). Caught or freed, they walk in the
    // hero's last cell; out alive with him — home in Кромка. The state is the sortie's (s.follow).

    setupFollower() {
        const p = this.profile, s = this.s, g = this.game;
        if (g.carryFollower) { s.follow = Object.assign({}, g.carryFollower, { i: s.i, j: s.j }); g.carryFollower = null; }
        if (!s.follow && this.tier === 1 && p.took.janek && !p.story.janek_home && !p.story.janek_lost) s.follow = this.janekStart();
        this.heroPrev = [s.i, s.j];
        const f = s.follow;
        if (!f || f.mode === 'gone') return;
        const c = this.dungeon.cellCenter(f.i, f.j);
        const fig = new StandIn3D(this.dungeon.view, 'shnyr', c.x, c.y, Dungeon3D.headingOf(f.facing || 0), f.id);
        fig.setPose('neutral', 0);
        this.dungeon.dummies.push(fig);
        this.walkers.follower = { fig, x0: c.x, y0: c.y, x1: c.x, y1: c.y, h0: 0, h1: 0, t: 1, f0: c.h, f1: c.h, r0: false, r1: false, j: f.j };
        fig.root.position.y = c.h;
    }

    // The sleepwalker's way: from the tavern's cellar to the gravediggers' stair, over any floor
    // (he does not see doors); he has gone so far that the hero, going straight there from the
    // Пролом, has a dozen actions to spare — no more.
    janekStart() {
        const w = this.world, from = w.rooms.E, to = w.rooms.H;
        if (!from || !to) return null;
        const route = this.floorPath(from.i, from.j, to.i, to.j);
        const hero = this.floorPath(this.s.i, this.s.j, to.i, to.j);
        if (!route || !hero) return null;
        const left = Math.ceil((hero.length + (typeof SORTIE_JANEK_SLACK !== 'undefined' ? SORTIE_JANEK_SLACK : 14)) / 2);
        const k = Math.max(0, route.length - 1 - left), [i, j] = route[k];
        return { id: 'janek', mode: 'walk', i, j, k, route, n: this.s.actions, facing: 0 };
    }

    // The shortest way over floor cells, doors and seams ignored: [[i, j], …] from the start; null — none.
    floorPath(fi, fj, ti, tj) {
        const w = this.world, key = (i, j) => i + ',' + j, from = { [key(fi, fj)]: '' }, q = [[fi, fj]];
        while (q.length) {
            const [i, j] = q.shift();
            if (i === ti && j === tj) {
                const out = [];
                for (let c = key(ti, tj); c; c = from[c]) out.unshift(c.split(',').map(Number));
                return out;
            }
            for (const [ni, nj] of Explore.near(w, i, j, true)) {
                if (key(ni, nj) in from || !Explore.isFloor(w, ni, nj)) continue;
                from[key(ni, nj)] = key(i, j);
                q.push([ni, nj]);
            }
        }
        return null;
    }

    moveFollower(cell) {
        const f = this.s.follow;
        f.facing = Explore.dirTo(f.i, f.j, cell[0], cell[1], this.world);
        if (f.facing < 0 || f.facing === undefined) f.facing = 0;
        f.i = cell[0];
        f.j = cell[1];
        if (this.walkers.follower) this.walk({ id: 'follower', i: f.i, j: f.j, facing: f.facing });
    }

    // After every world action of the hero.
    followTurn() {
        const s = this.s, f = s.follow, prev = this.heroPrev;
        this.heroPrev = [s.i, s.j];
        if (!f || f.mode === 'gone') return;
        const near = () => Math.abs(f.i - s.i) + Math.abs(f.j - s.j) <= 1;
        if (f.mode === 'walk') {
            if (near()) { this.say('janek_found'); return; }
            if (s.actions - f.n >= 2) {
                f.n = s.actions;
                if (f.k < f.route.length - 1) { f.k++; this.moveFollower(f.route[f.k]); }
                if (f.k >= f.route.length - 1) {
                    f.mode = 'gone';
                    this.profile.story.janek_lost = true;
                    if (this.walkers.follower) this.walkers.follower.fig.root.setEnabled(false);
                    this.seal('У лестницы Земляных меловая черта на завале. Между камней щель, взрослому не пролезть. Кто-то маленький ушёл вниз.');
                    return;
                }
            }
            if (near()) this.say('janek_found');
            return;
        }
        if (f.mode === 'follow' && prev && (prev[0] !== s.i || prev[1] !== s.j) && (f.i !== prev[0] || f.j !== prev[1])) this.moveFollower(prev);
    }

    // A quest's moment in a room (after its memory, its enemy beaten): Сенна's cage at the Gates.
    questHere(room) {
        const p = this.profile, r = this.world.rooms[room];
        if (!r || Explore.hostile(this.world, this.s, room)) return false;
        if (room === '2C2' && !p.story.senna_home && !(this.s.follow && this.s.follow.id === 'senna')) return this.say('senna_cage');
        return false;
    }

    // The exit room's gate clicked (PT 2026-11-20): from inside the room — up and settled.
    exitGate(roomId) {
        const r = this.world.rooms[roomId];
        if (!r) return;
        if (this.s.room !== roomId) { this.seal('Ворота далеко — подойдите к ним.'); return; }
        this.game.exitSortie();
    }

    // --- «Идти к выходу» (PT 2026-11-20): the way out simulated -------------------------------------
    // The shortest way to the nearest exit of this tier (doors are opened on the way, a sealed seam
    // stops it, a room with a living guard is gone round when it can be). Every living enemy on it
    // is a chance to be stopped: a guard whose room it crosses (SORTIE_ESCAPE_GUARD_PCT), a walker
    // standing near it (SORTIE_ESCAPE_WALKER_PCT); the Shade runs, he does not stop anyone. The roll
    // is made at the click and written at once; the screen darkens, the steps run fast — then the
    // exit (the settlement, Кромка), or the enemy where he stood.

    escapeParams() {
        const U = 'undefined';
        return {
            guard: typeof SORTIE_ESCAPE_GUARD_PCT !== U ? SORTIE_ESCAPE_GUARD_PCT : 70,
            walker: typeof SORTIE_ESCAPE_WALKER_PCT !== U ? SORTIE_ESCAPE_WALKER_PCT : 35,
            near: typeof SORTIE_ESCAPE_NEAR !== U ? SORTIE_ESCAPE_NEAR : 2,
            perSec: typeof SORTIE_ESCAPE_STEPS_SEC !== U ? SORTIE_ESCAPE_STEPS_SEC : 24,
            maxSec: typeof SORTIE_ESCAPE_MAX_SEC !== U ? SORTIE_ESCAPE_MAX_SEC : 3
        };
    }

    // The way out and its risks: { path (cells from the hero's), exit (room id), risks: [{ k, id,
    // kind, p }] in the order they come, risk 0..1, label }; null — no exit on this level.
    escapeInfo() {
        const w = this.world, s = this.s, P = this.escapeParams();
        const exits = Object.values(w.rooms).filter(r => r.kind === 'exit');
        if (!exits.length || this.encounter) return null;
        const here = w.rooms[s.room];
        if (here && here.kind === 'exit') return { path: [[s.i, s.j]], exit: here.id, risks: [], risk: 0, label: 'Вы у выхода' };
        const path = this.escapePath();
        if (!path) return { path: null, exit: '', risks: [], risk: 0, label: 'Пути к выходу нет' };
        const risks = [], seen = new Set();
        path.forEach((c, k) => {
            const room = w.roomAt[c[1]][c[0]];
            if (!room || room === s.room || seen.has(room) || !Explore.hostile(w, s, room)) return;
            const g = s.patrols[room];
            if (g && (w.roomAt[g.j][g.i] !== room || g.flee)) return;       // out of his room, or the Shade
            seen.add(room);
            risks.push({ k, id: room, kind: 'guard', p: P.guard });
        });
        for (const pt of w.patrols) {
            const ps = s.patrols[pt.id];
            if (!ps || s.defeated[pt.id] || ps.flee || seen.has(pt.id)) continue;
            if (pt.guard && w.roomAt[ps.j][ps.i] === pt.room) continue;     // at his post: his room counts above
            let best = -1, bd = Infinity;
            path.forEach((c, k) => { const d = Math.abs(c[0] - ps.i) + Math.abs(c[1] - ps.j); if (d < bd) { bd = d; best = k; } });
            if (bd <= P.near && best > 0) risks.push({ k: best, id: pt.id, kind: 'walker', p: P.walker });
        }
        risks.sort((a, b) => a.k - b.k);
        const risk = 1 - risks.reduce((a, x) => a * (1 - x.p / 100), 1);
        const steps = path.length - 1, exit = w.roomAt[path[steps][1]][path[steps][0]];
        return { path, exit, risks, risk, label: 'Идти к выходу · F' };
    }

    // The cheapest way to any exit cell: a step costs 1, a cell of a room with a living guard 40
    // more (gone round when possible); doors are opened on the way, a sealed seam is a wall.
    // kinds — the rooms it leads to (the tincture of the way: an exit, else stairs up).
    escapePath(kinds) {
        const w = this.world, s = this.s, key = (i, j) => i + ',' + j, to = kinds || ['exit'];
        const cost = { [key(s.i, s.j)]: 0 }, from = { [key(s.i, s.j)]: '' }, open = [[s.i, s.j]];
        while (open.length) {
            let m = 0;
            for (let n = 1; n < open.length; n++) if (cost[key(...open[n])] < cost[key(...open[m])]) m = n;
            const [i, j] = open.splice(m, 1)[0], c0 = cost[key(i, j)];
            const room = w.roomAt[j][i];
            if (room && to.includes(w.rooms[room].kind)) {
                const out = [];
                for (let c = key(i, j); c; c = from[c]) out.unshift(c.split(',').map(Number));
                return out;
            }
            for (const [ni, nj] of Explore.near(w, i, j, false)) {
                if (!Explore.isFloor(w, ni, nj)) continue;
                const g = Explore.gate(w, i, j, ni, nj);
                if (g && !s.gates[g.id]) continue;
                const r2 = w.roomAt[nj][ni];
                const c = c0 + 1 + (r2 && r2 !== s.room && Explore.hostile(w, s, r2) ? 40 : 0), k = key(ni, nj);
                if (k in cost && cost[k] <= c) continue;
                if (!(k in cost)) open.push([ni, nj]);
                cost[k] = c;
                from[k] = key(i, j);
            }
        }
        return null;
    }

    // The warning first (PT 2026-11-20): the steps, the chance to be stopped and by whom; F again
    // or «Идти» — go, Esc or «Отмена» — stay. The numbers are the very ones the roll will use.
    escapeAsk() {
        if (this.asking) { this.escape(); return; }
        const e = this.escapeInfo();
        if (!e || !e.path || e.path.length < 2 || this.locked || this.encounter || this.dead) { if (e) this.seal(e.label + '.'); return; }
        // only the chance, in words (PT 2026-11-20): no steps, no names, no percents
        const safe = 1 - e.risk;
        const word = !e.risks.length ? 'наверняка' : safe >= 0.75 ? 'высокий' : safe >= 0.45 ? 'средний' : 'низкий';
        this.text('escAskSteps', '');
        this.text('escAskRisk', 'Шанс выйти без встречи: ' + word);
        this.text('escAskList', e.risks.length ? 'Наткнётесь на врага, и бой будет там, где он стоит.' : 'Живых врагов на пути нет.');
        this.asking = true;
        this.show('escAsk', true);
    }

    escape() {
        this.escapeCancel();
        const e = this.escapeInfo();
        if (!e || !e.path || e.path.length < 2 || this.locked || this.encounter || this.dead) { if (e) this.seal(e.label + '.'); return; }
        this.map.close();
        const P = this.escapeParams(), s = this.s;
        let hit = null;
        const rolls = [];
        for (const x of e.risks) {
            const d = Math.random() * 100;
            rolls.push('шанс встречи ' + x.p + '%, выпало ' + (Math.floor(d) + 1) + (d < x.p ? ', встреча' : ', мимо'));
            if (d < x.p) { hit = x; break; }
        }
        if (rolls.length) Chronicle.add('roll', 'Путь к выходу: ' + rolls.join('; ') + '.');
        const upto = hit ? hit.k : e.path.length - 1;
        // the cells walked are known now; the steps count as world actions
        for (let k = 0; k <= upto; k++) s.inked[e.path[k][0] + ',' + e.path[k][1]] = true;
        s.steps += upto;
        s.actions += upto;
        GameLog.event('к выходу', { steps: e.path.length - 1, risk: Math.round(e.risk * 100), stopped: hit ? hit.id + ' на шаге ' + hit.k : '' });
        this.queue = [];
        this.locked = true;
        this.setHover('');
        this.show('exploreHud', false);
        this.show('sortieHud', false);
        this.show('escDim', true);
        this.show('prolText', true);
        this.show('prolSub', true);
        this.text('prolText', 'Путь к выходу');
        this.escapeRun = { t: 0, dur: Math.min(P.maxSec, Math.max(1.2, upto / P.perSec)), steps: upto, hit, e, tick: 0 };
        this.checkpoint();
    }

    escapeUpdate(dt) {
        const r = this.escapeRun;
        if (!r) return;
        r.t += Math.min(dt, 0.1);
        const n = Math.min(r.steps, Math.floor(r.steps * r.t / r.dur));
        this.text('prolSub', 'шаг ' + n + ' из ' + r.steps + (r.hit ? '' : ' · до выхода'));
        if ((r.tick -= dt) <= 0) {
            r.tick = 0.09;
            Sfx.step({ volume: 0.35, rate: 1.3 + Math.random() * 0.2 });
        }
        if (r.t >= r.dur) this.escapeEnd();
    }

    escapeEnd() {
        const r = this.escapeRun, s = this.s, w = this.world, path = r.e.path;
        this.escapeRun = null;
        this.show('escDim', false);
        this.show('prolText', false);
        this.show('prolSub', false);
        const put = (c, facing) => { Object.assign(s, { i: c[0], j: c[1], facing }); this.hero.place(s.i, s.j, s.facing); };
        const dirTo = (a, b) => Explore.dirTo(a[0], a[1], b[0], b[1], w);
        if (!r.hit) {
            const end = path[path.length - 1];
            put(end, dirTo(path[path.length - 2], end));
            Explore.arrive(w, s);
            this.game.exitSortie();
            return;
        }
        const k = r.hit.k;
        this.locked = false;
        this.show('exploreHud', true);
        this.show('sortieHud', true);
        if (r.hit.kind === 'guard') {
            // at his room's threshold, stepping in: he is home
            put(path[k - 1], dirTo(path[k - 1], path[k]));
            Explore.arrive(w, s);
            const ev = Explore.step(w, s, false);
            this.hero.place(s.i, s.j, s.facing);
            this.handle(ev);
            this.refresh();
            const enc = ev.find(x => x.type === 'encounter');
            this.seal('На пути к выходу — ' + (w.rooms[r.hit.id] ? w.rooms[r.hit.id].name : 'страж') + '. Не обойти.');
            if (enc) this.showEncounter(enc.room, enc.enemy);
            return;
        }
        // a walker: on the way, right ahead of the hero, turned to him
        const ahead = path[k + 1] || path[k - 1];
        put(path[k], dirTo(path[k], ahead));
        Explore.arrive(w, s);
        const ps = s.patrols[r.hit.id];
        Object.assign(ps, { i: ahead[0], j: ahead[1], facing: dirTo(ahead, path[k]), mode: 'chase', lost: 0 });
        const wk = this.walkers[r.hit.id];
        if (wk) {
            const c = this.dungeon.cellCenter(ahead[0], ahead[1]), h = Dungeon3D.headingOf(ps.facing);
            Object.assign(wk, { x0: c.x, y0: c.y, x1: c.x, y1: c.y, h0: h, h1: h, t: 1, f0: c.h, f1: c.h });
            wk.fig.root.position.set(c.x, c.h, c.y);
            wk.fig.root.rotation.y = -h;
        }
        this.refresh();
        const pt = w.patrols.find(x => x.id === r.hit.id);
        this.seal('На пути к выходу навстречу вышел ' + (BRAWL_ENEMIES[pt.kind] ? BRAWL_ENEMIES[pt.kind].name : 'враг') + '.');
        const out = [];
        Explore.patrolContact(w, s, out);
        const enc = out.find(x => x.type === 'encounter');
        if (enc) this.showEncounter(enc.room, enc.enemy);
    }

    // --- The developer's window (DevPanel.js) ----------------------------------------------------

    // The hero at the threshold of a room — the tier's master, its way down, its nearest exit:
    // in the corridor cell before its arch, facing in.
    devGoTo(kind) {
        const w = this.world, rooms = Object.values(w.rooms);
        const r = kind === 'boss' ? rooms.find(x => x.boss) || rooms.find(x => x.id === this.lair)
            : kind === 'down' ? rooms.find(x => x.kind === 'stairs' || x.kind === 'door')
            : rooms.find(x => x.kind === 'exit');
        if (!r) return 'на этом ярусе такого нет';
        const a = w.arches.find(x => x.room === r.id);
        if (!a) return 'нет входа в ' + r.name;
        if (a.door) this.s.open[a.id] = true;
        Object.assign(this.s, { i: a.ci, j: a.cj, facing: (a.dir + 2) % 4 });
        this.hero.place(this.s.i, this.s.j, this.s.facing);
        this.queue = [];
        Explore.arrive(w, this.s);
        if (a.door) this.arches.open(a.id);
        this.refresh();
        return 'у входа: ' + r.name;
    }

    // The whole tier inked: every floor cell, every arch seen, every room entered.
    devRevealMap() {
        const w = this.world, s = this.s;
        for (let j = 0; j < w.h; j++) for (let i = 0; i < w.w; i++) if (Explore.isFloor(w, i, j)) s.inked[i + ',' + j] = true;
        for (const a of w.arches) s.seen[a.id] = true;
        for (const id of Object.keys(w.rooms)) s.entered[id] = true;
        for (const g of w.gates) { s.gateSeen[g.id] = true; s.gateSaw[g.id] = !!s.gates[g.id]; }
        this.refresh();
        return 'карта яруса открыта';
    }

    // Every enemy of the tier beaten where he stands (the Shade too: your bag is on his body).
    devKillAll() {
        const w = this.world, p = this.profile;
        let n = 0;
        for (const id of [...Object.keys(w.enemies), ...w.patrols.map(x => x.id)]) {
            if (this.s.defeated[id]) continue;
            this.s.defeated[id] = true;
            p.defeated[id] = true;
            const f = this.enemies[id];
            if (f) { f.setPose('dead', 0.4); p.fallen[id] = { x: f.root.position.x, y: f.root.position.z, h: -f.root.rotation.y, f: f.root.position.y }; }
            if (id === this.lair && p.shade && (p.shade.tier || 1) === this.tier) { Sortie.dropBag(p); this.makeBody(id, f, 'shade_sack'); }
            n++;
        }
        this.refresh();
        return 'побеждено: ' + n;
    }

    // A fight with any enemy right here: he steps in front of the hero (turned to an open side).
    devFight(enemyId) {
        if (this.encounter || this.fight.active) return 'уже идёт бой';
        const s = this.s, p = this.profile;
        for (let d = 0; d < 4; d++) { if (Explore.canStep(this.world, s, false).ok) break; Explore.turn(s, 1); }
        this.hero.place(s.i, s.j, s.facing);
        for (const box of [p.duels, p.defeated, p.fallen, this.s.defeated, p.containers]) delete box[box === p.containers ? 'body_dev' : 'dev'];
        this.locked = false;
        this.showEncounter('dev', enemyId);
        return 'бой: ' + (BRAWL_ENEMIES[enemyId] ? BRAWL_ENEMIES[enemyId].name : enemyId);
    }

    // The tier's card on the first arrival (its artbook sheet, its name): a few seconds, a click ends it.
    tierCard() {
        const n = this.tier || 1, key = 'tier' + n, card = typeof TIER_CARDS !== 'undefined' ? TIER_CARDS[n] : '';
        const e = UI.get('tierCard');
        if (!e || !card || this.profile.read[key]) return false;
        this.profile.read[key] = true;
        const T = LEVEL_TIERS[n];
        this.locked = true;
        Sfx.play('tier');
        this.game.card(card, 'Ярус ' + Klinch.roman(n) + ' · ' + T.name, '«' + T.short + '» — ' + (TIER_EATEN[n] || ''),
            typeof TIER_CARD_SEC !== 'undefined' ? TIER_CARD_SEC : 4.5, () => this.endCard());
        return true;
    }

    endCard() {
        if (this.dead) return;
        this.locked = false;
        this.echoHere(this.s.room);
        this.refresh();
    }

    // A memory in this room, read once: on the first entry if no living enemy holds the room, else
    // after he is beaten.
    echoHere(room) {
        const r = this.world.rooms[room];
        if (!r || !r.echo || this.profile.read[r.echo] || Explore.hostile(this.world, this.s, room)) return false;
        return this.say('echo_' + r.echo);
    }

    // The talk of a beaten master of this tier that has not been heard to its end (talkEnded marks it: until
    // then nothing of it is written, so a reload tells it again from the start). true — it began.
    bossTalk() {
        const p = this.profile;
        for (const id of Object.keys(this.world.rooms)) {
            const kind = this.world.enemies[id], knot = SORTIE_BOSS_TALKS[kind];
            if (knot && this.world.rooms[id].boss && p.defeated[id] && !p.read['boss_' + kind]) return this.say(knot);
        }
        return false;
    }

    // A knot of the Vault's story in the talk window: the sortie stands still under it.
    say(knot) {
        if (this.talk.open) return false;
        GameLog.event('разговор: ' + knot);
        if (!Talk.story) { Talk.load().then(() => { if (!this.dead && Talk.story) this.say(knot); }); return false; }
        this.locked = true;
        this.queue = [];
        this.setHover('');
        this.show('exploreHud', false);
        this.talk.start(knot);
        this.talkKnot = knot;
        return true;
    }

    talkEnded() {
        const k = this.talkKnot || '';
        if (k === 'echo_cages') this.later = () => this.questHere(this.s.room);
        const boss = Object.keys(SORTIE_BOSS_TALKS).find(x => SORTIE_BOSS_TALKS[x] === k);
        if (boss) this.profile.read['boss_' + boss] = true;
        this.talkKnot = '';
        this.locked = false;
        this.show('exploreHud', true);
        this.profile.ink = Talk.stateJson();
        if (this.endingNext) { const e = this.endingNext; this.endingNext = ''; this.game.ending(e); return; }
        this.refresh();
        const next = this.later;
        this.later = null;
        if (next) next();
    }

    // What a line of the Vault's story does (Talk's onDeed): returns what it gave, in words.
    deed(d) {
        const p = this.profile, [kind, arg] = d.split(':');
        // a memory is read once, and only when it was taken (or drunk away): left before that, it waits
        if ((kind === 'echo' || kind === 'silence') && (this.talkKnot || '').startsWith('echo_')) p.read[this.talkKnot.slice(5)] = true;
        if (kind === 'echo') { p.echo += Number(arg) || 1; Sfx.play('echo'); return 'Эхо записано: ' + p.echo; }
        if (kind === 'silence') { p.silence += Number(arg) || 1; Sfx.play('silence'); return 'Silence: ' + p.silence; }
        if (kind === 'key') { p.keys[arg] = true; Sfx.play('key'); return { word: 'Ключ Слова', gold: 'Ключ Золота', iron: 'Ключ Железа' }[arg] + ' — у вас'; }
        if (kind === 'flag') { p.story[arg] = true; return ''; }
        if (kind === 'follow') {
            const s = this.s;
            if (arg === 'janek' && s.follow && s.follow.id === 'janek') { s.follow.mode = 'follow'; delete s.follow.route; return 'Янек идёт за вами — к выходу'; }
            if (arg === 'senna') {
                const r = this.world.rooms['2C2'];
                s.follow = { id: 'senna', mode: 'follow', i: r.i + 1, j: r.j + 1, facing: 0 };
                if (!this.walkers.follower) this.setupFollower();
                else { this.walkers.follower.fig.root.setEnabled(true); this.moveFollower([s.i, s.j]); }
                return 'Сенна идёт за вами — к подъёмнику';
            }
            return '';
        }
        if (kind === 'silver') { Inventory.add(p, 'silver_pouch', { coins: Number(arg) || 0, source: 'fox' }); this.jingle(0.6); return 'Кошель: ' + arg + ' серебра — в мешке'; }
        if (kind === 'cleardebt') { const was = p.debt; p.debt = 0; return 'Долг Печати списан (' + was + ' → 0)'; }
        if (kind === 'heal') { this.sortie.hp = this.sortie.hpMax; return 'HP ' + this.sortie.hp + ' / ' + this.sortie.hpMax; }
        if (kind === 'end') { this.endingNext = arg; return ''; }
        if (kind === 'altar') {
            const r = Devices.offer(p, this.sortie, this.world, this.s, this.level.altar, arg);
            if (!r.ok) return '';
            GameLog.event('чаша', { kind: arg, hp: this.sortie.hp, pressure: this.s.pressure });
            this.devices.setFed(true);
            Sfx.play(arg === 'silver' ? 'coinsPour' : arg === 'blood' ? 'flesh' : 'potion');
            this.handle(r.ev);
            return r.text;
        }
        return '';
    }

    // The story's checks (Talk's when).
    when(c) {
        const p = this.profile, [kind, arg] = c.split(':');
        if (kind === 'echo') return p.echo >= Number(arg);
        if (kind === 'flag') return !!p.story[arg];
        if (kind === 'end' && arg === 'break') return !!(p.keys.word && p.keys.gold && p.keys.iron) && p.echo >= Sortie.params().endEcho && p.silence <= Sortie.params().endSilenceMax;
        if (kind === 'end' && arg === 'open') return p.silence >= Sortie.params().openSilence;
        if (kind === 'altar') return Devices.canOffer(p, this.sortie, this.s, this.level.altar, arg);
        return true;
    }

    // A beaten enemy's body is a container (PT 2026-11-20, the user's own idea): a click on the body
    // opens what he carried — the Shade's body, your bag. Reached like a chest: from his room, or
    // from the next cell in a corridor. Emptied, it still lies there (no longer clickable).
    makeBody(room, fig, source) {
        const box = this.profile.containers[source];
        if (!fig || !box) return;
        const r = fig.restAt(), { i, j } = this.dungeon.cellAt(r.x, r.y, r.f);
        const at = (this.world.roomAt[j] && this.world.roomAt[j][i]) || '';
        this.world.loot = this.world.loot.filter(l => l.source !== source);
        this.world.loot.push({ source, look: 'body', i, j, dx: 0, dy: 0, facing: 0, room: at });
        fig.root.setEnabled(true);
        // the fight's figure is nobody's after the fight: the dungeon animates it from now on (its fall, its glow)
        if (!this.dungeon.dummies.includes(fig)) this.dungeon.dummies.push(fig);
        this.arches.addBody(source, fig);
        if (!box.items.length) { this.arches.hideLoot(source); if (source === 'shade_sack') fig.dropBag(); }
    }

    // Where a body comes to lie: where he fell (rec, or where the figure stands), or beside the bodies there (M17).
    lieAt(fig, rec) {
        const d = this.dungeon, of = (g) => Object.assign({ h: -g.root.rotation.y, s: g.baseScale }, g.restAt());
        const at = rec ? Object.assign(of(fig), { x: rec.x, y: rec.y, h: rec.h }, rec.f != null ? { f: rec.f } : {}) : of(fig);
        const others = this.bodies.filter(o => o !== fig).map(of).filter(o => Math.abs(o.f - at.f) < 150);
        const { i, j } = d.cellAt(at.x, at.y, at.f), half = (typeof SORTIE_BODY_HALF !== 'undefined' ? SORTIE_BODY_HALF : 45) * at.s;
        const spot = Sortie.layBody(at, others, (x, y) => d.hasFloor(i, j, x, y, half, this.world.roomAt));
        return { x: spot.x, y: spot.y, f: spot === at ? at.f : d.groundAt(i, j, spot.x, spot.y) };
    }

    // --- The fight in the room -------------------------------------------------------

    showEncounter(room, enemy) {
        GameLog.event('бой', { room, enemy, cell: [this.s.i, this.s.j] });
        this.queue = [];
        this.encounter = room;
        this.encounterKind = enemy;
        const s = this.s, w = this.world;
        // The enemy steps into the cell before the hero; if that is not the room, the hero turns to it.
        // A patrol (M17): the hero turns to it — or, in his own cell, toward where it came from.
        let [dx, dy] = Explore.DIRS[s.facing];
        const ps = s.patrols[room];
        // (beside him — up or down a stair too)
        const near = ps && (ps.i === s.i && ps.j === s.j || Explore.dirTo(s.i, s.j, ps.i, ps.j, w) >= 0);
        if (near) {
            const want = ps.i === s.i && ps.j === s.j ? (ps.facing + 2) % 4 : Explore.dirTo(s.i, s.j, ps.i, ps.j, w);
            const d = (want - s.facing + 4) % 4;
            if (d) { Explore.turn(s, d); this.hero.command(d === 3 ? 'left' : 'right'); if (d === 2) this.hero.command('right'); }
        } else if (!(w.roomAt[s.j + dy] && w.roomAt[s.j + dy][s.i + dx] === room)) {
            const f = Explore.DIRS.findIndex(([x, y]) => w.roomAt[s.j + y] && w.roomAt[s.j + y][s.i + x] === room);
            if (f >= 0) { const d = (f - s.facing + 4) % 4; Explore.turn(s, d); this.hero.command(d === 3 ? 'left' : 'right'); if (d === 2) this.hero.command('right'); }
            [dx, dy] = Explore.DIRS[s.facing];
        }
        const dummy = this.enemies[room];
        if (dummy) dummy.root.setEnabled(false);
        const so = this.sortie, shade = room === this.lair && !!this.profile.shade && this.tier === (this.profile.shade.tier || 1);
        // PT 2026-11-20 the diary: met once, Орса can be asked about it; the hero's first thought of it
        Diary.meet(this.profile, shade ? 'shade' : BRAWL_ENEMIES[enemy] ? enemy : 'shnyr');
        Sfx.fight(shade ? 'shade' : BRAWL_ENEMIES[enemy] ? enemy : 'shnyr', this.tier);
        this.locked = true;
        this.setHover('');
        this.show('exploreHud', false);
        this.show('sortieHud', false);
        this.fight.engage(shade ? 'shade' : BRAWL_ENEMIES[enemy] ? enemy : 'shnyr', { i: s.i, j: s.j, facing: s.facing },
            { hero: { hp: so.hp, hpMax: so.hpMax, belt: this.profile.belt, regen: so.regen || null }, hands: this.profile.hands, armor: Inventory.armorAc(this.profile), slow: Inventory.armorSum(this.profile, 'slow'), resume: this.profile.duels[room] || null,
                hurt: this.profile.hurt || {},
                // 2026-11-28 the townsfolk's goods (Goods.js): the sortie's boons, Радим's whetstone
                boons: so.boons || {}, honed: Goods.honed(this.profile),
                // PT 2026-11-20: the Shade fights as the hero did, with the weapons he died with
                // (2026-11-25 and in the armour he died in)
                mirror: shade ? this.shadeGear() : null });
        // 2026-11-25 what a trap has already taken off him
        const hurt = (this.profile.wounds || {})[room];
        if (hurt && !shade) {
            this.fight.s.foe.hp = Math.max(1, this.fight.s.foe.hp - hurt);
            delete this.profile.wounds[room];
            this.fight.refresh();
            this.fight.seal('Враг ранен ловушкой: -' + hurt + ' HP.');
        }
        if (shade) this.fight.seal('Тень. На ней ваш мешок — тот самый ремень.');
        this.checkpoint();
    }

    // What the Shade fights with: the hands and the armour of the hero's death.
    shadeGear() {
        const sh = this.profile.shade, worn = { armor: sh.armor || { head: '', body: '', arms: '', legs: '' } };
        return Object.assign({}, sh.hands || this.profile.hands, { armor: Inventory.armorAc(worn), slow: Inventory.armorSum(worn, 'slow') });
    }

    // The fight is over: 'won' | 'lost' | 'retreated' (a step back; the enemy follows) | 'fled' (the
    // Shade ran with your bag: gone this descent, back in his room the next one).
    onFightEnd(kind, bs) {
        GameLog.event('бой окончен: ' + kind, { room: this.encounter, enemy: bs && bs.enemyId, round: bs && bs.round, hp: bs && bs.hero && bs.hero.hp });
        const room = this.encounter, so = this.sortie, h = bs.hero, wasBoss = !!(this.world.rooms[room] && this.world.rooms[room].boss);
        so.hp = h.hp;
        so.regen = h.regen && h.regen.length ? h.regen.map(BRAWL_HEAL.copy) : [];     // a bandage goes on working
        // a lost fight writes nothing of the hero: the death is applied already (onExchange) — the belt is gone
        // and the Seal returned him whole
        if (kind !== 'lost') {
            // 2026-11-26 the wounds the fight left stay on him (list 26)
            if (h.hurt && Object.keys(h.hurt).length) this.profile.hurt = Object.assign({}, this.profile.hurt, h.hurt);
            // 2026-11-28 what is left of Карма's sbiten goes on with the sortie
            if (so.boons && so.boons.ward > 0) so.boons.ward = Math.max(0, h.ward || 0);
            this.profile.belt = this.fight.beltSlots.slice();
        }
        this.show('exploreHud', true);
        this.show('sortieHud', true);
        this.encounter = '';
        this.locked = false;
        if (kind === 'lost') { this.locked = true; this.game.onDeath(room, bs, this.deathRec); return; }
        Sfx.scene(this.tier);              // the fight's music gives way to the tier's
        if (kind === 'won') {
            this.profile.defeated[room] = true;
            this.s.defeated[room] = true;
            Quests.killed(this.profile, bs.enemyId, this.tier);       // 2026-11-26 (list 42, 43) the chains and the order count it
            Sortie.tally(this.sortie, bs.enemyId);                   // 2026-11-28 (list 48) the sortie's own summary
            const body = this.fight.view.figure;           // where he fell: he lies there this Moon
            if (body) {
                this.profile.fallen[room] = Object.assign({ h: -body.root.rotation.y }, body.restAt());
                this.bodies.push(body);
            }
            delete this.profile.duels[room];
            this.fight.view.detach();
            let line = this.world.rooms[room] ? 'Победа. ' + this.world.rooms[room].name + ' свободен.' : 'Победа. Патруль больше не ходит.';
            if (room === this.lair && this.profile.shade && (this.profile.shade.tier || 1) === this.tier) {
                Sortie.dropBag(this.profile);
                this.makeBody(room, body, 'shade_sack');
                line = 'Тень повержена. Ваш мешок — на ней: кликните по телу.';
                this.jingle(1);
            } else if (body && BRAWL_ENEMIES[bs.enemyId]) {
                const box = Sortie.bodyBox(this.profile, room, bs.enemyId, BRAWL_ENEMIES[bs.enemyId].name);
                const lockKey = Locks.toBody(this.profile, this.level, room, box), grateKey = Sortie.stairsKey(this.profile, bs.enemyId, box);
                if (lockKey || grateKey) line += ' Звякнуло железо: при нём ключ.';
                this.makeBody(room, body, 'body_' + room);
                line += ' Тело можно обыскать.';
            }
            this.seal(line);
            // #82: the master's last words (his Key, his choice), or the memory of the room
            this.refresh();                 // written before the talk: the master beaten, nothing of his words yet
            if ((wasBoss && this.bossTalk()) || this.echoHere(room) || this.questHere(room)) return;
        }
        if (kind === 'fled') {
            // PT 2026-11-19: the Shade does not vanish — he breaks away and runs with the bag; the
            // fight goes on where it stopped once a dead end or a shut door corners him.
            this.profile.duels[room] = bs;
            this.standUp(room);
            const ev = Explore.bolt(this.world, this.s, room, 2);
            for (const e of ev) if (e.type === 'patrolMove') this.walk(Object.assign({ run: true }, e));
            this.seal('Тень вырвалась и бежит. Мешок пока числится за ней — тупик закроет счёт.');
        }
        if (kind === 'retreated') {
            this.profile.duels[room] = bs;
            const ev = Explore.retreat(this.world, this.s, room);       // a head start, then the chase (PT-18)
            if (ev[0].type === 'step') { this.hero.command('back'); this.afterStep(ev); }
            this.standUp(room);
            this.seal('Отступили. Враг даст отойти и пойдёт следом — догонит, бой продолжится. Закройте перед ним дверь.');
        }
        this.refresh();
    }

    // After «Отступить» the enemy is a walker again (PT-18, the second report): the fight's stand-in
    // goes, his own figure — hidden for the fight — shows where the fight's one stood, turned to the
    // hero, and walks to his cell; from there he follows the hero in sight.
    standUp(room) {
        const v = this.fight.view, f = v.figure, wk = this.walkers[room], ps = this.s.patrols[room];
        const from = f ? { x: f.root.position.x, y: f.root.position.z } : null;
        if (f) f.dispose();
        v.detach();
        const dummy = this.enemies[room];
        if (dummy) dummy.root.setEnabled(true);
        if (!wk || !ps) return;
        const p = this.dungeon.cellCenter(ps.i, ps.j), hc = this.dungeon.cellCenter(this.s.i, this.s.j);
        const h = Math.atan2(hc.y - p.y, hc.x - p.x), a = from || p;
        Object.assign(wk, { x0: a.x, y0: a.y, x1: p.x, y1: p.y, h0: h, h1: h, t: from ? 0 : 1, f0: p.h, f1: p.h });
        wk.fig.root.position.set(a.x, p.h, a.y);
        wk.fig.root.rotation.y = -h;
    }

    // A sortie written mid-way laid over a fresh state: what the level has got since then (a walker, a gate)
    // keeps its fresh place.
    static resume(s, saved) {
        const patrols = s.patrols, gates = s.gates, was = JSON.parse(JSON.stringify(saved));
        Object.assign(s, was, { patrols: Object.assign({}, patrols, was.patrols), gates: Object.assign({}, gates, was.gates) });
    }

    // Jumped down over a broken parapet: it costs HP, never the last one.
    landed(e) {
        const so = this.sortie, before = so.hp;
        so.hp = Math.max(1, so.hp - (e.hurt || 0));
        GameLog.event('прыжок вниз', { cell: [this.s.i, this.s.j], hp: so.hp });
        this.seal('Прыжок вниз. Колени гудят: HP ' + before + ', теперь ' + so.hp + '.');
        this.refresh();
        this.checkpoint();
    }

    // --- Room actions: the stairs, the exit, Привал; loot is clicked in the world (#59) ----------

    roomAction() {
        const r = this.world.rooms[this.s.room];
        if (!r || this.encounter) return null;
        if (r.kind === 'exit') return { label: r.out || 'Подняться в Кромку · расчёт', fn: () => this.game.exitSortie() };
        // #82 the stairs: down to the next tier (the same sortie goes on), up to the one above
        const T = typeof LEVEL_TIERS !== 'undefined' ? LEVEL_TIERS : {};
        // 2026-12-02 the gravediggers' stair has caved in; the pit's hatch is its one cell (room.hatch, from the corner)
        if (r.caved) return { label: 'Завал на лестнице', fn: () => this.seal('Ступени засыпаны землёй и битым кирпичом. Между камней щель, взрослому не пролезть. Вниз теперь ведёт водосброс под площадью.') };
        if (r.kind === 'stairs' && r.hatch && (this.s.i !== r.i + r.hatch[0] || this.s.j !== r.j + r.hatch[1])) return null;
        if (r.kind === 'stairs' && T[this.tier + 1] && Sortie.barred(this.profile, this.tier, r.id)) {
            if (Sortie.hasStairsKey(this.profile, this.tier, r.id)) return { label: 'Отпереть решётку ключом', fn: () => this.actStart(typeof ACT_KEY_SEC !== 'undefined' ? ACT_KEY_SEC : 0.5, () => this.openGrate(r), 'ключ') };
            return { label: 'Решётка на люке', fn: () => this.seal('Решётка на люке заперта на замок, на замке мука. Ключ носит тот, кто ходит кругом под площадью.') };
        }
        if (r.kind === 'stairs' && T[this.tier + 1]) return { label: 'Спуститься · ярус ' + Klinch.roman(this.tier + 1) + ' — ' + T[this.tier + 1].short, fn: () => this.game.changeTier(this.tier + 1, 'down') };
        if (r.kind === 'up' && T[this.tier - 1]) return { label: 'Подняться · ярус ' + Klinch.roman(this.tier - 1) + ' — ' + T[this.tier - 1].short, fn: () => this.game.changeTier(this.tier - 1, 'up') };
        if (r.kind === 'door') return { label: 'Подойти к Двери Голода', fn: () => this.say('door') };
        return null;
    }

    // A click on a container in reach (#61): it opens — its grid next to the bag in the hero window.
    takeLoot(l, now) {
        if (Locks.chestLocked(this.profile, this.level, l)) { this.unlock(Locks.ofChest(this.level, l.source), l); return; }
        // 2026-11-28 (list 45) a body is searched, not opened: the ring the first time
        const box = this.profile.containers[l.source], seen = this.arches.loot[l.source] && this.arches.loot[l.source].opened;
        if (!now && !seen && (l.look || (box && box.look)) === 'body' && this.canAct()) { this.actStart(typeof ACT_SEARCH_SEC !== 'undefined' ? ACT_SEARCH_SEC : 0.8, () => this.takeLoot(l, true), 'обыск'); return; }
        if (this.bitten(l)) return;
        if (!this.game.heroWin.openBox(l.source)) return;
        const dice = Sortie.takeDice((this.profile.containers[l.source] || {}).name || 'ящик');
        if (dice) Chronicle.add('roll', dice);
        if (!this.arches.loot[l.source] || !this.arches.loot[l.source].opened) {
            this.arches.openLoot(l.source);
            Sfx.play(l.look === 'chest' ? 'chest' : l.look === 'barrel' ? 'barrel' : l.look === 'box' || l.look === 'crate' ? 'crate' : 'sack');
        }
    }

    // A chest with teeth (list 20): the hand is bitten at once, a reload does not undo it. true — it bit.
    bitten(l) {
        const so = this.sortie, p = this.profile, r = so && !this.over ? Traps.bite(p, l, this.tier, (z) => this.acOf(z)) : null;
        if (!r) return false;
        const before = so.hp, dmg = Brawl.god ? 0 : r.dmg;
        so.hp = Math.max(0, so.hp - dmg);
        if (dmg > 0) BRAWL_HEAL.hurt(so);
        GameLog.event('сундук-обманка', { source: l.source, roll: r.roll, dmg, hp: so.hp, before });
        const dead = so.hp <= 0;
        if (dead) { this.locked = true; this.deathRec = this.game.applyDeath(); }
        this.arches.mimic(l.source);
        this.trapFx = { t: 0.15, trap: { kind: 'mimic', id: 'mimic:' + l.source }, r: Object.assign(r, { dmg }), ev: dead ? [] : Explore.wait(this.world, this.s, false), dead };
        this.setHover('');
        return true;
    }

    // The slab's window closed: the grate by the weight on it; a moved one is a world action.
    plateMoved(source) {
        const n = Devices.load(this.profile, source), moved = Devices.weigh(this.profile, this.world, this.s);
        for (const x of moved) {
            this.arches.setLever(x.id, x.open);
            Sfx.play('grate');
            GameLog.event('плита', { id: x.id, open: x.open, load: n });
        }
        if (!moved.length) { this.seal(n && n < Devices.need() ? 'Плита просела и остановилась: груз ' + n + ' из ' + Devices.need() + ' клеток.' : ''); return; }
        const ev = Explore.wait(this.world, this.s, false);
        this.handle(ev);
        this.seal(moved[0].open ? 'Плита ушла вниз, решётка поднялась. Снимете груз, и она упадёт.' : 'Груз снят, решётка упала.');
        this.refresh();
        this.encounterIn(ev);
    }

    // A lever of three, or the chalk that tells their order; the candles, the writing, the bowl; the rest as ever.
    pullLever(id) {
        if (!this.canAct()) return;
        if (id.startsWith('note:')) { this.readNote(id); return; }
        if (id.startsWith('candle:')) { this.snuff(Number(id.split('#')[1])); return; }
        if (id.startsWith('scrawl:')) { this.touchScrawl(); return; }
        if (id.startsWith('altar:')) { this.toBowl(); return; }
        if (id.startsWith('cache:')) { this.takeCache(id); return; }
        if (id.startsWith('statue:')) { this.turnStatue(Number(id.split('#')[1])); return; }
        if (id.startsWith('fresco:')) { this.readFresco(); return; }
        const crack = Explore.lever(this.world, id);
        if (crack && crack.kind === 'crack') { this.hitCrack(crack); return; }
        if (!Devices.parse(id)) { super.pullLever(id); return; }
        const can = Devices.canPull(this.world, this.s, id);
        if (!can.ok) { if (can.reason) this.seal(can.reason[0].toUpperCase() + can.reason.slice(1) + '.'); return; }
        const g = can.gate, r = Devices.pull(this.profile, this.world, this.s, id);
        GameLog.event('три рычага', { id, result: r.result });
        Sfx.play('lever');
        this.devices.set(g.id, r.result === 'wrong' ? [] : this.s.combo[g.id]);
        if (r.result === 'open') { this.arches.setLever(g.id, true); Sfx.play('grate'); }
        if (r.result === 'wrong') { Sfx.play('clang'); this.hero.shake(5, 0.25); }
        this.handle(r.ev);
        this.seal(r.result === 'open' ? 'Третий щелчок. Решётка поднялась.' : r.result === 'next' ? 'Рычаг щёлкнул и остался внизу.' : 'Не тот. Рычаги отскочили, лязг по всему ходу. Чутьё ' + this.s.pressure + '.');
        this.setHover('');
        this.refresh();
        this.encounterIn(r.ev);
    }

    // A candle of the three put out (list 13): a world action; the last one and the writing shows.
    snuff(k) {
        const sh = this.level.shrine, can = Devices.canUse(this.world, this.s, sh);
        if (!can.ok) { this.seal(can.reason[0].toUpperCase() + can.reason.slice(1) + '.'); return; }
        if (Devices.out(this.profile, sh, k)) return;
        const r = Devices.snuff(this.profile, this.world, this.s, sh, k);
        GameLog.event('свеча', { k, dark: r.dark });
        Sfx.play('fire', { volume: 0.25, rate: 1.8 });
        this.devices.setCandles([0, 1, 2].map(n => !Devices.out(this.profile, sh, n)));
        this.handle(r.ev);
        this.seal(r.dark ? 'Последняя свеча погасла. Над полкой на стене проступили бледные знаки: квадрат вокруг камня, к нему стрелы.' : 'Свеча погасла, фитиль дымит.');
        this.setHover('');
        this.refresh();
        this.encounterIn(r.ev);
    }

    // The glowing writing touched: the stone under it comes out, the niche behind it.
    touchScrawl() {
        const sh = this.level.shrine, can = Devices.canUse(this.world, this.s, sh);
        if (!can.ok) { this.seal('Отсюда не дотянуться до знаков, подойдите ближе.'); return; }
        const l = Devices.reveal(this.profile, this.world, this.s, sh);
        if (!l) return;
        GameLog.event('ниша за надписью', { id: sh.id });
        Sfx.play('doorStone');
        this.hero.shake(3, 0.2);
        this.addNiche(l);
        const ev = Explore.wait(this.world, this.s, false);
        this.handle(ev);
        this.seal('Вы надавили на камень в квадрате. Он ушёл в стену, из ниши за ним вы вытянули ларь.');
        this.setHover('');
        this.refresh();
        this.encounterIn(ev);
    }

    // 2026-11-28 the grates over barred stairs (Sortie.barred): down while shut; the first time one lifts it is heard.
    barStairs() {
        for (const r of Object.values(this.world.rooms)) {
            if (r.kind !== 'stairs') continue;
            const shut = Sortie.barred(this.profile, this.tier, r.id), was = !!(this.arches.stairBars && this.arches.stairBars[r.id]);
            this.arches.barStairs(r, shut);
            if (was && !shut) { Sfx.play('doorStone'); GameLog.event('водосброс открыт', { room: r.id }); }
        }
    }

    // Тибо's key in the drain's grate (Sortie.unbar).
    openGrate(r) {
        const res = Sortie.unbar(this.profile, this.tier, r.id);
        if (!res.ok) { this.seal('Нельзя: ' + res.reason + '.'); return; }
        Sfx.play('key', { volume: 0.7 });
        this.seal('Ключ провернулся туго, решётка ушла вверх, ключ остался в замке. Теперь вода не застоится, вся уйдёт в люк. Путь вниз открыт.');
        this.refresh();
        this.checkpoint();
    }

    // 2026-11-28 "Выбросить" in the hero window: the thing goes into a pile (a sack) on the hero's cell, one pile
    // a cell; it is a container like any other and lies until the new Moon clears the containers.
    dropPile(thing) {
        const p = this.profile, id = 'drop_' + this.tier + '_' + this.s.i + '_' + this.s.j;
        const box = p.containers[id] || { name: 'Брошенное', look: 'sack', w: 6, h: 4, items: [], tier: this.tier, i: this.s.i, j: this.s.j };
        const at = Inventory.spotIn(Inventory.boxGrid(box), thing.id);
        if (!at) return { ok: false, reason: 'здесь уже некуда класть' };
        box.items.push(Object.assign({}, thing, at));
        p.containers[id] = box;
        this.showPile(id, box);
        GameLog.event('выброшено', { id: thing.id, at: id });
        return { ok: true, reason: '' };
    }

    showPile(id, box) {
        const x = this.arches.loot[id];
        if (x) { if (x.gone) { x.gone = false; x.root.setEnabled(true); } return; }
        const l = { source: id, look: 'sack', i: box.i, j: box.j, dx: 0.25, dy: 0.25, facing: 0, room: (this.world.roomAt[box.j] && this.world.roomAt[box.j][box.i]) || '' };
        this.world.loot = this.world.loot.filter(y => y.source !== id);
        this.world.loot.push(l);
        this.arches.addLoot(l);
        this.arches.openLoot(id, true);
    }

    addNiche(l) {
        if (this.world.loot.some(x => x.source === l.source)) return;
        this.world.loot.push(l);
        this.arches.addLoot(l);
        if (Locks.chestLocked(this.profile, this.level, l)) this.locks.padlock(l.source);
    }

    // 2026-11-26 a blow at a cracked wall (Cracks.js, list 7): heard around; the last one brings it down.
    hitCrack(g, now) {
        if (!now && Cracks.power(this.profile.hands).n > 0 && !this.s.gates[g.id] && this.s.i === g.lever.i && this.s.j === g.lever.j) { this.actStart(typeof ACT_CRACK_SEC !== 'undefined' ? ACT_CRACK_SEC : 0.9, () => this.hitCrack(g, true), 'трещина'); return; }   // list 45: the swing
        const r = Cracks.hit(this.world, this.s, g, this.profile.hands);
        if (r.why) { this.seal(r.why[0].toUpperCase() + r.why.slice(1) + '.'); return; }
        GameLog.event('трещина', { id: g.id, left: r.left, broke: r.broke });
        Sfx.play('thud', { rate: 0.8 });
        Sfx.play('clang', { volume: 0.5, rate: 0.6 });
        this.hero.shake(r.broke ? 9 : 4, 0.25);
        if (r.broke) { this.arches.setLever(g.id, true); Sfx.play('doorStone'); }
        this.handle(r.ev);
        this.seal(r.broke ? 'Кладка рухнула внутрь. За ней ниша. Грохот слышен далеко, Чутьё ' + this.s.pressure + '.' : 'Камень хрустнул. Ещё ' + r.left + ', и стена ляжет. Удар слышен вокруг.');
        this.setHover('');
        this.refresh();
        this.encounterIn(r.ev);
    }

    // 2026-11-26 a statue turned a quarter round (Statues.js, list 15); all three as on the fresco: the niche.
    turnStatue(k) {
        const st = this.level.statues, r = st ? Statues.turn(this.profile, this.world, this.s, st, k) : null;
        if (!r) return;
        if (r.why) { this.seal(r.why[0].toUpperCase() + r.why.slice(1) + '.'); return; }
        const f = Statues.facing(this.profile, st, k);
        GameLog.event('статуя', { k, facing: f, opened: r.opened });
        this.works.setFacing(k, f);
        Sfx.play('doorStone', { rate: 1.3, volume: 0.6 });
        this.handle(r.ev);
        if (r.opened) { this.addNiche(Statues.niche(st)); Sfx.play('doorStone'); }
        this.seal(r.opened ? 'Все три смотрят, как на фреске. В стене зала сдвинулся камень: за ним ниша.' : 'Статуя ' + Statues.MARKS[k] + ' со скрежетом повернулась: смотрит ' + Statues.SIDES[f] + '.');
        this.setHover('');
        this.refresh();
        this.encounterIn(r.ev);
    }

    readFresco() {
        const st = this.level.statues;
        if (!st) return;
        if (Math.abs(st.fresco.i - this.s.i) + Math.abs(st.fresco.j - this.s.j) > 1) { this.seal('Отсюда не разобрать, подойдите ближе.'); return; }
        Traps.set(this.profile, 'fresco:' + st.id, 'off');
        this.seal('На фреске статуи смотрят: ' + Statues.hint(this.profile, st) + '. Север сверху.');
        this.refresh();
    }

    // The bowl: what to give it, in the talk window; one gift a Moon.
    toBowl() {
        const a = this.level.altar, can = Devices.canUse(this.world, this.s, a);
        if (!can.ok) { this.seal(can.reason[0].toUpperCase() + can.reason.slice(1) + '.'); return; }
        if (Devices.fed(this.profile, a)) { this.seal('Чаша сыта до новой Луны. Корка на дне ещё тёплая.'); return; }
        this.say('altar');
    }

    noteOf(id) { return (this.level.notes || []).find(n => 'note:' + n.gate === id) || null; }

    readNote(id) {
        const n = this.noteOf(id);
        if (!n) return;
        if (Math.abs(n.i - this.s.i) + Math.abs(n.j - this.s.j) > 1) { this.seal('Отсюда не разобрать, подойдите ближе.'); return; }
        Traps.set(this.profile, id, 'off');             // (forgotten with the Moon, as the traps are)
        this.seal('Мелом на стене: ' + Devices.hint(n.order) + '.');
        this.refresh();
    }

    // A knock on a shut lid (the right button): a world action heard around; a mimic gives itself away.
    knock() {
        if (this.hover !== 'loot' || !this.canAct()) return;
        const p = this.profile, l = this.world.loot.find(x => x.source === this.hoverLoot);
        if (!l || l.look !== 'chest') return;
        const can = Explore.lootReach(this.world, this.s, l);
        if (!can.ok) { this.seal('Не постучать: ' + can.reason.replace(' — ', ', ') + '.'); return; }
        if (!Traps.canKnock(p, l)) return;
        const found = Traps.knock(p, l), ev = [];
        GameLog.event('стук по крышке', { source: l.source, found });
        Sfx.play('thud', { volume: 0.8 });
        if (found) { this.arches.mimic(l.source); Sfx.play('crate'); this.hero.shake(5, 0.2); }
        Explore.alarm(this.world, this.s, this.s.i, this.s.j, typeof MIMIC_KNOCK_HEARD !== 'undefined' ? MIMIC_KNOCK_HEARD : 4, ev);
        ev.push(...Explore.wait(this.world, this.s, false));
        this.handle(ev);
        this.seal(found ? 'Крышка щёлкнула зубами. Вы вбили клин ей в пасть, теперь можно брать.' : 'Глухой стук дерева. Сундук как сундук.');
        this.refresh();
        this.encounterIn(ev);
    }

    // --- Locks (2026-11-26, Locks.js, list 16): a key opens quietly, a pick by the dice and loudly when it slips ---------

    lockOfArch(a) { return a && a.lock ? (this.level.locks || []).find(L => L.id === a.lock) || null : null; }

    // What the hero can do with a lock, in words.
    lockWay(L) {
        if (!L) return '';
        if (Locks.keyFor(this.profile, L)) return 'ключ в мешке, клик';
        if (Locks.pick(this.profile)) return 'клик: отмычка, ' + Locks.chanceWords(L);
        return 'нужен ключ или отмычка';
    }

    openDoor() {
        const a = Explore.doorAhead(this.world, this.s);
        if (Explore.isLocked(this.world, a)) { this.unlock(this.lockOfArch(a), null); return; }
        super.openDoor();
    }

    // Try a lock: the key, else a pick. l — the chest (null: the door ahead). A world action either way.
    unlock(L, l, now) {
        if (!L || !this.canAct()) return;
        // 2026-11-28 (list 45) a key or a pick takes a moment: the ring first, the roll at its end
        const tool = Locks.keyFor(this.profile, L) ? 'key' : Locks.pick(this.profile) ? 'pick' : '';
        if (!now && tool) { this.actStart(tool === 'key' ? (typeof ACT_KEY_SEC !== 'undefined' ? ACT_KEY_SEC : 0.5) : (typeof ACT_LOCK_SEC !== 'undefined' ? ACT_LOCK_SEC : 1.4), () => this.unlock(L, l, true), tool === 'key' ? 'ключ' : 'отмычка'); return; }
        const r = Locks.open(this.profile, L);
        if (!r.how) { this.seal(r.reason[0].toUpperCase() + r.reason.slice(1) + '. Отмычки продаёт Ждан.'); return; }
        GameLog.event('замок', { id: L.id, how: r.how, roll: r.roll, dc: L.dc, ok: r.ok, broke: r.broke });
        /** @type {any[]} */
        const ev = [];
        if (r.ok) {
            Sfx.play(r.how === 'key' ? 'key' : 'lever', { volume: 0.7, rate: 1.4 });
            if (L.source) this.locks.unlockChest(L.source);
        } else {
            Sfx.play('clang', { volume: 0.6 });
            if (r.broke) Sfx.play('stick', { volume: 0.7 });
            this.hero.shake(2, 0.15);
            Explore.alarm(this.world, this.s, this.s.i, this.s.j, r.heard, ev);
        }
        ev.push(...Explore.wait(this.world, this.s, false));
        this.handle(ev);
        const what = L.kind === 'door' ? 'Дверь' : 'Сундук';
        this.seal(r.how === 'key' ? 'Ключ провернулся. ' + what + ' открыт' + (L.kind === 'door' ? 'а' : '') + ', ключ остался в замке.'
            : r.ok ? 'Щелчок. Отмычка взяла замок (' + (r.roll + Locks.bonus()) + ' против ' + L.dc + ').'
            : 'Отмычка сорвалась (' + (r.roll + Locks.bonus()) + ' против ' + L.dc + ')' + (r.broke ? ' и сломалась' : '') + '. Скрежет слышно за ' + r.heard + ' клеток.', r.how === 'key' ? 'deed' : 'roll');
        this.setHover('');
        this.refresh();
        if (ev.some(e => e.type === 'encounter')) { this.encounterIn(ev); return; }
        if (r.ok && l) this.takeLoot(l);
        else if (r.ok) super.openDoor();
    }

    // The loose stone: the key behind it goes into the bag.
    takeCache(id) {
        const c = (this.level.caches || []).find(x => x.id === id), can = Devices.canUse(this.world, this.s, c);
        if (!c) return;
        if (!can.ok) { this.seal(can.reason[0].toUpperCase() + can.reason.slice(1) + '.'); return; }
        const r = Locks.takeCache(this.profile, this.level, c);
        if (!r.ok) { if (r.reason) this.seal('Не взять: ' + r.reason + '.'); return; }
        GameLog.event('тайник с ключом', { id });
        this.locks.emptyCache(id);
        Sfx.play('key', { volume: 0.6 });
        const ev = Explore.wait(this.world, this.s, false), key = this.profile.bag.find(x => x.id === 'key' && x.lock === c.lock);
        this.handle(ev);
        this.seal('Камень вынулся из кладки. За ним ключ. ' + (key ? key.label + '.' : ''));
        this.setHover('');
        this.refresh();
        this.encounterIn(ev);
    }

    // The container's window closed: an emptied crate or sack is carried off; the bag rings.
    afterBox(source) {
        if (/^plate_/.test(source)) { this.plateMoved(source); return; }
        const box = this.profile.containers[source];
        if (box && box.look !== 'chest' && !box.items.length) {
            const x = this.arches.loot[source];
            if (source === 'shade_sack' && x && x.fig) x.fig.dropBag();       // your bag is off his back
            this.arches.hideLoot(source);
        }
        const coins = Sortie.bagCoins(this.profile);
        if (coins > 0) this.jingle(Math.min(1, 0.2 + coins / 120));
        if (Sortie.carried(this.profile) && source === 'contract_f') this.seal('Пакет железа для Радима — в мешке, привязан: смерть его не отнимет.');
    }

    // --- The campfire (2026-11-25, Fires.js): the hero sits, his HP come back second by second, the world goes on ---

    // (nor while he is getting up: the click that raised him must not walk him off too)
    canAct() { return !this.sitting && !this.act && !this.trapFx &&!(this.hero.seatK > 0.02) && super.canAct(); }

    // The button of a room with a fire: the same as a click on it.
    rest() {
        const f = Fires.near(this.level, this.world, this.s);
        if (f && Fires.left(this.profile, f.id) > 0 && this.sortie.hp < this.sortie.hpMax) this.sitBy(f.id);
        else this.restHere();
    }

    // 2026-12-02 a rest anywhere: slower than a fire, and every restTurnHp HP the walkers take a step; one who finds him
    // breaks it (the same Explore.wait as at a fire).
    restHere() {
        if (!this.canAct() || this.encounter) return;
        const can = Fires.canRest(this.sortie, this.world, this.s);
        if (!can.ok) { this.seal('Не присесть: ' + can.reason + '.', 'rest'); return; }
        const h = this.hero, yaw = h.yaw || 0;
        GameLog.event('отдых: сел', { hp: this.sortie.hp, cell: this.s.i + ',' + this.s.j });
        this.queue = [];
        this.sitting = { id: '', free: true, acc: 0, wait: 0, crackle: 0, turnAcc: 0 };
        h.sit({ x: h.x + Math.sin(yaw) * 400, y: h.y - Math.cos(yaw) * 400 });
        this.setHover('');
        this.stats.rests++;
        this.seal('Вы садитесь отдохнуть, HP ' + this.sortie.hp + ' из ' + this.sortie.hpMax + '. Каждые ' + Fires.params().restTurnHp + ' HP мир делает ход.', 'rest');
        this.refresh();
    }

    sitBy(id) {
        if (!this.canAct()) return;
        const f = (this.level.fires || []).find(x => x.id === id), can = Fires.canSit(this.profile, this.sortie, this.level, this.world, this.s, id);
        if (!can.ok) { this.seal('Не присесть: ' + can.reason + '.', 'rest'); return; }
        const c = this.dungeon.cellCenter(f.i, f.j), cell = this.dungeon.c.cell;
        GameLog.event('костёр: сел', { id, hp: this.sortie.hp, left: Fires.left(this.profile, id) });
        this.queue = [];
        this.sitting = { id, acc: 0, wait: 0, crackle: 0 };
        this.hero.sit({ x: c.x + f.dx * cell, y: c.y + f.dy * cell });
        this.setHover('');
        this.stats.rests++;
        const ev = Explore.wait(this.world, this.s, false);
        this.handle(ev);
        Sfx.play('fire', { volume: 0.5 });
        this.seal('Вы садитесь к огню, HP ' + this.sortie.hp + ' из ' + this.sortie.hpMax + '.', 'rest');
        this.refresh();
        if (ev.some(e => e.type === 'encounter')) { this.standFromFire(''); this.encounterIn(ev); }
    }

    // Gets up: of his own will, the fire over, or somebody came.
    standFromFire(line) {
        const st = this.sitting;
        if (!st) return;
        this.sitting = null;
        this.hero.sit(null);
        if (st.free) GameLog.event('отдых: встал', { hp: this.sortie.hp });
        else GameLog.event('костёр: встал', { id: st.id, hp: this.sortie.hp, left: Fires.left(this.profile, st.id) });
        // 2026-12-02 getting up goes to the Chronicle with the HP it ended at
        const hp = 'HP ' + this.sortie.hp + ' из ' + this.sortie.hpMax + '.';
        this.seal(!line ? 'Вы встаёте. ' + hp : /HP/.test(line) ? line : line + ' ' + hp, 'rest');
        this.checkpoint();
        this.refresh();
    }

    sitUpdate(dt) {
        const st = this.sitting;
        if (!st || this.dead) return;
        // he sits down first
        if (this.hero.seatK < 0.95) return;
        if (st.free) {
            const r = Fires.restSit(this.sortie, st, dt);
            for (let k = 0; k < r.turns; k++) {
                const ev = Explore.wait(this.world, this.s, false);
                this.handle(ev);
                this.refresh();
                if (ev.some(e => e.type === 'encounter')) { this.standFromFire('Кто-то вышел на вас.'); this.encounterIn(ev); return; }
            }
            if (r.full) { Sfx.play('heal'); this.standFromFire('HP полны.'); return; }
            this.sitText();
            return;
        }
        const so = this.sortie, P = Fires.params(), r = Fires.sit(this.profile, so, st.id, st, dt);
        if (r.healed) this.arches.setFire(st.id, Fires.high(this.profile, st.id));
        if ((st.crackle += dt) > 7) { st.crackle = 0; Sfx.play('fire', { volume: 0.35 }); }
        if (r.out) {
            // burnt to the end: the Vault feels it
            Sfx.play('heal');
            const ev = Explore.wait(this.world, this.s, true);
            this.handle(ev);
            this.standFromFire('Костёр догорел. ' + (r.full ? 'HP полны' : 'HP ' + so.hp + ' / ' + so.hpMax) + ', Чутьё ' + this.s.pressure + '.');
            this.encounterIn(ev);
            return;
        }
        if (r.full) {
            Sfx.play('heal');
            this.standFromFire('HP полны. Костёр ещё горит, в нём ' + Fires.left(this.profile, st.id) + ' HP.');
            return;
        }
        st.wait += dt;
        if (st.wait >= P.step) {
            st.wait -= P.step;
            const ev = Explore.wait(this.world, this.s);
            this.handle(ev);
            this.refresh();
            if (ev.some(e => e.type === 'encounter')) { this.standFromFire('На огонь кто-то вышел.'); this.encounterIn(ev); return; }
        }
        this.sitText();
    }

    sitText() {
        const st = this.sitting, so = this.sortie;
        if (!st) return;
        this.text('sHpText', 'HP ' + so.hp + ' / ' + so.hpMax);
        const hb = UI.get('sHpBar');
        if (hb) hb.setValue(so.hp / so.hpMax);
        if (st.free) { this.text('doorHint', 'Отдых: HP ' + so.hp + ' / ' + so.hpMax + ', ещё ' + Math.ceil((so.hpMax - so.hp) * Fires.params().restSec / so.hpMax) + ' с. Клик или пробел, чтобы встать'); return; }
        this.text('doorHint', 'У костра: ещё ' + Math.ceil(Fires.secondsLeft(this.profile, so, st.id, st)) + ' с, в огне ' + Fires.left(this.profile, st.id) + ' HP. Клик или пробел, чтобы встать');
    }

    // --- Traps (2026-11-25, Traps.js): stepped on, they go off; seen from the cell before, they are made safe -----

    // The hero's armor class of a place, out of a fight.
    acOf(place) {
        const P = Brawl.params(), p = this.profile, shield = place === 'body' && [p.hands.r, p.hands.l].some(x => Inventory.isShield(x));
        const bowl = this.sortie && this.sortie.boons && this.sortie.boons.hands ? Devices.altarParams().hands : 0;      // silver to the bowl (list 17)
        return P.heroAc + (shield ? P.shieldAc : 0) + (Inventory.armorAc(p)[place] || 0) + bowl;
    }

    openHole(t) {
        Traps.collapse(this.world, t);
        const d = this.dungeon;
        d.stepTo(t.i, t.j, 0);             // (its links are made)
        Object.assign(d.links, Traps.holeLinks(t));
    }

    trapUnder(px, py) {
        if (!this.traps || this.trapFx) return '';
        const id = this.traps.pick(px, py);
        return id && Traps.canDisarm(this.profile, this.level.traps, this.world, this.s, id).ok ? id : '';
    }

    // The name of what is under the cursor, next to it (2026-11-25).
    hoverAt(px, py) {
        this.lastPt = { px, py };
        super.hoverAt(px, py);
        this.game.worldTip(this.tipOf() || (this.canAct() ? this.foeTip(px, py) : null), px, py);
    }

    // 2026-11-28 (list 49) a living walker under the cursor: its name and what it holds. Its ways are not
    // told here: Орса tells them after a fight and the diary (N) keeps them.
    foeTip(px, py) {
        const id = this.foeAt(px, py), w = id && this.s.patrols[id], kind = w ? (this.world.patrols.find(x => x.id === id) || {}).kind : '';
        const e = kind && BRAWL_ENEMIES[kind];
        if (!e) return null;
        const HELD = { shnyr: 'два ножа', shade: 'меч', warden: 'дубина', chained: 'цепь', faceless: 'клинок',
            scribe: 'перо', executioner: 'топор', gatekeeper: 'цепи', renye: 'фонарь', collector: 'перо', judge: 'клинок' };
        const held = HELD[kind] || HELD[e.look] || '', told = this.profile.diary && this.profile.diary.foes && this.profile.diary.foes[kind];
        const sub = [held ? 'в руках: ' + held : 'без оружия', w.mode === 'chase' ? 'идёт за вами' : '', told ? 'повадки в дневнике (N)' : ''].filter(Boolean).join('; ');
        return { name: e.name, sub, color: '#e2796a' };
    }

    // The walker drawn under a canvas point, nearest first; not one behind a wall (the scene's pick comes first).
    foeAt(px, py) {
        const v = this.dungeon.view, sc = this.arches.scene, cam = sc && sc.activeCamera;
        if (!v || !cam) return '';
        const wall = sc.pick(px, py, (m) => m.isPickable && m.isEnabled() && m.isVisible);
        const far = wall && wall.hit ? wall.distance : Infinity;
        let best = '', near = Infinity;
        for (const id in this.walkers) {
            if (this.s.defeated[id] || !this.s.patrols[id]) continue;
            const r = this.walkers[id].fig && this.walkers[id].fig.root;
            if (!r || !r.isEnabled()) continue;
            const pos = r.position, foot = v.projectToScreen(pos.x, pos.z, pos.y), head = v.projectToScreen(pos.x, pos.z, pos.y + 170 * (r.scaling ? r.scaling.y : 1));
            const tall = foot.y - head.y, half = Math.max(14, tall * 0.3);
            if (foot.behind || tall <= 0 || px < foot.x - half || px > foot.x + half || py < head.y || py > foot.y) continue;
            const d = BABYLON.Vector3.Distance(cam.globalPosition, pos);
            if (d < near && d < far + 60) { near = d; best = id; }
        }
        return best;
    }

    // --- A long action (2026-11-28, the author's list 45) ---------------------------------------
    // A ring under the cursor fills for `sec`, then `done` runs (the roll, the noise, the world's
    // action: as they were). A click, a step, Esc, a window or a chasing walker near breaks it: nothing spent.
    actStart(sec, done, what) {
        if (this.act) return;
        this.act = { t: 0, dur: Math.max(0.1, sec), done, what };
        this.setHover('');
        const e = UI.get('actRing'), P = this.lastPt;
        if (e && P) { const k = UI.scale(); Object.assign(e.def, { x: Math.round(P.px / k - e.def.w / 2), y: Math.round(P.py / k - e.def.h / 2) }); }
        if (e) { e.setValue(0); e.show(true); }
        GameLog.event('действие: начато', { what, sec });
    }

    actEnd() {
        this.act = null;
        this.show('actRing', false);
    }

    actBreak(why) {
        if (!this.act) return;
        GameLog.event('действие: сорвалось', { what: this.act.what, why });
        this.actEnd();
        this.seal('Сорвалось: ' + why + '.');
    }

    // A walker after the hero, ACT_BREAK_CELLS or nearer.
    chaserNear() {
        const near = typeof ACT_BREAK_CELLS !== 'undefined' ? ACT_BREAK_CELLS : 3, s = this.s;
        return Object.keys(s.patrols || {}).some(id => { const w = s.patrols[id]; return w && w.mode === 'chase' && !s.defeated[id] && Math.abs(w.i - s.i) + Math.abs(w.j - s.j) <= near; });
    }

    actUpdate(dt) {
        const a = this.act;
        if (!a) return;
        if (this.dead || this.over) { this.actEnd(); return; }
        if (this.locked || this.encounter || this.map.isOpen) { this.actBreak('вас отвлекли'); return; }
        if (this.chaserNear()) { this.actBreak('ходок рядом'); return; }
        a.t += dt;
        const e = UI.get('actRing');
        if (e) e.setValue(a.t / a.dur);
        if (a.t >= a.dur) { this.actEnd(); a.done(); }
    }

    tipOf() {
        const p = this.profile, w = this.world, s = this.s, many = (n) => n + (n % 10 === 1 && n % 100 !== 11 ? ' вещь' : n % 10 > 1 && n % 10 < 5 && (n % 100 < 12 || n % 100 > 14) ? ' вещи' : ' вещей');
        if (this.hover === 'loot') {
            const l = w.loot.find(x => x.source === this.hoverLoot), src = SORTIE_SOURCES[this.hoverLoot] || {}, box = p.containers[this.hoverLoot], type = src.type ? Sortie.containerType(src.type) : null;
            if (!l) return null;
            if (l.look === 'plate') { const can = Explore.lootReach(w, s, l); return { name: 'Плита', sub: can.ok ? 'груз ' + Devices.load(p, l.source) + ' из ' + Devices.need() + ' клеток' : can.reason }; }
            const reach = Explore.lootReach(w, s, l), look = l.look || (box && box.look) || '';
            if (Locks.chestLocked(p, this.level, l)) {
                const L = Locks.ofChest(this.level, l.source);
                return { name: (src.name || (type && type.name) || 'Сундук') + ', заперт', sub: reach.ok ? this.lockWay(L) + (Traps.canKnock(p, l) ? '; правая кнопка: постучать' : '') : reach.reason.replace(' — ', ', '),
                    color: src.type === 'rich_chest' || /rich/.test(l.source) ? '#f0c35e' : '#e6d5b8' };
            }
            return { name: (box && box.name) || src.name || (type && type.name) || { chest: 'Сундук', crate: 'Ящик', box: 'Ящик', sack: 'Мешок', barrel: 'Бочка', body: 'Тело' }[look] || 'Находка',
                sub: !reach.ok ? reach.reason.replace(' — ', ', ') : box ? (box.items.length ? 'внутри ' + many(box.items.length) : 'пусто') : Traps.mimicState(p, l.source) ? 'с зубами, в пасти клин' : 'не открывали' + (Traps.canKnock(p, l) ? ', правая кнопка: постучать' : ''),
                color: src.type === 'rich_chest' || /rich/.test(l.source) ? '#f0c35e' : look === 'chest' ? '#e6d5b8' : look === 'body' ? '#c98f7a' : '#bfae90' };
        }
        if (this.hover === 'fire') { const n = Fires.left(p, this.hoverFire); return { name: 'Костёр', sub: n > 0 ? 'в нём ' + n + ' HP' : 'догорел до новой Луны', color: n > 0 ? '#f0a35a' : '#8a7c6a' }; }
        if (this.hover === 'lever' && this.hoverLever.startsWith('candle:')) return { name: 'Чёрная свеча', sub: Devices.out(p, this.level.shrine, Number(this.hoverLever.split('#')[1])) ? 'погашена' : 'клик: погасить' };
        if (this.hover === 'lever' && this.hoverLever.startsWith('statue:')) {
            const st = this.level.statues, k = Number(this.hoverLever.split('#')[1]);
            return { name: 'Статуя ' + Statues.MARKS[k], sub: 'смотрит ' + Statues.SIDES[Statues.facing(p, st, k)] + (Statues.solved(p, st) ? '' : ', клик: повернуть'), color: '#d9c07a' };
        }
        if (this.hover === 'lever' && this.hoverLever.startsWith('fresco:')) return { name: 'Фреска', sub: Traps.state(p, this.hoverLever) ? Statues.hint(p, this.level.statues) : 'клик: рассмотреть', color: '#d9c07a' };
        const crackG = this.hover === 'lever' ? Explore.lever(w, this.hoverLever) : null;
        if (crackG && crackG.kind === 'crack') {
            const pw = Cracks.power(p.hands), left = pw.n ? Math.max(1, pw.n - ((s.cracks || {})[this.hoverLever] || 0)) : 0;
            return { name: 'Трещины в кладке', sub: pw.n ? 'клик: ударить, ещё ' + left : pw.why, color: '#d9c07a' };
        }
        if (this.hover === 'lever' && this.hoverLever.startsWith('scrawl:')) return { name: 'Знаки на стене', sub: Devices.opened(p, this.level.shrine) ? 'камень вынут' : 'клик: надавить на камень', color: '#bff2c8' };
        if (this.hover === 'lever' && this.hoverLever.startsWith('altar:')) {
            const a = this.level.altar;
            return { name: 'Чаша в стене', sub: Devices.fed(p, a) ? 'сыта до новой Луны' : 'клик: что-нибудь отдать', color: '#c98f7a' };
        }
        if (this.hover === 'lever' && this.hoverLever.startsWith('cache:')) {
            const c = (this.level.caches || []).find(x => x.id === this.hoverLever), gone = Traps.state(p, this.hoverLever) === 'off', can = Devices.canUse(w, s, c);
            return { name: 'Камень в кладке', sub: gone ? 'пусто' : can.ok ? 'сидит неплотно, клик: вынуть' : 'сидит неплотно; ' + can.reason, color: '#d9c07a' };
        }
        if (this.hover === 'door') {
            const a = Explore.doorAhead(w, s);
            return Explore.isLocked(w, a) ? { name: 'Запертая дверь', sub: this.lockWay(this.lockOfArch(a)), color: '#d9c07a' } : null;
        }
        if (this.hover === 'lever' && this.hoverLever.startsWith('note:')) return { name: 'Рисунок мелом', sub: Traps.state(p, this.hoverLever) ? Devices.hint(this.noteOf(this.hoverLever).order) : 'клик: рассмотреть' };
        if (this.hover === 'lever' && Devices.parse(this.hoverLever)) {
            const x = Devices.parse(this.hoverLever), can = Devices.canPull(w, s, this.hoverLever), n = this.noteOf('note:' + x.id), known = n && Traps.state(p, 'note:' + x.id);
            return { name: 'Рычаг, знак: ' + Devices.SIGNS[x.k], sub: can.ok ? (known ? 'на стене было: ' + Devices.hint(n.order) : '') : can.reason };
        }
        if (this.hover === 'lever') {
            const g = Explore.lever(w, this.hoverLever);
            if (!g || g.lever.hidden) return null;          // a hidden button gives itself away to the eye only
            const can = Explore.canPull(w, s, g.id);
            return { name: g.kind === 'sluice' ? 'Колесо' : g.kind === 'bolt' ? 'Засов' : g.kind === 'ladder' ? 'Лестница' : 'Рычаг', sub: can.ok ? (g.kind === 'ladder' ? 'клик: поставить к люку' : g.kind === 'bolt' ? 'клик: снять, путь будет открыт до новой Луны' : '') : can.reason };
        }
        if (this.hover === 'exit') return { name: 'Выход', sub: w.rooms[this.hoverExit] ? w.rooms[this.hoverExit].name : '', color: '#f0c35e' };
        if (this.hover === 'trap') { const t = (this.level.traps || []).find(x => x.id === this.hoverTrap); return t ? { name: Traps.KINDS[t.kind], sub: 'клик: ' + { spikes: 'вбить клин', bolt: 'перерезать шнур', bell: 'снять шнур', rot: 'обрушить ногой' }[t.kind], color: '#e2796a' } : null; }
        if (this.hover === 'shut') return { name: 'Дверь', sub: 'клик: закрыть' };
        return null;
    }

    // What a click would do to the trap under the pointer.
    setHover(kind) {
        const was = this.hover;
        super.setHover(kind);
        if (!kind && this.game) this.game.worldTip(null);
        const t = kind === 'trap' ? (this.level.traps || []).find(x => x.id === this.hoverTrap) : null;
        if (t) this.text('doorHint', { spikes: 'Плита стоит выше соседних. Клик: вбить клин', bolt: 'Шнур поперёк хода, в стене щель. Клик: перерезать', bell: 'Шнур тянется к колокольчику. Клик: снять', rot: 'Доски гнилые. Клик: обрушить ногой' }[t.kind]);
        else if (was === 'trap') super.refresh();
    }

    disarmTrap(id) {
        if (!this.canAct()) return;
        const can = Traps.canDisarm(this.profile, this.level.traps, this.world, this.s, id), t = can.trap;
        if (!can.ok) { if (can.reason) this.seal('Нельзя: ' + can.reason + '.'); return; }
        Traps.disarm(this.profile, t);
        GameLog.event('ловушка снята', { id, kind: t.kind });
        this.traps.set(id, 'off', t.kind !== 'rot');
        if (t.kind === 'rot') this.openHole(t);
        Sfx.play(t.kind === 'rot' ? 'crate' : t.kind === 'spikes' ? 'stick' : 'equipWood', { volume: 0.8 });
        const ev = Explore.wait(this.world, this.s, false);
        this.handle(ev);
        this.seal({ spikes: 'Вы вбили клин под плиту. Шипы не выйдут.', bolt: 'Шнур перерезан, самострел молчит.', bell: 'Шнур снят, колокольчик молчит.', rot: 'Вы ткнули доски ногой, и они ушли вниз. Внизу нижний этаж.' }[t.kind]);
        this.setHover('');
        this.refresh();
        this.encounterIn(ev);
    }

    // The hero has stepped onto a trap: what it does is done at once (a reload does not undo it), what it looks
    // like waits for him to get there. true — one went off.
    stepOnTrap() {
        const so = this.sortie, p = this.profile, s = this.s;
        if (!so || this.over || this.encounter || !this.traps) return false;
        const t = Traps.at(p, this.level.traps, s.i, s.j);
        if (!t) return false;
        this.queue = [];
        const r = Traps.spring(p, t, this.tier, (z) => this.acOf(z)), before = so.hp, dmg = Brawl.god ? 0 : r.dmg;
        so.hp = Math.max(0, so.hp - dmg);
        if (dmg > 0) BRAWL_HEAL.hurt(so);
        GameLog.event('ловушка', { id: t.id, kind: t.kind, roll: r.roll, dmg, hp: so.hp, before });
        /** @type {any[]} */
        let ev = [];
        if (t.kind === 'bell') ev = Explore.ring(this.world, s, Traps.params(this.tier).bell);
        if (t.kind === 'rot') {
            this.openHole(t);
            s.j = t.nj;
            ev = Explore.arrive(this.world, s);
            this.hero.command('sink:' + t.i + ',' + t.nj);
        }
        const dead = so.hp <= 0;
        if (dead) { this.locked = true; this.deathRec = this.game.applyDeath(); }
        this.trapFx = { t: (this.hero.stepSec || 1) * 0.92, trap: t, r: Object.assign(r, { dmg }), ev, dead };
        return true;
    }

    // What a trap has done to a walker: written at once, seen when he gets there.
    handle(ev) {
        super.handle(ev);
        for (const e of ev) {
            if (e.type === 'hushed') {
                const b = this.sortie.boons || {};
                this.seal(b.hushBy === 'quiet' ? 'Чутьё не выросло: настойка тишины держит ещё ' + (b.quiet || 0) + ' действий.'
                    : b.hushBy === 'bread' ? 'Чутьё не выросло: хлеб Кармы ещё держит. Осталось ' + (b.bread || 0) + '.'
                        : 'Чутьё не выросло: кровь в чаше ещё держит. Осталось ' + (b.hush || 0) + '.', 'pressure');
            }
            if (e.type !== 'snared') continue;
            const p = this.dungeon.cellCenter(e.i, e.j), so = this.dungeon.cellCenter(this.s.i, this.s.j);
            GameLog.event('враг в ловушке', { id: e.id, trap: e.trap.kind, dmg: e.dmg, dead: e.dead });
            if (e.dead) {
                Quests.killed(this.profile, e.kind, this.tier);
                Sortie.tally(this.sortie, e.kind);
                this.profile.fallen[e.id] = { x: p.x, y: p.y, f: p.h, h: Math.atan2(so.y - p.y, so.x - p.x) };
                Sortie.bodyBox(this.profile, e.id, e.kind, BRAWL_ENEMIES[e.kind].name);
            }
            this.snares.push({ t: (this.hero.stepSec || 1) * 0.95, e });
        }
    }

    snareUpdate(dt) {
        for (const x of this.snares.slice()) {
            if ((x.t -= dt) > 0) continue;
            this.snares.splice(this.snares.indexOf(x), 1);
            const e = x.e, t = e.trap, name = BRAWL_ENEMIES[e.kind].short, wk = this.walkers[e.id], fig = this.enemies[e.id], ps = this.s.patrols[e.id];
            this.traps.set(t.id, 'sprung', false);
            if (t.kind === 'rot') this.openHole(t);
            if (t.kind === 'bell') for (const k of [0, 260, 520]) setTimeout(() => Sfx.play('clang', { rate: 2.1, volume: 0.55 - k / 1600 }), k);
            else Sfx.play(t.kind === 'rot' ? 'crate' : e.hit ? 'meat' : 'miss');
            if (t.kind === 'rot' && wk && ps) {
                const p = this.dungeon.cellCenter(ps.i, ps.j);
                Object.assign(wk, { x0: p.x, y0: p.y, x1: p.x, y1: p.y, t: 1, f0: p.h, f1: p.h, r0: false, r1: false, j: ps.j });
                wk.fig.root.position.set(p.x, p.h, p.y);
            }
            if (e.dead && fig) {
                const at = this.profile.fallen[e.id], p = this.dungeon.cellCenter(e.i, e.j);
                fig.root.position.set(p.x, p.h, p.y);
                fig.setPose('dead', 0.4);
                if (at) Object.assign(at, this.lieAt(fig, at));
                const bx = at ? at.x : p.x, by = at ? at.y : p.y;
                fig.root.position.x = bx;
                fig.root.position.z = by;
                if (wk) Object.assign(wk, { x0: bx, y0: by, x1: bx, y1: by, t: 1, f0: p.h, f1: p.h });
                this.bodies.push(fig);
                this.makeBody(e.id, fig, 'body_' + e.id);
            }
            const what = { spikes: 'наступил на плиту', bolt: 'порвал шнур самострела', bell: 'задел колокольчик', rot: 'провалился на нижний этаж' }[t.kind];
            this.seal(name + ' ' + what + (e.dead ? ' и больше не встанет. Тело можно обыскать.' : e.dmg ? ': -' + e.dmg + ' HP.' : t.kind === 'bell' ? '. Звон слышат все рядом.' : ', но уцелел.'));
            this.refresh();
        }
    }

    // He looks down at his feet for a moment.
    lookDown(deg, sec) {
        this.hero.setAdvance(0, deg);
        setTimeout(() => { if (!this.fight.active) this.hero.setAdvance(0, 0); }, sec * 1000);
    }

    trapUpdate(dt) {
        if (this.traps) this.traps.update(dt);
        if (this.hurtT > 0 && (this.hurtT -= dt) <= 0) this.show('sHurt', false);
        const f = this.trapFx;
        if (!f || (f.t -= dt) > 0) return;
        this.trapFx = null;
        const { trap: t, r } = f, worn = r.place ? Inventory.armorOf(this.profile)[r.place] : '', hp = ': -' + r.dmg + ' HP.';
        if (t.kind !== 'hazard') this.traps.set(t.id, 'sprung', false);
        if (t.kind === 'mimic') { Sfx.play('crate'); Sfx.play(r.hit ? 'meat' : worn ? 'clang' : 'miss'); }
        if (t.kind === 'spikes') { Sfx.play('dagger'); Sfx.play('thud', { volume: 0.7 }); this.lookDown(50, 1); }
        if (t.kind === 'bolt') { Sfx.play('lever', { rate: 1.5 }); Sfx.play(r.hit ? 'meat' : worn ? 'clang' : 'miss'); }
        if (t.kind === 'bell') for (const k of [0, 260, 520]) setTimeout(() => Sfx.play('clang', { rate: 2.1, volume: 0.55 - k / 1600 }), k);
        if (t.kind === 'rot') { Sfx.play('crate'); Sfx.play('thud', { rate: 0.7 }); }
        if (r.dmg > 0) {
            Sfx.voice('hero', 'hurt');
            this.hero.shake(12, 0.4);
            this.show('sHurt', true);
            this.hurtT = 0.3;
        }
        const roll = r.roll ? ' Бросок ' + r.roll.total + ' против КД ' + r.roll.ac + '.' : '';
        this.handle(f.ev);
        this.seal(t.kind === 'spikes' ? (r.hit ? 'Плита ушла вниз, из щелей ударили шипы' + hp : worn ? 'Шипы скрежетнули по броне, ноги целы.' : 'Шипы прошли мимо: ногу вы отдёрнули.') + roll
            : t.kind === 'bolt' ? (r.hit ? 'Щёлкнул самострел, болт в корпус' + hp : worn ? 'Болт ударил в броню и отскочил.' : 'Болт свистнул мимо.') + roll
            : t.kind === 'mimic' ? (r.hit ? 'Крышка сомкнулась на руке' + hp : worn ? 'Зубы скрежетнули по наручу.' : 'Зубы щёлкнули, руку вы отдёрнули.') + roll + ' Клин в пасть, теперь можно брать.'
            : t.kind === 'bell' ? 'Шнур дёрнул колокольчик. Звон по всему ходу, Чутьё ' + this.s.pressure + '.'
            : t.kind === 'hazard' ? (HAZARD_KINDS[t.hz] || HAZARD_KINDS.gas).hurt + hp
            : 'Доски под ногами разошлись. Падение' + hp, r.roll ? 'roll' : 'deed');
        if (f.dead) {
            Sfx.voice('hero', 'death');
            this.text('sHpText', 'HP 0 / ' + this.sortie.hpMax);
            const hb = UI.get('sHpBar');
            if (hb) hb.setValue(0);
            const cause = t.kind === 'hazard' ? HAZARD_KINDS[t.hz] ? HAZARD_KINDS[t.hz].name.toLowerCase() : 'ядовитый газ'
                : { spikes: 'шипы из плиты', bolt: 'болт самострела', rot: 'падение с гнилого пола', mimic: 'зубы сундука' }[t.kind];
            setTimeout(() => this.game.onDeath('', null, this.deathRec, cause), 1300);
            return;
        }
        this.refresh();
        this.encounterIn(f.ev);
    }

    // M12: the bag rings on every step — louder the heavier it is.
    afterStep(ev) {
        super.afterStep(ev);
        const coins = Sortie.bagCoins(this.profile);
        if (coins > 0) this.jingle(Math.min(1, 0.15 + coins / 120));
        // 2026-11-25 the armour rings too
        const noise = Inventory.armorSum(this.profile, 'noise');
        if (noise > 0) Sfx.play('chain', { volume: Math.min(0.3, 0.06 * noise) });
        this.followTurn();
        this.lookOut();
        // 2026-11-25 a trap under his foot (not in the step that began a fight)
        if (!ev.some(x => x.type === 'encounter') && this.stepOnTrap()) return;
        // #82: a memory in the room just entered (no fight in it), else a quest's moment there
        const e = ev.find(x => x.type === 'enterRoom');
        if (e && !ev.some(x => x.type === 'encounter') && !this.talk.open) { if (!this.echoHere(e.room)) this.questHere(e.room); }
    }

    // 2026-11-26 the landmark seen (in its hall, or along open cells near it): on the map from now on, this Moon.
    lookOut() {
        const L = this.level.landmark, s = this.s;
        if (!L || s.seen['vista:' + L.room] || !Vistas.sees(this.world, this.level, s)) return;
        s.seen['vista:' + L.room] = true;
        this.vistaMark();
        this.seal('Впереди виден ориентир: ' + L.name + '. Он отмечен на карте.', 'landmark');
    }

    vistaMark() {
        const L = this.level.landmark, m = L && Vistas.mark(this.level, this.s);
        if (!m) return;
        this.map.marks = this.map.marks.filter(x => x.text !== m.text).concat([m]);
    }

    // The landmark's sound: now and then, louder the nearer (Vistas.loud); heard through the rock too.
    beacon(dt) {
        const L = this.level.landmark;
        if (!L || this.over || (this.beaconT -= dt) > 0) return;
        const k = typeof VISTA_BEACON_SEC !== 'undefined' ? VISTA_BEACON_SEC : 6;
        this.beaconT = k * (0.8 + Math.random() * 0.5);
        const v = Vistas.loud(this.world, this.level, this.s);
        if (v <= 0.02) return;
        const cue = { well: ['splash', 1.25], shaft: ['chain', 0.8], candles: ['splash', 0.6], scales: ['lever', 0.55], door: ['rumble', 0.8] }[L.kind];
        if (cue) Sfx.play(cue[0], { volume: (typeof VISTA_BEACON_VOLUME !== 'undefined' ? VISTA_BEACON_VOLUME : 0.5) * v, rate: cue[1] });
        // 2026-12-02 the same sound in the Chronicle, once a room
        const at = (this.tier || 1) + ':' + (this.s.room || 'corr');
        const what = { well: 'плеск воды', shaft: 'лязг цепи', candles: 'тихий плеск', scales: 'скрип рычага', door: 'гул за камнем' }[L.kind];
        if (what && this.beaconAt !== at) { this.beaconAt = at; Chronicle.add('noise', (v >= 0.5 ? 'Рядом' : 'Издалека') + ' слышен ' + what + '.'); }
    }

    // 2026-11-26 the world actions taken since the last look, each in a stretch that hurts, cost its HP (Hazards.js);
    // the last of them may kill him, as a trap does.
    hazardTick() {
        const s = this.s, so = this.sortie, n = (s.actions || 0) - (this.hazAt == null ? (s.actions || 0) : this.hazAt);
        this.hazAt = s.actions || 0;
        const h = n > 0 && !this.over && !this.encounter ? Hazards.at(this.level, s.i, s.j) : null, covered = this.hazardSafe || 0;
        this.hazardSafe = 0;
        if (!h || this.trapFx) return;
        // 2026-11-28 Веда's antidote: gas and the etching water take nothing while it works (the actions it covered)
        const safe = h.kind === 'gas' || h.kind === 'acid' ? Math.min(n, covered) : 0;
        const dmg = Brawl.god ? 0 : Hazards.cost(h, n - safe), K = Hazards.kind(h);
        if (!dmg && safe) { this.seal(K.name + ': противоядие держит, урона нет.'); return; }
        so.hp = Math.max(0, so.hp - dmg);
        if (dmg > 0) BRAWL_HEAL.hurt(so);
        GameLog.event('опасная клетка', { id: h.id, kind: h.kind, dmg, hp: so.hp });
        if (so.hp <= 0) {
            this.queue = [];
            this.locked = true;
            this.deathRec = this.game.applyDeath();
            this.trapFx = { t: 0.25, trap: { kind: 'hazard', id: h.id, hz: h.kind }, r: { dmg }, ev: [], dead: true };
            return;
        }
        Sfx.play(h.kind === 'fire' ? 'fire' : 'poison', { volume: 0.7 });
        if (h.kind === 'acid') Sfx.play('splash', { volume: 0.5 });
        if (dmg > 0) { Sfx.voice('hero', 'hurt'); this.hero.shake(5, 0.25); this.show('sHurt', true); this.hurtT = 0.25; }
        this.seal(K.hurt + ': -' + dmg + ' HP.');
    }

    // 2026-11-28 Мартен's scroll of return read on purpose: RECALL_READ_ACTS world actions, each a ring (the walkers move
    // meanwhile); a walker near, a click, a step or a blow (HP lost) breaks it and nothing is spent. Read — up with the bag.
    readRecall(ref) {
        if (this.dead || this.locked || this.encounter || !this.canAct()) return;
        const P = Goods.recallParams(), hp = this.sortie.hp;
        let n = 0;
        const has = () => (ref.belt != null ? this.profile.belt[ref.belt] === 'recall_scroll' : !!Inventory.find(this.profile, ref.bag));
        const step = () => {
            if (!has()) return;
            const ev = Explore.wait(this.world, this.s, false);
            this.handle(ev);
            this.refresh();
            this.encounterIn(ev);
            if (this.encounter || this.dead || this.over || this.sortie.hp < hp) { this.seal('Чтение сбито: свиток цел, начинать заново.'); GameLog.event('свиток возврата: сбит', { n }); return; }
            if (++n < P.acts) { this.actStart(P.sec, step, 'свиток'); this.seal('Читаете свиток: ' + n + ' из ' + P.acts + '.'); return; }
            if (ref.belt != null) this.profile.belt[ref.belt] = ''; else Inventory.remove(this.profile, ref.bag);
            this.queue = [];
            this.game.exitSortie('read');
        };
        this.seal('Вы разворачиваете свиток и читаете вслух. Ходок рядом, шаг или удар собьют чтение.');
        this.actStart(P.sec, step, 'свиток');
    }

    // 2026-11-28 the tincture of sight: the traps near him stand out (Traps3D.glow), while it works.
    sightGlow() {
        const b = (this.sortie && this.sortie.boons) || {}, n = Goods.params().sightCells, s = this.s;
        const ids = b.sight > 0 ? (this.level.traps || []).filter(t => !Traps.state(this.profile, t.id) && Math.max(Math.abs(t.i - s.i), Math.abs(t.j - s.j)) <= n).map(t => t.id) : [];
        const key = ids.join(',');
        if (key === this.glowKey) return;
        this.glowKey = key;
        this.traps.glow(ids);
    }

    // 2026-11-28 the tincture of the way: the nearest way up on the parchment, a mark and the dots to it (now — said).
    pathMark(now) {
        if (!(this.sortie && this.sortie.boons && this.sortie.boons.path)) return;
        const path = this.escapePath(['exit']) || this.escapePath(['up']);
        this.map.marks = this.map.marks.filter(m => m.text !== 'выход наверх');
        if (!path) { if (now) this.seal('Наверх отсюда пути нет: настойка тянет в камень.'); return; }
        const [i, j] = path[path.length - 1];
        this.map.marks = this.map.marks.concat([{ i, j, text: 'выход наверх' }]);
        this.map.setRoute(path);
        if (now) this.seal(path.length > 1 ? 'Настойка тянет наверх: выход отмечен на карте (M), до него ' + (path.length - 1) + ' клеток.' : 'Настойка тянет наверх, а выход вот он, под ногами.');
    }

    // How much farther the worn armour is heard, for the walkers (Explore.hearing).
    hearArmor() {
        const n = Inventory.noiseCells(this.profile);
        if (this.s.noise === n || (!n && !this.s.noise)) return;
        this.s.noise = n;
        super.refresh();
    }

    jingle(volume) {
        Sfx.play('coins', { volume });
    }

    refresh() {
        super.refresh();
        if (!this.sortie) return;          // the base constructor refreshes before this one is ready
        this.hearArmor();
        this.barStairs();
        const [gx, gy] = Explore.DIRS[this.s.facing], gate = Explore.gate(this.world, this.s.i, this.s.j, this.s.i + gx, this.s.j + gy);
        if (gate && !this.s.gates[gate.id] && gate.plate) this.text('doorHint', 'Решётка опущена, цепь уходит под плиту. Положите на неё груз из мешка');
        if (gate && !this.s.gates[gate.id] && gate.levers) this.text('doorHint', 'Решётка опущена, от неё три цепи. Рычаги где-то рядом');
        const door = Explore.doorAhead(this.world, this.s);
        if (Explore.isLocked(this.world, door)) this.text('doorHint', 'Дверь заперта: ' + this.lockWay(this.lockOfArch(door)));
        // 2026-11-26 a stretch that hurts: ahead, or under him
        const hzHere = Hazards.at(this.level, this.s.i, this.s.j), [hx, hy] = Explore.next(this.world, this.s.i, this.s.j, this.s.facing), hzNext = Hazards.at(this.level, hx, hy);
        if (hzHere) this.text('doorHint', Hazards.kind(hzHere).inside + ': -' + Hazards.kind(hzHere).dmg + ' HP за каждое действие. Выходите');
        else if (hzNext) this.text('doorHint', Hazards.kind(hzNext).near + ': -' + Hazards.kind(hzNext).dmg + ' HP за каждое действие там');
        const boons = (this.sortie && this.sortie.boons) || {};
        const goods = Goods.notes(this.sortie);
        if (boons.hush > 0 || goods) this.text('pressureNote', [boons.hush > 0 ? 'чаша держит Чутьё: ещё ' + boons.hush : '', goods].filter(Boolean).join(', '));
        if (this.encounter || this.map.isOpen || (this.talk && this.talk.open)) this.game.worldTip(null);
        // 2026-11-22 a bandage heals over the next world actions (a step, a door, a lever)
        if (this.regenAt == null) this.regenAt = this.s.actions || 0;
        while ((this.s.actions || 0) > this.regenAt) { this.regenAt++; Sortie.tickRegen(this.sortie); this.hazardSafe = (this.hazardSafe || 0) + (boons.antidote > 0 ? 1 : 0); Goods.tick(this.sortie); }
        this.hazardTick();
        this.sightGlow();
        this.checkpoint();
        const so = this.sortie, p = this.profile;
        // a room with a fire: the button sits him down by it
        const fire = this.encounter ? null : Fires.near(this.level, this.world, this.s), wood = fire ? Fires.left(p, fire.id) : 0;
        const burning = fire && wood > 0;
        const rb = UI.get('restBtn'), actB = UI.get('sAct');
        if (rb) rb.def.y = actB && actB.visible ? 150 : 96;       // above the action button when there is one
        this.show('restBtn', !this.encounter && !this.sitting && !this.dead);
        this.text('restBtn', burning ? (so.hp >= so.hpMax ? 'Костёр: HP полны' : 'К огню, в нём ' + wood + ' HP') : so.hp >= so.hpMax ? 'Отдых: HP полны' : 'Отдохнуть здесь (H)');
        if (this.sitting) this.sitText();
        const more = BRAWL_HEAL.left(so);
        const hurt = Sortie.hurtWords(p);
        this.text('sHpText', 'HP ' + so.hp + ' / ' + so.hpMax + (more ? ', лечится +' + more : '') + (hurt ? ', раны: ' + hurt : ''));
        const hb = UI.get('sHpBar');
        if (hb) hb.setValue(so.hp / so.hpMax);
        // the belt: three slots — a click or 1/2/3 uses one out of a fight (#62)
        p.belt.forEach((id, k) => { const it = id ? BRAWL_ITEM_DB[id] : null; this.text('sBelt' + k, (k + 1) + ' · ' + (it ? (it.short || it.name) + ' ' + BRAWL_HEAL.label(id) : '—')); });
        const coins = Sortie.bagCoins(p), ip = Inventory.params();
        this.text('sBagText', 'Мешок ' + Inventory.used(p) + '/' + ip.w * ip.h + (coins ? ' · ' + coins + ' сер.' : ''));
        this.text('sBagText2', Sortie.carried(p) ? '✉ пакет железа (контракт)' : p.shade ? '◉ ваш мешок — у Тени' : '');
        // 2026-12-02 the tier, the Moon and the debt went from the HUD line to the Chronicle (the same keys as the town)
        Chronicle.state('moon', p.moon, 'Луна ' + Klinch.roman(p.moon) + '.', 'moon');
        Chronicle.state('debt', p.debt + '|' + p.echo, 'Долг Печати: ' + p.debt + ' из ' + Sortie.params().debtMax + (p.echo ? ', Эхо ' + p.echo : '') + '.', 'debt');
        // M21: the tracked quest's current step in the corner
        const tl = this.game.heroWin ? this.game.heroWin.trackLine() : null;
        if (this.game.heroWin) this.game.heroWin.badge();
        // the music follows the danger: someone after the hero, or the whole tier (Чутьё 6)
        if (!this.encounter && this.s) Sfx.danger(this.s.pressure >= 6 ? 2 : Object.keys(this.s.patrols).some(id => this.s.patrols[id].mode === 'chase' && !this.s.defeated[id]) ? 1 : 0);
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
        if (id === 'recall_scroll') { this.readRecall({ belt: k }); return; }
        const r = Sortie.useItem(this.profile, this.sortie, { belt: k });
        this.usedItem(id, r);
    }

    // What a belt thing did out of a fight, said (the hero window's menu uses it too).
    usedItem(id, r) {
        const more = BRAWL_HEAL.left(this.sortie);
        this.seal(!r.ok ? 'Не сейчас: ' + r.reason + '.' : r.text ? Inventory.name(id) + ': ' + r.text + '.'
            : Inventory.name(id) + ': +' + r.healed + ' HP' + (more ? ', ещё +' + more + ' за следующие шаги, если не ударят' : '') + '.');
        if (r.ok) Sfx.play(id === 'bandage' || id === 'tourniquet' ? 'bandage' : 'potion');
        if (r.ok) GameLog.event('пояс: применено', { id, text: r.text || '', healed: r.healed || 0 });
        if (r.ok && Goods.effectOf(id) === 'path') this.pathMark(true);
        this.refresh();
    }

    bindUI() {
        super.bindUI();
        // sitting by a fire: a click or a key of movement gets him up
        const up = () => { if (this.sitting && this.hero.seatK > 0.5) this.standFromFire(this.sitting.free ? '' : 'Вы встаёте от огня. Костёр ещё горит, в нём ' + Fires.left(this.profile, this.sitting.id) + ' HP.'); };
        const canvas = this.dungeon.scene.getEngine().getRenderingCanvas(), own = { signal: this.ears.signal };
        if (canvas) {
            canvas.addEventListener('pointerdown', (e) => {
                if (this.dead) return;
                if (this.act && this.act.t > 0.12) { this.actBreak('вы отняли руку'); return; }   // (not the click that started it)
                if (e.button === 0) up();
                if (e.button === 2 && this.canAct()) { this.hoverAt(e.offsetX, e.offsetY); this.knock(); }
            }, own);
            canvas.addEventListener('contextmenu', (e) => { if (!this.dead) e.preventDefault(); }, own);
        }
        window.addEventListener('keydown', (e) => {
            if (!this.dead && this.act && !e.repeat && ['Space', 'Escape', 'KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyQ', 'KeyE', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) { e.preventDefault(); this.actBreak('вы отступили'); return; }
            if (!this.dead && this.sitting && !e.repeat && ['Space', 'Escape', 'KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) { e.preventDefault(); up(); }
        }, own);
        window.addEventListener('keydown', (e) => {
            if (e.code === 'KeyH' && !e.repeat && !this.dead && !this.locked && !this.fight.active && !this.sitting && !this.game.heroWin.isOpen) { e.preventDefault(); this.rest(); }
        }, own);
        for (let k = 0; k < 3; k++) { const b = UI.get('sBelt' + k); if (b) b.onClick(() => this.useBelt(k)); }
        window.addEventListener('keydown', (e) => {
            const k = ['Digit1', 'Digit2', 'Digit3'].indexOf(e.code);
            if (k >= 0 && !e.shiftKey && !e.repeat && !this.dead && !this.locked && !this.fight.active) { e.preventDefault(); this.useBelt(k); }
        }, own);
        const e = UI.get('sAct');
        if (e) e.onClick(() => { if (!this.dead && !this.locked && this.actFn) this.actFn(); });
    }

    update(dt) {
        super.update(dt);
        this.sitUpdate(dt);
        this.actUpdate(dt);
        this.trapUpdate(dt);
        this.snareUpdate(dt);
        this.devices.update(dt);
        this.hazards.update(dt);
        this.works.update(dt);
        this.beacon(dt);
        this.fight.update(dt);
        this.talk.update(dt);
        this.escapeUpdate(dt);
    }
}
