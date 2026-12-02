// HeroWindow.js — the hero window (I) and the quest journal (J) of the game (M20/M21, #60): one window
// over the town or the Vault (never in a fight, a talk or a report). Hero tab: the hands, the armour, the belt,
// the kit's combos (a name, a chip per action — blows by the striking weapon, guards by the shield or
// the weapon; hover — what it does), the bag grid. An item is moved by dragging it OR by a click to
// pick it up and a click to put it down; R turns the held item, a right click opens the thing's menu
// (2026-11-28: use, onto the belt, into a hand, take off, move, buy, sell, throw away), Esc puts the held item back. A CONTAINER (#61: a chest, a crate, a sack) opens in
// the same window — its grid takes the combos' column, next to the bag: drag both ways, Shift or Ctrl +
// click — to the other side, Ctrl+Shift + click — all of that kind, a right click on its item — take,
// F or «Взять всё» — everything that fits; «Упорядочить» lays the bag out tight. The town's STASH
// «Кладовая» (#62, K) opens the same way, with tabs (an item dropped on a tab goes into that tab). A
// right click on a bandage or a draught uses it (on a sortie, out of a fight). A MERCHANT (#65:
// Радим's forge, Ждан's shop) opens the same way: his goods with prices — drag one into the bag, a
// hand or the belt, or right / Shift click, to buy; drop a thing of yours on his grid (or Shift click
// it) to sell for a share of the price; what you sold he sells back at that price. The rules are
// Inventory.js; this file only shows them: every UI element is a UILayout record (hw*) or a copy of a
// template there.

class HeroWindow {
    /** @param {KlinchGame} game */
    constructor(game) {
        this.game = game;
        this.isOpen = false;
        this.tab = 'hero';
        /** @type {any} the item in hand: { from: 'bag' | 'hand' | 'belt', uid?, hand?, k?, id, rot, sx, sy, drag } */
        this.held = null;
        /** @type {any} where the held item would go: { to: 'bag', x, y } | { to: 'hand', hand } | { to: 'belt', k } */
        this.target = null;
        this.quest = '';
        this.tracked = '';
        // the diary (PT 2026-11-20): which part, the chosen entry, the thoughts' page
        this.diary = { part: 'foes', foe: '', thought: '', find: '', page: 0 };
        this.qPage = 0;                    // 2026-11-26 the journal's page (eight tasks a page)
        /** @type {{ source: string, data: any, stash?: boolean, shop?: string } | null} the open container (#61), the stash (#62) or a merchant (#65) */
        this.box = null;
        /** @type {string[]} runtime copies to remove on the next render */
        this.made = [];
        this.cellsBuilt = false;
        this.tipOn = false;
        /** @type {{ ref: any, acts: { label: string, run: () => void }[], ask?: boolean } | null} the open thing's menu (2026-11-28) */
        this.menu = null;
        this.mouse = { x: 0, y: 0 };
        this.bind();
    }

    get profile() { return this.game.profile; }

    text(id, v) { const e = UI.get(id); if (e) e.setText(v); }
    show(id, on) { const e = UI.get(id); if (e) e.show(on); }
    seal(line) { this.text('hwSeal', line || ''); }

    // --- Open and close ------------------------------------------------------------------------

    open(tab) {
        if (!this.game.canOpenWindow() || this.game.inMenu) return;
        this.isOpen = true;
        this.tab = tab || this.tab;
        this.sound(true);
        this.game.onWindow(true);
        this.show('hwDim', true);
        this.seal('');
        this.render();
    }

    // A container in reach was clicked: the window opens with its grid next to the bag.
    openBox(source) {
        if (!this.game.canOpenWindow()) return false;
        const data = Sortie.box(this.profile, source);
        if (!data) return false;
        this.box = { source, data };
        this.open('hero');
        return true;
    }

    // The town's stash «Кладовая» (#62): its current tab next to the bag.
    openStash() {
        if (!this.game.canOpenWindow() || !(this.game.scene instanceof TownScene)) return false;
        const st = this.profile.stash;
        this.box = { source: 'stash', data: st.pages[st.tab], stash: true };
        this.open('hero');
        return true;
    }

    // A merchant's shop (#65): his goods next to the bag.
    openShop(shopId) {
        if (!this.game.canOpenWindow() || !(this.game.scene instanceof TownScene) || !SORTIE_SHOPS[shopId]) return false;
        this.box = { source: 'shop:' + shopId, shop: shopId, data: this.shopGrid(shopId) };
        this.open('hero');
        return true;
    }

    // The merchant's grid: his goods (one of each — there are always more), then what he sells back.
    shopGrid(shopId) {
        const shop = SORTIE_SHOPS[shopId], box = { name: shop.name, look: 'shop', w: 6, h: 7, items: [] }, g = Inventory.boxGrid(box);
        Sortie.shopGoods(this.profile, shopId).forEach((x, k) => {
            const at = Inventory.spotIn(g, x.id);
            if (at) box.items.push(Object.assign({ uid: 'g' + k, id: x.id, price: x.price, back: x.back }, at));
        });
        return box;
    }

    stashTab(k) {
        if (!this.box || !this.box.stash) return;
        const st = this.profile.stash;
        st.tab = k;
        this.box.data = st.pages[k];
        this.cancelHeld();
        this.render();
    }

    close() {
        if (!this.isOpen) return;
        this.cancelHeld();
        this.hideTip();
        this.isOpen = false;
        this.sound(false);
        const src = this.box ? this.box.source : '';
        this.box = null;
        Sortie.afterGear(this.profile);
        this.show('hwDim', false);
        this.game.onWindow(false, src);
    }

    toggle(tab) {
        if (this.isOpen && this.tab === tab) this.close();
        else if (this.isOpen) { this.tab = tab; this.sound(true, 0.6); this.cancelHeld(); this.render(); }
        else this.open(tab);
    }

    // PT 2026-11-21 the window's sound: the bag, the journal's scroll, the diary's book.
    sound(open, volume) {
        const t = this.tab;
        Sfx.play(t === 'diary' ? (open ? 'bookOpen' : 'bookClose') : t === 'quests' ? (open ? 'scrollOpen' : 'scrollClose') : open ? 'bagOpen' : 'bagClose', { volume });
    }

    bind() {
        const on = (id, fn) => { const e = UI.get(id); if (e) e.onClick(fn); };
        on('hwClose', () => this.close());
        on('hwTabHero', () => this.toggle('hero'));
        on('hwTabQuests', () => this.toggle('quests'));
        on('hwTabDiary', () => this.toggle('diary'));
        on('hwDiaryFoes', () => { this.diary.part = 'foes'; Sfx.play('page'); this.render(); });
        on('hwDiaryThoughts', () => { this.diary.part = 'thoughts'; this.diary.page = 0; Sfx.play('page'); this.render(); });
        on('hwDiaryFinds', () => { this.diary.part = 'finds'; this.diary.page = 0; Sfx.play('page'); this.render(); });
        on('hwDPrev', () => { this.diary.page = Math.max(0, this.diary.page - 1); Sfx.play('page'); this.render(); });
        on('hwDNext', () => { this.diary.page++; Sfx.play('page'); this.render(); });
        for (let k = 0; k < 14; k++) on('hwD' + k, () => this.pickDiary(k));
        for (const id of ['hubDiaryBtn', 'sDiaryBtn']) on(id, () => this.toggle('diary'));
        on('hwQTrack', () => { this.tracked = this.quest; this.render(); });
        on('hwTakeAll', () => this.takeAll());
        on('hubStashBtn', () => { if (this.isOpen && this.box && this.box.stash) this.close(); else this.openStash(); });
        for (let k = 0; k < 4; k++) on('hwStashTab' + k, () => { if (this.profile.stash.pages[k]) this.stashTab(k); });
        on('hwSortBag', () => this.sortBag());
        on('hwSortBox', () => this.sortBox());
        for (let k = 0; k < 8; k++) on('hwQ' + k, () => { const q = this.questList()[this.qPage * 8 + k]; if (q) { this.quest = q.q.id; this.render(); } });
        on('hwQPrev', () => { this.qPage = Math.max(0, this.qPage - 1); Sfx.play('page'); this.render(); });
        on('hwQNext', () => { this.qPage++; Sfx.play('page'); this.render(); });
        for (const id of ['hubHeroBtn', 'sHeroBtn']) on(id, () => this.toggle('hero'));
        for (const id of ['hubQuestBtn', 'sQuestBtn']) on(id, () => this.toggle('quests'));
        // The hands and the belt: pick up, quick action, hover.
        for (const hand of ['r', 'l']) this.slotEvents('hwHand' + hand.toUpperCase(), { from: 'hand', hand });
        for (let k = 0; k < 3; k++) this.slotEvents('hwBelt' + k, { from: 'belt', k });
        for (const z of Inventory.SLOTS) this.slotEvents(HeroWindow.armorEl(z), { from: 'armor', slot: z });
        for (let k = 0; k < 4; k++) {
            const e = UI.get('hwCombo' + k);
            if (!e) continue;
            e.el.addEventListener('mouseenter', () => { if (!this.held) this.showTip(this.comboTip(k)); });
            e.el.addEventListener('mouseleave', () => this.hideTip());
        }
        window.addEventListener('keydown', (e) => this.key(e));
        document.addEventListener('pointermove', (e) => this.pointerMove(e));
        document.addEventListener('pointerdown', (e) => this.pointerDown(e));
        document.addEventListener('pointerup', (e) => this.pointerUp(e));
    }

    key(e) {
        if (e.repeat) return;
        const t = /** @type {HTMLElement} */ (e.target);
        if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return;
        if (!this.isOpen) {
            if (e.code === 'KeyI' && this.game.canOpenWindow()) { e.preventDefault(); this.open('hero'); }
            if (e.code === 'KeyJ' && this.game.canOpenWindow()) { e.preventDefault(); this.open('quests'); }
            if (e.code === 'KeyN' && this.game.canOpenWindow()) { e.preventDefault(); this.open('diary'); }
            if (e.code === 'KeyK' && this.openStash()) e.preventDefault();
            return;
        }
        if (e.code === 'KeyK' && this.box && this.box.stash) { this.close(); e.preventDefault(); return; }
        if (e.code === 'KeyI') this.toggle('hero');
        else if (e.code === 'KeyJ') this.toggle('quests');
        else if (e.code === 'KeyN') this.toggle('diary');
        else if (e.code === 'Escape') { if (this.menu) this.closeMenu(); else if (this.held) this.cancelHeld(); else this.close(); }
        else if (e.code === 'KeyR' && this.held) { this.held.rot = this.held.rot ? 0 : 1; this.drawHeld(); this.updateTarget(); }
        else if (e.code === 'KeyF' && this.box && !this.held) this.takeAll();
        else if (e.code === 'KeyT' && this.tab === 'hero' && !this.held) this.sortBag();
        else return;
        e.preventDefault();
        e.stopPropagation();
    }

    // --- Render --------------------------------------------------------------------------------

    clearMade() {
        for (const id of this.made) UI.remove(id);
        this.made = [];
        this.menu = null;
    }

    add(tpl, id, patch) {
        const d = UI.def(tpl);
        if (!d) return null;
        const e = UI.add(Object.assign({}, d, { id, visible: 1 }, patch || {}));
        if (e) this.made.push(id);
        return e;
    }

    render() {
        if (!this.isOpen) return;
        this.clearMade();
        this.target = null;
        const tab = this.tab;
        for (const [id, name] of [['Hero', 'hero'], ['Quests', 'quests'], ['Diary', 'diary']]) {
            this.show('hwPage' + id, tab === name);
            this.show('hwTab' + id + 'On', tab === name);
        }
        if (tab === 'hero') this.renderHero(); else if (tab === 'quests') this.renderQuests(); else this.renderDiary();
        this.badge();
        this.drawHeld();
    }

    renderHero() {
        const p = this.profile, ip = Inventory.params();
        // the hands: a two-handed item stands in the right slot, the left says so
        for (const hand of ['r', 'l']) {
            const id = this.held && this.held.from === 'hand' && (this.held.hand === hand || Inventory.hands(this.held.id) === 2) ? 'fist' : p.hands[hand];
            const two = Inventory.hands(id) === 2, slot = 'hwHand' + hand.toUpperCase();
            const shown = two && hand === 'l' ? '' : id !== 'fist' ? id : '';
            const img = UI.get(slot + 'Img');
            if (img) img.setImage(shown ? Icons.item(shown, 0) : '');
            this.text(slot + 'Name', two && hand === 'l' ? '(обе руки)' : id === 'fist' ? 'пусто — кулак' : Inventory.name(id));
        }
        for (let k = 0; k < 3; k++) {
            const id = this.held && this.held.from === 'belt' && this.held.k === k ? '' : p.belt[k];
            const img = UI.get('hwBelt' + k + 'Img');
            if (img) img.setImage(id ? Icons.item(id, 0) : '');
        }
        const worn = Inventory.armorOf(p), armorAc = Inventory.armorAc(p);
        for (const z of Inventory.SLOTS) {
            const id = this.held && this.held.from === 'armor' && this.held.slot === z ? '' : worn[z], el = HeroWindow.armorEl(z), img = UI.get(el + 'Img');
            if (img) img.setImage(id ? Icons.item(id, 0) : '');
            this.text(el + 'Ac', id ? '+' + armorAc[z] : '');
        }
        const so = this.game.sortie, hp = so && this.game.scene instanceof SortieScene ? so.hp : Sortie.hpOf(p);
        const coins = Inventory.coins(p);
        this.text('hwStats', 'HP ' + hp + ' / ' + Sortie.params().heroHp + '\nСеребро: в мешке ' + coins + ' · в кладовой ' + Sortie.stashCoins(p) + '\nДолг Печати: ' + p.debt + '\n' + this.armorLine());
        // the middle column: the combos, or the open container (#61)
        const boxOn = !!this.box;
        for (const id of ['hwCombosHead', 'hwKitName']) this.show(id, !boxOn);
        for (const id of ['hwBoxHead', 'hwBoxName', 'hwTakeAll', 'hwBoxNote']) this.show(id, boxOn);
        if (!boxOn) this.show('hwSortBox', false);
        if (!boxOn) for (let k = 0; k < 4; k++) { this.show('hwStashTab' + k, false); this.show('hwStashTab' + k + 'On', false); }
        if (boxOn) { for (let k = 0; k < 4; k++) this.show('hwCombo' + k, false); this.renderBox(); } else this.renderCombos();
        // the bag
        this.text('hwBagInfo', 'Занято ' + Inventory.used(p) + ' из ' + ip.w * ip.h + ' ячеек');
        this.buildCells();
        this.renderItems(p.bag, 'hwGrid', 'hwIt_', 'bag');
    }

    static armorEl(slot) { return 'hwArm' + slot[0].toUpperCase() + slot.slice(1); }

    // The armor class by place and what the armour costs.
    armorLine() {
        const p = this.profile, ac = Inventory.armorAc(p), P = Brawl.params(), base = P.heroAc + (this.handItems().some(x => Inventory.isShield(x)) ? P.shieldAc : 0);
        const same = Inventory.SLOTS.every(z => ac[z] === ac.head), names = { head: 'голова', body: 'корпус', arms: 'руки', legs: 'ноги' };
        const noise = Inventory.noiseCells(p), slow = Inventory.armorSum(p, 'slow');
        return 'КД ' + (same ? base + ac.head : Inventory.SLOTS.map(z => names[z] + ' ' + (base + ac[z])).join(', '))
            + (noise || slow ? '\n' + [noise ? 'слышно на ' + noise + ' кл. дальше' : '', slow ? 'инициатива -' + slow : ''].filter(Boolean).join(', ') : '');
    }

    // Item tiles of a grid's list on its panel (the held one is lifted — not drawn).
    renderItems(list, parent, prefix, from) {
        const C = this.cell();
        for (const it of list) {
            if (this.held && this.held.from === from && this.held.uid === it.uid) continue;
            const d = Inventory.dims(it.id, it.rot), id = prefix + it.uid;
            const e = this.add('hwItem', id, { parent, x: it.x * C + 2, y: it.y * C + 2, w: d.w * C - 4, h: d.h * C - 4 });
            if (!e) continue;
            const im = this.add('hwItemImg', id + 'Img', { parent: id });
            if (im) im.setImage(Icons.item(it.id, it.rot));
            const label = it.price != null ? (it.back >= 0 ? '↺ ' : '') + it.price + ' с.' : it.coins ? String(it.coins) : '';
            if (label) { const c = this.add('hwItemCount', id + 'N', { parent: id }); if (c) c.setText(label); }
            this.itemEvents(e, { from, uid: it.uid });
        }
    }

    // The open container: its grid (a copy of hwBoxGrid sized to it), its cells and things.
    renderBox() {
        if (this.box.shop) this.box.data = this.shopGrid(this.box.shop);
        const b = this.box.data, C = this.cell();
        const stash = !!this.box.stash, shop = this.box.shop ? SORTIE_SHOPS[this.box.shop] : null;
        this.text('hwBoxHead', stash ? 'КЛАДОВАЯ · вещи здесь не пропадают' : b.look === 'chest' ? 'СУНДУК' : b.look === 'crate' ? 'ЯЩИК' : 'МЕШОК');
        this.text('hwBoxName', (stash ? 'Вкладка ' + ['I', 'II', 'III', 'IV'][this.profile.stash.tab] : b.name) + (b.items.length ? ' · вещей: ' + b.items.length : ' · пусто'));
        this.show('hwTakeAll', !stash && !shop);
        this.show('hwSortBox', stash);
        if (shop) {
            this.text('hwBoxHead', 'ЛАВКА · ' + (shop.open(this.profile) ? 'покупает: ' + shop.buys.map(c => (ITEM_DB.categories.find(x => x.id === c) || {}).name).join(', ').toLowerCase() : 'закрыто'));
            const shelf = shop.pool && shop.open(this.profile) ? Sortie.stock(this.profile, this.box.shop).length : -1;
            this.text('hwBoxName', shop.name + (shop.open(this.profile) ? (shelf < 0 ? '' : shelf ? ', на эту Луну: ' + shelf : ', до новой Луны пусто') + Trade.word(this.profile, this.box.shop) : ' — ' + shop.closed));
        }
        this.text('hwBoxNote', shop ? 'Купить: перетащите в мешок, руку, на пояс, или ПКМ, Shift+ЛКМ\nПродать: бросьте свою вещь сюда или ПКМ по ней; своё ремесло за полцены, чужое дешевле; ↺ выкуп проданного'
            : stash ? 'Двойной клик или Shift+ЛКМ: на другую сторону. Ctrl+Shift: все такие\nПКМ: что сделать. На I, II, III: в ту вкладку. K или Esc: закрыть'
            : 'Двойной клик или Shift+ЛКМ: на другую сторону. Ctrl+Shift: все такие\nПКМ: что сделать. F: взять всё. Esc: закрыть');
        const pages = this.profile.stash.pages.length;
        for (let k = 0; k < 4; k++) { this.show('hwStashTab' + k, stash && k < pages); this.show('hwStashTab' + k + 'On', stash && k < pages && this.profile.stash.tab === k); }
        if (!this.add('hwBoxGrid', 'hwBoxNow', { w: b.w * C, h: b.h * C })) return;
        for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) this.add('hwCell', 'hwBc_' + x + '_' + y, { parent: 'hwBoxNow', x: x * C, y: y * C });
        this.renderItems(b.items, 'hwBoxNow', 'hwBi_', 'box');
    }

    // F / «Взять всё»: everything that fits, the biggest first.
    takeAll() {
        if (!this.box) return;
        const r = Inventory.takeAll(this.profile, Inventory.boxGrid(this.box.data));
        if (r.moved) Sfx.play('item');
        this.seal(r.left ? 'Взято ' + r.moved + ', не влезло ' + r.left + ' — освободите мешок.' : r.moved ? 'Всё забрано.' : 'Здесь пусто.');
        this.changed();
    }

    // The stash's page (a chest, a crate) laid out the same way.
    sortBox() {
        if (this.held || !this.box || this.box.shop) return;
        this.seal(Inventory.sort(Inventory.boxGrid(this.box.data)) ? '' : 'Плотнее не уложить.');
        this.changed();
    }

    // «Упорядочить»: the bag laid out by kinds, the biggest first (T).
    sortBag() {
        if (this.held) return;
        this.seal(Inventory.sort(Inventory.bagGrid(this.profile)) ? '' : 'Плотнее не уложить.');
        this.changed();
    }

    // Shift / Ctrl + click: an item to the other side (a container ↔ the bag); all — every one of its kind.
    // A hand or a belt slot — into the bag.
    quickMove(ref, all) {
        const p = this.profile, bag = Inventory.bagGrid(p);
        // a merchant: his goods — buy into the bag, a thing of yours — sell
        if (this.box && this.box.shop) {
            if (ref.from === 'box') { this.held = Object.assign({}, ref, { id: this.idOf(ref), rot: 0 }); const r = this.tryDrop({ to: 'bag', auto: true }, false); this.held = null; return r; }
            this.held = Object.assign({}, ref, { id: this.idOf(ref), rot: 0 });
            const r = this.tryDrop({ to: 'box', x: 0, y: 0 }, false);
            this.held = null;
            return r;
        }
        if (ref.from === 'hand') return Inventory.unequip(p, ref.hand, null);
        if (ref.from === 'belt') return Inventory.fromBelt(p, ref.k, null);
        if (ref.from === 'armor') return Inventory.takeOff(p, ref.slot, null);
        // nothing open: a weapon — into a hand, a consumable — onto the belt
        if (!this.box) return Inventory.quick(p, { bag: ref.uid });
        const box = Inventory.boxGrid(this.box.data), from = ref.from === 'bag' ? bag : box, to = ref.from === 'bag' ? box : bag;
        const it = Inventory.findIn(from, ref.uid);
        if (!it) return { ok: false, reason: 'нет такой вещи' };
        let r = { ok: false, reason: '' }, n = 0;
        for (const x of all ? from.list.filter(y => y.id === it.id) : [it]) { r = Inventory.transfer(p, from, to, x.uid); if (r.ok) n++; }
        return n ? { ok: true, reason: '' } : r;
    }

    // The grid's cells: buttons under the items (built once — the bag's size does not change).
    buildCells() {
        if (this.cellsBuilt) return;
        const t = UI.def('hwCell'), ip = Inventory.params(), C = this.cell();
        if (!t) return;
        for (let y = 0; y < ip.h; y++) for (let x = 0; x < ip.w; x++) UI.add(Object.assign({}, t, { id: 'hwCell_' + x + '_' + y, x: x * C, y: y * C, visible: 1 }));
        this.cellsBuilt = true;
    }

    cell() {
        const t = UI.def('hwCell');
        return t ? t.w : 54;
    }

    // The combos of what is in the hands: a row per stance — the name, the chips, the zones.
    renderCombos() {
        const p = this.profile, h = p.hands, kit = BRAWL_KITS[Brawl.kitKey(h.r, h.l)], items = this.handItems();
        this.text('hwKitName', kit ? kit.name : '');
        const chipAt = UI.def('hwChipAtk');
        for (let k = 0; k < 4; k++) {
            const st = kit && kit.stances[k], row = 'hwCombo' + k;
            this.show(row, !!st);
            if (!st) continue;
            this.text(row + 'Name', st.label);
            this.text(row + 'Zones', Brawl.zonesNote(st));
            const chips = [];
            for (let i = 0; i < st.a; i++) chips.push({ id: Brawl.blowItem(st, i, items), atk: true });
            for (let i = 0; i < st.b; i++) chips.push({ id: this.blockItem(items), atk: false });
            chips.forEach((c, n) => {
                const e = this.add(c.atk ? 'hwChipAtk' : 'hwChipBlk', 'hwChip_' + k + '_' + n, { parent: row, x: chipAt.x + n * (chipAt.w + 6) });
                if (e) e.setImage(Icons.chip(c.id));
            });
        }
    }

    handItems() {
        const h = this.profile.hands;
        return Inventory.hands(h.r) === 2 ? [h.r] : [h.r, h.l];
    }

    // What a guard is shown with: the shield in a hand, else the weapon, else a fist.
    blockItem(items) {
        return items.find(x => Inventory.isShield(x)) || items.find(x => x && x !== 'fist') || 'fist';
    }

    // --- Quests ----------------------------------------------------------------------------------

    questList() {
        const p = this.profile;
        const list = QUESTS.filter(q => (!q.when || q.when(p)) && (!q.take || (p.took && p.took[q.id]) || q.steps.every(s => s.done(p))))
            .map(q => ({ q, done: q.steps.every(s => s.done(p)) }));
        const rank = (x) => (x.done ? 2 : x.q.main ? 0 : 1);
        return list.sort((a, b) => rank(a) - rank(b));
    }

    // A task's steps the hero knows of (2026-11-26: a chain's next link shows once it is taken), and their words.
    steps(q) {
        const p = this.profile;
        return q.steps.filter(s => !s.when || s.when(p));
    }

    stepText(s) { return typeof s.text === 'function' ? s.text(this.profile) : s.text; }

    stepCount(s) { return s.count ? s.count(this.profile) || '' : ''; }

    // The tracked quest and its current step, for the sortie's corner: null — nothing active.
    trackLine() {
        const list = this.questList().filter(x => !x.done);
        const x = list.find(y => y.q.id === this.tracked) || list[0];
        if (!x) return null;
        const p = this.profile, step = this.steps(x.q).find(s => !s.done(p)), n = step ? this.stepCount(step) : '';
        return { title: x.q.title, step: step ? this.stepText(step) + (n ? ' (' + n + ')' : '') : '' };
    }

    renderQuests() {
        const p = this.profile, list = this.questList();
        if (!list.some(x => x.q.id === this.quest)) this.quest = list.length ? list[0].q.id : '';
        const tracked = this.trackLine(), pages = Math.max(1, Math.ceil(list.length / 8));
        this.qPage = Math.min(this.qPage, pages - 1);
        this.show('hwQPrev', this.qPage > 0);
        this.show('hwQNext', this.qPage < pages - 1);
        for (let k = 0; k < 8; k++) {
            const x = list[this.qPage * 8 + k];
            this.show('hwQ' + k, !!x);
            this.show('hwQ' + k + 'On', !!x && x.q.id === this.quest);
            if (x) this.text('hwQ' + k, (x.done ? '✓ ' : x.q.main ? '◆ ' : '• ') + x.q.title + (tracked && !x.done && tracked.title === x.q.title ? '  ◎' : ''));
        }
        const x = list.find(y => y.q.id === this.quest);
        this.text('hwQTitle', x ? x.q.title : 'Заданий нет');
        this.text('hwQGiver', x ? 'Дал: ' + x.q.giver + (x.done ? ' · выполнено' : '') : '');
        this.text('hwQText', x ? Talk.wrap(x.q.text, 86) : '');
        this.text('hwQSteps', x ? this.steps(x.q).map(s => { const n = s.done(p) ? '' : this.stepCount(s); return (s.done(p) ? '✓ ' : '•  ') + this.stepText(s) + (n ? ' — ' + n : ''); }).join('\n') : '');
        this.text('hwQReward', x ? 'Награда: ' + (typeof x.q.reward === 'function' ? x.q.reward(p) : x.q.reward) : '');
        this.show('hwQTrack', !!x && !x.done);
        this.text('hwQTrack', tracked && x && tracked.title === x.q.title ? 'Отслеживается ◎' : 'Следить на вылазке');
        this.text('hwQStepsHead', x ? 'ШАГИ' : '');
    }

    // --- Diary (PT 2026-11-20) --------------------------------------------------------------------

    // The rows of the open part: the enemies met, or the thoughts newest first, 14 a page.
    diaryRows() {
        const p = this.profile, d = this.diary;
        if (d.part === 'foes') return Diary.foes(p).map(x => ({ id: x.id, label: x.name + (x.known ? '' : '  (спросить Орсу)') }));
        const all = d.part === 'finds' ? Diary.finds(p).map(x => ({ id: x.id, title: x.name })) : Diary.thoughts(p), pages = Math.max(1, Math.ceil(all.length / 14));
        d.page = Math.min(d.page, pages - 1);
        return all.slice(d.page * 14, d.page * 14 + 14).map(x => ({ id: x.id, label: x.title }));
    }

    pickDiary(k) {
        const r = this.diaryRows()[k];
        if (!r) return;
        const d = this.diary;
        if (d.part === 'foes') d.foe = r.id; else if (d.part === 'finds') d.find = r.id; else d.thought = r.id;
        Sfx.play('page', { volume: 0.6 });
        this.render();
    }

    // The diary's buttons say how many entries are new.
    badge() {
        const n = Diary.unread(this.profile), label = 'Дневник (N)' + (n ? ', новое: ' + n : '');
        for (const id of ['hubDiaryBtn', 'sDiaryBtn']) this.text(id, label);
        this.text('hwTabDiary', 'ДНЕВНИК (N)' + (n ? ' +' + n : ''));
    }

    renderDiary() {
        Diary.read(this.profile);
        const p = this.profile, d = this.diary, foes = d.part === 'foes', finds = d.part === 'finds', rows = this.diaryRows();
        this.show('hwDiaryFoesOn', foes);
        this.show('hwDiaryThoughtsOn', d.part === 'thoughts');
        this.show('hwDiaryFindsOn', finds);
        const n = finds ? Diary.finds(p).length : Diary.thoughts(p).length;
        this.text('hwDiaryFoes', 'ВРАГИ (' + Diary.foes(p).length + ')');
        this.text('hwDiaryThoughts', 'МЫСЛИ (' + Diary.thoughts(p).length + ')');
        this.text('hwDiaryFinds', 'НАХОДКИ ' + Diary.finds(p).length + '/' + Object.keys(DIARY_FINDS).length);
        const key = foes ? 'foe' : finds ? 'find' : 'thought';
        if (!rows.some(r => r.id === d[key])) d[key] = rows.length ? rows[0].id : '';
        for (let k = 0; k < 14; k++) {
            const r = rows[k];
            this.show('hwD' + k, !!r);
            this.show('hwD' + k + 'On', !!r && r.id === d[key]);
            if (r) this.text('hwD' + k, r.label);
        }
        const more = !foes && n > 14;
        this.show('hwDPrev', more && d.page > 0);
        this.show('hwDNext', more && (d.page + 1) * 14 < n);
        this.show('hwDEmpty', !rows.length);
        this.text('hwDEmpty', foes ? 'Пока никого. Кого встречу в Хранилище,\nо том можно спросить Орсу в караулке.'
            : finds ? 'Пока ничего. Трофеи бывают на телах, книги в сундуках.\nКаждая находка с историей.' : 'Пусто.');
        let title = '', sub = '', body = '';
        if (foes && d.foe) {
            const f = DIARY_FOES[d.foe], known = !!Diary.of(p).foes[d.foe], mine = DIARY_THOUGHTS['foe:' + d.foe];
            const st = Brawl.params().dnd && d.foe !== 'shade' ? Brawl.statsOf(d.foe) : null;
            title = f.name;
            sub = known ? 'Со слов Орсы' + (st ? '. КД ' + st.ac + ', хиты ' + st.hp + '.' : '') : 'Встречен. Спросить Орсу в караулке.';
            const own = mine && Diary.of(p).thoughts.includes('foe:' + d.foe) ? Talk.wrap('Моё: ' + mine.text, 86) : '';
            body = [known ? Talk.wrap(f.text, 86) : '', own].filter(Boolean).join('\n\n');
        } else if (finds && d.find) {
            const f = DIARY_FINDS[d.find], roman = ['', 'I', 'II', 'III', 'IV', 'V'];
            title = Inventory.name(d.find);
            sub = (f.book ? 'Книга' : 'Трофей') + ', ярус ' + roman[f.tier];
            body = Talk.wrap(f.text, 86);
        } else if (!foes && d.thought) {
            const t = DIARY_THOUGHTS[d.thought];
            title = t.title;
            sub = 'Мысли';
            body = Talk.wrap(t.text, 86);
        }
        this.text('hwDTitle', title);
        this.text('hwDSub', sub);
        this.text('hwDText', body);
    }

    // --- Pointer: pick up, carry, put down ---------------------------------------------------------

    itemEvents(e, ref) {
        e.el.addEventListener('pointerdown', (ev) => this.pickAt(ev, ref));
        e.el.addEventListener('mouseenter', () => { if (!this.held) this.showTip(this.itemTip(ref)); });
        e.el.addEventListener('mouseleave', () => this.hideTip());
    }

    slotEvents(id, ref) {
        const e = UI.get(id);
        if (e) this.itemEvents(e, ref);
    }

    // The id a ref points at now ('' — an empty slot).
    idOf(ref) {
        const p = this.profile;
        if (ref.from === 'bag') { const it = Inventory.find(p, ref.uid); return it ? it.id : ''; }
        if (ref.from === 'box') { const it = this.box ? Inventory.findIn(Inventory.boxGrid(this.box.data), ref.uid) : null; return it ? it.id : ''; }
        if (ref.from === 'hand') return p.hands[ref.hand] === 'fist' ? '' : p.hands[ref.hand];
        if (ref.from === 'armor') return Inventory.armorOf(p)[ref.slot] || '';
        return p.belt[ref.k] || '';
    }

    pickAt(ev, ref) {
        if (!this.isOpen || this.held || this.tab !== 'hero') return;
        if (this.menu) { this.closeMenu(); if (ev.button !== 2) { ev.stopPropagation(); return; } }   // a right click on another thing: its menu
        const id = this.idOf(ref);
        if (!id) return;
        ev.stopPropagation();
        if (ev.button === 0 && (ev.shiftKey || ev.ctrlKey)) {
            this.seal('');
            const r = this.quickMove(ref, ev.shiftKey && ev.ctrlKey);
            if (!r.ok) this.seal('Нельзя: ' + r.reason + '.');
            this.hideTip();
            this.changed();
            return;
        }
        if (ev.button === 2) {
            // 2026-11-28 the thing's menu: what can be done with it here
            this.seal('');
            this.hideTip();
            this.openMenu(ref);
            return;
        }
        if (ev.button !== 0) return;
        const it = ref.from === 'bag' ? Inventory.find(this.profile, ref.uid) : ref.from === 'box' ? Inventory.findIn(Inventory.boxGrid(this.box.data), ref.uid) : null;
        this.held = Object.assign({}, ref, { id, rot: it ? it.rot : 0, sx: ev.clientX, sy: ev.clientY, drag: false, at: performance.now(), ref });
        this.mouse = { x: ev.clientX, y: ev.clientY };
        this.hideTip();
        this.seal('');
        this.render();
        this.updateTarget();
    }

    pointerMove(ev) {
        this.mouse = { x: ev.clientX, y: ev.clientY };
        if (!this.isOpen) return;
        if (this.held) {
            if (Math.abs(ev.clientX - this.held.sx) + Math.abs(ev.clientY - this.held.sy) > 6) this.held.drag = true;
            this.drawHeld();
            this.updateTarget();
        } else if (this.tipOn) this.placeTip();
    }

    // A second click puts the held item down (or says why not); a quick second click in the same place — a double
    // click (2026-11-25): on, off, onto the belt, to the other side, as Shift and a click does.
    pointerDown(ev) {
        if (this.menu) {            // a click past the menu closes it; a click on its row is the row's
            const m = UI.get('hwMenuNow');
            if (!(m && m.el.contains(/** @type {Node} */ (ev.target)))) this.closeMenu();
            return;
        }
        if (!this.isOpen || !this.held) return;
        if (ev.button === 2) { this.cancelHeld(); return; }
        const h = this.held;
        if (ev.button === 0 && !h.drag && performance.now() - h.at < 350 && Math.abs(ev.clientX - h.sx) + Math.abs(ev.clientY - h.sy) < 10) {
            this.held = null;
            this.seal('');
            const r = this.quickMove(h.ref, false);
            if (r.ok) Sfx.play(Inventory.hands(h.id) || Inventory.slotOf(h.id) ? HeroWindow.equipSound(h.id) : 'item');
            else this.seal('Нельзя: ' + r.reason + '.');
            this.hideTip();
            this.changed();
            return;
        }
        if (ev.button === 0 && !this.held.drag) this.drop(false);
    }

    // Releasing a dragged item puts it down; an item that cannot go there goes back.
    pointerUp(ev) {
        if (!this.isOpen || !this.held || ev.button !== 0) return;
        if (this.held.drag) this.drop(true);
    }

    // Where the held item would go under the cursor (screen px): the bag (its footprint centred on the
    // cell, kept inside the grid), a hand, a belt slot.
    targetAt(cx, cy) {
        const inRect = (id) => { const e = UI.get(id); if (!e) return null; const r = e.el.getBoundingClientRect(); return cx >= r.left && cx < r.right && cy >= r.top && cy < r.bottom ? r : null; };
        const cellIn = (r, W, H, to) => {
            const cs = r.width / W, d = Inventory.dims(this.held.id, this.held.rot);
            const col = Math.floor((cx - r.left) / cs), row = Math.floor((cy - r.top) / cs);
            const x = Math.max(0, Math.min(W - d.w, col - Math.floor((d.w - 1) / 2)));
            const y = Math.max(0, Math.min(H - d.h, row - Math.floor((d.h - 1) / 2)));
            return { to, x, y };
        };
        const g = inRect('hwGrid'), ip = Inventory.params();
        if (g) return cellIn(g, ip.w, ip.h, 'bag');
        const bg = this.box ? inRect('hwBoxNow') : null;
        if (bg) return cellIn(bg, this.box.data.w, this.box.data.h, 'box');
        if (this.box && this.box.stash) for (let k = 0; k < this.profile.stash.pages.length; k++) if (inRect('hwStashTab' + k)) return { to: 'tab', k };
        for (const hand of ['r', 'l']) if (inRect('hwHand' + hand.toUpperCase())) return { to: 'hand', hand };
        for (let k = 0; k < 3; k++) if (inRect('hwBelt' + k)) return { to: 'belt', k };
        for (const z of Inventory.SLOTS) if (inRect(HeroWindow.armorEl(z))) return { to: 'armor', slot: z };
        return null;
    }

    updateTarget() {
        for (const id of ['hwFitNow', 'hwSlotNow']) { UI.remove(id); const k = this.made.indexOf(id); if (k >= 0) this.made.splice(k, 1); }
        if (!this.held) return;
        const t = this.target = this.targetAt(this.mouse.x, this.mouse.y);
        if (!t) return;
        const ok = this.tryDrop(t, true).ok, C = this.cell();
        if (t.to === 'box' && this.box && this.box.shop && this.held.from !== 'box') {
            const s = UI.get('hwBoxNow');      // selling: the whole merchant's grid lights up
            if (s) this.add(ok ? 'hwSlotOk' : 'hwSlotBad', 'hwSlotNow', { x: s.def.x - 3, y: s.def.y - 3, w: s.def.w + 6, h: s.def.h + 6 });
        } else if (t.to === 'bag' || t.to === 'box') {
            const d = Inventory.dims(this.held.id, this.held.rot);
            this.add(ok ? 'hwFitOk' : 'hwFitBad', 'hwFitNow', { parent: t.to === 'box' ? 'hwBoxNow' : 'hwGrid', x: t.x * C, y: t.y * C, w: d.w * C, h: d.h * C });
        } else {
            const s = UI.def(t.to === 'hand' ? 'hwHand' + t.hand.toUpperCase() : t.to === 'tab' ? 'hwStashTab' + t.k : t.to === 'armor' ? HeroWindow.armorEl(t.slot) : 'hwBelt' + t.k);
            if (s) this.add(ok ? 'hwSlotOk' : 'hwSlotBad', 'hwSlotNow', { x: s.x - 3, y: s.y - 3, w: s.w + 6, h: s.h + 6 });
        }
    }

    // Do (or, dry — try on a copy of the gear) the move of the held item to target t: { ok, reason }.
    // Grids: the bag and the open container — the same rules both ways.
    tryDrop(t, dry) {
        const real = this.profile, h = this.held;
        const p = dry ? JSON.parse(JSON.stringify({ bag: real.bag, belt: real.belt, hands: real.hands, armor: Inventory.armorOf(real), uid: real.uid })) : real;
        const boxData = this.box ? (dry ? JSON.parse(JSON.stringify(this.box.data)) : this.box.data) : null;
        const G = (w) => (w === 'box' ? Inventory.boxGrid(boxData) : Inventory.bagGrid(p));
        const grid = t.to === 'bag' || t.to === 'box';
        if (this.box && this.box.shop) {
            const shopId = this.box.shop;
            if (h.from === 'box') {                       // buying (#65): a fresh thing from his stock
                if (t.to === 'box') return { ok: false, reason: 'это и так в лавке' };
                const good = Inventory.findIn(Inventory.boxGrid(boxData), h.uid);
                if (!good) return { ok: false, reason: 'нет такого товара' };
                const can = Sortie.canBuyFrom(real, shopId, good.id, good.price);
                if (!can.ok) return can;
                const inst = { uid: p.uid++, id: good.id, x: 0, y: 0, rot: h.rot }, tmp = { list: [inst], w: 4, h: 4 };
                const r = t.auto ? Inventory.transfer(p, tmp, G('bag'), inst.uid) : t.to === 'bag' ? Inventory.transfer(p, tmp, G('bag'), inst.uid, { x: t.x, y: t.y, rot: h.rot })
                    : t.to === 'hand' ? Inventory.equip(p, inst.uid, t.hand, tmp) : t.to === 'belt' ? Inventory.toBelt(p, inst.uid, t.k, tmp) : t.to === 'armor' ? Inventory.wear(p, inst.uid, t.slot, tmp) : { ok: false, reason: 'сюда не положить' };
                if (r.ok && !dry) {
                    Sfx.play('buy');
                    Sortie.pay(real, good.price);
                    if (good.back < 0) Trade.deal(real, shopId, good.price);       // 2026-11-26 (list 38) trust
                    if (good.back >= 0) Sortie.boughtBack(real, shopId, good.back); else Sortie.tookFromShelf(real, shopId, good.id);
                    this.seal('Куплено: ' + Inventory.name(good.id) + ' за ' + good.price + '.');
                }
                return r;
            }
            if (t.to === 'box') {                         // selling: his share of the price, a purse into the bag
                const price = Sortie.sellPrice(shopId, h.id, real);
                if (!price) return { ok: false, reason: SORTIE_SHOPS[shopId].name + ' такое не берёт' };
                if (!SORTIE_SHOPS[shopId].open(real)) return { ok: false, reason: SORTIE_SHOPS[shopId].closed };
                if (dry) return { ok: true, reason: '' };
                if (h.from === 'bag') Inventory.remove(real, h.uid);
                else if (h.from === 'armor') Inventory.armorOf(real)[h.slot] = '';
                else if (h.from === 'hand') { if (Inventory.hands(h.id) === 2) real.hands = { r: 'fist', l: 'fist' }; else real.hands[h.hand] = 'fist'; }
                else real.belt[h.k] = '';
                Sortie.sold(real, shopId, h.id);
                Sfx.play('sell');
                this.seal('Продано: ' + Inventory.name(h.id) + ' за ' + price + ' — кошелём в мешок.');
                return { ok: true, reason: '' };
            }
        }
        // onto a stash tab: into that tab, where it fits first (#62)
        if (t.to === 'tab') {
            const page = Inventory.boxGrid(dry ? JSON.parse(JSON.stringify(real.stash.pages[t.k])) : real.stash.pages[t.k]);
            if (h.from === 'bag' || h.from === 'box') return Inventory.transfer(p, G(h.from), page, h.uid);
            if (h.from === 'hand') return Inventory.unequip(p, h.hand, null, null, 0, page);
            if (h.from === 'armor') return Inventory.takeOff(p, h.slot, null, null, 0, page);
            return Inventory.fromBelt(p, h.k, null, null, 0, page);
        }
        if (h.from === 'bag' || h.from === 'box') {
            const from = G(h.from);
            if (grid) return h.from === t.to ? Inventory.moveIn(from, h.uid, t.x, t.y, h.rot) : Inventory.transfer(p, from, G(t.to), h.uid, { x: t.x, y: t.y, rot: h.rot });
            if (t.to === 'hand') return Inventory.equip(p, h.uid, t.hand, from);
            if (t.to === 'armor') return Inventory.wear(p, h.uid, t.slot, from);
            return Inventory.toBelt(p, h.uid, t.k, from);
        }
        if (h.from === 'armor') {
            if (grid) return Inventory.takeOff(p, h.slot, t.x, t.y, h.rot, G(t.to));
            return t.to === 'armor' && t.slot === h.slot ? { ok: true, reason: '' } : { ok: false, reason: 'это надевают не сюда' };
        }
        if (h.from === 'hand') {
            if (t.to === 'armor') return { ok: false, reason: 'это не броня' };
            if (grid) return Inventory.unequip(p, h.hand, t.x, t.y, h.rot, G(t.to));
            if (t.to === 'belt') return { ok: false, reason: 'на пояс — только снадобья' };
            if (t.hand === h.hand || Inventory.hands(h.id) === 2) return { ok: true, reason: '' };
            const a = p.hands[h.hand];
            p.hands[h.hand] = p.hands[t.hand];
            p.hands[t.hand] = a;
            return { ok: true, reason: '' };
        }
        if (grid) return Inventory.fromBelt(p, h.k, t.x, t.y, h.rot, G(t.to));
        if (t.to === 'belt') return Inventory.beltSwap(p, h.k, t.k);
        if (t.to === 'armor') return { ok: false, reason: 'это не броня' };
        return { ok: false, reason: 'в руки — оружие и щиты' };
    }

    drop(dragged) {
        const t = this.targetAt(this.mouse.x, this.mouse.y);
        if (!t) { if (dragged) this.cancelHeld(); return; }
        const r = this.tryDrop(t, false);
        if (!r.ok) {
            this.seal('Нельзя: ' + r.reason + '.');
            if (dragged) this.cancelHeld();
            return;
        }
        // the sound of where it went: into a hand by what it is, onto the belt, into a grid
        if (!(this.box && this.box.shop)) Sfx.play(t.to === 'hand' || t.to === 'armor' ? HeroWindow.equipSound(this.held.id) : t.to === 'belt' ? 'item' : 'itemDrop');
        this.held = null;
        this.changed();
    }

    static equipSound(id) {
        if (Inventory.slotOf(id)) return (Inventory.item(id).noise || 0) > 0 ? 'equipShield' : 'equipWood';
        const w = Sfx.weapon(id);
        return w === 'thud' ? 'equipShield' : w === 'stick' || id === 'shovel' ? 'equipWood' : 'equipMetal';
    }

    cancelHeld() {
        if (!this.held) return;
        this.held = null;
        this.render();
    }

    // The gear changed: the window, the scene's HUD (the belt, the bag, the hub's prices).
    changed() {
        const got = Sortie.afterGear(this.profile);
        if (got && got.length) { Sfx.play('write', { volume: 0.7 }); this.seal('Находка в дневнике (N): ' + got.join(', ')); }
        this.render();
        const sc = this.game.scene;
        if (sc && sc.refresh) sc.refresh();
    }

    // The held item follows the cursor (a copy of hwHeld sized to its footprint).
    drawHeld() {
        for (const id of ['hwHeldNow', 'hwHeldNowImg']) { UI.remove(id); const k = this.made.indexOf(id); if (k >= 0) this.made.splice(k, 1); }
        if (!this.held || !this.isOpen) return;
        const C = this.cell(), d = Inventory.dims(this.held.id, this.held.rot), m = this.layoutPoint(this.mouse.x, this.mouse.y);
        const w = d.w * C - 4, h = d.h * C - 4;
        this.add('hwHeld', 'hwHeldNow', { x: m.x - w / 2, y: m.y - h / 2, w, h });
        const im = this.add('hwHeldImg', 'hwHeldNowImg', { parent: 'hwHeldNow' });
        if (im) im.setImage(Icons.item(this.held.id, this.held.rot));
    }

    // Screen px → layout px of the UI root.
    layoutPoint(cx, cy) {
        const r = UI.root ? UI.root.getBoundingClientRect() : { left: 0, top: 0 }, s = UI.scale();
        return { x: (cx - r.left) / s, y: (cy - r.top) / s };
    }

    // --- The thing's menu (right click, 2026-11-28) ------------------------------------------------

    // What can be done with the thing under ref here: rows of { label, run }. Each row does what a drag,
    // Shift + click or a double click would do; only "Выбросить" is new.
    menuActs(ref) {
        const p = this.profile, id = this.idOf(ref), acts = [];
        if (!id) return acts;
        const it = BRAWL_ITEM_DB[id] || {}, shop = this.box && this.box.shop ? this.box.shop : '';
        const box = this.box && !shop ? this.box : null, boxWord = box ? (box.stash ? 'в кладовую' : 'туда') : '';
        const sortie = this.game.scene instanceof SortieScene ? this.game.sortie : null;
        const inst = ref.from === 'bag' ? Inventory.find(p, ref.uid) : ref.from === 'box' && this.box ? Inventory.findIn(Inventory.boxGrid(this.box.data), ref.uid) : null;
        const act = (label, fn, sound) => acts.push({ label, run: () => { const r = fn(); if (r && !r.ok) this.seal('Нельзя: ' + r.reason + '.'); else if (r && sound) Sfx.play(sound); this.changed(); } });
        const use = () => {
            // 2026-11-28 the scroll of return is read in the Vault, a long action of the scene: the window shuts
            if (id === 'recall_scroll' && sortie && this.game.scene instanceof SortieScene) {
                const sc = this.game.scene;
                this.close();
                sc.readRecall(ref.from === 'belt' ? { belt: ref.k } : { bag: ref.uid });
                return { ok: true, reason: '' };
            }
            const r = Sortie.useItem(p, sortie, ref.from === 'belt' ? { belt: ref.k } : { bag: ref.uid });
            if (r.ok) { this.seal(Inventory.name(id) + (r.text ? ': ' + r.text + '.' : ': +' + r.healed + ' HP.')); Sfx.play(id === 'bandage' || id === 'tourniquet' ? 'bandage' : 'potion'); }
            // 2026-11-28 the tincture of the way: its mark on the sortie's parchment at once
            if (r.ok && sortie && Goods.effectOf(id) === 'path' && this.game.scene instanceof SortieScene) this.game.scene.pathMark(false);
            return r;
        };
        if (ref.from === 'box') {
            if (shop) { const g = inst || {}; act('Купить за ' + g.price, () => this.quickMove(ref, false)); }
            else {
                act('Забрать в мешок', () => this.quickMove(ref, false), 'item');
                const box2 = Inventory.boxGrid(this.box.data);
                if (box2.list.filter(x => x.id === id).length > 1) act('Забрать все такие', () => this.quickMove(ref, true), 'item');
            }
            return acts;
        }
        if (Inventory.isConsumable(id) && (ref.from === 'bag' || ref.from === 'belt')) act('Применить', use);
        if (ref.from === 'bag') {
            if (Inventory.hands(id)) act(Inventory.isShield(id) ? 'В левую руку' : Inventory.hands(id) === 2 ? 'В обе руки' : 'В руку', () => Inventory.quick(p, { bag: ref.uid }), HeroWindow.equipSound(id));
            else if (it.slot) act('Надеть', () => Inventory.quick(p, { bag: ref.uid }), HeroWindow.equipSound(id));
            else if (Inventory.isConsumable(id)) act('На пояс', () => Inventory.quick(p, { bag: ref.uid }), 'item');
            if (box) act('Положить ' + boxWord, () => this.quickMove(ref, false), 'item');
        } else act(ref.from === 'belt' ? 'Снять с пояса' : 'Снять в мешок', () => this.quickMove(ref, false), 'item');
        if (shop) {
            const sp = Sortie.sellPrice(shop, id, p);
            if (sp) act('Продать за ' + sp, () => this.quickMove(ref, false));
        } else acts.push({ label: 'Выбросить', run: () => this.discard(ref) });
        return acts;
    }

    // The menu at the cursor: a copy of hwMenu with a copy of hwMenuBtn a row.
    openMenu(ref, ask) {
        this.closeMenu();
        const acts = ask ? [{ label: 'Выбросить навсегда', run: () => this.discard(ref, true) }, { label: 'Оставить', run: () => this.closeMenu() }] : this.menuActs(ref);
        if (!acts.length) return;
        const t = UI.def('hwMenu'), r = UI.def('hwMenuBtn');
        if (!t || !r) return;
        const step = r.h + 4, h = acts.length * step + r.y * 2 - 4;
        const e = this.add('hwMenu', 'hwMenuNow', { h });
        if (!e) return;
        acts.forEach((a, k) => {
            const b = this.add('hwMenuBtn', 'hwMenuNow' + k, { parent: 'hwMenuNow', y: r.y + k * step });
            if (b) { b.setText(a.label); b.onClick(() => { this.closeMenu(); a.run(); }); }
        });
        const m = this.layoutPoint(this.mouse.x, this.mouse.y), S = UI.size();
        e.def.x = Math.max(4, Math.min(S.w - t.w - 4, m.x + 6));
        e.def.y = Math.max(4, Math.min(S.h - h - 4, m.y + 6));
        e.apply();
        this.menu = { ref, acts, ask: !!ask };
    }

    closeMenu() {
        if (!this.menu) return;
        const n = this.menu.acts.length;
        this.menu = null;
        for (const id of ['hwMenuNow', ...Array.from({ length: n }, (_, k) => 'hwMenuNow' + k)]) { UI.remove(id); const k = this.made.indexOf(id); if (k >= 0) this.made.splice(k, 1); }
    }

    // "Выбросить": on a sortie the thing lies in a pile on the hero's cell (a sack, it can be taken back until the
    // new Moon); in the town it is gone for good, after a second question.
    discard(ref, sure) {
        const p = this.profile, id = this.idOf(ref), sc = this.game.scene;
        if (!id) return;
        const inst = ref.from === 'bag' ? Inventory.find(p, ref.uid) : null;
        if (inst && inst.bound) { this.seal('Нельзя: привязанное не бросают.'); return; }
        const pile = sc instanceof SortieScene;
        if (!pile && !sure) { this.openMenu(ref, true); return; }
        const thing = inst ? Object.assign({}, inst) : { uid: p.uid++, id, rot: 0 };
        if (pile) { const r = sc.dropPile(thing); if (!r.ok) { this.seal('Нельзя: ' + r.reason + '.'); return; } }
        if (ref.from === 'bag') Inventory.remove(p, ref.uid);
        else if (ref.from === 'armor') Inventory.armorOf(p)[ref.slot] = '';
        else if (ref.from === 'hand') { if (Inventory.hands(id) === 2) p.hands = { r: 'fist', l: 'fist' }; else p.hands[ref.hand] = 'fist'; }
        else if (ref.from === 'belt') p.belt[ref.k] = '';
        Sfx.play('itemDrop');
        this.seal(pile ? Inventory.name(id) + ': лежит у ваших ног, до новой Луны можно поднять.' : Inventory.name(id) + ': выброшено.');
        this.changed();
    }

    // --- Tooltip ---------------------------------------------------------------------------------

    itemTip(ref) {
        const id = this.idOf(ref);
        if (!id) return ref.from === 'belt' ? { name: 'Пустой слот пояса', body: 'Снадобья: бинт, настой. В бою — ' + 'QWE'[ref.k] + '.\nПеретащите сюда из мешка или ПКМ по снадобью: "На пояс".' }
            : ref.from === 'armor' ? { name: 'Без брони: ' + { head: 'голова', body: 'корпус', arms: 'руки', legs: 'ноги' }[ref.slot], body: 'Броня лежит только в Хранилище, и редко. Надеть: перетащите или ПКМ по ней в мешке.' }
            : ref.from === 'hand' ? { name: 'Пустая рука', body: 'Дерётся кулаком. Оружие или щит из мешка: перетащите или ПКМ по нему.' } : null;
        const it = BRAWL_ITEM_DB[id];
        const inst = ref.from === 'bag' ? Inventory.find(this.profile, ref.uid) : ref.from === 'box' && this.box ? Inventory.findIn(Inventory.boxGrid(this.box.data), ref.uid) : null;
        const cat = (ITEM_DB.categories.find(c => c.id === it.category) || {}).name || '', s = Inventory.size(id), n = Inventory.hands(id);
        const lines = [cat + ' · ' + s.w + '×' + s.h + (n === 2 ? ' · двуручное' : n ? ' · одноручное' : '')];
        const dnd = !!Brawl.params().dnd;
        if (n && it.dice && dnd) lines.push('Урон ' + it.dice + (it.dtype ? ' ' + it.dtype : '') + (it.vers ? ', свободной второй рукой ' + it.vers : ''));
        // 2026-12-02 (#129): what this weapon's group does that no other does
        if (n && dnd && Brawl.weaponRule(id)) lines.push(Brawl.weaponRule(id));
        if (n && dnd) lines.push(...this.compareHands(id, ref));
        if (n && it.dmg && !dnd) lines.push('Урон ' + it.dmg + (it.cleave ? ' · сквозь блок ' + it.cleave + '%' : '') + (it.critMul && it.critMul !== 2 ? ' · крит ×' + it.critMul : ''));
        // 2026-11-28 Радим's work, till the next sortie ends (Goods.js)
        if (n && (this.profile.honed || []).includes(id)) lines.push('Наточено Радимом: +' + Goods.workParams().honeHit + ' к попаданию до конца следующей вылазки');
        if (it.slot && ref.from === 'armor' && Goods.fitAc(this.profile, it.slot)) lines.push('Подогнано Радимом: КД +' + Goods.workParams().fitAc + ' до конца следующей вылазки');
        if (it.slot) {
            const was = Inventory.armorOf(this.profile)[it.slot], now = ((Inventory.item(was) || {}).ac || 0), d = (it.ac || 0) - now;
            lines.push('Надевается: ' + { head: 'голова', body: 'корпус', arms: 'руки', legs: 'ноги' }[it.slot] + ', КД там +' + (it.ac || 0) + (ref.from !== 'armor' && was ? ' (сейчас +' + now + ', станет ' + (d >= 0 ? 'больше на ' + d : 'меньше на ' + -d) + ')' : ''));
            lines.push(it.noise || it.slow ? [it.noise ? 'Шум ' + it.noise : '', it.slow ? 'медлительность ' + it.slow : ''].filter(Boolean).join(', ') : 'Тихая и лёгкая');
        }
        if (it.heal) lines.push('+' + (it.healPct || 50) + '% хитов ' + ((it.healTurns || 1) > 1 ? 'за ' + it.healTurns + ' хода' : 'сразу') + ', без штрафа, в любой момент; в бою с пояса (Q/W/E)');
        // 2026-11-28 the townsfolk's goods (Goods.js): what it does, and when
        if (it.effect) lines.push(Goods.effectWhat(id) + (Goods.FIGHT.includes(it.effect) ? '; с пояса клавишей Q/W/E' : it.effect === 'recall' ? '' : '; вне боя: ПКМ "Применить" или 1/2/3 с пояса'));
        if (inst && inst.coins) lines.push('Серебро: ' + inst.coins + ' — в доход при живом выходе');
        if (inst && inst.bound) lines.push('Привязан: смерть его не отнимет');
        if (inst && inst.label) lines.push(inst.label);
        if (it.desc) lines.push(Talk.wrap(it.desc, 50));
        if (this.box && this.box.shop) {
            if (ref.from === 'box') {
                const good = inst || {};
                const left = good.back >= 0 ? 0 : Sortie.shelfLeft(this.profile, this.box.shop, id);
                lines.unshift('Цена: ' + good.price + ' серебра' + (good.back >= 0 ? ' · выкуп вашей проданной вещи' : left < 99 ? ' · на эту Луну ещё ' + left : ''));
                lines.push('ПКМ или Shift+ЛКМ: купить в мешок, перетащите: в руку или на пояс');
                return { name: it.name, body: lines.join('\n') };
            }
            const sp = Sortie.sellPrice(this.box.shop, id, this.profile), own = (SORTIE_SHOPS[this.box.shop].buys || []).includes(it.category);
            lines.push(sp ? 'ПКМ, Shift+ЛКМ или бросить в лавку: продать за ' + sp + (SORTIE_SHOPS[this.box.shop].broker || own ? '' : ' (не его ремесло, берёт дёшево)') : 'Эта лавка такое не берёт');
            return { name: it.name, body: lines.join('\n') };
        }
        const act = ref.from === 'box' ? 'Shift+ЛКМ: забрать в мешок'
            : ref.from === 'bag' ? (this.box ? 'Shift+ЛКМ: оставить здесь' : it.heal || it.effect ? 'Shift+ЛКМ: на пояс' : '')
            : 'Shift+ЛКМ: в мешок';
        lines.push(['ПКМ: что сделать', act, 'ЛКМ: взять'].filter(Boolean).join(', '));
        return { name: it.name, body: lines.join('\n') };
    }

    // What this weapon (shield) changes: the die of what it takes the place of, the stances of the new kit, the armor
    // class. (The kits are levelled by their wins: the damage of an exchange says nothing of which is better.)
    compareHands(id, ref) {
        const h = this.profile.hands, stances = (r, l) => { const k = BRAWL_KITS[Brawl.kitKey(r, l)]; return { name: k.name, list: k.stances.map(x => x.label.toLowerCase()).join('; ') }; };
        if (ref.from === 'hand') { const k = stances(h.r, h.l); return ['Связка "' + k.name + '": ' + k.list]; }
        const two = Inventory.hands(id) === 2, shield = Inventory.isShield(id), one = (x) => (Inventory.hands(x) === 2 ? 'fist' : x);
        const r = two ? id : shield ? one(h.r) : id, l = two ? id : shield ? id : one(h.l);
        if (r === h.r && l === h.l) return ['Такое уже в руке'];
        const was = shield ? h.l : h.r, it = BRAWL_ITEM_DB[was] || {}, k = stances(r, l), ac = (a) => a.some(x => Inventory.isShield(x));
        const out = ['Сейчас там: ' + (was === 'fist' ? 'пусто' : it.name + (it.dice ? ', ' + it.dice : '')), 'Связка станет "' + k.name + '": ' + k.list];
        if (ac([h.r, h.l]) !== ac([r, l])) out.push(ac([r, l]) ? 'КД вырастет на ' + Brawl.params().shieldAc : 'КД упадёт на ' + Brawl.params().shieldAc + ', щит уйдёт из руки');
        return out;
    }

    comboTip(k) {
        const h = this.profile.hands, kit = BRAWL_KITS[Brawl.kitKey(h.r, h.l)], st = kit && kit.stances[k];
        if (!st) return null;
        return { name: st.label, body: Brawl.zonesNote(st) + '\n' + Talk.wrap(Brawl.stanceNote(st, true, this.handItems()), 50) + (kit.trait ? '\n' + Talk.wrap('Связка: ' + kit.trait, 50) : '') };
    }

    showTip(tip) {
        this.hideTip();
        if (!tip || !this.isOpen) return;
        const body = tip.body.split('\n').map(l => Talk.wrap(l, 52)).join('\n');   // nothing runs past the edge
        const t = UI.def('hwTip'), lines = body.split('\n').length;
        const e = this.add('hwTip', 'hwTipNow', { h: 44 + lines * 15 });
        const a = this.add('hwTipName', 'hwTipNowName', { parent: 'hwTipNow' }), b = this.add('hwTipBody', 'hwTipNowBody', { parent: 'hwTipNow' });
        if (!e || !t) return;
        if (a) a.setText(tip.name);
        if (b) b.setText(body);
        this.tipOn = true;
        this.placeTip();
    }

    placeTip() {
        const e = UI.get('hwTipNow');
        if (!e) return;
        const m = this.layoutPoint(this.mouse.x, this.mouse.y), S = UI.size(), w = e.def.w, h = e.def.h;
        e.def.x = m.x + 18 + w > S.w ? m.x - w - 12 : m.x + 18;
        e.def.y = Math.max(4, Math.min(S.h - h - 4, m.y + 18));
        e.apply();
    }

    hideTip() {
        this.tipOn = false;
        for (const id of ['hwTipNow', 'hwTipNowName', 'hwTipNowBody']) { UI.remove(id); const k = this.made.indexOf(id); if (k >= 0) this.made.splice(k, 1); }
    }
}
