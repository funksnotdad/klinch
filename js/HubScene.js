// HubScene.js — Кромка between sorties (M07): the square at night, the camera stands. Talks with
// Ждан and Радим go the visual-novel way (Talk.js, #58): the first one with Ждан opens by itself
// when the game starts and gives his shovel and bandages. Two working
// cards (GDD §12): «Подготовка · Ждан» — descend, the state of the sortie, the belt for silver
// (#56: bandages and draughts), after the forge the debt can be paid by hand; «Горн · Радим» — the
// contract «Железо для горна» and the project «Первый огонь» (lit — Радим gives his first sword). The rest are signs «закрыто» that do not pretend to be stations. The change is visible:
// the forge fire and its warm light come on, Radim's cart packed to leave is gone.

/** Lines of the town (GDD §11.1: Ждан is human, the Seal keeps the books, Радим is leaving). */
const HUB_LINES = {
    zhdan: '«Садись. Пока руки дрожат — не считай.»',
    zhdanDead: '«Вернулся. Значит, ещё не всё. Отдышись — потом вниз.»',
    radim: '«Без железа горн — просто печь. Не будет железа — уеду.»',
    radimPack: '«Железо? Настоящее. Ну что, разжигаем?»',
    radimLit: '«Горит. Остаюсь. Город, оказывается, ещё стоит того.»',
    radimGift: '«Держи. Старый, караульный, но рубит. Кулаками там долго не протянешь.»',
    zhdanBelt: '«Бинт — затянуть, настой — выпить. Только не посреди размаха.»',
    sealHub: 'Кромка. 41 житель. Счёт открыт.',
    sealForge: 'Горн работает. Редкий случай полезного расхода.',
    sealDeath: 'Возврат принят. Расходы приложены.'
};

class HubScene {
    /**
     * @param {{ dungeon: Dungeon3D, hero: FirstPerson }} app
     * @param {KlinchGame} game
     */
    constructor(app, game) {
        this.dungeon = app.dungeon;
        this.hero = app.hero;
        this.game = game;
        this.profile = game.profile;
        this.dead = false;
        this.hero.setAdvance(-160, 9);
        this.build();
        this.show('hubHud', true);
        this.talk = new Talk({ onDeed: (d) => this.deed(d), onEnd: () => this.talkEnded() });
        this.bindUI();
        this.refresh();
        // The game starts with Ждан (#58): the first talk opens once, by itself.
        if (!game.greeted && !game.inMenu) { game.greeted = true; if (!this.profile.met.zhdan) this.talkTo('zhdan'); }
    }

    // Greybox of the square: the forge, the cart, the stair to the Crypt, facades with warm windows.
    build() {
        const s = this.dungeon.scene, M = BABYLON.MeshBuilder;
        const mat = (name, hex, spec) => {
            const m = new BABYLON.StandardMaterial(name, s);
            m.diffuseColor = World3D.hexColor3(hex);
            m.specularColor = new BABYLON.Color3(spec, spec, spec);
            m.maxSimultaneousLights = 6;
            return m;
        };
        const stone = this.dungeon.wallMat, wood = mat('hub-wood', 0x4a3426, 0.05), iron = mat('hub-iron', 0x2f2c29, 0.4);
        const glow = new BABYLON.StandardMaterial('hub-window', s);
        glow.disableLighting = true;
        glow.emissiveColor = World3D.hexColor3(0xc98a45);
        this.fireMat = new BABYLON.StandardMaterial('hub-fire', s);
        this.fireMat.disableLighting = true;
        this.fireMat.emissiveColor = World3D.hexColor3(0xffa040);
        const put = (mesh, m, x, y, z) => { mesh.material = m; mesh.position.set(x, y, z);
            World3D.addObject(this.dungeon.view, mesh, 'prop', { castShadow: false, ink: false, outline: false }); return mesh; };
        // Radim's forge (left, by the north wall): hearth, chimney, anvil; the fire waits for iron.
        put(M.CreateBox('forge', { width: 170, height: 100, depth: 120 }, s), stone, 640, 50, 520);
        put(M.CreateBox('chimney', { width: 90, height: 420, depth: 80 }, s), stone, 640, 310, 470);
        put(M.CreateBox('anvil', { width: 70, height: 20, depth: 34 }, s), iron, 820, 70, 640);
        put(M.CreateBox('anvil-foot', { width: 30, height: 60, depth: 30 }, s), iron, 820, 30, 640);
        this.fire = put(M.CreateCylinder('forge-fire', { height: 40, diameterTop: 6, diameterBottom: 70, tessellation: 12 }, s), this.fireMat, 640, 115, 540);
        // His cart, packed to leave: it goes when the forge is lit.
        this.cart = [
            put(M.CreateBox('cart-bed', { width: 200, height: 26, depth: 100 }, s), wood, 1060, 60, 640),
            put(M.CreateBox('cart-load', { width: 120, height: 60, depth: 80 }, s), wood, 1040, 103, 640),
            put(M.CreateBox('cart-bundle', { width: 60, height: 40, depth: 60 }, s), iron, 1120, 93, 640)
        ];
        for (const [dx, dz] of [[-70, -55], [70, -55], [-70, 55], [70, 55]]) {
            const wheel = put(M.CreateCylinder('cart-wheel', { height: 8, diameter: 64, tessellation: 16 }, s), wood, 1060 + dx, 32, 640 + dz);
            wheel.rotation.x = Math.PI / 2;
            this.cart.push(wheel);
        }
        // The stair down to the Crypt and the Vault (Ждан's door): a dark arch in the north wall.
        put(M.CreateBox('crypt-frame', { width: 260, height: 300, depth: 40 }, s), stone, 1900, 150, 420);
        const mouth = put(M.CreatePlane('crypt-mouth', { width: 180, height: 240 }, s), mat('hub-dark', 0x050505, 0), 1900, 120, 398);
        mouth.material.disableLighting = true;
        mouth.rotation.y = Math.PI;
        // Facades with warm windows on the side walls; closed houses are just facades.
        for (const [x, rot] of [[415, Math.PI / 2], [2385, -Math.PI / 2]]) {
            for (const z of [800, 1250]) {
                const f = put(M.CreateBox('facade', { width: 360, height: 420, depth: 20 }, s), wood, x, 210, z);
                f.rotation.y = rot;
                for (const [u, v] of [[-80, 260], [80, 260]]) {
                    const w = put(M.CreateBox('window', { width: 60, height: 70, depth: 4 }, s), glow, x + (x < 1000 ? 12 : -12), v, z + u);
                    w.rotation.y = rot;
                }
            }
        }
        this.applyForge();
    }

    // The forge's state on screen: fire, its light (the hub level's 4th candle) and the cart.
    applyForge() {
        const lit = this.profile.forgeLit;
        this.fire.setEnabled(lit);
        const forge = this.dungeon.candles[3];
        if (forge) { forge.scale = lit ? 3 : 0; forge.flame.setEnabled(lit); }
        for (const m of this.cart) m.setEnabled(!lit);
    }

    bindUI() {
        const on = (id, fn) => { const e = UI.get(id); if (e) e.onClick(() => { if (!this.dead && !this.talk.open) fn(); }); };
        on('zDescend', () => this.game.descend());
        on('zTalk', () => this.talkTo('zhdan'));
        on('rTalk', () => this.talkTo('radim'));
        on('rForge', () => this.forge());
        on('zRepay', () => this.repay());
        for (let k = 0; k < 2; k++) on('zBuy' + k, () => this.buy(k));
    }

    // A talk: which one depends on what has happened (the first with Ждан, Радим before and after the forge).
    talkTo(who) {
        const p = this.profile;
        const id = who === 'zhdan' ? (p.met.zhdan ? 'zhdan' : 'zhdan_first') : p.forgeLit ? 'radim_lit' : 'radim';
        this.showCards(false);
        this.talk.start(id);
    }

    talkEnded() {
        if (this.dead) return;
        this.showCards(true);
        this.refresh();
    }

    // The square's cards step aside while someone talks.
    showCards(on) {
        for (const id of ['cardZhdan', 'cardRadim', 'hubStatus', 'hubSeal', 'hubClosed', 'hubHeroBtn', 'hubQuestBtn', 'hubStashBtn']) this.show(id, on);
    }

    // A talk's deed; returns what was given, in words.
    deed(d) {
        if (d !== 'zhdanGift') return '';
        const g = Sortie.zhdanGift(this.profile);
        if (!g) return '';
        try { Sound3D.play('assets/sounds/coins.wav', { volume: 0.4 }); } catch (e) { /* no audio */ }
        this.refresh();
        return [g.bag ? BRAWL_ITEMS[g.bag].name : '', g.bandages ? 'бинт ×' + g.bandages : ''].filter(Boolean).join(', ') + ' — в мешке. Снаряжение (I): ПКМ по лопате — в руки, по бинту — на пояс';
    }

    // Ждан sells the belt: the k-th consumable of ItemsData.js (bandage, draught) for its price.
    buy(k) {
        const p = this.profile, it = BRAWL_ITEM_DB[BRAWL_BELT[k]];
        if (!it) return;
        const can = Sortie.canBuy(p, it);
        if (!can.ok) { this.seal(it.name + ': ' + can.reason + '.'); return; }
        const where = Sortie.buy(p, it);
        try { Sound3D.play('assets/sounds/coins.wav', { volume: 0.5 }); } catch (e) { /* no audio */ }
        this.seal(it.name + (where === 'belt' ? ' — на пояс. ' : ' — в мешок: пояс полон, переложите в окне героя (I). ') + 'Ждан: ' + HUB_LINES.zhdanBelt);
        this.refresh();
    }

    // The hands in words: «кулаки», «Лопата», «Железный меч + пусто».
    handsLine() {
        const h = this.profile.hands;
        if (h.r === 'fist' && h.l === 'fist') return 'кулаки';
        if (Brawl.handsOf(h.r) === 2 && BRAWL_ITEMS[h.r]) return BRAWL_ITEMS[h.r].name;
        return [h.r, h.l].map(id => (id === 'fist' ? 'пусто' : BRAWL_ITEMS[id] ? BRAWL_ITEMS[id].name : id)).join(' + ');
    }

    forge() {
        const p = this.profile;
        const can = Sortie.canBuildForge(p);
        if (!can.ok) { this.seal('Горн ждёт: ' + can.reason + '.'); return; }
        Sortie.buildForge(p);
        this.applyForge();
        this.hero.shake(4, 0.3);
        try { Sound3D.play('assets/sounds/strike_sword.mp3', { volume: 0.7 }); } catch (e) { /* no audio */ }
        this.seal('Радим: ' + HUB_LINES.radimGift + ' Меч — в мешке: наденьте в снаряжении (I). ' + HUB_LINES.sealForge);
        this.refresh();
    }

    repay() {
        const p = this.profile, amount = Math.min(10, p.debt, Sortie.wallet(p));
        const can = Sortie.canRepay(p, amount);
        if (!can.ok) { this.seal(can.reason + '.'); return; }
        Sortie.repay(p, amount);
        this.seal('Погашено ' + amount + '. Долг ' + p.debt + '.');
        this.refresh();
    }

    text(id, v) { const e = UI.get(id); if (e) e.setText(v); }
    show(id, on) { const e = UI.get(id); if (e) e.show(on); }
    seal(line) { this.text('hubSeal', line ? 'Печать: ' + line : ''); }

    refresh() {
        this.game.save('town');             // M08: every deed in the town is written
        const p = this.profile, sp = Sortie.params();
        this.text('hubSub', 'Луна ' + Klinch.roman(p.moon) + ' · 41 житель · ' + (p.forgeLit ? 'горн горит' : 'ночь'));
        this.text('hubSilver', 'Серебро: ' + Sortie.wallet(p) + ' (мешок ' + Inventory.coins(p) + ' · кладовая ' + Sortie.stashCoins(p) + ')');
        this.text('hubDebt', 'Долг Печати: ' + p.debt + ' / ' + sp.debtMax + (p.deaths ? ' · смертей ' + p.deaths : ''));
        this.text('hubIron', 'Железо: ' + p.iron + ' · глубина 2: ' + (p.depthOpen ? 'открыта' : 'закрыта'));
        this.text('zQuote', p.deaths && !p.forgeLit ? HUB_LINES.zhdanDead : HUB_LINES.zhdan);
        this.text('zInfo1', 'Спуск: HP полны · в руках: ' + this.handsLine() + ' · Луна ' + Klinch.roman(p.moon) + ', планировка ' + p.layout);
        const ip = Inventory.params(), belt = p.belt.map(id => (id ? BRAWL_ITEM_DB[id].short || BRAWL_ITEM_DB[id].name : '—'));
        this.text('zBelt', 'Пояс: ' + belt.join(' · ') + ' · мешок ' + Inventory.used(p) + '/' + ip.w * ip.h + ' · снаряжение — I');
        for (let k = 0; k < 2; k++) {
            const it = BRAWL_ITEM_DB[BRAWL_BELT[k]];
            this.show('zBuy' + k, !!it);
            if (!it) continue;
            const can = Sortie.canBuy(p, it);
            this.text('zBuy' + k, (it.short ? it.short[0].toUpperCase() + it.short.slice(1) : it.name) + ' +' + it.heal + ' · ' + it.price + ' сер.' + (can.ok || can.reason.startsWith('нужно') ? '' : ' · некуда'));
        }
        const sack = p.containers.marauder_sack;
        this.text('zInfo2', p.marauder ? '◉ Ваш мешок — у Мародёра внизу' : sack && sack.items.length ? '◉ Ваш мешок — лежит в комнате Мародёра' : p.map ? 'Карта этой Луны с вами' : 'Карта Луны не нанесена');
        this.text('zDescend', 'Спуститься в Хранилище');
        this.show('zRepay', p.forgeLit && p.debt > 0);
        this.text('zRepay', 'Погасить ' + Math.min(10, p.debt) + ' серебра долга');
        this.text('rQuote', p.forgeLit ? HUB_LINES.radimLit : p.iron > 0 ? HUB_LINES.radimPack : HUB_LINES.radim);
        this.text('rContract', p.contract === 'done' ? 'Контракт «Железо для горна» — исполнен' : p.contract === 'carried'
            ? 'Контракт: пакет при вас — вынесите живым (80 серебра)' : 'Контракт «Железо для горна»: склад F, 80 серебра за живой выход');
        this.text('rProject', p.forgeLit ? '«Первый огонь» — горит · Радим отдал вам меч' : '«Первый огонь»: ' + sp.forgeSilver + ' серебра + пакет железа · награда — меч Радима');
        const can = Sortie.canBuildForge(p);
        this.show('rForge', !p.forgeLit);
        this.text('rForge', can.ok ? 'Разжечь горн' : 'Разжечь горн — ' + can.reason);
    }

    update(dt) { this.talk.update(dt); /* the square stands; candles flicker in Dungeon3D */ }

    dispose() {
        this.dead = true;
        this.talk.dispose();
        this.show('hubHud', false);
    }
}
