// BrawlScene.js — the «Зоны» exchange on screen (M19, BB-01 from brows-battles.md): Brawl.js rules,
// BrawlView, the HUD from UILayout.js (brawlHud). The gym (?scene=brawl) — a second fight built to
// compare with M18 «Дистанция» (?scene=duel), which it does not touch: one room, the same three
// enemies with their own ways to attack and defend, keys 1/2/3, a series of all three without rest
// (4), a tuning panel (Tab), a debug overlay (O), its own result screen.
// After PT-11 — the four zones: pick where to strike and what to cover, «Размен» reveals both orders
// at once — on the two zone columns and on the figure — and the log says in words what each side
// did and what came of it. PT-12 — the kit: what is in the hands (the inventory, I) sets the
// stances: how many zones to strike and to cover and with what multipliers; a sweep takes adjacent
// zones around the click; a stance may rest an exchange, or make the hero sit one out (#50). #54 —
// no stance buttons: every choice starts with nothing marked, a click marks a zone, a second click
// takes it off, and the marked zones pick the stance (Brawl.toggle / fit) — what no stance holds
// together gives way; the stances are listed in the inventory; a skipped turn passes by itself.
// The items and the stances — ItemsData.js, edited in the items editor (items.bat).
// #52 — the belt (Q/W/E): a bandage or a draught instead of the blows this exchange; it heals
// before his blows, the guards stay as the stance has them; the belt is not refilled in a series.
// M20: the belt is SLOTS (beltSlots, one item each — nothing stacks): Q/W/E — slot 1/2/3; the sortie
// passes the profile's slots and takes back what is left; the gym fills them from ItemsData counts.
// Embedded (the sortie, #56): sleeps until engage(enemy, at, opts) — the enemy steps in front of the
// hero in the room; the hands and the belt come from the town; «Отступить» (Backspace) spends this
// exchange without a blow, then the hero steps back and the fight waits; the end goes to onEnd(kind,
// state) — 'won' | 'lost' | 'retreated' | 'fled'; the inventory only shows what the hands can do.
// No timer by default (BRAWL_WINDOW_SEC = 0); the panel can turn a ≤10-s window back on — then the
// clock is the wall clock and a window that runs out covers the body without a blow (BB-01 §5.2).
// Keys (physical codes): A/S/D/F — strike head/arms/body/legs, J/K/L/; — cover (again — off),
// Q/W/E — the belt, Space or Enter — «Размен». Gym: 1 shnyr, 2 rotter, 3 shade, 4 series, R restart, I inventory,
// G the next kit, T slow motion ×0.25 (the reveal), Tab tuning (a running window waits while it is
// open), P copy tuning, O overlay. The panel and the overlay are debug DOM, not game HUD.

const BRAWL_ORDER = ['shnyr', 'rotter', 'shade'];
/** Zone → its letter in the HUD ids (bAH, bDL…). @type {Record<string, string>} */
const BRAWL_ZONE_ID = { head: 'H', arms: 'A', body: 'B', legs: 'L' };
const BRAWL_KEYS_ATK = ['KeyA', 'KeyS', 'KeyD', 'KeyF'];
const BRAWL_KEYS_DEF = ['KeyJ', 'KeyK', 'KeyL', 'Semicolon'];
/** Belt keys and their letters (the HUD has bBelt0..2). */
const BRAWL_KEYS_BELT = ['KeyQ', 'KeyW', 'KeyE'];
const BRAWL_BELT_LETTERS = ['Q', 'W', 'E'];
/** Seconds a skipped turn (after «Всем весом») shows before it passes by itself. */
const BRAWL_SKIP_SEC = 1.1;
/** The log panel's lines (the HUD has bLog1..8 / bLogB1..8) and how many characters one holds. */
const BRAWL_LOG_LINES = 10;
const BRAWL_LOG_WIDTH = 86;
/** Item tiles in the inventory (the HUD has bInvItem0..35: every weapon of D&D 5). */
const BRAWL_INV_TILES = 36;
/** D&D conditions in words (PT 2026-11-20). @type {Record<string, string>} */
const BRAWL_COND_NAMES = { prone: 'сбит с ног', poisoned: 'отравлен', restrained: 'схвачен', blinded: 'ослеплён' };

class BrawlScene {
    /**
     * @param {{ dungeon: Dungeon3D, hero: FirstPerson }} app
     * @param {LevelDef} level
     * @param {{ seed?: number, embedded?: boolean, onEnd?: (kind: string, s: any) => void, onExchange?: (s: any) => void }} opts
     */
    constructor(app, level, opts) {
        const o = opts || {};
        this.embedded = !!o.embedded;
        this.onEnd = o.onEnd || null;
        /** @type {((s: any) => void) | null} the sortie writes itself after each exchange (#79) */
        this.onExchange = o.onExchange || null;
        this.active = !this.embedded;    // an embedded fight sleeps between rooms
        this.leaving = false;            // «Отступить»: this exchange, then a step back
        /** @type {string[]} items the inventory shows (embedded: what the hero owns) */
        this.owned = [];
        this.dungeon = app.dungeon;
        this.hero = app.hero;
        this.view = new BrawlView(this.dungeon, this.hero, level.start);
        this.seed = (o.seed >>> 0) || 1;
        /** @type {any} */
        this.s = null;
        /** What is in the hands (BRAWL_ITEMS ids; 'fist' — empty; a two-handed item fills both). */
        this.hands = { r: BRAWL_GROUP_BASE.swords || BRAWL_ITEM_ORDER[0] || '', l: BRAWL_GROUP_BASE.fists || '' };
        /** The hero's order: the marked zones (newest last) and the stance they make. */
        this.order = { stance: '', atk: [], block: [], use: '' };
        this.autoAt = 0;                 // clock when a skipped turn passes by itself; 0 — none
        /** @type {{ hand: string, r: string, l: string } | null} the open inventory: hands being chosen */
        this.inv = null;
        this.invInfo = '';               // the item whose description the inventory shows
        this.mode = 'window';            // 'window' — choosing | 'reveal' — the exchange plays | 'result'
        this.finPlaying = false;         // PT 2026-11-20: the finishing blow plays (no zones on screen)
        this.opened = 0;                 // performance.now() ms when the choice opened
        this.deadline = 0;               // ms when a timed window runs out; 0 — no timer
        this.windowLen = 0;
        this.lastTick = 0;
        this.pausedAt = 0;               // the debug panel or the inventory holds a timed window: when
        /** @type {{ t: number, fn: () => void }[]} */
        this.timeline = [];
        this.clock = 0;
        this.timeScale = 1;
        this.stopT = 0;                  // s of a hit-stop left (M23), real time
        this.ffwd = false;               // the rest of an exchange is being played at once (a click)
        /** @type {{ k: number } | null} a gym series: shnyr → rotter → shade without rest */
        this.series = null;
        /** @type {Record<string, boolean>} */
        this.met = {};
        /** @type {string[]} the belt's slots: consumable ids, '' — empty (M20) */
        this.beltSlots = BrawlScene.gymBelt();
        this.useSlot = -1;               // the slot picked for this exchange
        /** @type {string[][]} the log: each exchange's lines (you, then him), wrapped */
        this.entries = [];
        this.hover = '';
        this.foeHitT = 0;
        this.heroHitT = 0;
        this.healT = 0;
        this.hurtT = 0;
        /** @type {{ heroHp: number, foeHp: number, heroPost?: number, foePost?: number } | null} numbers the HUD shows while the exchange plays */
        this.disp = null;
        /** @type {number[]} seconds each manual decision took (fight) */
        this.times = [];
        this.stats = { fights: 0, won: 0, lost: 0, fled: 0, retreats: 0, clean: 0, exchanges: 0, timeouts: 0, taken: 0, decisions: /** @type {number[]} */ ([]) };
        /** @type {HTMLDivElement | null} */
        this.panel = null;
        /** @type {HTMLDivElement | null} */
        this.overlay = null;
        /** every listener on what outlives the fight (the window, the canvas, the HUD) takes this signal */
        this.ears = new AbortController();
        this.bindUI();
        this.bindKeys();
        this.bindPointer();
        this.show('brawlHud', !this.embedded);
        if (!this.embedded) this.start('shnyr');
    }

    // The scene goes (the sortie disposes its fight): its listeners come off — else it stays in memory with its
    // whole level (2026-11-27).
    dispose() {
        this.active = false;
        this.ears.abort();
    }

    // The sortie: a fight in front of the hero. at — his cell and facing; opts: { hero — { hp, belt },
    // hands — { r, l }, resume — the state a step back left }.
    engage(enemyId, at, opts) {
        const o = opts || {};
        this.view.setAt(at);
        this.hands = { r: o.hands.r, l: o.hands.l };
        this.owned = [...new Set(['fist', o.hands.r, o.hands.l])];
        /** @type {Record<string, number>} the worn armour by zone, what it takes from the initiative (2026-11-25) */
        this.armor = o.armor || {};
        this.slow = o.slow || 0;
        /** @type {Record<string, number>} 2026-11-26 the wounds he comes with (profile.hurt) */
        this.hurt = o.hurt || {};
        /** @type {Record<string, any>} 2026-11-28 the sortie's boons (Goods.js: Карма's table, the tourniquet) and the weapons Радим sharpened */
        this.boons = o.boons || {};
        /** @type {string[]} */
        this.honed = o.honed || [];
        this.beltSlots = (o.hero.belt || []).slice();     // the hero's belt slots (M20), spent here
        this.active = true;
        this.leaving = false;
        this.show('brawlHud', true);
        this.show('bGymHint', false);
        if (o.resume) {
            const s = this.s = o.resume, h = s.hero;
            h.hp = Math.min(o.hero.hp, h.hpMax);
            h.belt = Inventory.beltCounts(this.beltSlots);
            h.kit = this.kitKey();
            h.items = this.handItems(this.hands.r, this.hands.l);
            h.armor = Object.assign({}, this.armor);
            h.slow = this.slow;
            Brawl.hurtOn(h, Object.assign({}, this.hurt, h.hurt), this.boons.tied);       // 2026-11-26 the wounds: the old ones and this fight's
            h.skip = 0;
            const cornered = s.phase === 'fled';      // the Shade run down: he fights it out (fleeing stays set)
            if (s.phase === 'retreated' || cornered) { s.phase = 'choose'; if (s.limit) { s.limit = false; s.round = 1; } }
            this.timeline = [];
            this.entries = [];
            this.times = [];
            this.disp = null;
            this.view.setHands(this.hands.r, this.hands.l);
            this.view.spawn(s.enemyId);
            for (const id of ['bResultDim', 'bFoeHit', 'bHeroHit', 'bHurt']) this.show(id, false);
            this.seal(cornered ? 'Загнана. Бежать Тени некуда — счёт закрываем здесь.' : 'Враг ждал: бой продолжается.');
            this.openWindow();
        } else this.start(enemyId, o.hero, o.mirror);
    }

    // The developer's window: the enemy falls now, the fight ends as a victory.
    devWin() {
        if (!this.active || !this.s) return;
        this.timeline = [];
        this.s.foe.hp = 0;
        this.s.phase = 'won';
        this.view.fall(0.4);
        this.endEmbedded('won');
    }

    // The sortie takes over at the end of the fight; the scene sleeps until the next engage.
    endEmbedded(kind) {
        this.active = false;
        this.leaving = false;
        this.timeline = [];
        this.mode = 'result';
        this.view.aim([]);
        this.view.hands.show(false);
        this.show('brawlHud', false);
        this.hero.setAdvance(0, 0);
        if (this.onEnd) this.onEnd(kind, this.s);
    }

    // «Отступить» (the sortie): this exchange without a blow — the guards as marked — then a step
    // back; the enemy keeps his HP and follows (Explore.retreat, PT-18).
    retreat() {
        if (!this.embedded || !this.can() || this.skipping()) return;
        const o = this.order;
        this.leaving = true;
        this.order = { stance: '', atk: [], block: o.block.slice(), use: '' };
        this.order.stance = this.stanceNow().id;
        this.seal('Отступаете: этот размен без удара, потом шаг назад.');
        this.commit(true);
    }

    // --- Fight flow --------------------------------------------------------------------

    kitKey() {
        return Brawl.kitKey(this.hands.r, this.hands.l);
    }

    // The items in the hands as the rules take them: a two-handed one alone.
    handItems(r, l) {
        return Brawl.handsOf(r) === 2 ? [r] : [r, l];
    }

    // The gym's belt: ItemsData counts (bandage ×2, draught ×1) laid out one item per slot.
    static gymBelt() {
        const slots = [];
        for (const id of BRAWL_BELT) for (let k = 0; k < (BRAWL_ITEM_DB[id].count == null ? 1 : BRAWL_ITEM_DB[id].count); k++) slots.push(id);
        return BRAWL_BELT_LETTERS.map((_, k) => slots[k] || '');
    }

    // carry — the hero's HP from the previous fight (a series). The belt is the slots, as they are.
    start(enemyId, carry, mirror) {
        const e = BRAWL_ENEMIES[enemyId];
        this.seed++;
        const hero = { hp: carry ? carry.hp : Infinity, hpMax: carry && carry.hpMax ? carry.hpMax : 0, belt: Inventory.beltCounts(this.beltSlots), regen: carry && carry.regen ? carry.regen : null };
        this.s = Brawl.start(enemyId, { seed: this.seed, hero, kit: this.kitKey(), hands: this.handItems(this.hands.r, this.hands.l), armor: this.armor || {}, slow: this.slow || 0, mirror: mirror || null, hurt: this.hurt || {},
            boons: this.boons || {}, honed: this.honed || [] });
        this.view.setHands(this.hands.r, this.hands.l);
        this.timeline = [];
        this.entries = [];
        this.times = [];
        this.disp = null;
        this.view.spawn(enemyId);
        for (const id of ['bResultDim', 'bFoeHit', 'bHeroHit', 'bHurt']) this.show(id, false);
        const first = !this.met[enemyId];
        this.met[enemyId] = true;
        this.seal(first ? e.first : '');
        this.openWindow();
    }

    restart(enemyId) {
        this.series = null;
        this.beltSlots = BrawlScene.gymBelt();
        this.start(enemyId || this.s.enemyId);
    }

    startSeries() {
        this.series = { k: 0 };
        this.beltSlots = BrawlScene.gymBelt();
        this.start(BRAWL_ORDER[0]);
        this.seal('Серия: Шнырь → Гнилец → Тень, HP не восстанавливается.');
    }

    // A new kit in the hands: the fight (or the series) starts again with it.
    equip(r, l) {
        this.hands = { r, l };
        if (this.series) this.startSeries(); else this.restart();
        this.seal('В руках: ' + Brawl.kit(this.s).name + '. Бой заново.');
    }

    // G: the next kit of BRAWL_KIT_CYCLE.
    cycleKit() {
        const cur = this.kitKey();
        const i = BRAWL_KIT_CYCLE.findIndex(([r, l]) => Brawl.kitKey(r, l) === cur);
        const [r, l] = BRAWL_KIT_CYCLE[(i + 1) % BRAWL_KIT_CYCLE.length];
        this.equip(r, l);
    }

    // A new choice starts with nothing marked (#54).
    clearOrder() {
        this.order = { stance: '', atk: [], block: [], use: '' };
        this.useSlot = -1;
        this.order.stance = this.stanceNow().id;
    }

    // The stance the marked zones make (with nothing that fits — the kit's first ready one).
    stanceNow() {
        const o = this.order;
        return Brawl.fit(this.s, o.use && !Brawl.isBonus(this.s, o.use) ? [] : o.atk, o.block) || Brawl.readyStance(this.s, '');
    }

    // Sitting out this exchange (after «Всем весом», or knocked off balance: Стойкость 0): no picks,
    // the turn passes by itself.
    skipping() {
        return !!(this.s && (this.s.hero.skip > 0 || this.s.hero.broken));
    }

    // PT 2026-11-20: the enemy's Стойкость broke: no zones, only «Добить».
    finishing() {
        return !!(this.s && this.s.phase === 'choose' && this.s.foe.broken);
    }

    // What a belt item heals in this fight: D&D — its dice (a draught a bonus action), else its HP.
    // 2026-11-22: half the hit points, at once or over three exchanges; the blows stay
    healText(it) {
        if (!it) return '';
        if (it.effect && typeof Goods !== 'undefined') return Goods.effectWhat(it.id);
        const n = it.healTurns || 1;
        return '+' + (it.healPct || 50) + '% хитов' + (n > 1 ? ' за ' + n + (n > 4 ? ' разменов' : ' размена') : ' сразу') + ', удары остаются'
            + (n > 1 ? (it.torn ? '; удар врага сорвёт остаток' : '; удар врага собьёт один глоток') : '');
    }

    // What a blow did to the remedies at work (2026-11-25), for the log.
    spilledText(list) {
        return (list || []).map(x => (x.torn ? 'удар сорвал бинт' : 'удар сбил глоток настоя') + ' (' + x.lost + ' хитов пропало)').join(', ');
    }

    // A roll of the D&D rules in the log: the d20 (both under advantage or disadvantage), + bonus = total
    // against the armor class.
    rollText(r) {
        if (!r) return '';
        const two = r.nats && r.nats.length > 1 ? '(' + r.nats.join(' и ') + (r.adv > 0 ? ', преимущество) ' : ', помеха) ') : '';
        return two + r.nat + '+' + (r.total - r.nat) + '=' + r.total + ' против КД ' + r.ac;
    }

    // The initiative of this exchange in words (the roll itself stays hidden).
    initLine(who) {
        return who === 'hero' ? 'Инициатива ваша: бьёте первым' : who === 'foe' ? 'Инициатива у врага: его удар первый' : 'Инициатива равная: удары разом';
    }

    // A new choice: the enemy's order is fixed already (Brawl.plan), its pose and tell show.
    openWindow() {
        const s = this.s, v = Brawl.visible(s), now = performance.now();
        this.mode = 'window';
        this.finPlaying = false;
        this.disp = null;
        this.clearOrder();               // nothing marked; the belt is never repeated by itself (BB-01 §5.3)
        this.opened = now;
        this.windowLen = Math.max(0, Math.min(10, Brawl.params().windowSec));
        this.deadline = this.windowLen ? now + this.windowLen * 1000 : 0;
        if ((this.panel || this.inv) && this.deadline) this.pausedAt = now;   // a window opened under the panel waits
        this.lastTick = Math.ceil(this.windowLen);
        if (this.view.figure) this.view.figure.setPose(v.pose || BRAWL_ENEMIES[s.enemyId].pose, 0.3);
        if (v.act === 'windup') this.seal(BRAWL_SEAL_LINES.windup);
        else if (v.act === 'swing') this.seal('');
        for (const z of BRAWL_ZONES) { this.show('bA' + BRAWL_ZONE_ID[z] + 'Foe', false); this.show('bD' + BRAWL_ZONE_ID[z] + 'Foe', false); }
        this.view.showGuard('', 0);
        this.autoAt = this.skipping() ? this.clock + BRAWL_SKIP_SEC : 0;
        if (this.finishing()) this.seal(BRAWL_SEAL_LINES.brokenFoe);
        else if (s.hero.broken) this.seal(BRAWL_SEAL_LINES.brokenHero);
        else if (this.autoAt) this.seal('Пропуск хода: отдышка после «Всем весом» — размен пройдёт сам.');
        this.refresh();
    }

    can() {
        return this.mode === 'window' && !this.panel && !this.inv && this.s && this.s.phase === 'choose';
    }

    // A zone clicked (side 'atk' — strike, 'block' — cover): marked — taken off, new — marked; what
    // no stance holds together gives way (Brawl.toggle), the stance follows the zones. A blow
    // cancels the belt.
    pickZone(side, zone) {
        if (!this.can() || this.skipping()) return;
        const s = this.s, o = this.order, atkSide = side === 'atk', bonus = Brawl.isBonus(s, o.use);
        const from = atkSide && o.use && !bonus ? { atk: [], block: o.block } : o;
        const next = Brawl.toggle(s, from, side, zone);
        const was = atkSide ? from.atk : from.block, now = atkSide ? next.atk : next.block;
        if (!was.includes(zone) && !now.includes(zone)) { this.seal('С этим в руках ' + (atkSide ? 'не бьют' : 'не закрываются') + '.'); return; }
        // A resting stance would have held one more: the oldest gave way instead — say why.
        if (!was.includes(zone) && now.length <= was.length) {
            const rest = Brawl.kit(s).stances.find(x => !Brawl.ready(s, x.id) && (atkSide ? x.a : x.b) > was.length);
            if (rest) this.seal('«' + rest.label + '» отдыхает: снова — через ход.');
        }
        if (atkSide && !bonus) o.use = '';
        o.atk = next.atk;
        o.block = next.block;
        o.stance = this.stanceNow().id;
        this.view.sound('select');
        this.refresh();
    }

    // The belt slot k: this exchange the bandage (or the draught), the blows stay (2026-11-22); again — off.
    pickUse(k) {
        const id = this.beltSlots[k], it = BRAWL_ITEM_DB[id];
        if (!this.can()) return;
        if (!it) { this.seal('Слот ' + BRAWL_BELT_LETTERS[k] + ' пуст: пояс собирают в городе или в окне героя (I) вне боя.'); return; }
        const again = this.order.use === id && this.useSlot === k;
        if (!again) {
            const why = Brawl.whyNoUse(this.s, id);
            if (why) { this.seal(it.name + ': ' + why + '.'); return; }
        }
        this.order.use = again ? '' : id;
        this.useSlot = again ? -1 : k;
        if (this.order.use && !Brawl.isBonus(this.s, this.order.use)) this.order.atk = [];   // healing instead of the blows (a bonus action keeps them)
        this.order.stance = this.stanceNow().id;
        this.view.sound('select');
        this.refresh();
    }

    // «Размен»: manual — the marked order (nothing marked — not yet); a timed window ran out — null
    // (Brawl: the free defence); a skipped turn passes by itself.
    commit(manual) {
        if (this.mode !== 'window' || !this.s || this.s.phase !== 'choose') return;
        if (manual && (this.panel || this.inv)) return;
        if (this.finishing()) { this.finish(); return; }
        const s = this.s, o = this.order, skip = this.skipping();
        if (manual && !skip && !this.leaving && !o.use && !o.atk.length && !o.block.length) { this.seal('Отметьте зоны: слева — что закрыть, справа — куда бить.'); return; }
        this.autoAt = 0;
        const used = (performance.now() - this.opened) / 1000;
        if (manual && !skip) { this.times.push(used); this.stats.decisions.push(used); } else if (!manual) this.stats.timeouts++;
        this.disp = { heroHp: s.hero.hp, foeHp: s.foe.hp, heroPost: s.hero.posture, foePost: s.foe.posture };
        const plan = s.foe.plan;
        const ev = Brawl.resolve(s, manual ? { stance: o.stance, atk: o.atk.slice(), block: o.block.slice(), use: o.use } : null);
        // the item used comes off its slot (M20: one item per slot)
        // (the bandages' tick is a 'heal' of 'regen' too: it is not the slot's; 2026-11-28 a scroll or the powder is an 'item')
        const heal = ev.find(x => (x.type === 'heal' && x.item !== 'regen') || x.type === 'item');
        if (heal) {
            const k = this.useSlot >= 0 && this.beltSlots[this.useSlot] === heal.item ? this.useSlot : this.beltSlots.indexOf(heal.item);
            if (k >= 0) this.beltSlots[k] = '';
        }
        this.useSlot = -1;
        this.stats.exchanges++;
        if (this.onExchange) this.onExchange(s);
        this.mode = 'reveal';
        this.hover = '';
        this.playReveal(ev, plan);
        this.refresh();
    }

    // «Добить» (PT 2026-11-20): the enemy's Стойкость broke; the finishing blow — Brawl.finish.
    finish() {
        if (this.mode !== 'window' || !this.finishing() || this.panel || this.inv) return;
        const s = this.s;
        this.autoAt = 0;
        this.disp = { heroHp: s.hero.hp, foeHp: s.foe.hp, heroPost: s.hero.posture, foePost: s.foe.posture };
        const ev = Brawl.resolve(s, null);
        this.stats.exchanges++;
        if (this.onExchange) this.onExchange(s);
        this.mode = 'reveal';
        this.hover = '';
        this.finPlaying = true;
        this.playFinisher(ev);
        this.refresh();
    }

    // The finishing blow on screen: he kneels; your hands draw back for a long beat, the eye lunges
    // in, the blow lands with a long hit-stop, a white flash and a heavy shake; an ordinary enemy
    // falls, a master of a tier reels and gets up for the next exchange.
    playFinisher(ev) {
        const s = this.s, v = this.view, k = Brawl.params().revealSec / 1.4, x = ev.find(e => e.type === 'finisher');
        this.entries.push(this.entry(s.history[s.history.length - 1], null, false));
        this.refreshLog();
        if (v.figure) v.figure.setPose('broken', 0.2);
        v.windup('', '', 0.55 * k);
        this.later(0.45 * k, () => Sfx.voice('hero', 'attack'));
        this.later(0.6 * k, () => { v.strike('head'); v.lunge = 90; });
        this.later(0.75 * k, () => {
            v.blow('head', true);
            v.blow('body', true);
            v.impact(1, 18, '');
            const w = Sfx.weapon(s.hero.items[0] || 'fist', s.hero.items);
            Sfx.play(w);
            Sfx.play(Sfx.landing(w));
            if (!this.ffwd) this.stopT = Math.max(this.stopT, 0.28);
            if (v.figure) v.figure.hit();
            if (this.disp) { this.disp.foeHp -= x.dmg; this.disp.foePost = s.foe.posture; }
            this.flash('bFoeHit', '−' + x.dmg + ' добивание');
            this.refreshNumbers();
        });
        if (x.dead) {
            this.later(0.9 * k, () => { v.fall(0.8); v.impact(0.4, 6, ''); Sfx.voice(s.enemyId, 'death'); });
            this.later(1.6 * k, () => Sfx.play('win'));
            this.later(1.0 * k, () => this.seal(BRAWL_SEAL_LINES.finish));
            this.later(2.2 * k + 0.2, () => this.finishFight());
        } else {
            this.later(1.0 * k, () => { if (v.figure) v.figure.setPose('stagger', 0.3); this.seal(BRAWL_SEAL_LINES.finishBoss); });
            this.later(1.9 * k, () => { this.disp = null; this.openWindow(); });
        }
    }

    // The developer's window and the gym (B): the enemy's Стойкость to zero now.
    devBreak() {
        const s = this.s;
        if (!this.active || !s || s.phase !== 'choose' || this.mode !== 'window' || s.foe.broken) return false;
        s.foe.posture = 0;
        s.foe.broken = true;
        Brawl.plan(s);
        this.openWindow();
        return true;
    }

    // The exchange on screen (M23, PT-18): both orders open at once on the zone columns, then the
    // WIND-UP — your striking hand draws back, he draws back for his blow — then HIS blows: into your
    // guard (the covering hand takes it, sparks, a clang) or past it (the hand lunges too late, the
    // eye shakes, the red edge), then YOURS: into his guard (sparks on him, your hand bounces back)
    // or home (he reels, flashes); the log gets its lines, then the next choice.
    playReveal(ev, plan) {
        const s = this.s, v = this.view, p = Brawl.params(), k = p.revealSec / 1.4;
        const W = (typeof BRAWL_WINDUP_SEC !== 'undefined' ? BRAWL_WINDUP_SEC : 0.45) * k;
        const last = s.history[s.history.length - 1];
        const heroEv = ev.filter(x => x.type === 'heroStrike'), foeEv = ev.filter(x => x.type === 'foeStrike');
        const timeout = ev.find(x => x.type === 'timeout');
        const bonus = last.hero.all ? ' ×' + this.num(Brawl.stance(s, last.hero.stance).all) : '';
        // His order revealed beside yours: brass — what he covered, red — where he struck.
        if (last.foe.block) this.show('bA' + BRAWL_ZONE_ID[last.foe.block] + 'Foe', true);
        for (const z of last.foe.atk) this.show('bD' + BRAWL_ZONE_ID[z] + 'Foe', true);
        this.entries.push(this.entry(last, plan, !!timeout));
        this.refreshLog();
        if (timeout) this.seal(timeout.n >= 2 ? BRAWL_SEAL_LINES.timeout2 : BRAWL_SEAL_LINES.timeout);
        if (ev.some(x => x.type === 'skip')) this.seal('Пропуск хода: отдышались после удара всем весом.');
        // 2026-11-28 the townsfolk's goods at work (Goods.js): the powder, the scrolls, Карма's sbiten
        const used = ev.find(x => x.type === 'item');
        if (used) this.later(0.1 * k, () => {
            Sfx.play(used.effect === 'fire' ? 'fire' : used.effect === 'blind' ? 'poison' : 'page');
            this.seal(used.effect === 'blind' ? 'Порошок в лицо: ' + (BRAWL_ENEMIES[this.s.enemyId] || { name: 'враг' }).name + ' бьёт наугад ещё ' + used.n + ' размена.'
                : used.effect === 'ward' ? 'Свиток крепости прочитан: КД +' + used.n + ' до конца боя.'
                    : 'Свиток жара: огонь, -' + used.dmg + ' HP врагу.');
            if (used.dmg) { if (this.disp) this.disp.foeHp -= used.dmg; this.refreshNumbers(); }
        });
        if (ev.some(x => x.type === 'warded')) this.later(0.6 * k, () => this.seal('Удар мог открыть рану, но сбитень Кармы держит: рана не открылась.'));
        const wd = ev.find(x => x.type === 'wound');
        if (wd) this.later(0.6 * k, () => { const W = Brawl.WOUNDS[wd.zone]; this.seal('Тяжёлый удар оставил рану: ' + W.name + ', ' + W.what + '. Сама не заживёт, шьёт Веда.'); });
        const heal = ev.find(x => x.type === 'heal');
        if (heal) {
            this.later(0.12 * k, () => {
                Sfx.play(heal.item === 'bandage' ? 'bandage' : 'potion');
                Sfx.play('heal');
                if (this.disp) this.disp.heroHp += heal.hp;
                this.flash('bHeroHeal', '+' + heal.hp);
                this.refreshNumbers();
            });
        }
        else if (s.hero.skip > 0) this.seal('Ударили всем весом: следующий размен пропускаете — он пройдёт сам.');
        // The wind-up: nothing lands yet — both sides draw back (his first blow sets his pose).
        v.windup(plan.strikes.length ? plan.strikes[0].zone : '', plan.act, W);
        // PT 2026-11-20: who strikes first is the initiative's — his blows first (or at once), or yours.
        const heroFirst = last.init === 'hero' && heroEv.length > 0;
        const heroLead = heroFirst ? 0.14 * heroEv.length + 0.16 : 0;
        // His blows: each swing starts from the wind-up and lands a beat later.
        let taken = 0;
        const foeAt = (i) => W + (heroLead + 0.12 + 0.2 * i) * k;
        plan.strikes.forEach((st, i) => this.later(Math.max(0, foeAt(i) - 0.18 * k), () => v.attack(st.zone, plan.act)));
        foeEv.forEach((x, i) => {
            this.later(foeAt(i), () => {
                taken += x.dmg;
                if (x.miss) { Sfx.play('miss'); this.flash('bHeroHit', taken ? '−' + taken : 'мимо'); this.refreshNumbers(); return; }   // D&D: the blow missed
                this.foeContact(x);
                if (x.blocked) v.guarded(x.zone);
                else v.missedGuard(x.zone);
                this.hitStop(!x.blocked && !!x.heavy);
                if (this.disp) this.disp.foePost -= x.cost || 0;
                if (x.blocked && !x.dmg) v.impact(0.08, 3, '');
                else {
                    v.impact(x.blocked ? 0.25 : x.heavy ? 0.7 : 0.55, x.blocked ? 4 : x.heavy ? 12 : 8, '');
                    if (this.disp) this.disp.heroHp -= x.dmg;
                    this.hurtT = x.blocked ? 0.16 : 0.28;
                    this.show('bHurt', true);
                }
                this.flash('bHeroHit', taken ? '−' + taken : 'блок');
                this.refreshNumbers();
            });
        });
        // Then yours, one after another: the swing, then the blow lands; the number over him adds up.
        let dealt = 0, crit = false;
        const heroAt = (i) => W + (heroFirst ? 0.12 + 0.14 * i : 0.12 + 0.2 * foeEv.length + (foeEv.length ? 0.14 : 0) + 0.14 * i) * k;
        heroEv.forEach((x, i) => {
            this.later(Math.max(0, heroAt(i) - 0.1 * k), () => v.strike(x.zone));
            this.later(heroAt(i), () => {
                if (x.miss) {                               // D&D: the blow missed — he sways from it
                    v.blow(x.zone, false);
                    if (v.figure) v.figure.jolt();
                    Sfx.play('miss');
                    if (!dealt) this.flash('bFoeHit', 'мимо');
                    return;
                }
                v.blow(x.zone, !x.blocked);
                this.hitStop(!!x.crit);
                dealt += x.dmg;
                crit = crit || x.crit;
                if (x.blocked) {
                    v.parried(x.zone);
                    if (v.figure) { if (x.dmg) v.figure.hit(); else v.figure.jolt(); }
                    v.showGuard(x.zone, 0.9 * k + 0.3);
                    v.impact(x.dmg ? 0.25 : 0.1, 3, '');
                } else {
                    if (v.figure) v.figure.hit();
                    v.impact(x.crit ? 0.5 : 0.3, x.crit ? 6 : 3, '');
                }
                this.heroContact(x);
                if (this.disp) { this.disp.foeHp -= x.dmg; this.disp.heroPost -= x.cost || 0; }
                this.flash('bFoeHit', dealt ? '−' + dealt + (crit ? ' крит!' : '') + (x.bonus ? bonus : '') : 'в блок');
                this.refreshNumbers();
            });
        });
        const lastHit = Math.max(W, foeEv.length ? foeAt(foeEv.length - 1) : 0, heroEv.length ? heroAt(heroEv.length - 1) : 0);
        this.later(lastHit + 0.3 * k, () => {
            for (const x of ev) {
                if (x.type === 'caught') this.seal(BRAWL_SEAL_LINES.caught);
                if (x.type === 'backing') this.seal(BRAWL_SEAL_LINES.flee);
                // D&D conditions gained (PT 2026-11-20)
                if (x.type === 'gain') this.seal(x.who === 'foe' ? BRAWL_SEAL_LINES.proneFoe : x.cond === 'poisoned' ? BRAWL_SEAL_LINES.poisoned : x.cond === 'restrained' ? BRAWL_SEAL_LINES.restrained : BRAWL_SEAL_LINES.proneHero);
                if (x.type === 'gain' && x.who === 'foe' && x.cond === 'prone' && v.figure) v.figure.setPose('broken', 0.3);
                if (x.type === 'gain') Sfx.play(x.cond === 'poisoned' ? 'poison' : x.cond === 'prone' ? 'thud' : 'chain');
                // Стойкость at zero (PT 2026-11-20): he drops to his knees, or your eye reels
                if (x.type === 'broken' && x.who === 'foe') { if (v.figure) v.figure.setPose('broken', 0.35); v.impact(0.3, 5, 'thud'); Sfx.voice(s.enemyId, 'hurt'); this.seal(BRAWL_SEAL_LINES.brokenFoe); }
                if (x.type === 'broken' && x.who === 'hero') { v.impact(0.5, 12, 'thud'); Sfx.voice('hero', 'hurt'); this.seal(BRAWL_SEAL_LINES.brokenHero); }
            }
            this.disp = null;
            this.refreshNumbers();
        });
        const end = ev.find(x => x.type === 'end');
        if (end) {
            if (end.phase === 'won' || (end.phase === 'lost' && end.mutual)) this.later(lastHit + 0.4 * k, () => { v.fall(0.5); Sfx.voice(s.enemyId, 'death'); });
            if (end.phase === 'won') this.later(lastHit + 1.0 * k, () => Sfx.play('win'));
            if (end.phase === 'lost') this.later(lastHit + 0.35 * k, () => { v.impact(1, 14, ''); Sfx.voice('hero', 'death'); Sfx.play('death'); });
            if (end.phase === 'fled') this.later(lastHit + 0.4 * k, () => { if (v.figure) v.figure.setPose('stagger', 0.3); });
            this.later(lastHit + 1.2 * k + 0.2, () => this.finishFight());
        } else this.later(Math.max(W + p.revealSec, lastHit + 0.7 * k), () => (this.leaving ? this.endEmbedded('retreated') : this.openWindow()));
    }

    // PT 2026-11-21 a blow's sound: his weapon on your guard or on you (a cry when it hurts), yours on
    // his guard or on him; the Drowned and Ренье splash.
    foeContact(x) {
        const s = this.s, w = Sfx.foeWeapon(s), e = SOUND_ENEMY[s.enemyId];
        Sfx.play(w === 'meat' ? 'punch' : w);
        if (e && e.extra) Sfx.play(e.extra, { volume: 0.7 });
        if (x.heavy) Sfx.voice(s.enemyId, 'attack', { volume: 0.7 });
        if (x.blocked) Sfx.play(Sfx.guard(s.hero.items), { volume: x.dmg ? 0.7 : 1 });
        if (x.blocked && !x.dmg) return;
        Sfx.play(Sfx.landing(w), { volume: x.blocked ? 0.5 : 1 });
        if (!x.blocked && x.dmg >= 3 && Math.random() < 0.7) Sfx.voice('hero', 'hurt', { volume: 0.7 });
    }

    heroContact(x) {
        const s = this.s, w = Sfx.weapon(x.w, s.hero.items);
        Sfx.play(w);
        if (x.blocked) Sfx.play(Sfx.foeGuard(s), { volume: x.dmg ? 0.6 : 1 });
        if (x.blocked && !x.dmg) return;
        Sfx.play(Sfx.landing(w), { volume: x.blocked ? 0.5 : 1 });
        if (!x.blocked && (x.crit || Math.random() < 0.45)) Sfx.voice(s.enemyId, 'hurt', { volume: 0.75 });
    }

    // The log's lines for one exchange: each of your blows (−N, a crit, into his guard, cut through)
    // and what you covered, then the same for him; long lines wrap.
    entry(x, plan, timeout) {
        const e = BRAWL_ENEMIES[this.s.enemyId], h = x.hero;
        if (x.finisher) return this.wrap(x.round + '. Добивание: ' + (this.s.foe.hp > 0 ? '−' + h.dmg + ' HP, хозяин яруса поднимается' : 'бой окончен'), BRAWL_LOG_WIDTH);
        if (x.dnd) return this.entryDnd(x, plan, timeout);
        const all = h.all ? ' ×' + this.num(Brawl.stance(this.s, h.stance).all) : '';
        const init = x.init === 'hero' ? 'Инициатива ваша.' : x.init === 'foe' ? 'Инициатива у врага.' : 'Удары разом.';
        let hero = x.round + '. ' + init + ' Вы: ';
        if (h.reeling) hero += 'шатает, не били';
        else if (h.stopped) hero += 'не успели ударить';
        else if (h.skip) hero += 'пропуск хода — не били';
        else if (h.use) hero += (BRAWL_ITEM_DB[h.use] ? BRAWL_ITEM_DB[h.use].name.toLowerCase() : h.use) + ' +' + h.healed + ' HP — не били';
        else if (!h.blows.length) hero += timeout ? 'время вышло — не били' : 'не били';
        else hero += h.blows.map(b => BRAWL_ZONE_TO[b.zone] + (b.blocked ? ' — в его блок' + (b.dmg ? ', сквозь −' + b.dmg : '')
            : ' −' + b.dmg + (b.crit ? ' крит' : '') + (b.bonus ? all : '')) + (b.cut ? ' (вполсилы)' : '')).join(', ');
        if (h.spilled && h.spilled.length) hero += ', ' + this.spilledText(h.spilled);
        if (h.cost) hero += ', Стойкость −' + h.cost;
        if (x.foe.caught) hero += ', подрезали — не уйдёт';
        hero += ' · ' + (h.block.length ? 'закрыли ' + this.zoneList(h.block, BRAWL_ZONE_COVER) : 'без блока');
        const blows = x.foe.blows.map(b => BRAWL_ZONE_TO[b.zone] + (b.blocked ? ' — в ваш блок' + (b.dmg ? ', прошло −' + b.dmg : '') : ' −' + b.dmg) + (b.cut ? ' (вполсилы)' : ''));
        if (!blows.length) blows.push(x.foe.stopped ? 'не успел ударить' : plan.act === 'windup' ? 'не бил — замах ' + (plan.half === 'high' ? 'вверх' : 'вниз') : plan.act === 'back' ? 'не бил — пятится к выходу' : 'не бил');
        if (x.foe.cost) blows.push('Стойкость −' + x.foe.cost);
        const foe = '     ' + e.short + ': ' + blows.join(', ') + ' · ' + (x.foe.block ? 'закрыл ' + BRAWL_ZONE_COVER[x.foe.block] : 'не закрывался');
        return [...this.wrap(hero, BRAWL_LOG_WIDTH), ...this.wrap(foe, BRAWL_LOG_WIDTH)];
    }

    // The log under the D&D rules (PT 2026-11-20): each blow with its roll against the armor class and
    // what came of it (a miss, the guard, a parry, the damage, a crit), the conditions gained.
    entryDnd(x, plan, timeout) {
        const e = BRAWL_ENEMIES[this.s.enemyId], h = x.hero, f = x.foe;
        const init = x.init === 'hero' ? 'Инициатива ваша.' : x.init === 'foe' ? 'Инициатива у врага.' : 'Удары разом.';
        const out = (b) => (b.miss ? 'мимо' : b.parried ? 'парировали' : b.blocked ? 'в блок' : '−' + b.dmg + (b.crit ? ' крит' : '') + (b.through ? ' сквозь доспех' : '')) + (b.opp ? ' (вдогонку)' : '');
        const gained = (who) => (x.gains || []).filter(g => g.who === who).map(g => BRAWL_COND_NAMES[g.cond] + (g.save ? ' (спасбросок ' + g.save.total + ' против ' + g.save.dc + ')' : ''));
        let hero = x.round + '. ' + init + ' Вы: ';
        const heal = [h.regen ? 'снадобье +' + h.regen + ' хитов' : '', h.use ? (BRAWL_ITEM_DB[h.use] ? BRAWL_ITEM_DB[h.use].name.toLowerCase() : h.use) + (BRAWL_ITEM_DB[h.use] && BRAWL_ITEM_DB[h.use].effect ? '' : ' +' + h.healed + ' хитов') : ''].filter(Boolean).join(', ');
        if (h.reeling) hero += 'шатает, не били';
        else if (h.stopped) hero += 'не успели ударить';
        else if (h.skip) hero += 'пропуск хода, не били';
        else if (!h.blows.length) hero += (heal ? heal + ', не били' : timeout ? 'время вышло, не били' : 'не били');
        else hero += (heal ? heal + '; ' : '') + h.blows.map(b => BRAWL_ZONE_TO[b.zone] + ' ' + this.rollText(b.roll) + ': ' + out(b)).join('; ');
        if (h.spilled && h.spilled.length) hero += '; ' + this.spilledText(h.spilled);
        const gf = gained('foe');
        if (gf.length) hero += '; враг ' + gf.join(', ');
        if (x.foe.caught) hero += '; подрезали, не уйдёт';
        // 2026-11-22: where each side put its guard, as before the D&D rules
        hero += '. ' + (h.block && h.block.length ? 'Закрыли ' + this.zoneList(h.block, BRAWL_ZONE_COVER) : 'Без блока');
        const blows = f.blows.map(b => BRAWL_ZONE_TO[b.zone] + ' ' + this.rollText(b.roll) + ': ' + out(b));
        if (!blows.length) blows.push(f.stopped ? 'не успел ударить' : plan && plan.act === 'windup' ? 'не бил, замах ' + (plan.half === 'high' ? 'вверх' : 'вниз') : plan && plan.act === 'back' ? 'не бил, пятится к выходу' : 'не бил');
        const gh = gained('hero');
        let foe = '     ' + e.short + ': ' + blows.join('; ');
        if (gh.length) foe += '; вы ' + gh.join(', ');
        foe += '. ' + (f.block ? 'Закрыл ' + BRAWL_ZONE_COVER[f.block] : 'Не закрывался');
        return [...this.wrap(hero, BRAWL_LOG_WIDTH), ...this.wrap(foe, BRAWL_LOG_WIDTH)];
    }

    // The log panel: the newest lines at the bottom, the last exchange bright (bLogB*), older dim.
    refreshLog() {
        /** @type {{ text: string, bright: boolean }[]} */
        const lines = [];
        this.entries.forEach((x, i) => { for (const text of x) lines.push({ text, bright: i === this.entries.length - 1 }); });
        const tail = lines.slice(-BRAWL_LOG_LINES);
        while (tail.length < BRAWL_LOG_LINES) tail.unshift({ text: '', bright: false });
        tail.forEach((x, i) => {
            this.text('bLog' + (i + 1), x.bright ? '' : x.text);
            this.text('bLogB' + (i + 1), x.bright ? x.text : '');
            this.show('bLog' + (i + 1), !x.bright);
            this.show('bLogB' + (i + 1), x.bright);
        });
    }

    // A click or a key while the exchange plays: play the rest at once.
    skip() {
        if (this.mode !== 'reveal' || !this.timeline.length) return;
        let guard = 0;
        this.ffwd = true;
        this.stopT = 0;
        while (this.timeline.length && guard++ < 50) {
            const due = this.timeline;
            this.timeline = [];
            for (const k of due) k.fn();
        }
        this.ffwd = false;
    }

    finishFight() {
        this.finPlaying = false;
        if (this.embedded) { this.stats.fights++; this.endEmbedded(this.s.phase); return; }
        const s = this.s, h = s.hero, st = this.stats;
        this.mode = 'result';
        this.timeline = [];
        this.view.aim([]);
        st.fights++;
        st.taken += s.taken;
        if (s.phase === 'won') { st.won++; if (s.taken === 0) st.clean++; }
        if (s.phase === 'lost') st.lost++;
        if (s.phase === 'fled') st.fled++;
        if (s.phase === 'retreated') st.retreats++;
        const clean = s.phase === 'won' && s.taken === 0;
        const title = s.phase === 'won' ? (clean ? 'Победа · Чисто' : 'Победа') : s.phase === 'lost' ? (s.mutual ? 'Взаимный нокаут' : 'Гибель')
            : s.phase === 'fled' ? 'Тень вырвалась с мешком' : s.limit ? 'Отход: 24 размена' : 'Отход';
        this.text('bResultTitle', title);
        this.text('bResultText', 'Разменов: ' + s.history.length + ' · получено урона ' + s.taken + ' · нанесено ' + s.dealt + ' · HP ' + h.hp + ' / ' + h.hpMax);
        const t = this.times;
        this.text('bResultText2', 'В руках: ' + Brawl.kit(s).name + (t.length ? ' · решали в среднем ' + this.sec(t.reduce((a, b) => a + b, 0) / t.length) + ' с, дольше всего ' + this.sec(Math.max(...t)) + ' с' : ''));
        this.text('bResultSeal', 'Печать: ' + (s.phase === 'won' ? (clean ? BRAWL_SEAL_LINES.clean : BRAWL_SEAL_LINES.win)
            : s.phase === 'lost' ? (s.mutual ? BRAWL_SEAL_LINES.mutual : BRAWL_SEAL_LINES.death)
            : s.phase === 'fled' ? BRAWL_SEAL_LINES.fled : s.limit ? BRAWL_SEAL_LINES.limit : BRAWL_SEAL_LINES.retreat));
        const nextId = BRAWL_ORDER[(BRAWL_ORDER.indexOf(s.enemyId) + 1) % BRAWL_ORDER.length];
        const inSeries = this.series && s.phase === 'won' && this.series.k < BRAWL_ORDER.length - 1;
        this.text('bResultA', inSeries ? 'Дальше: ' + BRAWL_ENEMIES[BRAWL_ORDER[this.series.k + 1]].name : 'Ещё бой');
        this.text('bResultB', this.series ? 'Серия заново' : 'Дальше: ' + BRAWL_ENEMIES[nextId].name);
        this.seal('');
        this.show('bResultDim', true);
        this.refresh();
    }

    onResultA() {
        const s = this.s;
        if (this.series && s.phase === 'won' && this.series.k < BRAWL_ORDER.length - 1) {
            this.series.k++;
            this.start(BRAWL_ORDER[this.series.k], { hp: s.hero.hp, belt: s.hero.belt });
            this.seal('Серия: ' + (this.series.k + 1) + ' из ' + BRAWL_ORDER.length + ', без отдыха.');
            return;
        }
        if (this.series) { this.startSeries(); return; }
        this.restart();
    }

    onResultB() {
        if (this.series) { this.startSeries(); return; }
        this.restart(BRAWL_ORDER[(BRAWL_ORDER.indexOf(this.s.enemyId) + 1) % BRAWL_ORDER.length]);
    }

    // --- The inventory (I) ----------------------------------------------------------------

    toggleInv() {
        if (this.inv) this.closeInv(); else this.openInv();
    }

    openInv() {
        if (this.embedded && !this.active) return;
        if (this.mode === 'reveal') this.skip();
        if (this.mode === 'window' && this.deadline && !this.panel) this.pausedAt = performance.now();
        this.inv = { hand: 'r', r: this.hands.r, l: this.hands.l };
        this.invInfo = '';
        this.hover = '';
        this.show('bInvDim', true);
        this.text('bInvHint', this.embedded ? 'Руки меняются в городе. Здесь — что можно с тем, что в руках, и сколько зон отмечать.'
            : 'Выберите руку, потом вещь. Двуручное занимает обе руки. Новое снаряжение — бой заново. Числа — в редакторе предметов (items.bat).');
        this.refreshInv();
        this.refresh();
    }

    // Closing: the same hands — the fight goes on; new ones — the fight starts again with them.
    closeInv() {
        const inv = this.inv;
        if (!inv) return;
        this.inv = null;
        this.show('bInvDim', false);
        if (this.pausedAt && !this.panel) { this.deadline += performance.now() - this.pausedAt; this.pausedAt = 0; }
        if (inv.r === this.hands.r && inv.l === this.hands.l) { this.refresh(); return; }
        this.equip(inv.r, inv.l);
    }

    invHand(hand) {
        if (!this.inv) return;
        this.inv.hand = hand;
        this.refreshInv();
    }

    // An item into the chosen hand (then the other hand is chosen). A two-handed item fills both;
    // a one-handed one pushes a two-handed item out of both; the last one of a kind moves over.
    invItem(id) {
        const inv = this.inv, it = BRAWL_ITEMS[id], two = (x) => Brawl.handsOf(x) === 2;
        if (!inv || !it) return;
        this.invInfo = id;
        if (this.embedded) { this.seal('Руки меняются в городе.'); this.refreshInv(); return; }
        if (two(id)) { inv.r = id; inv.l = id; inv.hand = 'r'; }
        else {
            const h = inv.hand, other = h === 'r' ? 'l' : 'r';
            if (two(inv[other])) inv[other] = 'fist';
            if (two(inv[h])) inv[h] = 'fist';
            if (id !== 'fist' && inv[other] === id && (it.count || 1) < 2) inv[other] = 'fist';
            inv[h] = id;
            inv.hand = other;
        }
        Sfx.play(Sfx.weapon(id) === 'stick' || id === 'shovel' ? 'equipWood' : Sfx.weapon(id) === 'thud' ? 'equipShield' : id === 'fist' ? 'item' : 'equipMetal');
        this.refreshInv();
    }

    // The item tile k: the k-th item that goes into a hand (ItemsData.js order); embedded — the owned ones.
    invTile(k) {
        return (this.embedded ? BRAWL_ITEM_ORDER.filter(id => this.owned.includes(id)) : BRAWL_ITEM_ORDER)[k] || '';
    }

    refreshInv() {
        const inv = this.inv;
        if (!inv) return;
        const name = (id) => id === 'fist' ? 'пусто (кулак)' : BRAWL_ITEMS[id] ? BRAWL_ITEMS[id].name : id;
        const two = Brawl.handsOf(inv.r) === 2;
        this.text('bInvHandR', 'ПРАВАЯ РУКА\n' + name(inv.r));
        this.text('bInvHandL', 'ЛЕВАЯ РУКА\n' + (two ? '(' + name(inv.r).toLowerCase() + ')' : name(inv.l)));
        this.show('bInvHandRSel', inv.hand === 'r');
        this.show('bInvHandLSel', inv.hand === 'l');
        for (let k = 0; k < BRAWL_INV_TILES; k++) {
            const id = this.invTile(k), it = BRAWL_ITEMS[id];
            this.show('bInvItem' + k, !!it);
            this.show('bInvItem' + k + 'Use', !!it && (inv.r === id || inv.l === id));
            if (!it) continue;
            const dnd = !!(this.s && this.s.dnd && it.dice);
            const stats = [dnd ? it.dice + (it.vers ? ' (' + it.vers + ')' : '') : 'урон ' + (it.dmg || 0)];
            if (Brawl.handsOf(id) === 2) stats.push('2 руки');
            if (it.cleave && !dnd) stats.push('сквозь ' + it.cleave + '%');
            this.text('bInvItem' + k, (id === 'fist' ? 'Пусто — кулак' : it.name + ((it.count || 1) > 1 ? '  ×' + it.count : '')) + '\n' + stats.join(' · '));
        }
        const shown = BRAWL_ITEMS[this.invInfo] || BRAWL_ITEMS[inv.r];
        const rule = shown && this.s && this.s.dnd ? Brawl.weaponRule(shown.id) : '';
        this.text('bInvDesc', shown ? this.wrap(shown.name + ': ' + (shown.desc || '') + (rule ? ' ' + rule + '.' : ''), 60, '').join('\n') : '');
        const kit = BRAWL_KITS[Brawl.kitKey(inv.r, inv.l)];
        this.text('bInvKitName', kit.name);
        this.text('bInvKitTrait', this.wrap(kit.trait || '', 56, '').join('\n'));
        for (let k = 0; k < 4; k++) {
            const x = kit.stances[k];
            this.text('bInvSt' + k, x ? x.label + ' — ' + this.zonesNote(x) + '\n      ' + this.stanceNote(x, true, this.handItems(inv.r, inv.l)) : '');
        }
    }

    // --- Words --------------------------------------------------------------------------

    sec(x) {
        return (Math.round(x * 10) / 10).toString().replace('.', ',');
    }

    num(x) {
        return String(x).replace('.', ',');
    }

    // Zones as words: «голову и ноги», «голову, руки и ноги».
    zoneList(zones, words) {
        const w = zones.map(z => words[z]);
        return w.length < 2 ? w.join('') : w.slice(0, -1).join(', ') + ' и ' + w[w.length - 1];
    }

    // A line cut into pieces of at most n characters at «, » or « · »; the rest indented (the log)
    // or not (indent '').
    wrap(line, n, indent) {
        const pad = indent == null ? '        ' : indent;
        const out = [];
        let rest = line, guard = 0;
        while (rest.length > n && guard++ < 6) {
            const a = rest.lastIndexOf(', ', n), b = rest.lastIndexOf(' · ', n);
            let cut = Math.max(a, b), sep = cut === b ? 3 : 2;
            if (cut < 12) { cut = rest.lastIndexOf(' ', n); sep = 1; }
            if (cut < 1) break;
            out.push(rest.slice(0, cut) + (sep === 2 ? ',' : sep === 3 ? ' ·' : ''));
            rest = pad + rest.slice(cut + sep);
        }
        out.push(rest);
        return out;
    }

    // A stance in a few words (Brawl.stanceNote) with the fight's items by default.
    stanceNote(st, long, items) {
        return Brawl.stanceNote(st, long, items || (this.s ? this.s.hero.items : []));
    }

    zonesNote(st) {
        return Brawl.zonesNote(st);
    }

    // What a column takes with these hands now: «1 или 2 зоны», «2 соседние», «1, 2 или 3 зоны».
    caps(side) {
        const sts = Brawl.readyStances(this.s), atk = side === 'atk';
        const vals = [...new Set(sts.map(x => (atk ? x.a : x.b)).filter(Boolean))].sort((a, b) => a - b);
        if (!vals.length) return '';
        const span = (v) => atk && sts.some(x => x.a === v && x.span);
        const list = vals.map(v => v + (span(v) ? ' соседние' : ''));
        const top = vals[vals.length - 1];
        return (list.length < 2 ? list[0] : list.slice(0, -1).join(', ') + ' или ' + list[list.length - 1])
            + (span(top) ? '' : vals.length === 1 && top === 1 ? ' зона' : ' зоны');
    }

    // Hovering a zone or a button: what it does against this enemy; a zone — what the click makes.
    describe(id) {
        const s = this.s, e = BRAWL_ENEMIES[s.enemyId], st = this.stanceNow(), z = id.slice(4);
        if (id === 'commit') return 'Размен: оба приказа откроются сразу';
        if (id === 'retreat') return 'Отступить: в этот размен не бьёте, блок — как отмечен; потом шаг назад. Враг пойдёт следом — догонит, бой продолжится; закрытая дверь его остановит';
        if (id.startsWith('use:')) {
            const it = BRAWL_ITEM_DB[this.beltSlots[Number(id.slice(4))]], why = it ? Brawl.whyNoUse(s, it.id) : '';
            const bonus = Brawl.isBonus(s, it && it.id);
            return it ? it.name + ': ' + this.healText(it) + (bonus ? ' до его удара, бить можно' : ' до его удара, вместо своего; блок как в стойке') + (why ? ' · сейчас нельзя: ' + why : '') : 'Пустой слот пояса';
        }
        if (id === 'equip') return 'Снаряжение (I): что взять в руки и какие сочетания зон с этим можно. Новое — бой заново';
        if (id.startsWith('item:')) return '';
        if (this.skipping()) return 'Пропуск хода: вы не бьёте и не закрываетесь — размен пройдёт сам';
        const atkSide = id.startsWith('atk:'), o = this.order, from = atkSide && o.use && !Brawl.isBonus(s, o.use) ? { atk: [], block: o.block } : o;
        const mine = atkSide ? from.atk : from.block;
        if (!atkSide && !Brawl.reaches(s, z) && !mine.includes(z)) return e.short + ' до ' + (z === 'head' ? 'головы' : BRAWL_ZONE_COVER[z]) + ' не достаёт — закрывать незачем';
        const next = Brawl.toggle(s, from, atkSide ? 'atk' : 'block', z), nst = Brawl.fit(s, next.atk, next.block) || st;
        if (mine.includes(z)) {
            if (atkSide && !next.atk.length && from.atk.length > 1) return 'Нажать ещё раз — снять удар по ' + from.atk.length + ' зонам';
            return 'Нажать ещё раз — снять ' + (atkSide ? 'удар ' + BRAWL_ZONE_TO[z] : 'блок: ' + BRAWL_ZONE_COVER[z]);
        }
        if (!(atkSide ? next.atk : next.block).includes(z)) return 'С этим в руках ' + (atkSide ? 'не бьют' : 'не закрываются');
        const names = (zones) => zones.map(x => BRAWL_ZONE_COVER[x]).join(', ');
        const lostAtk = from.atk.filter(x => !next.atk.includes(x)), lostBlock = from.block.filter(x => !next.block.includes(x));
        const lost = (atkSide ? lostBlock : lostAtk).length ? ' · снимет ' + (atkSide ? 'блок: ' + names(lostBlock) : 'удар: ' + names(lostAtk))
            : (atkSide ? lostAtk : lostBlock).length ? ' · вместо: ' + names(atkSide ? lostAtk : lostBlock) : '';
        let what;
        if (atkSide && s.dnd) {
            // D&D: the roll against his armor class, the damage dice
            const i = Math.max(0, next.atk.indexOf(z)), b = Brawl.blow(nst, i, s.hero.items), w = Brawl.weapon(b.w, s.hero.items), ac = Brawl.foeAc(s, z);
            const dice = w.dice + (w.mod > 0 ? '+' + w.mod : ''), pct = Brawl.zonePct(s, z, b.w);
            what = (nst.span ? 'Удар по ' + next.atk.length + ' соседним: ' + names(next.atk) + ', ' : 'Бить ' + BRAWL_ZONE_TO[z] + ': ')
                + 'd20+' + w.hit + ' против КД ' + ac + ' (закроет: ' + (ac + Brawl.params().guardAc) + '), урон ' + dice + (pct < 100 ? ', зона берёт ' + pct + '%' : '')
                + (Brawl.armorPierced(s, z, b.w) ? ', доспех булаву не держит' : '');
        } else if (!atkSide && s.dnd) {
            const g = nst.guard != null ? nst.guard : 100, ac = Brawl.heroAc(s, z);
            what = 'Закрыть ' + BRAWL_ZONE_COVER[z] + ': там ваш КД ' + (ac + Math.round(Brawl.params().guardAc * g / 100)) + ' вместо ' + ac;
        } else if (atkSide) {
            const pct = Brawl.zonePct(s, z), dmg = Brawl.strikeDmg(s, z, nst, Math.max(0, next.atk.indexOf(z)));
            what = nst.span ? 'Удар по ' + next.atk.length + ' соседним: ' + names(next.atk) + ', −' + dmg + ' в каждую, которую он не закроет'
                : 'Бить ' + BRAWL_ZONE_TO[z] + ': −' + dmg + (pct < 100 ? ' — брюхо вязкое, ' + pct + '% удара' : '') + ', если он эту зону не закроет';
        } else {
            const g = nst.guard != null ? nst.guard : 100;
            what = 'Закрыть ' + BRAWL_ZONE_COVER[z] + ': ' + (g < 100 ? 'его удар туда пройдёт на ' + (100 - g) + '%' : 'его удар туда не пройдёт');
        }
        return what + ' · «' + nst.label + '»' + lost;
    }

    // --- HUD (UILayout.js elements only) ------------------------------------------------

    bindUI() {
        const on = (id, fn) => { const e = UI.get(id); if (e) e.onClick(fn); };
        const hover = (id, key) => {
            const e = UI.get(id);
            if (!e) return;
            e.el.addEventListener('mouseenter', () => { this.hover = key; this.refreshHover(); }, { signal: this.ears.signal });
            e.el.addEventListener('mouseleave', () => { if (this.hover === key) { this.hover = ''; this.refreshHover(); } }, { signal: this.ears.signal });
        };
        for (const z of BRAWL_ZONES) {
            on('bA' + BRAWL_ZONE_ID[z], () => this.pickZone('atk', z));
            on('bD' + BRAWL_ZONE_ID[z], () => this.pickZone('block', z));
            hover('bA' + BRAWL_ZONE_ID[z], 'atk:' + z);
            hover('bD' + BRAWL_ZONE_ID[z], 'def:' + z);
        }
        on('bEquip', () => this.toggleInv());
        hover('bEquip', 'equip');
        for (let k = 0; k < BRAWL_BELT_LETTERS.length; k++) {
            on('bBelt' + k, () => this.pickUse(k));
            hover('bBelt' + k, 'use:' + k);
        }
        on('bCommit', () => this.commit(true));
        on('bFinish', () => this.finish());
        hover('bCommit', 'commit');
        on('bRetreat', () => this.retreat());
        hover('bRetreat', 'retreat');
        on('bResultA', () => this.onResultA());
        on('bResultB', () => this.onResultB());
        on('bInvHandR', () => this.invHand('r'));
        on('bInvHandL', () => this.invHand('l'));
        for (let k = 0; k < BRAWL_INV_TILES; k++) {
            on('bInvItem' + k, () => this.invItem(this.invTile(k)));
            const e = UI.get('bInvItem' + k);
            if (e) e.el.addEventListener('mouseenter', () => { if (this.inv && BRAWL_ITEMS[this.invTile(k)]) { this.invInfo = this.invTile(k); this.refreshInv(); } }, { signal: this.ears.signal });
        }
        on('bInvDone', () => this.closeInv());
    }

    text(id, value) { const e = UI.get(id); if (e) e.setText(value); }
    bar(id, value) { const e = UI.get(id); if (e) e.setValue(value); }
    show(id, on) { const e = UI.get(id); if (e) e.show(on); }
    seal(line) { this.text('bSeal', line ? 'Печать: ' + line : ''); }

    // A number over the figure or by the hero panel for a moment.
    flash(id, value) {
        this.text(id, value);
        this.show(id, true);
        if (id === 'bFoeHit') this.foeHitT = 0.9; else if (id === 'bHeroHeal') this.healT = 1.1; else this.heroHitT = 0.9;
    }

    refreshNumbers() {
        const s = this.s, h = s.hero, f = s.foe, e = BRAWL_ENEMIES[s.enemyId], q = this.disp;
        const hp = q ? Math.max(0, q.heroHp) : h.hp, foeHp = q ? Math.max(0, q.foeHp) : f.hp;
        this.text('bEnemyName', e.look === 'shade' ? 'Тень — ваш мешок' : e.name);
        this.bar('bEnemyHp', foeHp / f.hpMax);
        this.text('bEnemyHpText', 'HP ' + foeHp + ' / ' + f.hpMax);
        this.text('bEnemyAtk', 'Бьёт: ' + e.attack);
        this.text('bEnemyDef', 'Защита: ' + e.defense);
        this.bar('bHeroHp', hp / h.hpMax);
        const more = BRAWL_HEAL.left(h);
        this.text('bHeroHpText', (s.dnd ? 'Хиты ' : 'HP ') + hp + ' / ' + h.hpMax + (more ? ', лечится +' + more : ''));
        if (s.dnd) this.text('bEnemyHpText', 'Хиты ' + foeHp + ' / ' + f.hpMax);
        // D&D (PT 2026-11-20): the armor classes, the conditions in force
        const st = s.dnd ? Brawl.foeStats(s) : null, conds = (c) => Object.keys(c || {}).map(k => BRAWL_COND_NAMES[k] || k);
        // the Shade with your weapons (PT 2026-11-20)
        if (f.mirror) this.text('bEnemyAtk', 'Бьёт: ' + f.mirror.items.map(x => (x === 'fist' ? 'кулак' : BRAWL_ITEMS[x] ? BRAWL_ITEMS[x].name.toLowerCase() : x)).join(' и ') + ', как бились вы');
        this.text('bEnemyAc', st ? 'КД ' + st.ac + ', атака +' + st.atk : '');
        const acs = BRAWL_ZONES.map(z => Brawl.heroAc(s, z)), lo = Math.min(...acs), hi = Math.max(...acs), foeArmor = !!(st && st.armor && Object.values(st.armor).some(Boolean));
        this.text('bHeroAc', s.dnd ? 'КД ' + lo + (hi > lo ? '-' + hi : '') : '');
        for (const z of BRAWL_ZONES) {
            this.text('bD' + BRAWL_ZONE_ID[z] + 'Ac', s.dnd && hi > lo ? 'КД ' + Brawl.heroAc(s, z) : '');
            this.text('bA' + BRAWL_ZONE_ID[z] + 'Ac', foeArmor ? 'КД ' + Brawl.foeAc(s, z) : '');
        }
        const hc = conds(h.cond);
        this.text('bHeroTitle', 'Ключник' + (hc.length ? ': ' + hc.join(', ') : ''));
        // PT 2026-11-20 Стойкость: drains as the stopped blows land, the rest of it after the exchange
        const hp2 = Math.max(0, q && q.heroPost != null ? q.heroPost : h.posture), fp2 = Math.max(0, q && q.foePost != null ? q.foePost : f.posture);
        this.bar('bHeroPost', h.postureMax ? hp2 / h.postureMax : 1);
        this.text('bHeroPostText', h.broken ? 'Стойкость: шатает' : 'Стойкость ' + hp2 + ' / ' + h.postureMax);
        this.bar('bEnemyPost', f.postureMax ? fp2 / f.postureMax : 1);
        this.text('bEnemyPostText', f.broken ? 'Стойкость сломлена' : 'Стойкость ' + fp2 + ' / ' + f.postureMax);
    }

    refreshHover() {
        if (!this.s) return;
        const st = this.stanceNow(), o = this.order;
        const use = BRAWL_ITEM_DB[o.use], g = st.guard != null ? st.guard : 100;
        const idle = this.mode !== 'window' || this.inv ? '' : this.finishing() ? (BRAWL_ENEMIES[this.s.enemyId].boss ? 'Хозяин яруса на коленях: добивание снимет ' + Brawl.params().finishBossPct + '% его HP' : 'Враг на коленях и открыт: один удар решит дело')
            : this.s.hero.broken ? 'Вас шатает: этот размен пройдёт сам' : this.skipping() ? 'Пропуск хода — размен пройдёт сам'
            : use && Brawl.isBonus(this.s, use.id) ? use.name + ': ' + this.healText(use) + '; бить и закрываться как в стойке'
            : use ? use.name + ': ' + this.healText(use) + ', своего удара нет; ' + (st.b ? 'закрыть можно ' + st.b + (g < 100 ? ', блок ' + g + '%' : '') : 'без блока')
            : !o.atk.length && !o.block.length ? 'Нажмите зоны: слева — что закрыть, справа — куда бить; снова нажать — снять. Сочетания — в снаряжении (I)'
            : st.label + ': ' + this.stanceNote(st, true);
        // two lines at most: the line between the belt and the log (PT 2026-11-20: the D&D words are longer)
        this.text('bHover', this.wrap(this.mode === 'window' && this.hover && !this.inv ? this.describe(this.hover) : idle, 66, '').slice(0, 2).join('\n'));
    }

    refresh() {
        const s = this.s, live = this.mode === 'window' && s.phase === 'choose';
        this.refreshNumbers();
        this.refreshLog();
        // What his body shows: frozen while an exchange plays — the next order is already fixed,
        // its tell belongs to the next choice.
        if (this.mode === 'window') {
            const v = Brawl.visible(s), f = s.foe;
            this.text('bRound', 'РАЗМЕН ' + s.round + ' · ЧТО ВИДНО');
            this.text('bTell', v.broken ? 'На коленях, без защиты' : BRAWL_ENEMIES[s.enemyId].poses[v.pose] || '');
            this.text('bTell2', live ? v.tell : '');
            const fc = Object.keys(f.cond || {}).map(k => BRAWL_COND_NAMES[k] || k);
            this.text('bEnemyState', v.broken ? 'Стойкость сломлена: добейте!' : fc.length ? 'Враг ' + fc.join(', ') : v.act === 'back' ? 'Пятится к выходу: ' + (f.flee === 1 ? 'уйдёт после этого размена' : 'уйдёт через ' + f.flee + ' размена') + ' — по ногам!'
                : f.caught ? 'Подрезан — уже не уйдёт' : v.act === 'windup' ? 'Замах ' + (v.half === 'high' ? 'вверх' : 'вниз') : v.act === 'swing' ? 'Размах!' : '');
            // PT 2026-11-20: whose blow comes first this exchange (the roll itself is never shown)
            this.text('bInit', live && !v.broken ? this.initLine(v.init) : '');
        }
        // The order: the stance, the selection frames and the rings on the figure. While an
        // exchange plays they show what was really done (a timeout covers the body without a blow).
        const last = s.history[s.history.length - 1], played = this.mode !== 'window' && last;
        const skip = live && this.skipping(), reel = skip && s.hero.broken, fin = live && this.finishing(), finUI = fin || this.finPlaying;
        const useIt = live && !skip ? BRAWL_ITEM_DB[this.order.use] : null, bonus = !!useIt && Brawl.isBonus(s, useIt.id);
        const o = played ? { stance: last.hero.stance, atk: last.hero.atk, block: last.hero.block } : skip ? { stance: this.order.stance, atk: [], block: [] }
            : useIt && !bonus ? { stance: this.order.stance, atk: [], block: this.order.block } : this.order;
        const kit = Brawl.kit(s), st = played ? Brawl.stance(s, o.stance) : this.stanceNow();
        this.text('bKitName', s.hero.items.every(x => x === 'fist') ? kit.name : s.hero.items.map(x => (x === 'fist' ? 'пусто' : BRAWL_ITEMS[x] ? BRAWL_ITEMS[x].name : x)).join(' + '));
        const capA = this.caps('atk'), capB = this.caps('block');
        this.text('bAHead', reel ? 'БИТЬ: вас шатает' : skip ? 'БИТЬ — пропуск хода' : useIt && !bonus ? 'БИТЬ — нет, лечитесь' : 'БИТЬ — ' + (capA || 'нечем'));
        this.text('bDHead', reel ? 'ЗАКРЫТЬ: вас шатает' : skip ? 'ЗАКРЫТЬ — пропуск хода' : 'ЗАКРЫТЬ — ' + (capB || 'нечем'));
        for (const z of BRAWL_ZONES) {
            const Z = BRAWL_ZONE_ID[z], reach = Brawl.reaches(s, z);
            this.show('bA' + Z + 'Sel', o.atk.includes(z));
            this.show('bD' + Z + 'Sel', o.block.includes(z));
            this.text('bD' + Z, reach ? BRAWL_ZONE_NAMES[z] : BRAWL_ZONE_NAMES[z] + ' — не достанет');
        }
        if (this.mode !== 'result') this.view.aim(live ? o.atk : this.mode === 'reveal' ? this.view.aimZones : []);
        this.view.order(this.mode === 'result' ? [] : o.atk, this.mode === 'result' ? [] : o.block);
        const names = (zones) => zones.map(z => BRAWL_ZONE_NAMES[z].toLowerCase()).join(', ');
        // Slots the stance still has free: «свободно: блок», «свободно: 1 удар».
        const freeA = st.a - o.atk.length, freeB = st.b - o.block.length, free = [];
        if ((!useIt || bonus) && freeA > 0) free.push(freeA + (freeA === 1 ? ' удар' : ' удара'));
        if (freeB > 0) free.push(freeB === 1 ? 'блок' : freeB + ' блока');
        this.text('bOrder', this.wrap(reel ? 'Стойкость на нуле: этот размен вы не бьёте и не закрываетесь'
            : skip ? 'Пропуск хода после «Всем весом»: не бьёте и не закрываетесь — размен пройдёт сам'
            : useIt && bonus ? useIt.name + ': ' + this.healText(useIt) + ' · ' + (o.atk.length ? 'бьёте: ' + names(o.atk) : 'не бьёте') + ' · ' + (o.block.length ? 'закрываете: ' + names(o.block) : 'без блока') + (free.length ? ' · свободно: ' + free.join(' и ') : '')
            : useIt ? useIt.name + ': ' + this.healText(useIt) + ' · ' + (o.block.length ? 'закрываете: ' + names(o.block) : 'без блока') + (free.length ? ' · свободно: ' + free.join(' и ') : '')
            : !live ? ''
            : !o.atk.length && !o.block.length ? 'Ничего не отмечено — нажмите зоны'
            : '«' + st.label + '» · ' + (o.atk.length ? 'бьёте: ' + names(o.atk) : 'не бьёте') + ' · ' + (o.block.length ? 'закрываете: ' + names(o.block) : 'без блока') + (free.length ? ' · свободно: ' + free.join(' и ') : ''), 58, '').slice(0, 2).join('\n'));
        // PT 2026-11-20: a broken enemy — no zones and no belt, only «Добить»
        this.show('bChoose', this.mode !== 'result' && !finUI);
        this.show('bFinish', fin);
        this.show('bFinishHint', fin);
        // The belt: one item per slot (M20), the one chosen for this exchange.
        for (let k = 0; k < BRAWL_BELT_LETTERS.length; k++) {
            const id = this.beltSlots[k], it = BRAWL_ITEM_DB[id];
            this.show('bBelt' + k, this.mode !== 'result' && !finUI);
            this.show('bBelt' + k + 'Sel', !!it && live && this.order.use === id && this.useSlot === k);
            const short = it && it.short ? it.short[0].toUpperCase() + it.short.slice(1) : it ? it.name : '';
            this.text('bBelt' + k, BRAWL_BELT_LETTERS[k] + ' · ' + (it ? short + '\n' + (it.effect && typeof Goods !== 'undefined' ? Goods.label(id) : BRAWL_HEAL.label(id)) : 'пусто'));
        }
        this.show('bCommit', live);
        this.show('bRetreat', live && this.embedded && !skip);
        this.show('bTimer', live && this.deadline > 0);
        if (!live || !this.deadline) { this.show('bTimerRed', false); this.text('bCommit', reel ? 'ВАС ШАТАЕТ...' : skip ? 'ПРОПУСК ХОДА…' : 'РАЗМЕН · Пробел'); }
        this.refreshHover();
        this.publish();
    }

    publish() {
        const s = this.s, d = this.stats.decisions.slice().sort((a, b) => a - b);
        window.__metrics = Object.assign(window.__metrics || {}, {
            scene: 'brawl', enemy: s.enemyId, phase: s.phase, round: s.round, mode: this.mode, kit: s.hero.kit, inv: !!this.inv, belt: this.beltSlots.slice(),
            order: { stance: this.order.stance, atk: this.order.atk.slice(), block: this.order.block.slice() }, tell: Brawl.visible(s),
            hero: { hp: s.hero.hp, posture: s.hero.posture, broken: !!s.hero.broken }, foe: { hp: s.foe.hp, flee: s.foe.flee, caught: s.foe.caught, posture: s.foe.posture, broken: !!s.foe.broken },
            init: s.init ? s.init.who : '',
            history: s.history.length, log: this.entries.slice(-3), decisionMedian: d.length ? d[Math.floor(d.length / 2)] : 0,
            stats: this.stats, seed: this.seed
        });
    }

    // --- The clock, skipping the reveal -------------------------------------------------

    bindPointer() {
        const canvas = this.dungeon.scene.getEngine().getRenderingCanvas();
        if (!canvas) return;
        canvas.addEventListener('pointerdown', (e) => { if (e.button === 0 && this.active && this.mode === 'reveal' && !this.inv) this.skip(); }, { signal: this.ears.signal });
    }

    later(delay, fn) {
        this.timeline.push({ t: this.clock + delay, fn });
    }

    // M23 — a hit-stop on an impact: the exchange (its clock, the figures, the hands) nearly stops for
    // a moment, in real seconds; the eye's shake runs on. big — a crit, a heavy blow, a death (×2).
    // Overlapping stops keep the longer one; none while the rest of the exchange is skipped.
    hitStop(big) {
        if (this.ffwd || this.mode !== 'reveal') return;
        const sec = (typeof BRAWL_HITSTOP_SEC !== 'undefined' ? BRAWL_HITSTOP_SEC : 0.05) * (big ? 2 : 1);
        this.stopT = Math.max(this.stopT || 0, sec);
    }

    update(dt) {
        if (!this.active) { this.view.update(dt); return; }
        let d = dt * this.timeScale;
        if (this.stopT > 0) { this.stopT -= dt; d *= 0.05; }     // a hit-stop (M23): the exchange holds its breath
        this.clock += d;
        const due = this.timeline.filter(k => k.t <= this.clock);
        this.timeline = this.timeline.filter(k => k.t > this.clock);
        for (const k of due) k.fn();
        if (this.autoAt && this.clock >= this.autoAt && !this.panel && !this.inv) { this.autoAt = 0; if (this.skipping()) this.commit(true); }
        if (this.mode === 'window' && this.deadline && !this.panel && !this.inv) this.tickWindow();
        if (this.foeHitT > 0 && (this.foeHitT -= dt) <= 0) this.show('bFoeHit', false);
        if (this.heroHitT > 0 && (this.heroHitT -= dt) <= 0) this.show('bHeroHit', false);
        if (this.hurtT > 0 && (this.hurtT -= dt) <= 0) this.show('bHurt', false);
        if (this.healT > 0 && (this.healT -= dt) <= 0) this.show('bHeroHeal', false);
        this.view.update(d);
        if (this.overlay && this.s) this.drawOverlay();
    }

    // A timed window (the panel's «Окно решения» > 0): the bar, the seconds on «Размен»; the last
    // BRAWL_URGENT_SEC — red and a tick each second; at zero — the free defence.
    tickWindow() {
        const left = Math.max(0, (this.deadline - performance.now()) / 1000);
        const red = left <= (typeof BRAWL_URGENT_SEC !== 'undefined' ? BRAWL_URGENT_SEC : 3);
        this.bar('bTimer', left / this.windowLen);
        this.bar('bTimerRed', left / this.windowLen);
        this.show('bTimerRed', red);
        this.text('bCommit', 'РАЗМЕН · Пробел · ' + Math.ceil(left) + ' с');
        const whole = Math.ceil(left);
        if (whole < this.lastTick) {
            this.lastTick = whole;
            if (red && whole > 0) this.view.sound('tick');
        }
        if (left <= 0) this.commit(false);
    }

    bindKeys() {
        window.addEventListener('keydown', (e) => {
            const t = /** @type {HTMLElement} */ (e.target);
            // 2026-12-02 the enemy's panel (Tab) closes by Tab or Esc even from a field of it
            if (this.embedded && this.panel && !e.repeat && (e.code === 'Tab' || e.code === 'Escape')) { e.preventDefault(); this.toggleFoePanel(); return; }
            if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return;
            if (e.repeat || !this.active) return;
            // The inventory takes the keyboard while it is open: I, Esc, Enter or Space close it.
            if (this.inv) {
                if (['KeyI', 'Escape', 'Enter', 'NumpadEnter', 'Space'].includes(e.code)) { e.preventDefault(); this.closeInv(); }
                return;
            }
            const gym = this.embedded ? { KeyI: () => this.openInv(), Backspace: () => this.retreat(), Tab: () => this.toggleFoePanel() } : {
                KeyR: () => this.restart(),
                Digit1: () => this.restart('shnyr'),
                Digit2: () => this.restart('rotter'),
                Digit3: () => this.restart('shade'),
                Digit4: () => this.startSeries(),
                KeyI: () => this.openInv(),
                KeyG: () => this.cycleKit(),
                KeyT: () => { this.timeScale = this.timeScale === 1 ? 0.25 : 1; this.seal('Скорость раскрытия ×' + this.timeScale); },
                Tab: () => this.togglePanel(),
                KeyP: () => this.dumpTuning(),
                KeyO: () => this.toggleOverlay(),
                KeyB: () => { if (this.devBreak()) this.seal('Гим: Стойкость врага на нуле.'); },
                KeyN: () => {
                    Brawl.tuning = Object.assign({}, Brawl.params(), { dnd: Brawl.params().dnd ? 0 : 1 });
                    this.restart();
                    this.seal('Правила боя: ' + (Brawl.params().dnd ? 'D&D 5 (кубики, КД, спасброски)' : 'Зоны (без кубиков)') + '. N снова переключит.');
                }
            };
            /** @type {Record<string, () => void>} */
            const play = { Space: () => this.commit(true), Enter: () => this.commit(true), NumpadEnter: () => this.commit(true) };
            BRAWL_KEYS_ATK.forEach((code, k) => { play[code] = () => this.pickZone('atk', BRAWL_ZONES[k]); });
            BRAWL_KEYS_DEF.forEach((code, k) => { play[code] = () => this.pickZone('block', BRAWL_ZONES[k]); });
            BRAWL_KEYS_BELT.forEach((code, k) => { play[code] = () => this.pickUse(k); });
            if (this.mode === 'reveal' && play[e.code]) { e.preventDefault(); this.skip(); return; }
            if (this.mode === 'result' && (e.code === 'Space' || e.code === 'Enter')) { e.preventDefault(); this.onResultA(); return; }
            const fn = gym[e.code] || play[e.code];
            if (fn) { e.preventDefault(); fn(); }
        }, { signal: this.ears.signal });
    }

    /** @returns {[string, string, number, number, number][]} key, label, min, max, step */
    static ranges() {
        return [
            ['windowSec', 'Окно решения, с (0 — без таймера, не больше 10)', 0, 10, 1], ['revealSec', 'Раскрытие, с', 0.6, 3, 0.1],
            ['heroHp', 'HP героя', 30, 150, 5],
            ['shnyrHp', 'Шнырь: HP', 10, 100, 2], ['shnyrKnife', 'Шнырь: нож', 1, 15, 1], ['shnyrHopPct', 'Шнырь: защита прыгает, %', 0, 100, 5],
            ['rotterHp', 'Гнилец: HP', 10, 120, 2], ['rotterBodyPct', 'Гнилец: брюхо берёт, % удара', 0, 100, 5], ['rotterSpit', 'Гнилец: плевок', 0, 15, 1],
            ['rotterSwing', 'Гнилец: размах', 6, 40, 1], ['rotterWindupPct', 'Гнилец: замах, %', 0, 100, 5],
            ['rotterHabit', 'Гнилец: привыкает к одному и тому же за столько разменов (0: нет)', 0, 5, 1],
            ['shadeHp', 'Тень: HP', 10, 120, 2], ['shadeSword', 'Тень: меч', 1, 20, 1], ['shadeReadPct', 'Тень: читает вас, %', 0, 100, 5],
            ['shadeFleePct', 'Тень: бежит при % HP', 0, 80, 5],
            ['heroPosture', 'Стойкость героя', 10, 100, 5], ['foePosturePct', 'Стойкость врага, % его HP', 10, 150, 5],
            ['postureCostPct', 'Удар в блок стоит Стойкости, % от остановленного', 0, 200, 10], ['postureRegen', 'Стойкость назад за спокойный размен', 0, 20, 1],
            ['finishBossPct', 'Добивание хозяина яруса, % HP', 10, 100, 5],
            ['initDie', 'Кубик инициативы, граней', 2, 20, 1], ['initCutPct', 'Удар вторым после попадания, %', 0, 100, 5],
            ['initReach', 'Копьё и древковое: к инициативе (D&D)', 0, 10, 1]
        ];
    }

    // Debug panel: live numbers (enemy and hero numbers — from the next fight, R; the window — from
    // the next choice; weapons and stances — the items editor). The open panel holds a running window. P
    // copies them; the agent carries them into Constants.js after the playtest.
    togglePanel() {
        if (this.panel) {
            this.panel.remove();
            this.panel = null;
            if (this.pausedAt && !this.inv) { this.deadline += performance.now() - this.pausedAt; this.pausedAt = 0; }
            this.refresh();
            return;
        }
        if (this.mode === 'window' && this.deadline && !this.inv) this.pausedAt = performance.now();
        if (!Brawl.tuning) Brawl.tuning = Object.assign({}, Brawl.params());
        const tuning = Brawl.tuning;
        const d = document.createElement('div');
        d.style.cssText = 'position:fixed;right:12px;top:130px;width:300px;max-height:66vh;overflow:auto;z-index:2000;' +
            'background:rgba(12,10,11,.93);border:1px solid #a8803f;color:#e6d5b8;font:12px system-ui;padding:10px;';
        const head = document.createElement('div');
        head.textContent = 'Числа размена — Tab закрыть, P скопировать, R новый бой. Оружие и стойки — в редакторе предметов (items.bat)';
        head.style.marginBottom = '8px';
        d.appendChild(head);
        for (const [key, label, min, max, step] of BrawlScene.ranges()) {
            const row = document.createElement('label');
            row.style.cssText = 'display:block;margin:4px 0;';
            const val = document.createElement('span');
            val.textContent = ' ' + tuning[key];
            const input = document.createElement('input');
            input.type = 'range';
            input.min = String(min); input.max = String(max); input.step = String(step);
            input.value = String(tuning[key]);
            input.style.width = '100%';
            input.addEventListener('input', () => { tuning[key] = Number(input.value); val.textContent = ' ' + input.value; });
            row.append(label, val, input);
            d.appendChild(row);
        }
        this.foeFields(d);
        document.body.appendChild(d);
        this.panel = d;
    }

    // 2026-12-02 the numbers of THIS enemy under the D&D rules: BRAWL_DND_STATS[enemyId] (hp, ac, atk, dex, save, dmg).
    // They act at once (the stat block is read every exchange; the hit points of the fight in progress change too);
    // «Скопировать» puts the row in the clipboard to carry into BrawlData.js.
    /** @returns {[string, string, number, number, number][]} key, label, min, max, step */
    static foeRanges() {
        return [['hp', 'HP', 1, 200, 1], ['ac', 'КД', 5, 22, 1], ['atk', 'Меткость', -2, 12, 1], ['dex', 'Ловкость (инициатива)', -5, 6, 1],
            ['save', 'Спасбросок', -3, 10, 1], ['dmg', 'Урон, множитель', 0.2, 10, 0.1]];
    }

    /** @param {HTMLElement} d the panel to add the enemy's block to */
    foeFields(d) {
        const s = this.s, id = s && s.enemyId, box = document.createElement('div');
        box.style.cssText = 'margin-top:10px;padding-top:8px;border-top:1px solid #a8803f;';
        d.appendChild(box);
        const head = document.createElement('div');
        head.style.marginBottom = '6px';
        box.appendChild(head);
        if (!id) { head.textContent = 'Врага нет.'; return; }
        if (!s.dnd) { head.textContent = 'Правила Зоны (BRAWL_DND 0): таблица D&D не действует.'; return; }
        if (s.foe && s.foe.mirror) { head.textContent = 'Тень: берёт числа героя, таблицы у неё нет.'; return; }
        head.textContent = 'Враг: ' + id + ' (BRAWL_DND_STATS). Числа действуют сразу.';
        /** @type {Record<string, any>} */
        const own = typeof BRAWL_DND_STATS !== 'undefined' ? BRAWL_DND_STATS : {};
        const was = Object.assign({}, Brawl.statsOf(id));
        if (!own[id]) own[id] = Object.assign({}, was);
        const row = own[id], inputs = /** @type {Record<string, HTMLInputElement>} */ ({});
        const set = (key, v) => {
            row[key] = v;
            if (key === 'hp' && s.foe) { const d = v - s.foe.hpMax; s.foe.hpMax = v; s.foe.hp = Math.max(1, Math.min(v, s.foe.hp + d)); this.refresh(); }
        };
        for (const [key, label, min, max, step] of BrawlScene.foeRanges()) {
            const lab = document.createElement('label'), val = document.createElement('span'), input = document.createElement('input');
            lab.style.cssText = 'display:block;margin:4px 0;';
            if (row[key] == null) row[key] = key === 'dmg' ? 1 : 0;
            val.textContent = ' ' + row[key];
            input.type = 'range';
            input.min = String(min); input.max = String(max); input.step = String(step);
            input.value = String(row[key]);
            input.style.width = '100%';
            input.addEventListener('input', () => { set(key, Number(input.value)); val.textContent = ' ' + input.value; });
            inputs[key] = input;
            lab.append(label, val, input);
            box.appendChild(lab);
        }
        const line = () => id + ': { ac: ' + row.ac + ', hp: ' + row.hp + ', atk: ' + row.atk + ', dex: ' + row.dex + ', save: ' + row.save + ', dmg: ' + Number(row.dmg).toFixed(1).replace(/\.0$/, '') + ' },';
        const out = document.createElement('textarea');
        out.style.cssText = 'width:100%;height:42px;margin-top:6px;background:#1b1614;color:#e6d5b8;border:1px solid #a8803f;font:11px monospace;';
        out.readOnly = true;
        out.value = line();
        const btn = (text, fn) => { const b = document.createElement('button'); b.textContent = text; b.style.cssText = 'margin:6px 6px 0 0;padding:4px 10px;background:#2c2420;color:#f0dcb4;border:1px solid #a8803f;cursor:pointer;'; b.addEventListener('click', fn); return b; };
        box.append(out,
            btn('Скопировать', () => {
                out.value = line();
                console.log('TUNING FOE ' + out.value);
                try { navigator.clipboard.writeText(out.value).catch(() => {}); } catch (e) { /* no clipboard */ }
                this.seal('Числа врага скопированы (консоль и буфер обмена).');
            }),
            btn('Сбросить', () => {
                for (const key of Object.keys(was)) if (inputs[key]) { inputs[key].value = String(was[key]); inputs[key].dispatchEvent(new Event('input')); }
                out.value = line();
            }));
        box.addEventListener('input', () => { out.value = line(); });
    }

    // The enemy's panel alone (the fight of the main game; Tab). Holds a timed window like the other panel.
    toggleFoePanel() {
        if (this.panel) { this.togglePanel(); return; }
        if (this.mode === 'window' && this.deadline && !this.inv) this.pausedAt = performance.now();
        const d = document.createElement('div');
        d.style.cssText = 'position:fixed;right:12px;top:130px;width:300px;max-height:66vh;overflow:auto;z-index:2000;' +
            'background:rgba(12,10,11,.93);border:1px solid #a8803f;color:#e6d5b8;font:12px system-ui;padding:10px;';
        const head = document.createElement('div');
        head.textContent = 'Тюнинг врага. Tab или Esc: закрыть.';
        d.appendChild(head);
        this.foeFields(d);
        document.body.appendChild(d);
        this.panel = d;
    }

    dumpTuning() {
        const json = JSON.stringify(Brawl.params(), null, 2);
        console.log('TUNING M19 ' + json);
        try { navigator.clipboard.writeText(json).catch(() => {}); } catch (e) { /* no clipboard */ }
        this.seal('Числа скопированы (консоль и буфер обмена).');
    }

    toggleOverlay() {
        if (this.overlay) { this.overlay.remove(); this.overlay = null; return; }
        const d = document.createElement('div');
        d.style.cssText = 'position:fixed;left:12px;top:150px;z-index:2000;background:rgba(12,10,11,.8);' +
            'color:#9fd0a0;font:11px monospace;padding:6px 8px;white-space:pre;pointer-events:none;';
        document.body.appendChild(d);
        this.overlay = d;
    }

    drawOverlay() {
        const s = this.s, st = this.stats, d = st.decisions.slice().sort((a, b) => a - b);
        const q = (f) => d.length ? this.sec(d[Math.min(d.length - 1, Math.floor(f * d.length))]) : '—';
        this.overlay.textContent = 'seed ' + this.seed + '  round ' + s.round + '  phase ' + s.phase + '  mode ' + this.mode + '  ×' + this.timeScale +
            '  fps ' + Math.round(World3D.engine.getFps()) +
            '\nkit ' + s.hero.kit + '  stance ' + this.order.stance + '  hero hp ' + s.hero.hp + '  foe hp ' + s.foe.hp + '  flee ' + s.foe.flee + (s.foe.caught ? ' caught' : '') +
            '\ndecisions ' + d.length + '  median ' + q(0.5) + ' s  p90 ' + q(0.9) + ' s  timeouts ' + st.timeouts +
            '\nfights ' + st.fights + '  won ' + st.won + '  clean ' + st.clean + '  lost ' + st.lost + '  fled ' + st.fled + '  retreats ' + st.retreats +
            '  exchanges ' + st.exchanges + '  taken ' + st.taken;
    }
}
