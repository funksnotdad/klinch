// Dungeon3D.js — the dungeon as a view: floor, ceiling and walls built from a level map
// (Levels.js), warm point lights (candles), a cold fill and fog — art bible «Живописный
// погреб»: a warm key per room, cold darkness around it, wet stone. The map is data: rules ask
// isWall(), never the meshes (invariant 4). 1 px = 1 cm; a cell is DUNGEON_CELL px.
// Cell (i, j) center in map px: ((i + 0.5)·cell, (j + 0.5)·cell) -> Babylon (x, h, y).

class Dungeon3D {
    /** @param {LevelDef} level */
    constructor(level) {
        const c = Dungeon3D.cfg();
        this.c = c;
        this.level = level;
        this.rows = level.map;
        this.h = this.rows.length;
        this.w = Math.max(...this.rows.map(r => r.length));
        this.view = World3D.createView({ sky: c.fogColor, fogDensity: c.fogDensity });
        this.scene = this.view.scene;
        /** @type {{ light: BABYLON.PointLight, flame: BABYLON.Mesh, phase: number }[]} */
        this.candles = [];
        /** @type {BABYLON.Mesh[]} */
        this.dummies = [];
        this.time = 0;
        this.applyLight();
        this.buildGeometry();
        for (const l of level.lights || []) this.addCandle(l);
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
            mortarColor: typeof DUNGEON_MORTAR_COLOR !== U ? DUNGEON_MORTAR_COLOR : 0x1d1916
        };
    }

    isWall(i, j) {
        if (j < 0 || j >= this.h || i < 0 || i >= this.w) return true;
        const ch = this.rows[j][i];
        return ch === undefined || ch === '#' || ch === ' ';
    }

    cellCenter(i, j) {
        return { x: (i + 0.5) * this.c.cell, y: (j + 0.5) * this.c.cell };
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

    // Floor and ceiling — one ground each over the whole map; walls — a box per rock cell that
    // touches the floor, merged into one mesh (one draw call).
    buildGeometry() {
        const c = this.c, s = this.scene, W = this.w * c.cell, H = this.h * c.cell;
        const wallMat = this.stoneMaterial('dungeon-wall', 'blocks', c.wallColor, 512, 448, 1, 1, 11);
        const floorMat = this.stoneMaterial('dungeon-floor', 'flags', c.floorColor, 512, 512, this.w, this.h, 23);
        const ceilMat = this.stoneMaterial('dungeon-ceiling', 'blocks', c.ceilingColor, 512, 512, this.w, this.h, 37);

        const floor = BABYLON.MeshBuilder.CreateGround('dungeon-floor', { width: W, height: H }, s);
        floor.position.set(W / 2, 0, H / 2);
        floor.material = floorMat;
        const ceil = BABYLON.MeshBuilder.CreateGround('dungeon-ceiling', { width: W, height: H }, s);
        ceil.rotation.x = Math.PI;
        ceil.position.set(W / 2, c.ceiling, H / 2);
        ceil.material = ceilMat;

        const boxes = [];
        for (let j = 0; j < this.h; j++) {
            for (let i = 0; i < this.w; i++) {
                if (!this.isWall(i, j) || !this.touchesFloor(i, j)) continue;
                const b = BABYLON.MeshBuilder.CreateBox('dungeon-rock', { width: c.cell, height: c.ceiling, depth: c.cell }, s);
                const p = this.cellCenter(i, j);
                b.position.set(p.x, c.ceiling / 2, p.y);
                boxes.push(b);
            }
        }
        const walls = boxes.length ? BABYLON.Mesh.MergeMeshes(boxes, true, true) : null;
        if (walls) {
            walls.name = 'dungeon-walls';
            walls.material = wallMat;
        }
        this.floor = floor;
        this.ceiling = ceil;
        this.walls = walls;
        for (const m of [floor, ceil, walls]) {
            if (!m) continue;
            World3D.addObject(this.view, m, 'prop', { castShadow: false, ink: false, outline: false });
            m.receiveShadows = false;
            this.stoneFinish(/** @type {BABYLON.StandardMaterial} */ (m.material));
        }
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
        const rnd = Dungeon3D.rng(seed);
        const base = World3D.hexColor3(color), mor = World3D.hexColor3(mortar);
        const rows = kind === 'flags' ? 3 : 6, cols = kind === 'flags' ? 3 : 4;
        const rowH = h / rows, colW = w / cols, gap = kind === 'flags' ? 7 : 5;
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

    // A candle on the wall: warm point light + wax stick + flame.
    addCandle(l) {
        const c = this.c, p = this.cellCenter(l.i, l.j);
        const x = p.x + (l.dx || 0), y = p.y + (l.dy || 0), h = l.h != null ? l.h : 140;
        const light = new BABYLON.PointLight('candle', new BABYLON.Vector3(x, h + 14, y), this.scene);
        light.diffuse = World3D.hexColor3(c.torchColor);
        light.specular = light.diffuse.scale(0.7);
        light.intensity = c.torchIntensity;
        light.range = c.torchRange;
        const wax = BABYLON.MeshBuilder.CreateCylinder('candle-wax', { height: 18, diameter: 5, tessellation: 10 }, this.scene);
        wax.position.set(x, h, y);
        const waxMat = new BABYLON.StandardMaterial('candle-wax', this.scene);
        waxMat.diffuseColor = World3D.hexColor3(0xd9cdb0);
        waxMat.emissiveColor = World3D.hexColor3(0x3a2a14);
        wax.material = waxMat;
        const flame = BABYLON.MeshBuilder.CreateSphere('candle-flame', { diameter: 4, segments: 8 }, this.scene);
        flame.scaling.y = 2.2;
        flame.position.set(x, h + 14, y);
        const fm = new BABYLON.StandardMaterial('candle-flame', this.scene);
        fm.disableLighting = true;
        fm.emissiveColor = World3D.hexColor3(0xffd08a);
        flame.material = fm;
        this.candles.push({ light, flame, phase: this.candles.length * 1.7 });
    }

    // Greybox goblin (~125 cm) in the pose "weapon over head", built from primitives; its nose
    // looks along +X like every kit model, then it is turned to `facing`.
    addDummy(d) {
        const s = this.scene, p = this.cellCenter(d.i, d.j);
        const root = new BABYLON.Mesh('dummy-goblin', s);
        const skin = new BABYLON.StandardMaterial('goblin-skin', s);
        skin.diffuseColor = World3D.hexColor3(0x5d5a3f);
        const cloth = new BABYLON.StandardMaterial('goblin-cloth', s);
        cloth.diffuseColor = World3D.hexColor3(0x4a3a2c);
        const steel = new BABYLON.StandardMaterial('goblin-blade', s);
        steel.diffuseColor = World3D.hexColor3(0x7d7a74);
        steel.specularColor = new BABYLON.Color3(0.6, 0.6, 0.6);
        steel.specularPower = 40;
        const part = (mesh, mat, x, y, z) => {
            mesh.material = mat;
            mesh.parent = root;
            mesh.position.set(x, y, z);
            return mesh;
        };
        const M = BABYLON.MeshBuilder;
        part(M.CreateCylinder('leg', { height: 46, diameter: 10 }, s), skin, 0, 23, 9);
        part(M.CreateCylinder('leg', { height: 46, diameter: 10 }, s), skin, 0, 23, -9);
        const torso = part(M.CreateCapsule('torso', { height: 56, radius: 16 }, s), cloth, 2, 70, 0);
        torso.rotation.z = -0.18;
        part(M.CreateSphere('head', { diameter: 26, segments: 12 }, s), skin, 9, 108, 0);
        const earL = part(M.CreateCylinder('ear', { height: 16, diameterTop: 0, diameterBottom: 7 }, s), skin, 7, 112, 15);
        earL.rotation.x = -1.2;
        const earR = part(M.CreateCylinder('ear', { height: 16, diameterTop: 0, diameterBottom: 7 }, s), skin, 7, 112, -15);
        earR.rotation.x = 1.2;
        // Right arm (+Z is the figure's right when it faces +X) raised, blade over the head.
        const armR = part(M.CreateCylinder('arm', { height: 44, diameter: 8 }, s), skin, 2, 110, 17);
        armR.rotation.x = -0.35;
        const blade = part(M.CreateBox('blade', { width: 3, height: 46, depth: 7 }, s), steel, -2, 150, 12);
        blade.rotation.z = 0.5;
        // Left arm low and forward, free hand at the belt.
        const armL = part(M.CreateCylinder('arm', { height: 42, diameter: 8 }, s), skin, 12, 72, -18);
        armL.rotation.z = -0.6;
        const heading = Math.atan2([-1, 0, 1, 0][d.facing], [0, 1, 0, -1][d.facing]);
        root.rotation.y = -heading;
        root.position.set(p.x, 0, p.y);
        World3D.addObject(this.view, root, 'actor', { castShadow: false, ink: false, outline: false });
        for (const m of root.getChildMeshes(false)) {
            const mat = /** @type {BABYLON.StandardMaterial} */ (m.material);
            if (mat) mat.maxSimultaneousLights = 6;
        }
        this.dummies.push(root);
    }

    // Candle flicker: a sum of sines (render only, no rules depend on it).
    update(dt) {
        this.time += dt;
        const f = this.c.flicker, t = this.time;
        for (const k of this.candles) {
            const w = 1 + f * (0.6 * Math.sin(9.1 * t + k.phase) + 0.4 * Math.sin(23.7 * t + 2 * k.phase));
            k.light.intensity = this.c.torchIntensity * w;
            k.flame.scaling.y = 2.2 * (0.9 + 0.1 * w);
        }
    }
}
