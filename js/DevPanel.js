// DevPanel.js — the developer's window (PT 2026-11-20): «~» (the key left of 1) opens it over any
// scene of the game; every cheat lives here and nowhere else — the tiers and the town, a jump to the
// tier's master, its way down or its exit, an enemy of any kind to fight right here, the win now,
// immortality, HP, silver, the debt, any item into the bag, the whole map, every enemy of the tier
// beaten, Чутьё, the Шевеление, a new Moon, the Keys, Echoes, the prologue skipped, the Door. While it
// is open it takes the keys and the clicks (only its own buttons answer). The HUD is UILayout.js
// (devDim …, art/ui/make-hud-layout.mjs); the result of the last action is written under the buttons
// and into the game log (GameLog).

class DevPanel {
    /** @param {KlinchGame} game */
    constructor(game) {
        this.game = game;
        this.isOpen = false;
        this.foe = 0;                       // the enemy chosen (BRAWL_ENEMIES ids)
        this.item = 0;                      // the item chosen (BRAWL_ITEM_DB ids)
        this.bindUI();
        this.bindInput();
    }

    get foes() { return Object.keys(BRAWL_ENEMIES); }
    get items() { return Object.keys(BRAWL_ITEM_DB).filter(id => id !== 'fist'); }

    toggle() {
        this.isOpen = !this.isOpen;
        this.show('devDim', this.isOpen);
        if (this.isOpen) this.refresh();
        GameLog.event(this.isOpen ? 'окно разработчика открыто' : 'окно разработчика закрыто');
    }

    // The keys and clicks belong to the window while it is open: «~» and Esc close it, nothing else
    // reaches the game; a click outside its buttons does nothing.
    bindInput() {
        window.addEventListener('keydown', (e) => {
            if (e.code === 'Backquote') { e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) this.toggle(); return; }
            if (!this.isOpen) return;
            e.stopImmediatePropagation();      // nothing of the game hears a key while the window is open
            if (e.code === 'Escape') { e.preventDefault(); this.toggle(); }
        }, true);
        const block = (e) => {
            if (!this.isOpen) return;
            const dim = UI.get('devDim');
            if (dim && dim.el.contains(/** @type {Node} */ (e.target))) return;
            e.stopImmediatePropagation();
            e.preventDefault();
        };
        for (const type of ['pointerdown', 'click', 'wheel']) window.addEventListener(type, block, { capture: true, passive: false });
    }

    bindUI() {
        const on = (id, fn) => { const e = UI.get(id); if (e) e.onClick(() => { try { this.say(fn()); } catch (err) { this.say('ошибка: ' + err.message); console.error(err); } this.refresh(); }); };
        on('devTown', () => this.travel(0));
        for (let n = 1; n <= 5; n++) on('devT' + n, () => this.travel(n));
        on('devToBoss', () => this.sortie((sc) => sc.devGoTo('boss')));
        on('devToDown', () => this.sortie((sc) => sc.devGoTo('down')));
        on('devToExit', () => this.sortie((sc) => sc.devGoTo('exit')));
        on('devMap', () => this.sortie((sc) => sc.devRevealMap()));
        on('devFoePrev', () => { this.foe = (this.foe + this.foes.length - 1) % this.foes.length; return ''; });
        on('devFoeNext', () => { this.foe = (this.foe + 1) % this.foes.length; return ''; });
        on('devFoe', () => { this.foe = (this.foe + 1) % this.foes.length; return ''; });
        on('devSpawn', () => this.sortie((sc) => { const r = sc.devFight(this.foes[this.foe]); if (r.startsWith('бой')) this.toggle(); return r; }));
        on('devWin', () => this.sortie((sc) => { if (!sc.fight.active) return 'боя нет'; sc.fight.devWin(); this.toggle(); return 'победа'; }));
        on('devBreak', () => this.sortie((sc) => { if (!sc.fight.active) return 'боя нет'; if (!sc.fight.devBreak()) return 'сейчас нельзя'; this.toggle(); return 'Стойкость врага на нуле'; }));
        on('devGod', () => { Brawl.god = !Brawl.god; return 'бессмертие ' + (Brawl.god ? 'включено: HP в бою не падает ниже 1' : 'выключено'); });
        on('devHeal', () => {
            const g = this.game;
            if (!g.sortie) return 'HP — только в вылазке';
            g.sortie.hp = g.sortie.hpMax;
            if (g.scene.fight && g.scene.fight.active && g.scene.fight.s) { g.scene.fight.s.hero.hp = g.scene.fight.s.hero.hpMax; g.scene.fight.refresh(); }
            this.refreshScene();
            return 'HP ' + g.sortie.hp;
        });
        on('devSilver', () => this.silver(100, false));
        on('devSilverSet', () => {
            const v = window.prompt('Серебра в мешке (все кошели мешка заменит один):', String(Inventory.coins(this.game.profile)));
            if (v === null) return '';
            const n = Math.max(0, Math.floor(Number(v) || 0));
            return this.silver(n, true);
        });
        on('devDebt', () => { this.game.profile.debt = 0; this.refreshScene(); return 'долг 0'; });
        on('devBelt', () => { const p = this.game.profile; p.belt = p.belt.map(() => 'bandage'); this.refreshScene(); return 'на поясе бинты'; });
        on('devItemPrev', () => { this.item = (this.item + this.items.length - 1) % this.items.length; return ''; });
        on('devItemNext', () => { this.item = (this.item + 1) % this.items.length; return ''; });
        on('devItem', () => { this.item = (this.item + 1) % this.items.length; return ''; });
        on('devGive', () => {
            const id = this.items[this.item];
            const ok = Inventory.add(this.game.profile, id, id === 'silver_pouch' ? { coins: 50, source: 'dev' } : { source: 'dev' });
            this.refreshScene();
            return ok ? Inventory.name(id) + ' — в мешке' : 'в мешке нет места';
        });
        on('devKill', () => this.sortie((sc) => sc.devKillAll()));
        on('devCalm', () => this.sortie((sc) => { sc.s.pressure = 0; sc.s.shift = { phase: 'idle', left: 0 }; sc.refresh(); return 'Чутьё 0'; }));
        on('devShift', () => this.sortie((sc) => { sc.handle(Explore.debugShift(sc.world, sc.s)); sc.refresh(); return 'Шевеление: швы переключены'; }));
        on('devMoon', () => {
            const p = this.game.profile;
            p.moon++;
            p.layout = p.layout === 'A' ? 'B' : 'A';
            Object.assign(p, { maps: {}, defeated: {}, fallen: {}, duels: {}, containers: {} });
            return 'Луна ' + p.moon + ', планировка ' + p.layout + ' — со следующего спуска';
        });
        on('devKeys', () => { this.game.profile.keys = { word: true, gold: true, iron: true }; this.refreshScene(); return 'Ключи Слова, Золота и Железа — у вас'; });
        on('devEcho', () => { this.game.profile.echo += 5; this.refreshScene(); return 'Эхо ' + this.game.profile.echo; });
        on('devPrologue', () => { const g = this.game; g.profile.prologue = 'done'; g.greeted = true; this.refreshScene(); return 'пролог пройден'; });
        on('devDoor', () => {
            const r = this.travel(5);
            const sc = this.game.scene;
            return sc instanceof SortieScene && sc.tier === 5 ? sc.devGoTo('down') : r;
        });
    }

    // A tier (1…5) or the town (0), from anywhere: the game's own quick travel, not out of a fight.
    travel(n) {
        const g = this.game, sc = g.scene;
        if (sc && (sc.encounter || (sc.fight && sc.fight.active))) return 'сначала бой: «Победа сейчас»';
        if (sc && sc.talk && sc.talk.open) sc.talk.end();
        if (n === 0) {
            if (sc instanceof SortieScene) { sc.over = true; g.saveMap(sc.s); }
            g.sortie = null;
            g.toTown('descent', 'Окно разработчика: вы в Кромке, без расчёта.');
            return 'Кромка';
        }
        const from = sc instanceof SortieScene ? sc.tier : 0;
        if (from === n) return 'вы уже на ярусе ' + n;
        if (sc && sc.locked && !(sc instanceof PrologueScene) && !(sc instanceof SortieScene)) sc.locked = false;
        if (sc instanceof SortieScene) sc.locked = false;
        g.quickTravel(n, true);
        return 'ярус ' + n;
    }

    // An action that needs the sortie scene.
    sortie(fn) {
        const sc = this.game.scene;
        if (!(sc instanceof SortieScene)) return 'это — в подземелье';
        return fn(sc) || '';
    }

    // Silver: add n (a purse), or make the bag hold exactly n (its purses replaced by one).
    silver(n, exact) {
        const p = this.game.profile;
        if (exact) p.bag = p.bag.filter(x => x.id !== 'silver_pouch');
        const ok = !n || Inventory.add(p, 'silver_pouch', { coins: n, source: 'dev' });
        this.refreshScene();
        return ok ? 'серебро в мешке: ' + Inventory.coins(p) : 'в мешке нет места для кошеля';
    }

    refreshScene() {
        const sc = this.game.scene;
        if (sc && sc.refresh) sc.refresh();
    }

    refresh() {
        this.text('devFoe', BRAWL_ENEMIES[this.foes[this.foe]].name);
        this.text('devItem', Inventory.name(this.items[this.item]));
        this.text('devGod', 'Бессмертие: ' + (Brawl.god ? 'вкл' : 'выкл'));
    }

    say(line) {
        if (!line) return;
        this.text('devLog', line);
        GameLog.event('разработчик: ' + line);
    }

    text(id, v) { const e = UI.get(id); if (e) e.setText(v); }
    show(id, on) { const e = UI.get(id); if (e) e.show(on); }
}
