// Brawl.js — the rules of the «Зоны» exchange (M19): BB-01 from brows-battles.md, a second fight
// built to compare with M18 «Дистанция». Pure logic, no 3D: the state is plain data, the view plays
// the events. After PT-11 — the four zones only: where to strike and what to cover; tactics,
// techniques, healing and Стойкость come back in later iterations. PT-12 — the hero's kit (the
// hands, BRAWL_KITS from ItemsData.js) sets the stances: how many blows and guards an exchange
// takes, their multipliers, a knife's crit chance, an axe cutting through a guard, a guard that
// stops only part; #50 — blows into adjacent zones (a sweep), a stance that needs a rest, a stance
// after which the hero sits out an exchange, a crit only when no blow was blocked. #52 — the belt
// (BB-01 §6.1): a bandage or a draught instead of the blows — it heals before his blows land, the
// guards stay as the stance has them, an overheal is cut, at full HP it is not spent. #54 — no
// stance buttons: the zones the hero marks pick the stance (fit, toggle).
//
// An exchange: the enemy's order is fixed before the hero chooses (its habit, seeded) and never
// reads the hero's current clicks; the hero picks a stance, the zones to strike and to cover; both
// orders resolve at once: a blow into a covered zone is stopped (an axe still cuts a share through;
// the hero's weak guard lets a share in), any other lands (times the zone's armor %); the damage is
// dealt at the same time, so a mutual knockout is possible. Random: the enemy's choice inside its
// habit and a knife's crit (its chance is shown on the stance) — nothing else.
// Phases: 'choose' — waiting for the hero; 'won' | 'lost' | 'fled' | 'retreated' — over.
// Numbers — Brawl.params() (Constants.js BRAWL_*, or Brawl.tuning from the gym's panel); tables —
// BrawlData.js.

/** @satisfies {Record<string, any>} */
const Brawl = {
    /** @type {Record<string, any> | null} the gym's live tuning; null — Constants.js */
    tuning: null,

    // All the exchange's numbers with their defaults (tests run without Constants.js too).
    params() {
        if (this.tuning) return this.tuning;
        const U = 'undefined';
        return {
            windowSec: typeof BRAWL_WINDOW_SEC !== U ? BRAWL_WINDOW_SEC : 0,
            revealSec: typeof BRAWL_REVEAL_SEC !== U ? BRAWL_REVEAL_SEC : 1.4,
            heroHp: typeof BRAWL_HERO_HP !== U ? BRAWL_HERO_HP : 100,
            roundLimit: typeof BRAWL_ROUND_LIMIT !== U ? BRAWL_ROUND_LIMIT : 24,
            goblinHp: typeof BRAWL_GOBLIN_HP !== U ? BRAWL_GOBLIN_HP : 40,
            goblinKnife: typeof BRAWL_GOBLIN_KNIFE !== U ? BRAWL_GOBLIN_KNIFE : 7,
            goblinHopPct: typeof BRAWL_GOBLIN_HOP_PCT !== U ? BRAWL_GOBLIN_HOP_PCT : 90,
            rotterHp: typeof BRAWL_ROTTER_HP !== U ? BRAWL_ROTTER_HP : 72,
            rotterBodyPct: typeof BRAWL_ROTTER_BODY_PCT !== U ? BRAWL_ROTTER_BODY_PCT : 50,
            rotterSpit: typeof BRAWL_ROTTER_SPIT !== U ? BRAWL_ROTTER_SPIT : 6,
            rotterSwing: typeof BRAWL_ROTTER_SWING !== U ? BRAWL_ROTTER_SWING : 22,
            rotterWindupPct: typeof BRAWL_ROTTER_WINDUP_PCT !== U ? BRAWL_ROTTER_WINDUP_PCT : 50,
            marauderHp: typeof BRAWL_MARAUDER_HP !== U ? BRAWL_MARAUDER_HP : 66,
            marauderSword: typeof BRAWL_MARAUDER_SWORD !== U ? BRAWL_MARAUDER_SWORD : 10,
            marauderReadPct: typeof BRAWL_MARAUDER_READ_PCT !== U ? BRAWL_MARAUDER_READ_PCT : 85,
            marauderFleePct: typeof BRAWL_MARAUDER_FLEE_PCT !== U ? BRAWL_MARAUDER_FLEE_PCT : 30
        };
    },

    // A fresh fight. opts: { seed?, hero? — carried over from a series { hp, belt }, kit? — BRAWL_KITS id
    // (default: a sword, the other hand free), hands? — the items in the hands (default: each of the
    // kit's refs — the item itself, or its group's first item), script? — forced enemy orders (tests):
    // [{ act, strikes: [{ zone, dmg, heavy? }], block, half?, windup? }] }.
    start(enemyId, opts) {
        const o = opts || {}, p = this.params(), e = BRAWL_ENEMIES[enemyId];
        if (!e) throw new Error('Brawl: unknown enemy ' + enemyId);
        const c = o.hero || null;
        const s = {
            enemyId, phase: 'choose', round: 1, rng: (o.seed >>> 0) || 1,
            hero: {
                hp: c ? Math.min(c.hp, p.heroHp) : p.heroHp, hpMax: p.heroHp, timeouts: 0,
                kit: BRAWL_KITS[o.kit] ? o.kit : BRAWL_KITS['swords+fists'] ? 'swords+fists' : Object.keys(BRAWL_KITS)[0],
                /** @type {string[]} the items in the hands: they strike with their own numbers */
                items: [],
                /** @type {Record<string, number>} stance id → exchanges before it is ready again */
                cool: {},
                skip: 0,                   // exchanges the hero sits out (after «Всем весом»)
                /** @type {Record<string, number>} consumable id → how many are left on the belt */
                belt: c && c.belt ? Object.assign({}, c.belt) : Object.fromEntries(BRAWL_BELT.map(id => [id, BRAWL_ITEM_DB[id].count == null ? 1 : BRAWL_ITEM_DB[id].count]))
            },
            foe: {
                hp: p[e.hp], hpMax: p[e.hp], lastBlock: '', windup: '', flee: 0, fleeing: false, caught: false,
                /** @type {any} the order fixed for this exchange: hidden from the hero except its tell */
                plan: null
            },
            script: o.script ? o.script.slice() : null,
            /** @type {any[]} every resolved exchange, oldest first */
            history: [],
            taken: 0, dealt: 0, mutual: false, limit: false
        };
        const kit = BRAWL_KITS[s.hero.kit];
        s.hero.items = o.hands && o.hands.length ? o.hands.filter(Boolean).slice(0, 2) : kit ? kit.hands.map(r => (BRAWL_ITEMS[r] ? r : BRAWL_GROUP_BASE[r] || r)) : [];
        this.plan(s);
        return s;
    },

    // Seeded random 0..1 (mulberry32 over s.rng): the same seed replays the same fight.
    rand(s) {
        let t = (s.rng = (s.rng + 0x6D2B79F5) >>> 0);
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },

    pick(s, list) {
        return list[Math.min(list.length - 1, Math.floor(this.rand(s) * list.length))];
    },

    pickW(s, weights) {
        const keys = Object.keys(weights);
        let r = this.rand(s) * keys.reduce((a, k) => a + weights[k], 0);
        for (const k of keys) if ((r -= weights[k]) < 0) return k;
        return keys[keys.length - 1];
    },

    // --- The hero's kit -----------------------------------------------------------------

    // How many hands an item (or a group) takes: 1, 2; 0 — not a weapon.
    handsOf(ref) {
        const g = BRAWL_GROUPS[ref] || (BRAWL_ITEMS[ref] && BRAWL_GROUPS[BRAWL_ITEMS[ref].group]);
        return g ? g.hands : 0;
    },

    // The kit for two hands (BRAWL_ITEMS ids; '' — empty, 'fist'): the most exact one — the two very
    // items, then an item with the other one's group, then the two groups; a two-handed item alone
    // (the item, then its group). A pair with no kit at all gets a plain one for its two groups — a
    // blow of the stronger item and a guard — made here and kept.
    kitKey(right, left) {
        const fist = BRAWL_GROUP_BASE.fists || 'fist';
        const r = right || fist, l = left || fist, grp = (x) => (BRAWL_ITEMS[x] ? BRAWL_ITEMS[x].group : x);
        const two = this.handsOf(r) === 2 ? r : this.handsOf(l) === 2 ? l : '';
        const tries = two ? [[two], [grp(two)]] : [[r, l], [r, grp(l)], [grp(r), l], [grp(r), grp(l)]];
        const key = (h) => h.slice().sort().join('+');
        for (const want of tries) {
            const k = Object.values(BRAWL_KITS).find(x => key(x.hands) === key(want));
            if (k) return k.id;
        }
        const groups = two ? [grp(two)] : [grp(r), grp(l)], id = groups.join('+');
        const main = (two ? [two] : [r, l]).sort((a, b) => ((BRAWL_ITEMS[b] || {}).dmg || 0) - ((BRAWL_ITEMS[a] || {}).dmg || 0))[0];
        const name = (x) => (BRAWL_GROUPS[x] ? BRAWL_GROUPS[x].name : x);
        BRAWL_KITS[id] = { id, hands: groups, name: groups.map(name).join(' и '), trait: 'набора нет в редакторе: удар и блок',
            stances: [{ id: 'a1b1', label: 'Удар и блок', a: 1, b: 1, blows: [{ w: grp(main) }] }] };
        return id;
    },

    kit(s) {
        return BRAWL_KITS[s.hero.kit];
    },

    // The kit's stance by id (the default — the first one).
    stance(s, id) {
        const k = this.kit(s);
        return k.stances.find(x => x.id === id) || k.stances[0];
    },

    // Why the hero cannot use this consumable now ('' — he can): none left, full HP, sitting out.
    whyNoUse(s, id) {
        const h = s.hero, it = BRAWL_ITEM_DB[id];
        if (!it || !(it.heal > 0)) return 'это не снадобье';
        if (!(h.belt[id] > 0)) return 'на поясе не осталось';
        if (h.skip > 0) return 'пропуск хода';
        if (h.hp >= h.hpMax) return 'здоровье полное';
        return '';
    },

    // Is the stance ready (its rest is over)?
    ready(s, id) {
        return !(s.hero.cool && s.hero.cool[id] > 0);
    },

    // The stance asked for, or the first ready one when it rests.
    readyStance(s, id) {
        const st = this.stance(s, id);
        return this.ready(s, st.id) ? st : this.kit(s).stances.find(x => this.ready(s, x.id)) || st;
    },

    // n adjacent zones around a clicked one: head..legs, centred on it, kept inside the body
    // (3: head or arms -> head-arms-body; body or legs -> arms-body-legs; 2: the clicked one and
    // the one below, legs -> body-legs).
    spanFrom(zone, n) {
        const k = Math.max(0, BRAWL_ZONES.indexOf(zone));
        const start = Math.min(Math.max(0, k - Math.floor((n - 1) / 2)), BRAWL_ZONES.length - n);
        return BRAWL_ZONES.slice(start, start + n);
    },

    // --- Picking by zones (#54): the zones the hero marks choose the stance --------------

    // The kit's stances that are ready now.
    readyStances(s) {
        return this.kit(s).stances.filter(x => this.ready(s, x.id));
    },

    // The stance these zones make (atk, block — lists): a ready one with exactly as many blows and
    // guards, else the closest one that still has room for them (fewest slots left empty, the kit's
    // order breaks a tie); null — no ready stance holds that many.
    fit(s, atk, block) {
        const A = atk.length, B = block.length;
        let best = null, gap = Infinity;
        for (const st of this.readyStances(s)) {
            const g = st.a - A + st.b - B;
            if (st.a >= A && st.b >= B && g < gap) { best = st; gap = g; }
        }
        return best;
    },

    // n adjacent zones with the clicked one and as many of the others as fit (a sweep moved by a
    // click); a tie — centred on the click.
    spanWith(zone, n, others) {
        const k = BRAWL_ZONES.indexOf(zone), has = (w) => others.filter(z => w.includes(z)).length;
        let best = this.spanFrom(zone, n);
        for (let i = Math.max(0, k - n + 1); i <= Math.min(k, BRAWL_ZONES.length - n); i++) {
            const w = BRAWL_ZONES.slice(i, i + n);
            if (has(w) > has(best)) best = w;
        }
        return best;
    },

    // A click on a zone — side 'atk' (strike) or 'block' (cover): the order's zones after it, newest
    // last, { atk, block }; the stance is fit() of them. A marked zone is taken off (a sweep's — the
    // whole sweep). A new one is added: when no ready stance holds that many of this side, its oldest
    // zone gives way; when the stances that hold them take fewer of the other side, the other side's
    // oldest zones give way down to that (a third knife blow drops the guard, a guard drops the third
    // blow). A stance into adjacent zones takes them around the newest blow.
    toggle(s, order, side, zone) {
        const atkSide = side === 'atk', sts = this.readyStances(s);
        const n = (st) => (atkSide ? st.a : st.b), m = (st) => (atkSide ? st.b : st.a);
        let own = (atkSide ? order.atk : order.block).slice(), other = (atkSide ? order.block : order.atk).slice();
        if (own.includes(zone)) {
            const cur = this.fit(s, order.atk, order.block);
            own = atkSide && cur && cur.span && own.length > 1 ? [] : own.filter(z => z !== zone);
        } else {
            const most = Math.max(0, ...sts.map(n));
            if (!most) return { atk: order.atk.slice(), block: order.block.slice() };
            own = own.concat(zone).slice(-most);
            const holds = sts.filter(st => n(st) >= own.length);
            if (!holds.some(st => m(st) >= other.length)) other = other.slice(other.length - Math.max(...holds.map(m)));
        }
        let atk = atkSide ? own : other;
        const block = atkSide ? other : own;
        const st = this.fit(s, atk, block);
        if (st && st.span && atk.length) atk = this.spanWith(atkSide && atk.includes(zone) ? zone : atk[atk.length - 1], st.a, atk);
        return { atk, block };
    },

    // The item that strikes the i-th blow: its ref is an item (that one) or a group — the item of
    // that group in the hands; two of one group (two swords) take turns, the right hand first.
    // items — what is in the hands (none — each group's first item).
    blowItem(st, i, items) {
        const ref = st.blows[Math.min(i, st.blows.length - 1)].w;
        if (BRAWL_ITEMS[ref]) return ref;
        const mine = (items || []).filter(x => BRAWL_ITEMS[x] && BRAWL_ITEMS[x].group === ref);
        if (!mine.length) return BRAWL_GROUP_BASE[ref] || ref;
        let n = 0;
        for (let k = 0; k < i; k++) if (st.blows[Math.min(k, st.blows.length - 1)].w === ref) n++;
        return mine[n % mine.length];
    },

    // The i-th blow of a stance with these items in the hands: { w — the item, dmg — its base after
    // the stance's multiplier (unrounded), crit — % chance, critMul — ×, cleave — % through a guard
    // (the blow's own pierce, or the item's) }.
    blow(st, i, items) {
        const b = st.blows[Math.min(i, st.blows.length - 1)], w = this.blowItem(st, i, items), it = BRAWL_ITEMS[w] || {};
        return { w, dmg: (it.dmg || 0) * (b.mul == null ? 1 : b.mul), crit: b.crit || 0, critMul: it.critMul || 2,
            cleave: b.pierce != null ? b.pierce : it.cleave || 0 };
    },

    // % of a blow this enemy's zone takes (the Rotter's slimy belly — 50).
    zonePct(s, zone) {
        const e = BRAWL_ENEMIES[s.enemyId];
        return e.armor[zone] ? this.params()[e.armor[zone]] : 100;
    },

    // What the stance's i-th blow does to this zone if it is not blocked (no crit, no bonus).
    strikeDmg(s, zone, st, i) {
        const x = this.blow(st || this.stance(s, ''), i || 0, s.hero.items);
        return Math.round(x.dmg * this.zonePct(s, zone) / 100);
    },

    // A stance in a few words with these items in the hands (the fight, the hero window): its blows (item
    // and damage; a sweep — into adjacent zones), a knife's crit, the bonus, its guard, its rest and
    // the turn it costs; long — also how much a blow cuts through his guard.
    stanceNote(st, long, items) {
        const parts = [];
        if (st.a) {
            const bl = [];
            for (let i = 0; i < st.a; i++) bl.push(this.blow(st, i, items || []));
            const name = (x) => ((BRAWL_ITEMS[x.w] || {}).short || x.w) + ' ' + Math.round(x.dmg);
            const blows = bl.every(x => name(x) === name(bl[0])) ? (st.a > 1 ? st.a + '×' : '') + name(bl[0]) : bl.map(name).join(' + ');
            parts.push(st.span ? blows + ' в соседние' : blows);
            const crit = Math.max(...bl.map(x => x.crit)), cleave = Math.max(...bl.map(x => x.cleave));
            if (crit > 0) parts.push((crit >= 100 ? 'всегда крит' : 'крит ' + crit + '%') + (st.critAll && st.a > 1 ? ', если все прошли' : ''));
            if (st.all) parts.push('все прошли ×' + String(st.all).replace('.', ','));
            if (long && cleave) parts.push('в его блок — ' + cleave + '% удара');
        }
        if (st.b) {
            const g = st.guard != null ? st.guard : 100;
            parts.push(g < 100 ? (st.b > 1 ? 'блоки ' : 'блок ') + g + '%' : st.a ? (st.b > 1 ? '2 блока' : 'блок') : 'блоки полные');
        }
        if (st.rest) parts.push(st.rest === 1 ? 'через ход' : 'раз в ' + (st.rest + 1) + ' хода');
        if (st.skip) parts.push('потом пропуск хода');
        return parts.join(' · ');
    },

    // Which zones to mark for a stance: «бить 2, закрыть 1», «бить 2 соседние, без блока».
    zonesNote(st) {
        return (st.a ? 'бить ' + st.a + (st.span ? ' соседние' : '') : 'без удара') + ', ' + (st.b ? 'закрыть ' + st.b : 'без блока');
    },

    // The hero's order made legal for the kit: { st, atk: [], block: [] } — a ready stance, zones
    // unique, cut to the stance's counts; a sweep's zones adjacent (or rebuilt around the first).
    // No stance named — the one its zones make (fit), like { atk: 'head', block: 'body' } — a1b1.
    normalize(s, order) {
        const use = order.use && !this.whyNoUse(s, order.use) ? order.use : '';
        const list = (v) => [...new Set((Array.isArray(v) ? v : [v]).filter(z => BRAWL_ZONES.includes(z)))];
        const st = order.stance ? this.readyStance(s, order.stance) : this.fit(s, use ? [] : list(order.atk), list(order.block)) || this.readyStance(s, '');
        let atk = list(order.atk).slice(0, st.a);
        if (st.span && st.a) {
            const idx = atk.map(z => BRAWL_ZONES.indexOf(z)).sort((x, y) => x - y);
            const adjacent = idx.length === st.a && idx.every((x, i) => i === 0 || x === idx[i - 1] + 1);
            atk = adjacent ? idx.map(x => BRAWL_ZONES[x]) : this.spanFrom(atk[0] || 'arms', st.a);
        }
        return { st, atk: use ? [] : atk, block: list(order.block).slice(0, st.b), use };
    },

    // Can this enemy's weapon reach the zone at all (a short goblin never reaches the head)?
    reaches(s, zone) {
        return BRAWL_ENEMIES[s.enemyId].reach.includes(zone);
    },

    // What the hero sees of the enemy's fixed order: the pose and its tell. act/half only when the
    // habit shows them on the body (a wind-up, a swing, backing away).
    visible(s) {
        const f = s.foe, pl = f.plan || {};
        return { pose: pl.pose || '', tell: pl.tell || '', act: pl.open ? pl.act : '', half: pl.open ? pl.half || '' : '', flee: f.flee };
    },

    // --- The enemy's order (fixed before the hero chooses; never reads the current clicks) -----

    plan(s) {
        const e = BRAWL_ENEMIES[s.enemyId];
        let pl;
        if (s.script && s.script.length) {
            const x = s.script.shift();
            if (x.windup) s.foe.windup = x.windup;
            pl = Object.assign({ act: 'strike', strikes: [], block: '', pose: e.pose, tell: '', open: false }, x);
            pl.strikes = (x.strikes || []).map(k => Object.assign({}, k));
        } else if (e.ai === 'goblin') pl = this.planGoblin(s);
        else if (e.ai === 'rotter') pl = this.planRotter(s);
        else pl = this.planMarauder(s);
        s.foe.plan = pl;
    },

    // Two knives into two different zones he can reach (the first mostly low). The guard hops:
    // what he covered last exchange stays open (goblinHopPct), otherwise any zone.
    planGoblin(s) {
        const p = this.params(), f = s.foe, e = BRAWL_ENEMIES.goblin;
        const k1 = this.pickW(s, e.knife1);
        const k2 = this.pick(s, e.reach.filter(z => z !== k1));
        const hop = f.lastBlock && this.rand(s) * 100 < p.goblinHopPct;
        const block = this.pick(s, hop ? BRAWL_ZONES.filter(z => z !== f.lastBlock) : BRAWL_ZONES);
        return { act: 'strike', strikes: [{ zone: k1, dmg: p.goblinKnife }, { zone: k2, dmg: p.goblinKnife }], block, pose: e.pose, tell: '', open: false };
    },

    // Slow: a spit with a random guard, or a wind-up — no blow, no guard, the pose tells the half
    // (high: head/arms, low: body/legs) of next exchange's heavy swing.
    planRotter(s) {
        const p = this.params(), f = s.foe;
        if (f.windup) {
            const high = f.windup === 'high', half = f.windup;
            f.windup = '';
            return { act: 'swing', strikes: [{ zone: this.pick(s, high ? ['head', 'arms'] : ['body', 'legs']), dmg: p.rotterSwing, heavy: true }],
                block: '', half, pose: high ? 'overhead' : 'crouch', open: true,
                tell: 'Размах ' + (high ? 'сверху — в голову или по рукам' : 'снизу — в корпус или по ногам') };
        }
        const last = s.history.length ? s.history[s.history.length - 1].foe.act : '';
        const chance = !last || last === 'swing' ? p.rotterWindupPct / 2 : p.rotterWindupPct;
        if (this.rand(s) * 100 < chance) {
            const high = this.rand(s) < 0.5;
            f.windup = high ? 'high' : 'low';
            return { act: 'windup', strikes: [], block: '', half: f.windup, pose: high ? 'overhead' : 'crouch', open: true,
                tell: 'Замах ' + (high ? 'вверх' : 'вниз') + ': не бьёт, не закрывается · дальше Размах' };
        }
        return { act: 'spit', strikes: [{ zone: this.pick(s, BRAWL_ZONES), dmg: p.rotterSpit }], block: this.pick(s, BRAWL_ZONES),
            pose: 'hunch', tell: '', open: false };
    },

    // Reads the hero: covers where the hero struck last exchange (one of those zones), strikes where
    // the hero covered least over the last three (marauderReadPct, otherwise at random). Wounded (flee set), he backs
    // away: no blows, the same guard, gone when the count runs out — unless his legs are cut.
    planMarauder(s) {
        const p = this.params(), f = s.foe;
        const hist = s.history.slice(-3), last = hist[hist.length - 1];
        const read = () => this.rand(s) * 100 < p.marauderReadPct;
        const struck = last ? last.hero.atk : [];
        const block = struck.length && read() ? (struck.length === 1 ? struck[0] : this.pick(s, struck)) : this.pick(s, BRAWL_ZONES);
        if (f.flee > 0) {
            return { act: 'back', strikes: [], block, pose: 'stagger', open: true,
                tell: 'Пятится к выходу — ' + (f.flee === 1 ? 'уйдёт после этого размена' : 'уйдёт через ' + f.flee + ' размена') };
        }
        /** @type {Record<string, number>} */
        const count = { head: 0, arms: 0, body: 0, legs: 0 };
        for (const x of hist) for (const z of x.hero.block) count[z]++;
        const least = Math.min(...BRAWL_ZONES.map(z => count[z]));
        const zone = hist.length && read() ? this.pick(s, BRAWL_ZONES.filter(z => count[z] === least)) : this.pick(s, BRAWL_ZONES);
        return { act: 'strike', strikes: [{ zone, dmg: p.marauderSword }], block, pose: 'neutral', tell: '', open: false };
    },

    // --- The exchange -------------------------------------------------------------------

    // Resolves the exchange. order: { stance, atk: zone | zones, block: zone | zones } — or null:
    // the window ran out (when the gym's timer is on): no blow, the body covered; the second timeout
    // in a row — a retreat. Returns events for the view, in the order they happen.
    resolve(s, order) {
        if (s.phase !== 'choose') return [];
        const p = this.params(), h = s.hero, f = s.foe, e = BRAWL_ENEMIES[s.enemyId], pl = f.plan, ev = [];
        // Sitting out an exchange (after «Всем весом»): no blow, no guard, whatever was ordered.
        const skipped = h.skip > 0;
        const timeout = !order && !skipped;
        const o = skipped ? { st: null, atk: [], block: [], use: '' } : order ? this.normalize(s, order) : null, st = o ? o.st : null;
        const atk = o ? o.atk : [], heroGuard = o ? o.block : ['body'];
        const guardQ = st && st.guard != null ? st.guard / 100 : 1;
        if (skipped) { h.skip--; h.timeouts = 0; ev.push({ type: 'skip' }); }
        else if (timeout) { h.timeouts++; ev.push({ type: 'timeout', n: h.timeouts }); } else h.timeouts = 0;
        const foeGuard = pl.block;

        // The belt first: the bandage or the draught heals before his blows (the overheal is cut).
        let healed = 0;
        const use = o ? o.use : '';
        if (use) {
            healed = Math.min(BRAWL_ITEM_DB[use].heal, h.hpMax - h.hp);
            h.hp += healed;
            h.belt[use]--;
            ev.push({ type: 'heal', item: use, hp: healed });
        }

        // Both orders on one snapshot. The hero's blows: into his guard — stopped (an axe cuts its
        // share through; a sure crit cuts through crit-strong), elsewhere — the blow times the
        // zone's %, a knife may crit (critAll: only when no blow was blocked); all of them landed —
        // the stance's bonus.
        const allIn = atk.length > 0 && atk.every(z => z !== foeGuard);
        const blows = atk.map((zone, i) => {
            const b = this.blow(st, i, h.items), blocked = foeGuard === zone, sure = b.crit >= 100;
            let raw = b.dmg * this.zonePct(s, zone) / 100, crit = false;
            if (blocked) raw *= (sure ? b.critMul : 1) * b.cleave / 100;
            else if ((!st.critAll || allIn) && (sure || (b.crit > 0 && this.rand(s) * 100 < b.crit))) { crit = true; raw *= b.critMul; }
            return { zone, w: b.w, blocked, raw, crit, cleave: blocked && b.cleave > 0, bonus: false, dmg: 0 };
        });
        const all = !!(st && st.all && blows.length >= 2 && blows.every(x => !x.blocked));
        let toFoe = 0;
        for (const x of blows) {
            if (all) { x.raw *= st.all; x.bonus = true; }
            x.dmg = Math.round(x.raw);
            toFoe += x.dmg;
            ev.push({ type: 'heroStrike', zone: x.zone, w: x.w, blocked: x.blocked, dmg: x.dmg, crit: x.crit, cleave: x.cleave, bonus: x.bonus });
        }
        const heroLanded = blows.some(x => !x.blocked);
        // His blows: into a covered zone — stopped, or partly when the hero's guard is weak (fists,
        // an axe, a haft).
        let toHero = 0;
        /** @type {string[]} */
        const foeLanded = [];
        const foeBlows = [];
        for (const k of pl.strikes) {
            const covered = heroGuard.includes(k.zone), dmg = covered ? Math.round(k.dmg * (1 - guardQ)) : k.dmg;
            toHero += dmg;
            if (!covered) foeLanded.push(k.zone);
            foeBlows.push({ zone: k.zone, blocked: covered, dmg });
            ev.push({ type: 'foeStrike', zone: k.zone, blocked: covered, dmg, heavy: !!k.heavy });
        }

        // At the same time.
        h.hp -= toHero;
        f.hp -= toFoe;
        s.taken += toHero;
        s.dealt += toFoe;
        const caught = pl.act === 'back' && blows.some(x => x.zone === 'legs' && !x.blocked);
        if (caught) { f.flee = 0; f.caught = true; ev.push({ type: 'caught' }); }
        s.history.push({
            round: s.round, timeout,
            hero: { kit: h.kit, items: h.items.slice(), stance: st ? st.id : '', skip: skipped, use, healed, atk, block: heroGuard, guard: guardQ, landed: heroLanded, dmg: toFoe, all,
                blows: blows.map(x => ({ zone: x.zone, w: x.w, blocked: x.blocked, dmg: x.dmg, crit: x.crit, cleave: x.cleave, bonus: x.bonus })) },
            foe: { act: pl.act, atk: pl.strikes.map(k => k.zone), landed: foeLanded, dmg: toHero, block: foeGuard, caught, blows: foeBlows }
        });

        // A stance's rest and the exchange the hero sits out after it.
        for (const id of Object.keys(h.cool)) if (--h.cool[id] <= 0) delete h.cool[id];
        // a stance's price (its rest, the skipped turn after «Всем весом») is paid only for its blows:
        // an exchange spent on the belt strikes nothing and costs nothing (M20 playtest find)
        const struck = !use && atk.length > 0;
        if (st && st.rest && struck) h.cool[st.id] = st.rest;
        if (st && st.skip && struck) h.skip = st.skip;

        // The outcome: a mutual knockout is a loss without reward in PvE (BB-01 §5.5 p.6).
        const heroDead = h.hp <= 0, foeDead = f.hp <= 0;
        h.hp = Math.max(0, h.hp);
        f.hp = Math.max(0, f.hp);
        if (pl.act === 'back' && !caught) f.flee--;
        if (heroDead && foeDead) { s.phase = 'lost'; s.mutual = true; }
        else if (heroDead) s.phase = 'lost';
        else if (foeDead) s.phase = 'won';
        else if (pl.act === 'back' && !caught && f.flee <= 0) s.phase = 'fled';
        else if (timeout && h.timeouts >= 2) s.phase = 'retreated';
        else if (s.round >= p.roundLimit) { s.phase = 'retreated'; s.limit = true; }
        if (s.phase !== 'choose') { ev.push({ type: 'end', phase: s.phase, mutual: s.mutual, limit: s.limit }); return ev; }

        // Wounded to marauderFleePct of his HP, the Marauder starts backing away: gone in 1 or 2
        // exchanges (shown), unless a blow to the legs lands first. Once — a cut leg ends it.
        if (e.ai === 'marauder' && !f.fleeing && f.hp * 100 <= f.hpMax * p.marauderFleePct) {
            f.fleeing = true;
            f.flee = this.rand(s) < 0.5 ? 1 : 2;
            ev.push({ type: 'backing', n: f.flee });
        }
        f.lastBlock = foeGuard;
        s.round++;
        this.plan(s);
        return ev;
    }
};
