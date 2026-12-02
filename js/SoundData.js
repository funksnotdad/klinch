// SoundData.js: what the game plays where (PT 2026-11-21). The files come from the user's bought
// library (../Assets/AUDIO) through tools/audio-picks.json and `node tools/audio.mjs import` (re-encoded,
// levelled); to swap a sound, point its pick at another library file and import again: the names
// here stay. Paths are quoted literals: the builder's asset scanner finds them only that way.
//
// Sfx is the game's mouth: Sfx.play(name) — an effect by name, a random variant (never the same twice
// in a row), the pitch varied a little; Sfx.scene(key) — the place's music and ambience (crossfaded);
// Sfx.fight(enemy, tier) — the fight's music over the place's ambience; Sfx.danger(level) — the
// tier's music, the chase (someone hunts the hero) or the hunt (Чутьё 6); Sfx.voice(...) — a cry.

/** Effects: files (variants), volume 0..1, rate [lo, hi] — the pitch drawn per play. */
const SOUND_FX = {
    step: { files: ['assets/sounds/fx_step_stone1.mp3', 'assets/sounds/fx_step_stone2.mp3'], volume: 0.55, rate: [0.9, 1.08] },
    stepWet: { files: ['assets/sounds/fx_step_wet1.mp3', 'assets/sounds/fx_step_wet2.mp3'], volume: 0.55, rate: [0.9, 1.08] },
    walker: { files: ['assets/sounds/fx_walker1.mp3', 'assets/sounds/fx_walker2.mp3', 'assets/sounds/fx_walker3.mp3', 'assets/sounds/fx_walker4.mp3'], volume: 0.7, rate: [0.9, 1.1] },
    door: { files: ['assets/sounds/fx_door_open.mp3'], volume: 0.75, rate: [0.95, 1.05] },
    doorClose: { files: ['assets/sounds/fx_door_close.mp3'], volume: 0.75, rate: [0.95, 1.05] },
    doorSmall: { files: ['assets/sounds/fx_door_small.mp3'], volume: 0.6, rate: [0.95, 1.05] },
    doorStone: { files: ['assets/sounds/fx_door_stone.mp3'], volume: 0.8 },
    lever: { files: ['assets/sounds/fx_lever.mp3'], volume: 0.7 },
    grate: { files: ['assets/sounds/fx_grate.mp3'], volume: 0.7 },
    rumble: { files: ['assets/sounds/fx_rumble.mp3'], volume: 0.7 },
    menuDistant: {
        files: ['assets/sounds/fx_menu_distant_drop.mp3', 'assets/sounds/fx_menu_distant_thump.mp3', 'assets/sounds/fx_menu_distant_stone.mp3'],
        volume: 0.43, rate: [0.94, 1.04]
    },
    shift: { files: ['assets/sounds/fx_shift.mp3'], volume: 0.85 },
    sense: { files: ['assets/sounds/fx_sense.mp3'], volume: 0.5 },
    hunt: { files: ['assets/sounds/fx_hunt.mp3'], volume: 0.7 },
    chest: { files: ['assets/sounds/fx_chest1.mp3', 'assets/sounds/fx_chest2.mp3', 'assets/sounds/fx_chest3.mp3'], volume: 0.7 },
    crate: { files: ['assets/sounds/fx_crate.mp3'], volume: 0.6 },
    barrel: { files: ['assets/sounds/fx_barrel.mp3'], volume: 0.6 },
    sack: { files: ['assets/sounds/fx_sack.mp3'], volume: 0.6 },
    coins: { files: ['assets/sounds/fx_coins1.mp3', 'assets/sounds/fx_coins2.mp3', 'assets/sounds/fx_coins3.mp3'], volume: 0.6, rate: [0.92, 1.1] },
    coinsPour: { files: ['assets/sounds/fx_coins_pour.mp3'], volume: 0.7 },
    buy: { files: ['assets/sounds/fx_buy.mp3'], volume: 0.7 },
    sell: { files: ['assets/sounds/fx_sell.mp3'], volume: 0.7 },
    bagOpen: { files: ['assets/sounds/ui_bag_open.mp3'], volume: 0.7 },
    bagClose: { files: ['assets/sounds/ui_bag_close.mp3'], volume: 0.6 },
    bookOpen: { files: ['assets/sounds/ui_book_open.mp3'], volume: 0.7 },
    bookClose: { files: ['assets/sounds/ui_book_close.mp3'], volume: 0.6 },
    page: { files: ['assets/sounds/ui_page1.mp3', 'assets/sounds/ui_page2.mp3', 'assets/sounds/ui_page3.mp3'], volume: 0.6 },
    scrollOpen: { files: ['assets/sounds/ui_scroll_open.mp3'], volume: 0.7 },
    scrollClose: { files: ['assets/sounds/ui_scroll_close.mp3'], volume: 0.6 },
    mapOpen: { files: ['assets/sounds/ui_map_open.mp3'], volume: 0.7 },
    mapClose: { files: ['assets/sounds/ui_map_close.mp3'], volume: 0.6 },
    write: { files: ['assets/sounds/ui_write.mp3'], volume: 0.8 },
    click: { files: ['assets/sounds/ui_click.mp3'], volume: 0.45, rate: [0.97, 1.03] },
    select: { files: ['assets/sounds/ui_select.mp3'], volume: 0.5, rate: [0.95, 1.05] },
    start: { files: ['assets/sounds/ui_start.mp3'], volume: 0.7 },
    tick: { files: ['assets/sounds/tick.wav'], volume: 0.8 },
    equipMetal: { files: ['assets/sounds/fx_equip_metal.mp3'], volume: 0.7 },
    equipWood: { files: ['assets/sounds/fx_equip_wood.mp3'], volume: 0.7 },
    equipShield: { files: ['assets/sounds/fx_equip_shield.mp3'], volume: 0.7 },
    item: { files: ['assets/sounds/fx_item.mp3'], volume: 0.6, rate: [0.92, 1.08] },
    itemDrop: { files: ['assets/sounds/fx_item_drop.mp3'], volume: 0.6, rate: [0.92, 1.08] },
    potion: { files: ['assets/sounds/fx_potion.mp3'], volume: 0.8 },
    bandage: { files: ['assets/sounds/fx_bandage.mp3'], volume: 0.8 },
    heal: { files: ['assets/sounds/fx_heal.mp3'], volume: 0.4 },
    forge: { files: ['assets/sounds/fx_forge.mp3'], volume: 0.9 },
    fire: { files: ['assets/sounds/fx_fire.mp3'], volume: 0.6 },
    echo: { files: ['assets/sounds/fx_echo.mp3'], volume: 0.6 },
    key: { files: ['assets/sounds/fx_key.mp3'], volume: 0.8 },
    silence: { files: ['assets/sounds/fx_silence.mp3'], volume: 0.7 },
    seal: { files: ['assets/sounds/fx_seal.mp3'], volume: 0.6 },
    tier: { files: ['assets/sounds/fx_tier.mp3'], volume: 0.7 },
    win: { files: ['assets/sounds/fx_win.mp3'], volume: 0.6 },
    death: { files: ['assets/sounds/fx_death.mp3'], volume: 0.8 },
    crow: { files: ['assets/sounds/fx_crow.mp3'], volume: 0.35, rate: [0.9, 1.1] },
    // the fight: the weapon's swing and contact, where it landed, the guard, the miss
    sword: { files: ['assets/sounds/fx_sword1.mp3', 'assets/sounds/fx_sword2.mp3', 'assets/sounds/fx_sword3.mp3'], volume: 0.8, rate: [0.94, 1.06] },
    axe: { files: ['assets/sounds/fx_axe1.mp3', 'assets/sounds/fx_axe2.mp3', 'assets/sounds/fx_axe3.mp3'], volume: 0.8, rate: [0.94, 1.06] },
    dagger: { files: ['assets/sounds/fx_dagger1.mp3', 'assets/sounds/fx_dagger2.mp3', 'assets/sounds/fx_dagger3.mp3'], volume: 0.8, rate: [0.94, 1.08] },
    hammer: { files: ['assets/sounds/fx_hammer1.mp3', 'assets/sounds/fx_hammer2.mp3', 'assets/sounds/fx_hammer3.mp3'], volume: 0.8, rate: [0.94, 1.06] },
    stick: { files: ['assets/sounds/fx_stick1.mp3', 'assets/sounds/fx_stick2.mp3'], volume: 0.8, rate: [0.92, 1.08] },
    punch: { files: ['assets/sounds/fx_punch1.mp3', 'assets/sounds/fx_punch2.mp3', 'assets/sounds/fx_punch3.mp3', 'assets/sounds/fx_punch4.mp3'], volume: 0.8, rate: [0.9, 1.1] },
    flesh: { files: ['assets/sounds/fx_flesh1.mp3', 'assets/sounds/fx_flesh2.mp3', 'assets/sounds/fx_flesh3.mp3', 'assets/sounds/fx_flesh4.mp3'], volume: 0.7, rate: [0.92, 1.08] },
    meat: { files: ['assets/sounds/fx_meat1.mp3', 'assets/sounds/fx_meat2.mp3'], volume: 0.75, rate: [0.9, 1.1] },
    clang: { files: ['assets/sounds/fx_clang1.mp3', 'assets/sounds/fx_clang2.mp3'], volume: 0.75, rate: [0.94, 1.08] },
    thud: { files: ['assets/sounds/fx_thud1.mp3', 'assets/sounds/fx_thud2.mp3'], volume: 0.8, rate: [0.92, 1.08] },
    chain: { files: ['assets/sounds/fx_chain1.mp3', 'assets/sounds/fx_chain2.mp3'], volume: 0.8, rate: [0.92, 1.08] },
    miss: { files: ['assets/sounds/fx_miss1.mp3', 'assets/sounds/fx_miss2.mp3'], volume: 0.5, rate: [0.9, 1.15] },
    draw: { files: ['assets/sounds/fx_draw.mp3'], volume: 0.6 },
    poison: { files: ['assets/sounds/fx_poison.mp3'], volume: 0.6 },
    splash: { files: ['assets/sounds/fx_splash.mp3'], volume: 0.6, rate: [0.9, 1.1] },
    whisper: { files: ['assets/sounds/vo_whisper.mp3'], volume: 0.45 }
};

/** Voices: hurt, death, attack — variants each. */
const SOUND_VOICES = {
    hero: { hurt: ['assets/sounds/vo_hero_hurt1.mp3', 'assets/sounds/vo_hero_hurt2.mp3', 'assets/sounds/vo_hero_hurt3.mp3', 'assets/sounds/vo_hero_hurt4.mp3'], death: ['assets/sounds/vo_hero_death.mp3'], attack: ['assets/sounds/vo_hero_heavy.mp3'] },
    man: { hurt: ['assets/sounds/vo_man_hurt1.mp3', 'assets/sounds/vo_man_hurt2.mp3'], death: ['assets/sounds/vo_man_death.mp3'], attack: ['assets/sounds/vo_man_attack.mp3'] },
    e1: { hurt: ['assets/sounds/vo_e1_hurt.mp3'], death: ['assets/sounds/vo_e1_death.mp3'], attack: ['assets/sounds/vo_e1_attack.mp3'] },
    e2: { hurt: ['assets/sounds/vo_e2_hurt.mp3'], death: ['assets/sounds/vo_e2_death.mp3'], attack: ['assets/sounds/vo_e2_attack.mp3'] },
    e3: { hurt: ['assets/sounds/vo_e3_hurt.mp3'], death: ['assets/sounds/vo_e3_death.mp3'], attack: ['assets/sounds/vo_e3_attack.mp3'] },
    ghost1: { hurt: ['assets/sounds/vo_ghost1_hurt.mp3'], death: ['assets/sounds/vo_ghost1_death.mp3'], attack: ['assets/sounds/vo_ghost1_attack.mp3'] },
    ghost2: { hurt: ['assets/sounds/vo_ghost2_hurt.mp3'], death: ['assets/sounds/vo_ghost2_death.mp3'], attack: ['assets/sounds/vo_ghost2_attack.mp3'] }
};

/** Each enemy: its voice (and pitch), what its blows sound like, an extra layer. The Shade speaks
 * with the hero's own voice, lower, and strikes with what he died holding. */
const SOUND_ENEMY = {
    shnyr: { voice: 'e1', rate: 1.15, weapon: 'dagger' },
    rotter: { voice: 'e3', rate: 0.88, weapon: 'punch' },
    tibo: { voice: 'e3', rate: 0.7, weapon: 'punch' },
    shade: { voice: 'hero', rate: 0.82, weapon: 'sword' },
    warden: { voice: 'man', rate: 1, weapon: 'stick' },
    chained: { voice: 'e2', rate: 1, weapon: 'chain' },
    faceless: { voice: 'ghost2', rate: 1, weapon: 'dagger' },
    drowned: { voice: 'e3', rate: 0.78, weapon: 'punch', extra: 'splash' },
    communicant: { voice: 'ghost1', rate: 1, weapon: 'meat', start: 'whisper' },
    scribe: { voice: 'e1', rate: 1.3, weapon: 'dagger' },
    executioner: { voice: 'man', rate: 0.86, weapon: 'axe' },
    gatekeeper: { voice: 'e2', rate: 0.8, weapon: 'chain' },
    renye: { voice: 'e3', rate: 1.05, weapon: 'punch', extra: 'splash' },
    collector: { voice: 'man', rate: 1.08, weapon: 'hammer' },
    judge: { voice: 'man', rate: 0.8, weapon: 'sword' }
};

/** Music: one looped track at a time. */
const SOUND_MUSIC = {
    menu: 'assets/sounds/mus_menu_hunger_below.mp3',
    town: 'assets/sounds/mus_town.mp3',
    tavern: 'assets/sounds/mus_tavern.mp3',
    road: 'assets/sounds/mus_road.mp3',
    cellar: 'assets/sounds/mus_cellar.mp3',
    t1: 'assets/sounds/mus_t1.mp3',
    t2: 'assets/sounds/mus_t2.mp3',
    t3: 'assets/sounds/mus_t3.mp3',
    t4: 'assets/sounds/mus_t4.mp3',
    t5: 'assets/sounds/mus_t5.mp3',
    chase: 'assets/sounds/mus_tension.mp3',
    hunt: 'assets/sounds/mus_hunt.mp3',
    fight1: 'assets/sounds/mus_fight1.mp3',
    fight2: 'assets/sounds/mus_fight2.mp3',
    fight3: 'assets/sounds/mus_fight3.mp3',
    fight4: 'assets/sounds/mus_fight4.mp3',
    fight5: 'assets/sounds/mus_fight5.mp3',
    tibo: 'assets/sounds/mus_boss1.mp3',
    gatekeeper: 'assets/sounds/mus_boss2.mp3',
    renye: 'assets/sounds/mus_boss3.mp3',
    collector: 'assets/sounds/mus_boss4.mp3',
    judge: 'assets/sounds/mus_boss5.mp3',
    shade: 'assets/sounds/mus_shade.mp3',
    death: 'assets/sounds/mus_death.mp3',
    ending: 'assets/sounds/mus_ending.mp3'
};

/** Ambience: the place's bed under the music. */
const SOUND_AMB = {
    town: 'assets/sounds/env_town.mp3',
    cemetery: 'assets/sounds/env_cemetery.mp3',
    crypt: 'assets/sounds/env_crypt.mp3',
    forge: 'assets/sounds/env_forge.mp3',
    tavern: 'assets/sounds/env_tavern.mp3',
    watch: 'assets/sounds/env_watch.mp3',
    road: 'assets/sounds/env_road.mp3',
    t1: 'assets/sounds/env_t1.mp3',
    t2: 'assets/sounds/env_t2.mp3',
    t3: 'assets/sounds/env_t3.mp3',
    t4: 'assets/sounds/env_t4.mp3',
    t5: 'assets/sounds/env_t5.mp3'
};

const SOUND_MENU_FIRES = ['assets/sounds/env_menu_brazier_l.wav', 'assets/sounds/env_menu_brazier_r.wav'];

/** A place: [music, ambience, volume of the music]. Town places by TOWN_PLACES id, tiers by number. */
const SOUND_SCENES = {
    menu: ['menu', '', 0.8],
    town: ['town', 'town', 0.7],
    'town:crypt': ['town', 'crypt', 0.5],
    'town:cemetery': ['town', 'cemetery', 0.6],
    'town:forge': ['town', 'forge', 0.55],
    'town:tavern': ['tavern', 'tavern', 0.55],
    'town:descent': ['town', 'town', 0.6],
    'town:watch': ['town', 'watch', 0.55],
    'town:gate': ['road', 'road', 0.6],
    'town:northgate': ['road', 'road', 0.5],
    'town:yard': ['town', 'road', 0.5],
    'town:square': ['town', 'town', 0.65],
    'town:street': ['town', 'road', 0.55],
    'town:belfry': ['road', 'road', 0.6],
    'town:trade': ['town', 'watch', 0.5],
    'town:hall': ['town', 'crypt', 0.45],
    'town:chapel': ['town', 'crypt', 0.5],
    'town:veda': ['town', 'watch', 0.5],
    cellar: ['cellar', 'crypt', 0.6],
    road: ['road', 'road', 0.7],
    1: ['t1', 't1', 0.6],
    2: ['t2', 't2', 0.6],
    3: ['t3', 't3', 0.6],
    4: ['t4', 't4', 0.6],
    5: ['t5', 't5', 0.6],
    death: ['death', '', 0.8],
    ending: ['ending', '', 0.9]
};

/** Weapons that sound as wood, whatever their group. */
const SOUND_WOOD = ['club', 'greatclub', 'quarterstaff', 'whip'];

/** @satisfies {Record<string, any>} */
const Sfx = {
    /** @type {Record<string, number>} the variant each effect played last */
    last: {},
    ground: '',          // 'wet' — the hero's steps splash (Топи)
    base: '',            // the place's key (SOUND_SCENES)
    mode: 'calm',        // calm | chase | hunt | fight
    fightTrack: '',
    dangerAt: 0,         // when the chase music came: it holds a while before the calm returns
    duckLevel: 1,

    /** @type {Array<SoundHandle | null>} */
    menuFires: [null, null],
    /** @type {SoundHandle | null} */
    menuDistant: null,
    menuDistantAt: 0,

    rand(a, b) { return a + Math.random() * (b - a); },

    // An effect by name; opts as Sound3D.play (volume multiplies the effect's own). Never throws.
    /** @param {string} name @param {any} [opts] */
    play(name, opts) {
        const d = SOUND_FX[name];
        if (!d) return null;
        const o = opts || {}, n = d.files.length;
        let k = Math.floor(Math.random() * n);
        if (n > 1 && k === this.last[name]) k = (k + 1) % n;
        this.last[name] = k;
        const rate = (d.rate ? this.rand(d.rate[0], d.rate[1]) : 1) * (o.rate || 1);
        const volume = (d.volume == null ? 1 : d.volume) * (o.volume == null ? 1 : o.volume);
        try { return Sound3D.play(d.files[k], Object.assign({}, o, { volume, rate })); } catch (e) { return null; }
    },

    // The hero's step: stone, or water on the wet tier.
    step(opts) { return this.play(this.ground === 'wet' ? 'stepWet' : 'step', opts); },

    // A cry: who — 'hero' or an enemy id; what — hurt | death | attack.
    voice(who, what, opts) {
        const e = who === 'hero' ? { voice: 'hero', rate: 1 } : SOUND_ENEMY[who];
        const set = e && SOUND_VOICES[e.voice], files = set && set[what];
        if (!files || !files.length) return null;
        const key = 'vo:' + e.voice + ':' + what, n = files.length;
        let k = Math.floor(Math.random() * n);
        if (n > 1 && k === this.last[key]) k = (k + 1) % n;
        this.last[key] = k;
        try { return Sound3D.play(files[k], Object.assign({ volume: 0.85 }, opts || {}, { rate: (e.rate || 1) * this.rand(0.96, 1.04) })); } catch (err) { return null; }
    },

    // The sound of a blow by the weapon (an item id or a group, with the items in hand).
    /** @param {string} w @param {string[]} [items] */
    weapon(w, items) {
        const id = typeof BRAWL_ITEMS !== 'undefined' && BRAWL_ITEMS[w] ? w : (items || []).find(x => typeof Brawl !== 'undefined' && Brawl.groupOf(x) === w) || w;
        if (SOUND_WOOD.includes(id)) return 'stick';
        if (id === 'shovel') return 'clang';
        const g = typeof Brawl !== 'undefined' ? Brawl.groupOf(id) || id : id;
        return { swords: 'sword', swords2h: 'sword', knives: 'dagger', spears: 'dagger', axes: 'axe', axes2h: 'axe', polearms: 'axe', maces: 'hammer', mauls: 'hammer', shields: 'thud', whips: 'stick' }[g] || 'punch';
    },

    // What a landed blow of this weapon sounds like on a body: a cut or a thud.
    landing(sound) { return sound === 'sword' || sound === 'dagger' || sound === 'axe' ? 'flesh' : 'meat'; },

    // His blows: the Shade's by what he died holding, the others' by SOUND_ENEMY.
    foeWeapon(s) {
        const m = s && s.foe && s.foe.mirror;
        if (m) return this.weapon(m.items[0], m.items);
        const e = SOUND_ENEMY[s && s.enemyId];
        return e ? e.weapon : 'punch';
    },

    // His guard: the Shade's by his hands, the rest by what they fight with.
    foeGuard(s) {
        const m = s && s.foe && s.foe.mirror;
        if (m) return this.guard(m.items);
        const w = (SOUND_ENEMY[s && s.enemyId] || {}).weapon;
        return w === 'punch' || w === 'meat' ? 'meat' : w === 'stick' ? 'thud' : 'clang';
    },

    // What a guard takes a blow on: a shield, a weapon, the bare arms.
    guard(items) {
        const list = items || [];
        if (list.some(x => typeof Brawl !== 'undefined' && Brawl.groupOf(x) === 'shields')) return 'thud';
        return list.some(x => x && x !== 'fist') ? 'clang' : 'meat';
    },

    // --- Music and ambience --------------------------------------------------------------------

    // The place: its music and ambience, crossfaded; any fight or chase over.
    scene(key) {
        this.base = String(key);
        this.mode = 'calm';
        this.ground = key === 3 || key === '3' ? 'wet' : '';
        this.apply();
        if (key === 'menu') {
            for (const file of [...SOUND_MENU_FIRES, ...SOUND_FX.menuDistant.files]) Sound3D.load(file);
        }
    },

    /** @param {readonly number[]} fireAges */
    menuAir(fireAges) {
        if (this.base !== 'menu') return;
        SOUND_MENU_FIRES.forEach((file, i) => {
            if (fireAges[i] < 0 || this.menuFires[i]) return;
            this.menuFires[i] = Sound3D.play(file, {
                loop: true, channel: 'ambience', volume: i ? 0.68 : 0.59, fadeIn: 0.55
            });
        });
        const ctx = Sound3D.ctx;
        if (!this.menuFires.every(Boolean) || ctx?.state !== 'running') return;
        if (!this.menuDistantAt) this.menuDistantAt = ctx.currentTime + this.rand(25, 50);
        if (ctx.currentTime < this.menuDistantAt || this.menuDistant?.playing) return;
        this.menuDistant = this.play('menuDistant', { channel: 'ambience' });
        this.menuDistantAt = ctx.currentTime + this.rand(25, 50);
    },

    leaveMenu() {
        for (const fire of this.menuFires) fire?.stop(0.35);
        this.menuDistant?.stop(0.35);
        this.menuFires.fill(null);
        this.menuDistant = null;
        this.menuDistantAt = 0;
        if (this.base === 'menu') Sound3D.music(null, { fade: 0.35 });
    },

    // A fight starts: the boss's or the Shade's own music, else the tier's battle; the ambience stays, lower.
    fight(enemyId, tier) {
        this.mode = 'fight';
        this.fightTrack = SOUND_MUSIC[enemyId] || SOUND_MUSIC['fight' + Math.max(1, Math.min(5, tier || 1))];
        this.apply();
        const e = SOUND_ENEMY[enemyId];
        this.play('draw');
        if (e && e.start) this.play(e.start);
    },

    // Danger out of a fight: 0 — the place's music, 1 — someone is after the hero, 2 — the hunt.
    // The chase music holds 15 s before the calm returns (no flicker).
    danger(level) {
        if (this.mode === 'fight') return;
        const want = level >= 2 ? 'hunt' : level >= 1 ? 'chase' : 'calm';
        if (want === this.mode) { if (want !== 'calm') this.dangerAt = Date.now(); return; }
        if (want === 'calm' && Date.now() - this.dangerAt < 15000) return;
        if (want !== 'calm') this.dangerAt = Date.now();
        this.mode = want;
        this.apply();
    },

    apply() {
        const sc = SOUND_SCENES[this.base] || SOUND_SCENES[this.base.split(':')[0]] || null;
        if (!sc) return;
        const track = this.mode === 'fight' ? this.fightTrack : this.mode === 'hunt' ? SOUND_MUSIC.hunt : this.mode === 'chase' ? SOUND_MUSIC.chase : SOUND_MUSIC[sc[0]];
        const vol = (this.mode === 'calm' ? sc[2] : 0.75) * this.duckLevel;
        try {
            Sound3D.music(track || null, { volume: vol, fade: this.base === 'menu' ? 0.35 : this.mode === 'fight' ? 0.8 : 2,
                loopGap: track === SOUND_MUSIC.menu ? 30 : 0 });
            Sound3D.ambience(SOUND_AMB[sc[1]] || null, { volume: (this.mode === 'fight' ? 0.5 : 1) * this.duckLevel, fade: 2 });
        } catch (e) { /* no audio */ }
    },

    // Speech and reports: the beds step back (0..1), and come back.
    duck(level) {
        const v = Math.max(0, Math.min(1, level));
        if (Math.abs(v - this.duckLevel) < 0.01) return;
        this.duckLevel = v;
        const sc = SOUND_SCENES[this.base] || SOUND_SCENES[this.base.split(':')[0]];
        const b = Sound3D._beds || {};
        if (b.music) b.music.setVolume((this.mode === 'calm' && sc ? sc[2] : 0.75) * v);
        if (b.ambience) b.ambience.setVolume((this.mode === 'fight' ? 0.5 : 1) * v);
    },

    // Every UI button clicks (a delegated listener); the ones with their own sound are skipped:
    // the fight's zones and belt, the bag's things, the talk's answers.
    init() {
        if (this.inited || typeof document === 'undefined') return;
        this.inited = true;
        const skip = /^(bA|bD|bBelt|hwIt_|hwBi_|hwCell|hwBc_|hwHand|hwBelt|hwBlock|hwD\d|talkOpt|talkSkip|tmNode|chrSWheel|chrBWheel|chrSGrip|chrBGrip)/;
        document.addEventListener('pointerdown', (e) => {
            const t = /** @type {HTMLElement} */ (e.target), el = t && t.closest ? /** @type {HTMLElement} */ (t.closest('[data-ui]')) : null;
            if (!el || e.button !== 0) return;
            const id = el.dataset.ui, u = UI.get(id);
            if (u && u.def && u.def.kind === 'button' && !skip.test(id)) this.play('click');
        }, true);
    }
};
