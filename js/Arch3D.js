// Arch3D.js — the exploration dressing of a level (M03), view only: a stone wall with a wide
// doorway on every arch of Explore.build (#59: the hall behind it is in view), a wooden door where
// the rules put one, greybox room props (campfire, stairs) and the LOOT of the level — chests, the
// contract crate, the raider's sack — standing in their cells: a click takes it (pickLoot), a chest's
// lid swings open, the rest is carried off. No plaques and no signs (#59): a room is a surprise.
// M04/M13 «Шов Хранилища»: a seam arch is a plain portal; sand always trickles from under its vault
// (thicker while the countdown runs) and a stone slab slides into the doorway when the pair switches.
// Geometry per arch is in its own frame: n — from the room into the corridor, t — along the wall
// (map px; Babylon x = map x, z = map y, y — up).

/** A chest lid opened: radians about its hinge at the back. */
const ARCH_LID_OPEN = 1.9;

class Arch3D {
    /**
     * @param {Dungeon3D} dungeon
     * @param {Record<string, any>} world Explore.build(level)
     */
    constructor(dungeon, world) {
        this.dungeon = dungeon;
        this.world = world;
        this.scene = dungeon.scene;
        this.view = dungeon.view;
        const s = this.scene;
        const mat = (name, hex, spec) => {
            const m = new BABYLON.StandardMaterial(name, s);
            m.diffuseColor = World3D.hexColor3(hex);
            m.specularColor = new BABYLON.Color3(spec, spec, spec);
            m.maxSimultaneousLights = 6;
            return m;
        };
        this.mats = {
            wood: mat('arch-wood', 0x4a3426, 0.08),
            darkWood: mat('arch-dark-wood', 0x2a1e17, 0.05),
            iron: mat('arch-iron', 0x2f2c29, 0.4),
            ember: mat('arch-ember', 0x3a1808, 0),
            seal: mat('arch-seal', 0x8e1a1f, 0.3),
            pit: mat('arch-pit', 0x050505, 0),
            canvas: mat('arch-sack', 0x6b5a42, 0.05)
        };
        this.mats.ember.emissiveColor = World3D.hexColor3(0xd9662a);
        this.mats.pit.disableLighting = true;
        /** @type {Record<string, BABYLON.Mesh[]>} props by room */
        this.roomProps = {};
        /** @type {Record<string, { root: BABYLON.TransformNode, lid: BABYLON.TransformNode | null, parts: BABYLON.Mesh[], mats: BABYLON.StandardMaterial[], look: string, t: number, opened: boolean, gone: boolean, fig?: StandIn3D }>} loot by source (fig — a body, PT 2026-11-20) */
        this.loot = {};
        /** @type {Record<string, { hinge: BABYLON.TransformNode, slab: BABYLON.Mesh, t: number, open: boolean, t0: number }>} */
        this.doors = {};
        /** @type {BABYLON.Mesh[]} */
        this.meshes = [];
        /** @type {Record<string, { slab: BABYLON.Mesh, open: boolean, t: number, from: number, to: number, dust: BABYLON.ParticleSystem[], oh?: number }>} */
        this.seams = {};
        const cell = dungeon.c.cell, ceil = dungeon.c.ceiling;
        this.T = 26;                                  // wall thickness
        this.OW = Math.round(cell * 0.55);            // doorway width: 440 in an 8 m hall (#59)
        this.OH = Math.round(Math.min(ceil - 80, ceil * 0.62));   // doorway height under the vault
        this.buildWalls();
        for (const a of world.arches) if (a.door) this.addDoor(a);
        for (const id of Object.keys(world.rooms)) this.addProps(world.rooms[id]);
        for (const l of world.loot || []) this.addLoot(l);
    }

    // The arch frame: n, t, the boundary center c (map px).
    frame(a) {
        const [nx, ny] = Explore.DIRS[a.dir], cell = this.dungeon.c.cell;
        const p = this.dungeon.cellCenter(a.i, a.j);
        return { nx, ny, tx: -ny, ty: nx, cx: p.x + nx * cell / 2, cy: p.y + ny * cell / 2 };
    }

    // A box in an arch frame: u — along t, v — along n (px from the boundary center), y — center height.
    boxAt(f, name, w, h, d, u, v, y) {
        const b = BABYLON.MeshBuilder.CreateBox(name, { width: w, height: h, depth: d, faceUV: Dungeon3D.boxUV(w, h, d), wrap: true }, this.scene);
        b.position.set(f.cx + f.tx * u + f.nx * v, y, f.cy + f.ty * u + f.ny * v);
        b.rotation.y = -Math.atan2(f.ty, f.tx);    // local +X along t (the kit: rotation.y = −heading)
        return b;
    }

    // The doorway's height on this arch: under the room's own vault when that is low (#81 cellars).
    ohOf(a) {
        const r = this.world.rooms[a.room];
        return r && r.vault ? Math.min(this.OH, r.vault - 40) : this.OH;
    }

    // Stone around every doorway, merged into one mesh with the dungeon's wall material.
    buildWalls() {
        const cell = this.dungeon.c.cell, ceil = this.dungeon.c.ceiling, T = this.T, OW = this.OW;
        const side = (cell - OW) / 2, parts = [];
        for (const a of this.world.arches) {
            const f = this.frame(a), OH = this.ohOf(a);
            parts.push(this.boxAt(f, 'arch-stone', side, ceil, T, -(OW / 2 + side / 2), 0, ceil / 2));
            parts.push(this.boxAt(f, 'arch-stone', side, ceil, T, OW / 2 + side / 2, 0, ceil / 2));
            parts.push(this.boxAt(f, 'arch-stone', OW, ceil - OH, T, 0, 0, OH + (ceil - OH) / 2));
            // a wooden lintel over the doorway, on both faces
            parts.push(this.boxAt(f, 'arch-lintel', OW + 40, 12, T + 8, 0, 0, OH + 6));
        }
        if (!parts.length) return;
        const stone = BABYLON.Mesh.MergeMeshes(parts.filter(p => p.name === 'arch-stone'), true, true);
        const lintel = BABYLON.Mesh.MergeMeshes(parts.filter(p => p.name === 'arch-lintel'), true, true);
        stone.material = this.dungeon.wallMat;
        lintel.material = this.mats.darkWood;
        for (const m of [stone, lintel]) this.register(m);
    }

    addDoor(a) {
        if (a.secret) { this.addSecret(a); return; }
        const f = this.frame(a), OW = this.OW, OH = this.ohOf(a), s = this.scene;
        const hinge = new BABYLON.TransformNode('door-hinge', s);
        hinge.position.set(f.cx - f.tx * OW / 2, 0, f.cy - f.ty * OW / 2);
        const t0 = -Math.atan2(f.ty, f.tx);
        hinge.rotation.y = t0;
        const W = OW - 6, parts = [];
        const slab = BABYLON.MeshBuilder.CreateBox('door-slab', { width: W, height: OH - 4, depth: 8 }, s);
        slab.position.set(W / 2 + 3, (OH - 4) / 2, 0);
        parts.push(slab);
        for (const y of [50, OH - 60]) {
            const band = BABYLON.MeshBuilder.CreateBox('door-band', { width: W, height: 10, depth: 11 }, s);
            band.position.set(W / 2 + 3, y, 0);
            band.material = this.mats.iron;
            parts.push(band);
        }
        slab.material = this.mats.wood;
        const door = BABYLON.Mesh.MergeMeshes(parts, true, true, undefined, false, true);
        door.parent = hinge;
        door.metadata = { archDoor: a.id };
        this.register(door);
        this.doors[a.id] = { hinge, slab: door, t: 0, open: false, t0 };
    }

    // A secret door (#81): masonry of the wall's own stone filling the doorway, a shade fresher than
    // the rest (the only sign); it swings in on a hidden pivot like a door.
    addSecret(a) {
        const f = this.frame(a), OW = this.OW, OH = this.ohOf(a), s = this.scene, T = this.T;
        const hinge = new BABYLON.TransformNode('secret-hinge', s);
        hinge.position.set(f.cx - f.tx * OW / 2, 0, f.cy - f.ty * OW / 2);
        const t0 = -Math.atan2(f.ty, f.tx);
        hinge.rotation.y = t0;
        const slab = BABYLON.MeshBuilder.CreateBox('secret-slab', { width: OW, height: OH, depth: T - 4, faceUV: Dungeon3D.boxUV(OW, OH, T - 4), wrap: true }, s);
        slab.position.set(OW / 2, OH / 2, 0);
        if (!this.secretMat) {
            // the wall's own stone picture (shared, not cloned: a cloned dynamic texture never gets
            // ready), a shade lighter
            const w = /** @type {BABYLON.StandardMaterial} */ (this.dungeon.wallMat), m = new BABYLON.StandardMaterial('secret-stone', s);
            m.diffuseTexture = w.diffuseTexture;
            m.diffuseColor = new BABYLON.Color3(1.12, 1.08, 1.02);
            m.specularColor = w.specularColor.clone();
            m.specularPower = w.specularPower;
            m.maxSimultaneousLights = 6;
            this.secretMat = m;
        }
        slab.material = this.secretMat;
        slab.parent = hinge;
        slab.metadata = { archDoor: a.id };
        this.register(slab);
        this.doors[a.id] = { hinge, slab, t: 0, open: false, t0 };
    }

    // The seams of the pair: plain portals (#59) — a slab (down — sealed) and sand from the vault.
    addSeams(gates, state) {
        const OW = this.OW, T = this.T;
        for (const g of gates) {
            const a = this.world.arches.find(x => (x.i === g.i && x.j === g.j && x.ci === g.ni && x.cj === g.nj) ||
                (x.i === g.ni && x.j === g.nj && x.ci === g.i && x.cj === g.j));
            if (!a) continue;
            const f = this.frame(a), OH = this.ohOf(a);
            const open = !!state[g.id];
            const down = OH / 2, up = OH / 2 + OH + 20;
            const slab = this.boxAt(f, 'seam-slab', OW + 4, OH, T - 8, 0, 0, open ? up : down);
            slab.material = this.dungeon.wallMat;
            this.register(slab);
            const dust = [-1, 1].map(side => this.dustAt(f, side, OH));
            this.seams[g.id] = { slab, open, t: 1, from: open ? up : down, to: open ? up : down, dust, oh: OH };
        }
        this.setDust(0);
    }

    // Dust from under the vault on one face of a seam arch (off until the countdown).
    dustAt(f, side, OH) {
        const s = this.scene;
        if (!this.dustTex) {
            const t = new BABYLON.DynamicTexture('dust-tex', { width: 32, height: 32 }, s, true);
            const ctx = /** @type {CanvasRenderingContext2D} */ (/** @type {unknown} */ (t.getContext()));
            const g = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
            g.addColorStop(0, 'rgba(210,190,160,1)');
            g.addColorStop(1, 'rgba(210,190,160,0)');
            ctx.fillStyle = g;
            ctx.fillRect(0, 0, 32, 32);
            t.hasAlpha = true;
            t.update(true);
            this.dustTex = t;
        }
        const ps = new BABYLON.ParticleSystem('seam-dust', 400, s);
        ps.particleTexture = this.dustTex;
        const v = side * (this.T / 2 + 30), h = (OH || this.OH) + 40;
        ps.emitter = new BABYLON.Vector3(f.cx + f.nx * v, h, f.cy + f.ny * v);
        const w = this.OW / 2 + 40;
        ps.minEmitBox = new BABYLON.Vector3(-Math.abs(f.tx) * w - 10, 0, -Math.abs(f.ty) * w - 10);
        ps.maxEmitBox = new BABYLON.Vector3(Math.abs(f.tx) * w + 10, 20, Math.abs(f.ty) * w + 10);
        ps.color1 = new BABYLON.Color4(0.85, 0.78, 0.66, 0.55);
        ps.color2 = new BABYLON.Color4(0.6, 0.55, 0.48, 0.4);
        ps.colorDead = new BABYLON.Color4(0.5, 0.45, 0.4, 0);
        ps.minSize = 2; ps.maxSize = 7;
        ps.minLifeTime = 0.9; ps.maxLifeTime = 1.8;
        ps.gravity = new BABYLON.Vector3(0, -320, 0);
        ps.direction1 = new BABYLON.Vector3(-8, -20, -8);
        ps.direction2 = new BABYLON.Vector3(8, 0, 8);
        ps.minEmitPower = 0.5; ps.maxEmitPower = 1;
        ps.blendMode = BABYLON.ParticleSystem.BLENDMODE_STANDARD;
        ps.emitRate = 0;
        ps.start();
        return ps;
    }

    // 0 — the quiet trickle (a seam always sheds a little sand, #59), 1 — the switch is one action away.
    setDust(level) {
        const base = typeof DUNGEON_SEAM_SAND !== 'undefined' ? DUNGEON_SEAM_SAND : 10;
        for (const id in this.seams) for (const ps of this.seams[id].dust) ps.emitRate = level > 0 ? 40 + 160 * level : base;
    }

    // The pair switches: slabs slide (0.8 s), a burst of dust.
    setSeam(id, open) {
        const sm = this.seams[id];
        if (!sm || sm.open === open) return;
        const OH = sm.oh || this.OH;
        sm.open = open;
        sm.from = sm.slab.position.y;
        sm.to = open ? OH / 2 + OH + 20 : OH / 2;
        sm.t = 0;
        for (const ps of sm.dust) ps.manualEmitCount = 160;
    }

    // Swing a door into the room (0.35 s); instant — as the Moon remembers it.
    open(archId, instant) {
        const d = this.doors[archId];
        if (!d) return;
        d.open = true;
        if (instant) { d.t = 1; d.hinge.rotation.y = d.t0 - 100 * Math.PI / 180; }
    }

    // Swing it shut (#61: the hero closes doors too).
    close(archId) {
        const d = this.doors[archId];
        if (d) d.open = false;
    }

    // Is a door mesh under the canvas point? Returns its arch id or ''.
    pickDoor(px, py) {
        const r = this.scene.pick(px, py, (m) => !!(m.metadata && m.metadata.archDoor));
        return r && r.hit && r.pickedMesh ? r.pickedMesh.metadata.archDoor : '';
    }

    // --- Loot in the world (#59) ------------------------------------------------------------

    // A chest (body, a lid on a hinge at the back, iron bands), a contract crate with the wax seal or
    // a canvas sack, at its cell + dx/dy cells, the front toward `facing`. Every part answers a pick.
    addLoot(l) {
        const s = this.scene, M = BABYLON.MeshBuilder, cell = this.dungeon.c.cell, p = this.dungeon.cellCenter(l.i, l.j);
        const root = new BABYLON.TransformNode('loot-' + l.source, s);
        root.position.set(p.x + (l.dx || 0) * cell, 0, p.y + (l.dy || 0) * cell);
        root.rotation.y = -(l.facing || 0) * Math.PI / 2;     // the front (local −Z) looks toward `facing`
        const own = (base) => { const m = base.clone(base.name + '-' + l.source); m.maxSimultaneousLights = 6; return m; };
        const wood = own(this.mats.wood), iron = own(this.mats.iron), mats = [wood, iron];
        const parts = [];
        const part = (mesh, mat, x, y, z, parent) => {
            mesh.material = mat;
            mesh.parent = parent || root;
            mesh.position.set(x, y, z);
            mesh.metadata = { loot: l.source };
            parts.push(mesh);
            World3D.addObject(this.view, mesh, 'prop', { castShadow: false, ink: false, outline: false });
            return mesh;
        };
        let lid = null;
        if (l.look === 'chest') {
            part(M.CreateBox('chest', { width: 96, height: 52, depth: 60 }, s), wood, 0, 26, 0);
            for (const x of [-32, 32]) part(M.CreateBox('chest-band', { width: 8, height: 54, depth: 62 }, s), iron, x, 26, 0);
            part(M.CreateBox('chest-lock', { width: 14, height: 16, depth: 4 }, s), iron, 0, 44, -31);
            lid = new BABYLON.TransformNode('chest-hinge', s);
            lid.parent = root;
            lid.position.set(0, 52, 30);
            part(M.CreateBox('chest-lid', { width: 100, height: 14, depth: 64 }, s), wood, 0, 7, -32, lid);
            for (const x of [-32, 32]) part(M.CreateBox('chest-lid-band', { width: 8, height: 16, depth: 66 }, s), iron, x, 7, -32, lid);
        } else if (l.look === 'crate') {
            part(M.CreateBox('contract-crate', { size: 74 }, s), wood, 0, 37, 0);
            const seal = own(this.mats.seal);
            mats.push(seal);
            const wax = part(M.CreateCylinder('contract-seal', { height: 4, diameter: 26, tessellation: 16 }, s), seal, 0, 40, -38);
            wax.rotation.x = Math.PI / 2;
        } else {
            const canvas = own(this.mats.canvas);
            mats.push(canvas);
            const sack = part(M.CreateSphere('sack', { diameter: 74, segments: 10 }, s), canvas, 0, 30, 0);
            sack.scaling.y = 0.8;
            part(M.CreateCylinder('sack-neck', { height: 18, diameterTop: 10, diameterBottom: 24, tessellation: 10 }, s), canvas, 0, 64, 0);
        }
        this.loot[l.source] = { root, lid, parts, mats, look: l.look, t: 0, opened: false, gone: false };
    }

    // PT 2026-11-20: a beaten enemy's body is a container — the figure itself answers the pick (its
    // meshes carry the source), glows under the cursor, stays where it lies when emptied.
    addBody(source, fig) {
        for (const m of fig.root.getChildMeshes()) {
            m.isPickable = true;
            m.metadata = Object.assign({}, m.metadata || {}, { loot: source });
        }
        this.loot[source] = { root: fig.root, lid: null, parts: [], mats: [], fig, look: 'body', t: 1, opened: false, gone: false };
    }

    // PT 2026-11-20: the way up of an exit room is a gate in its wall (the Пролом's steps behind it,
    // the Order's lift cage, the gravediggers' hatch) — on a wall cell with no arch, its middle one
    // first; its meshes answer a pick (metadata.exitGate) and glow under the cursor.
    addExitGate(r) {
        const s = this.scene, cell = this.dungeon.c.cell, archOf = new Set(this.world.arches.filter(a => a.room === r.id).map(a => a.i + ',' + a.j + ':' + a.dir));
        const sides = [];
        for (let dir = 0; dir < 4; dir++) {
            const [dx, dy] = Explore.DIRS[dir], cells = [];
            if (dy) for (let i = r.i; i < r.i + r.w; i++) cells.push([i, dy < 0 ? r.j : r.j + r.h - 1]);
            else for (let j = r.j; j < r.j + r.h; j++) cells.push([dx < 0 ? r.i : r.i + r.w - 1, j]);
            cells.sort((a, b) => Math.abs(a[0] + a[1] - (r.i + r.j + (r.w + r.h) / 2 - 1)) - Math.abs(b[0] + b[1] - (r.i + r.j + (r.w + r.h) / 2 - 1)));
            for (const [i, j] of cells) if (!archOf.has(i + ',' + j + ':' + dir) && !Explore.isFloor(this.world, i + dx, j + dy)) { sides.push({ i, j, dir }); break; }
        }
        const at = sides[0];
        if (!at) return;
        const f = this.frame({ i: at.i, j: at.j, dir: at.dir }), oh = Math.min(this.OH, (r.vault || this.dungeon.c.ceiling) - 60), ow = Math.round(cell * 0.42);
        const gold = new BABYLON.StandardMaterial('exit-gate-glow-' + r.id, s);
        gold.diffuseColor = World3D.hexColor3(0x8a6a3a);
        gold.specularColor = new BABYLON.Color3(0.2, 0.2, 0.2);
        const parts = [];
        const put = (mesh, mat) => { mesh.material = mat; mesh.metadata = { exitGate: r.id }; parts.push(this.register(mesh)); return mesh; };
        // the posts and the lintel, a step out of the wall; two wooden leaves with iron bands; a lamp over it
        put(this.boxAt(f, 'exit-post', 40, oh + 30, 50, -ow / 2 - 20, -18, (oh + 30) / 2), this.mats.darkWood);
        put(this.boxAt(f, 'exit-post', 40, oh + 30, 50, ow / 2 + 20, -18, (oh + 30) / 2), this.mats.darkWood);
        put(this.boxAt(f, 'exit-lintel', ow + 80, 40, 56, 0, -18, oh + 40), this.mats.darkWood);
        put(this.boxAt(f, 'exit-leaf', ow / 2 - 4, oh, 14, -ow / 4, -10, oh / 2), gold);
        put(this.boxAt(f, 'exit-leaf', ow / 2 - 4, oh, 14, ow / 4, -10, oh / 2), gold);
        for (const y of [oh * 0.25, oh * 0.7]) put(this.boxAt(f, 'exit-band', ow, 12, 18, 0, -12, y), this.mats.iron);
        const lamp = put(this.boxAt(f, 'exit-lamp', 22, 30, 22, 0, -40, oh + 90), this.mats.ember);
        void lamp;
        this.exitGates = this.exitGates || {};
        this.exitGates[r.id] = { parts, mat: gold };
    }

    // The exit gate under the canvas point: its room id or ''.
    pickExit(px, py) {
        const r = this.scene.pick(px, py, (m) => m.isPickable && m.isEnabled() && m.isVisible && !(m.metadata && m.metadata.noPick));
        return r && r.hit && r.pickedMesh && r.pickedMesh.metadata && r.pickedMesh.metadata.exitGate || '';
    }

    glowExit(id) {
        for (const k in this.exitGates || {}) this.exitGates[k].mat.emissiveColor = k === id ? new BABYLON.Color3(0.3, 0.2, 0.08) : new BABYLON.Color3(0, 0, 0);
    }

    // The loot under the canvas point, if nothing stands in front of it: its source id or ''.
    pickLoot(px, py) {
        const r = this.scene.pick(px, py, (m) => m.isPickable && m.isEnabled() && m.isVisible && !(m.metadata && m.metadata.noPick));
        const id = r && r.hit && r.pickedMesh && r.pickedMesh.metadata ? r.pickedMesh.metadata.loot : '';
        return id && this.loot[id] && !this.loot[id].gone ? id : '';
    }

    // Under the cursor and in reach: a warm glow on it.
    glowLoot(id) {
        for (const k in this.loot) {
            const on = k === id;
            if (this.loot[k].fig) { this.loot[k].fig.hot = on; continue; }     // a body: its own glow (StandIn3D)
            for (const m of this.loot[k].mats) m.emissiveColor = on ? new BABYLON.Color3(0.32, 0.2, 0.08) : new BABYLON.Color3(0, 0, 0);
        }
    }

    // Opened (#61): a chest's lid swings open and stays so — it is still clicked to open its grid again.
    // instant — as the Moon remembers it (no animation).
    openLoot(id, instant) {
        const x = this.loot[id];
        if (!x || x.opened) return;
        x.opened = true;
        if (x.lid && instant) { x.t = 1; x.lid.rotation.x = ARCH_LID_OPEN; }
    }

    // An emptied crate or sack is carried off.
    hideLoot(id) {
        const x = this.loot[id];
        if (!x || x.gone) return;
        x.gone = true;
        if (x.fig) { x.fig.hot = false; return; }        // a searched body still lies there
        for (const m of x.mats) m.emissiveColor = new BABYLON.Color3(0, 0, 0);
        x.root.setEnabled(false);
    }

    update(dt) {
        for (const id in this.loot) {
            const x = this.loot[id];
            if (!x.opened || !x.lid || x.t >= 1) continue;
            x.t = Math.min(1, x.t + dt / 0.45);
            const e = 1 - (1 - x.t) * (1 - x.t) * (1 - x.t);
            x.lid.rotation.x = ARCH_LID_OPEN * e;
        }
        for (const id in this.seams) {
            const sm = this.seams[id];
            if (sm.t >= 1) continue;
            sm.t = Math.min(1, sm.t + dt / 0.8);
            const e = sm.t * sm.t * (3 - 2 * sm.t);
            sm.slab.position.y = sm.from + (sm.to - sm.from) * e;
        }
        for (const id in this.doors) {
            const d = this.doors[id], goal = d.open ? 1 : 0;
            if (d.t === goal) continue;
            d.t = d.open ? Math.min(1, d.t + dt / 0.35) : Math.max(0, d.t - dt / 0.3);
            const e = 1 - (1 - d.t) * (1 - d.t);
            d.hinge.rotation.y = d.t0 - e * (100 * Math.PI / 180);
        }
    }

    register(m) {
        World3D.addObject(this.view, m, 'prop', { castShadow: false, ink: false, outline: false });
        this.meshes.push(m);
        return m;
    }

    // Greybox props by room kind: the campfire, the stairs (the loot is the level's own list).
    addProps(r) {
        const s = this.scene, M = BABYLON.MeshBuilder, cell = this.dungeon.c.cell;
        const cx = (r.i + r.w / 2) * cell, cy = (r.j + r.h / 2) * cell;
        const list = this.roomProps[r.id] = [];
        const put = (mesh, material, x, y, z) => { mesh.material = material; mesh.position.set(x, y, z); list.push(mesh); return this.register(mesh); };
        const kinds = [r.kind].concat(r.extra ? [r.extra] : []);
        if (kinds.includes('rest')) {
            for (let k = 0; k < 6; k++) {
                const a = k * Math.PI / 3;
                const log = put(M.CreateCylinder('fire-log', { height: 70, diameter: 11, tessellation: 8 }, s), this.mats.wood, cx + Math.cos(a) * 22, 14, cy + Math.sin(a) * 22);
                log.rotation.z = Math.PI / 2 - 0.35;
                log.rotation.y = -a;
            }
            put(M.CreateCylinder('fire-embers', { height: 18, diameterTop: 10, diameterBottom: 46, tessellation: 12 }, s), this.mats.ember, cx, 9, cy);
            for (let k = 0; k < 8; k++) {
                const a = k * Math.PI / 4;
                put(M.CreateSphere('fire-stone', { diameter: 22, segments: 6 }, s), this.dungeon.wallMat, cx + Math.cos(a) * 52, 6, cy + Math.sin(a) * 52);
            }
        }
        if (r.kind === 'exit') this.addExitGate(r);
        if (r.kind === 'stairs') {
            put(M.CreateGround('stairs-pit', { width: 220, height: 220 }, s), this.mats.pit, cx, 1, cy);
            for (const [u, v, w, d] of [[0, -118, 256, 16], [0, 118, 256, 16], [-118, 0, 16, 220], [118, 0, 16, 220]]) {
                put(M.CreateBox('stairs-rim', { width: w, height: 16, depth: d }, s), this.dungeon.wallMat, cx + u, 8, cy + v);
            }
        }
    }
}
