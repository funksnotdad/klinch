// KlinchGame.js — the game loop of P0 (?scene=game): Кромка (TownScene: its places, #69) ↔ a sortie (SortieScene) on
// layout A or B of the current Moon. One profile lives across them (Sortie.js); every move between
// the town and the Vault rebuilds the 3D scene (one View3D at a time). A live exit and a death end
// with a report — what happened and what it cost — before the town (GDD §9.3: consequences are
// shown before the return). No saves yet (M08): a page reload starts a fresh profile. The hero
// window and the journal (HeroWindow, M20/M21) open over the town or the Vault, never over a fight,
// a talk or a report. ?scene=hero — the gym of M20: the town with a bag full of the base weapons.
// M08 (#64): the game saves itself — on every entry to the town, after every deed there and at the
// start of a descent (Store, one key); a reload in the middle of a sortie wakes the hero in the town
// with what he took down. A start menu: «Продолжить» / «Новая игра» (the gym neither saves nor loads).

/** The save's key in Store (M08). */
const KLINCH_SAVE_KEY = 'klinch.save.v1';

/** Small helpers of the game's texts. */
const Klinch = {
    roman(n) {
        const r = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];
        return r[n] || String(n);
    }
};

class KlinchGame {
    /** @param {{ gym?: string }} [opts] */
    constructor(opts) {
        const o = opts || {};
        GameLog.event('видеокарта: ' + World3D.engine.getGlInfo().renderer);
        Talk.load();                       // the talks (Ink, #73) compile while the menu is up
        Flipbook3D.preload();              // the fire sheets, once for all rooms
        this.profile = Sortie.newProfile();
        Chronicle.bind(this.profile.chronicle);
        /** @type {any} */
        this.sortie = null;
        /** @type {any} TownScene | SortieScene */
        this.scene = null;
        /** @type {Dungeon3D | null} */
        this.dungeon = null;
        /** @type {FirstPerson | null} */
        this.hero = null;
        /** @type {(() => void) | null} */
        this.afterReport = null;
        this.cardOn = false;               // #82 a painted card is on screen
        this.cardT = 0;                    // its seconds left
        /** @type {Record<string, any> | null} #82 who follows the hero onto the next tier */
        this.carryFollower = null;
        /** @type {(() => void) | null} what comes after the card */
        this.cardThen = null;
        this.greeted = false;              // the first talk with Ждан has opened (#58)
        this.gym = o.gym === 'hero';
        this.inMenu = !this.gym;
        /** @type {Awaited<ReturnType<typeof HungerMenuScene.open>> | null} */
        this.menuView = null;
        /** @type {Promise<void> | null} */
        this.menuLoad = null;
        /** @type {{ elapsed: number, first: number, delay: number, gap: number, startedAt: number | null, failed: boolean } | null} */
        this.menuOpening = null;
        this.newConfirm = false;
        this.saveError = '';              // why the last write failed ('' — it did not)
        this.lastSaved = '';              // the last record written, without its time (not written twice)
        if (this.gym) this.gymHero();
        this.bindUI();
        this.heroWin = new HeroWindow(this);
        this.dev = new DevPanel(this);         // «~» — every cheat (PT 2026-11-20)
        for (const id of ['duelHud', 'brawlHud', 'exploreHud', 'sortieHud']) this.show(id, false);
        if (this.gym) {
            this.toHub();
            this.ready = this.dungeon.ready;
            this.heroWin.open('hero');
        } else {
            this.showMenu();
            this.ready = Promise.resolve();
        }
    }

    // --- Saves (M08, #64) ---------------------------------------------------------------------

    // where: 'town' | 'sortie' (written at the start of a descent: a reload mid-sortie returns to it).
    // Save.js: versioned, the previous record kept as a backup; a failed write is remembered and
    // the start menu says so.
    // run — the sortie as data (SortieScene.snapshot, #79): a reload continues from there. A record
    // equal to the last one written is not written again.
    save(where, run) {
        if (this.gym || this.inMenu) return;
        const rec = { at: where || 'town', profile: this.profile };
        if (run) rec.run = run;
        const text = JSON.stringify(rec);
        if (text === this.lastSaved) return;
        this.lastSaved = text;
        const r = Save.write(Store, KLINCH_SAVE_KEY, Object.assign(rec, { when: Date.now() }));
        this.saveError = r.ok ? '' : r.error;
        if (!r.ok) console.warn('KlinchGame: запись не удалась (' + r.error + ')');
        else if (where === 'sortie' && !this.lastSavedSortie) GameLog.event('сохранение: вылазка пишется');
        this.lastSavedSortie = where === 'sortie';
    }

    // The save as it can be read (Save.read: the main record, or its backup): { rec, from, error }.
    static readSave() {
        return Save.read(Store, KLINCH_SAVE_KEY);
    }

    static loadSave() {
        return KlinchGame.readSave().rec;
    }

    // A saved profile over a fresh one: fields added since the save get their defaults (renamed
    // ids are the save's migrations, Save.js).
    static profileFrom(saved) {
        const p = Object.assign(Sortie.newProfile(), saved);
        if (!p.stash || !Array.isArray(p.stash.pages)) p.stash = Sortie.newStash();
        const slots = Inventory.params().belt;
        if (!Array.isArray(p.belt)) p.belt = new Array(slots).fill('');
        while (p.belt.length < slots) p.belt.push('');
        if (!Array.isArray(p.chronicle)) p.chronicle = [];
        return p;
    }

    // --- The start menu -------------------------------------------------------------------------

    showMenu() {
        const read = KlinchGame.readSave(), d = read.rec;
        this.inMenu = true;
        this.releaseLevel();
        if (!this.menuOpening) {
            this.menuOpening = {
                elapsed: 0, first: Math.random() < 0.5 ? 0 : 1,
                delay: Sfx.rand(5, 5.2), gap: Sfx.rand(0.35, 0.75),
                startedAt: null, failed: false
            };
            Sfx.scene('menu');
        }
        this.newConfirm = false;
        this.show('hubHud', false);
        this.show('menuDim', true);
        const title = UI.get('menuTitle')?.el;
        title?.setAttribute('role', 'img');
        title?.setAttribute('aria-label', 'Hungerdeep');
        const over = KlinchGame.isOver(d);
        this.show('menuContinue', !!d && !over);
        UI.get('menuDim').el.dataset.primary = d && !over ? 'continue' : 'new';
        if (over && d.profile.ending === 'debt') this.text('menuInfo', 'Игра окончена: Луна прошла, а долг Печати не закрыт. Носитель снят с учёта.\n"Новая игра" начнёт заново.');
        else if (over) this.text('menuInfo', 'Игра окончена: ' + (d.profile.ending === 'break' ? '«Разорвать Печать» — дверь закрыта, Кромка живёт.' : '«Открыть Хранилище» — Кромку съели к утру.') + '\n«Новая игра» начнёт заново.');
        // 2026-12-02 (#142, the author): the menu says nothing of the moon, the debt or the town —
        // only what the player must know before pressing a button (a lost save, the end of the game).
        else if (d) this.text('menuInfo', (read.from === 'bak' ? 'Последняя запись повреждена, восстановлена предыдущая.' : '')
            + (this.saveError ? (read.from === 'bak' ? '\n' : '') + 'Последняя запись не удалась: место в браузере могло кончиться.' : ''));
        else this.text('menuInfo', read.error === 'newer' ? 'Сохранение сделано более новой версией игры, эта его не читает. "Новая игра" его сотрёт.'
            : read.error ? 'Сохранение повреждено и не читается. "Новая игра" начнёт заново.' : '');
        this.text('menuNew', 'Новая игра');
        if (this.menuView || this.menuLoad) return;
        this.menuLoad = HungerMenuScene.open(World3D.canvas).then(view => {
            if (!this.inMenu) {
                view.scene.dispose();
                return;
            }
            this.menuView = view;
            UI.get('menuDim').el.dataset.portal = 'live';
        }).catch(error => {
            if (this.menuOpening) this.menuOpening.failed = true;
            console.warn('Обитель Голода. Фон меню остался на кадре из сцены.', error);
        }).finally(() => { this.menuLoad = null; });
    }

    leaveMenu() {
        if (this.inMenu) Sfx.leaveMenu();
        this.inMenu = false;
        this.menuOpening = null;
        this.show('menuDim', false);
        delete UI.get('menuDim').el.dataset.portal;
        this.menuView?.scene.dispose();
        this.menuView = null;
    }

    /** @param {number} dt */
    renderMenu(dt) {
        const opening = this.menuOpening;
        if (!opening) return;
        if (document.getElementById('loading-screen').style.display === 'none') opening.elapsed += dt;
        if (opening.startedAt === null && opening.elapsed >= opening.delay && (this.menuView || opening.failed)) {
            opening.startedAt = opening.elapsed;
            if (opening.failed) UI.get('menuDim').el.dataset.portal = 'fallback';
        }
        const age = opening.startedAt === null ? -Infinity : opening.elapsed - opening.startedAt;
        const fireAges = [age - opening.gap, age - opening.gap];
        fireAges[opening.first] = age;
        Sfx.menuAir(fireAges);
        this.menuView?.render(Math.min(dt, 0.1), fireAges);
    }

    // A save whose game has ended (the Door's two endings, or the debt's, 2026-11-22): only a new game.
    static isOver(d) {
        const e = d && d.profile ? d.profile.ending : '';
        return e === 'break' || e === 'open' || e === 'debt';
    }

    menuContinue() {
        const d = KlinchGame.loadSave();
        if (!d || KlinchGame.isOver(d)) return;
        GameLog.event('меню: продолжить', { at: d.at, run: !!d.run, tier: d.run && d.run.sortie ? d.run.sortie.tier || 1 : 0 });
        this.profile = KlinchGame.profileFrom(d.profile);
        Chronicle.bind(this.profile.chronicle);
        this.greeted = true;
        // what was said before — at once when the talks are in: a talk the resumed scene opens must not be
        // wound back under the hero's hand
        const said = () => Talk.restore(this.profile.ink);
        if (Talk.story) said(); else Talk.load().then(said);
        if (this.profile.prologue === 'cellar') { this.cellar(); return; }   // M24: the cellars again
        if (d.at === 'sortie' && d.run && d.run.explore && d.run.sortie) { this.resume(d.run); return; }
        this.closeMenu(d.at === 'sortie' ? 'Вылазка прервана: вы в Кромке, с тем, что брали вниз.' : '');
    }

    // A sortie written mid-way (#79): the same layout, the same cell, the same fight with the same HP.
    resume(run) {
        this.leaveMenu();
        this.show('hubHud', false);
        if (run.belt) this.profile.belt = run.belt.slice();
        if (run.fight && run.encounter) this.profile.duels[run.encounter] = run.fight;
        this.sortie = Object.assign({ tier: 1 }, run.sortie);
        const level = this.sortieLevel(this.sortie.tier);
        const app = this.build(level);
        this.chronWhere(this.sortie.tier);
        this.scene = new SortieScene(app, level, this, run);
    }

    // The district of this Moon (#81): tier 1 under the whole town, its breaks as the Vdokh left
    // them (A ↔ B on a death); #82 — any tier of the Vault, its corridors re-dug the same way.
    sortieLevel(tier) {
        const T = LEVEL_TIERS[tier || 1] || LEVEL_TIERS[1];
        // the campfires and the traps of this Moon
        // 2026-11-26 the locks and their keys (Locks.js)
        // 2026-11-26 the crawls barred from the far side, the windows, the landmark (Shortcuts.js, Vistas.js: list 2, 3, 5)
        // 2026-12-02 an open hatch lets the pool out for good (Sortie.drained)
        const p = this.profile, t = tier || 1, dug = Vistas.lay(p, Shortcuts.lay(p, Sortie.drained(p, p.layout === 'A' ? T.A : T.B, t), t), t);
        // 2026-11-26 cracked walls, a flooded side passage (Cracks.js, Floods.js: list 7, 8), the statues (Statues.js, list 15)
        const works = Floods.lay(p, Cracks.lay(p, dug, t), t);
        const lv = Statues.lay(p, Devices.lay(p, Fires.light(p, works, t)), t);
        // 2026-11-26 gas, an etching water, burning oil (Hazards.js, list 21): after the traps, off them
        return Hazards.lay(p, Traps.lay(p, Locks.lay(p, lv, t), t), t);
    }

    // #82 the stairs within a sortie: the same sortie (HP, bag, belt) goes on a tier deeper or higher;
    // the tier left keeps its ink map; way 'down' arrives at the new tier's top stair, 'up' at its
    // way down (the stairs room). A new depth is remembered (the lift in Кромка goes there).
    changeTier(n, way) {
        if (!LEVEL_TIERS[n] || !this.sortie) return;
        GameLog.event('ярус: смена', { from: this.sortie.tier, to: n, way });
        const sc = this.scene;
        if (sc && sc.s) this.saveMap(sc.s);
        // the stairs taken down: he comes back up by the same ones (M27)
        const st = way === 'down' && sc && sc.s && sc.world ? sc.world.rooms[sc.s.room] : null;
        if (st && st.kind === 'stairs') Sortie.wentDown(this.sortie, this.sortie.tier, st.id);
        // who follows the hero comes down (or up) the stairs with him
        const f = sc && sc.s && sc.s.follow;
        this.carryFollower = f && f.mode === 'follow' ? { id: f.id, mode: 'follow', facing: 0 } : null;
        this.sortie.tier = n;
        Sortie.reached(this.sortie, n);
        if (n >= 2) Diary.think(this.profile, 'tier' + n);
        if (n > this.profile.depth) this.profile.depth = n;
        if (n >= 2) this.profile.depthOpen = true;
        // 2026-12-02 up through a barred hatch (the lift took him deeper): it opens from beneath, before the level is
        // laid (its water goes)
        const latch = way === 'up' ? Sortie.cameUp(this.profile, n) : [];
        if (latch.length) GameLog.event('люк открыт снизу', { tier: n, rooms: latch });
        const level = this.sortieLevel(n);
        const app = this.build(level);
        this.chronWhere(n);
        this.scene = new SortieScene(app, level, this, null, way);
        if (latch.length) this.scene.seal('Снизу решётка люка держалась на щеколде. Щеколда откинута, люк теперь открыт с обеих сторон.');
        this.scene.checkpoint();
    }

    // #82 quick travel (playtest 2026-11-19: «a hotkey to the dungeon from Кромка and to every next
    // tier»; since 2026-11-20 — the developer's window, DevPanel.js): v — a step (±1) or, absolute,
    // that tier. Not out of a fight, a talk or a report; it
    // skips what is left of the prologue.
    quickTravel(v, absolute) {
        const sc = this.scene;
        GameLog.event('быстрый переход', { v, absolute });
        if (this.inMenu || this.afterReport || !sc || sc.dead) return;
        if (sc.encounter || sc.locked && !(sc instanceof PrologueScene) || (sc.talk && sc.talk.open)) return;
        if (this.heroWin.isOpen) this.heroWin.close();
        const inSortie = sc instanceof SortieScene, from = inSortie ? this.sortie.tier : 0, to = absolute ? v : from + v;
        if (to < 0 || to > 5 || to === from) return;
        if (this.profile.prologue !== 'done') { this.profile.prologue = 'done'; this.greeted = true; }
        if (to === 0) { this.exitSortie(); return; }
        if (to > this.profile.depth) this.profile.depth = to;
        if (to >= 2) this.profile.depthOpen = true;
        if (inSortie) this.changeTier(to, to > from ? 'down' : 'up');
        else this.descend(to);
    }

    menuNew() {
        GameLog.event('меню: новая игра', { confirm: this.newConfirm });
        if (KlinchGame.loadSave() && !this.newConfirm) {
            this.newConfirm = true;
            this.text('menuNew', 'Точно? Сохранение будет стёрто');
            return;
        }
        Save.clear(Store, KLINCH_SAVE_KEY);
        Sfx.play('start');
        this.profile = Sortie.newProfile();
        Chronicle.bind(this.profile.chronicle);
        Talk.load().then(() => Talk.restore(''));                   // the talks start afresh
        this.greeted = false;
        Inventory.add(this.profile, 'ribbon');                         // M24: in his fist when he wakes
        Diary.think(this.profile, 'start');                            // the diary's first page
        this.cellar();
    }

    // --- The prologue (M24, Lore q-prolog-*) ------------------------------------------------------

    // The cellars under the crypt: a new game starts there (and a reload before the first return).
    cellar() {
        this.leaveMenu();
        for (const id of ['duelHud', 'brawlHud', 'exploreHud', 'sortieHud', 'hubHud']) this.show(id, false);
        const app = this.build(LEVEL_CELLAR);
        this.place = 'cellar';
        this.scene = new PrologueScene(app, this, 'cellar');
        this.save('town');
    }

    // The staged death in the cellars: no debt, the ribbon stays with the Shade; the slab in the
    // crypt, Ждан beside it.
    prologueWake() {
        Sortie.stagedDeath(this.profile);
        this.profile.prologue = 'slab';
        this.toTown('crypt', 'Возврат принят. Носитель на плите склепа.');
    }

    // The West road (from the gate): a walk into the fog.
    prologueRoad() {
        for (const id of ['hubHud', 'talkDim']) this.show(id, false);
        const app = this.build(LEVEL_ROAD);
        this.place = 'road';
        this.scene = new PrologueScene(app, this, 'road');
    }

    // The fog returned him to the slab — without a death, without debt. The first time Ждан is
    // waiting in the crypt.
    prologueBack() {
        this.profile.roadTried = true;
        if (this.profile.prologue === 'road') this.profile.prologue = 'back';
        this.toTown('crypt', 'Уход не предусмотрен. Носитель возвращён на плиту.');
    }

    closeMenu(line) {
        this.leaveMenu();
        this.toHub(line);
    }

    // The M20 gym: Ждан met, the shovel in the hands, the base weapons, a pouch and a draught in the
    // bag, two bandages on the belt, a death behind (the debt in the journal).
    gymHero() {
        const p = this.profile;
        this.greeted = true;
        p.met.zhdan = true;
        Object.assign(p, { debt: 40, deaths: 1, moon: 2, layout: 'B' });
        Inventory.addIn(p, Inventory.boxGrid(p.stash.pages[0]), 'silver_pouch', { coins: 45, source: 'gym' });
        p.hands = { r: 'shovel', l: 'shovel' };
        for (const id of ['iron_sword', 'knife', 'shield', 'axe', 'old_sword2h', 'axe2h', 'draught']) Inventory.add(p, id);
        Inventory.add(p, 'silver_pouch', { coins: 20, source: 'cache_e' });
        p.belt = ['bandage', 'bandage', ''];
    }

    // The hero window (and the stash, #62) may open: no report, no fight, no talk, no open map.
    canOpenWindow() {
        const sc = this.scene;
        if (this.afterReport || !sc || sc.dead) return false;
        if (sc instanceof TownScene) return !sc.talk.open && !sc.mapOpen;
        if (sc instanceof SortieScene) return !sc.encounter && !sc.fight.active && !sc.map.isOpen && !sc.locked;
        if (sc instanceof PrologueScene) return !sc.locked && sc.kind === 'road';
        return false;
    }

    // The window opened or closed (box — the container it showed): the sortie stands still under it;
    // the HUD below catches up after.
    onWindow(open, box) {
        this.worldTip(null);
        const sc = this.scene;
        if (sc instanceof SortieScene) {
            sc.locked = open;
            if (open) { sc.queue = []; sc.setHover(''); } else if (box) sc.afterBox(box);
        }
        if (!open && sc && sc.refresh) sc.refresh();
    }

    releaseLevel() {
        if (this.scene && this.scene.dispose) this.scene.dispose();
        this.scene = null;
        if (this.dungeon) this.dungeon.view.dispose();
        this.dungeon = null;
        this.hero = null;
        if (window.app?.game === this) {
            delete window.app.dungeon;
            delete window.app.hero;
        }
    }

    // A new 3D scene for a level: the old one goes with everything in it.
    build(level) {
        this.releaseLevel();
        this.dungeon = new Dungeon3D(level);
        this.hero = new FirstPerson(this.dungeon, level.start);
        window.app = Object.assign(window.app || {}, { dungeon: this.dungeon, hero: this.hero, game: this });
        return { dungeon: this.dungeon, hero: this.hero };
    }

    // Back from below (a live exit, a death) or the game's start: the hero wakes in the crypt (#69).
    toHub(line) {
        this.toTown('crypt', line || HUB_LINES.sealWake);
    }

    // 2026-12-02 the Chronicle's separator: the hero is on another tier, in Кромка, or the Moon is new.
    chronWhere(tier) {
        const p = this.profile;
        Chronicle.at({ tier, moon: p.moon });
        Chronicle.state('where', tier + ':' + p.moon, (tier ? 'Ярус ' + Klinch.roman(tier) : 'Кромка') + ', Луна ' + Klinch.roman(p.moon), 'sep');
    }

    // A place of Кромка (#69): its room, its person; the plan between places.
    toTown(place, line) {
        GameLog.event('Кромка: ' + place);
        for (const id of ['duelHud', 'brawlHud', 'exploreHud', 'sortieHud']) this.show(id, false);
        const app = this.build(LEVEL_TOWN[place] || LEVEL_TOWN.crypt);
        this.sortie = null;
        this.place = place;
        this.chronWhere(0);
        this.scene = new TownScene(app, this, place);
        if (line) this.scene.seal(line);
        if (this.inMenu) this.show('hubHud', false);
        this.save('town');
    }

    // A descent: by the Пролом to tier I, or by the Order's lift to a tier reached before (#82).
    descend(tier) {
        GameLog.event('спуск', { tier: tier || 1, depth: this.profile.depth, layout: this.profile.layout, moon: this.profile.moon });
        this.show('hubHud', false);
        for (const id of ['talkDim', 'prolDim', 'prolText', 'prolSub', 'prolHint', 'prolSeal']) this.show(id, false);
        this.sortie = Sortie.begin(this.profile, tier || 1);
        Diary.think(this.profile, 'descent');
        if (this.sortie.tier >= 2) Diary.think(this.profile, 'tier' + this.sortie.tier);
        const level = this.sortieLevel(this.sortie.tier);
        const app = this.build(level);
        this.chronWhere(this.sortie.tier);
        this.scene = new SortieScene(app, level, this);
        this.scene.checkpoint();            // written from the first step: a reload continues the sortie (#79)
    }

    // The ink map of this Moon outlives a live exit (GDD §8.2); beaten enemies and taken loot too.
    restoreMap(s) {
        const p = this.profile, m = p.maps[this.sortie ? this.sortie.tier : 1];
        if (m) for (const k of ['inked', 'seen', 'open', 'entered', 'gateSeen', 'gateSaw', 'pulled']) Object.assign(s[k], m[k] || {});
        for (const id of Object.keys(s.pulled || {})) if (id in s.gates) s.gates[id] = true;     // bridges stay down, grates up
        // PT 2026-11-20: each tier has its own Чутьё; left, it kept at most 5; its first Шевеление is spent
        if (m && m.pressure) {
            s.pressure = m.pressure;
            if (s.pressure >= 3) s.shift.phase = 'done';
        }
        Object.assign(s.defeated, p.defeated);
        s.rested = p.restMoon === p.moon;
    }

    saveMap(s) {
        const m = {};
        for (const k of ['inked', 'seen', 'open', 'entered', 'gateSeen', 'gateSaw', 'pulled']) m[k] = Object.assign({}, s[k]);
        m.pressure = Math.min(s.pressure || 0, typeof EXPLORE_KEEP_PRESSURE !== 'undefined' ? EXPLORE_KEEP_PRESSURE : 5);
        const old = this.profile.maps[this.sortie ? this.sortie.tier : 1];
        if (old && old.bought) m.bought = true;           // 2026-11-26 Каспар's map of this Moon (Trade.buyMap)
        this.profile.maps[this.sortie ? this.sortie.tier : 1] = m;
    }

    // A live exit: settlement, then the town — at the place this exit comes out at (PT 2026-11-20:
    // the Пролом's steps — the descent, the gravediggers' cellars — the crypt), not the slab.
    // 2026-11-28 recall — Мартен's scroll of return ('read' to the end, or 'death': it burnt at a deadly blow): the same
    // settlement, at his Обозный двор.
    exitSortie(recall) {
        this.exitReport(this.settleExit(recall || ''));
    }

    // The live exit's settlement, written at once (a reload keeps it); exitReport shows it.
    settleExit(recall) {
        const sc = this.scene, er = sc.world.rooms[sc.s.room], place = recall ? 'yard' : (er && er.to && TOWN_PLACES[er.to]) ? er.to : 'descent';
        GameLog.event(recall ? 'свиток возврата: ' + recall : 'выход наверх', { tier: this.sortie && this.sortie.tier, hp: this.sortie && this.sortie.hp });
        sc.over = true;                     // the sortie is settled: no more writing itself
        this.saveMap(sc.s);
        sc.locked = true;
        Sortie.home(this.profile, this.sortie);          // the wounds come home with him
        const sum = Sortie.summary(this.profile, this.sortie, null);       // before settle takes the iron and adds the pay
        const r = Sortie.settle(this.profile, this.sortie);
        const p = this.profile;
        // #82 who walked out with the hero is home (q-melovye-metki, q-senna-kletka)
        const f = sc.s.follow, home = f && f.mode === 'follow' ? f.id : '';
        if (home === 'janek') { p.story.janek_home = true; p.trust.karma = (p.trust.karma || 0) + 1; }
        if (home === 'senna') p.story.senna_home = true;
        this.save('town');                  // the outcome is written before the report (a reload keeps it)
        return { r, sum, place, home, recall };
    }

    exitReport(x, why) {
        const { r, sum, place, home, recall } = x, p = this.profile;
        const head = recall === 'death' ? ['Смертельный удар' + (why ? ' (' + why + ')' : '') + ': свиток на поясе вспыхнул, вы на Обозном дворе']
            : recall ? ['Свиток дочитан: вы на Обозном дворе'] : [];
        if (recall) Sfx.play('seal');
        this.report(recall ? 'Свиток возврата' : 'Вы вышли живым', head.concat([
            'Кошели: ' + r.coins + ' серебра' + (r.contract ? ' · контракт: ' + r.contract : '') + (r.order ? ' · заказ Печати: ' + r.order : ''),
            r.income ? 'Удержано Печатью в счёт долга: ' + r.withheld + ' (≤ 25% дохода)' : 'Дохода нет — удерживать нечего',
            'Вам: ' + r.paid + (r.contract ? ' · плата за контракт — кошелём ' + (r.where === 'stash' ? 'в кладовую' : 'в мешок') : '') + ' · долг ' + p.debt,
            (r.iron ? 'Пакет железа — для горна Радима · ' : '') + (r.belt ? 'на поясе ' + r.belt + ' · ' : '') + 'мешок и карта этой Луны — с вами',
            home === 'janek' ? 'Янек дома: Карма молча ставит на стол вторую миску' : home === 'senna' ? 'Сенна в Кромке: Карма даст ей угол и работу'
                : 'HP ' + Sortie.hpOf(p) + ' / ' + Sortie.params().heroHp + (p.hp == null ? '' : ': сами не восстановятся. Снадобье или кровать в таверне')
                    + (Sortie.hurtWords(p) ? '. Раны: ' + Sortie.hurtWords(p) + ', их шьёт Веда' : '')
        ]), r.income ? 'Расчёт произведён. Без процентов.' : 'Пустой выход тоже выход.',
            () => this.runSummary(sum, null, () => this.toTown(place, r.income ? 'Расчёт произведён. Без процентов.' : 'Пустой выход тоже выход.')));
    }

    // 2026-11-28 (the author's list 48) the sortie's summary after the settlement or the death's account:
    // what was brought, what was lost, who was killed, how deep. cause — the death's (null: a live exit).
    runSummary(sum, cause, then) {
        GameLog.event('итог вылазки', { got: sum.got.length, lost: sum.lost.length, kills: sum.kills.join(', '), deepest: sum.deepest, silver: sum.silver, cause: cause || '' });
        const list = (pre, rows) => { for (let k = 0; k < 6; k++) this.text(pre + (k + 1), rows[k] || ''); };
        this.text('rsTitle', cause ? 'Итог вылазки: гибель' : 'Итог вылазки');
        list('rsGot', sum.got.length ? sum.got : ['ничего']);
        this.text('rsLostHead', 'Потеряно');
        list('rsLost', sum.lost.length ? sum.lost : [cause ? 'мешок был пуст' : 'ничего']);
        this.text('rsKills', 'Убиты: ' + (sum.kills.length ? sum.kills.join(', ') : 'никто'));
        this.text('rsDeep', 'Глубже всего: ярус ' + Klinch.roman(sum.deepest) + (cause ? '. Причина: ' + cause : ''));
        this.text('rsSilver', cause ? 'Серебро из мешка ушло к Тени' : 'Серебра вынесено: ' + sum.silver);
        this.afterReport = then;
        this.show('reportDim', true);
        this.show('rsPanel', true);
    }

    // Death, applied and written at once (the fatal exchange, #79): a reload under the reveal or the
    // report does not undo it. Returns what the report shows.
    // 2026-11-28 Мартен's scroll of return on the belt: no death — a live exit with RECALL_HP and the bag ({ recall }).
    applyDeath() {
        if (this.sortie && this.scene instanceof SortieScene && Goods.recallAtDeath(this.profile)) {
            Object.assign(this.sortie, { hp: Goods.recallParams().hp, regen: [] });
            return { recall: this.settleExit('death') };
        }
        if (this.scene) this.scene.over = true;
        const carried = Sortie.carried(this.profile);
        const sc = this.scene instanceof SortieScene ? this.scene : null;
        const d = Sortie.die(this.profile, this.sortie, sc && sc.s ? { tier: sc.tier, i: sc.s.i, j: sc.s.j } : null);
        Diary.think(this.profile, 'death');
        this.save('town');
        return { d, carried };
    }

    // The name of what is under the cursor in the world (2026-11-25): { name, sub, color } at a canvas point; null — none.
    worldTip(tip, px, py) {
        const e = UI.get('wTip'), n = UI.get('wTipName'), b = UI.get('wTipSub');
        if (!e || !n || !b) return;
        if (!tip || !tip.name || this.heroWin.isOpen || this.afterReport || this.inMenu) { e.show(false); return; }
        const k = UI.scale(), S = UI.size(), w = 22 + Math.max(tip.name.length * 7.4, (tip.sub || '').length * 6.2), h = tip.sub ? 44 : 30;
        n.def.color = tip.color || '#e6d5b8';
        n.setText(tip.name);
        b.setText(tip.sub || '');
        Object.assign(e.def, { w, h, x: Math.min(S.w - w - 6, px / k + 18), y: Math.min(S.h - h - 6, py / k + 16) });
        e.show(true);
    }

    // Death: one atomic result, shown before the return (GDD §9.3). applied — the death already
    // applied at the fatal exchange; cause — what killed him, when it was no enemy (a trap).
    onDeath(room, bs, applied, cause) {
        const a = applied || this.applyDeath(), e = bs && BRAWL_ENEMIES[bs.enemyId], name = e ? (e.look === 'shade' ? 'Тень' : e.name) : 'враг';
        if (a.recall) { this.exitReport(a.recall, cause || name); return; }
        GameLog.event('гибель', { room, enemy: bs && bs.enemyId, tier: this.sortie && this.sortie.tier });
        const { d, carried } = a;
        Sfx.scene('death');
        Sfx.play('seal');
        // #82 (C01): the return — the slab in the crypt, painted, before the account of what it cost
        const why = cause || name + ' — последний размен', sum = Sortie.summary(this.profile, this.sortie, d);
        const account = () => this.report('Гибель', [
            'Причина: ' + why,
            'Долг Печати: ' + d.debt + ' / ' + Sortie.params().debtMax + (d.debt ? ', срок: ' + d.cycle + ' из ' + d.cycleMax : ', закрыт'),
            'Новая Луна ' + Klinch.roman(d.moon) + ': планировка ' + d.layout + ', карта скрыта, встречи и кострище заново',
            d.shade ? '◉ Мешок (' + d.items + ' вещ., ' + d.bagCoins + ' сер.) — у Тени в «Логове Шныря»' + (d.lostOld ? '; прежний мешок потерян' : '')
                : 'Мешок пуст — Тени нет' + (d.lostOld ? '; прежний мешок (' + d.lostOld + ') потерян' : ''),
            (carried ? 'Пакет контракта — с вами (привязан)' : 'Подземелье перестроено — сундуки снова закрыты') + (d.beltLost ? ' · пояс потерян (' + d.beltLost + ')' : '') + (d.handsLost ? ' · оружие потеряно (' + d.handsLost + ')' : '') + (d.armorLost ? ' · одежда потеряна (' + d.armorLost + ')' : '')
        ], HUB_LINES.sealDeath, () => this.runSummary(sum, why, () => this.toHub(HUB_LINES.sealDeath)));
        const next = () => { if (d.over) this.debtEnd(d); else account(); };
        this.card('assets/art/13-awakening.jpg', 'Возврат № ' + (this.profile.deaths + 1), 'Печать вернула носителя на плиту. Расходы приложены.', 4, () => this.sealWindow(d, next));
    }

    // 2026-11-22 the Seal's window after a death: the debt is written off the stash, as much as there
    // is (Sortie.die has done it already, so that leaving the game does not escape it); what is left
    // has to be cleared before the Moon's cycle ends.
    sealWindow(d, then) {
        const left = d.due - d.sealPaid;
        GameLog.event('печать: списание', { due: d.due, stash: d.stash, paid: d.sealPaid, left, cycle: d.cycle, over: d.over });
        this.report('Печать', [
            'Долг Печати: ' + d.due + ' серебра' + (d.night ? '.' : ', из них за этот возврат ' + d.debtAdded + '.'),
            'В Кладовой: ' + d.stash + ' серебра.',
            !left ? 'Печать списывает весь долг: ' + d.sealPaid + '.' : d.sealPaid ? 'Печать списывает сколько есть: ' + d.sealPaid + '. Остаток ' + left + ' остаётся долгом.' : 'Списывать нечего. Долг ' + left + ' остаётся за носителем.',
            !left ? 'Долг закрыт. Луна начинает счёт заново.' : d.over ? 'Это ' + d.cycle + '-я Луна с долгом из ' + d.cycleMax + ': срок вышел.' : 'Закрыть остаток до конца срока: ' + d.cycle + ' из ' + d.cycleMax + '.',
            left && !d.over && d.cycle === d.cycleMax - 1 ? 'Следующая смерть или ночь с долгом станет последней.' : ''
        ], d.over ? 'Взыскание по сроку.' : d.night ? 'Срок вышел. Взыскивается из Кладовой.' : 'Расходы на возврат взыскиваются из Кладовой.', then, 'Списать');
    }

    // 2026-11-22 the Moon's cycle ran out with the debt still there: the game is over (profile.ending
    // 'debt' is saved; the menu says so and offers a new game).
    debtEnd(d) {
        GameLog.event('финал: долг', { debt: d.debt, deaths: this.profile.deaths });
        Sfx.scene('ending');
        this.report('Взыскание', [
            'Луна прошла, а долг Печати так и не закрыт: ' + d.debt + ' серебра.',
            'Конторы закрыли счёт носителя. Возвращать его больше не за что.',
            'Плита в склепе осталась пустой. Ждан ждал до утра, потом погасил свечу.'
        ], 'Носитель снят с учёта за долги.', () => { this.toHub(' '); this.showMenu(); }, 'Конец');
    }

    // #82 a painted card (the artbook): a picture over the whole screen, a title and a line on a
    // band — a tier's first arrival, «Первый огонь» (C02), the return after a death (C01). `sec`
    // seconds or a click or a key; then `then`.
    card(pic, title, sub, sec, then) {
        GameLog.event('карточка: ' + title, { sec });
        const e = UI.get('tierCard');
        if (!e) { if (then) then(); return; }
        e.setImage(pic);
        this.text('tierTitle', title);
        this.text('tierSub', sub);
        e.show(true);
        this.cardOn = true;
        this.cardT = sec;
        this.cardThen = then || null;
    }

    endCard() {
        if (!this.cardOn) return;          // (not «seconds left > 0»: the timer gets here at ≤ 0 — PT 2026-11-20)
        GameLog.event('карточка закрыта');
        this.cardOn = false;
        this.cardT = 0;
        this.show('tierCard', false);
        const f = this.cardThen;
        this.cardThen = null;
        if (f) f();
    }

    // #82 the end of the way down (the Door of the Hunger, vault.ink): the ending is written, shown,
    // and then — the guard's ending goes on (back to the slab, the Vault still below); the other two
    // end the game: the menu says how it ended, «Новая игра» starts again.
    ending(kind) {
        GameLog.event('финал: ' + kind, { echo: this.profile.echo, silence: this.profile.silence });
        const p = this.profile, full = p.echo >= Sortie.params().fullEcho;
        p.ending = kind;
        if (this.scene) this.scene.over = true;
        if (kind === 'accept') {
            p.log.push('Финал: Печать принята.');
            this.save('town');
            this.report('Принять Печать', [
                'Ты остался. Дверь держит Печать — и ты вместе с ней.',
                'Кромка жива: свет под дверью «Старины Имп», рукавица сохнет на заборе у кузни.',
                full ? 'Ты знаешь, кем был. Знаешь, кто снял Ключи. С этим и спускаешься — уже по своей воле.' : 'Правды ты так и не узнал целиком. Эха мало — черепа внизу ещё помнят то, чего не помнишь ты.',
                'Ключи — на поясе. Хранилище — под ногами. Спуск открыт.'
            ], 'Носитель зарегистрирован бессрочно. Добро пожаловать на службу.', () => this.toHub('Возврат принят. Служба продолжается.'));
            return;
        }
        const lines = kind === 'break' ? [
            'Три Ключа встали в скважины: Железо, Золото, Слово. Последний засов — ты сам.',
            'Печать на запястье треснула, как лёд. Дверь закрылась; иней на канале растаял.',
            'Голос за дверью замолчал. Он и не был её голосом.',
            'Ждан хоронит тебя под именем — Кассиан. Ида выводит буквы на кресте сама.',
            'Кромка живёт. Утром Радим разжигает горн.'
        ] : [
            'Ты повернул Ключ сам — как тогда, у Врат. Дверь открылась.',
            'Мэй вышла из щели и улыбнулась. Не тем лицом.',
            'Голод больше не поднимался по погребам — ему было незачем: его впустили.',
            'Кромку съели к утру. Свет под дверью таверны не зажёгся.',
            'Печать на запястье погасла: учитывать больше некого.'
        ];
        p.log.push(kind === 'break' ? 'Финал: Печать разорвана, дверь закрыта.' : 'Финал: Хранилище открыто.');
        Sfx.scene('ending');
        this.save('town');
        this.report(kind === 'break' ? 'Разорвать Печать' : 'Открыть Хранилище', lines,
            kind === 'break' ? 'Возврат не оформлен. Носитель снят с учёта.' : 'Расходы приложены.', () => { this.toHub(' '); this.showMenu(); });
    }

    report(title, lines, seal, then, btn) {
        this.text('reportTitle', title);
        for (let k = 0; k < 5; k++) this.text('reportLine' + (k + 1), lines[k] || '');
        this.text('reportSeal', seal ? 'Печать: ' + seal : '');
        this.text('reportBtn', btn || 'В Кромку');
        this.afterReport = then;
        this.show('reportDim', true);
        this.show('reportPanel', true);
    }

    bindUI() {
        const m = (id, fn) => { const b = UI.get(id); if (b) b.onClick(fn); };
        m('menuContinue', () => { Sfx.play('start'); this.menuContinue(); });
        Sfx.init();
        m('menuNew', () => this.menuNew());
        const settings = UI.get('menuSettings');
        if (settings) settings.setEnabled(false);          // no settings screen yet: shown dim, does nothing
        m('menuExit', () => {
            GameLog.event('меню: выход', {});
            window.close();
            // A tab the player opened is not the game's to close: the browser keeps it.
            setTimeout(() => { if (this.inMenu) this.text('menuInfo', 'Браузер не даёт игре закрыть вкладку. Закройте её сами: игра сохраняется сама.'); }, 300);
        });
        window.addEventListener('keydown', (ev) => {
            if (this.inMenu && (ev.code === 'Enter' || ev.code === 'Space')) { ev.preventDefault(); if (KlinchGame.loadSave() && !KlinchGame.isOver(KlinchGame.loadSave())) this.menuContinue(); else this.menuNew(); }
        });
        // a card ends at a click or a key, and that click or key does nothing else
        const skip = (ev) => { if (this.cardOn && !ev.repeat) { ev.stopPropagation(); ev.preventDefault(); this.endCard(); } };
        window.addEventListener('pointerdown', skip, true);
        window.addEventListener('keydown', skip, true);
        const close = () => {
            this.show('reportDim', false);
            this.show('reportPanel', false);
            this.show('rsPanel', false);
            const then = this.afterReport;
            this.afterReport = null;
            if (then) then();
        };
        m('reportBtn', close);
        m('rsBtn', close);
    }

    text(id, v) { const e = UI.get(id); if (e) e.setText(v); }
    show(id, on) { const e = UI.get(id); if (e) e.show(on); }

    // The place's music and ambience (SoundData.js SOUND_SCENES): a town place 'town:<id>', a tier by
    // its number, 'cellar', 'road'; the same ones go on across scenes of one place.
    ambience(key) {
        Sfx.scene(key);
    }

    // «Where the player is» for the log (GameLog.where): the scene and what is open over it.
    whereLine() {
        const sc = this.scene, p = this.profile;
        if (this.inMenu) return 'меню';
        let at = 'нет сцены';
        if (sc instanceof TownScene) at = 'Кромка: ' + this.place + (sc.talk.open ? ' · разговор ' + sc.talk.id : '') + (sc.mapOpen ? ' · план города' : '');
        else if (sc instanceof PrologueScene) at = 'пролог: ' + sc.kind + (sc.locked ? ' · заблокирован' : '');
        else if (sc instanceof SortieScene) {
            const s = sc.s, f = sc.fight;
            at = 'ярус ' + ((this.sortie && this.sortie.tier) || 1) + ' · клетка ' + s.i + ',' + s.j + ' · ' + (s.room || 'коридор') + ' · HP ' + (this.sortie ? this.sortie.hp : '?')
                + (sc.encounter ? ' · бой: ' + (f.s ? f.s.enemyId + ', размен ' + f.s.round : sc.encounter) : '') + (sc.talk.open ? ' · разговор ' + sc.talk.id : '')
                + (sc.map.isOpen ? ' · карта' : '') + (sc.locked && !sc.encounter && !sc.talk.open ? ' · заблокирован' : '') + (s.follow ? ' · ' + s.follow.id + ': ' + s.follow.mode : '');
        }
        return at + (this.cardOn ? ' · карточка' : '') + (this.afterReport ? ' · отчёт' : '') + (this.heroWin && this.heroWin.isOpen ? ' · окно героя' : '')
            + ' · Луна ' + p.moon + ' · пролог ' + p.prologue;
    }

    update(dt) {
        this.whereT = (this.whereT || 0) - dt;
        if (this.whereT <= 0) {
            this.whereT = typeof GAME_LOG_WHERE_SEC !== 'undefined' ? GAME_LOG_WHERE_SEC : 1;
            try { const e = World3D.engine; GameLog.where(this.whereLine(), { fps: Math.round(e.getFps()), size: e.getRenderWidth() + 'x' + e.getRenderHeight() }); } catch (e) { /* the log never breaks the game */ }
        }
        // a talk or a report: the music and ambience step back (audio-design: ducking under speech)
        const want = this.afterReport || (UI.get('talkDim') && UI.get('talkDim').visible) ? 0.45 : 1;
        this.duck = (this.duck == null ? 1 : this.duck) + (want - (this.duck == null ? 1 : this.duck)) * Math.min(1, dt * 3);
        Sfx.duck(Math.round(this.duck * 50) / 50);
        if (this.cardOn && (this.cardT -= Math.min(dt, 0.1)) <= 0) this.endCard();     // not the long first frame after a build
        if (this.hero) this.hero.update(dt);
        if (this.scene) this.scene.update(dt);
        if (this.dungeon) this.dungeon.update(dt);
        Chronicle.tick(this.inMenu || this.scene instanceof PrologueScene);
        window.__metrics = Object.assign(window.__metrics || {}, {
            mode: this.inMenu ? 'menu' : this.scene instanceof TownScene ? 'town:' + this.place :
                this.scene instanceof PrologueScene ? 'prologue:' + this.scene.kind : 'sortie',
            profile: { silver: Sortie.wallet(this.profile), debt: this.profile.debt, moon: this.profile.moon, layout: this.profile.layout,
                deaths: this.profile.deaths, iron: this.profile.iron, forgeLit: this.profile.forgeLit, contract: this.profile.contract,
                shade: this.profile.shade ? this.profile.shade.items.length : 0, hands: Object.assign({}, this.profile.hands), belt: this.profile.belt.slice(),
                bag: this.profile.bag.map(x => x.id + '@' + x.x + ',' + x.y + (x.rot ? 'r' : '')), coins: Sortie.bagCoins(this.profile) },
            sortie: this.sortie ? { hp: this.sortie.hp } : null
        });
    }
}
