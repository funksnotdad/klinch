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
        Talk.load();                       // the talks (Ink, #73) compile while the menu is up
        this.profile = Sortie.newProfile();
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
        this.greeted = false;              // the first talk with Ждан has opened (#58)
        this.gym = o.gym === 'hero';
        this.inMenu = !this.gym;           // the start menu holds the town until a choice (M08)
        this.newConfirm = false;
        this.saveError = '';              // why the last write failed ('' — it did not)
        this.lastSaved = '';              // the last record written, without its time (not written twice)
        if (this.gym) this.gymHero();
        this.bindUI();
        this.heroWin = new HeroWindow(this);
        for (const id of ['duelHud', 'brawlHud', 'exploreHud', 'sortieHud']) this.show(id, false);
        this.toHub();
        this.ready = this.dungeon.ready;
        if (this.gym) this.heroWin.open('hero');
        else this.showMenu();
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
        return p;
    }

    // --- The start menu -------------------------------------------------------------------------

    showMenu() {
        const read = KlinchGame.readSave(), d = read.rec;
        this.inMenu = true;
        this.newConfirm = false;
        this.show('hubHud', false);
        this.show('menuDim', true);
        this.show('menuContinue', !!d);
        if (d) {
            const p = KlinchGame.profileFrom(d.profile);
            this.text('menuInfo', 'Луна ' + Klinch.roman(p.moon) + ' · серебро ' + Sortie.wallet(p) + ' · долг ' + p.debt + ' · смертей ' + p.deaths
                + (p.forgeLit ? ' · горн горит' : '') + (d.at === 'sortie' ? (d.run ? '\nВылазка не закончена — продолжите с того места, где прервались.' : '\nПоследняя вылазка не закончена — вы вернётесь в Кромку с тем, что брали вниз.') : '')
                + (read.from === 'bak' ? '\nПоследняя запись повреждена — восстановлена предыдущая.' : '')
                + (this.saveError ? '\nПоследняя запись не удалась — место в браузере могло кончиться.' : ''));
        } else this.text('menuInfo', read.error === 'newer' ? 'Сохранение сделано более новой версией игры — эта его не читает. «Новая игра» его сотрёт.'
            : read.error ? 'Сохранение повреждено и не читается. «Новая игра» начнёт заново.'
            : 'Сохранения нет. Игра записывает себя сама: в Кромке и на каждом спуске.');
        this.text('menuNew', 'Новая игра');
    }

    menuContinue() {
        const d = KlinchGame.loadSave();
        if (!d) return;
        this.profile = KlinchGame.profileFrom(d.profile);
        this.greeted = true;
        Talk.load().then(() => Talk.restore(this.profile.ink));    // what was said before
        if (this.profile.prologue === 'cellar') { this.cellar(); return; }   // M24: the cellars again
        if (d.at === 'sortie' && d.run && d.run.explore && d.run.sortie) { this.resume(d.run); return; }
        this.closeMenu(d.at === 'sortie' ? 'Вылазка прервана: вы в Кромке, с тем, что брали вниз.' : '');
    }

    // A sortie written mid-way (#79): the same layout, the same cell, the same fight with the same HP.
    resume(run) {
        this.inMenu = false;
        this.show('menuDim', false);
        this.show('hubHud', false);
        if (run.belt) this.profile.belt = run.belt.slice();
        if (run.fight && run.encounter) this.profile.duels[run.encounter] = run.fight;
        this.sortie = Object.assign({}, run.sortie);
        const level = this.sortieLevel();
        const app = this.build(level);
        this.scene = new SortieScene(app, level, this, run);
    }

    // The district of this Moon (#81): tier 1 under the whole town, its breaks as the Vdokh left
    // them (A ↔ B on a death).
    sortieLevel() {
        return this.profile.layout === 'A' ? LEVEL_TIER1_A : LEVEL_TIER1_B;
    }

    menuNew() {
        if (KlinchGame.loadSave() && !this.newConfirm) {
            this.newConfirm = true;
            this.text('menuNew', 'Точно? Сохранение будет стёрто');
            return;
        }
        Save.clear(Store, KLINCH_SAVE_KEY);
        this.profile = Sortie.newProfile();
        Talk.load().then(() => Talk.restore(''));                   // the talks start afresh
        this.greeted = false;
        Inventory.add(this.profile, 'ribbon');                         // M24: in his fist when he wakes
        this.cellar();
    }

    // --- The prologue (M24, Lore q-prolog-*) ------------------------------------------------------

    // The cellars under the crypt: a new game starts there (and a reload before the first return).
    cellar() {
        this.inMenu = false;
        this.show('menuDim', false);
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
        this.inMenu = false;
        this.show('menuDim', false);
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
        const sc = this.scene;
        if (sc instanceof SortieScene) {
            sc.locked = open;
            if (open) { sc.queue = []; sc.setHover(''); } else if (box) sc.afterBox(box);
        }
        if (!open && sc && sc.refresh) sc.refresh();
    }

    // A new 3D scene for a level: the old one goes with everything in it.
    build(level) {
        if (this.scene && this.scene.dispose) this.scene.dispose();
        this.scene = null;
        if (this.dungeon) this.dungeon.view.dispose();
        this.dungeon = new Dungeon3D(level);
        this.hero = new FirstPerson(this.dungeon, level.start);
        window.app = Object.assign(window.app || {}, { dungeon: this.dungeon, hero: this.hero, game: this });
        return { dungeon: this.dungeon, hero: this.hero };
    }

    // Back from below (a live exit, a death) or the game's start: the hero wakes in the crypt (#69).
    toHub(line) {
        this.toTown('crypt', line || HUB_LINES.sealWake);
    }

    // A place of Кромка (#69): its room, its person; the plan between places.
    toTown(place, line) {
        for (const id of ['duelHud', 'brawlHud', 'exploreHud', 'sortieHud']) this.show(id, false);
        const app = this.build(LEVEL_TOWN[place] || LEVEL_TOWN.crypt);
        this.sortie = null;
        this.place = place;
        this.scene = new TownScene(app, this, place);
        if (line) this.scene.seal(line);
        if (this.inMenu) this.show('hubHud', false);
        this.save('town');
    }

    descend() {
        this.show('hubHud', false);
        this.sortie = Sortie.begin(this.profile);
        const level = this.sortieLevel();
        const app = this.build(level);
        this.scene = new SortieScene(app, level, this);
        this.scene.checkpoint();            // written from the first step: a reload continues the sortie (#79)
    }

    // The ink map of this Moon outlives a live exit (GDD §8.2); beaten enemies and taken loot too.
    restoreMap(s) {
        const p = this.profile, m = p.map;
        if (m) for (const k of ['inked', 'seen', 'open', 'entered', 'gateSeen', 'gateSaw']) Object.assign(s[k], m[k] || {});
        Object.assign(s.defeated, p.defeated);
        s.rested = p.restMoon === p.moon;
    }

    saveMap(s) {
        const m = {};
        for (const k of ['inked', 'seen', 'open', 'entered', 'gateSeen', 'gateSaw']) m[k] = Object.assign({}, s[k]);
        this.profile.map = m;
    }

    // A live exit at the entrance: settlement, then the town.
    exitSortie() {
        const sc = this.scene;
        sc.over = true;                     // the sortie is settled: no more writing itself
        this.saveMap(sc.s);
        sc.locked = true;
        const r = Sortie.settle(this.profile, this.sortie);
        this.save('town');                  // the outcome is written before the report (a reload keeps it)
        const p = this.profile;
        this.report('Вы вышли живым', [
            'Кошели: ' + r.coins + ' серебра' + (r.contract ? ' · контракт: ' + r.contract : ''),
            r.income ? 'Удержано Печатью в счёт долга: ' + r.withheld + ' (≤ 25% дохода)' : 'Дохода нет — удерживать нечего',
            'Вам: ' + r.paid + (r.contract ? ' · плата за контракт — кошелём ' + (r.where === 'stash' ? 'в кладовую' : 'в мешок') : '') + ' · долг ' + p.debt,
            (r.iron ? 'Пакет железа — для горна Радима · ' : '') + (r.belt ? 'на поясе ' + r.belt + ' · ' : '') + 'мешок и карта этой Луны — с вами'
        ], r.income ? 'Расчёт произведён. Без процентов.' : 'Пустой выход тоже выход.', () => this.toHub());
    }

    // Death, applied and written at once (the fatal exchange, #79): a reload under the reveal or the
    // report does not undo it. Returns what the report shows.
    applyDeath() {
        if (this.scene) this.scene.over = true;
        const carried = Sortie.carried(this.profile);
        const d = Sortie.die(this.profile, this.sortie);
        this.save('town');
        return { d, carried };
    }

    // Death: one atomic result, shown before the return (GDD §9.3). applied — the death already
    // applied at the fatal exchange.
    onDeath(room, bs, applied) {
        const { d, carried } = applied || this.applyDeath();
        const e = bs && BRAWL_ENEMIES[bs.enemyId], name = e ? (e.look === 'shade' ? 'Тень' : e.name) : 'враг';
        this.report('Гибель', [
            'Причина: ' + name + ' — последний размен',
            'Долг Печати +' + d.debtAdded + ' → ' + d.debt + ' / ' + Sortie.params().debtMax,
            'Новая Луна ' + Klinch.roman(d.moon) + ': планировка ' + d.layout + ', карта скрыта, встречи и кострище заново',
            d.shade ? '◉ Мешок (' + d.items + ' вещ., ' + d.bagCoins + ' сер.) — у Тени в «Логове Шныря»' + (d.lostOld ? '; прежний мешок потерян' : '')
                : 'Мешок пуст — Тени нет' + (d.lostOld ? '; прежний мешок (' + d.lostOld + ') потерян' : ''),
            (carried ? 'Пакет контракта — с вами (привязан)' : 'Подземелье перестроено — сундуки снова закрыты') + (d.beltLost ? ' · пояс потерян (' + d.beltLost + ')' : '')
        ], HUB_LINES.sealDeath, () => this.toHub(HUB_LINES.sealDeath));
    }

    report(title, lines, seal, then) {
        this.text('reportTitle', title);
        for (let k = 0; k < 5; k++) this.text('reportLine' + (k + 1), lines[k] || '');
        this.text('reportSeal', seal ? 'Печать: ' + seal : '');
        this.afterReport = then;
        this.show('reportDim', true);
        this.show('reportPanel', true);
    }

    bindUI() {
        const m = (id, fn) => { const b = UI.get(id); if (b) b.onClick(fn); };
        m('menuContinue', () => this.menuContinue());
        m('menuNew', () => this.menuNew());
        window.addEventListener('keydown', (ev) => {
            if (this.inMenu && (ev.code === 'Enter' || ev.code === 'Space')) { ev.preventDefault(); if (KlinchGame.loadSave()) this.menuContinue(); else this.menuNew(); }
        });
        const e = UI.get('reportBtn');
        if (e) e.onClick(() => {
            this.show('reportDim', false);
            this.show('reportPanel', false);
            const then = this.afterReport;
            this.afterReport = null;
            if (then) then();
        });
    }

    text(id, v) { const e = UI.get(id); if (e) e.setText(v); }
    show(id, on) { const e = UI.get(id); if (e) e.show(on); }

    update(dt) {
        if (this.hero) this.hero.update(dt);
        if (this.scene) this.scene.update(dt);
        if (this.dungeon) this.dungeon.update(dt);
        window.__metrics = Object.assign(window.__metrics || {}, {
            mode: this.scene instanceof TownScene ? 'town:' + this.place : this.scene instanceof PrologueScene ? 'prologue:' + this.scene.kind : 'sortie',
            profile: { silver: Sortie.wallet(this.profile), debt: this.profile.debt, moon: this.profile.moon, layout: this.profile.layout,
                deaths: this.profile.deaths, iron: this.profile.iron, forgeLit: this.profile.forgeLit, contract: this.profile.contract,
                shade: this.profile.shade ? this.profile.shade.items.length : 0, hands: Object.assign({}, this.profile.hands), belt: this.profile.belt.slice(),
                bag: this.profile.bag.map(x => x.id + '@' + x.x + ',' + x.y + (x.rot ? 'r' : '')), coins: Sortie.bagCoins(this.profile) },
            sortie: this.sortie ? { hp: this.sortie.hp } : null
        });
    }
}
