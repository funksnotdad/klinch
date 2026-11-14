// HeroWindow.js — the hero window (I) and the quest journal (J) of the game (M20/M21, #60): one window
// over the town or the Vault (never in a fight, a talk or a report). Hero tab: the hands, the belt,
// the kit's combos (a name, a chip per action — blows by the striking weapon, guards by the shield or
// the weapon; hover — what it does), the bag grid. An item is moved by dragging it OR by a click to
// pick it up and a click to put it down; R turns the held item, a right click does the quick action
// (Inventory.quick), Esc puts the held item back. The rules are Inventory.js; this file only shows
// them: every UI element is a UILayout record (hw*) or a copy of a template there.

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
        /** @type {string[]} runtime copies to remove on the next render */
        this.made = [];
        this.cellsBuilt = false;
        this.tipOn = false;
        this.mouse = { x: 0, y: 0 };
        this.bind();
    }

    get profile() { return this.game.profile; }

    text(id, v) { const e = UI.get(id); if (e) e.setText(v); }
    show(id, on) { const e = UI.get(id); if (e) e.show(on); }
    seal(line) { this.text('hwSeal', line || ''); }

    // --- Open and close ------------------------------------------------------------------------

    open(tab) {
        if (!this.game.canOpenWindow()) return;
        this.isOpen = true;
        this.tab = tab || this.tab;
        this.game.onWindow(true);
        this.show('hwDim', true);
        this.seal('');
        this.render();
    }

    close() {
        if (!this.isOpen) return;
        this.cancelHeld();
        this.hideTip();
        this.isOpen = false;
        this.show('hwDim', false);
        this.game.onWindow(false);
    }

    toggle(tab) {
        if (this.isOpen && this.tab === tab) this.close();
        else if (this.isOpen) { this.tab = tab; this.cancelHeld(); this.render(); }
        else this.open(tab);
    }

    bind() {
        const on = (id, fn) => { const e = UI.get(id); if (e) e.onClick(fn); };
        on('hwClose', () => this.close());
        on('hwTabHero', () => this.toggle('hero'));
        on('hwTabQuests', () => this.toggle('quests'));
        on('hwQTrack', () => { this.tracked = this.quest; this.render(); });
        for (let k = 0; k < 6; k++) on('hwQ' + k, () => { const q = this.questList()[k]; if (q) { this.quest = q.q.id; this.render(); } });
        for (const id of ['hubHeroBtn', 'sHeroBtn']) on(id, () => this.toggle('hero'));
        for (const id of ['hubQuestBtn', 'sQuestBtn']) on(id, () => this.toggle('quests'));
        // The hands and the belt: pick up, quick action, hover.
        for (const hand of ['r', 'l']) this.slotEvents('hwHand' + hand.toUpperCase(), { from: 'hand', hand });
        for (let k = 0; k < 3; k++) this.slotEvents('hwBelt' + k, { from: 'belt', k });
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
            return;
        }
        if (e.code === 'KeyI') this.toggle('hero');
        else if (e.code === 'KeyJ') this.toggle('quests');
        else if (e.code === 'Escape') { if (this.held) this.cancelHeld(); else this.close(); }
        else if (e.code === 'KeyR' && this.held) { this.held.rot = this.held.rot ? 0 : 1; this.drawHeld(); this.updateTarget(); }
        else return;
        e.preventDefault();
        e.stopPropagation();
    }

    // --- Render --------------------------------------------------------------------------------

    clearMade() {
        for (const id of this.made) UI.remove(id);
        this.made = [];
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
        const hero = this.tab === 'hero';
        this.show('hwPageHero', hero);
        this.show('hwPageQuests', !hero);
        this.show('hwTabHeroOn', hero);
        this.show('hwTabQuestsOn', !hero);
        if (hero) this.renderHero(); else this.renderQuests();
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
        const so = this.game.sortie, hp = so && this.game.scene instanceof SortieScene ? so.hp : Sortie.params().heroHp;
        const coins = Inventory.coins(p);
        this.text('hwStats', 'HP ' + hp + ' / ' + Sortie.params().heroHp + '\nСеребро: ' + p.silver + (coins ? ' · в кошелях ' + coins : '') + '\nДолг Печати: ' + p.debt);
        this.renderCombos();
        // the bag
        this.text('hwBagInfo', 'Занято ' + Inventory.used(p) + ' из ' + ip.w * ip.h + ' ячеек');
        this.buildCells();
        const C = this.cell();
        for (const it of p.bag) {
            if (this.held && this.held.from === 'bag' && this.held.uid === it.uid) continue;
            const d = Inventory.dims(it.id, it.rot), id = 'hwIt_' + it.uid;
            const e = this.add('hwItem', id, { x: it.x * C + 2, y: it.y * C + 2, w: d.w * C - 4, h: d.h * C - 4 });
            if (!e) continue;
            const im = this.add('hwItemImg', id + 'Img', { parent: id });
            if (im) im.setImage(Icons.item(it.id, it.rot));
            if (it.coins) { const c = this.add('hwItemCount', id + 'N', { parent: id }); if (c) c.setText(String(it.coins)); }
            this.itemEvents(e, { from: 'bag', uid: it.uid });
        }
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
        const list = QUESTS.filter(q => !q.when || q.when(p)).map(q => ({ q, done: q.steps.every(s => s.done(p)) }));
        const rank = (x) => (x.done ? 2 : x.q.main ? 0 : 1);
        return list.sort((a, b) => rank(a) - rank(b));
    }

    // The tracked quest and its current step, for the sortie's corner: null — nothing active.
    trackLine() {
        const list = this.questList().filter(x => !x.done);
        const x = list.find(y => y.q.id === this.tracked) || list[0];
        if (!x) return null;
        const p = this.profile, step = x.q.steps.find(s => !s.done(p));
        return { title: x.q.title, step: step ? step.text + (step.count ? ' (' + step.count(p) + ')' : '') : '' };
    }

    renderQuests() {
        const p = this.profile, list = this.questList();
        if (!list.some(x => x.q.id === this.quest)) this.quest = list.length ? list[0].q.id : '';
        const tracked = this.trackLine();
        for (let k = 0; k < 6; k++) {
            const x = list[k];
            this.show('hwQ' + k, !!x);
            this.show('hwQ' + k + 'On', !!x && x.q.id === this.quest);
            if (x) this.text('hwQ' + k, (x.done ? '✓ ' : x.q.main ? '◆ ' : '• ') + x.q.title + (tracked && !x.done && tracked.title === x.q.title ? '  ◎' : ''));
        }
        const x = list.find(y => y.q.id === this.quest);
        this.text('hwQTitle', x ? x.q.title : 'Заданий нет');
        this.text('hwQGiver', x ? 'Дал: ' + x.q.giver + (x.done ? ' · выполнено' : '') : '');
        this.text('hwQText', x ? Talk.wrap(x.q.text, 86) : '');
        this.text('hwQSteps', x ? x.q.steps.map(s => (s.done(p) ? '✓ ' : '•  ') + s.text + (s.count && !s.done(p) ? ' — ' + s.count(p) : '')).join('\n') : '');
        this.text('hwQReward', x ? 'Награда: ' + x.q.reward : '');
        this.show('hwQTrack', !!x && !x.done);
        this.text('hwQTrack', tracked && x && tracked.title === x.q.title ? 'Отслеживается ◎' : 'Следить на вылазке');
        this.text('hwQStepsHead', x ? 'ШАГИ' : '');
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
        if (ref.from === 'hand') return p.hands[ref.hand] === 'fist' ? '' : p.hands[ref.hand];
        return p.belt[ref.k] || '';
    }

    pickAt(ev, ref) {
        if (!this.isOpen || this.held || this.tab !== 'hero') return;
        const id = this.idOf(ref);
        if (!id) return;
        ev.stopPropagation();
        if (ev.button === 2) {
            const r = Inventory.quick(this.profile, ref.from === 'bag' ? { bag: ref.uid } : ref.from === 'hand' ? { hand: ref.hand } : { belt: ref.k });
            this.seal(r.ok ? '' : 'Нельзя: ' + r.reason + '.');
            this.hideTip();
            this.changed();
            return;
        }
        if (ev.button !== 0) return;
        const it = ref.from === 'bag' ? Inventory.find(this.profile, ref.uid) : null;
        this.held = Object.assign({}, ref, { id, rot: it ? it.rot : 0, sx: ev.clientX, sy: ev.clientY, drag: false });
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

    // A second click puts the held item down (or says why not).
    pointerDown(ev) {
        if (!this.isOpen || !this.held) return;
        if (ev.button === 2) { this.cancelHeld(); return; }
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
        const g = inRect('hwGrid');
        if (g) {
            const ip = Inventory.params(), cs = g.width / ip.w, d = Inventory.dims(this.held.id, this.held.rot);
            const col = Math.floor((cx - g.left) / cs), row = Math.floor((cy - g.top) / cs);
            const x = Math.max(0, Math.min(ip.w - d.w, col - Math.floor((d.w - 1) / 2)));
            const y = Math.max(0, Math.min(ip.h - d.h, row - Math.floor((d.h - 1) / 2)));
            return { to: 'bag', x, y };
        }
        for (const hand of ['r', 'l']) if (inRect('hwHand' + hand.toUpperCase())) return { to: 'hand', hand };
        for (let k = 0; k < 3; k++) if (inRect('hwBelt' + k)) return { to: 'belt', k };
        return null;
    }

    updateTarget() {
        for (const id of ['hwFitNow', 'hwSlotNow']) { UI.remove(id); const k = this.made.indexOf(id); if (k >= 0) this.made.splice(k, 1); }
        if (!this.held) return;
        const t = this.target = this.targetAt(this.mouse.x, this.mouse.y);
        if (!t) return;
        const ok = this.tryDrop(t, true).ok, C = this.cell();
        if (t.to === 'bag') {
            const d = Inventory.dims(this.held.id, this.held.rot);
            this.add(ok ? 'hwFitOk' : 'hwFitBad', 'hwFitNow', { x: t.x * C, y: t.y * C, w: d.w * C, h: d.h * C });
        } else {
            const s = UI.def(t.to === 'hand' ? 'hwHand' + t.hand.toUpperCase() : 'hwBelt' + t.k);
            if (s) this.add(ok ? 'hwSlotOk' : 'hwSlotBad', 'hwSlotNow', { x: s.x - 3, y: s.y - 3, w: s.w + 6, h: s.h + 6 });
        }
    }

    // Do (or, dry — try on a copy of the gear) the move of the held item to target t: { ok, reason }.
    tryDrop(t, dry) {
        const real = this.profile, h = this.held;
        const p = dry ? JSON.parse(JSON.stringify({ bag: real.bag, belt: real.belt, hands: real.hands, uid: real.uid })) : real;
        if (h.from === 'bag') {
            if (t.to === 'bag') return Inventory.move(p, h.uid, t.x, t.y, h.rot);
            if (t.to === 'hand') return Inventory.equip(p, h.uid, t.hand);
            return Inventory.toBelt(p, h.uid, t.k);
        }
        if (h.from === 'hand') {
            if (t.to === 'bag') return Inventory.unequip(p, h.hand, t.x, t.y, h.rot);
            if (t.to === 'belt') return { ok: false, reason: 'на пояс — только снадобья' };
            if (t.hand === h.hand || Inventory.hands(h.id) === 2) return { ok: true, reason: '' };
            const a = p.hands[h.hand];
            p.hands[h.hand] = p.hands[t.hand];
            p.hands[t.hand] = a;
            return { ok: true, reason: '' };
        }
        if (t.to === 'bag') return Inventory.fromBelt(p, h.k, t.x, t.y, h.rot);
        if (t.to === 'belt') return Inventory.beltSwap(p, h.k, t.k);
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
        this.held = null;
        this.seal('');
        this.changed();
    }

    cancelHeld() {
        if (!this.held) return;
        this.held = null;
        this.render();
    }

    // The gear changed: the window, the scene's HUD (the belt, the bag, the hub's prices).
    changed() {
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

    // --- Tooltip ---------------------------------------------------------------------------------

    itemTip(ref) {
        const id = this.idOf(ref);
        if (!id) return ref.from === 'belt' ? { name: 'Пустой слот пояса', body: 'Снадобья: бинт, настой. В бою — ' + 'QWE'[ref.k] + '.\nПеретащите сюда из мешка или ПКМ по снадобью.' }
            : ref.from === 'hand' ? { name: 'Пустая рука', body: 'Дерётся кулаком. Оружие или щит — из мешка: перетащите или ПКМ.' } : null;
        const it = BRAWL_ITEM_DB[id], inst = ref.from === 'bag' ? Inventory.find(this.profile, ref.uid) : null;
        const cat = (ITEM_DB.categories.find(c => c.id === it.category) || {}).name || '', s = Inventory.size(id), n = Inventory.hands(id);
        const lines = [cat + ' · ' + s.w + '×' + s.h + (n === 2 ? ' · двуручное' : n ? ' · одноручное' : '')];
        if (n && it.dmg) lines.push('Урон ' + it.dmg + (it.cleave ? ' · сквозь блок ' + it.cleave + '%' : '') + (it.critMul && it.critMul !== 2 ? ' · крит ×' + it.critMul : ''));
        if (it.heal) lines.push('+' + it.heal + ' HP в бою — вместо удара, с пояса (Q/W/E)');
        if (inst && inst.coins) lines.push('Серебро: ' + inst.coins + ' — в доход при живом выходе');
        if (inst && inst.bound) lines.push('Привязан: смерть его не отнимет');
        if (it.desc) lines.push(Talk.wrap(it.desc, 50));
        const act = ref.from === 'bag' ? (n ? 'ПКМ — в руку' : it.heal ? 'ПКМ — на пояс' : '') : 'ПКМ — в мешок';
        if (act) lines.push(act + ' · ЛКМ — взять');
        return { name: it.name, body: lines.join('\n') };
    }

    comboTip(k) {
        const h = this.profile.hands, kit = BRAWL_KITS[Brawl.kitKey(h.r, h.l)], st = kit && kit.stances[k];
        if (!st) return null;
        return { name: st.label, body: Brawl.zonesNote(st) + '\n' + Talk.wrap(Brawl.stanceNote(st, true, this.handItems()), 50) + (kit.trait ? '\n' + Talk.wrap('Связка: ' + kit.trait, 50) : '') };
    }

    showTip(tip) {
        this.hideTip();
        if (!tip || !this.isOpen) return;
        const t = UI.def('hwTip'), lines = tip.body.split('\n').length;
        const e = this.add('hwTip', 'hwTipNow', { h: 44 + lines * 15 });
        const a = this.add('hwTipName', 'hwTipNowName', { parent: 'hwTipNow' }), b = this.add('hwTipBody', 'hwTipNowBody', { parent: 'hwTipNow' });
        if (!e || !t) return;
        if (a) a.setText(tip.name);
        if (b) b.setText(tip.body);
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
