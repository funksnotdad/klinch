// Constants.js — ALL the kit's numbers: location, camera, render. Loaded FIRST:
// the other modules read these globals. Edited by the editor (_utils/editor): the server
// patches only lines of the form `const NAME = <number>;` — keep values as numeric
// literals (colors — 0xRRGGBB); the editor won't touch a formula.
const GAME_VERSION = '0.1.0'; // build version: ?v= on scripts (tools/build.mjs) and the archive name

// localStorage shim: in a sandbox iframe and when site data is blocked, direct access throws SecurityError.
// All storage access goes through Store only.
/** @satisfies {Record<string, any>} */
const Store = {
    get(key) {
        try { return localStorage.getItem(key); } catch (e) { return null; }
    },
    set(key, value) {
        try { localStorage.setItem(key, value); return true; } catch (e) { return false; }
    },
    remove(key) {
        try { localStorage.removeItem(key); } catch (e) { /* nothing to remove */ }
    },
    // JSON parsing that never throws: a broken value = as if there were no save.
    getJSON(key, fallback = null) {
        const raw = Store.get(key);
        if (raw === null) return fallback;
        try {
            const parsed = JSON.parse(raw);
            return (parsed && typeof parsed === 'object') ? parsed : fallback;
        } catch (e) {
            console.warn('Store: повреждённое значение "' + key + '", сбрасываю.');
            Store.remove(key);
            return fallback;
        }
    }
};

// Phone or tablet: user agent, iPad posing as a Mac, touch on a small screen.
const IS_MOBILE = (() => {
    const userAgentMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
    const hasTouchScreen = ('ontouchstart' in window) || (navigator.maxTouchPoints > 0);
    const isSmallScreen = Math.max(window.innerWidth, window.innerHeight) <= 1366 &&
        Math.min(window.innerWidth, window.innerHeight) <= 1024;
    const isiPad = /iPad/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    return userAgentMobile || isiPad || (hasTouchScreen && isSmallScreen);
})();

// --- LOCATION (Location3D.js, Terrain3D.js). World units are px: x to the right, y down
// the map, height up (skill world3d, §Coordinates). ---
const LOCATION_WIDTH = 2048;            // px: location width (the area the game camera stays within)
const LOCATION_HEIGHT = 2048;           // px: location height
const LOCATION_GROUND = 0;              // ground texture: 0 — grass, 1 — sand, 2 — snow (Location3D.GROUNDS)
const GROUND_TILE_SIZE = 512;           // world px per one repeat of the ground texture
const TERRAIN_NOISE_AMP = 66;           // px: hill amplitude (0 — flat ground)
const TERRAIN_NOISE_SCALE = 800;        // px: hill size
const TERRAIN_NOISE_SEED = 4;           // terrain noise seed
const TERRAIN_BASE = 0;                 // px: mean ground level
const TERRAIN_CELL = 8;                 // px: terrain grid step (mobile — no finer than 12)

// --- MODELS (Gltf3D.js) and UI (UI.js) ---
const MODEL_CLIP_BLEND_SEC = 0.2;       // s: cross-fade between animation clips of a .glb model (idle -> run); 0 — instant
const UI_REF_HEIGHT = 720;              // px: the screen height the UI layout (UILayout.js) is drawn for; the UI scales with the screen height, 0 — no scaling
const UI_REF_WIDTH = 1280;              // px: its width; a landscape screen narrower than that shape (16:10, 4:3) scales the UI by the width, 0 — by the height only
// 2026-12-02 decision #142: the thin Nordic look of the Babylon GUI layer (Theme.js, UIGui.js)
const UI_GUI_IDLE = 0.65;               // 0..1: brightness of a button nobody points at
const UI_GUI_OFF = 0.3;                 // 0..1: brightness of a disabled button
const UI_GUI_FADE_SEC = 0.15;           // s: a button lighting up, an element showing or hiding
const UI_GUI_LINE = 1.5;                // px: every line of the interface (underline, bar, marker)
const UI_GUI_UNDERLINE = 0.6;           // 0..1: the underline of a chosen button as a share of its width
const UI_GUI_TRACK = 0.16;              // 0..1: brightness of an empty bar track
const UI_GUI_LOW = 0.3;                 // 0..1: a health bar below this share turns red

// --- SOUND (Sound3D.js): channel volumes; a sound with a place on the map is heard from where
// the CAMERA is — its audible region is a sphere of AUDIO_FALLOFF_MAX around it ---
const AUDIO_MASTER_VOLUME = 0.8;        // 0..1: everything (0 — silence)
const AUDIO_MUSIC_VOLUME = 0.6;         // 0..1: the 'music' channel
const AUDIO_SFX_VOLUME = 1;             // 0..1: the 'sfx' channel — effects and object sounds
const AUDIO_AMBIENCE_VOLUME = 0.7;      // 0..1: the 'ambience' channel: the place's looped bed under the music
const AUDIO_FALLOFF_MIN = 150;          // px: full volume while the camera is this close to a sound (0 — it fades from the source itself)
const AUDIO_FALLOFF_MAX = 1024;         // px: from here on it is silent (fades linearly in between); an object may set its own pair. The camera stands ~800 px from its look-at point at zoom 1
const AUDIO_PAN = 0.7;                  // 0..1: how far a sound at the side of the screen goes into one ear (0 — mono)

// --- SAMPLE GAME (Game.js): the "Run" button, the energy bar ---
const GAME_RUN_SEC = 8;                 // s: a full energy bar lasts this long while running
const GAME_REST_SEC = 4;                // s: an empty energy bar refills in this time while standing
const GAME_STEP_SEC = 0.35;             // s: between footstep sounds while the character runs

// --- CAMERA (CameraControl.js): target on the map, azimuth, pitch and zoom. Zoom is
// screen px per world px at the look-at point; distance is derived from it. Flight
// (WASD, Q/E) lifts the look-at point off the ground. ---
const CAMERA_FOV_DEG = 60;              // vertical field of view (first person, GDD §8.1)
const CAMERA_AZIMUTH_DEG = -90;         // where the camera looks on the map: −90 — north up, 0 — east up
const CAMERA_PITCH_DEG = 57;            // pitch toward the ground: 90 — straight from above, less — more perspective
const CAMERA_ZOOM = 1;                  // starting zoom: PC and tablets
const CAMERA_ZOOM_MOBILE = 0.7;         // starting zoom: phones (longer screen side < 1024)
const CAMERA_ZOOM_MIN = 0.5;            // wheel and pinch won't zoom out further (below this the ground edge gets into the frame)
const CAMERA_ZOOM_MAX = 3;              // won't zoom in closer
const CAMERA_ZOOM_WHEEL_STEP = 0.12;    // fraction of zoom per one wheel notch
const CAMERA_ZOOM_LERP = 0.18;          // zoom smoothing: fraction of the remainder per frame
const CAMERA_FOLLOW_LERP = 0.05;        // following an object (follow): fraction of the remainder per frame
const CAMERA_FLY_SPEED = 900;           // flight on WASD, arrows and Q/E: screen px/s (over the world — divided by zoom)
const CAMERA_LIMITS = 0;                // game camera limits: 0 — free flight, 1 — pitch within CAMERA_ORBIT_PITCH_*, target inside the location, flight ceiling; the ground edge stays out of the frame
const CAMERA_LIFT_MAX = 600;            // px, with limits: how high above the ground flight lifts the look-at point (higher — the ground edge gets into the frame)
const CAMERA_ORBIT = 1;                 // camera rotation by the player (RMB: look-around, orbit while following an object): 0 — orientation fixed, 1 — allowed
const CAMERA_ORBIT_DEG_PER_PX = 0.3;    // degrees of rotation per screen px of drag
const CAMERA_ORBIT_PITCH_MIN_DEG = 35;  // with limits: won't go lower toward the ground (the limit also rises on its own — ground edge stays out of the frame)
const CAMERA_ORBIT_PITCH_MAX_DEG = 88;  // with limits: higher — almost straight from above

// --- DUNGEON (Dungeon3D.js, FirstPerson.js): the first-person grid crawler. 1 px = 1 cm.
// Light per the art bible: a warm key per room, a cold dim fill, cold fog. ---
const DUNGEON_CELL = 400;               // px: grid cell, 4 m (GDD §8.1)
const DUNGEON_CEILING = 350;            // px: ceiling height
const DUNGEON_FOG_COLOR = 0x0f1216;     // fog and background color underground
const DUNGEON_FOG_DENSITY = 0.0006;     // EXP2 fog: a room reads, the far end of a corridor sinks into the dark
const DUNGEON_FILL_COLOR = 0x33404c;    // cold fill (hemispheric light): everything outside warm light
const DUNGEON_FILL_INTENSITY = 0.15;    // cold fill strength
const DUNGEON_ENEMY_GLOW = 0.2;         // an enemy's own faint light (share of its colour): it reads in a dark corridor
const DUNGEON_TORCH_COLOR = 0xe0a35a;   // warm key light: candle, torch, campfire
const DUNGEON_TORCH_INTENSITY = 1.8;    // candle strength
const DUNGEON_TORCH_RANGE = 900;        // px: candle light reach
const DUNGEON_TORCH_FLICKER = 0.08;     // 0..1: candle flicker depth (0 — steady)
const DUNGEON_SEAL_LIGHT_INTENSITY = 0.8; // the Seal's weak glow around the hero: enough to read a pose and walk back (GDD §8.3)
const DUNGEON_SEAL_LIGHT_RANGE = 950;   // px: the Seal's glow reach (#59: wide halls — a chest by the wall a cell ahead is seen)
const DUNGEON_STONE_SPECULAR = 0.18;    // wet stone highlight 0..1
const DUNGEON_STONE_SPEC_POWER = 18;    // wet stone highlight size (larger — smaller)
const DUNGEON_WALL_COLOR = 0x5a544a;    // wall stone in light
const DUNGEON_FLOOR_COLOR = 0x47423b;   // floor slabs
const DUNGEON_CEILING_COLOR = 0x3a3631; // vault stone
const DUNGEON_MORTAR_COLOR = 0x1d1916;  // mortar between stones
const FP_EYE_HEIGHT = 165;              // px: hero's eye height (GDD §8.1)
const FP_STRIDE_PX = 170;               // px: M25 — one stride; a cell is crossed in round(cell / stride) footfalls (8 m — 5)
const FP_FOOTSTEP_SEC = 0.2;            // s: one footfall (animation only, rules do not wait for it); a step back — ×1.15
const FP_FOV_DEG = 72;                  // vertical field of view walking the Vault (#59: wider — a room's interior is in view); a fight narrows it
const FP_TURN_SEC = 0.25;               // s: a 90° turn
const FP_CLIMB_SEC = 2.4;                // s: up or down the rungs to the next floor (Storeys)
const FP_DROP_SEC = 1.1;                 // s: a jump down over a broken parapet
const FP_BOB = 4;                       // px: the head dips on each footfall (0 — none: the comfort option)
const FP_SWAY_PX = 2;                   // px: the body shifts to the planted foot, left — right (0 — none)
const FP_ROLL_DEG = 0.5;                // °: the head tilts with the sway (0 — none)

// --- DUEL «Клинч» (Duel.js, GDD v0.4 §4–§5). Starting hypotheses, not measured balance.
// Tables (poses, attacks, the response matrix) live in DuelData.js. ---
const DUEL_HERO_HP = 100;               // hero HP
const DUEL_HERO_POSTURE = 50;           // hero Posture (balance, not stamina per swing)
const DUEL_CHARGES = 3;                 // dodge charges at the start of every duel
const DUEL_SWORD_HP = 12;               // short sword: HP per clean strike
const DUEL_SWORD_POSTURE = 4;           // short sword: enemy Posture per clean strike
const DUEL_SHOVE_COST = 10;             // Shove costs this much own Posture; allowed only above it
const DUEL_REGEN_HERO = 6;              // hero Posture back at the end of a turn without any Posture loss
const DUEL_REGEN_ENEMY = 4;             // enemy Posture back at the end of a turn without any Posture loss
const DUEL_STAGGER_RECOVER = 20;        // a knocked-off-balance hero gets this much Posture at the end of the turn
const DUEL_FINISHER_MULT = 2.5;         // Finisher on an opportunity turn: sword HP × this (HP only)
const DUEL_OPPORTUNITY_POSTURE = 0.4;   // enemy survives the opportunity turn with this share of max Posture (min 1)
const DUEL_SHNYR_HP = 60;              // shnyr raider
const DUEL_SHNYR_POSTURE = 40;
const DUEL_SHNYR_DMG = 12;             // base damage: matrix shares are taken of it
const DUEL_ROTTER_HP = 32;              // rotter
const DUEL_ROTTER_POSTURE = 24;
const DUEL_ROTTER_DMG = 8;
const DUEL_INSPECT_CHARGE = 1;          // «Присмотреться» costs this many dodge charges (PT-01; 0 — free)
const DUEL_INSPECT_CANCELS_STRIKE = 1;  // 1 — «Присмотреться» also costs the own strike this turn (GDD §5.2), 0 — the strike stays
const DUEL_DECISION_SEC = 10;           // s: a turn lasts this long, then the clash resolves the chosen response — none chosen: no defence (PT-03; 0 — no timer)
const SORTIE_DEATH_DEBT = 40;           // silver of debt per death (GDD §9.3)
const SORTIE_DEBT_MAX = 120;            // the debt cap of P0
const SORTIE_SEAL_CYCLE = 4;            // the Moon's cycle (2026-11-22): the 4th death in a row with debt left ends the game
const SORTIE_FIRE_SEC = 60;             // s by a campfire from no HP to full
const SORTIE_FIRE_HP = 60;              // HP a campfire gives in all before it burns out (then Чутьё +1)
const SORTIE_FIRE_STEP = 6;             // s: so often the walkers of the tier step while the hero sits
const SORTIE_REST_SEC = 150;             // s of sitting anywhere from no HP to full (a campfire is 60)
const SORTIE_REST_TURN_HP = 3;          // every so many HP of such rest the walkers of the tier take a step
const SORTIE_FIRE_CHANCE = 30;          // % a quiet room (Fires.js) has a campfire this Moon
const SORTIE_SHOP_PICKS = 2;            // weapons on Radim's shelf a Moon
const SORTIE_BED_PRICE = 8;              // silver: a bed for the night at the tavern (full HP and a new Moon)
const SORTIE_WITHHOLD = 0.25;           // a live exit withholds min(debt, floor(this × new income))
const SORTIE_END_ECHO = 20;             // #82 to break the Seal at the Door: the three Keys and this many Echoes…
const SORTIE_END_SILENCE_MAX = 1;       // …with no more Silence than this (Lore arc-klyuchnik)
const SORTIE_OPEN_SILENCE = 3;          // Silence that opens the Vault's ending (believe the Hunger again)
const SORTIE_ESCAPE_GUARD_PCT = 70;     // «Идти к выходу»: % a living guard stops you when the way goes through his room
const SORTIE_ESCAPE_WALKER_PCT = 35;    // …% a walker stops you when it stands this near the way…
const SORTIE_ESCAPE_NEAR = 2;           // …cells
const SORTIE_ESCAPE_STEPS_SEC = 24;     // steps a second while the way out is walked in the dark
const SORTIE_ESCAPE_MAX_SEC = 3;        // s: the walk in the dark is never longer
const SORTIE_JANEK_SLACK = 14;          // #82 actions to spare when the hero goes straight from the Пролом to the stairs (the sleepwalker)
const SORTIE_FULL_ECHO = 12;            // fewer Echoes than this — the guard's ending without the truth
const SORTIE_CONTRACT_PAY = 80;         // «Железо для горна»: silver for the package, paid on a live exit
const SORTIE_FORGE_SILVER = 60;         // «Первый огонь»: silver
const SORTIE_FORGE_IRON = 1;            // «Первый огонь»: iron packs
const SORTIE_BODY_LEN = 107;            // px: how far a lying body reaches from its feet (M17)
const SORTIE_BODY_HALF = 45;            // px: half of its width, the arms spread
const SORTIE_BODY_GAP = 125;            // px between the middles of two bodies lying side by side
const SORTIE_BELT_SLOTS = 3;            // the belt: slots of consumables outside the bag, Q/W/E in a fight (M20, #60)
const SORTIE_BAG_W = 8;                 // the bag: a grid of cells, items lie on their footprint (M20; Dark and Darker — 10×5)
const SORTIE_BAG_H = 5;
const SORTIE_STASH_W = 6;               // the town's stash «Кладовая» (#62, Dark and Darker's stash): a tab's grid
const SORTIE_STASH_H = 7;
const SORTIE_STASH_TABS = 3;
const SORTIE_SELL_RATE = 0.5;           // a merchant buys at this share of the price (#65, Dark and Darker pays little)
const SORTIE_BUYBACK = 6;
const SORTIE_RARE_CHANCE = 0.05;        // a chest holds a weapon or a shield of the base set (#56: «крайне мал»), rolled once a Moon
const TRAP_SNARE_REACH = 8;             // a chasing walker steps on a trap only this near the hero, cells of his way
const MIMIC_CHANCE = 0.07;              // a shut chest is a mimic this Moon
const MIMIC_KNOCK_HEARD = 4;            // cells a knock on a lid is heard
const PLATE_NEED = 4;                   // bag cells of things on a slab that hold its grate up
const COMBO_HEARD = 10;                 // cells a wrong lever of three is heard
const ALTAR_BLOOD = 0.25;               // of the HP max the bowl takes as blood (2026-11-26, list 17)
const ALTAR_HUSH = 3;                   // growths of Чутьё the blood holds back
const ALTAR_SILVER = 10;                // silver a tier the bowl takes
const ALTAR_HANDS_AC = 5;               // AC against traps and chests with teeth after silver, the rest of the sortie
const ALTAR_FEED = 2;                   // Чутьё off at once for a remedy
const LOCK_DC_CHEST = 10;               // a chest's lock against d20 + Ловкость of a pick (2026-11-26, list 16), plus LOCK_DC_TIER a tier
const LOCK_DC_DOOR = 13;                // the locked door's
const LOCK_DC_TIER = 1;
const LOCKPICK_HEARD = 5;               // cells a pick that slipped is heard
const LOCKPICK_BREAK = 0.5;             // a slipped pick breaks this often
const LOCK_KEYS_MIN = 2;                // keys a tier a Moon, each to a lock of its own
const LOCK_KEYS_MAX = 3;
const LOCK_KEY_ON_WALKER = 0.5;         // a key is on a walker's body this often, else behind a loose stone
const VISTA_LANDMARK_WINDOWS = 3;      // windows dug into a tier's landmark hall at most, where the rock is thin (2026-11-26, list 2)
const VISTA_WALL_MAX = 3;              // cells of rock a landmark's window goes through
const VISTA_GLIMPSES = 2;              // chests seen behind bars a tier (list 3)
const VISTA_GLIMPSE_WALL = 4;          // cells of rock the vent to such a chest goes through
const VISTA_GLIMPSE_WALK = 15;         // cells on foot at least from the vent's far side to its chest
const VISTA_SEE = 6;                   // cells off the landmark is seen along open cells
const VISTA_HEAR = 14;                 // cells off its sound is heard (and the room plate tells where it is)
const VISTA_BEACON_SEC = 6;            // seconds between its sounds, about
const VISTA_BEACON_VOLUME = 0.5;
const SHORTCUT_DIG = 7;                // cells of rock an old crawl goes through at most (list 5)
const SHORTCUT_GAIN = 20;              // cells it saves at least
const SHORTCUTS_PER_TIER = 2;
const SHORTCUT_APART = 10;             // cells between two crawls' ends at least
const HAZARD_LEN = 3;                  // cells of a stretch of gas, etching water or burning oil at most (list 21)
const HAZARD_APART = 8;                // cells between two stretches at least
const WOUND_AC = 2;                    // armor class a wound of the head or the body takes (list 26)
const WOUND_DMG = 1;                   // damage a wounded arm takes off each blow
const WOUND_SLOW = 2;                  // initiative a wounded leg takes
const WOUND_HEAVY_PCT = 25;            // % of his HP a heavy blow takes at once to leave a wound (a crit always does)
const MEND_PRICE = 12;                 // silver Веда takes for a wound
const FOOD_PRICE = 8;                  // silver for a bowl of stew at Карма's (list 27; 2026-11-28 the author: doubled)
const FOOD_HP = 6;                     // HP over full it gives, the next sortie
// 2026-11-28 the goods of the townsfolk (decision 128, the author's prices; Goods.js): Карма's dish and drink for the next
// sortie (one of each), Радим's work till the next sortie ends, Веда's belt things and Мартен's scroll of return
const MEAL_ROAST_PRICE = 20;           // Жаркое с салом
const MEAL_ROAST_HIT = 1;              // to hit in the fights of the next sortie
const MEAL_BREAD_PRICE = 12;           // Ржаной хлеб с луком
const MEAL_BREAD_HUSH = 2;             // the first growths of Чутьё it swallows
const MEAL_BEER_PRICE = 10;            // Тёмное пиво
const MEAL_BEER_INIT = 2;              // initiative it adds
const MEAL_BEER_AC = 1;                // armor class it takes
const MEAL_SBITEN_PRICE = 14;          // Травяной сбитень
const MEAL_SBITEN_WARD = 1;            // wounds of the sortie that do not open
const HONE_PRICE = 30;                 // Радим sharpens a one-handed weapon in hand
const HONE_PRICE_2H = 50;              // a two-handed one
const HONE_HIT = 1;                    // to hit with it till the next sortie ends
const FIT_PRICE = 20;                  // he fits a worn piece of armour
const FIT_AC = 1;                      // armor class on its place till the next sortie ends
const ANTIDOTE_ACTS = 10;              // world actions gas and the etching water do not hurt
const QUIET_ACTS = 20;                 // world actions Чутьё does not grow (Настойка тишины)
const SIGHT_ACTS = 30;                 // world actions the traps near are seen (Настойка взгляда)
const SIGHT_CELLS = 6;                 // cells round the hero they are seen in
const BLIND_EXCHANGES = 2;             // exchanges a blinded enemy strikes at a disadvantage
const WARD_SCROLL_AC = 2;              // armor class the scroll of strength adds till the fight ends
const FIRE_SCROLL_DICE = 2;            // the scroll of heat: so many d6 of fire at once
const RECALL_READ_ACTS = 3;            // world actions reading the scroll of return takes out of a fight
const RECALL_READ_SEC = 0.8;           // seconds of the ring for each of them
const RECALL_HP = 1;                   // HP it brings him up with from a deadly blow
const SORTIE_COIN_SHARE = 0.5;         // 2026-11-28 (decision 128) the share of a container's silver (its data, the editor's) that lies in it
const SORTIE_REMEDY_SHARE = 0.4;       // the share of its bandages and draughts (by the Moon's dice): tier I ~6 and ~4 a Moon, not 15 and 10
const TRADE_RATE_OTHER = 0.25;         // a merchant pays this share for a thing not of his craft (list 36)
const TRADE_RATE_BROKER = 0.4;         // Каспар's share for anything
const TRADE_TRUST_1 = 40;              // silver across a counter (both ways) for "known here": a discount, a thing more (list 38)
const TRADE_TRUST_2 = 120;             // for "one of his own"
const TRADE_TRUST_OFF = 0.1;           // the discount a step of trust
const TRADE_TASK_TRUST = 40;           // what a merchant's task done counts as
const TRADE_DEAD_CHANCE = 0.6;         // a Moon Ждан has a thing off a dead man (list 37)
const TRADE_RUMOR_PRICE = 8;           // Каспар's rumour of a chest (list 40)
const TRADE_MAP_PRICE = 20;            // and his map of a tier
const TRADE_INSURE_RATE = 0.25;        // insurance: this share of the thing's price, one death (list 41)
const TRADE_INSURE_MIN = 3;
const ORDER_PAY = 15;                  // silver the Seal pays for an order of a Moon on tier I (list 43)
const ORDER_PAY_TIER = 6;              // and this much more a tier deeper
const ORDER_KILLS = 3;                 // creatures an order to write off asks
const ORDER_CHESTS = 3;                // chests an order to open asks
const ORDER_SILVER = 30;               // silver a tier an order to bring out in one sortie asks
const FIND_TROPHY_CHANCE = 0.08;       // a body holds its kind's trophy, if not found yet (list 44; a master's always)
const FIND_BOOK_CHANCE = 0.06;         // a chest holds a book of its tier
const FIND_BOOK_RICH_CHANCE = 0.25;    // a bound chest does
const CRACKS_PER_TIER = 2;             // cracked walls with a niche behind, a tier (list 7)
const CRACK_HITS_HEAVY = 2;            // blows a heavy weapon needs (two hands, crushing, an axe)
const CRACK_HITS = 4;                  // blows any other blade needs
const CRACK_HEARD = 6;                 // cells a blow is heard
const ACT_LOCK_SEC = 1.4;              // seconds the ring under the cursor fills for a lockpick (list 45)
const ACT_KEY_SEC = 0.5;               // for a key in its lock
const ACT_CRACK_SEC = 0.9;             // for one blow at a cracked wall
const ACT_SEARCH_SEC = 0.8;            // for searching a body the first time
const ACT_BREAK_CELLS = 3;             // a chasing walker this near (cells) breaks the action
const CRACK_APART = 10;
const FLOOD_FAR = 10;                  // cells on foot at least from the flooded passage's mouth to its wheel (list 8)
const FLOOD_REGION = 30;               // cells behind the water at most
const FLOOD_DEPTH = 140;               // px of water over the floor
const STATUE_HEARD = 3;                // cells a statue's grinding is heard (list 15)
const STATUE_FRESCO_NEAR = 20;         // cells on foot at most from the statues to their fresco
const TRAP_JUMP_HURT = 3;               // HP a jump into the hole of a rotten floor costs (2026-11-25, never the last one)
const SORTIE_ARMOR_CHANCE = 0.03;       // a chest holds a piece of armour (2026-11-25: only the Vault has it, and rarely), rolled once a Moon
const SORTIE_BOSS_CHANCE = 0.35;        // a boss's stash holds the boss's own item (#56: «с повышенным шансом»)               // the last sold things a merchant keeps to sell back at the same price            // its tabs; nothing in it is lost to death
const SORTIE_ZHDAN_BANDAGES = 2;        // bandages Ждан gives at the first talk, with his shovel (#58)
const GAME_LOG_FLUSH_SEC = 2;           // s between the game log's batches to the dev server (GameLog.js -> logs/game.log)
const GAME_LOG_REPEATS = 20;            // the same message more often than this in one page load is not written again
const GAME_LOG_WHERE_SEC = 1;           // s between checks of «where the player is» (written only when it changes)
const CHRONICLE_MAX = 300;              // entries the Chronicle keeps (Chronicle.js, saved with the profile); older ones drop off
const CHRONICLE_ROW_STEP = 18;          // px between the lines of its list (a line template's y is the first one)
const CHRONICLE_ROW_CHARS = 80;        // characters in one line of its list; a longer entry wraps
const CHRONICLE_FRESH_SEC = 2;          // s: entries this close to the newest one are the last batch, drawn bright
const CHRONICLE_WHEEL_PX = 33;          // wheel px per line scrolled (a mouse notch of 100 px: three lines)
const CHRONICLE_MIN_W = 300;           // px: the narrowest the player can drag the Chronicle's frame
const CHRONICLE_MIN_H = 120;           // px: the lowest it can be dragged to (the tabs and a few lines)
const CHRONICLE_CHAR_PX = 6.2;         // px one character of its lines takes at font 11 (the line wrap follows the frame's width)
const CHRONICLE_OPT_GAP = 8;            // px between the switches of its settings window
const TALK_TYPE_CPS = 55;               // letters per second: a talk's line types out (Talk.js, #58); 0 — at once
const TOWN_WALK_SPEED = 230;            // map px per second: the hero's mark on the roads of Кромка (TownScene)
const TOWN_WALK_MAX = 4;                // seconds: no walk on the map takes longer
const TALK_WRAP = 80;                   // letters per line in the talk box
const TALK_PAGE = 260;                  // #82: letters of one speaker shown as one page (a new speaker — a new page)
const TIER_CARD_SEC = 4.5;              // #82: s a tier's card stays on the first arrival (a click ends it)
const EXPLORE_MAP_CELL_MIN = 8;         // px of a cell of the open map, the wheel all the way back
const EXPLORE_MAP_CELL_MAX = 42;        // px, all the way in
const EXPLORE_MAP_ZOOM = 1.2;           // how many times a notch of the wheel changes it
const EXPLORE_NOISE_STEP = 2;           // worn armour's noise: every so much of it the enemies hear the hero a cell farther
const EXPLORE_PRESSURE_MAX = 6;             // Чутьё 0…max (GDD §8.4); at max — no Привал
const EXPLORE_SIGHT = 1;                // cells: an enemy notices the hero this near while Чутьё is low (PT 2026-11-20: only right beside him)
// PT 2026-11-20 Чутьё: from 3 the enemies HEAR the hero (by the way, through open doors) and chase him
const EXPLORE_HEAR_3 = 3;               // cells at Чутьё 3 (the Шевеление comes once)
const EXPLORE_HEAR_4 = 5;               // cells at Чутьё 4
const EXPLORE_HEAR_5 = 10;              // cells at Чутьё 5; at the top (6) a second Шевеление and every enemy of the tier hunts the hero
const EXPLORE_KEEP_PRESSURE = 5;        // a tier left (down, up or out to Кромка) keeps at most this much Чутьё for the next visit
const EXPLORE_LEASH = 7;                // cells: farther than this, a chasing enemy loses the hero and walks back to its post
const EXPLORE_BOSS_TETHER = 2;          // cells: a tier's master chases no farther from his post (he keeps the way down)
const EXPLORE_FLEE = 4;                 // cells: the Shade with your bag runs from the hero this near (#68)
const EXPLORE_AUTOPATH_PAUSE = 0.05;     // s between autopath moves (M03): each step stays readable
const EXPLORE_TAP_SIDE = 0.2;           // share of the screen width at each side: a click there turns (PT 2026-11-19, as in the prologue)
const EXPLORE_TAP_BACK = 0.85;          // share of the screen height: a click below it steps back
const DUNGEON_NARROW = 400;             // px: a narrow tunnel's width (map ','), the old 4 m corridor (#59)
const DUNGEON_NARROW_CEILING = 420;     // px: a narrow tunnel's vault, lower than the halls
const DUNGEON_WIDE = 600;               // px: #81 the main collector's width (map ':')
const DUNGEON_WIDE_CEILING = 500;       // px: its vault
const DUNGEON_CRAWL = 240;              // px: #81 a crawl's width (map ';': a break between cellars, a drain to a door)
const DUNGEON_CRAWL_CEILING = 290;      // px: its low earth vault
const DUNGEON_BRICK_COLOR = 0x6b4434;   // #81: the collectors' sooty brick (tier 1 art bible: brick #7A4B3A, darker with soot)
const DUNGEON_GUTTER_COLOR = 0x2b2a24;  // #81: the stale water in a collector's gutter
const DUNGEON_CHANNEL_W_COL = 120;      // px: the channel by the wall of a collector ',' (tier 1 relief, 2026-12-02)
const DUNGEON_CHANNEL_W_MAIN = 180;     // px: the channel by the wall of the main collector ':'
const DUNGEON_CHANNEL_DEPTH = 80;       // px: its bed below the berm
const DUNGEON_WATER_DROP = 40;          // px: the water below the berm
const DUNGEON_WATER_SPEED = 35;         // px a second: the water runs down the channel
const DUNGEON_FALL_SPEED = 160;         // px a second: the water falls where the channel steps down
const DUNGEON_WATER_COLOR = 0x2d3128;   // the channel's running water: dark, brown-green
const DUNGEON_SKY_HEIGHT = 1900;        // px: how high the rock round a ravine rises to its strip of sky
const DUNGEON_SKY_COLOR = 0x24303b;     // the night sky far above a ravine (unlit)
const DUNGEON_SEAM_SAND = 10;           // sand grains per second that always trickle from a seam arch (#59: no sign, only sand)
const DUNGEON_CLUSTER_FROM = 4;         // from this many candles a level puts them into one clustered light (one light slot)
const DUEL_RESPONSE_SEC = 3;            // s: picking a response cuts the turn timer to this, never extends it (PT-05; 0 — off)
const DUEL_POTIONS = 2;                // healing potions per duel (a gauntlet: per the whole series), M02
const DUEL_POTION_TICK_HP = 5;          // HP per portion: the first at once, the next at the start of the following turns
const DUEL_POTION_TICKS = 3;            // portions in one potion (user: «лечит порционно за 3 хода»)
const DUEL_POTION_CANCELS_STRIKE = 0;   // 0 — the potion is a quick action, the strike stays (user #25); 1 — it costs the strike (GDD §5.2)
const DUEL_CHAIN_POSTURE = 16;          // «Рвануть цепь»: enemy Posture lost at once, once per duel (GDD §5.2)
const DUEL_CHAIN_CANCELS_STRIKE = 1;    // 1 — the chain is the turn's action instead of the strike (GDD), 0 — on top of it
const DUEL_EXACT_SHADOW = 1;           // 1 — only the real attack's shadow is drawn (PT-02), 0 — both attacks of the pose (50/50)
const DUEL_CAMERA_ADVANCE = 180;       // px: in a duel the eye steps toward the enemy (~2.2 m apart: it fills about half the frame)
const DUEL_CAMERA_PITCH_DEG = 18;       // °: in a duel the eye looks down at the enemy's chest

// --- FIGHT «Дистанция» (Fight.js, M18; replaces the DUEL_* duel). Distance: 1 Клинч, 2 Рядом,
// 3 Далеко. Intents and the enemies' choice tables — FightData.js. Balance: a bot sim
// (DESIGN.md M18), not a playtest yet. ---
const FIGHT_HERO_HP = 20;               // hero HP (carried between fights of a sortie)
const FIGHT_BREATH = 2;                 // Дыхание per turn: every action costs 1, Встречный and Захват — 2
const FIGHT_START_DIST = 3;             // a fight (and a return after a retreat) starts at this distance
const FIGHT_SWORD_DMG = 2;              // Удар at «Рядом»: the sword
const FIGHT_HILT_DMG = 1;               // Удар in «Клинч»: the hilt (the sword cannot swing)
const FIGHT_COUNTER_DMG = 3;            // Встречный: the hero strikes first when the enemy closes in
const FIGHT_LAMP_DMG = 3;               // the lamp on a chain over «Далеко»: damage, and the enemy loses its turn
const FIGHT_POTIONS = 2;                // healing potions per fight in the gym (a sortie carries its own)
const FIGHT_POTION_TICK_HP = 2;         // HP per portion: one now, one at the start of each next turn
const FIGHT_POTION_TICKS = 3;           // portions in one potion
const FIGHT_SHNYR_HP = 8;              // shnyr raider
const FIGHT_SHNYR_DASH = 3;            // «Рывок»: from anywhere into «Клинч», the knife
const FIGHT_SHNYR_THROW = 2;           // «Метает нож»: hits «Рядом» and «Далеко»
const FIGHT_SHNYR_STEP = 2;            // «Подшаг»: one step in, the knife in «Клинч»
const FIGHT_SHNYR_CUT = 3;             // «Режет»: in «Клинч»
const FIGHT_SHNYR_CUT_HOP = 1;         // «Полоснул и прочь»: in «Клинч», then hops to «Далеко»
const FIGHT_SHNYR_CHASE = 2;           // «Режет вдогон»: follows one step, the knife in «Клинч»
const FIGHT_ROTTER_HP = 12;             // Гнилец, heavy: Толчок and Захват do not work
const FIGHT_ROTTER_SWORD = 1;           // the sword sticks in it (Удар at «Рядом» and Встречный)
const FIGHT_ROTTER_HILT = 3;            // the hilt in «Клинч» hurts it
const FIGHT_ROTTER_SPIT = 2;            // «Плевок гнилью»: «Рядом» and «Далеко»
const FIGHT_ROTTER_SWING = 5;           // «Размах» after «Замах»: «Клинч» and «Рядом»
const FIGHT_ROTTER_BITE = 2;            // «Хватка»: reaches one step, bites in «Клинч»
const FIGHT_ROTTER_ROT = 1;             // «Хватка»: Гниль — max HP lost until Привал
const FIGHT_SHADE_HP = 10;           // Тень (your bag)
const FIGHT_SHADE_STRIKE = 3;        // «Широкий удар»: «Рядом» and «Клинч»
const FIGHT_SHADE_LUNGE = 3;         // «Выпад» from «Далеко»: a step and a thrust, no guard
const FIGHT_SHADE_HILT = 2;          // «Эфес» in «Клинч»
const FIGHT_SHADE_SHOVE = 1;         // «Отпихивает»: in «Клинч», then the hero is at «Рядом»
const FIGHT_SHADE_RIPOSTE = 3;       // Стойка: an Удар or Встречный into it is parried and answered with this
const FIGHT_SHADE_FLEE_AT = 5;       // at this HP or lower he runs to «Далеко» and next turn leaves with the bag
const FIGHT_CAMERA_ADVANCE = 40;        // px: the eye leans from the hero's cell centre toward the enemy
const FIGHT_EYE_DROP = 25;              // px: in a fight the hero crouches — the eye sinks (a short enemy stays above the HUD)
const FIGHT_DIST_CLINCH_PX = 120;       // px from the eye to the enemy in «Клинч»
const FIGHT_DIST_NEAR_PX = 190;         // px in «Рядом»
const FIGHT_DIST_FAR_PX = 290;          // px in «Далеко»
const FIGHT_PITCH_CLINCH_DEG = 18;      // °: the eye looks down at a close enemy
const FIGHT_PITCH_NEAR_DEG = 20;
const FIGHT_PITCH_FAR_DEG = 18;

// --- BRAWL «Зоны» (Brawl.js, M19): the BB-01 exchange from brows-battles.md, a second fight to
// compare with FIGHT_* «Дистанция». PT-11: the four zones only — no tactics, techniques, healing or
// Стойкость yet. Habits, poses and texts — BrawlData.js. Balance: a bot sim (DESIGN.md M19). ---
const BRAWL_WINDOW_SEC = 0;             // s: the decision window; 0 — no timer (PT-11); BB-01 allows up to 10
const BRAWL_REVEAL_SEC = 1.4;           // s: the exchange plays out before the next choice (a click skips)
const BRAWL_WINDUP_SEC = 0.45;          // s: M23 — both sides draw back before anything lands (the anticipation)
const BRAWL_HITSTOP_SEC = 0.05;         // s: M23 — the exchange nearly stops on an impact (a crit or a heavy blow — twice that)
const BRAWL_URGENT_SEC = 3;             // s: with the timer on — its last seconds turn red and tick
const BRAWL_HERO_HP = 100;              // hero HP (does not grow: no levels)
// PT 2026-11-20 Стойкость (posture): a blow stopped by a guard costs the striker as much Стойкость as
// the guard stopped (a zone under armor, or one he sways from: the share it took). At zero: the next
// exchange without blows and guards; a broken enemy is finished off (the button), a broken hero
// takes the enemy's blows in full. Initiative: before each choice a hidden die for each side.
const BRAWL_HERO_POSTURE = 40;          // hero Стойкость
const BRAWL_FOE_POSTURE_PCT = 50;       // %: an enemy's Стойкость is this share of his HP
const BRAWL_POSTURE_COST_PCT = 100;     // %: of the stopped damage the striker loses in Стойкость
const BRAWL_POSTURE_REGEN = 4;          // back at the end of an exchange in which the side lost none
const BRAWL_POSTURE_AFTER_PCT = 50;     // %: of the maximum back once the broken exchange is over
const BRAWL_BROKEN_HIT_PCT = 150;       // %: the enemy's blows into a broken hero
const BRAWL_FINISH_BOSS_PCT = 30;       // %: of a master's HP the finishing blow takes (others die)
const BRAWL_INIT_DIE = 6;               // sides of the initiative die
const BRAWL_INIT_KNIFE = 1;             // a knife in a hand: added to the hero's roll
const BRAWL_INIT_HEAVY = -1;            // a two-handed weapon: added to the hero's roll
const BRAWL_INIT_REACH = 3;             // a spear or a polearm reaches first (#129, the D&D rules): added to the hero's roll
const BRAWL_INIT_CUT_PCT = 50;          // %: the second striker's blows when the first one landed
// PT 2026-11-20 the D&D 5 rules (SRD 5.1) of the fight: a blow is d20 + bonus against the armor class,
// the damage is the weapon's die + the ability modifier, a natural 20 crits (the dice twice), a
// natural 1 misses; advantage and disadvantage; saving throws and conditions (prone, poisoned,
// restrained); the draught is a bonus action, the parry and the opportunity attack are reactions.
// The enemies' stat blocks: BRAWL_DND_STATS (BrawlData.js). 0 — the old «Зоны» numbers.
const BRAWL_DND = 1;
const BRAWL_DND_HERO_HP = 30;           // hero hit points (a third-level fighter)
const BRAWL_HERO_STR = 16;              // Сила: +3 to hit and to damage
const BRAWL_HERO_DEX = 14;              // Ловкость: +2 (finesse weapons, initiative)
const BRAWL_HERO_CON = 14;              // Телосложение: +2 (saves against poison)
const BRAWL_PROF = 2;                   // proficiency bonus (to hit and to his saves of Сила and Телосложение)
const BRAWL_HERO_AC = 13;               // armor class: a leather jerkin (11) + Ловкость
const BRAWL_SHIELD_AC = 2;              // a shield in a hand adds this to the armor class
const BRAWL_GUARD_AC = 5;               // a covered zone: + this to the armor class there (three-quarters cover)
const BRAWL_PARRY_AC = 2;               // the hero's reaction with a weapon in hand: + this against one hit an exchange
const BRAWL_PARRY_FINESSE = 0;          // 1 — only a finesse weapon parries (the Defensive Duelist); 0 — any weapon in hand
const BRAWL_DND_DMG_SCALE = 0.27;       // the enemies' «Зоны» blows into dice: the average is this share
const BRAWL_INIT_ONCE = 0;              // 1 — initiative rolled once a fight (as in the book); 0 — every exchange
// The hero's weapons, stances and their numbers — js/ItemsData.js (the items editor, items.bat).
const BRAWL_ROUND_LIMIT = 24;           // exchanges: then the fight ends in a retreat without reward
const BRAWL_SHNYR_HP = 40;             // shnyr raider
const BRAWL_SHNYR_KNIFE = 7;           // each of his two knives (two different zones; short — never the head)
const BRAWL_SHNYR_HOP_PCT = 90;        // %: his guard leaves the zone he covered last exchange
const BRAWL_ROTTER_HP = 72;             // Гнилец
const BRAWL_TIBO_HP = 130;              // пекарь Тибо, хозяин яруса 1 (2026-11-21)
const BRAWL_ROTTER_BODY_PCT = 50;       // %: the slimy belly — a blow to the body does this share of its damage
const BRAWL_ROTTER_SPIT = 6;            // «Плевок» into a random zone
const BRAWL_ROTTER_SWING = 22;          // «Размах» after «Замах»: one of the two zones of the half the pose tells
const BRAWL_ROTTER_WINDUP_PCT = 50;     // %: chance of «Замах» (half of it on the first exchange and after a swing)
const BRAWL_ROTTER_HABIT = 2;           // the Гнилец alone (#129): this many exchanges of the same blows in a row and he covers there, of the same guard and he strikes past it; 0 — off
const BRAWL_SHADE_HP = 66;           // Тень (your bag)
const BRAWL_SHADE_SWORD = 10;        // his sword: reaches every zone
const BRAWL_SHADE_READ_PCT = 85;     // %: covers your last blow's zone, strikes your least-covered zone
const BRAWL_SHADE_FLEE_PCT = 30;     // % of his HP: he backs away, gone in 1–2 exchanges unless a blow to the legs lands
// The deep tiers (#82, Lore bestiariy.md): one readable habit each
const BRAWL_WARDEN_HP = 78;          // Надзиратель: covers by the rota head → body → legs → arms
const BRAWL_WARDEN_CLUB = 11;        // his club: high, low, high… (the pose shows)
const BRAWL_WARDEN_JAB = 4;          // the key ring: anywhere else
const BRAWL_WARDEN_HEAD_PCT = 50;    // % a blow to the helmet takes
const BRAWL_WARDEN_BODY_PCT = 70;    // % a blow to the rusty mail takes
const BRAWL_CHAINED_HP = 84;         // Цепной: no guard
const BRAWL_CHAINED_SWEEP = 6;       // his chain: two neighbouring zones
const BRAWL_CHAINED_RAGE_PCT = 200;  // % of the sweep after the hero repeats his blows
const BRAWL_FACELESS_HP = 50;        // Безликий
const BRAWL_FACELESS_STAB = 8;       // a quick stab
const BRAWL_FACELESS_DODGE_PCT = 50; // % a blow next to his guard takes (he sways away)
const BRAWL_DROWNED_HP = 84;         // Утопленник: gather water, slam
const BRAWL_DROWNED_SLAM = 21;       // the slam
const BRAWL_DROWNED_LEGS_PCT = 0;    // % a blow to the legs under the water takes
const BRAWL_COMMUNICANT_HP = 58;     // Причастник: the head always covered
const BRAWL_COMMUNICANT_HUG = 7;     // each of the embrace's two blows (both in — the hero sits the next exchange out)
const BRAWL_COMMUNICANT_BITE = 9;    // the bite
const BRAWL_COMMUNICANT_HUG_PCT = 55; // % of exchanges he embraces
const BRAWL_SCRIBE_HP = 70;          // Писарь: covers the zone struck most, stabs the zone covered least
const BRAWL_SCRIBE_STYLUS = 12;      // the stylus
const BRAWL_SCRIBE_SEAL = 6;         // the wax seal pressed anywhere else
const BRAWL_EXEC_HP = 116;           // Палач
const BRAWL_EXEC_CHOP = 12;          // the axe
const BRAWL_EXEC_BLOW = 38;          // the beheading blow into the head, after the measure
const BRAWL_EXEC_BODY_PCT = 60;      // % a blow to the mail under the robe takes
const BRAWL_GATE_HP = 150;           // Привратник (tier 2)
const BRAWL_GATE_LASH = 8;           // each of the chains' two lashes
const BRAWL_GATE_HEAVY = 26;         // the heavy blow where he aimed
const BRAWL_RENYE_HP = 140;          // Ренье Бонне (tier 3)
const BRAWL_COLLECTOR_HP = 120;      // Коллектор (tier 4)
const BRAWL_COLLECTOR_BLOW = 12;     // the collection
const BRAWL_COLLECTOR_INTEREST = 6;  // added to it for every collection not covered in a row
const BRAWL_COLLECTOR_FINE = 6;      // the fine: where the hero covered least
const BRAWL_JUDGE_HP = 170;          // Судья Ратмир (tier 5)
const BRAWL_JUDGE_MUL_PCT = 115;     // % of the borrowed blows' damage
const BRAWL_DIST_PX = 235;              // px from the eye to the enemy
const BRAWL_PITCH_DEG = 19;             // °: the eye looks down at the enemy
const BRAWL_FOV_DEG = 60;               // vertical field of view in a fight (the walk's is FP_FOV_DEG)
// M22: the hero's own hands in a fight (Hands3D.js), in camera space, px = cm
const HANDS_FORWARD_PX = 38;            // px: how far in front of the eye the fists stand
const HANDS_SIDE_PX = 7;                // px: each fist to the side of the eye's axis
const HANDS_DROP_PX = 14;               // px: the fists below the eye
const HANDS_FOLLOW = 12;                // 1/s: how fast a hand takes the pose the marked zones ask for
const HANDS_SWING_SEC = 0.26;           // s: the swing of a blow

// --- RENDER (World3D.js): light, shadows, sky, materials, toon and ink edges. Read by
// World3D.cfg(); the editor applies edits to the live scene. ---
// One sun for the whole world. Azimuth — WHERE the shadow falls on the map (0 — right, 90 — down).
const WORLD3D_SUN_AZIMUTH_DEG = 32;
const WORLD3D_SUN_ELEVATION_DEG = 41;   // sun elevation above the horizon
const WORLD3D_SUN_INTENSITY = 0.8;      // sun strength (with the sky it sums to ~1.0 on flat ground — texture colors unchanged)
const WORLD3D_SUN_COLOR = 0xffedc7;     // sun color
const WORLD3D_SKYLIGHT_INTENSITY = 0.45; // diffuse sky light (hemispheric light source)
const WORLD3D_SKYLIGHT_COLOR = 0xb1d8f7; // sky light color (faces looking up)
const WORLD3D_GROUNDLIGHT_COLOR = 0xc2c7ad; // fill light from below (reflection off the ground)
const WORLD3D_SKY_COLOR = 0x8fc3e0;     // sky and fog color
const WORLD3D_FOG_DENSITY = 0.00032;    // exponential fog toward the horizon (0 — off)
// Shadows: one color for all (painted by the toon plugin, Babylon only provides sun visibility)
const WORLD3D_SHADOW_COLOR = 0x0f3a4d;  // shadow color
const WORLD3D_SHADOW_STRENGTH = 0.52;    // shadow strength 0..1: a surface in shadow is multiplied by a blend of white and the shadow color
const WORLD3D_SHADOW_SOFT = 2;          // edge: 0 — hard (for toon), 1..3 — PCF low/medium/high (mobile — no higher than 1)
const WORLD3D_SHADOW_MAP = 1024;        // shadow map size (mobile — half as large); takes effect with a new scene
const WORLD3D_SHADOW_RADIUS = 840;      // px: LIMIT of the shadow ortho frustum half-size; the frustum itself shrinks to the objects in the frame
const WORLD3D_SHADOW_BIAS = 0.001;     // depth bias against shadow acne (shadow stripes on lit faces)
const WORLD3D_SHADOW_NORMAL_BIAS = 0.8; // bias along the normal against shadow acne (stripes and sawtooth on faces at an acute angle to the sun), in shadow map texels on top of the edge smoothing radius (the engine adds it)
// Materials by group (specular highlight — fraction 0..1, size — exponent: larger — smaller highlight)
const WORLD3D_GROUND_SPECULAR = 0;      // ground specular highlight (0 — matte)
const WORLD3D_GROUND_SPEC_POWER = 1;    // ground specular highlight size
const WORLD3D_OUTER_TINT = 1;           // ground brightness BEYOND the location edge (less than 1 — the location boundary is visible)
const WORLD3D_PROP_SPECULAR = 0.05;     // environment specular highlight (group 'prop')
const WORLD3D_PROP_SPEC_POWER = 7;     // environment specular highlight size
const WORLD3D_ACTOR_SPECULAR = 0;       // main objects specular highlight (group 'actor'); with toon — toon glint brightness
const WORLD3D_ACTOR_SPEC_POWER = 23;    // main objects specular highlight size
// Toon shader (ArcToonPlugin): light from all sources (sun + sky, with shadow) is quantized into bands
const WORLD3D_TOON = 0;                 // 1 — toon shading with the silhouette outline and the edge lines, 0 — regular smooth shading without them (the game's art bible: off)
const WORLD3D_TOON_BANDS = 4;           // number of light bands (2..6)
const WORLD3D_TOON_SOFT = 0.02;         // band boundary softness (0 — sharp, 0.5 — almost smooth)
const WORLD3D_TOON_LOW = 0.48;          // brightness of the darkest band (fraction of full)
const WORLD3D_TOON_GROUND = 1;          // 1 — bands on the ground too, 0 — ground is shaded smoothly
const WORLD3D_TOON_SPEC = 0.25;            // toon glint highlight strength (0 — no highlight)
const WORLD3D_TOON_SPEC_SIZE = 0.075;    // highlight threshold (smaller — larger spot)
const WORLD3D_TOON_RIM = 0.28;           // bright rim light along the objects' silhouette edge (0 — none)
const WORLD3D_TOON_RIM_WIDTH = 0.24;    // rim light width
// Ink edges (EdgesRenderer): edges creased more sharply than the threshold — on every object of
// the scene, a skinned character too (its lines follow the bones). Only when WORLD3D_TOON = 1
const WORLD3D_TOON_INK = 2;             // 0 — none, 1 — main objects, 2 — environment too (only when WORLD3D_TOON = 1)
const WORLD3D_TOON_INK_WIDTH = 20;      // line thickness (≈ world px × 100; thinner as the camera moves away)
const WORLD3D_TOON_INK_COLOR = 0x171717; // ink color: ink edges and silhouette outline
const WORLD3D_TOON_INK_ANGLE = 40;      // °: an edge is drawn if the faces are creased more sharply
// Outer silhouette outline: post-effect (HighlightLayer, isStroke), thickness — in screen px
const WORLD3D_TOON_OUTLINE = 2;         // 0 — none, 1 — main objects, 2 — environment too (only when WORLD3D_TOON = 1)
const WORLD3D_TOON_OUTLINE_ACTOR_WIDTH = 1;   // screen px: main objects outline
const WORLD3D_TOON_OUTLINE_PROP_WIDTH = 1;  // screen px: environment outline (there is a lot of it in the frame — thinner)
