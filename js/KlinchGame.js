// KlinchGame.js — the game loop of P0 (?scene=game): Кромка (HubScene) ↔ a sortie (SortieScene) on
// layout A or B of the current Moon. One profile lives across them (Sortie.js); every move between
// the town and the Vault rebuilds the 3D scene (one View3D at a time). A live exit and a death end
// with a report — what happened and what it cost — before the town (GDD §9.3: consequences are
// shown before the return). No saves yet (M08): a page reload starts a fresh profile.

/** Small helpers of the game's texts. */
const Klinch = {
    roman(n) {
        const r = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];
        return r[n] || String(n);
    }
};

class KlinchGame {
    constructor() {
        this.profile = Sortie.newProfile();
        /** @type {any} */
        this.sortie = null;
        /** @type {any} HubScene | SortieScene */
        this.scene = null;
        /** @type {Dungeon3D | null} */
        this.dungeon = null;
        /** @type {FirstPerson | null} */
        this.hero = null;
        /** @type {(() => void) | null} */
        this.afterReport = null;
        this.greeted = false;              // the first talk with Ждан has opened (#58)
        this.bindUI();
        for (const id of ['duelHud', 'brawlHud', 'exploreHud', 'sortieHud']) this.show(id, false);
        this.toHub();
        this.ready = this.dungeon.ready;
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

    toHub(line) {
        for (const id of ['duelHud', 'brawlHud', 'exploreHud', 'sortieHud']) this.show(id, false);
        const app = this.build(LEVEL_HUB);
        this.scene = new HubScene(app, this);
        if (line) this.scene.seal(line);
        else this.scene.seal(HUB_LINES.sealHub);
    }

    descend() {
        this.show('hubHud', false);
        this.sortie = Sortie.begin(this.profile);
        const level = this.profile.layout === 'A' ? LEVEL_EXPLORE : LEVEL_LAYOUT_B;
        const app = this.build(level);
        this.scene = new SortieScene(app, level, this);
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
        this.saveMap(sc.s);
        sc.locked = true;
        const r = Sortie.settle(this.profile, this.sortie);
        const p = this.profile;
        this.report('Вы вышли живым', [
            'Мешок: ' + r.coins + ' серебра' + (r.contract ? ' · контракт: ' + r.contract : ''),
            r.income ? 'Удержано Печатью в счёт долга: ' + r.withheld + ' (≤ 25% дохода)' : 'Дохода нет — удерживать нечего',
            'Вам: ' + r.paid + ' · кошелёк ' + p.silver + ' · долг ' + p.debt,
            (r.iron ? 'Пакет железа — для горна Радима · ' : '') + (r.belt ? 'на поясе осталось ' + r.belt + ' · ' : '') + 'карта этой Луны сохранена'
        ], r.income ? 'Расчёт произведён. Без процентов.' : 'Пустой выход тоже выход.', () => this.toHub());
    }

    // Death: one atomic result, shown before the return (GDD §9.3).
    onDeath(room, bs) {
        const carried = this.sortie.contract;
        const d = Sortie.die(this.profile, this.sortie);
        const e = bs && BRAWL_ENEMIES[bs.enemyId], name = e ? (e.look === 'marauder' ? 'Мародёр' : e.name) : 'враг';
        this.report('Гибель', [
            'Причина: ' + name + ' — последний размен',
            'Долг Печати +' + d.debtAdded + ' → ' + d.debt + ' / ' + Sortie.params().debtMax,
            'Новая Луна ' + Klinch.roman(d.moon) + ': планировка ' + d.layout + ', карта скрыта, встречи и кострище заново',
            d.marauder ? '◉ Мешок (' + d.bagCoins + ' сер.) — у Мародёра в «Запасе налётчика»' + (d.lostOld ? '; прежний мешок (' + d.lostOld + ') потерян' : '')
                : 'Мешок пуст — Мародёра нет' + (d.lostOld ? '; прежний мешок (' + d.lostOld + ') потерян' : ''),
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
            mode: this.scene instanceof HubScene ? 'hub' : 'sortie',
            profile: { silver: this.profile.silver, debt: this.profile.debt, moon: this.profile.moon, layout: this.profile.layout,
                deaths: this.profile.deaths, iron: this.profile.iron, forgeLit: this.profile.forgeLit, contract: this.profile.contract,
                marauder: this.profile.marauder ? this.profile.marauder.coins : 0, hands: Object.assign({}, this.profile.hands), belt: Object.assign({}, this.profile.belt) },
            sortie: this.sortie ? { hp: this.sortie.hp, bag: Sortie.bagCoins(this.sortie), belt: Object.assign({}, this.sortie.belt) } : null
        });
    }
}
