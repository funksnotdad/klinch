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
// PT 2026-11-20: СТОЙКОСТЬ is back, by the user's rule: a blow stopped by a guard costs the striker
// the stopped share in Стойкость (his blows into your guard drain him, yours into his guard or his
// armor drain you); a side that lost none gets a little back. At zero the side is broken for the next
// exchange: no blows, no guards; a broken enemy is finished off (Brawl.finish: an ordinary one dies,
// a master loses a share of his HP and gets up), a broken hero takes the blows in full and gets up.
// INITIATIVE: before each choice a die for each side, rolled in secret on its own dice (+ a knife,
// − a two-handed weapon, + or − the enemy's own); the higher strikes first: if his blows kill, the
// other never strikes; if one of them landed, the other's blows come weakened; a tie — at once.
// PT 2026-11-20 THE D&D 5 RULES (SRD 5.1, BRAWL_DND; s.dnd is fixed at the start of a fight): the zones
// stay — what to strike, what to cover — but a blow is a roll: d20 + bonus against the armor class
// (a covered zone adds BRAWL_GUARD_AC, an axe cuts part of that); a natural 20 always hits and crits
// (the damage dice twice), a natural 1 always misses; the damage — the weapon's die + Сила (Ловкость
// for a finesse weapon), the stance's multiplier, the zone's armor; advantage (two d20, the higher)
// and disadvantage (the lower). Saving throws: a heavy blow — Сила or prone, the Rotter's spit —
// Телосложение or poisoned, a crushing crit or a blow with all one's weight knock the enemy down.
// The draught is a bonus action (the blows stay), the bandage an action. Reactions, one an exchange:
// a parry (+BRAWL_PARRY_AC against a hit, a weapon in hand) and an attack at a Shade backing away.
// Initiative: d20 + Ловкость each side; the first who lands a blow puts the other at a disadvantage.
// Phases: 'choose' — waiting for the hero; 'won' | 'lost' | 'fled' | 'retreated' — over.
// Numbers — Brawl.params() (Constants.js BRAWL_*, or Brawl.tuning from the gym's panel); tables —
// BrawlData.js.

/** @satisfies {Record<string, any>} */
const Brawl = {
    /** @type {Record<string, any> | null} the gym's live tuning; null — Constants.js */
    tuning: null,
    god: false,                   // the developer's window: the hero's HP never drops below 1

    // All the exchange's numbers with their defaults (tests run without Constants.js too).
    params() {
        if (this.tuning) return this.tuning;
        const U = 'undefined';
        return {
            windowSec: typeof BRAWL_WINDOW_SEC !== U ? BRAWL_WINDOW_SEC : 0,
            revealSec: typeof BRAWL_REVEAL_SEC !== U ? BRAWL_REVEAL_SEC : 1.4,
            heroHp: typeof BRAWL_HERO_HP !== U ? BRAWL_HERO_HP : 100,
            roundLimit: typeof BRAWL_ROUND_LIMIT !== U ? BRAWL_ROUND_LIMIT : 24,
            shnyrHp: typeof BRAWL_SHNYR_HP !== U ? BRAWL_SHNYR_HP : 40,
            shnyrKnife: typeof BRAWL_SHNYR_KNIFE !== U ? BRAWL_SHNYR_KNIFE : 7,
            shnyrHopPct: typeof BRAWL_SHNYR_HOP_PCT !== U ? BRAWL_SHNYR_HOP_PCT : 90,
            rotterHp: typeof BRAWL_ROTTER_HP !== U ? BRAWL_ROTTER_HP : 72,
            tiboHp: typeof BRAWL_TIBO_HP !== U ? BRAWL_TIBO_HP : 130,
            rotterBodyPct: typeof BRAWL_ROTTER_BODY_PCT !== U ? BRAWL_ROTTER_BODY_PCT : 50,
            rotterSpit: typeof BRAWL_ROTTER_SPIT !== U ? BRAWL_ROTTER_SPIT : 6,
            rotterSwing: typeof BRAWL_ROTTER_SWING !== U ? BRAWL_ROTTER_SWING : 22,
            rotterWindupPct: typeof BRAWL_ROTTER_WINDUP_PCT !== U ? BRAWL_ROTTER_WINDUP_PCT : 50,
            rotterHabit: typeof BRAWL_ROTTER_HABIT !== U ? BRAWL_ROTTER_HABIT : 2,
            shadeHp: typeof BRAWL_SHADE_HP !== U ? BRAWL_SHADE_HP : 66,
            shadeSword: typeof BRAWL_SHADE_SWORD !== U ? BRAWL_SHADE_SWORD : 10,
            shadeReadPct: typeof BRAWL_SHADE_READ_PCT !== U ? BRAWL_SHADE_READ_PCT : 85,
            shadeFleePct: typeof BRAWL_SHADE_FLEE_PCT !== U ? BRAWL_SHADE_FLEE_PCT : 30,
            // the deep tiers (#82): Lore/worldbuilding/systems/bestiariy.md
            wardenHp: typeof BRAWL_WARDEN_HP !== U ? BRAWL_WARDEN_HP : 78,
            wardenClub: typeof BRAWL_WARDEN_CLUB !== U ? BRAWL_WARDEN_CLUB : 11,
            wardenJab: typeof BRAWL_WARDEN_JAB !== U ? BRAWL_WARDEN_JAB : 4,
            wardenHeadPct: typeof BRAWL_WARDEN_HEAD_PCT !== U ? BRAWL_WARDEN_HEAD_PCT : 50,
            wardenBodyPct: typeof BRAWL_WARDEN_BODY_PCT !== U ? BRAWL_WARDEN_BODY_PCT : 70,
            chainedHp: typeof BRAWL_CHAINED_HP !== U ? BRAWL_CHAINED_HP : 84,
            chainedSweep: typeof BRAWL_CHAINED_SWEEP !== U ? BRAWL_CHAINED_SWEEP : 6,
            chainedRagePct: typeof BRAWL_CHAINED_RAGE_PCT !== U ? BRAWL_CHAINED_RAGE_PCT : 200,
            facelessHp: typeof BRAWL_FACELESS_HP !== U ? BRAWL_FACELESS_HP : 50,
            facelessStab: typeof BRAWL_FACELESS_STAB !== U ? BRAWL_FACELESS_STAB : 8,
            facelessDodgePct: typeof BRAWL_FACELESS_DODGE_PCT !== U ? BRAWL_FACELESS_DODGE_PCT : 50,
            drownedHp: typeof BRAWL_DROWNED_HP !== U ? BRAWL_DROWNED_HP : 84,
            drownedSlam: typeof BRAWL_DROWNED_SLAM !== U ? BRAWL_DROWNED_SLAM : 21,
            drownedLegsPct: typeof BRAWL_DROWNED_LEGS_PCT !== U ? BRAWL_DROWNED_LEGS_PCT : 0,
            communicantHp: typeof BRAWL_COMMUNICANT_HP !== U ? BRAWL_COMMUNICANT_HP : 58,
            communicantHug: typeof BRAWL_COMMUNICANT_HUG !== U ? BRAWL_COMMUNICANT_HUG : 7,
            communicantBite: typeof BRAWL_COMMUNICANT_BITE !== U ? BRAWL_COMMUNICANT_BITE : 9,
            communicantHugPct: typeof BRAWL_COMMUNICANT_HUG_PCT !== U ? BRAWL_COMMUNICANT_HUG_PCT : 55,
            scribeHp: typeof BRAWL_SCRIBE_HP !== U ? BRAWL_SCRIBE_HP : 70,
            scribeStylus: typeof BRAWL_SCRIBE_STYLUS !== U ? BRAWL_SCRIBE_STYLUS : 12,
            scribeSeal: typeof BRAWL_SCRIBE_SEAL !== U ? BRAWL_SCRIBE_SEAL : 6,
            execHp: typeof BRAWL_EXEC_HP !== U ? BRAWL_EXEC_HP : 116,
            execChop: typeof BRAWL_EXEC_CHOP !== U ? BRAWL_EXEC_CHOP : 12,
            execBlow: typeof BRAWL_EXEC_BLOW !== U ? BRAWL_EXEC_BLOW : 38,
            execBodyPct: typeof BRAWL_EXEC_BODY_PCT !== U ? BRAWL_EXEC_BODY_PCT : 60,
            gateHp: typeof BRAWL_GATE_HP !== U ? BRAWL_GATE_HP : 150,
            gateLash: typeof BRAWL_GATE_LASH !== U ? BRAWL_GATE_LASH : 8,
            gateHeavy: typeof BRAWL_GATE_HEAVY !== U ? BRAWL_GATE_HEAVY : 26,
            renyeHp: typeof BRAWL_RENYE_HP !== U ? BRAWL_RENYE_HP : 140,
            collectorHp: typeof BRAWL_COLLECTOR_HP !== U ? BRAWL_COLLECTOR_HP : 120,
            collectorBlow: typeof BRAWL_COLLECTOR_BLOW !== U ? BRAWL_COLLECTOR_BLOW : 12,
            collectorInterest: typeof BRAWL_COLLECTOR_INTEREST !== U ? BRAWL_COLLECTOR_INTEREST : 6,
            collectorFine: typeof BRAWL_COLLECTOR_FINE !== U ? BRAWL_COLLECTOR_FINE : 6,
            judgeHp: typeof BRAWL_JUDGE_HP !== U ? BRAWL_JUDGE_HP : 170,
            judgeMulPct: typeof BRAWL_JUDGE_MUL_PCT !== U ? BRAWL_JUDGE_MUL_PCT : 115,
            // PT 2026-11-20 Стойкость and initiative
            heroPosture: typeof BRAWL_HERO_POSTURE !== U ? BRAWL_HERO_POSTURE : 40,
            foePosturePct: typeof BRAWL_FOE_POSTURE_PCT !== U ? BRAWL_FOE_POSTURE_PCT : 50,
            postureCostPct: typeof BRAWL_POSTURE_COST_PCT !== U ? BRAWL_POSTURE_COST_PCT : 100,
            postureRegen: typeof BRAWL_POSTURE_REGEN !== U ? BRAWL_POSTURE_REGEN : 4,
            postureAfterPct: typeof BRAWL_POSTURE_AFTER_PCT !== U ? BRAWL_POSTURE_AFTER_PCT : 50,
            brokenHitPct: typeof BRAWL_BROKEN_HIT_PCT !== U ? BRAWL_BROKEN_HIT_PCT : 150,
            finishBossPct: typeof BRAWL_FINISH_BOSS_PCT !== U ? BRAWL_FINISH_BOSS_PCT : 30,
            initDie: typeof BRAWL_INIT_DIE !== U ? BRAWL_INIT_DIE : 6,
            initKnife: typeof BRAWL_INIT_KNIFE !== U ? BRAWL_INIT_KNIFE : 1,
            initHeavy: typeof BRAWL_INIT_HEAVY !== U ? BRAWL_INIT_HEAVY : -1,
            initReach: typeof BRAWL_INIT_REACH !== U ? BRAWL_INIT_REACH : 3,
            initCutPct: typeof BRAWL_INIT_CUT_PCT !== U ? BRAWL_INIT_CUT_PCT : 50,
            // PT 2026-11-20 the D&D 5 rules
            dnd: typeof BRAWL_DND !== U ? BRAWL_DND : 0,
            dndHeroHp: typeof BRAWL_DND_HERO_HP !== U ? BRAWL_DND_HERO_HP : 30,
            str: typeof BRAWL_HERO_STR !== U ? BRAWL_HERO_STR : 16,
            dex: typeof BRAWL_HERO_DEX !== U ? BRAWL_HERO_DEX : 14,
            con: typeof BRAWL_HERO_CON !== U ? BRAWL_HERO_CON : 14,
            prof: typeof BRAWL_PROF !== U ? BRAWL_PROF : 2,
            heroAc: typeof BRAWL_HERO_AC !== U ? BRAWL_HERO_AC : 13,
            shieldAc: typeof BRAWL_SHIELD_AC !== U ? BRAWL_SHIELD_AC : 2,
            guardAc: typeof BRAWL_GUARD_AC !== U ? BRAWL_GUARD_AC : 5,
            parryAc: typeof BRAWL_PARRY_AC !== U ? BRAWL_PARRY_AC : 2,
            parryFinesse: typeof BRAWL_PARRY_FINESSE !== U ? BRAWL_PARRY_FINESSE : 0,
            dmgScale: typeof BRAWL_DND_DMG_SCALE !== U ? BRAWL_DND_DMG_SCALE : 0.27,
            initOnce: typeof BRAWL_INIT_ONCE !== U ? BRAWL_INIT_ONCE : 0
        };
    },

    // A fresh fight. opts: { seed?, hero? — carried over from a series { hp, belt }, kit? — BRAWL_KITS id
    // (default: a sword, the other hand free), hands? — the items in the hands (default: each of the
    // kit's refs — the item itself, or its group's first item), script? — forced enemy orders (tests):
    // [{ act, strikes: [{ zone, dmg, heavy? }], block, half?, windup? }] }.
    start(enemyId, opts) {
        const o = opts || {}, p = this.params(), e = BRAWL_ENEMIES[enemyId];
        if (!e) throw new Error('Brawl: unknown enemy ' + enemyId);
        // 2026-11-26 a fed hero comes down with more (Sortie.eat): the sortie's own maximum
        const c = o.hero || null, dnd = o.dnd != null ? !!o.dnd : !!p.dnd, heroMax = c && c.hpMax > 0 ? c.hpMax : dnd ? p.dndHeroHp : p.heroHp;
        // PT 2026-11-20: the Shade of a sortie is the hero himself (opts.mirror — the hands he died with)
        const mirror = dnd && o.mirror ? this.mirrorOf(o.mirror) : null;
        const stats = dnd ? mirror || this.statsOf(enemyId) : null;
        const s = {
            enemyId, phase: 'choose', round: 1, rng: (o.seed >>> 0) || 1, dnd,
            /** @type {number[] | null} tests: the dice that fall next (d20s and damage dice, in order) */
            rolls: o.rolls ? o.rolls.slice() : null,
            hero: {
                hp: c ? Math.min(c.hp, heroMax) : heroMax, hpMax: heroMax, timeouts: 0,
                /** @type {{ id: string, left: number[] }[]} the remedies at work: their parts still to come, one an exchange */
                regen: c && c.regen ? c.regen.map(BRAWL_HEAL.copy) : [],
                /** @type {Record<string, number>} D&D conditions: prone, poisoned, restrained → exchanges left */
                cond: {},
                kit: BRAWL_KITS[o.kit] ? o.kit : BRAWL_KITS['swords+fists'] ? 'swords+fists' : Object.keys(BRAWL_KITS)[0],
                /** @type {string[]} the items in the hands: they strike with their own numbers */
                items: [],
                /** @type {Record<string, number>} 2026-11-25 the worn armour: what it adds to the armor class of a zone; slow — what it takes from the initiative */
                armor: Object.assign({}, o.armor || {}), slow: o.slow || 0,
                // 2026-11-28 the townsfolk's goods (Goods.js, sortie.boons): to hit, initiative and armor class from Карма's table,
                // wounds that do not open (her sbiten), the weapons Радим sharpened; a scroll read in this fight adds its own
                hitPlus: (o.boons && o.boons.hit) || 0, initPlus: (o.boons && o.boons.init) || 0, acPlus: (o.boons && o.boons.ac) || 0,
                ward: (o.boons && o.boons.ward) || 0, warded: false, honed: (o.honed || []).slice(),
                /** @type {Record<string, number>} stance id → exchanges before it is ready again */
                cool: {},
                skip: 0,                   // exchanges the hero sits out (after «Всем весом»)
                /** @type {Record<string, number>} consumable id → how many are left on the belt */
                belt: c && c.belt ? Object.assign({}, c.belt) : Object.fromEntries(BRAWL_BELT.map(id => [id, BRAWL_ITEM_DB[id].count == null ? 1 : BRAWL_ITEM_DB[id].count]))
            },
            foe: {
                hp: stats ? stats.hp : p[e.hp], hpMax: stats ? stats.hp : p[e.hp], lastBlock: '', windup: '', flee: 0, fleeing: false, caught: false,
                /** @type {Record<string, number>} */
                cond: {},
                /** @type {any} the hero's own stat block and weapon for the Shade (PT 2026-11-20), or null */
                mirror,
                /** @type {any} the order fixed for this exchange: hidden from the hero except its tell */
                plan: null
            },
            script: o.script ? o.script.slice() : null,
            /** @type {{ who: string, hero: number, foe: number } | null} this exchange's initiative (PT 2026-11-20) */
            init: null,
            fixInit: o.init || '',         // tests: 'hero' | 'foe' | 'both' instead of the roll
            /** @type {any[]} every resolved exchange, oldest first */
            history: [],
            taken: 0, dealt: 0, mutual: false, limit: false
        };
        const kit = BRAWL_KITS[s.hero.kit];
        s.hero.items = o.hands && o.hands.length ? o.hands.filter(Boolean).slice(0, 2) : kit ? kit.hands.map(r => (BRAWL_ITEMS[r] ? r : BRAWL_GROUP_BASE[r] || r)) : [];
        this.hurtOn(s.hero, o.hurt, o.boons && o.boons.tied);
        this.ensure(s);
        this.plan(s);
        return s;
    },

    // --- Wounds (2026-11-26, the author's list 26) ---------------------------------------------------
    // A blow that crits, or a heavy one that takes WOUND_HEAVY_PCT of his HP at once, leaves a wound where it
    // landed, one a zone: the head and the body keep WOUND_AC less armor class, a wounded arm strikes
    // WOUND_DMG weaker, a wounded leg is WOUND_SLOW slower to the initiative. It stays after the fight and the
    // sortie (profile.hurt) till Веда sews it up (Sortie.mend); a bed does not heal it, the Seal does at a death.
    WOUNDS: {
        head: { name: 'рана головы', short: 'голова', what: 'КД головы' },
        body: { name: 'рана в боку', short: 'бок', what: 'КД корпуса' },
        arms: { name: 'рана руки', short: 'рука', what: 'удары слабее' },
        legs: { name: 'рана ноги', short: 'нога', what: 'медленнее в размене' }
    },

    woundParams() {
        const U = 'undefined';
        return {
            ac: typeof WOUND_AC !== U ? WOUND_AC : 2,
            dmg: typeof WOUND_DMG !== U ? WOUND_DMG : 1,
            slow: typeof WOUND_SLOW !== U ? WOUND_SLOW : 2,
            heavyPct: typeof WOUND_HEAVY_PCT !== U ? WOUND_HEAVY_PCT : 25
        };
    },

    // The wounds into the hero's record of a fight: what they take off him (on top of his armour). tied — the zones a
    // tourniquet holds (2026-11-28, Goods.js): the wound is there, it does not hinder.
    hurtOn(h, hurt, tied) {
        h.hurt = {};
        h.weak = 0;
        for (const z of Object.keys(hurt || {})) if (hurt[z] && this.WOUNDS[z]) { if ((tied || []).includes(z)) h.hurt[z] = 1; else this.wound(h, z); }
    },

    // One wound more (none twice in a zone): false if the zone has one already.
    wound(h, zone) {
        const W = this.woundParams();
        if (!h.hurt) h.hurt = {};
        if (h.hurt[zone] || !this.WOUNDS[zone]) return false;
        h.hurt[zone] = 1;
        if (zone === 'head' || zone === 'body') h.armor = Object.assign({}, h.armor, { [zone]: ((h.armor || {})[zone] || 0) - W.ac });
        if (zone === 'arms') h.weak = (h.weak || 0) + W.dmg;
        if (zone === 'legs') h.slow = (h.slow || 0) + W.slow;
        return true;
    },

    // Fields a fight saved before PT 2026-11-20 lacks (a sortie written mid-fight): Стойкость full,
    // nobody broken, the initiative's own dice.
    ensure(s) {
        const p = this.params(), h = s.hero, f = s.foe;
        if (h.postureMax == null) { h.postureMax = Math.max(1, Math.round(p.heroPosture * this.scale(s))); h.posture = h.postureMax; h.broken = false; }
        if (!h.cond) h.cond = {};
        if (!f.cond) f.cond = {};
        if (f.postureMax == null && f.mirror) { f.postureMax = h.postureMax; f.posture = f.postureMax; f.broken = false; }
        if (f.postureMax == null) {
            const own = BRAWL_ENEMIES[s.enemyId] && BRAWL_ENEMIES[s.enemyId].posture;
            f.postureMax = Math.max(1, Math.round(f.hpMax * (own || p.foePosturePct) / 100));
            f.posture = f.postureMax;
            f.broken = false;
        }
        if (s.irng == null) s.irng = ((s.rng ^ 0x9E3779B9) >>> 0) || 7;
        if (s.init === undefined) s.init = null;
    },

    // The hit points of this fight against the «Зоны» ones (D&D: 30 / 100): Стойкость and its return scale with it.
    scale(s) {
        const p = this.params();
        return s.dnd ? p.dndHeroHp / p.heroHp : 1;
    },

    regen(s) {
        return Math.max(1, Math.round(this.params().postureRegen * this.scale(s)));
    },

    // --- The dice (PT 2026-11-20, D&D 5) ------------------------------------------------------

    // An enemy's stat block: BRAWL_DND_STATS, or one made from his «Зоны» numbers.
    statsOf(enemyId) {
        const p = this.params(), e = BRAWL_ENEMIES[enemyId];
        const own = typeof BRAWL_DND_STATS !== 'undefined' ? BRAWL_DND_STATS[enemyId] : null;
        return own || { ac: 12, hp: Math.max(4, Math.round(p[e.hp] * 0.4)), atk: 4, dex: 0, save: 1 };
    },

    mod(score) {
        return Math.floor((score - 10) / 2);
    },

    // The hero's stat block with these hands (the Shade, PT 2026-11-20): his hit points, armor class
    // (a shield +2), bonus to hit and damage by the main blow of the kit, as the balance has it.
    mirrorOf(m) {
        const p = this.params(), r = m.r || 'fist', l = m.l || 'fist';
        const items = this.handsOf(r) === 2 ? [r] : this.handsOf(l) === 2 ? [l] : [r, l];
        const kit = BRAWL_KITS[this.kitKey(r, l)];
        const st = kit.stances.find(x => x.a >= 1 && x.b >= 1) || kit.stances.find(x => x.a >= 1) || kit.stances[0];
        const b = this.blow(st, 0, items), w = this.weapon(b.w, items), shield = items.some(x => this.groupOf(x) === 'shields');
        // a, span: the stance's blows, so the Shade strikes as often as the hero did with these hands
        return { r, l, items, w: b.w, a: st.a || 1, span: !!st.span, dice: w.dice + (w.mod > 0 ? '+' + w.mod : w.mod < 0 ? String(w.mod) : ''), mul: b.dmul,
            ac: p.heroAc + (shield ? p.shieldAc : 0), armor: Object.assign({}, m.armor || {}), hp: p.dndHeroHp, atk: w.hit, dex: this.mod(p.dex) - (m.slow || 0), save: p.prof + this.mod(p.str), dmg: 1 };
    },

    // How much of the hero's blows (their damage and their weight on his Стойкость) this enemy takes
    // with the kit in the hero's hands (BRAWL_DND_VS, 2026-11-22: the user's ladder against the first
    // tier's enemies; the deep tiers have none and stay as hard as they were). 1 — no correction.
    vsFactor(s) {
        const own = s && s.dnd && !(s.foe && s.foe.mirror) && typeof BRAWL_DND_VS !== 'undefined' ? BRAWL_DND_VS[s.enemyId] : null;
        const k = own ? own[s.hero.kit] : null;
        return k > 0 ? k : 1;
    },

    // The stat block the enemy of this fight fights with: the hero's own for the Shade, else his.
    foeStats(s) {
        return (s.foe && s.foe.mirror) || this.statsOf(s.enemyId);
    },

    // One die of n sides: the test's queue first (s.rolls), else the fight's seeded dice.
    die(s, n) {
        if (s.rolls && s.rolls.length) return s.rolls.shift();
        return 1 + Math.min(n - 1, Math.floor(this.rand(s) * n));
    },

    // d20 with advantage (adv > 0: two, the higher) or disadvantage (adv < 0: the lower).
    d20(s, adv) {
        const a = this.die(s, 20);
        if (!adv) return { nat: a, nats: [a] };
        const b = this.die(s, 20);
        return { nat: adv > 0 ? Math.max(a, b) : Math.min(a, b), nats: [a, b] };
    },

    // '2d6+3' → { n: 2, d: 6, m: 3 }; '1' → { n: 0, d: 0, m: 1 }.
    parseDice(expr) {
        const x = /^\s*(?:(\d*)d(\d+))?\s*([+-]\s*\d+)?\s*$/.exec(String(expr || '0').replace(/\s+/g, ''));
        if (!x) return { n: 0, d: 0, m: Number(expr) || 0 };
        if (!x[2]) return { n: 0, d: 0, m: Number(String(expr).replace(/\s+/g, '')) || 0 };
        return { n: x[1] === '' ? 1 : Number(x[1]), d: Number(x[2]), m: x[3] ? Number(x[3].replace(/\s+/g, '')) : 0 };
    },

    avgDice(expr) {
        const x = this.parseDice(expr);
        return x.n * (x.d + 1) / 2 + x.m;
    },

    // The dice rolled; crit — the dice twice (not the modifier).
    rollDice(s, expr, crit) {
        const x = this.parseDice(expr);
        let t = x.m;
        for (let k = 0; k < x.n * (crit ? 2 : 1); k++) t += this.die(s, x.d);
        return t;
    },

    // Dice with this average: d6 or d8, as many as the number needs, and a modifier.
    diceFor(avg) {
        if (avg <= 1.5) return '1';
        const n = Math.max(1, Math.round(avg / 5.5)), d = avg / n <= 5 ? (avg / n <= 3.2 ? 4 : 6) : 8, m = Math.round(avg - n * (d + 1) / 2);
        return n + 'd' + d + (m > 0 ? '+' + m : m < 0 ? String(m) : '');
    },

    // An enemy blow of the «Зоны» number n as D&D dice (st — his stat block: its own damage factor).
    foeDice(n, st) {
        return this.diceFor(n * this.params().dmgScale * (st && st.dmg ? st.dmg : 1));
    },

    // A number of the plans' texts (the Collector names his collection) in this fight's terms.
    dmgText(s, n) {
        if (s && s.foe && s.foe.mirror) return s.foe.mirror.dice;
        return s && s.dnd ? this.foeDice(n, this.statsOf(s.enemyId)) : String(n);
    },

    // The hero's weapon under the D&D rules: its die (versatile — the bigger one when the other hand
    // is free), the modifier (Сила; finesse — the better of Сила and Ловкость), the bonus to hit.
    weapon(w, items) {
        const p = this.params(), it = BRAWL_ITEMS[w] || BRAWL_ITEM_DB[w] || {}, props = String(it.props || '').split(/[\s,]+/);
        const str = this.mod(p.str), dex = this.mod(p.dex), finesse = props.includes('фехтовальное');
        const ab = finesse ? Math.max(str, dex) : str;
        const free = (items || []).filter(x => x !== w && x !== 'fist').length === 0 && this.handsOf(w) === 1;
        const dice = it.vers && free ? it.vers : it.dice || '1';
        return { dice, mod: ab, hit: p.prof + ab, dtype: it.dtype || '', heavy: props.includes('тяжёлое'), light: props.includes('лёгкое'), reach: props.includes('досягаемость'), finesse };
    },

    // Which hand strikes the i-th blow of a stance (0 — right, 1 — left): as blowItem picks the item.
    // D&D: a blow of the other hand (two weapons) adds no positive ability modifier to its damage.
    blowHand(st, i, items) {
        const list = items || [], ref = st.blows[Math.min(i, st.blows.length - 1)].w;
        if (BRAWL_ITEMS[ref]) return list[0] === ref ? 0 : Math.max(0, list.indexOf(ref));
        const idx = [];
        list.forEach((x, k) => { if (BRAWL_ITEMS[x] && BRAWL_ITEMS[x].group === ref) idx.push(k); });
        if (!idx.length) return 0;
        let n = 0;
        for (let k = 0; k < i; k++) if (st.blows[Math.min(k, st.blows.length - 1)].w === ref) n++;
        return idx[n % idx.length];
    },

    // The hero's armor class: the jerkin and Ловкость, a shield in a hand; in a zone — the armour worn there too.
    heroAc(s, zone) {
        const p = this.params();
        return p.heroAc + (s.hero.items.some(x => this.groupOf(x) === 'shields') ? p.shieldAc : 0) + ((zone && s.hero.armor && s.hero.armor[zone]) || 0) + (s.hero.acPlus || 0);
    },

    // The enemy's: his own, and in a zone the armour there (the Shade wears what the hero died in).
    foeAc(s, zone) {
        const st = this.foeStats(s);
        return st.ac + ((zone && st.armor && st.armor[zone]) || 0);
    },

    groupOf(id) {
        return BRAWL_ITEMS[id] ? BRAWL_ITEMS[id].group : BRAWL_GROUPS[id] ? id : '';
    },

    // Advantage of a blow: + the target down, held or knocked off balance (or open in a wind-up), −
    // the striker down, held or poisoned, or struck first this exchange; both — they cancel.
    advantage(target, striker, extra) {
        let up = !!(target.cond.prone || target.cond.restrained || target.broken), down = !!(striker.cond.prone || striker.cond.restrained || striker.cond.poisoned || striker.cond.blinded);
        for (const x of extra || []) { if (x > 0) up = true; if (x < 0) down = true; }
        return up === down ? 0 : up ? 1 : -1;
    },

    // A saving throw: d20 + bonus against the difficulty.
    save(s, bonus, dc) {
        const r = this.die(s, 20);
        return { nat: r, total: r + bonus, dc, ok: r + bonus >= dc };
    },

    // The initiative's own dice: the enemy's habit keeps its rolls whatever the dice of initiative do.
    irand(s) {
        let t = (s.irng = (s.irng + 0x6D2B79F5) >>> 0);
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },

    // What the gear adds to the hero's initiative: a knife is quick, a two-handed weapon and heavy armour slow.
    // (2026-12-02, #129) A spear or a polearm reaches first (the D&D rules: initReach on the d20).
    initBonus(s) {
        const p = this.params();
        let knife = 0, heavy = 0, reach = 0;
        for (const id of s.hero.items) {
            if (BRAWL_ITEMS[id] && BRAWL_ITEMS[id].group === 'knives') knife = p.initKnife;
            if (this.handsOf(id) === 2) heavy = p.initHeavy;
            if (s.dnd && BRAWL_REACH_GROUPS.includes(this.groupOf(id))) reach = p.initReach;
        }
        return knife + heavy + reach - (s.hero.slow || 0) + (s.hero.initPlus || 0);
    },

    // (2026-12-02, #129) What a weapon of its group does that no other does, in words (the D&D rules;
    // '' — nothing of its own): the heavy hammers knock down with any blow that lands, the spears and the
    // polearms reach first, the maces go through a helmet and mail.
    weaponRule(id) {
        const g = this.groupOf(id), p = this.params();
        if (g === 'mauls') return 'Тяжёлый молот: каждый попавший удар сбивает с ног, если враг не устоит (спасбросок Силы)';
        if (BRAWL_REACH_GROUPS.includes(g)) return 'Достаёт первым: +' + p.initReach + ' к инициативе' + (this.handsOf(id) === 2 ? ' (двуручное отнимает ' + -p.initHeavy + ')' : '');
        if (g === 'maces') return 'Булава: шлем и кольчуга её не держат, удар идёт целиком';
        return '';
    },

    // A mace's blow into a zone where the enemy wears metal (BRAWL_HARD_ARMOR): the armour takes none of it.
    armorPierced(s, zone, w) {
        const e = BRAWL_ENEMIES[s.enemyId];
        return !!(w && s.dnd && e && e.armor[zone] && BRAWL_HARD_ARMOR.includes(e.armor[zone]) && this.groupOf(w) === 'maces');
    },

    // This exchange's initiative, rolled in secret before the choice: a die for each side plus the
    // hands and the enemy's own; the higher strikes first, a tie — at once. Broken — never his.
    // forced — a scripted order's (tests: at once unless it says).
    initiative(s, forced) {
        const p = this.params(), e = BRAWL_ENEMIES[s.enemyId];
        const fix = forced || s.fixInit;
        if (s.foe.broken) s.init = { who: 'hero', hero: 0, foe: 0 };
        else if (s.hero.broken) s.init = { who: 'foe', hero: 0, foe: 0 };
        else if (fix) s.init = { who: fix, hero: 0, foe: 0 };
        else if (s.dnd && p.initOnce && s.initRoll) s.init = Object.assign({}, s.initRoll);
        else if (s.dnd) {
            // d20 + Ловкость (+ the hands, as before), each side; the higher strikes first
            const d20 = () => 1 + Math.floor(this.irand(s) * 20);
            const hero = d20() + this.mod(p.dex) + this.initBonus(s), foe = d20() + this.foeStats(s).dex;
            s.init = { who: hero > foe ? 'hero' : foe > hero ? 'foe' : 'both', hero, foe };
            s.initRoll = Object.assign({}, s.init);
        } else {
            const die = () => 1 + Math.floor(this.irand(s) * p.initDie);
            const hero = die() + this.initBonus(s), foe = die() + (e.init || 0);
            s.init = { who: hero > foe ? 'hero' : foe > hero ? 'foe' : 'both', hero, foe };
        }
        return s.init;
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

    // Why the hero cannot use this consumable now ('' — he can): none left, full HP. 2026-11-22: at any
    // moment, a skipped exchange too.
    // 2026-11-28 a belt thing with an effect (Goods.js): only the fight's ones, the scroll of strength once a fight.
    whyNoUse(s, id) {
        const h = s.hero, it = BRAWL_ITEM_DB[id];
        if (!it || !(it.heal > 0 || it.effect)) return 'это не снадобье';
        if (!(h.belt[id] > 0)) return 'на поясе не осталось';
        if (it.effect) {
            if (!['blind', 'ward', 'fire'].includes(it.effect)) return it.effect === 'recall' ? 'в бою не прочесть, он сработает сам при смертельном ударе' : 'это не для боя';
            if (it.effect === 'ward' && h.warded) return 'свиток уже действует';
            return '';
        }
        if (h.hp >= h.hpMax) return 'здоровье полное';
        return '';
    },

    // 2026-11-28 a fight's belt thing at work, before the blows (Goods.js): the powder — the enemy strikes at a disadvantage
    // this exchange and the next (D&D), the scroll of strength — armor class till the fight ends, the scroll of heat —
    // fire dice at once. Returns its event.
    useEffect(s, id, ev) {
        const it = BRAWL_ITEM_DB[id], h = s.hero, f = s.foe, U = 'undefined';
        const n = { blind: typeof BLIND_EXCHANGES !== U ? BLIND_EXCHANGES : 2, ward: typeof WARD_SCROLL_AC !== U ? WARD_SCROLL_AC : 2, fire: typeof FIRE_SCROLL_DICE !== U ? FIRE_SCROLL_DICE : 2 };
        const x = { type: 'item', item: id, effect: it.effect, dmg: 0, n: 0 };
        if (it.effect === 'blind') { f.cond.blinded = Math.max(f.cond.blinded || 0, n.blind); x.n = n.blind; }
        if (it.effect === 'ward') { h.acPlus = (h.acPlus || 0) + n.ward; h.warded = true; x.n = n.ward; }
        if (it.effect === 'fire') { x.dmg = Math.min(f.hp, this.rollDice(s, n.fire + 'd6', false)); f.hp -= x.dmg; s.dealt += x.dmg; }
        ev.push(x);
        return x;
    },

    // the remedies at work (BrawlData.js BRAWL_HEAL: the sortie heals the same way)
    tickRegen(h) { return BRAWL_HEAL.tick(h); },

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
            cleave: b.pierce != null ? b.pierce : it.cleave || 0,
            // D&D (PT 2026-11-20): the blow's own multiplier of the dice rules, else the «Зоны» one
            dmul: b.dmul != null ? b.dmul : b.mul == null ? 1 : b.mul };
    },

    // % of a blow this enemy's zone takes (the Rotter's slimy belly — 50). w — the striking item: a mace
    // goes through metal (armorPierced), not through slime or water.
    zonePct(s, zone, w) {
        const e = BRAWL_ENEMIES[s.enemyId], pl = s.foe && s.foe.plan;
        const base = e.armor[zone] && !this.armorPierced(s, zone, w) ? this.params()[e.armor[zone]] : 100;
        // this exchange's own softening (the Faceless sways away from the zones by his guard)
        return pl && pl.soft && pl.soft[zone] != null ? Math.round(base * pl.soft[zone] / 100) : base;
    },

    // What the stance's i-th blow does to this zone if it is not blocked (no crit, no bonus).
    strikeDmg(s, zone, st, i) {
        const x = this.blow(st || this.stance(s, ''), i || 0, s.hero.items);
        if (s.dnd) {
            const w = this.weapon(x.w, s.hero.items);
            return Math.round((this.avgDice(w.dice) + w.mod) * x.dmul * this.zonePct(s, zone, x.w) / 100);
        }
        return Math.round(x.dmg * this.zonePct(s, zone, x.w) / 100);
    },

    // A stance in a few words with these items in the hands (the fight, the hero window): its blows (item
    // and damage; a sweep — into adjacent zones), a knife's crit, the bonus, its guard, its rest and
    // the turn it costs; long — also how much a blow cuts through his guard.
    stanceNote(st, long, items) {
        const parts = [], dnd = !!this.params().dnd, p = this.params();
        if (st.a) {
            const bl = [];
            for (let i = 0; i < st.a; i++) bl.push(this.blow(st, i, items || []));
            // D&D (PT 2026-11-20): the die and the modifier instead of the «Зоны» number
            const roll = (x) => { const w = this.weapon(x.w, items || []); return w.dice + (w.mod > 0 ? '+' + w.mod : w.mod < 0 ? String(w.mod) : ''); };
            const name = (x) => ((BRAWL_ITEMS[x.w] || {}).short || x.w) + ' ' + (dnd ? roll(x) : Math.round(x.dmg));
            const blows = bl.every(x => name(x) === name(bl[0])) ? (st.a > 1 ? st.a + '×' : '') + name(bl[0]) : bl.map(name).join(' + ');
            parts.push(st.span ? blows + ' в соседние' : blows);
            const crit = Math.max(...bl.map(x => x.crit)), cleave = Math.max(...bl.map(x => x.cleave));
            if (crit > 0) parts.push((crit >= 100 ? 'всегда крит' : 'крит ' + crit + '%') + (st.critAll && st.a > 1 ? ', если все прошли' : ''));
            if (st.all) parts.push('все прошли ×' + String(st.all).replace('.', ','));
            if (long && cleave) parts.push(dnd ? 'его блок слабее на ' + Math.round(p.guardAc * cleave / 100) + ' КД' : 'в его блок — ' + cleave + '% удара');
        }
        if (st.b) {
            const g = st.guard != null ? st.guard : 100;
            if (dnd) parts.push((st.b > 1 ? st.b + ' блока' : 'блок') + ' +' + Math.round(p.guardAc * g / 100) + ' КД');
            else parts.push(g < 100 ? (st.b > 1 ? 'блоки ' : 'блок ') + g + '%' : st.a ? (st.b > 1 ? '2 блока' : 'блок') : 'блоки полные');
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
        const action = use && !this.isBonus(s, use);         // 2026-11-22: no remedy takes the blows any more (isBonus)
        const st = order.stance ? this.readyStance(s, order.stance) : this.fit(s, action ? [] : list(order.atk), list(order.block)) || this.readyStance(s, '');
        let atk = list(order.atk).slice(0, st.a);
        if (st.span && st.a && atk.length) {        // nothing marked: no blow (2026-11-22)
            const idx = atk.map(z => BRAWL_ZONES.indexOf(z)).sort((x, y) => x - y);
            const adjacent = idx.length === st.a && idx.every((x, i) => i === 0 || x === idx[i - 1] + 1);
            atk = adjacent ? idx.map(x => BRAWL_ZONES[x]) : this.spanFrom(atk[0] || 'arms', st.a);
        }
        return { st, atk: action ? [] : atk, block: list(order.block).slice(0, st.b), use };
    },

    // Does the belt's item leave the blows (2026-11-22: every remedy, under any rules — no penalty)?
    isBonus(s, id) {
        const it = BRAWL_ITEM_DB[id];
        return !!(it && (it.heal > 0 || it.effect));
    },

    // Can this enemy's weapon reach the zone at all (a short shnyr never reaches the head)?
    reaches(s, zone) {
        return BRAWL_ENEMIES[s.enemyId].reach.includes(zone);
    },

    // What the hero sees of the enemy's fixed order: the pose and its tell. act/half only when the
    // habit shows them on the body (a wind-up, a swing, backing away).
    visible(s) {
        const f = s.foe, pl = f.plan || {};
        return { pose: pl.pose || '', tell: pl.tell || '', act: pl.open ? pl.act : '', half: pl.open ? pl.half || '' : '', flee: f.flee,
            zones: pl.open && pl.named ? pl.named.slice() : pl.open && pl.exact ? pl.strikes.map(k => k.zone) : [],
            init: s.init ? s.init.who : 'both', broken: !!f.broken, reeling: !!s.hero.broken };
    },

    // --- The enemy's order (fixed before the hero chooses; never reads the current clicks) -----

    plan(s) {
        const e = BRAWL_ENEMIES[s.enemyId];
        let pl, forced = '';
        if (s.foe.broken) {
            // his Стойкость broke (PT 2026-11-20): on his knees, open — the hero finishes him off
            pl = { act: 'broken', strikes: [], block: '', pose: 'broken', open: true, tell: 'Стойкость сломлена: не бьёт и не закрывается' };
        } else if (s.script && s.script.length) {
            const x = s.script.shift();
            if (x.windup) s.foe.windup = x.windup;
            pl = Object.assign({ act: 'strike', strikes: [], block: '', pose: e.pose, tell: '', open: false }, x);
            pl.strikes = (x.strikes || []).map(k => Object.assign({}, k));
            forced = x.init || 'both';
        } else pl = this[BRAWL_PLANS[e.ai] || 'planShade'](s);
        s.foe.plan = pl;
        this.initiative(s, forced);
    },

    // Two knives into two different zones he can reach (the first mostly low). The guard hops:
    // what he covered last exchange stays open (shnyrHopPct), otherwise any zone.
    planShnyr(s, reach) {
        const p = this.params(), f = s.foe, e = BRAWL_ENEMIES.shnyr;
        const k1 = this.pickW(s, e.knife1);
        const k2 = this.pick(s, (reach || e.reach).filter(z => z !== k1));
        const hop = f.lastBlock && this.rand(s) * 100 < p.shnyrHopPct;
        const block = this.pick(s, hop ? BRAWL_ZONES.filter(z => z !== f.lastBlock) : BRAWL_ZONES);
        return { act: 'strike', strikes: [{ zone: k1, dmg: p.shnyrKnife }, { zone: k2, dmg: p.shnyrKnife }], block, pose: e.pose, tell: '', open: false };
    },

    // Slow: a spit with a random guard, or a wind-up — no blow, no guard, the pose tells the half
    // (high: head/arms, low: body/legs) of next exchange's heavy swing.
    // (2026-12-02, #129) The Гнилец alone (not Тибо, not the Judge's second sentence) gets used to an order
    // repeated rotterHabit exchanges in a row: the same blows — his spit's guard goes on one of them; the
    // same guard — his spit and his swing go past it (the swing still into the told half). The tell says so.
    planRotter(s) {
        const p = this.params(), f = s.foe, habit = s.enemyId === 'rotter' ? this.habit(s, p.rotterHabit) : null;
        const past = (zones) => (habit && habit.guard ? zones.filter(z => !habit.guard.includes(z)) : []);
        if (f.windup) {
            const high = f.windup === 'high', half = f.windup, zones = high ? ['head', 'arms'] : ['body', 'legs'], open = past(zones);
            f.windup = '';
            return { act: 'swing', strikes: [{ zone: this.pick(s, open.length ? open : zones), dmg: p.rotterSwing, heavy: true }],
                block: '', half, pose: high ? 'overhead' : 'crouch', open: true,
                tell: 'Размах ' + (high ? 'сверху — в голову или по рукам' : 'снизу — в корпус или по ногам') + (open.length === 1 ? '; видит ваш блок' : '') };
        }
        const last = s.history.length ? s.history[s.history.length - 1].foe.act : '';
        const chance = !last || last === 'swing' ? p.rotterWindupPct / 2 : p.rotterWindupPct;
        if (this.rand(s) * 100 < chance) {
            const high = this.rand(s) < 0.5;
            f.windup = high ? 'high' : 'low';
            return { act: 'windup', strikes: [], block: '', half: f.windup, pose: high ? 'overhead' : 'crouch', open: true,
                tell: 'Замах ' + (high ? 'вверх' : 'вниз') + ': не бьёт, не закрывается · дальше Размах' };
        }
        const open = past(BRAWL_ZONES), told = [];
        if (habit && habit.atk) told.push('ждёт ' + (habit.atk.length > 1 ? 'ударов ' : 'удара ') + habit.atk.map(z => BRAWL_ZONE_TO[z]).join(' и '));
        if (open.length) told.push('видит ваш блок');
        return { act: 'spit', strikes: [{ zone: this.pick(s, open.length ? open : BRAWL_ZONES), dmg: p.rotterSpit }],
            block: this.pick(s, habit && habit.atk ? habit.atk : BRAWL_ZONES), pose: 'hunch', tell: told.length ? 'Гнилец ' + told.join('; ') : '', open: false };
    },

    // The hero's order the same n exchanges in a row (n < 1 — never): { atk — those blows' zones, or
    // null; guard — those guards, or null }, or null when neither repeats.
    habit(s, n) {
        const h = s.history.slice(-n), key = (/** @type {string[]} */ z) => z.slice().sort().join();
        if (n < 1 || h.length < n) return null;
        const same = (/** @type {(x: any) => string[]} */ get) => h.every(x => get(x).length && key(get(x)) === key(get(h[0])));
        const atk = same(x => x.hero.atk) ? h[0].hero.atk.slice() : null, guard = same(x => x.hero.block) ? h[0].hero.block.slice() : null;
        return atk || guard ? { atk, guard } : null;
    },

    // Reads the hero: covers where the hero struck last exchange (one of those zones), strikes where
    // the hero covered least over the last three (shadeReadPct, otherwise at random). Wounded (flee set), he backs
    // away: no blows, the same guard, gone when the count runs out — unless his legs are cut.
    planShade(s) {
        const p = this.params(), f = s.foe;
        const hist = s.history.slice(-3), last = hist[hist.length - 1];
        const read = () => this.rand(s) * 100 < p.shadeReadPct;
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
        // PT 2026-11-20: with the hero's weapons, as many blows as his stance had (a sweep: adjacent zones;
        // else the next least covered)
        const n = (f.mirror && f.mirror.a) || 1;
        const zones = n === 1 ? [zone] : f.mirror.span ? this.spanFrom(zone, n)
            : [zone, ...BRAWL_ZONES.filter(z => z !== zone).sort((a, b) => count[a] - count[b])].slice(0, n);
        return { act: 'strike', strikes: zones.map(z => ({ zone: z, dmg: p.shadeSword })), block, pose: 'neutral', tell: '', open: false };
    },

    // --- The deep tiers (#82): one readable habit each (Lore bestiariy.md) ------------------

    // Надзиратель «несёт службу»: covers by the rota — head, body, legs, arms, over and over; his club
    // goes high, low, high… (the pose shows which half). A helmet and rusty mail.
    planWarden(s) {
        const p = this.params(), k = s.round - 1, high = k % 2 === 0, club = this.pick(s, high ? ['head', 'arms'] : ['body', 'legs']);
        const jab = this.pick(s, BRAWL_ZONES.filter(z => z !== club));
        return { act: 'strike', strikes: [{ zone: club, dmg: p.wardenClub }, { zone: jab, dmg: p.wardenJab }],
            block: BRAWL_ROTA[k % BRAWL_ROTA.length], half: high ? 'high' : 'low', pose: high ? 'overhead' : 'crouch', open: true,
            tell: 'По уставу: ' + (high ? 'дубина сверху' : 'дубина снизу') + ', связкой ключей — куда придётся' };
    },

    // Цепной: no guard at all; his chain sweeps two neighbouring zones. The same blows twice in a row
    // wind him up: the next sweep is twice as heavy (shown).
    planChained(s) {
        const p = this.params(), h = s.history, a = h[h.length - 1], b = h[h.length - 2];
        const same = !!(a && b && a.hero.atk.length && a.hero.atk.slice().sort().join() === b.hero.atk.slice().sort().join());
        const top = this.rand(s) < 0.5, pair = this.pick(s, top ? [['head', 'arms'], ['arms', 'body']] : [['arms', 'body'], ['body', 'legs']]);
        const dmg = Math.round(p.chainedSweep * (same ? p.chainedRagePct / 100 : 1));
        return { act: same ? 'swing' : 'strike', strikes: pair.map(zone => ({ zone, dmg, heavy: same })), block: '', half: top ? 'high' : 'low',
            pose: same ? 'overhead' : 'hunch', open: same, tell: same ? 'Заведён вашими повторами: размах вдвое тяжелее' : 'Цепь в обеих руках' };
    },

    // Безликий: covers one zone and sways away from its neighbours (they take half); never the same
    // guard twice in a row; a quick stab.
    planFaceless(s) {
        const p = this.params(), f = s.foe;
        const block = this.pick(s, BRAWL_ZONES.filter(z => z !== f.lastBlock)), k = BRAWL_ZONES.indexOf(block);
        /** @type {Record<string, number>} */
        const soft = {};
        for (const n of [k - 1, k + 1]) if (BRAWL_ZONES[n]) soft[BRAWL_ZONES[n]] = p.facelessDodgePct;
        return { act: 'strike', strikes: [{ zone: this.pick(s, BRAWL_ZONES), dmg: p.facelessStab }], block, soft, pose: 'crouch', tell: '', open: false };
    },

    // Утопленник: by the waist in black water — blows to the legs do nothing; a slow two-beat rhythm:
    // he gathers water (no blow, guards the body), then slams high (head or arms). Ренье Бонне —
    // the same rhythm, sometimes low; wounded to half, his slam takes both zones of the half.
    planDrowned(s) {
        const p = this.params(), f = s.foe, boss = s.enemyId === 'renye';
        const both = boss && f.hp * 2 <= f.hpMax, dmg = p.drownedSlam;
        if (f.windup) {
            const half = f.windup, zones = half === 'high' ? ['head', 'arms'] : ['body', 'arms'];
            f.windup = '';
            const strikes = both ? zones.map(zone => ({ zone, dmg: Math.round(dmg * 0.7), heavy: true })) : [{ zone: this.pick(s, zones), dmg, heavy: true }];
            return { act: 'swing', strikes, block: '', half, pose: 'overhead', open: !both,
                tell: both ? 'Обрушивает воду на ' + (half === 'high' ? 'голову и руки' : 'корпус и руки') : 'Удар водой ' + (half === 'high' ? 'сверху — в голову или по рукам' : 'в корпус или по рукам') };
        }
        f.windup = boss && this.rand(s) < 0.4 ? 'low' : 'high';
        if (both) return { act: 'windup', strikes: [], block: 'body', pose: 'hunch', open: false, tell: 'Набирает воду, фонарь слепит — куда обрушит, не видно' };
        return { act: 'windup', strikes: [], block: 'body', half: f.windup, pose: 'hunch', open: true,
            tell: 'Набирает воду: не бьёт, прикрыл корпус · дальше удар ' + (f.windup === 'high' ? 'сверху' : 'в корпус') };
    },

    // Причастник: the bandaged head is always covered; he opens his arms to embrace (both blows land —
    // he holds the hero: the next exchange is sat out), or bites. The pose shows which.
    // (2026-12-02, the author) The bite goes into the head or the body, whichever the hero left open last
    // exchange (both open or both covered — either): a guard kept on the body all fight is bitten in the face.
    planCommunicant(s) {
        const p = this.params();
        if (this.rand(s) * 100 < p.communicantHugPct) {
            return { act: 'hug', strikes: [{ zone: 'arms', dmg: p.communicantHug }, { zone: 'body', dmg: p.communicantHug }], block: 'head',
                pose: 'neutral', open: true, exact: true, tell: 'Раскрыл руки: обнимет — руки и корпус. Не закроете — держит размен' };
        }
        const last = s.history.length ? s.history[s.history.length - 1].hero.block : [], open = ['head', 'body'].filter(z => !last.includes(z));
        return { act: 'strike', strikes: [{ zone: this.pick(s, open.length ? open : ['head', 'body']), dmg: p.communicantBite }], block: 'head', pose: 'hunch', open: false,
            tell: 'Шепчет, тянется ртом туда, где вы открылись' };
    },

    // Писарь «оформляет»: covers the zone the hero struck most over the whole fight, stabs the zone
    // he covered least; his book is open — the counts show.
    planScribe(s) {
        const p = this.params(), led = this.ledger(s), seal = this.pick(s, BRAWL_ZONES.filter(z => z !== led.least));
        return { act: 'strike', strikes: [{ zone: led.least, dmg: p.scribeStylus }, { zone: seal, dmg: p.scribeSeal }], block: led.most, pose: 'neutral', open: false,
            tell: led.line };
    },

    // The hero's book of the fight: the zones he struck and covered, counted; most — struck most
    // (ties: the latest), least — covered least (ties: top first).
    ledger(s) {
        /** @type {Record<string, number>} */
        const hit = { head: 0, arms: 0, body: 0, legs: 0 };
        /** @type {Record<string, number>} */
        const cov = { head: 0, arms: 0, body: 0, legs: 0 };
        for (const x of s.history) { for (const z of x.hero.atk) hit[z]++; for (const z of x.hero.block) cov[z]++; }
        const last = s.history.length ? s.history[s.history.length - 1].hero.atk : [];
        const top = Math.max(...BRAWL_ZONES.map(z => hit[z]));
        const most = top ? (last.find(z => hit[z] === top) || BRAWL_ZONES.find(z => hit[z] === top)) : this.pick(s, BRAWL_ZONES);
        const low = Math.min(...BRAWL_ZONES.map(z => cov[z]));
        const least = BRAWL_ZONES.find(z => cov[z] === low);
        const line = s.history.length ? 'В книге: ' + BRAWL_ZONES.filter(z => hit[z]).map(z => BRAWL_ZONE_NAMES[z].toLowerCase() + ' ×' + hit[z]).join(', ') : 'Книга открыта на чистой странице';
        return { most, least, line };
    },

    // Палач: an axe; every third exchange he takes the measure of the neck (no blow) — the next one
    // is the beheading blow into the head. The mail takes part of a blow to the body.
    planExecutioner(s) {
        const p = this.params(), f = s.foe;
        if (f.windup) {
            f.windup = '';
            return { act: 'swing', strikes: [{ zone: 'head', dmg: p.execBlow, heavy: true }], block: '', half: 'high', pose: 'overhead', open: true, exact: true,
                tell: 'Казнящий удар — в голову' };
        }
        if (s.round % 3 === 0) {
            f.windup = 'high';
            return { act: 'windup', strikes: [], block: 'body', half: 'high', pose: 'overhead', open: true, tell: 'Примеряется к шее: следующим — казнящий в голову' };
        }
        return { act: 'strike', strikes: [{ zone: this.pick(s, ['arms', 'body', 'legs']), dmg: p.execChop }], block: this.pick(s, BRAWL_ZONES), pose: 'neutral', open: false, tell: '' };
    },

    // Привратник в цепях: lashes two zones; every third exchange he draws the chains back and shows
    // where the heavy blow will fall (the zone exactly); his guard follows the hero's last blow.
    // Wounded to half, the chains snap: the wind-up shows only the half.
    planGatekeeper(s) {
        const p = this.params(), f = s.foe, hist = s.history, last = hist[hist.length - 1];
        const broken = f.hp * 2 <= f.hpMax;
        const block = last && last.hero.atk.length ? this.pick(s, last.hero.atk) : this.pick(s, BRAWL_ZONES);
        if (f.windup) {
            const zone = f.windup;
            f.windup = '';
            const half = zone === 'head' || zone === 'arms' ? 'high' : 'low';
            return { act: 'swing', strikes: [{ zone, dmg: p.gateHeavy, heavy: true }], block: '', half, pose: half === 'high' ? 'overhead' : 'crouch', open: true, exact: !broken,
                tell: broken ? 'Цепи порваны: удар ' + (half === 'high' ? 'сверху' : 'снизу') : 'Цепи летят ' + BRAWL_ZONE_TO[zone] };
        }
        if (s.round % 3 === 0) {
            f.windup = this.pick(s, BRAWL_ZONES);
            const half = f.windup === 'head' || f.windup === 'arms' ? 'high' : 'low';
            return { act: 'windup', strikes: [], block, half, pose: half === 'high' ? 'overhead' : 'crouch', open: true,
                tell: broken ? 'Отводит обрывки цепей ' + (half === 'high' ? 'вверх' : 'вниз') : 'Отводит цепи — метит ' + BRAWL_ZONE_TO[f.windup] };
        }
        const z1 = this.pick(s, BRAWL_ZONES), z2 = this.pick(s, BRAWL_ZONES.filter(z => z !== z1));
        return { act: 'strike', strikes: [{ zone: z1, dmg: p.gateLash }, { zone: z2, dmg: p.gateLash }], block, pose: 'neutral', open: false,
            tell: broken ? 'Цепи порваны — бьёт без ритма' : '' };
    },

    // Коллектор «взыскивает»: names the zone of his blow (exactly); covered — paid, the interest is
    // gone; not covered — the next blow is heavier by the interest, again and again. His guard keeps
    // the book: the zone the hero struck most.
    planCollector(s) {
        const p = this.params(), f = s.foe, led = this.ledger(s), unpaid = f.unpaid || 0;
        const zone = this.pick(s, BRAWL_ZONES), other = this.pick(s, BRAWL_ZONES.filter(z => z !== zone)), dmg = p.collectorBlow + unpaid * p.collectorInterest;
        const named = BRAWL_ZONES.filter(z => z === zone || z === other);
        return { act: 'collect', strikes: [{ zone, dmg }, { zone: led.least, dmg: p.collectorFine }], block: led.most, named, pose: 'neutral', open: true,
            tell: 'Взыскание ' + named.map(z => BRAWL_ZONE_TO[z]).join(' или ') + ': ' + this.dmgText(s, dmg) + (unpaid ? ' (просрочено ×' + unpaid + ')' : '') + ' · пеня — где вы реже закрывались' };
    },

    // Судья Ратмир — what the Vault taught, in turn: the Shnyr's two knives, the Rotter's wind-ups,
    // the Shade's reading; harder by judgeMulPct. The tells stay (Lore: never take away the poses).
    planJudge(s) {
        const p = this.params(), f = s.foe, r = f.hp / f.hpMax;
        const pl = r > 0.66 ? this.planShnyr(s, BRAWL_ZONES) : r > 0.33 ? this.planRotter(s) : this.planShade(s);
        for (const k of pl.strikes) k.dmg = Math.round(k.dmg * p.judgeMulPct / 100);
        pl.tell = (r > 0.66 ? 'Приговор первый: два клинка' : r > 0.33 ? 'Приговор второй: замах и размах' : 'Приговор третий: он читает вас') + (pl.tell ? ' · ' + pl.tell : '');
        return pl;
    },

    // --- The exchange -------------------------------------------------------------------

    // Resolves the exchange. order: { stance, atk: zone | zones, block: zone | zones } — or null:
    // the window ran out (when the gym's timer is on): no blow, the body covered; the second timeout
    // in a row — a retreat. Returns events for the view, in the order they happen.
    resolve(s, order) {
        if (s.phase !== 'choose') return [];
        this.ensure(s);
        if (s.foe.broken) return this.finish(s);
        const p = this.params(), h = s.hero, f = s.foe, e = BRAWL_ENEMIES[s.enemyId], pl = f.plan, ev = [];
        // Sitting out an exchange (after «Всем весом»), or knocked off balance (Стойкость 0): no blow,
        // no guard, whatever was ordered.
        const reeling = !!h.broken, skipped = h.skip > 0 || reeling;
        const timeout = !order && !skipped;
        // a remedy may be taken in an exchange sat out too (2026-11-22)
        const o = skipped ? { st: null, atk: [], block: [], use: order && order.use && !this.whyNoUse(s, order.use) ? order.use : '' } : order ? this.normalize(s, order) : null, st = o ? o.st : null;
        const atk = o ? o.atk : [], heroGuard = o ? o.block : ['body'];
        const guardQ = st && st.guard != null ? st.guard / 100 : 1;
        if (skipped) { if (h.skip > 0) h.skip--; h.timeouts = 0; ev.push({ type: reeling ? 'reeling' : 'skip' }); }
        else if (timeout) { h.timeouts++; ev.push({ type: 'timeout', n: h.timeouts }); } else h.timeouts = 0;
        const foeGuard = pl.block, first = s.init ? s.init.who : 'both';
        ev.push({ type: 'init', who: first });

        // The belt first (2026-11-22): a remedy heals before his blows, the blows stay; its first part now,
        // the rest over the next exchanges — as long as no blow lands (2026-11-25, BRAWL_HEAL.hurt below).
        let healed = 0, regen = this.tickRegen(h);
        if (regen) ev.push({ type: 'heal', item: 'regen', hp: regen });
        const use = o ? o.use : '';
        if (use && BRAWL_ITEM_DB[use] && BRAWL_ITEM_DB[use].effect) { h.belt[use]--; this.useEffect(s, use, ev); }
        else if (use) {
            healed = BRAWL_HEAL.take(h, use);
            h.belt[use]--;
            ev.push({ type: 'heal', item: use, hp: healed });
        }

        // Both orders on one snapshot. The hero's blows: into his guard — stopped (an axe cuts its
        // share through; a sure crit cuts through crit-strong), elsewhere — the blow times the
        // zone's %, a knife may crit (critAll: only when no blow was blocked); all of them landed —
        // the stance's bonus.
        const cost = (x) => Math.round(Math.max(0, x) * p.postureCostPct / 100);
        /** @type {any[]} */
        let blows, foeBlows;
        let heroStopped = false, foeStopped = false, all = false;
        if (s.dnd) {
            ({ blows, foeBlows, heroStopped, foeStopped } = this.exchangeDnd(s, { st, atk, foeGuard, heroGuard, guardQ, first, reeling, pl }, ev));
            all = blows.some(x => x.bonus);
        } else {
        const allIn = atk.length > 0 && atk.every(z => z !== foeGuard);
        blows = atk.map((zone, i) => {
            const b = this.blow(st, i, h.items), blocked = foeGuard === zone, sure = b.crit >= 100, pct = this.zonePct(s, zone, b.w);
            let raw = b.dmg * pct / 100, crit = false;
            if (blocked) raw *= (sure ? b.critMul : 1) * b.cleave / 100;
            else if ((!st.critAll || allIn) && (sure || (b.crit > 0 && this.rand(s) * 100 < b.crit))) { crit = true; raw *= b.critMul; }
            // Стойкость: what stopped the blow (his guard, or the share his armored zone took) the striker pays
            const stop = blocked ? b.dmg * (1 - Math.min(1, (sure ? b.critMul : 1) * b.cleave / 100)) : b.dmg * (100 - Math.min(100, pct)) / 100;
            return { zone, w: b.w, blocked, raw, crit, cleave: blocked && b.cleave > 0, bonus: false, dmg: 0, stop, cost: 0, cut: false };
        });
        all = !!(st && st.all && blows.length >= 2 && blows.every(x => !x.blocked));
        for (const x of blows) {
            if (all) { x.raw *= st.all; x.bonus = true; }
            x.dmg = Math.round(x.raw);
        }
        // His blows: into a covered zone — stopped, or partly when the hero's guard is weak (fists,
        // an axe, a haft); the stopped share costs him Стойкость. Into a broken hero — harder.
        const into = reeling ? p.brokenHitPct / 100 : 1;
        foeBlows = pl.strikes.map(k => {
            const covered = heroGuard.includes(k.zone), base = k.dmg * into;
            return { zone: k.zone, blocked: covered, dmg: covered ? Math.round(base * (1 - guardQ)) : Math.round(base), heavy: !!k.heavy, stop: covered ? base * guardQ : 0, cost: 0, cut: false };
        });
        // The initiative: the first striker's blows land first. His blows kill — the other never
        // strikes; one of them landed — the other's blows come weakened (initCutPct); a tie — at once.
        const cutK = p.initCutPct / 100, sum = (list) => list.reduce((a, x) => a + x.dmg, 0);
        if (first === 'hero' && blows.length) {
            if (f.hp - sum(blows) <= 0) foeStopped = true;
            else if (blows.some(x => !x.blocked)) for (const x of foeBlows) { x.dmg = Math.round(x.dmg * cutK); x.stop *= cutK; x.cut = true; }
        } else if (first === 'foe' && foeBlows.length) {
            if (h.hp - sum(foeBlows) <= 0 && !this.god) heroStopped = true;
            else if (foeBlows.some(x => !x.blocked && x.dmg > 0)) for (const x of blows) { x.dmg = Math.round(x.dmg * cutK); x.stop *= cutK; x.cut = true; }
        }
        if (heroStopped) blows.length = 0;
        if (foeStopped) foeBlows.length = 0;
        }
        // 2026-11-28 the scroll of heat burnt him down before a blow: nobody strikes
        if (f.hp <= 0) { blows = []; foeBlows = []; }
        let toFoe = 0, heroCost = 0;
        for (const x of blows) {
            x.cost = cost(x.stop);
            toFoe += x.dmg;
            heroCost += x.cost;
            ev.push({ type: 'heroStrike', zone: x.zone, w: x.w, blocked: x.blocked, dmg: x.dmg, crit: x.crit, cleave: x.cleave, bonus: x.bonus, cost: x.cost, cut: x.cut,
                miss: !!x.miss, roll: x.roll || null, opp: !!x.opp, through: !!x.through });
        }
        const heroLanded = blows.some(x => !x.blocked && !x.miss);
        let toHero = 0, foeCost = 0;
        /** @type {string[]} */
        const foeLanded = [];
        for (const x of foeBlows) {
            x.cost = cost(x.stop);
            toHero += x.dmg;
            foeCost += x.cost;
            if (!x.blocked && !x.miss) foeLanded.push(x.zone);
            ev.push({ type: 'foeStrike', zone: x.zone, blocked: x.blocked, dmg: x.dmg, heavy: x.heavy, cost: x.cost, cut: x.cut,
                miss: !!x.miss, roll: x.roll || null, parried: !!x.parried });
        }
        if (heroStopped || foeStopped) ev.push({ type: 'stopped', who: heroStopped ? 'hero' : 'foe' });

        // The damage, and the Стойкость the stopped blows cost; a side that lost none gets some back.
        h.hp -= toHero;
        // a blow that drew blood tears the bandage off, spills a part of the draught
        const spilled = toHero > 0 ? BRAWL_HEAL.hurt(h) : [];
        for (const x of spilled) ev.push({ type: 'spilled', item: x.id, torn: x.torn, lost: x.lost });
        h.posture -= heroCost;
        f.posture -= foeCost;
        if (!heroCost && !reeling) h.posture = Math.min(h.postureMax, h.posture + this.regen(s));
        if (!foeCost) f.posture = Math.min(f.postureMax, f.posture + this.regen(s));
        if (this.god && h.hp < 1) h.hp = 1;
        f.hp -= toFoe;
        s.taken += toHero;
        s.dealt += toFoe;
        // the Communicant's embrace: both his blows in — the hero is held through the next exchange
        // (D&D: restrained instead — the next exchange his blows have advantage, the hero's disadvantage)
        if (pl.act === 'hug' && pl.strikes.length && foeLanded.length === pl.strikes.length) {
            if (s.dnd) ev.push({ type: 'gain', who: 'hero', cond: 'restrained', n: 1 }); else h.skip = Math.max(h.skip, 1);
            ev.push({ type: 'held' });
        }
        // the Collector's book: a blow taken is a payment missed — the interest grows; covered — paid
        // (D&D: paid by covering the named zone — whatever the dice did to the cover)
        if (pl.act === 'collect') f.unpaid = pl.strikes[0] && (s.dnd ? !heroGuard.includes(pl.strikes[0].zone) : foeLanded.includes(pl.strikes[0].zone)) ? (f.unpaid || 0) + 1 : 0;
        const caught = pl.act === 'back' && blows.some(x => x.zone === 'legs' && !x.blocked && !x.miss);
        if (caught) { f.flee = 0; f.caught = true; ev.push({ type: 'caught' }); }
        s.history.push({
            round: s.round, timeout, init: first,
            hero: { kit: h.kit, items: h.items.slice(), stance: st ? st.id : '', skip: skipped, reeling, use, healed, regen, spilled, atk, block: heroGuard, guard: guardQ, landed: heroLanded, dmg: toFoe, all,
                cost: heroCost, stopped: heroStopped,
                blows: blows.map(x => ({ zone: x.zone, w: x.w, blocked: x.blocked, dmg: x.dmg, crit: x.crit, cleave: x.cleave, bonus: x.bonus, cut: x.cut, miss: !!x.miss, roll: x.roll || null, opp: !!x.opp, through: !!x.through })) },
            foe: { act: pl.act, atk: pl.strikes.map(k => k.zone), landed: foeLanded, dmg: toHero, block: foeGuard, caught, cost: foeCost, stopped: foeStopped,
                blows: foeBlows.map(x => ({ zone: x.zone, blocked: x.blocked, dmg: x.dmg, cut: x.cut, miss: !!x.miss, roll: x.roll || null, parried: !!x.parried, crit: !!x.crit })) },
            dnd: !!s.dnd,
            /** conditions gained this exchange (D&D): who, which, the save that failed */
            gains: ev.filter(x => x.type === 'gain').map(x => ({ who: x.who, cond: x.cond, save: x.save || null }))
        });
        // D&D conditions: the old ones run out after the exchange they were in, the new ones begin
        if (s.dnd) this.tickConditions(s, ev);

        // A stance's rest and the exchange the hero sits out after it.
        for (const id of Object.keys(h.cool)) if (--h.cool[id] <= 0) delete h.cool[id];
        // a stance's price (its rest, the skipped turn after «Всем весом») is paid only for its blows:
        // an exchange spent on the belt strikes nothing and costs nothing (M20 playtest find)
        const struck = (!use || this.isBonus(s, use)) && atk.length > 0;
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

        // Стойкость at zero: broken for the next exchange (PT 2026-11-20). The enemy goes first: when
        // both break at once he falls, the hero catches himself. A hero who reeled through this one gets up.
        const after = (x) => Math.max(1, Math.round(x.postureMax * p.postureAfterPct / 100));
        if (reeling) { h.broken = false; h.posture = Math.max(h.posture, after(h)); }
        if (f.posture <= 0) {
            f.posture = 0;
            f.broken = true;
            ev.push({ type: 'broken', who: 'foe' });
            if (h.posture <= 0) h.posture = after(h);
        } else if (h.posture <= 0) {
            h.posture = 0;
            h.broken = true;
            ev.push({ type: 'broken', who: 'hero' });
        }

        // Wounded to shadeFleePct of his HP, the Shade starts backing away: gone in 1 or 2
        // exchanges (shown), unless a blow to the legs lands first. Once — a cut leg ends it.
        if (e.ai === 'shade' && !f.fleeing && f.hp * 100 <= f.hpMax * p.shadeFleePct) {
            f.fleeing = true;
            f.flee = this.rand(s) < 0.5 ? 1 : 2;
            ev.push({ type: 'backing', n: f.flee });
        }
        f.lastBlock = foeGuard;
        s.round++;
        this.plan(s);
        return ev;
    },

    // --- One exchange by the D&D 5 rules (PT 2026-11-20) -------------------------------------------
    // o: { st, atk, foeGuard, heroGuard, guardQ, first, reeling, pl }. The side with the initiative rolls
    // first: if its blows kill, the other never strikes; if one of them hit, the other strikes at a
    // disadvantage; a tie — at once. Returns { blows, foeBlows, heroStopped, foeStopped } in the shape
    // resolve() deals out (dmg, stop, blocked, miss, crit, roll); conditions gained go into ev ('gain').
    exchangeDnd(s, o, ev) {
        const h = s.hero, f = s.foe, sum = (list) => list.reduce((a, x) => a + x.dmg, 0), hit = (list) => list.some(x => !x.miss && !x.blocked);
        const r = { reaction: true };      // the hero's reaction this exchange (an attack at the fleeing Shade, or a parry)
        let blows, foeBlows, heroStopped = false, foeStopped = false;
        if (o.first === 'foe') {
            foeBlows = this.foeBlowsDnd(s, o, false, r, ev);
            if (foeBlows.length && h.hp - sum(foeBlows) <= 0 && !this.god) { heroStopped = true; blows = []; }
            else blows = this.heroBlowsDnd(s, o, hit(foeBlows), r, ev);
        } else {
            blows = this.heroBlowsDnd(s, o, false, r, ev);
            if (o.first === 'hero' && blows.length && f.hp - sum(blows) <= 0) { foeStopped = true; foeBlows = []; }
            else foeBlows = this.foeBlowsDnd(s, o, o.first === 'hero' && hit(blows), r, ev);
        }
        return { blows, foeBlows, heroStopped, foeStopped };
    },

    // The hero's blows: each one d20 + bonus against his armor class (+ the guard where he covered, an
    // axe cutting part of it). shaken — he was struck first: a disadvantage.
    heroBlowsDnd(s, o, shaken, r, ev) {
        const p = this.params(), h = s.hero, f = s.foe, st = o.st, pl = o.pl, stats = this.foeStats(s);
        const open = pl && (pl.act === 'windup' || pl.act === 'broken');      // a wind-up leaves him open
        const list = (o.atk || []).map((zone, i) => ({ zone, b: this.blow(st, i, h.items), opp: false, off: h.items.length > 1 && this.blowHand(st, i, h.items) === 1 }));
        // a reaction: the Shade backing away takes an attack from behind (the hero's first weapon)
        if (pl && pl.act === 'back' && r.reaction && !h.broken && st) { list.push({ zone: 'body', b: this.blow(st, 0, h.items), opp: true, off: false }); r.reaction = false; }
        const res = list.map(({ zone, b, opp, off }) => {
            const wpn = Object.assign({}, this.weapon(b.w, h.items)), it = BRAWL_ITEMS[b.w] || {};
            if (off) wpn.mod = Math.min(0, wpn.mod);
            const covered = o.foeGuard === zone, guard = covered ? Math.round(p.guardAc * (1 - (b.cleave || 0) / 100)) : 0;
            const adv = this.advantage(f, h, [open ? 1 : 0, shaken ? -1 : 0]);
            // 2026-11-28 Карма's roast, Радим's whetstone on this weapon (Goods.js)
            const plus = (h.hitPlus || 0) + ((h.honed || []).includes(b.w) ? (typeof HONE_HIT !== 'undefined' ? HONE_HIT : 1) : 0);
            const d = this.d20(s, adv), total = d.nat + wpn.hit + plus, auto = d.nat === 20, fumble = d.nat === 1;
            const ac = this.foeAc(s, zone), baseHit = auto || (!fumble && total >= ac), landed = auto || (!fumble && total >= ac + guard);
            const crit = landed && (auto || b.crit >= 100 || (b.crit > 0 && this.rand(s) * 100 < b.crit));
            return { zone, w: b.w, wpn, mul: b.dmul, opp, landed, blocked: covered && baseHit && !landed, crit, natCrit: auto,
                roll: { nat: d.nat, nats: d.nats, total, ac: ac + guard, guard, adv } };
        });
        // a knife's crit only when no blow went into his guard (a natural 20 always crits)
        if (st && st.critAll && res.some(x => !x.landed)) for (const x of res) if (!x.natCrit) x.crit = false;
        const all = !!(st && st.all && res.length >= 2 && res.every(x => x.landed)), vs = this.vsFactor(s);
        let hammered = false;     // (#129) a heavy hammer: one save against its knock-down an exchange
        return res.map(x => {
            const pct = this.zonePct(s, x.zone, x.w), through = x.landed && this.armorPierced(s, x.zone, x.w);
            let raw = 0;
            if (x.landed || x.blocked) raw = Math.max(1, this.rollDice(s, x.wpn.dice, x.crit) + x.wpn.mod - (h.weak || 0)) * x.mul * vs * (all ? st.all : 1);
            // against an enemy with his own share of the kit's blows (BRAWL_DND_VS) the fraction is rolled
            // (1.4 strikes as 1 or 2, 1.4 on average): blows of one or two hit points rounded the plain
            // way made the balance jump (2026-11-22); the deep tiers keep the plain rounding
            const v = raw * pct / 100;
            const dmg = !x.landed ? 0 : vs !== 1 ? Math.floor(v) + (this.rand(s) < v - Math.floor(v) ? 1 : 0) : Math.round(v);
            // Стойкость pays for the blow's own weight, not for the kit's D&D balance factor (the enemy's
            // class factor counts: he takes that kit's blows lighter or heavier altogether)
            const base = x.mul > 0 ? raw / x.mul : raw;
            const stop = x.blocked ? base : x.landed ? base * (100 - Math.min(100, pct)) / 100 : 0;
            // a crushing crit, or a blow with all one's weight, may knock him down: his save of Сила;
            // (2026-12-02, #129) a heavy hammer — any blow of it that lands, once an exchange
            const hammer = !hammered && this.groupOf(x.w) === 'mauls';
            if (x.landed && f.hp - dmg > 0 && ((x.crit && x.wpn.dtype === 'дробящий') || (st && st.skip && x.wpn.heavy) || hammer)) {
                if (hammer) hammered = true;
                const sv = this.save(s, stats.save, 8 + p.prof + this.mod(p.str));
                if (!sv.ok) ev.push({ type: 'gain', who: 'foe', cond: 'prone', n: 1, save: sv });
            }
            return { zone: x.zone, w: x.w, blocked: x.blocked, miss: !x.landed && !x.blocked, dmg, crit: x.crit, cleave: false, bonus: all && x.landed, stop, cost: 0, cut: shaken, opp: x.opp, roll: x.roll, through };
        });
    },

    // His blows: each one d20 + his bonus against the hero's armor class (+ the guard where he covered:
    // a weak guard less). shaken — the hero struck first: a disadvantage. The hero knocked off balance —
    // an advantage. A hit he would not have made against two more: the hero parries (his reaction, a
    // weapon in hand). A heavy blow that hits — the hero's save of Сила or prone; the Rotter's spit —
    // Телосложение or poisoned for two exchanges.
    foeBlowsDnd(s, o, shaken, r, ev) {
        const p = this.params(), h = s.hero, f = s.foe, pl = o.pl, stats = this.foeStats(s), mir = f.mirror;
        // the parry: a weapon in hand (parryFinesse — only a finesse one, the Defensive Duelist of the book)
        const armed = h.items.some(x => { const g = this.groupOf(x); return g && g !== 'fists' && g !== 'shields' && (!p.parryFinesse || this.weapon(x, h.items).finesse); });
        return pl.strikes.map(k => {
            const ac = this.heroAc(s, k.zone), covered = o.heroGuard.includes(k.zone), guard = covered ? Math.round(p.guardAc * o.guardQ) : 0;
            const adv = this.advantage(h, f, [shaken ? -1 : 0]);
            const d = this.d20(s, adv), total = d.nat + stats.atk, auto = d.nat === 20, fumble = d.nat === 1;
            const baseHit = auto || (!fumble && total >= ac);
            let landed = auto || (!fumble && total >= ac + guard), blocked = covered && baseHit && !landed, parried = false;
            if (landed && !auto && r.reaction && armed && !o.reeling && total < ac + guard + p.parryAc) { landed = false; blocked = true; parried = true; r.reaction = false; }
            // the Shade strikes with the hero's weapon (its dice and his Сила, by the kit's balance)
            const crit = landed && auto, dice = mir ? mir.dice : this.foeDice(k.dmg, stats);
            const roll = landed || blocked ? Math.max(1, this.rollDice(s, dice, crit)) : 0, raw = mir ? Math.max(roll ? 1 : 0, Math.round(roll * mir.mul)) : roll;
            if (landed && k.heavy) {
                const sv = this.save(s, p.prof + this.mod(p.str), 8 + stats.atk);
                if (!sv.ok) ev.push({ type: 'gain', who: 'hero', cond: 'prone', n: 1, save: sv });
            }
            // 2026-11-26 a crit, or a heavy blow that takes a quarter of him at once, leaves a wound in its zone
            // (2026-11-28 Карма's sbiten keeps the first one of the sortie closed: h.ward)
            if (landed && (crit || (k.heavy && raw * 100 >= h.hpMax * this.woundParams().heavyPct)) && !(h.hurt && h.hurt[k.zone]) && this.WOUNDS[k.zone]) {
                if (h.ward > 0) { h.ward--; ev.push({ type: 'warded', zone: k.zone }); }
                else if (this.wound(h, k.zone)) ev.push({ type: 'wound', zone: k.zone });
            }
            if (landed && pl.act === 'spit') {
                const sv = this.save(s, p.prof + this.mod(p.con), 8 + stats.atk);
                if (!sv.ok) ev.push({ type: 'gain', who: 'hero', cond: 'poisoned', n: 2, save: sv });
            }
            // Стойкость pays for the blow's own weight, not for his damage factor (BRAWL_DND_STATS dmg)
            return { zone: k.zone, blocked, miss: !landed && !blocked, parried, dmg: landed ? raw : 0, heavy: !!k.heavy, stop: blocked ? (mir ? roll : raw / (stats.dmg || 1)) : 0, cost: 0, cut: shaken, crit,
                dice, roll: { nat: d.nat, nats: d.nats, total, ac: ac + guard, guard, adv } };
        });
    },

    // After an exchange: what was in force runs out, what was gained begins (lasting the next exchanges).
    tickConditions(s, ev) {
        for (const who of [s.hero, s.foe]) for (const k of Object.keys(who.cond)) if (--who.cond[k] <= 0) delete who.cond[k];
        for (const x of ev) if (x.type === 'gain') {
            const who = x.who === 'hero' ? s.hero : s.foe;
            who.cond[x.cond] = Math.max(who.cond[x.cond] || 0, x.n);
        }
    },

    // The enemy's Стойкость broke (PT 2026-11-20): this exchange the hero finishes him off, whatever
    // was ordered. An ordinary enemy dies; a master of a tier loses finishBossPct of his HP and gets
    // up with his Стойкость back to postureAfterPct.
    finish(s) {
        const p = this.params(), h = s.hero, f = s.foe, e = BRAWL_ENEMIES[s.enemyId], ev = [];
        const dmg = e.boss ? Math.min(f.hp, Math.round(f.hpMax * p.finishBossPct / 100)) : f.hp;
        f.hp -= dmg;
        s.dealt += dmg;
        f.broken = false;
        f.posture = Math.max(1, Math.round(f.postureMax * p.postureAfterPct / 100));
        h.posture = Math.min(h.postureMax, h.posture + this.regen(s));
        h.timeouts = 0;
        ev.push({ type: 'finisher', dmg, boss: !!e.boss, dead: f.hp <= 0 });
        s.history.push({ round: s.round, timeout: false, init: 'hero', finisher: true,
            hero: { kit: h.kit, items: h.items.slice(), stance: '', skip: false, reeling: false, use: '', healed: 0, atk: [], block: [], guard: 1, landed: true, dmg, all: false, cost: 0, stopped: false, blows: [] },
            foe: { act: 'broken', atk: [], landed: [], dmg: 0, block: '', caught: false, cost: 0, stopped: false, blows: [] } });
        for (const id of Object.keys(h.cool)) if (--h.cool[id] <= 0) delete h.cool[id];
        if (f.hp <= 0) {
            f.hp = 0;
            s.phase = 'won';
            ev.push({ type: 'end', phase: 'won', mutual: false, limit: false });
            return ev;
        }
        f.lastBlock = '';
        s.round++;
        this.plan(s);
        return ev;
    }
};
