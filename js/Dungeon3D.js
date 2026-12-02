// Dungeon3D.js — the dungeon as a view: floor, ceiling and walls built from a level map
// (Levels.js), warm point lights (candles), a cold fill and fog — art bible «Живописный
// погреб»: a warm key per room, cold darkness around it, wet stone. The map is data: rules ask
// isWall(), never the meshes (invariant 4). 1 px = 1 cm; a cell is DUNGEON_CELL px or the level's
// own (#59: the sortie walks 8 m halls); ',' — a narrow tunnel: DUNGEON_NARROW wide, a lower vault.
// #81 tier 1: a narrow tunnel is a brick collector (its own brick, a gutter of stale water down the
// middle); cells of level.sky (the ravines of the fissure) have no vault — the rock around them
// rises to DUNGEON_SKY_HEIGHT, a strip of cold night sky far above.
// Cell (i, j) center in map px: ((i + 0.5)·cell, (j + 0.5)·cell) -> Babylon (x, h, y).

class Dungeon3D {
    /** the walls' texture scale of the level being built (2026-11-21: tier 1's small brick) */
    static tileK = 1;

    /** @param {LevelDef} level */
    constructor(level) {
        const c = Dungeon3D.cfg();
        if (level.ceiling) c.ceiling = level.ceiling;     // a level may vault higher (PT-07)
        if (level.cell) c.cell = level.cell;              // wide halls (#59)
        if (level.torchRange) c.torchRange = level.torchRange;
        // A level may have its own stone and air (the town square of M07 is not the Vault).
        if (level.wallColor != null) c.wallColor = level.wallColor;
        if (level.floorColor != null) c.floorColor = level.floorColor;
        if (level.fogDensity != null) c.fogDensity = level.fogDensity;
        if (level.fillIntensity != null) c.fillIntensity = level.fillIntensity;
        if (level.fogColor != null) c.fogColor = level.fogColor;     // a yard under the night sky (#69)
        // #82 the deep tiers: each its own stone, air and light (bone, black water, shelves, faces)
        // 2026-11-21 tier 1: the stone's own scale (wallTile — a share of the 4 m tile; floorTile — px a
        // tile of the floor) and the candles' strength, so a cellar has small brick and warm pools of light
        for (const k of ['ceilingColor', 'mortarColor', 'fillColor', 'torchColor', 'brickColor', 'gutterColor', 'wallPattern', 'floorPattern', 'brickPattern', 'floorSpecular', 'wallTile', 'floorTile', 'torchIntensity']) {
            if (level[k] != null) c[k] = level[k];
        }
        this.c = c;
        this.level = level;
        this.rows = level.map;
        this.h = this.rows.length;
        this.w = Math.max(...this.rows.map(r => r.length));
        this.view = World3D.createView({ sky: c.fogColor, fogDensity: c.fogDensity });
        this.scene = this.view.scene;
        /** @type {{ light: BABYLON.PointLight, flame: BABYLON.Mesh | null, wax?: BABYLON.Mesh, phase: number, scale: number, steady?: boolean }[]} */
        this.candles = [];
        /** @type {StandIn3D[]} */
        this.dummies = [];
        this.time = 0;
        /** @type {Record<string, { mesh: BABYLON.Mesh, y0: number, y1: number, dry: boolean }[]>} standing water by gate id (Storeys3D) */
        this.waters = {};
        this.applyLight();
        this.buildGeometry();
        for (const l of level.lights || []) { if (l.fire) this.addFire(l); else if (l.color != null) this.addGlow(l); else this.addCandle(l); }
        // the warm light of the houses over the stairs (HouseWays3D)
        if (typeof HouseWays3D !== 'undefined') for (const l of HouseWays3D.lightsOf(level.props, c.cell)) this.addGlow(l);
        this.clusterCandles();
        for (const d of level.dummies || []) this.addDummy(d);
        this.sunLast();
        this.ready = this.scene.whenReadyAsync();
    }

    // All dungeon numbers with defaults (Constants.js may be older than the code).
    static cfg() {
        const U = 'undefined';
        return {
            cell: typeof DUNGEON_CELL !== U ? DUNGEON_CELL : 400,
            ceiling: typeof DUNGEON_CEILING !== U ? DUNGEON_CEILING : 350,
            fogColor: typeof DUNGEON_FOG_COLOR !== U ? DUNGEON_FOG_COLOR : 0x0f1216,
            fogDensity: typeof DUNGEON_FOG_DENSITY !== U ? DUNGEON_FOG_DENSITY : 0.0011,
            fillColor: typeof DUNGEON_FILL_COLOR !== U ? DUNGEON_FILL_COLOR : 0x33404c,
            fillIntensity: typeof DUNGEON_FILL_INTENSITY !== U ? DUNGEON_FILL_INTENSITY : 0.15,
            torchColor: typeof DUNGEON_TORCH_COLOR !== U ? DUNGEON_TORCH_COLOR : 0xe0a35a,
            torchIntensity: typeof DUNGEON_TORCH_INTENSITY !== U ? DUNGEON_TORCH_INTENSITY : 1.4,
            torchRange: typeof DUNGEON_TORCH_RANGE !== U ? DUNGEON_TORCH_RANGE : 800,
            flicker: typeof DUNGEON_TORCH_FLICKER !== U ? DUNGEON_TORCH_FLICKER : 0.08,
            stoneSpecular: typeof DUNGEON_STONE_SPECULAR !== U ? DUNGEON_STONE_SPECULAR : 0.18,
            stoneSpecPower: typeof DUNGEON_STONE_SPEC_POWER !== U ? DUNGEON_STONE_SPEC_POWER : 18,
            wallColor: typeof DUNGEON_WALL_COLOR !== U ? DUNGEON_WALL_COLOR : 0x5a544a,
            floorColor: typeof DUNGEON_FLOOR_COLOR !== U ? DUNGEON_FLOOR_COLOR : 0x47423b,
            ceilingColor: typeof DUNGEON_CEILING_COLOR !== U ? DUNGEON_CEILING_COLOR : 0x3a3631,
            mortarColor: typeof DUNGEON_MORTAR_COLOR !== U ? DUNGEON_MORTAR_COLOR : 0x1d1916,
            narrow: typeof DUNGEON_NARROW !== U ? DUNGEON_NARROW : 400,
            narrowCeiling: typeof DUNGEON_NARROW_CEILING !== U ? DUNGEON_NARROW_CEILING : 420,
            wide: typeof DUNGEON_WIDE !== U ? DUNGEON_WIDE : 600,
            wideCeiling: typeof DUNGEON_WIDE_CEILING !== U ? DUNGEON_WIDE_CEILING : 500,
            crawl: typeof DUNGEON_CRAWL !== U ? DUNGEON_CRAWL : 240,
            crawlCeiling: typeof DUNGEON_CRAWL_CEILING !== U ? DUNGEON_CRAWL_CEILING : 290,
            brickColor: typeof DUNGEON_BRICK_COLOR !== U ? DUNGEON_BRICK_COLOR : 0x6b4434,
            gutterColor: typeof DUNGEON_GUTTER_COLOR !== U ? DUNGEON_GUTTER_COLOR : 0x2b2a24,
            skyHeight: typeof DUNGEON_SKY_HEIGHT !== U ? DUNGEON_SKY_HEIGHT : 1900,
            skyColor: typeof DUNGEON_SKY_COLOR !== U ? DUNGEON_SKY_COLOR : 0x24303b,
            wallPattern: 'blocks', floorPattern: 'flags', brickPattern: 'bricks', floorSpecular: 0
        };
    }

    isWall(i, j) {
        if (j < 0 || j >= this.h || i < 0 || i >= this.w) return true;
        const ch = this.rows[j][i];
        return ch === undefined || ch === '#' || ch === ' ';
    }

    // The middle of a cell on the plan (one floor of a level under another: Storeys) and h — its floor's height.
    cellCenter(i, j) {
        if (!this.level.storeys) return { x: (i + 0.5) * this.c.cell, y: (j + 0.5) * this.c.cell, h: this.riseAt(i, j) };
        return { x: (i + 0.5) * this.c.cell, y: (Storeys.fold(this.level, j) + 0.5) * this.c.cell, h: Storeys.floorY(this.level, i, j) };
    }

    // The height of the floor a cell belongs to (a ramp's lower end); with i — of the cell itself (its step up or down).
    baseY(j, i) {
        return (this.level.storeys ? Storeys.baseY(this.level, j) : 0) + (i != null ? this.riseAt(i, j) : 0);
    }

    // Relief (tier 1, 2026-12-02): a cell's own step up or down from its floor (level.rise, px).
    riseAt(i, j) {
        const r = this.level.rise;
        return (r && r[i + ',' + j]) || 0;
    }

    // The vault over a cell rises with its room's floor, not with a platform in it (a room's — its lowest cell's).
    ceilRise(i, j) {
        if (!this.level.rise) return 0;
        const r = this.roomOf(i, j);
        if (!r) return this.riseAt(i, j);
        let m = Infinity;
        for (let y = r.j; y < r.j + r.h; y++) for (let x = r.i; x < r.i + r.w; x++) m = Math.min(m, this.riseAt(x, y));
        return m;
    }

    roomOf(i, j) {
        return (this.level.rooms || []).find(q => i >= q.i && i < q.i + q.w && j >= q.j && j < q.j + q.h) || null;
    }

    // How wide the way across the edge of two neighbour floor cells is: a tunnel's own width, a hall's whole cell.
    openingAt(i, j, ni, nj) {
        const a = this.tunnelAt(i, j), b = this.tunnelAt(ni, nj), cell = this.c.cell;
        return Math.min(a ? a.w : cell, b ? b.w : cell);
    }

    // The height of the ground at a point of the hero's cell (a ramp rises under it).
    groundAt(i, j, x, y) {
        const level = this.level;
        if (!level.storeys) return this.riseAt(i, j);
        const base = this.baseY(j), w = Storeys.isRamp(level, i, j) ? (level.ways || []).find(q => q.kind === 'stair' && q.i === i && q.j === j) : null;
        if (!w) return base + this.riseAt(i, j);
        const p = this.cellCenter(i, j), [dx, dy] = Storeys.DIRS[w.dir], k = ((x - p.x) * dx + (y - p.y) * dy) / this.c.cell + 0.5;
        return base + Math.max(0, Math.min(1, k)) * level.storeys.height;
    }

    // The cell a point of the scene stands in: by its height too, on a level of floors.
    cellAt(x, z, y) {
        const c = this.c.cell, i = Math.floor(x / c), k = Math.floor(z / c), st = this.level.storeys;
        if (!st) return { i, j: k };
        // (150: a cell a step below its floor still counts as that floor)
        const n = Storeys.count(this.level), L = Math.max(0, Math.min(n - 1, Math.floor((y + 150) / st.height) * (st.down ? -1 : 1)));
        return { i, j: L * st.rows + k };
    }

    // Is there floor at a point by the cell (i, j), margin px off its walls? A point over the cell's edge: only where the
    // way goes on and it is the same room, or a corridor on both sides (not through a doorway).
    hasFloor(i, j, x, y, margin, roomAt) {
        const p = this.cellCenter(i, j), half = this.c.cell / 2, dx = x - p.x, dy = y - p.y, off = [-dy, dx, dy, -dx];
        for (let dir = 0; dir < 4; dir++) { const w = this.wallAt(i, j, dir); if (w != null && off[dir] > w - margin) return false; }
        const t = this.tunnelAt(i, j);
        if (t && Math.abs(dx) > t.w / 2 - margin && Math.abs(dy) > t.w / 2 - margin) return false;      // the pillars of a turn
        const ni = i + (dx > half ? 1 : dx < -half ? -1 : 0), nj = j + (dy > half ? 1 : dy < -half ? -1 : 0);
        if (ni === i && nj === j) return true;
        if ((ni !== i && nj !== j) || this.isWall(ni, nj) || this.rows[nj][ni] === 'o') return false;
        const of = (a, b) => (roomAt[b] && roomAt[b][a]) || '';
        return of(ni, nj) === of(i, j) && !!this.tunnelAt(ni, nj) === !!t && this.hasFloor(ni, nj, x, y, margin, roomAt);
    }

    // Where a step from a cell leads (Storeys.links, or the next cell); null — rock or the void.
    stepTo(i, j, dir) {
        if (!this.links) this.links = this.level.ways && typeof Storeys !== 'undefined' ? Storeys.links(this.level) : {};
        const l = this.links[i + ',' + j + ':' + dir], [dx, dy] = [[0, -1], [1, 0], [0, 1], [-1, 0]][dir];
        const ni = l ? l.ni : i + dx, nj = l ? l.nj : j + dy;
        if (this.isWall(ni, nj) || this.rows[nj][ni] === 'o') return null;
        return { i: ni, j: nj, kind: l ? l.kind : '' };
    }

    // No sun underground: a dim cold fill does the "everything outside warm light" part.
    applyLight() {
        const v = this.view, c = this.c;
        v.sun.intensity = 0;
        v.hemi.intensity = c.fillIntensity;
        v.hemi.diffuse = World3D.hexColor3(c.fillColor);
        v.hemi.groundColor = World3D.hexColor3(c.fillColor).scale(0.5);
        const md = this.scene.metadata || (this.scene.metadata = {});
        md.arcSun = { dir: new BABYLON.Vector3(0, 1, 0), color: new BABYLON.Color3(0, 0, 0) };
        md.arcShadow = { color: new BABYLON.Color3(0, 0, 0), strength: 0 };
    }

    // The sun must stay the LAST light of the scene (skill render-conventions).
    sunLast() {
        this.scene.removeLight(this.view.sun);
        this.scene.addLight(this.view.sun);
    }

    // Floor and ceiling — one ground each over the whole map (with sky cells the vault is boxes over
    // the covered rows); walls — a box per rock cell that touches the floor, merged into one mesh
    // (one draw call); the collectors' brick and gutters — two more.
    buildGeometry() {
        /** @type {Record<string, { ni: number, nj: number, kind: string }> | null} the ways between floors, made once (stepTo) */
        this.links = null;
        // relief (tier 1): the lowest and the highest step, the walls and the vaults reach them
        const rises = Object.values(this.level.rise || {});
        this.reliefLo = Math.min(0, ...rises);
        this.reliefHi = Math.max(0, ...rises);
        const st = this.level.storeys;
        if (!st) { this.buildFloor(); return; }
        if (!st.down) {
            this.sky = new Set();
            this.vaultAt = {};
            this.holes = [];
            Storeys3D.build(this);
            return;
        }
        // a floor dug under the level: the level itself as ever (its rows alone), then what is under it
        const rows = this.rows, h = this.h;
        this.rows = rows.slice(0, st.rows);
        this.h = st.rows;
        this.buildFloor();
        this.rows = rows;
        this.h = h;
        Storeys3D.build(this);
    }

    // One floor: the whole of a plain level, the top one of a level with floors under it.
    buildFloor() {
        const c = this.c, s = this.scene, W = this.w * c.cell, H = this.h * c.cell;
        /** @type {Set<string>} cells open to the sky (#81) */
        this.sky = new Set(this.level.noCeiling ? [] : (this.level.sky || []).map(([i, j]) => i + ',' + j));
        /** @type {Record<string, number>} a room cell's own vault (#81: a house cellar is low) */
        this.vaultAt = {};
        for (const r of this.level.rooms || []) if (r.vault) for (let j = r.j; j < r.j + r.h; j++) for (let i = r.i; i < r.i + r.w; i++) this.vaultAt[i + ',' + j] = r.vault;
        // The stone keeps its size whatever the box: walls carry UVs by their size (boxUV), the
        // floor and the vault — one tile per 4 m.
        const k = c.cell / (c.floorTile || 400);
        Dungeon3D.tileK = c.wallTile || 1;      // the walls' UVs (boxUV) for this level
        const wallMat = this.stoneMaterial('dungeon-wall', c.wallPattern, c.wallColor, 512, 448, 1, 1, 11);
        const floorMat = this.stoneMaterial('dungeon-floor', c.floorPattern, c.floorColor, 512, 512, this.w * k, this.h * k, 23);
        if (c.floorSpecular) {
            // black standing water (tier 3): the candles shine back from it
            floorMat.specularColor = new BABYLON.Color3(c.floorSpecular, c.floorSpecular, c.floorSpecular);
            floorMat.specularPower = 64;
        }
        const ceilMat = this.stoneMaterial('dungeon-ceiling', 'blocks', c.ceilingColor, 512, 512, this.w * k, this.h * k, 37);

        // the cuts of the floor: the channels', the void's between the floors
        const cuts = (this.level.floorCuts || []).slice();
        this.rows.forEach((row, j) => { for (let i = 0; i < row.length; i++) if (row[i] === 'o') cuts.push([i * c.cell, j * c.cell, (i + 1) * c.cell, (j + 1) * c.cell]); });
        // 2026-12-02 the cells a step up or down: out of the ground, each a piece at its own height
        const holes = cuts.slice();
        for (const k of Object.keys(this.level.rise || {})) { const [i, j] = k.split(',').map(Number); if (j < this.h && this.level.rise[k]) cuts.push([i * c.cell, j * c.cell, (i + 1) * c.cell, (j + 1) * c.cell]); }
        let floor = cuts.length ? this.cutFloor(W, H, cuts) : BABYLON.MeshBuilder.CreateGround('dungeon-floor', { width: W, height: H }, s);
        if (!cuts.length) floor.position.set(W / 2, 0, H / 2);
        const raised = this.reliefFloor(holes, W, H);
        if (raised.length) { floor = BABYLON.Mesh.MergeMeshes([floor, ...raised], true, true); floor.name = 'dungeon-floor'; }
        floor.material = floorMat;
        let ceil;
        // 2026-11-25 the holes over the stairs into the houses (HouseWays3D, level.props)
        this.holes = typeof HouseWays3D !== 'undefined' ? HouseWays3D.holesOf(this.level.props, c.cell) : [];
        if (!this.sky.size && !Object.keys(this.vaultAt).length && !this.holes.length && !this.reliefLo && !this.reliefHi) {
            ceil = BABYLON.MeshBuilder.CreateGround('dungeon-ceiling', { width: W, height: H }, s);
            ceil.rotation.x = Math.PI;
            ceil.position.set(W / 2, c.ceiling, H / 2);
            ceil.material = ceilMat;
            if (this.level.noCeiling) ceil.setEnabled(false);          // a yard: the night above
        } else ceil = this.ceilingRuns();

        const boxes = [];
        for (let j = 0; j < this.h; j++) {
            for (let i = 0; i < this.w; i++) {
                if (!this.isWall(i, j) || !this.touchesFloor(i, j)) continue;
                // a yard's low stone fence (#69); the rock round a ravine rises to the sky (#81)
                // (relief: from the lowest step to over the highest vault)
                const lo = this.reliefLo || 0, wh = (this.nearSky(i, j) ? c.skyHeight : this.level.wallHeight || c.ceiling) + (this.reliefHi || 0) - lo;
                const b = BABYLON.MeshBuilder.CreateBox('dungeon-rock', { width: c.cell, height: wh, depth: c.cell, faceUV: Dungeon3D.boxUV(c.cell, wh, c.cell), wrap: true }, s);
                const p = this.cellCenter(i, j);
                b.position.set(p.x, lo + wh / 2, p.y);
                boxes.push(b);
            }
        }
        boxes.push(...this.skyFascia());
        boxes.push(...this.insetBoxes());
        boxes.push(...this.reliefBoxes());
        // the tunnels: collectors in brick with a gutter; crawls in the stone of the walls
        const bricks = [], gutters = [];
        for (let j = 0; j < this.h; j++) for (let i = 0; i < this.w; i++) {
            const t = this.tunnelAt(i, j);
            if (!t) continue;
            (t.brick ? bricks : boxes).push(...this.narrowBoxes(i, j));
            if (t.gutter) gutters.push(...this.gutterBoxes(i, j, t.gutter));
        }
        // by blocks of cells: what is behind the walls is not drawn (Cull3D)
        const walls = Cull3D.merge(boxes, c.cell), brick = Cull3D.merge(bricks, c.cell);
        for (const m of walls) {
            m.name = 'dungeon-walls';
            m.material = wallMat;
        }
        if (brick.length) {
            const bm = this.stoneMaterial('dungeon-brick', c.brickPattern, c.brickColor, 512, 448, 1, 1, 53);
            for (const m of brick) { m.name = 'dungeon-brick'; m.material = bm; }
        }
        const gutter = gutters.length ? BABYLON.Mesh.MergeMeshes(gutters, true, true) : null;
        if (gutter) {
            gutter.name = 'dungeon-gutter';
            const gm = new BABYLON.StandardMaterial('dungeon-gutter', s);
            gm.diffuseColor = World3D.hexColor3(c.gutterColor);
            gutter.material = gm;
        }
        const skyLid = this.skyLid();
        this.floor = floor;
        this.ceiling = ceil;
        this.walls = walls[0] || null;
        this.wallMat = wallMat;
        for (const m of [floor, ceil, ...walls, ...brick, gutter]) {
            if (!m) continue;
            World3D.addObject(this.view, m, 'prop', { castShadow: false, ink: false, outline: false });
            m.receiveShadows = false;
            this.stoneFinish(/** @type {BABYLON.StandardMaterial} */ (m.material));
        }
        if (gutter) {
            const gm = /** @type {BABYLON.StandardMaterial} */ (gutter.material);
            gm.specularColor = new BABYLON.Color3(0.55, 0.55, 0.5);    // stale water: a dull sheen, no mirror
            gm.specularPower = 40;
        }
        if (skyLid) World3D.addObject(this.view, skyLid, 'prop', { castShadow: false, ink: false, outline: false });
    }

    // 2026-11-21 the floor with holes where a channel runs below it (level.floorCuts, map px rects
    // [x0, y0, x1, y1]): the map split at every cut's edges into rectangles, those inside a cut left out;
    // the UVs run over the whole map, as one ground's would (the floor's texture stays continuous).
    /** @param {number} W @param {number} H @param {number[][]} cuts */
    cutFloor(W, H, cuts) {
        const xs = [...new Set([0, W, ...cuts.flatMap(c => [c[0], c[2]])])].sort((a, b) => a - b);
        const ys = [...new Set([0, H, ...cuts.flatMap(c => [c[1], c[3]])])].sort((a, b) => a - b);
        const inCut = (x, y) => cuts.some(c => x > c[0] && x < c[2] && y > c[1] && y < c[3]);
        const parts = [];
        for (let a = 0; a < xs.length - 1; a++) for (let b = 0; b < ys.length - 1; b++) {
            const x0 = xs[a], x1 = xs[a + 1], y0 = ys[b], y1 = ys[b + 1];
            if (x1 - x0 < 1 || y1 - y0 < 1 || inCut((x0 + x1) / 2, (y0 + y1) / 2)) continue;
            parts.push(this.groundPiece(x0, y0, x1, y1, 0, W, H));
        }
        const floor = BABYLON.Mesh.MergeMeshes(parts, true, true);
        floor.name = 'dungeon-floor';
        return floor;
    }

    // A piece of floor [x0, y0, x1, y1] (map px) at height y; the UVs as the whole map's ground (W × H).
    groundPiece(x0, y0, x1, y1, y, W, H) {
        const g = BABYLON.MeshBuilder.CreateGround('dungeon-floor', { width: x1 - x0, height: y1 - y0, updatable: true }, this.scene);
        g.position.set((x0 + x1) / 2, y, (y0 + y1) / 2);
        const pos = g.getVerticesData(BABYLON.VertexBuffer.PositionKind), uv = [];
        for (let v = 0; v < pos.length; v += 3) uv.push((pos[v] + g.position.x) / W, (pos[v + 2] + g.position.z) / H);
        g.setVerticesData(BABYLON.VertexBuffer.UVKind, uv);
        return g;
    }

    // --- Relief (tier 1, 2026-12-02) --------------------------------------------------------------

    // The floor of the cells a step up or down: a piece at the cell's height, the channels' cuts left out.
    reliefFloor(holes, W, H) {
        const c = this.c, out = [], rise = this.level.rise || {};
        for (const k of Object.keys(rise)) {
            const [i, j] = k.split(',').map(Number);
            if (!rise[k] || j >= this.h || this.isWall(i, j) || this.rows[j][i] === 'o') continue;
            for (const [x0, y0, x1, y1] of Dungeon3D.subtract([i * c.cell, j * c.cell, (i + 1) * c.cell, (j + 1) * c.cell], holes)) out.push(this.groundPiece(x0, y0, x1, y1, rise[k], W, H));
        }
        return out;
    }

    // Where two neighbour floor cells stand at different heights: a stone face across the way between them, in the
    // lower cell; on an edge with steps (level.treads) a flight there instead (a hall's: narrower than the cell,
    // the face on both sides of it), its top step at the edge (Storeys.STEP_RISE high, STEP_RUN deep per px).
    reliefBoxes() {
        const level = this.level, c = this.c, s = this.scene, out = [];
        if (!level.rise) return out;
        const treads = new Set();
        for (const e of level.treads || []) { treads.add(e); treads.add(e.split('>').reverse().join('>')); }
        const RISE = Storeys.STEP_RISE, RUN = RISE * Storeys.STEP_RUN, T = 24, FLIGHT = 320;
        const box = (w, h, d, x, y0, z) => {
            const b = BABYLON.MeshBuilder.CreateBox('dungeon-rock', { width: w, height: h, depth: d, faceUV: Dungeon3D.boxUV(w, h, d), wrap: true }, s);
            b.position.set(x, y0 + h / 2, z);
            out.push(b);
        };
        const floor = (i, j) => !this.isWall(i, j) && this.rows[j][i] !== 'o';
        for (let j = 0; j < this.h; j++) for (let i = 0; i < this.w; i++) {
            if (!floor(i, j)) continue;
            for (const [dx, dy] of [[1, 0], [0, 1]]) {
                const ni = i + dx, nj = j + dy;
                if (!floor(ni, nj)) continue;
                const ha = this.riseAt(i, j), hb = this.riseAt(ni, nj);
                if (ha === hb) continue;
                const lo = Math.min(ha, hb), hi = Math.max(ha, hb), k = ha < hb ? -1 : 1;     // k: toward the lower cell
                const ex = (i + 0.5 + dx * 0.5) * c.cell, ez = (j + 0.5 + dy * 0.5) * c.cell, sx = dx * k, sz = dy * k;
                const open = this.openingAt(i, j, ni, nj);
                const halls = !this.tunnelAt(i, j) && !this.tunnelAt(ni, nj);
                const fw = treads.has(i + ',' + j + '>' + ni + ',' + nj) ? (halls ? Math.min(open, FLIGHT) : open) : 0;
                // a face along the edge over [from, to] off its middle
                const face = (from, to) => {
                    const len = to - from, mid = (from + to) / 2;
                    if (len < 2) return;
                    if (dx) box(T, hi - lo, len, ex + sx * T / 2, lo, ez + mid);
                    else box(len, hi - lo, T, ex + mid, lo, ez + sz * T / 2);
                };
                if (!fw) { face(-open / 2, open / 2); continue; }
                face(-open / 2, -fw / 2);
                face(fw / 2, open / 2);
                const n = Math.max(1, Math.round((hi - lo) / RISE)), step = (hi - lo) / n;
                for (let q = 1; q <= n; q++) {
                    const cx = (n - q + 0.5) * RUN * step / RISE, top = lo + q * step, run = RUN * step / RISE;
                    if (dx) box(run, top - lo, fw, ex + sx * cx, lo, ez);
                    else box(fw, top - lo, run, ex, lo, ez + sz * cx);
                }
            }
        }
        return out;
    }

    // --- Sky over the ravines (#81) ----------------------------------------------------------

    isSky(i, j) {
        return this.sky.has(i + ',' + j);
    }

    // A rock cell next to (or at a corner of) a sky cell: its stone rises to the sky.
    nearSky(i, j) {
        if (!this.sky.size) return false;
        for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) if (this.isSky(i + di, j + dj)) return true;
        return false;
    }

    // The vault height over a covered floor cell: a room's own (a low cellar) or the level's.
    vaultOf(i, j) {
        const st = this.level.storeys;
        if (st && st.down && j >= st.rows) return st.height - 40;
        return this.vaultAt[i + ',' + j] || this.c.ceiling;
    }

    // The vault as slabs over runs of covered floor cells of one height in each row (the sky cells
    // left open, a low cellar's slab at its own height).
    ceilingRuns() {
        const c = this.c, s = this.scene, parts = [];
        for (let j = 0; j < this.h; j++) {
            let i = 0;
            while (i < this.w) {
                if (this.isWall(i, j) || this.isSky(i, j)) { i++; continue; }
                const v = this.vaultOf(i, j) + this.ceilRise(i, j);
                let n = 0;
                while (i + n < this.w && !this.isWall(i + n, j) && !this.isSky(i + n, j) && this.vaultOf(i + n, j) + this.ceilRise(i + n, j) === v) n++;
                const w = n * c.cell;
                // the run's slab with the holes of the stairs left out
                for (const [x0, y0, x1, y1] of Dungeon3D.subtract([i * c.cell, j * c.cell, i * c.cell + w, (j + 1) * c.cell], this.holes)) {
                    const bw = x1 - x0, bd = y1 - y0;
                    const b = BABYLON.MeshBuilder.CreateBox('dungeon-vault', { width: bw, height: 6, depth: bd, faceUV: Dungeon3D.boxUV(bw, 6, bd), wrap: true }, s);
                    b.position.set((x0 + x1) / 2, v + 3, (y0 + y1) / 2);
                    parts.push(b);
                }
                i += n;
            }
        }
        const ceil = BABYLON.Mesh.MergeMeshes(parts, true, true);
        ceil.name = 'dungeon-ceiling';
        ceil.material = this.stoneMaterial('dungeon-ceiling-runs', 'blocks', c.ceilingColor, 512, 512, 1, 1, 37);
        return ceil;
    }

    // A rect [x0, y0, x1, y1] without the parts of the rects in `cuts`: the rects that are left.
    static subtract(rect, cuts) {
        let left = [rect];
        for (const [a, b, c, d] of cuts || []) {
            const next = [];
            for (const [x0, y0, x1, y1] of left) {
                if (a >= x1 || c <= x0 || b >= y1 || d <= y0) { next.push([x0, y0, x1, y1]); continue; }
                if (a > x0) next.push([x0, y0, a, y1]);
                if (c < x1) next.push([c, y0, x1, y1]);
                if (b > y0) next.push([Math.max(x0, a), y0, Math.min(x1, c), b]);
                if (d < y1) next.push([Math.max(x0, a), d, Math.min(x1, c), y1]);
            }
            left = next;
        }
        return left.filter(([x0, y0, x1, y1]) => x1 - x0 > 1 && y1 - y0 > 1);
    }

    // Where a covered floor cell meets a sky cell: stone from the vault up to the sky (no slab edge
    // hanging in the air).
    skyFascia() {
        const c = this.c, s = this.scene, list = [], hgt = c.skyHeight - c.ceiling, T = 40;
        for (const k of this.sky) {
            const [i, j] = k.split(',').map(Number), p = this.cellCenter(i, j);
            [[0, -1], [1, 0], [0, 1], [-1, 0]].forEach(([dx, dy]) => {
                if (this.isWall(i + dx, j + dy) || this.isSky(i + dx, j + dy)) return;
                const b = BABYLON.MeshBuilder.CreateBox('dungeon-rock', dx
                    ? { width: T, height: hgt, depth: c.cell, faceUV: Dungeon3D.boxUV(T, hgt, c.cell), wrap: true }
                    : { width: c.cell, height: hgt, depth: T, faceUV: Dungeon3D.boxUV(c.cell, hgt, T), wrap: true }, s);
                b.position.set(p.x + dx * c.cell / 2, c.ceiling + hgt / 2, p.y + dy * c.cell / 2);
                list.push(b);
            });
        }
        return list;
    }

    // The strip of night sky far above a ravine: a dim cold lid at the top of its rock (unlit).
    skyLid() {
        if (!this.sky.size) return null;
        const c = this.c, s = this.scene, parts = [];
        for (const k of this.sky) {
            const [i, j] = k.split(',').map(Number), p = this.cellCenter(i, j);
            const g = BABYLON.MeshBuilder.CreateGround('dungeon-sky', { width: c.cell, height: c.cell }, s);
            g.rotation.x = Math.PI;
            g.position.set(p.x, c.skyHeight - 2, p.y);
            parts.push(g);
        }
        const lid = BABYLON.Mesh.MergeMeshes(parts, true, true);
        lid.name = 'dungeon-sky';
        const m = new BABYLON.StandardMaterial('dungeon-sky', s);
        m.disableLighting = true;
        m.emissiveColor = World3D.hexColor3(c.skyColor);
        lid.material = m;
        lid.isPickable = false;
        return lid;
    }

    // 2026-11-25 walls pulled in by hand (the level editor, level.rooms[].inset { n, e, s, w } in cm): stone along the
    // sides of the room's cells that face rock, as deep as the inset, up to the room's vault. The rules do not
    // see it (the cell is still the cell).
    insetBoxes() {
        const c = this.c, s = this.scene, list = [];
        for (const r of this.level.rooms || []) {
            const n = r.inset;
            if (!n) continue;
            const v = (r.vault || c.ceiling) + this.ceilRise(r.i, r.j), lo = this.reliefLo || 0;
            for (let j = r.j; j < r.j + r.h; j++) for (let i = r.i; i < r.i + r.w; i++) {
                const p = this.cellCenter(i, j);
                for (const [k, dx, dy] of /** @type {[('n'|'e'|'s'|'w'), number, number][]} */ ([['n', 0, -1], ['e', 1, 0], ['s', 0, 1], ['w', -1, 0]])) {
                    const t = Number(n[k]) || 0;
                    const edge = (dx > 0 && i === r.i + r.w - 1) || (dx < 0 && i === r.i) || (dy > 0 && j === r.j + r.h - 1) || (dy < 0 && j === r.j);
                    if (t < 4 || !edge || !this.isWall(i + dx, j + dy)) continue;
                    const w = dx ? t : c.cell, d = dx ? c.cell : t;
                    const b = BABYLON.MeshBuilder.CreateBox('dungeon-inset', { width: w, height: v - lo, depth: d, faceUV: Dungeon3D.boxUV(w, v - lo, d), wrap: true }, s);
                    b.position.set(p.x + dx * (c.cell - t) / 2, lo + (v - lo) / 2, p.y + dy * (c.cell - t) / 2);
                    list.push(b);
                }
            }
        }
        return list;
    }

    // A collector's gutter (#81): a dark wet strip down the middle of a tunnel cell along its way
    // (a crossing — both ways); GW — its width (the main collector's is wider).
    gutterBoxes(i, j, GW) {
        const c = this.c, s = this.scene, p = this.cellCenter(i, j), list = [], r = this.riseAt(i, j);
        const ew = !this.isWall(i - 1, j) || !this.isWall(i + 1, j), ns = !this.isWall(i, j - 1) || !this.isWall(i, j + 1);
        if (ew || !ns) { const b = BABYLON.MeshBuilder.CreateBox('dungeon-gutter', { width: c.cell, height: 2, depth: GW }, s); b.position.set(p.x, 1 + r, p.y); list.push(b); }
        if (ns) { const b = BABYLON.MeshBuilder.CreateBox('dungeon-gutter', { width: GW, height: 2.2, depth: c.cell }, s); b.position.set(p.x, 1.1 + r, p.y); list.push(b); }
        return list;
    }

    isNarrow(i, j) {
        return !!this.tunnelAt(i, j);
    }

    // How far from the middle of a floor cell the wall stands toward dir (0 N, 1 E, 2 S, 3 W): the cell's edge in
    // a hall, a tunnel's own wall, a wall pulled in by hand; null — no wall there, the way goes on.
    wallAt(i, j, dir) {
        const [dx, dy] = [[0, -1], [1, 0], [0, 1], [-1, 0]][dir], half = this.c.cell / 2;
        if (!this.isWall(i + dx, j + dy)) return null;
        const t = this.tunnelAt(i, j);
        if (t) return Math.min(t.w / 2, half);
        const r = (this.level.rooms || []).find(q => i >= q.i && i < q.i + q.w && j >= q.j && j < q.j + q.h);
        const edge = r && ((dx > 0 && i === r.i + r.w - 1) || (dx < 0 && i === r.i) || (dy > 0 && j === r.j + r.h - 1) || (dy < 0 && j === r.j));
        return half - (edge && r.inset && Number(r.inset[['n', 'e', 's', 'w'][dir]]) || 0);
    }

    // Where along that wall a thing can hang: [from, to] in px off the middle, the plus is toward dir + 1.
    wallSpan(i, j, dir) {
        const half = this.c.cell / 2, a = this.wallAt(i, j, (dir + 3) % 4), b = this.wallAt(i, j, (dir + 1) % 4);
        return [-(a == null ? half : a) + 30, (b == null ? half : b) - 30];
    }

    // A tunnel cell's make (#81): ',' a collector, ':' the main collector — brick, a gutter; ';' a
    // crawl — the stone of the walls, a low vault, no water. null — not a tunnel.
    tunnelAt(i, j) {
        if (j < 0 || j >= this.h || i < 0 || i >= this.w) return null;
        const c = this.c, ch = this.rows[j][i];
        if (ch === ',') return { w: c.narrow, v: c.narrowCeiling, brick: true, gutter: 56 };
        if (ch === ':') return { w: c.wide, v: c.wideCeiling, brick: true, gutter: 90 };
        if (ch === ';' || ch === '!') return { w: c.crawl, v: c.crawlCeiling, brick: false, gutter: 0 };      // '!' a window (Vistas.js)
        return null;
    }

    // A tunnel inside its cell: pillars in the four corners (the way out of it stays in the
    // middle), the walls pulled in where the cell meets rock, a lower vault over all of it.
    narrowBoxes(i, j, top) {
        const c = Object.assign({}, this.c, top ? { ceiling: top } : {}), s = this.scene, p = this.cellCenter(i, j), half = c.cell / 2, t = this.tunnelAt(i, j);
        const inset = Math.max(0, (c.cell - t.w) / 2), list = [];
        if (inset <= 0) return list;
        // relief (the level's own floor only): the walls from the lowest step up over the highest vault, the vault with the cell
        const lo = top ? 0 : this.reliefLo || 0, Ht = c.ceiling + (top ? 0 : this.reliefHi || 0), r = top ? 0 : this.riseAt(i, j);
        const box = (w, d, x, y, h, y0) => {
            const b = BABYLON.MeshBuilder.CreateBox('dungeon-rock', { width: w, height: h, depth: d, faceUV: Dungeon3D.boxUV(w, h, d), wrap: true }, s);
            b.position.set(x, y0 + h / 2, y);
            list.push(b);
        };
        const off = half - inset / 2;
        for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) box(inset, inset, p.x + sx * off, p.y + sy * off, Ht - lo, lo);
        [[0, -1], [1, 0], [0, 1], [-1, 0]].forEach(([dx, dy]) => {
            if (!this.isWall(i + dx, j + dy)) return;
            if (dx) box(inset, c.cell, p.x + dx * off, p.y, Ht - lo, lo);
            else box(c.cell, inset, p.x, p.y + dy * off, Ht - lo, lo);
        });
        if (Ht > t.v + r) box(c.cell, c.cell, p.x, p.y, Ht - t.v - r, t.v + r);
        return list;
    }

    // Face UVs of a stone box by its size: one texture tile per 4 m × 4.5 m on every face, so a
    // short piece of wall by a doorway has the same blocks as a whole wall (the texture wraps).
    static boxUV(w, h, d) {
        const t = Dungeon3D.tileK || 1, V = (u, v) => new BABYLON.Vector4(0, 0, u / (400 * t), v / (450 * t));
        return [V(w, h), V(w, h), V(d, h), V(d, h), V(w, d), V(w, d)];
    }

    touchesFloor(i, j) {
        for (let dj = -1; dj <= 1; dj++) {
            for (let di = -1; di <= 1; di++) {
                if ((di || dj) && !this.isWall(i + di, j + dj)) return true;
            }
        }
        return false;
    }

    // Wet stone: a highlight that catches the candles. addObject sets the group's specular from
    // the kit's constants — the dungeon's own values go on top of it.
    stoneFinish(m) {
        const c = this.c;
        m.specularColor = new BABYLON.Color3(c.stoneSpecular, c.stoneSpecular, c.stoneSpecular);
        m.specularPower = c.stoneSpecPower;
        m.maxSimultaneousLights = 6;   // fill + candles + the Seal + the (dark) sun
    }

    // Procedural stone texture: 'blocks' (walls, vault) or 'flags' (floor slabs); seeded, the
    // same picture on every run. uScale/vScale — repeats over the mesh (one per cell).
    stoneMaterial(name, kind, color, tw, th, uScale, vScale, seed) {
        const tex = new BABYLON.DynamicTexture(name + '-tex', { width: tw, height: th }, this.scene, true);
        const ctx = /** @type {CanvasRenderingContext2D} */ (/** @type {unknown} */ (tex.getContext()));
        Dungeon3D.paintStone(ctx, tw, th, kind, color, this.c.mortarColor, seed);
        tex.update(false);
        tex.wrapU = tex.wrapV = BABYLON.Texture.WRAP_ADDRESSMODE;
        tex.uScale = uScale;
        tex.vScale = vScale;
        const m = new BABYLON.StandardMaterial(name, this.scene);
        m.diffuseTexture = tex;
        return m;
    }

    static paintStone(ctx, w, h, kind, color, mortar, seed) {
        if (kind === 'bones' || kind === 'shelves' || kind === 'faces' || kind === 'moss' || kind === 'water') {
            Dungeon3D.paintDeep(ctx, w, h, kind, color, mortar, seed);
            return;
        }
        const rnd = Dungeon3D.rng(seed);
        const base = World3D.hexColor3(color), mor = World3D.hexColor3(mortar);
        // 'bricks' (#81 collectors): small fired bricks in a running bond
        const rows = kind === 'flags' ? 3 : kind === 'bricks' ? 14 : 6, cols = kind === 'flags' ? 3 : kind === 'bricks' ? 6 : 4;
        const rowH = h / rows, colW = w / cols, gap = kind === 'flags' ? 7 : kind === 'bricks' ? 4 : 5;
        const tints = [];
        for (let k = 0; k < rows * cols; k++) tints.push(0.82 + rnd() * 0.3);
        const img = ctx.createImageData(w, h), d = img.data;
        for (let y = 0; y < h; y++) {
            const row = Math.floor(y / rowH);
            const shift = (row % 2) * colW * (kind === 'flags' ? 0.33 : 0.5);
            const ly = y - row * rowH;
            for (let x = 0; x < w; x++) {
                const xs = (x + shift) % w, col = Math.floor(xs / colW), lx = xs - col * colW;
                const edge = Math.min(lx, colW - lx, ly, rowH - ly);
                const n = (rnd() - 0.5) * 0.1;
                let r, g, b;
                if (edge < gap / 2) {
                    r = mor.r; g = mor.g; b = mor.b;
                } else {
                    const t = tints[row * cols + col] * (edge < gap ? 0.8 : 1) + n;
                    r = base.r * t; g = base.g * t; b = base.b * t;
                }
                const o = (y * w + x) * 4;
                d[o] = Math.max(0, Math.min(255, r * 255));
                d[o + 1] = Math.max(0, Math.min(255, g * 255));
                d[o + 2] = Math.max(0, Math.min(255, b * 255));
                d[o + 3] = 255;
            }
        }
        ctx.putImageData(img, 0, 0);
    }

    // #82 the deep tiers' surfaces, drawn with the canvas: 'bones' — the ossuary's walls of skulls
    // and long bones in orderly rows; 'shelves' — the Offices' shelves of book spines; 'faces' — the
    // Judgment Hall's floor slabs with faces showing through; 'moss' — stone with a dark water line
    // and green rot; 'water' — black standing water with a few ripples.
    static paintDeep(ctx, w, h, kind, color, mortar, seed) {
        const rnd = Dungeon3D.rng(seed), base = World3D.hexColor3(color), mor = World3D.hexColor3(mortar);
        const rgb = (c, t) => 'rgb(' + Math.round(Math.min(1, c.r * t) * 255) + ',' + Math.round(Math.min(1, c.g * t) * 255) + ',' + Math.round(Math.min(1, c.b * t) * 255) + ')';
        if (kind === 'moss') {
            Dungeon3D.paintStone(ctx, w, h, 'blocks', color, mortar, seed);
            const g = ctx.createLinearGradient(0, h * 0.55, 0, h);
            g.addColorStop(0, 'rgba(20,30,24,0)');
            g.addColorStop(0.35, 'rgba(18,26,22,0.55)');
            g.addColorStop(1, 'rgba(10,16,14,0.85)');
            ctx.fillStyle = g;
            ctx.fillRect(0, 0, w, h);
            for (let k = 0; k < 90; k++) {
                ctx.fillStyle = 'rgba(' + (40 + rnd() * 20 | 0) + ',' + (62 + rnd() * 30 | 0) + ',' + (40 + rnd() * 15 | 0) + ',' + (0.25 + rnd() * 0.35) + ')';
                ctx.beginPath();
                ctx.ellipse(rnd() * w, h * (0.35 + rnd() * 0.65), 4 + rnd() * 16, 2 + rnd() * 7, 0, 0, Math.PI * 2);
                ctx.fill();
            }
            return;
        }
        if (kind === 'water') {
            ctx.fillStyle = rgb(base, 1);
            ctx.fillRect(0, 0, w, h);
            for (let k = 0; k < 140; k++) {
                ctx.strokeStyle = 'rgba(' + (60 + rnd() * 40 | 0) + ',' + (80 + rnd() * 40 | 0) + ',' + (80 + rnd() * 30 | 0) + ',' + (0.05 + rnd() * 0.12) + ')';
                ctx.lineWidth = 1 + rnd() * 2;
                ctx.beginPath();
                const x = rnd() * w, y = rnd() * h, r = 6 + rnd() * 30;
                ctx.ellipse(x, y, r, r * 0.35, 0, rnd() * Math.PI, Math.PI + rnd() * Math.PI);
                ctx.stroke();
            }
            for (let k = 0; k < 40; k++) {
                ctx.fillStyle = 'rgba(40,58,44,' + (0.15 + rnd() * 0.25) + ')';
                ctx.fillRect(rnd() * w, rnd() * h, 2 + rnd() * 10, 1 + rnd() * 3);
            }
            return;
        }
        ctx.fillStyle = rgb(mor, 1);
        ctx.fillRect(0, 0, w, h);
        if (kind === 'bones') {
            // rows: skulls, then two courses of long bones laid end to end, then skulls again
            const rows = 12, rh = h / rows;
            for (let r = 0; r < rows; r++) {
                const y = r * rh, skulls = r % 3 === 0;
                if (skulls) {
                    const n = 9, cw = w / n;
                    for (let k = 0; k < n; k++) {
                        const t = 0.6 + rnd() * 0.25, cx = k * cw + cw / 2 + (rnd() - 0.5) * 4, cy = y + rh / 2;
                        ctx.fillStyle = rgb(base, t);
                        ctx.beginPath();
                        ctx.ellipse(cx, cy, cw * 0.36, rh * 0.44, 0, 0, Math.PI * 2);
                        ctx.fill();
                        ctx.fillStyle = rgb(mor, 0.8);
                        for (const sx of [-1, 1]) { ctx.beginPath(); ctx.ellipse(cx + sx * cw * 0.13, cy - rh * 0.04, cw * 0.08, rh * 0.11, 0, 0, Math.PI * 2); ctx.fill(); }
                        ctx.fillRect(cx - 2, cy + rh * 0.14, 4, rh * 0.12);
                    }
                } else {
                    const n = 5, bw = w / n, shift = (r % 2) * bw / 2;
                    for (let k = -1; k < n; k++) {
                        const x0 = k * bw + shift + 4, t = 0.55 + rnd() * 0.25;
                        ctx.fillStyle = rgb(base, t);
                        ctx.fillRect(x0 + rh * 0.3, y + rh * 0.3, bw - 8 - rh * 0.6, rh * 0.4);
                        for (const ex of [x0 + rh * 0.3, x0 + bw - 8 - rh * 0.3]) {
                            for (const ey of [y + rh * 0.3, y + rh * 0.7]) { ctx.beginPath(); ctx.arc(ex, ey, rh * 0.22, 0, Math.PI * 2); ctx.fill(); }
                        }
                    }
                }
            }
            return;
        }
        if (kind === 'shelves') {
            // shelf boards, then the spines: leather, cloth and vellum in muted browns, reds and greens
            const shelves = 4, sh = h / shelves, board = 12;
            const tints = [[0.62, 0.42, 0.28], [0.48, 0.2, 0.16], [0.3, 0.32, 0.22], [0.72, 0.64, 0.48], [0.36, 0.24, 0.18], [0.22, 0.2, 0.18]];
            for (let r = 0; r < shelves; r++) {
                const y0 = r * sh;
                ctx.fillStyle = rgb(base, 0.55);
                ctx.fillRect(0, y0 + sh - board, w, board);
                let x = 2 + rnd() * 6;
                while (x < w - 6) {
                    const bw = 10 + rnd() * 18, bh = sh - board - 6 - rnd() * sh * 0.3, tn = tints[Math.floor(rnd() * tints.length)], k2 = 0.6 + rnd() * 0.4;
                    ctx.fillStyle = 'rgb(' + Math.round(tn[0] * k2 * 255) + ',' + Math.round(tn[1] * k2 * 255) + ',' + Math.round(tn[2] * k2 * 255) + ')';
                    ctx.fillRect(x, y0 + sh - board - bh, bw - 2, bh);
                    ctx.fillStyle = 'rgba(200,170,110,0.35)';
                    ctx.fillRect(x + 2, y0 + sh - board - bh * 0.8, bw - 6, 2);
                    x += bw + (rnd() < 0.1 ? 12 : 0);
                }
            }
            return;
        }
        // 'faces': three by three slabs; in each a face showing through the stone
        const n = 3, cw = w / n, ch = h / n;
        for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) {
            const t = 0.85 + rnd() * 0.25, x = k * cw, y = r * ch;
            ctx.fillStyle = rgb(base, t);
            ctx.fillRect(x + 4, y + 4, cw - 8, ch - 8);
            const cx = x + cw / 2 + (rnd() - 0.5) * cw * 0.2, cy = y + ch / 2 + (rnd() - 0.5) * ch * 0.2;
            ctx.fillStyle = rgb(base, t * 1.12);
            ctx.beginPath();
            ctx.ellipse(cx, cy, cw * 0.2, ch * 0.27, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = rgb(mor, 1.6);
            for (const sx of [-1, 1]) { ctx.beginPath(); ctx.ellipse(cx + sx * cw * 0.07, cy - ch * 0.05, cw * 0.035, ch * 0.022, 0, 0, Math.PI * 2); ctx.fill(); }
            ctx.fillRect(cx - cw * 0.06, cy + ch * 0.12, cw * 0.12, 2);
        }
    }

    // Small seeded generator (mulberry32): textures look the same on every run.
    static rng(seed) {
        let a = seed >>> 0;
        return () => {
            a = (a + 0x6D2B79F5) >>> 0;
            let t = a;
            t = Math.imul(t ^ (t >>> 15), t | 1);
            t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
            return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
    }

    // A candle on the wall: warm point light + wax stick + flame. bare — the light alone (a hearth's, a forge's);
    // stand — where the candle itself is (on a table), the light stays at its own place.
    addCandle(l) {
        const c = this.c, p = this.cellCenter(l.i, l.j);
        const x = p.x + (l.dx || 0), y = p.y + (l.dy || 0), h = (l.h != null ? l.h : 140) + this.baseY(l.j, l.i);
        const light = new BABYLON.PointLight('candle', new BABYLON.Vector3(x, h + 14, y), this.scene);
        light.diffuse = World3D.hexColor3(c.torchColor);
        light.specular = light.diffuse.scale(0.7);
        light.intensity = c.torchIntensity;
        light.range = c.torchRange;
        // scale: 0 — a fire not lit yet (the hub's forge, M07); the flicker keeps it dark
        const k = { light, flame: null, wax: null, phase: this.candles.length * 1.7, scale: l.off ? 0 : (l.scale || 1) };
        this.candles.push(k);
        // 2026-11-26 the three candles of a writing (Devices.js) dim as they are put out
        if (l.candle) { k.full = k.scale; (this.byCandle || (this.byCandle = {}))[l.candle] = k; }
        if (l.bare) return;
        const st = l.stand || l, q = l.stand ? this.cellCenter(st.i, st.j) : p, wx = q.x + (st.dx || 0), wy = q.y + (st.dy || 0), wh = l.stand ? st.h + this.baseY(st.j, st.i) : h;
        const wax = k.wax = BABYLON.MeshBuilder.CreateCylinder('candle-wax', { height: 18, diameter: 5, tessellation: 10 }, this.scene);
        wax.position.set(wx, wh, wy);
        const waxMat = new BABYLON.StandardMaterial('candle-wax', this.scene);
        waxMat.diffuseColor = World3D.hexColor3(0x7a6c52);        // (its own light is a hand away)
        waxMat.emissiveColor = World3D.hexColor3(0x3a2a14);
        waxMat.maxSimultaneousLights = 6;   // fill + candles + the Seal + the (dark) sun reach it
        wax.material = waxMat;
        k.flame = this.candleFlame(new BABYLON.Vector3(wx, wh + 9, wy), 5);
        if (l.off) k.flame.setEnabled(false);
    }

    // A candle's flame (Flipbook3D) with its foot at `at`; its mesh stands `up` over it. Six sheets play for all the
    // candles of the level, each at its own point of the loop and its own pace, half of them mirrored.
    candleFlame(at, up) {
        if (!this.flameSheets) {
            this.flameSheets = [];
            for (let n = 0; n < 6; n++) this.flameSheets.push(Flipbook3D.play(this.scene, 'candle', { phase: n / 6, fps: 17 + n, mirror: n % 2 > 0, add: true, level: 1.4 }));
            this.flameCount = 0;
        }
        const sh = this.flameSheets[this.flameCount++ * 5 % 6], lift = up || 0;
        return Flipbook3D.quad(this.scene, sh, { height: 30, x: at.x, y: at.y + lift, z: at.z, lift: -lift });
    }

    // A campfire's light (Fires.js): warm, low, flickering; the fire itself is Arch3D's. setFire turns it down and off.
    addFire(l) {
        const c = this.c, p = this.cellCenter(l.i, l.j);
        const light = new BABYLON.PointLight('fire', new BABYLON.Vector3(p.x + (l.dx || 0), (l.h || 70) + this.baseY(l.j, l.i), p.y + (l.dy || 0)), this.scene);
        light.diffuse = World3D.hexColor3(0xff9a4a);
        light.specular = light.diffuse.scale(0.5);
        light.intensity = c.torchIntensity;
        light.range = c.torchRange * 1.2;
        const k = { light, flame: null, phase: this.candles.length * 1.7, scale: l.off ? 0 : l.scale || 1, full: l.scale || 1 };
        this.candles.push(k);
        /** @type {Record<string, { light: BABYLON.PointLight, flame: BABYLON.Mesh | null, phase: number, scale: number, full: number }>} the campfires' lights by id */
        this.fires = this.fires || {};
        this.fires[l.fire] = k;
    }

    // k — 1 burning high, 0 out.
    setFire(id, k) {
        const f = this.fires && this.fires[id];
        if (f) f.scale = k > 0 ? f.full * (0.45 + 0.55 * k) : 0;
    }

    // A candle light by its id, burning n thirds.
    setCandle(id, n) {
        const k = this.byCandle && this.byCandle[id];
        if (k) k.scale = k.full * n / 3;
    }

    // A light that is not a candle (#81: the cold sky over a ravine): no wax, no flame, no flicker.
    addGlow(l) {
        const p = this.cellCenter(l.i, l.j);
        const light = new BABYLON.PointLight('glow', new BABYLON.Vector3(p.x + (l.dx || 0), (l.h != null ? l.h : 300) + this.baseY(l.j, l.i), p.y + (l.dy || 0)), this.scene);
        light.diffuse = World3D.hexColor3(l.color);
        light.specular = light.diffuse.scale(0.4);
        light.intensity = this.c.torchIntensity * (l.scale || 1);
        light.range = this.c.torchRange * 1.4;
        this.candles.push({ light, flame: null, phase: 0, scale: l.scale || 1, steady: true });
    }

    // More candles than a material's light slots (fill + the Seal + the sun + 3) — one per room on
    // a sortie level: they go into ONE ClusteredLightContainer (WebGL2), a single light slot for all
    // of them (skill render-conventions; candles cast no shadows). Small levels keep plain lights.
    clusterCandles() {
        const from = typeof DUNGEON_CLUSTER_FROM !== 'undefined' ? DUNGEON_CLUSTER_FROM : 4;
        if (this.candles.length < from || !BABYLON.ClusteredLightContainer) return;
        // The container takes the lights out of the scene itself; an unsupported one takes none.
        const cluster = new BABYLON.ClusteredLightContainer('candles', this.candles.map(k => k.light), this.scene);
        if (!cluster.isSupported || cluster.lights.length !== this.candles.length) {
            console.warn('Dungeon3D: clustered lights unsupported — candles stay separate lights');
            return;
        }
        this.cluster = cluster;
    }

    // A greybox enemy stand-in (StandIn3D) on a cell, turned to `facing`, holding a pose.
    addDummy(d) {
        const p = this.cellCenter(d.i, d.j);
        const f = new StandIn3D(this.view, d.kind || 'shnyr', p.x, p.y, Dungeon3D.headingOf(d.facing));
        f.setPose(d.pose || 'overhead', 0);
        f.root.position.y = p.h;
        this.dummies.push(f);
        return f;
    }

    // Map heading (atan2(vy, vx)) of a facing 0..3 = N, E, S, W.
    static headingOf(facing) {
        const f = ((facing % 4) + 4) % 4;
        return Math.atan2([-1, 0, 1, 0][f], [0, 1, 0, -1][f]);
    }

    // Candle flicker: a sum of sines (render only, no rules depend on it).
    update(dt) {
        this.time += dt;
        const f = this.c.flicker, t = this.time;
        for (const sh of this.flameSheets || []) Flipbook3D.step(sh, dt);
        for (const k of this.candles) {
            if (k.steady) continue;
            const w = 1 + f * (0.6 * Math.sin(9.1 * t + k.phase) + 0.4 * Math.sin(23.7 * t + 2 * k.phase));
            k.light.intensity = this.c.torchIntensity * w * k.scale;
            if (k.flame) k.flame.scaling.y = 0.85 + 0.15 * w;
        }
        for (const d of this.dummies) d.update(dt);
    }
}
