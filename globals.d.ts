// globals.d.ts — types for the tsc check (check.bat). Not part of the runtime or the archive.
// Here is what cannot be described with JSDoc in a classic script: fields the code attaches to
// foreign objects, and records shared by the game and the editor.

declare namespace BABYLON {
    interface Material {
        /** Toon plugin (World3D.toon.register attaches it to every StandardMaterial). */
        arcToon?: ArcToonPlugin;
    }
}

interface Window {
    /** main.js: the running game — for the console and game code. The kit's sample used
     *  location/camera/game; the dungeon game uses dungeon/hero. */
    app?: { location?: Location3D; camera?: CameraController; game?: Game | KlinchGame | null; dungeon?: Dungeon3D; hero?: FirstPerson; duel?: DuelScene; fight?: FightScene; brawl?: BrawlScene; explore?: ExploreScene; hungerMenu?: Awaited<ReturnType<typeof HungerMenuScene.open>> };
    /** Numbers for tools/capture.mjs (metrics.json, field "game"). */
    __metrics?: Record<string, any>;
    /** Set when the first frame of the game is ready (capture --wait). */
    __GAME__?: { ready: boolean, game?: any };
}

/** A dungeon level record (Levels.js). Cells: i — column, j — row; facing 0..3 = N, E, S, W. */
interface LevelDef {
    name: string;
    /** Rows of the map: '#' — rock, '.' — floor, ',' — floor of a narrow tunnel (4 m, lower vault);
     *  #81: ':' — a wide collector (6 m), ';' — a crawl (2.4 m, a low earth vault). */
    map: string[];
    /** px: this level's grid cell instead of DUNGEON_CELL (#59: the sortie walks 8 m halls). */
    cell?: number;
    /** px: candle reach on this level instead of DUNGEON_TORCH_RANGE (big rooms need more). */
    torchRange?: number;
    /** A yard (#69): no vault, walls this high (px), the background and fog of this colour. */
    noCeiling?: boolean;
    wallHeight?: number;
    fogColor?: number;
    /** Loot in the world (#59): a reward source (Sortie.js) as a chest, a crate or a sack in a cell —
     *  dx/dy in cells from its centre, facing — where its front looks; clicked to be taken. */
    loot?: { source: string; look: string; i: number; j: number; dx?: number; dy?: number; facing?: number }[];
    /** M17 patrols: an enemy (BRAWL_ENEMIES kind) walking `route` (cells) back and forth from route[start]. */
    patrols?: { id: string; kind: string; pose?: string; start?: number; route: number[][]; via?: number[][]; loop?: boolean }[];
    start: { i: number; j: number; facing: number };
    /** Warm point lights (candles): offset dx/dy px from the cell center, h px above the floor;
     *  color — another light than the candle's (hex: the cold sky over a ravine). */
    lights?: { i: number; j: number; dx?: number; dy?: number; h?: number; off?: boolean; scale?: number; color?: number; fire?: string; bare?: boolean; stand?: { i: number; j: number; dx?: number; dy?: number; h: number } }[];
    /** Own stone and air of a level (hex colors, fog density, cold fill) instead of DUNGEON_*. */
    wallColor?: number;
    floorColor?: number;
    fogDensity?: number;
    fillIntensity?: number;
    /** Greybox enemy stand-ins (StandIn3D): kind 'shnyr' | 'rotter', pose — STANDIN_POSES id. */
    dummies?: { i: number; j: number; facing: number; kind?: string; pose?: string; room?: string }[];
    /** Exploration (M03): rooms as rects of cells — id, name, kind (exit | fork | fight | rest |
     *  stash | stairs) and an optional second omen `extra`. Arches, doors and omens follow from them. */
    rooms?: { id: string; name: string; short?: string; kind: string; extra?: string; doors?: string[]; chain?: boolean; i: number; j: number; w: number; h: number;
        /** whose cellar (tier 1, #81): the dressing and the candle */
        own?: string;
        /** px: this room's vault (a house cellar is low) instead of the level's ceiling */
        vault?: number; inset?: { n?: number; e?: number; s?: number; w?: number };
        /** an exit's own label of the way up (a second exit: «Подняться в склеп») */
        out?: string; echo?: string; boss?: boolean; lair?: boolean;
        /** an exit: the place of Кромка (TOWN_PLACES) the hero comes out at */
        to?: string }[];
    /** Doors on given arches: 'i,j>ci,cj' — the room cell, the corridor cell (a generated level, #81). */
    doorsAt?: string[];
    /** Secret doors (#81): masonry on these arches that gives way when pushed ('i,j>ci,cj'). */
    secretAt?: string[];
    /** Cells open to the sky (a ravine of tier 1): no vault over them, tall walls around. */
    sky?: number[][];
    /** tier 1 (2026-11-21): the cells of the ring under the square: no doors, seams, bridges or grates on it */
    ring?: number[][];
    /** M04 seams: a gate on the boundary between cells (i, j) and (ni, nj), open at the start or
     *  sealed; rooms — the two rooms the passage joins (named in the warning). */
    gates?: { id: string; i: number; j: number; ni: number; nj: number; open: boolean; rooms: string[];
        /** PT 2026-11-20: 'bridge' is a bridge over a pit (raised, no way), 'grate' an iron grate;
         *  lever: the cell the hero pulls it from and the wall it is in (hidden: a button in the stone) */
        kind?: string; lever?: { i: number; j: number; dir: number; hidden: boolean; u?: number; y?: number; wheel?: boolean } }[];
    /** PT 2026-11-20 greybox props against the walls (tools/level-kit.mjs): t is an Arch3D.addLevelProps
     *  type, dx/dy in cells from the cell centre, r the wall it stands at (a DIRS index). */
    props?: { t: string; i: number; j: number; dx: number; dy: number; r: number; h?: number; l?: number; w?: number; n?: number; v?: number }[];
    /** PT 2026-11-20 spots of loot containers: type is an ITEM_DB.containers id, look how Arch3D draws
     *  it; whether it stands there this Moon: Sortie.present (sure: always, behind a grate). */
    spots?: { source: string; type: string; look: string; i: number; j: number; dx: number; dy: number; facing: number; sure?: boolean }[];
    /** M04 Шевеление: at Чутьё warnAt a warning, `countdown` world actions later the pair flips. */
    shift?: { warnAt: number; countdown: number; pair: string[] } | null;
    /** 2026-11-25 the campfires of this Moon (Fires.js): the room's, offsets in cells from the cell's middle */
    fires?: { id: string; room: string; i: number; j: number; dx: number; dy: number }[];
    /** the chalk with the order of three levers (Devices.lay) */
    notes?: { gate: string; order: number[]; i: number; j: number; dir: number; hidden: boolean; u: number }[];
    /** 2026-11-26 three candles over a writing with a niche (Devices.lay, list 13) */
    shrine?: { id: string; niche: string; room: string; i: number; j: number; dir: number; u: number };
    /** 2026-11-26 the bowl in the wall that takes a gift (Devices.lay, list 17) */
    altar?: { id: string; tier: number; room: string; i: number; j: number; dir: number; u: number };
    /** 2026-11-26 the locks of this Moon (Locks.lay, list 16): every chest, one door; key: where its key lies */
    locks?: { id: string; kind: string; source?: string; arch?: string; room: string; behind?: string[]; name: string; dc: number; key?: { at: string; id: string; kind?: string; room?: string } }[];
    /** the loose stones a key lies behind (Locks.lay) */
    caches?: { id: string; lock: string; room: string; i: number; j: number; dir: number; u: number }[];
    /** 2026-11-26 windows dug through the rock, barred on both ends (Vistas.lay, list 2 and 3) */
    windows?: { kind: string; i: number; j: number; dir: number; cells: number[][]; ai: number; aj: number }[];
    /** the tier's landmark hall (Vistas.lay) */
    landmark?: { room: string; i: number; j: number; ri: number; rj: number; w: number; h: number; kind: string; name: string; tier: number };
    /** chests seen behind bars, far on foot (Vistas.lay) */
    glimpses?: { source: string; i: number; j: number; ai: number; aj: number; walk: number; room: string }[];
    /** 2026-11-26 cracked walls with a niche behind (Cracks.lay, list 7) */
    cracks?: { id: string; i: number; j: number; dir: number; ci: number; cj: number; source: string }[];
    /** a flooded side passage, its wheel (Floods.lay, list 8) */
    floods?: { id: string; mouth: number[]; wet: number[][]; behind: string[]; wheel: { i: number; j: number } }[];
    /** three statues to turn and their fresco (Statues.lay, list 15) */
    statues?: { id: string; room: string; cells: number[][]; niche: any; fresco: any };
    /** 2026-11-26 stretches of gas, etching water, burning oil this Moon (Hazards.lay, list 21) */
    hazards?: { id: string; kind: string; cells: number[][]; axis: string }[];
    /** old crawls barred from the far side (Shortcuts.lay, list 5) */
    shortcuts?: { id: string; near: number[]; far: number[]; cells: number[][]; gain: number }[];
    /** the traps of this Moon (Traps.lay) */
    traps?: { id: string; kind: string; i: number; j: number; axis: string; side: number; nj?: number }[];
    /** 2026-11-25 several floors (Storeys.js): `rows` of the map a floor, `height` px between them; `ways` join
     *  them (a stair, rungs, a jump down), `flood` is the standing water a sluice holds back, by gate id. */
    storeys?: { rows: number; height: number; down?: boolean };
    ways?: { kind: string; i: number; j: number; dir: number; ni: number; nj: number; hurt?: number }[];
    flood?: Record<string, { y: number; cells: number[][] }>;
    /** a street grate in the vault of the top floor: the cell, half its side, where its light falls to (px) */
    oculus?: { i: number; j: number; r?: number; to?: number; top?: number; bare?: boolean }[];
    /** px: this level's ceiling instead of DUNGEON_CEILING (PT-07: the sortie vaults higher). */
    ceiling?: number;
    /** #82 the deep tiers: the tier's number and name, where the hero stands coming back up from
     *  the tier below (the stairs room), the tier's own stone, air and light. */
    tier?: number;
    title?: string;
    landing?: { i: number; j: number; facing: number };
    /** a tier of several stairs down: the landing of each, by its room (Sortie.landing) */
    landings?: Record<string, { i: number; j: number; facing: number }>;
    ceilingColor?: number;
    mortarColor?: number;
    fillColor?: number;
    torchColor?: number;
    brickColor?: number;
    gutterColor?: number;
    /** canvas patterns: 'blocks' | 'flags' | 'bricks' | 'bones' | 'shelves' | 'faces' | 'moss' | 'water' */
    wallPattern?: string;
    floorPattern?: string;
    brickPattern?: string;
    /** 0..1: a glossy floor (black water) shines back the candles */
    floorSpecular?: number;
    /** 2026-11-21: the walls' texture scale (a share of the 4 m tile) and px of a floor tile; the candles' strength */
    wallTile?: number;
    floorTile?: number;
    /** 2026-11-21: map px rects [x0, y0, x1, y1] where the floor is cut (a channel sunk in it) */
    floorCuts?: number[][];
    /** 2026-12-02 relief (tools/relief-tier1.mjs): 'i,j' -> px a cell stands above (or below) its floor */
    rise?: Record<string, number>;
    /** edges 'i,j>ni,nj' with steps on them; the edges a channel cuts with no bridge; the bridges over a channel */
    treads?: string[];
    banks?: string[];
    footbridges?: string[];
    /** a collector cell's channel: by the wall `side` (dir), or round the inner corner of a turn; the water runs to `flow` (dir, -1 still) */
    channel?: Record<string, { side?: number; corner?: number[]; flow: number }>;
    torchIntensity?: number;
    /** Duel gym: the enemy's cell (the hero starts one cell south of it, facing north). */
    duel?: { i: number; j: number };
    /** Duel environment objects (M02): kind 'chain' — a lamp hanging on a chain (Chain3D); its top
     *  is dx/dy px from the cell center, h px above the floor. */
    env?: { kind: string; i: number; j: number; dx?: number; dy?: number; h?: number }[];
}

/** UI_LAYOUT record (UILayout.js, written by the editor's UI tab); fields by kind — UI.DEFAULTS. */
interface UIRecord {
    id: string;
    /** 'text' | 'panel' | 'bar' | 'button' | 'image' | 'ring' */
    kind: string;
    /** One of 9 points of the container (the screen or the parent): 'top-left' … 'bottom-right' */
    anchor: string;
    /** Id of the element this one sits in; none — the screen. */
    parent?: string;
    x: number;
    y: number;
    w?: number;
    h?: number;
    /** 'h' | 'v' | 'both' — fills the container on that axis: x (y) — the inset, w (h) ignored. */
    stretch?: string;
    text?: string;
    /** image: a picture — an asset path or a data URL, fitted inside w × h. */
    src?: string;
    fontSize?: number;
    /** Text color; bar — the filled part. '#rrggbb' */
    color?: string;
    shadow?: string;
    fill?: string;
    border?: string;
    radius?: number;
    /** Bar fill 0..1 */
    value?: number;
    alpha?: number;
    /** 0 — hidden until the game calls show() */
    visible?: number;
}

/** LOCATION_OBJECTS record (Objects.js, written by the editor). */
interface LocationObjectDef {
    name: string;
    /** Path from the game root: assets/models/….fbx */
    model: string;
    /** 'actor' — a main object of the frame, 'prop' — scenery */
    kind: string;
    x: number;
    y: number;
    /** px above the ground */
    h: number;
    /** [x, y, z] degrees; y — heading */
    rot: number[];
    scale: number[];
    anim?: { part: string; axis: string; speed: number; dir: string };
    /** Looped animation clip of a glTF model ('idle'); none — the rest pose. */
    clip?: string;
    /** A group name for game code: location.findByTag('coin'). */
    tag?: string;
    /** Placed but not in the scene until location.setHidden(rec, false). */
    hidden?: boolean;
    /** A sound standing at the object (Sound3D): src — assets/sounds/…, looped unless loop is false. */
    sound?: { src: string; volume?: number; loop?: boolean; falloffMin?: number; falloffMax?: number };
}

/** Location object: Location3D.objects. */
interface LocationObject {
    def: LocationObjectDef;
    /** Model root; null until it has loaded or if it was not found. */
    mesh: BABYLON.Mesh | null;
    error: string | null;
    loaded: Promise<LocationObject>;
    /** Part spin state (Location3D.spinPart). */
    spin?: {
        name: string;
        root: BABYLON.Mesh;
        mesh: BABYLON.AbstractMesh | null;
        angle: number;
        axis: BABYLON.Vector3;
        q: BABYLON.Quaternion;
    } | null;
    /** The clip Location3D.playClip last asked for and the model root it asked. */
    clip?: string;
    clipRoot?: BABYLON.Mesh | null;
    /** The playing def.sound and what it was started from (Location3D.updateSound). */
    sound?: SoundHandle | null;
    soundKey?: string;
}
