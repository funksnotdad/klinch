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
    /** the props that hang on a wall: over a channel by that wall they stay where they are (buildProps) */
    static ON_WALL = ['chalk', 'lantern_wall', 'rib', 'footbridge', 'channel', 'culvert'];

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
        /** @type {Record<string, { root: BABYLON.TransformNode, lid: BABYLON.TransformNode | null, parts: BABYLON.Mesh[], mats: BABYLON.StandardMaterial[], look: string, t: number, opened: boolean, gone: boolean, teeth?: boolean, fig?: StandIn3D }>} loot by source (fig — a body, PT 2026-11-20) */
        this.loot = {};
        /** @type {Record<string, { hinge: BABYLON.TransformNode, slab: BABYLON.Mesh, t: number, open: boolean, t0: number }>} */
        this.doors = {};
        /** @type {BABYLON.Mesh[]} */
        this.meshes = [];
        /** the path before assets/ of a model prop (the level editor's page stands elsewhere) */
        this.assetBase = '';
        /** @type {Record<string, { slab: BABYLON.Mesh, open: boolean, t: number, from: number, to: number, dust: BABYLON.ParticleSystem[], oh?: number }>} */
        this.seams = {};
        /** @type {Record<string, { kind: string, open: boolean, t: number, base?: BABYLON.TransformNode, plank?: BABYLON.TransformNode, bars?: BABYLON.TransformNode, handle?: BABYLON.TransformNode, wheel?: BABYLON.TransformNode, leaf?: BABYLON.TransformNode, bar?: BABYLON.Mesh, leaf0?: number, side?: number, button?: BABYLON.Mesh, push?: number[], lift?: number, anim?: (k: number) => void, slab?: BABYLON.TransformNode, rubble?: BABYLON.TransformNode, y0: number, dur: number, mat: BABYLON.StandardMaterial }>} PT 2026-11-20 bridges and grates by gate id */
        this.mechs = {};
        const cell = dungeon.c.cell, ceil = dungeon.c.ceiling;
        this.T = 26;                                  // wall thickness
        this.OW = Math.round(cell * 0.55);            // doorway width: 440 in an 8 m hall (#59)
        this.OH = Math.round(Math.min(ceil - 80, ceil * 0.62));   // doorway height under the vault
        this.buildWalls();
        for (const a of world.arches) if (a.door) this.addDoor(a);
        for (const id of Object.keys(world.rooms)) this.addProps(world.rooms[id]);
        for (const l of world.loot || []) this.addLoot(l);
        this.addLevelProps(world.props || []);
        this.addLevelProps(dungeon.footbridgeProps());
        /** @type {Record<string, { flames: any[], coal: BABYLON.StandardMaterial, parts: BABYLON.Mesh[], smoke: BABYLON.Mesh, k: number, t: number, mats: BABYLON.StandardMaterial[] }>} the campfires (Fires.js) by id */
        this.fires = {};
        for (const f of dungeon.level.fires || []) this.addCampfire(f);
    }

    // A campfire: a ring of stones, logs leaning together, coals, flames (Flipbook3D); out — black coals, a thread of
    // smoke. Every part answers a pick (metadata.fire).
    addCampfire(f) {
        const s = this.scene, M = BABYLON.MeshBuilder, c = this.dungeon.cellCenter(f.i, f.j), cell = this.dungeon.c.cell, y0 = this.dungeon.baseY(f.j, f.i);
        const x = c.x + f.dx * cell, z = c.y + f.dy * cell, parts = [];
        const stone = new BABYLON.StandardMaterial('campfire-stone-' + f.id, s), wood = this.mats.wood.clone('campfire-wood-' + f.id), coal = this.mats.ember.clone('campfire-coal-' + f.id);
        stone.diffuseColor = World3D.hexColor3(0x4a423a);
        stone.specularColor = new BABYLON.Color3(0.05, 0.05, 0.05);
        for (const m of [stone, wood, coal]) m.maxSimultaneousLights = 6;
        const put = (mesh, m, px, py, pz) => { mesh.material = m; mesh.position.set(x + px, y0 + py, z + pz); mesh.metadata = { fire: f.id }; parts.push(mesh); return this.register(mesh); };
        for (let k = 0; k < 9; k++) { const a = k * Math.PI * 2 / 9; put(M.CreateSphere('campfire-stone', { diameter: 22 + (k * 7) % 6, segments: 6 }, s), stone, Math.cos(a) * 54, 7, Math.sin(a) * 54).scaling.y = 0.75; }
        for (let k = 0; k < 6; k++) {
            const a = k * Math.PI / 3, log = put(M.CreateCylinder('campfire-log', { height: 74, diameter: 11, tessellation: 8 }, s), wood, Math.cos(a) * 22, 15, Math.sin(a) * 22);
            log.rotation.z = Math.PI / 2 - 0.4;
            log.rotation.y = -a;
        }
        put(M.CreateCylinder('campfire-coals', { height: 16, diameterTop: 14, diameterBottom: 52, tessellation: 14 }, s), coal, 0, 8, 0);
        const flames = Flipbook3D.fire(s, { x, y: y0 + 9, z, height: 168 });
        // what a click on the flames hits (the sheets themselves are mostly empty)
        const hit = M.CreateCylinder('campfire-hit', { height: 90, diameterTop: 16, diameterBottom: 50, tessellation: 8 }, s);
        hit.position.set(x, y0 + 52, z);
        hit.visibility = 0;
        hit.metadata = { fire: f.id };
        const sm = new BABYLON.StandardMaterial('campfire-smoke', s);
        sm.disableLighting = true;
        sm.emissiveColor = new BABYLON.Color3(0.2, 0.2, 0.2);
        sm.alpha = 0.14;
        sm.disableDepthWrite = true;
        const smoke = M.CreateCylinder('campfire-smoke', { height: 160, diameterTop: 34, diameterBottom: 8, tessellation: 10 }, s);
        smoke.material = sm;
        smoke.position.set(x, y0 + 96, z);
        smoke.isPickable = false;
        this.fires[f.id] = { flames, coal, parts, smoke, k: 1, t: Math.abs(x * 7 + z) % 10, mats: [stone, wood] };
        this.setFire(f.id, 1);
    }

    // k — 1 burning high, 0 out (the flames lower as the wood burns down).
    setFire(id, k) {
        const f = this.fires[id];
        if (!f) return;
        f.k = k;
        for (const q of f.flames) { q.mesh.setEnabled(k > 0); q.mesh.scaling.set(0.7 + 0.3 * k, 0.5 + 0.5 * k, 1); }
        f.smoke.setEnabled(k <= 0);
        f.coal.emissiveColor = k > 0 ? World3D.hexColor3(0xd9662a).scale(0.5 + 0.5 * k) : new BABYLON.Color3(0.05, 0.02, 0.01);
        this.dungeon.setFire(id, k);
    }

    // The campfire under the canvas point: its id or ''.
    pickFire(px, py) {
        const r = this.scene.pick(px, py, (m) => m.isPickable && m.isEnabled() && m.isVisible && !(m.metadata && m.metadata.noPick));
        return r && r.hit && r.pickedMesh && r.pickedMesh.metadata && r.pickedMesh.metadata.fire || '';
    }

    glowFire(id) {
        for (const k in this.fires) for (const m of this.fires[k].mats) m.emissiveColor = k === id ? new BABYLON.Color3(0.28, 0.17, 0.07) : new BABYLON.Color3(0, 0, 0);
    }

    stepFires(dt) {
        for (const id in this.fires) {
            const f = this.fires[id];
            f.t += dt;
            if (f.k > 0) for (const q of f.flames) Flipbook3D.step(q, dt);
            else f.smoke.scaling.x = f.smoke.scaling.z = 1 + 0.15 * Math.sin(f.t * 1.3);
        }
    }

    // The arch frame: n, t, the boundary center c (map px).
    frame(a) {
        const [nx, ny] = Explore.DIRS[a.dir], cell = this.dungeon.c.cell;
        const p = this.dungeon.cellCenter(a.i, a.j);
        return { nx, ny, tx: -ny, ty: nx, cx: p.x + nx * cell / 2, cy: p.y + ny * cell / 2, y0: a.ci != null ? Math.max(this.dungeon.baseY(a.j, a.i), this.dungeon.baseY(a.cj, a.ci)) : this.dungeon.baseY(a.j, a.i) };
    }

    // A box in an arch frame: u — along t, v — along n (px from the boundary center), y — center height.
    boxAt(f, name, w, h, d, u, v, y) {
        const b = BABYLON.MeshBuilder.CreateBox(name, { width: w, height: h, depth: d, faceUV: Dungeon3D.boxUV(w, h, d), wrap: true }, this.scene);
        b.position.set(f.cx + f.tx * u + f.nx * v, y + (f.y0 || 0), f.cy + f.ty * u + f.ny * v);
        b.rotation.y = -Math.atan2(f.ty, f.tx);    // local +X along t (the kit: rotation.y = −heading)
        return b;
    }

    // The doorway's height on this arch: under the room's own vault when that is low (#81 cellars).
    ohOf(a) {
        const r = this.world.rooms[a.room], st = this.dungeon.level.storeys;
        if (st && st.down && a.j >= st.rows) return Math.min(this.OH, st.height - 110);
        return r && r.vault ? Math.min(this.OH, r.vault - 40) : this.OH;
    }

    // Stone around every doorway, merged into one mesh with the dungeon's wall material.
    buildWalls() {
        const cell = this.dungeon.c.cell, T = this.T, OW = this.OW, st = this.dungeon.level.storeys;
        const side = (cell - OW) / 2, parts = [];
        for (const a of this.world.arches) {
            // a floor dug under the level is lower than the level's own halls
            const f = this.frame(a), below = !!(st && st.down && a.j >= st.rows);
            // (the stone over a doorway down there keeps under the level's floor, its channel, its cells a step down)
            const hx = Math.abs(f.tx) * cell / 2 + Math.abs(f.nx) * T / 2, hz = Math.abs(f.ty) * cell / 2 + Math.abs(f.ny) * T / 2;
            const ceil = below ? Storeys3D.topAt(this.dungeon, [f.cx - hx, f.cy - hz, f.cx + hx, f.cy + hz]) - f.y0 - 2 : this.dungeon.c.ceiling;
            const OH = Math.min(this.ohOf(a), ceil - 24);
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
        hinge.position.set(f.cx - f.tx * OW / 2, f.y0, f.cy - f.ty * OW / 2);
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
        hinge.position.set(f.cx - f.tx * OW / 2, f.y0, f.cy - f.ty * OW / 2);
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
            if (g.kind) { this.addMech(g, !!state[g.id]); continue; }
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
            this.seams[g.id] = { slab, open, t: 1, from: (open ? up : down) + f.y0, to: (open ? up : down) + f.y0, dust, oh: OH };
        }
        this.setDust(0);
    }

    // --- Bridges and grates (PT 2026-11-20) ----------------------------------------------------

    // The width and the vault of the way at a cell: a tunnel's own, a room's whole cell.
    wayAt(i, j) {
        const t = this.dungeon.tunnelAt(i, j), cell = this.dungeon.c.cell;
        return t ? { w: t.w, v: t.v } : { w: cell, v: this.dungeon.vaultOf(i, j) };
    }

    // A bridge: a black pit across the way on the boundary, a plank bridge on a hinge at the lever's
    // edge (raised it stands up, lowered it lies over the pit) and a lever in the side wall.
    // A grate: iron bars across the way that slide up into the vault, and a hidden button in the
    // side wall: a stone a little out of the wall. Lever and button answer a pick (metadata.lever).
    addMech(g, open) {
        const s = this.scene, M = BABYLON.MeshBuilder, cell = this.dungeon.c.cell;
        if (g.kind === 'ladder') { this.addLadder(g, open); return; }
        const dir = Explore.DIRS.findIndex(([dx, dy]) => g.i + dx === g.ni && g.j + dy === g.nj);
        if (dir < 0) return;
        const f = this.frame({ i: g.i, j: g.j, dir }), a = this.wayAt(g.i, g.j), b = this.wayAt(g.ni, g.nj);
        const w = Math.min(a.w, b.w), vault = Math.min(a.v, b.v), heading = -Math.atan2(f.ty, f.tx);
        const glow = new BABYLON.StandardMaterial('lever-' + g.id, s);
        glow.diffuseColor = this.mats.iron.diffuseColor.clone();
        glow.specularColor = new BABYLON.Color3(0.4, 0.4, 0.4);
        glow.maxSimultaneousLights = 6;
        /** @type {{ kind: string, open: boolean, t: number, y0: number, dur: number, base?: BABYLON.TransformNode, plank?: BABYLON.TransformNode, bars?: BABYLON.TransformNode, handle?: BABYLON.TransformNode, wheel?: BABYLON.TransformNode, leaf?: BABYLON.TransformNode, bar?: BABYLON.Mesh, leaf0?: number, side?: number, button?: BABYLON.Mesh, push?: number[], lift?: number, mat: BABYLON.StandardMaterial }} */
        const mech = { kind: g.kind, open, t: 1, mat: glow, y0: f.y0, dur: g.kind === 'sluice' ? 3.2 : 0.9 };
        this.mechs[g.id] = mech;
        const node = (name, u, v, y) => {
            const n = new BABYLON.TransformNode(name, s);
            n.position.set(f.cx + f.tx * u + f.nx * v, y + f.y0, f.cy + f.ty * u + f.ny * v);
            n.rotation.y = heading;
            return n;
        };
        const put = (mesh, mat, parent, x, y, z) => { mesh.material = mat; mesh.parent = parent; mesh.position.set(x, y, z); return this.register(mesh); };
        if (g.kind === 'bridge') {
            const D = Math.round(cell * 0.42);
            this.register(Object.assign(this.boxAt(f, 'pit', w - 8, 3, D, 0, 0, 1.5), { material: this.mats.pit }));
            for (const v of [-D / 2, D / 2]) this.register(Object.assign(this.boxAt(f, 'pit-rim', w, 8, 14, 0, v, 4), { material: this.dungeon.wallMat }));
            // the plank bridge: local −Z runs over the pit from the hinge at the lever's side
            const hinge = node('bridge-hinge', 0, -D / 2, 8), bw = Math.min(w - 30, 220);
            for (let k = 0; k < 4; k++) put(M.CreateBox('bridge-plank', { width: bw / 4 - 4, height: 7, depth: D + 50 }, s), this.mats.wood, hinge, -bw / 2 + bw / 8 + k * bw / 4, 0, -(D + 50) / 2);
            for (const z of [-(D + 50) * 0.2, -(D + 50) * 0.8]) put(M.CreateBox('bridge-band', { width: bw + 6, height: 9, depth: 10 }, s), this.mats.darkWood, hinge, 0, 2, z);
            for (const x of [-bw / 2 - 14, bw / 2 + 14]) {
                const post = node('bridge-post', 0, -D / 2 - 14, 0);
                put(M.CreateBox('bridge-post', { width: 14, height: 120, depth: 14 }, s), this.mats.iron, post, x, 60, 0);
            }
            mech.plank = hinge;
            hinge.rotation.x = open ? 0 : 1.35;
        } else if (g.kind === 'bolt') {
            // a door barred from the far side: planks and iron, the bar on the lever's side (it is what is pulled)
            const leaf = node('bolt-hinge', -w / 2 + 6, 0, 0), h = Math.min(vault - 24, 290), W = w - 12, far = g.lever.i === g.ni && g.lever.j === g.nj ? -1 : 1;
            for (let k = 0; k < 6; k++) put(M.CreateBox('bolt-plank', { width: W / 6 - 2, height: h, depth: 12 }, s), k % 2 ? this.mats.wood : this.mats.darkWood, leaf, (k + 0.5) * W / 6, h / 2, 0);
            for (const y of [h * 0.16, h * 0.84]) put(M.CreateBox('bolt-band', { width: W, height: 14, depth: 17 }, s), this.mats.iron, leaf, W / 2, y, 0);
            const bar = put(M.CreateBox('bolt-bar', { width: W * 0.94, height: 20, depth: 18 }, s), glow, leaf, W / 2, 112, far * 16);
            bar.metadata = { lever: g.id };
            glow.diffuseColor = World3D.hexColor3(0x6b5138);
            for (const x of [W * 0.2, W * 0.8]) put(M.CreateBox('bolt-hook', { width: 10, height: 40, depth: 26 }, s), this.mats.iron, leaf, x, 108, far * 12);
            for (const x of [-w / 2, w / 2]) this.register(Object.assign(this.boxAt(f, 'bolt-jamb', 18, h + 16, 40, x, 0, (h + 16) / 2), { material: this.mats.darkWood }));
            this.register(Object.assign(this.boxAt(f, 'bolt-lintel', w + 10, 24, 40, 0, 0, h + 18), { material: this.mats.darkWood }));
            mech.leaf = leaf;
            mech.bar = bar;
            mech.leaf0 = leaf.rotation.y;
            mech.side = far;
            leaf.rotation.y = mech.leaf0 + (open ? far * 1.75 : 0);
            bar.setEnabled(!open);
            mech.base = leaf;
            return;
        } else if (g.kind === 'crack') {
            // 2026-11-26 a cracked wall (Cracks.js, list 7): masonry across the way with dark cracks, rubble once broken
            const h = vault - 4, slab = node('crack-slab', 0, -6, 0), wall = /** @type {BABYLON.StandardMaterial} */ (this.dungeon.wallMat);
            glow.diffuseTexture = wall.diffuseTexture;
            glow.diffuseColor = new BABYLON.Color3(1.3, 1.22, 1.08);         // fresher masonry than the wall round it
            const face = put(M.CreateBox('crack-stone', { width: w + 6, height: h, depth: 26, faceUV: Dungeon3D.boxUV(w + 6, h, 26), wrap: true }, s), glow, slab, 0, h / 2, 0);
            face.metadata = { lever: g.id };
            const dark = this.crackMat || (this.crackMat = Object.assign(new BABYLON.StandardMaterial('crack-dark', s), { diffuseColor: new BABYLON.Color3(0.02, 0.02, 0.02), specularColor: new BABYLON.Color3(0, 0, 0) }));
            const rnd = Dungeon3D.rng(g.i * 31 + g.j * 7);
            let x = (rnd() - 0.5) * w * 0.3, y = h * 0.92;
            for (let k = 0; k < 7; k++) {
                const nx = x + (rnd() - 0.5) * 90, ny = y - 40 - rnd() * 40, len = Math.hypot(nx - x, ny - y);
                const c = put(M.CreateBox('crack-line', { width: 10, height: len + 6, depth: 6 }, s), dark, slab, (x + nx) / 2, (y + ny) / 2, 14);        // on the hero's face of it (local +Z looks back at him)
                c.rotation.z = Math.atan2(nx - x, y - ny);
                c.metadata = { lever: g.id };
                x = nx;
                y = ny;
            }
            const rubble = node('crack-rubble', 0, 0, 0);
            for (let k = 0; k < 6; k++) {
                const sz = 30 + rnd() * 40, b = put(M.CreateBox('crack-rubble', { width: sz, height: sz * 0.6, depth: sz }, s), this.dungeon.wallMat, rubble, (rnd() - 0.5) * w * 0.8, sz * 0.3, (rnd() - 0.5) * 120);
                b.rotation.set(rnd(), rnd() * 3, rnd() * 0.5);
            }
            Object.assign(mech, { slab, rubble, dur: 0.4 });
            slab.setEnabled(!open);
            rubble.setEnabled(open);
            return;
        } else if (g.kind === 'sluice') {
            // the sluice: boards in iron guides that hold the water behind them; they rise as it is let out
            const bars = node('sluice', 0, 0, 0), h = Math.min(vault - 30, 250), n = 7;
            for (let k = 0; k < n; k++) put(M.CreateBox('sluice-board', { width: w - 16, height: h / n - 3, depth: 22 }, s), k % 2 ? this.mats.darkWood : this.mats.wood, bars, 0, (k + 0.5) * h / n, 0);
            for (const x of [-w * 0.3, w * 0.3]) put(M.CreateBox('sluice-band', { width: 16, height: h, depth: 30 }, s), this.mats.iron, bars, x, h / 2, 0);
            for (const x of [-w / 2 + 8, w / 2 - 8]) this.register(Object.assign(this.boxAt(f, 'sluice-guide', 22, vault - 6, 46, x, 0, (vault - 6) / 2), { material: this.mats.iron }));
            mech.bars = bars;
            mech.lift = h - 24;
            bars.position.y = f.y0 + (open ? mech.lift : 0);
            if (this.dungeon.waters) Storeys3D.setWater(this.dungeon, g.id, open ? 1 : 0);
        } else {
            // the grate: bars across the way at the boundary, rising into the vault when opened
            const bars = node('grate', 0, 0, 0), h = vault - 4, n = Math.max(3, Math.floor((w - 20) / 26));
            for (let k = 0; k < n; k++) put(M.CreateCylinder('grate-bar', { height: h, diameter: 7, tessellation: 6 }, s), this.mats.iron, bars, -w / 2 + 10 + (k + 0.5) * (w - 20) / n, h / 2, 0);
            for (const y of [h * 0.3, h * 0.75]) put(M.CreateBox('grate-cross', { width: w - 10, height: 9, depth: 9 }, s), this.mats.iron, bars, 0, y, 0);
            mech.bars = bars;
            mech.lift = h - 30;
            bars.position.y = f.y0 + (open ? mech.lift : 0);
        }
        if (g.levers || g.plate) return;       // its own ways to open: Devices3D, the slab
        // the lever (or the button) in the side wall of the lever's cell
        const L = g.lever, wall = new BABYLON.TransformNode('lever-base', s);
        this.placeLever(wall, L);
        mech.base = wall;
        if (L.wheel) {
            // a sluice's wheel: an iron ring on a shaft out of the wall
            glow.diffuseColor = World3D.hexColor3(0x2f6a62);      // painted green, to be seen across a room
            const plate = put(M.CreateBox('lever-plate', { width: 70, height: 70, depth: 10 }, s), this.mats.iron, wall, 0, 128, -5);
            plate.metadata = { lever: g.id };
            const hub = new BABYLON.TransformNode('lever-wheel', s);
            hub.parent = wall;
            hub.position.set(0, 128, -34);
            const ring = put(M.CreateTorus('lever-ring', { diameter: 86, thickness: 10, tessellation: 24 }, s), glow, hub, 0, 0, 0);
            ring.rotation.x = Math.PI / 2;
            const shaft = put(M.CreateCylinder('lever-shaft', { height: 60, diameter: 12, tessellation: 10 }, s), this.mats.iron, hub, 0, 0, 14);
            shaft.rotation.x = Math.PI / 2;
            const parts = [ring, shaft];
            for (let k = 0; k < 3; k++) { const b = put(M.CreateBox('lever-spoke', { width: 84, height: 8, depth: 8 }, s), glow, hub, 0, 0, 0); b.rotation.z = k * Math.PI / 3; parts.push(b); }
            for (const q of parts) q.metadata = { lever: g.id };
            mech.wheel = hub;
            hub.rotation.z = open ? 9 : 0;
        } else if (L.hidden) {
            const stone = this.dungeon.wallMat;
            const btn = put(M.CreateBox('lever-button', { width: 34, height: 30, depth: 16, faceUV: Dungeon3D.boxUV(34, 30, 16), wrap: true }, s), glow, wall, 0, 104, -6);
            glow.diffuseTexture = /** @type {BABYLON.StandardMaterial} */ (stone).diffuseTexture;
            glow.diffuseColor = new BABYLON.Color3(0.92, 0.9, 0.86);
            btn.metadata = { lever: g.id };
            mech.button = btn;
            mech.push = [-5, 6];
            btn.position.z = open ? 6 : -5;
        } else {
            const plate = put(M.CreateBox('lever-plate', { width: 30, height: 64, depth: 8 }, s), glow, wall, 0, 120, -4);
            plate.metadata = { lever: g.id };
            const pivot = new BABYLON.TransformNode('lever-pivot', s);
            pivot.parent = wall;
            pivot.position.set(0, 120, -10);
            const arm = put(M.CreateCylinder('lever-arm', { height: 56, diameter: 7, tessellation: 8 }, s), glow, pivot, 0, 28, -6);
            const knob = put(M.CreateSphere('lever-knob', { diameter: 16, segments: 6 }, s), this.mats.darkWood, pivot, 0, 58, -6);
            arm.metadata = { lever: g.id };
            knob.metadata = { lever: g.id };
            mech.handle = pivot;
            pivot.rotation.x = open ? -2.5 : -0.3;     // up and a little out of the wall; pulled, down
        }
    }

    // 2026-11-26 a wooden ladder at the foot of a hatch (Shortcuts.js, list 5): it leans on the wall aside, askew, till
    // it is set up under the hatch; set up, it is the way to the floor above. The ladder answers a pick.
    addLadder(g, open) {
        const s = this.scene, M = BABYLON.MeshBuilder, d = this.dungeon, L = g.lever, [nx, ny] = Explore.DIRS[L.dir];
        const p = d.cellCenter(L.i, L.j), at = d.wallAt(L.i, L.j, L.dir), far = (at == null ? d.c.cell / 2 : at) - 16, y0 = d.baseY(L.j, L.i);
        const H = (d.level.storeys ? d.level.storeys.height : 480) + 60;
        const glow = new BABYLON.StandardMaterial('lever-' + g.id, s);
        glow.diffuseColor = World3D.hexColor3(0x5a4030);
        glow.specularColor = new BABYLON.Color3(0.05, 0.05, 0.05);
        glow.maxSimultaneousLights = 6;
        const foot = new BABYLON.TransformNode('ladder-foot', s);
        foot.position.set(p.x + nx * (far - 40), y0 + 6, p.y + ny * (far - 40));
        foot.rotation.y = Math.atan2(nx, ny);
        const pivot = new BABYLON.TransformNode('ladder-pivot', s);
        pivot.parent = foot;
        const put = (mesh, x, y, z) => { mesh.material = glow; mesh.parent = pivot; mesh.position.set(x, y, z); mesh.metadata = { lever: g.id }; return this.register(mesh); };
        for (const x of [-30, 30]) put(M.CreateBox('ladder-rail', { width: 9, height: H, depth: 11 }, s), x, H / 2, 0);
        for (let y = 34; y < H - 10; y += 36) put(M.CreateBox('ladder-rung', { width: 62, height: 6, depth: 7 }, s), 0, y, 0);
        // aside: leant on the wall slantwise, under the vault, its foot off to one side; set up: straight under the hatch
        const pose = (k) => { pivot.position.x = -150 * (1 - k); pivot.rotation.z = 1.05 * (1 - k); pivot.rotation.x = 0.06 + 0.04 * k; };
        pose(open ? 1 : 0);
        this.mechs[g.id] = { kind: 'ladder', open, t: 1, mat: glow, y0, dur: 1.1, anim: pose };
    }

    // Hangs a lever (a button) on the wall `dir` of its cell: u — px along the wall off its middle, y — px
    // higher or lower than a hand's height (both by the level editor); local +Z looks into the wall.
    placeLever(node, L) {
        const d = this.dungeon, [lx, ly] = Explore.DIRS[L.dir], [tx, ty] = Explore.DIRS[(L.dir + 1) % 4], p = d.cellCenter(L.i, L.j), at = d.wallAt(L.i, L.j, L.dir);
        const half = at == null ? this.wayAt(L.i, L.j).w / 2 : at, [lo, hi] = d.wallSpan(L.i, L.j, L.dir), u = Math.max(lo, Math.min(hi, L.u || 0));
        node.position.set(p.x + lx * half + tx * u, (L.y || 0) + d.baseY(L.j, L.i), p.y + ly * half + ty * u);
        node.rotation.y = Math.atan2(lx, ly);
    }

    // The lever under the canvas point: its gate id or ''.
    pickLever(px, py) {
        const r = this.scene.pick(px, py, (m) => m.isPickable && m.isEnabled() && m.isVisible && !(m.metadata && m.metadata.noPick));
        return r && r.hit && r.pickedMesh && r.pickedMesh.metadata && r.pickedMesh.metadata.lever || '';
    }

    glowLever(id) {
        for (const k in this.mechs) this.mechs[k].mat.emissiveColor = k === id ? new BABYLON.Color3(0.3, 0.2, 0.08) : new BABYLON.Color3(0, 0, 0);
    }

    // Pulled: the bridge lowers, the grate rises, the lever drops, the button sinks (0.9 s).
    setLever(id, open) {
        const m = this.mechs[id];
        if (!m || m.open === open) return;
        m.open = open;
        m.t = 0;
        m.mat.emissiveColor = new BABYLON.Color3(0, 0, 0);
    }

    stepMechs(dt) {
        for (const id in this.mechs) {
            const m = this.mechs[id];
            if (m.t >= 1) continue;
            m.t = Math.min(1, m.t + dt / (m.dur || 0.9));
            const e = m.t * m.t * (3 - 2 * m.t), k = m.open ? e : 1 - e;
            if (m.plank) m.plank.rotation.x = 1.35 * (1 - k);
            if (m.anim) m.anim(k);
            if (m.slab) { m.slab.setEnabled(k < 0.5); m.rubble.setEnabled(k >= 0.5); }
            if (m.bars) m.bars.position.y = m.y0 + m.lift * k;
            if (m.wheel) m.wheel.rotation.z = 9 * k;
            if (m.leaf) {
                // the bar up and off, then the leaf swings
                if (m.bar) { m.bar.position.y = 112 + 60 * Math.min(1, k * 2.5); m.bar.setEnabled(k < 0.6); }
                m.leaf.rotation.y = m.leaf0 + m.side * 1.75 * Math.max(0, (k - 0.35) / 0.65);
            }
            if (m.kind === 'sluice' && this.dungeon.waters) Storeys3D.setWater(this.dungeon, id, k);
            if (m.handle) m.handle.rotation.x = -0.3 - 2.2 * Math.min(1, k * 2.5);
            if (m.button) m.button.position.z = m.push[0] + (m.push[1] - m.push[0]) * Math.min(1, k * 3);
        }
    }

    // --- Greybox props (PT 2026-11-20) --------------------------------------------------------
    // The art guide's dressing of each tier (Lore vizualnyy-gid-yarusov.md), tools/level-kit.mjs puts
    // it against the walls of the rooms: barrels, crates, shelves with jugs, baskets, sacks, braziers,
    // bones, cages, benches, lecterns, buckets, wrecked boats, candles, desks, books, scales, the wax
    // cauldron, candlesticks, the block. Built in the prop's own frame (x along the wall, +z into it),
    // then merged per material: a few draw calls for the whole level. They only stand there.
    addLevelProps(list) {
        this.buildProps(list);
    }

    // A list of props (the level's, or a part of it: the level editor). opts.separate — every prop stays
    // its own root with its meshes (the one being dragged), else they are merged per material; opts.bare —
    // separate and not in the world's lists (to test a ray against its triangles, then dispose). Returns
    // { meshes, roots, boxes }: the merged meshes, the separate roots, the world box of each prop
    // ({ p, min, max }) by which the editor picks them.
    buildProps(list, opts) {
        const o = opts || {}, out = { meshes: [], roots: [], boxes: [] };
        if (!list || !list.length) return out;
        const s = this.scene, M = BABYLON.MeshBuilder, cell = this.dungeon.c.cell, P = Math.PI;
        const mat = (name, hex, spec, glow) => {
            const key = 'prop-' + name;
            this.propMats = this.propMats || {};
            if (this.propMats[key]) return this.propMats[key];
            const m = new BABYLON.StandardMaterial(key, s);
            m.diffuseColor = World3D.hexColor3(hex);
            m.specularColor = new BABYLON.Color3(spec, spec, spec);
            if (glow) m.emissiveColor = World3D.hexColor3(glow);
            m.maxSimultaneousLights = 6;
            return (this.propMats[key] = m);
        };
        // the materials of the tier 1 kit too (Props3D.js, 2026-11-21): one set per level
        const mt = this.propKitMats = this.propKitMats || Props3D.mats(s, { wood: this.mats.wood, dark: this.mats.darkWood, darkWood: this.mats.darkWood,
            iron: this.mats.iron, canvas: this.mats.canvas, ember: this.mats.ember });
        void mat;
        /** @type {Map<BABYLON.Material, BABYLON.Mesh[]>} */
        const byMat = new Map();
        const roots = [];
        let root = null;
        const add = (mesh, m, x, y, z, rx, ry, rz) => {
            mesh.material = m;
            mesh.parent = root;
            mesh.position.set(x, y, z);
            mesh.rotation.set(rx || 0, ry || 0, rz || 0);
            if (!byMat.has(m)) byMat.set(m, []);
            byMat.get(m).push(mesh);
            return mesh;
        };
        const box = (w, h, d, x, y, z, m, rx, ry, rz) => add(M.CreateBox('prop', { width: w, height: h, depth: d }, s), m, x, y, z, rx, ry, rz);
        const cyl = (top, bot, h, x, y, z, m, rx, rz) => add(M.CreateCylinder('prop', { height: h, diameterTop: top, diameterBottom: bot, tessellation: 12 }, s), m, x, y, z, rx, 0, rz);
        const ball = (d, x, y, z, m, sy) => { const b = add(M.CreateSphere('prop', { diameter: d, segments: 6 }, s), m, x, y, z); b.scaling.y = sy || 1; return b; };
        // a burning wick: its flame stands apart from the merged props; where a prop is its own root, a ball of light
        const wicks = [], wick = (x, y, z, d) => { if (o.separate || o.bare) ball(d, x, y + d * 0.8, z, mt.ember, 2); else wicks.push({ root, at: new BABYLON.Vector3(x, y, z) }); };
        const torus = (d, t, x, y, z, m, rx, rz) => add(M.CreateTorus('prop', { diameter: d, thickness: t, tessellation: 12 }, s), m, x, y, z, rx, 0, rz);
        const hoops = (d, ys) => { for (const y of ys) cyl(d + 3, d + 3, 5, 0, y, 0, mt.iron); };
        const T = {
            barrel: () => { cyl(54, 58, 88, 0, 44, 0, mt.wood); hoops(58, [14, 74]); },
            barrel_small: () => { cyl(40, 42, 62, 0, 31, 0, mt.wood); hoops(42, [10, 52]); },
            barrel_broken: () => { cyl(58, 58, 34, 0, 17, 0, mt.wood); hoops(58, [12]); for (let k = 0; k < 4; k++) box(10, 4, 72, -44 + k * 28, 2, -46 - (k % 2) * 14, mt.wood, 0, 0.5 - k * 0.35, 0); },
            crate: () => { box(70, 62, 64, 0, 31, 0, mt.wood); for (const y of [8, 54]) box(72, 8, 66, 0, y, 0, mt.dark); },
            crate_broken: () => { box(70, 28, 64, 0, 14, 0, mt.wood); box(72, 6, 66, 0, 26, 0, mt.dark); box(70, 4, 12, -24, 2, -56, mt.wood, 0, 0.5, 0); box(12, 4, 60, 46, 2, -36, mt.wood, 0, -0.3, 0); },
            shelf: () => {
                for (const x of [-80, 80]) box(8, 200, 40, x, 100, 60, mt.dark);
                for (const y of [20, 80, 140, 196]) box(168, 6, 40, 0, y, 60, mt.wood);
                cyl(18, 24, 30, -44, 98, 60, mt.clay); cyl(14, 20, 24, 8, 95, 58, mt.clay); cyl(22, 22, 26, 50, 36, 60, mt.clay); cyl(16, 16, 22, -52, 154, 62, mt.clay); ball(20, 30, 154, 60, mt.clay);
            },
            jugs: () => { cyl(26, 36, 48, 0, 24, 20, mt.clay); cyl(18, 26, 34, 32, 17, 4, mt.clay); cyl(14, 20, 26, -28, 13, 10, mt.clay); },
            basket: () => { cyl(56, 42, 40, 0, 20, 10, mt.straw); cyl(58, 58, 4, 0, 40, 10, mt.dark); },
            sack: () => { ball(62, 0, 24, 14, mt.canvas, 0.72); ball(46, 42, 18, 0, mt.canvas, 0.7); },
            table: () => { box(150, 8, 80, 0, 76, 40, mt.wood); for (const [x, z] of [[-66, 8], [66, 8], [-66, 72], [66, 72]]) box(8, 72, 8, x, 36, z, mt.dark); cyl(10, 12, 12, 30, 86, 30, mt.clay); },
            mug: () => { cyl(36, 36, 6, 0, 46, 10, mt.wood); for (const a of [0, 2.1, 4.2]) box(5, 44, 5, Math.cos(a) * 12, 22, 10 + Math.sin(a) * 12, mt.dark); cyl(10, 12, 12, 0, 55, 10, mt.clay); },
            brazier: () => { cyl(8, 8, 72, 0, 36, 0, mt.iron); for (const a of [0, 2.1, 4.2]) box(5, 6, 40, Math.cos(a) * 16, 3, Math.sin(a) * 16, mt.iron, 0, -a, 0); cyl(62, 30, 22, 0, 82, 0, mt.iron); cyl(48, 48, 6, 0, 92, 0, mt.ember); },
            bones: () => { ball(22, 0, 10, 20, mt.bone, 0.9); for (let k = 0; k < 6; k++) box(6, 6, 40 + k * 4, -30 + k * 12, 3 + (k % 2) * 4, 10 + (k % 3) * 10, mt.bone, 0, k * 0.9, 0); ball(18, 34, 8, 30, mt.bone, 0.9); },
            cage: () => {
                for (const x of [-56, 56]) for (const z of [-20, 92]) box(7, 176, 7, x, 88, z, mt.iron);
                for (const y of [4, 174]) { box(120, 6, 6, 0, y, -20, mt.iron); box(120, 6, 6, 0, y, 92, mt.iron); box(6, 6, 118, -56, y, 36, mt.iron); box(6, 6, 118, 56, y, 36, mt.iron); }
                for (let k = 1; k < 6; k++) box(4, 170, 4, -56 + k * 18.7, 88, -20, mt.iron);
            },
            bench: () => { box(210, 8, 42, 0, 46, 50, mt.wood); for (const x of [-84, 84]) box(8, 42, 36, x, 21, 50, mt.dark); },
            lectern: () => { box(10, 110, 10, 0, 55, 20, mt.dark); box(40, 6, 40, 0, 3, 20, mt.dark); box(60, 6, 44, 0, 116, 20, mt.wood, -0.45, 0, 0); box(44, 3, 32, 0, 120, 18, mt.paper, -0.45, 0, 0); },
            bucket: () => { cyl(36, 30, 36, 0, 18, 10, mt.wood); cyl(37, 37, 4, 0, 30, 10, mt.iron); },
            planks: () => { box(160, 6, 22, 0, 3, 20, mt.wood, 0, 0.2, 0); box(140, 6, 20, 10, 8, 40, mt.wood, 0, -0.3, 0.05); box(120, 6, 18, -20, 3, 0, mt.dark, 0, 0.6, 0); },
            candles: () => { for (let k = 0; k < 5; k++) { const h = 14 + (k * 7) % 20, x = -24 + k * 12, z = 20 + (k % 2) * 12; cyl(6, 6, h, x, h / 2, z, mt.wax); wick(x, h, z, 4); } },
            bowl: () => { cyl(52, 30, 14, 0, 7, 20, mt.clay); cyl(44, 44, 2, 0, 13, 20, mt.dark); },
            boat: () => { box(230, 26, 90, 0, 13, 40, mt.dark, 0, 0, 0.22); box(200, 4, 66, 0, 22, 40, mt.wood, 0, 0, 0.22); box(10, 4, 120, 60, 2, -30, mt.wood, 0, 0.4, 0); },
            rope: () => { for (let k = 0; k < 3; k++) add(M.CreateTorus('prop', { diameter: 46 - k * 6, thickness: 9, tessellation: 12 }, s), mt.straw, 0, 5 + k * 8, 20); },
            desk: () => { box(140, 8, 72, 0, 82, 44, mt.dark); for (const x of [-64, 64]) box(8, 78, 64, x, 39, 44, mt.dark); box(32, 1, 24, -24, 86.5, 36, mt.paper, 0, 0.2, 0); cyl(9, 9, 10, 34, 91, 50, mt.iron); box(2, 2, 26, 36, 98, 48, mt.paper, 0.5, 0, 0); },
            books: () => { let y = 0; for (let k = 0; k < 6; k++) { const hh = 8 + (k % 3) * 2; box(34 - k, hh, 26 - (k % 2) * 3, (k % 2) * 4, y + hh / 2, 20, k % 2 ? mt.cloth : mt.green, 0, k * 0.15, 0); y += hh; } box(30, 9, 24, 40, 4.5, 30, mt.cloth, 0, 0.6, 0); },
            paper: () => { for (let k = 0; k < 6; k++) box(30, 1, 22, -40 + k * 16, 0.6 + k * 0.3, (k % 3) * 14, mt.paper, 0, k * 0.7, 0); },
            scales: () => { cyl(40, 50, 10, 0, 5, 20, mt.dark); box(10, 120, 10, 0, 64, 20, mt.iron); box(110, 5, 6, 0, 124, 20, mt.iron); for (const x of [-50, 50]) { box(2, 30, 2, x, 108, 20, mt.iron); cyl(32, 32, 3, x, 92, 20, mt.iron); } },
            wax: () => { cyl(72, 60, 50, 0, 25, 20, mt.iron); cyl(64, 64, 4, 0, 49, 20, mt.wax); for (const a of [0, 2.1, 4.2]) box(16, 16, 16, Math.cos(a) * 26, 8, 20 + Math.sin(a) * 26, mt.ember); },
            stool: () => { cyl(36, 36, 6, 0, 46, 10, mt.wood); for (const a of [0, 2.1, 4.2]) box(5, 44, 5, Math.cos(a) * 12, 22, 10 + Math.sin(a) * 12, mt.dark); },
            candlestick: () => { cyl(36, 40, 8, 0, 4, 0, mt.iron); cyl(8, 8, 180, 0, 94, 0, mt.iron); cyl(22, 10, 10, 0, 188, 0, mt.iron); cyl(7, 7, 22, 0, 204, 0, mt.wax); wick(0, 215, 0, 5); },
            block: () => { cyl(72, 76, 62, 0, 31, 10, mt.dark); box(70, 8, 6, 0, 62, 10, mt.iron); box(26, 4, 30, 50, 2, -20, mt.wood, 0, 0.4, 0); },
            urn: () => { cyl(30, 44, 60, 0, 30, 20, mt.clay); cyl(24, 30, 14, 0, 67, 20, mt.clay); }
        };
        Object.assign(T, Props3D.kit({ box, cyl, ball, torus, mt }), HouseWays3D.kit({ box, cyl, ball, torus, mt }));
        // 2026-11-25 the holes a way up into a house breaks in the vault: no board ceiling and no beam in them
        const holes = HouseWays3D.holesOf(this.dungeon.level.props, cell);
        for (const p of list) {
            const build = T[p.t], model = p.t === 'model';
            if (!build && !model) continue;
            const c = this.dungeon.cellCenter(p.i, p.j), [wx, wy] = Explore.DIRS[p.r || 0];
            root = new BABYLON.TransformNode('prop-' + p.t, s);
            // what hangs from the vault keeps to the room's vault, not to a platform under it (relief)
            const hung = ['beam', 'timber_arch', 'boards', 'post', 'skyhole', 'vines', 'lantern_hang', 'roots'].includes(p.t);
            const y = hung ? c.h - this.dungeon.riseAt(p.i, p.j) + this.dungeon.ceilRise(p.i, p.j) : c.h;
            // 2026-12-02 the channel by a collector's wall: what was laid by that wall stands on its bed, in the water
            const x = c.x + (p.dx || 0) * cell, z = c.y + (p.dy || 0) * cell;
            const sunk = !hung && !Arch3D.ON_WALL.includes(p.t) && this.dungeon.inChannel(p.i, p.j, x, z, 0) ? this.dungeon.c.channelDepth - 2 : 0;
            root.position.set(x, (p.y || 0) + y - sunk, z);
            root.rotation.y = Math.atan2(wx, wy) + (p.a || 0) * P / 180;          // local +Z toward the wall
            if (p.s) root.scaling.setAll(p.s);
            if (model) { this.addModelProp(p, root, out); continue; }
            if (p.t === 'beam' || p.t === 'timber_arch') { if (this.crossesHole(p, holes, cell)) { root.dispose(); continue; } }
            roots.push(root);
            if (p.t === 'boards' && holes.length) this.boardsAround(p, holes, cell, box, mt);
            else if (p.t === 'rib') build(this.ribOverChannel(p, root.rotation.y));
            else build(p);
            root.computeWorldMatrix(true);
            if (o.boxes) out.boxes.push(this.propBox(p, root));
        }
        if (o.separate || o.bare) {
            for (const r of roots) for (const m of r.getChildMeshes()) out.meshes.push(o.bare ? m : this.register(m));
            out.roots.push(...roots);
            return out;
        }
        for (const q of wicks) out.meshes.push(this.dungeon.candleFlame(BABYLON.Vector3.TransformCoordinates(q.at, q.root.getWorldMatrix())));
        for (const [m, meshes] of byMat) {
            for (const merged of Cull3D.merge(meshes, cell)) {       // by blocks: what is behind the walls is not drawn
                merged.name = 'props-' + m.name;
                merged.material = m;
                out.meshes.push(this.register(merged));
            }
        }
        for (const r of roots) r.dispose();
        return out;
    }

    // A collector's rib over a channel by one of its walls: that pilaster's foot goes down to the channel's bed
    // (yaw: the prop's turn, its local x across the tunnel).
    ribOverChannel(p, yaw) {
        const d = this.dungeon, w = d.level.channel && d.level.channel[p.i + ',' + p.j];
        if (!w || w.side == null) return p;
        const [sx, sz] = Explore.DIRS[w.side], k = Math.cos(yaw) * sx - Math.sin(yaw) * sz;
        if (Math.abs(k) < 0.5) return p;
        return Object.assign({}, p, { sink: d.c.channelDepth, sinkSide: k > 0 ? 1 : -1 });
    }

    // A beam or an arch across the room runs through a hole in the vault: it is left out.
    crossesHole(p, holes, cell) {
        if (!holes.length) return false;
        const b = HouseWays3D.toMap(p, [-(p.l || 760) / 2, -20, (p.l || 760) / 2, 20], cell);
        return holes.some(h => b[0] < h[2] && b[2] > h[0] && b[1] < h[3] && b[3] > h[1]);
    }

    // The board ceiling of a low cellar, in strips along its planks, with the holes over the stairs left
    // out (the prop's own frame: its x across the planks, z along them).
    boardsAround(p, holes, cell, box, mt) {
        const w = p.w || 780, l = p.l || 780, h = p.h || 360, [wx, wy] = Explore.DIRS[p.r || 0], th = Math.atan2(wx, wy), c = Math.cos(th), sn = Math.sin(th);
        const ox = (p.i + 0.5 + (p.dx || 0)) * cell, oy = (p.j + 0.5 + (p.dy || 0)) * cell;
        const local = holes.map(([x0, y0, x1, y1]) => {
            const xs = [], zs = [];
            for (const [x, y] of [[x0, y0], [x1, y0], [x0, y1], [x1, y1]]) { const dx = x - ox, dz = y - oy; xs.push(dx * c - dz * sn); zs.push(dx * sn + dz * c); }
            return [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)];
        }).filter(r => r[0] < w / 2 && r[2] > -w / 2 && r[1] < l / 2 && r[3] > -l / 2);
        // strips of planks 34 wide along z; each strip's z is cut where a hole crosses it
        for (let z = -l / 2; z < l / 2; z += 34) {
            const zc = z + 17;
            let cuts = [[-w / 2, w / 2]];
            for (const r of local) if (zc > r[1] - 2 && zc < r[3] + 2) cuts = cuts.flatMap(([a, b]) => (r[0] >= b || r[2] <= a ? [[a, b]] : [[a, Math.max(a, r[0])], [Math.min(b, r[2]), b]]).filter(([x, y]) => y - x > 4));
            for (const [a, b] of cuts) { box(b - a, 4, 33, (a + b) / 2, h - 4, zc, mt.wood); box(b - a, 2, 3, (a + b) / 2, h - 7, z + 1, mt.darkWood); }
        }
    }

    // The world box of a built prop (the editor's picking): { p, min, max }.
    propBox(p, root) {
        const min = new BABYLON.Vector3(Infinity, Infinity, Infinity), max = new BABYLON.Vector3(-Infinity, -Infinity, -Infinity);
        for (const m of root.getChildMeshes()) {
            m.computeWorldMatrix(true);
            const b = m.getBoundingInfo().boundingBox;
            min.minimizeInPlace(b.minimumWorld);
            max.maximizeInPlace(b.maximumWorld);
        }
        return { p, min, max };
    }

    // A prop that is a model of assets (kind 'model', src — its path): loaded apart, never merged.
    addModelProp(p, root, out) {
        Model3D.load((this.assetBase || '') + p.src, this.scene).then((model) => {
            if (root.isDisposed()) return;
            const mesh = Model3D.build(model, this.scene, { name: 'prop-model' });
            mesh.parent = root;
            World3D.addObject(this.view, mesh, 'prop', { castShadow: false, ink: false, outline: false });
            this.meshes.push(mesh);
            out.meshes.push(mesh);
            if (out.onModel) out.onModel(p, root);
        }).catch((e) => console.warn('Arch3D: модель не загрузилась', p.src, e));
        out.roots.push(root);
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
        root.position.set(p.x + (l.dx || 0) * cell, p.h, p.y + (l.dy || 0) * cell);
        root.rotation.y = Arch3D.lootYaw(l);     // the front (local −Z) looks toward `facing`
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
        } else if (l.look === 'box') {
            // PT 2026-11-20 a loot crate (ITEM_DB.containers 'crate'): slats, a lid on a hinge at the back
            part(M.CreateBox('box', { width: 70, height: 58, depth: 62 }, s), wood, 0, 29, 0);
            for (const y of [8, 50]) part(M.CreateBox('box-slat', { width: 72, height: 8, depth: 64 }, s), iron, 0, y, 0);
            lid = new BABYLON.TransformNode('box-hinge', s);
            lid.parent = root;
            lid.position.set(0, 58, 31);
            part(M.CreateBox('box-lid', { width: 74, height: 7, depth: 64 }, s), wood, 0, 3.5, -32, lid);
        } else if (l.look === 'barrel') {
            part(M.CreateCylinder('barrel', { height: 84, diameterTop: 54, diameterBottom: 58, tessellation: 14 }, s), wood, 0, 42, 0);
            for (const y of [14, 70]) part(M.CreateCylinder('barrel-hoop', { height: 5, diameter: 61, tessellation: 14 }, s), iron, 0, y, 0);
            lid = new BABYLON.TransformNode('barrel-hinge', s);
            lid.parent = root;
            lid.position.set(0, 84, 27);
            part(M.CreateCylinder('barrel-lid', { height: 5, diameter: 52, tessellation: 14 }, s), wood, 0, 2.5, -27, lid);
        } else if (l.look === 'plate') {
            // a slab that weighs (Devices.js): a frame in the floor, the slab a little out of it, a chain to the grate
            iron.diffuseColor = World3D.hexColor3(0x6a6258);
            part(M.CreateBox('plate-frame', { width: 150, height: 4, depth: 150 }, s), iron, 0, 2, 0);
            const stone = own(this.mats.iron);
            stone.diffuseColor = World3D.hexColor3(0x8d8578);
            mats.push(stone);
            part(M.CreateBox('plate-slab', { width: 126, height: 16, depth: 126 }, s), stone, 0, 8, 0);
            for (const x of [-71, 71]) for (const z of [-71, 71]) part(M.CreateCylinder('plate-bolt', { height: 8, diameter: 14, tessellation: 8 }, s), iron, x, 5, z);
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

    // The yaw of a chest: its facing and the degrees turned by hand (a, the level editor).
    static lootYaw(l) {
        return -(l.facing || 0) * Math.PI / 2 + (l.a || 0) * Math.PI / 180;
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

    // A mimic shows itself: teeth along the mouth of the chest and its lid (list 20), the lid a hand open.
    mimic(id) {
        const x = this.loot[id], s = this.scene;
        if (!x || !x.lid || x.teeth) return;
        x.teeth = true;
        const bone = new BABYLON.StandardMaterial('mimic-tooth', s);
        bone.diffuseColor = World3D.hexColor3(0xcbbf9a);
        bone.specularColor = new BABYLON.Color3(0.2, 0.2, 0.2);
        const tooth = (parent, px, y, z, down) => {
            const m = BABYLON.MeshBuilder.CreateCylinder('mimic-tooth', { height: 17, diameterTop: 0, diameterBottom: 9, tessellation: 6 }, s);
            m.material = bone;
            m.parent = parent;
            m.position.set(px, y, z);
            if (down) m.rotation.x = Math.PI;
            m.metadata = { loot: id };
            World3D.addObject(this.view, m, 'prop', { castShadow: false, ink: false, outline: false });
        };
        for (let k = 0; k < 7; k++) {
            tooth(x.root, -39 + k * 13, 59, -27, false);
            if (k < 6) tooth(x.lid, -32 + k * 13, -8, -58, true);
        }
        if (!x.opened) x.lid.rotation.x = ARCH_LID_OPEN * 0.25;
    }

    // An emptied crate or sack is carried off.
    hideLoot(id) {
        const x = this.loot[id];
        if (!x || x.gone) return;
        x.gone = true;
        if (x.fig) {        // a searched body still lies there, but a click goes through it to what lies behind
            x.fig.hot = false;
            for (const m of x.fig.root.getChildMeshes()) m.isPickable = false;
            return;
        }
        if (x.look === 'box' || x.look === 'barrel') { for (const m of x.mats) m.emissiveColor = new BABYLON.Color3(0, 0, 0); return; }   // it stays, lid open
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
        this.stepMechs(dt);
        this.stepFires(dt);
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

    // 2026-11-28 a grate over a stairs' pit (the tier I drain, shut until its lair is beaten); on false lifts it.
    barStairs(r, on) {
        this.stairBars = this.stairBars || {};
        const had = this.stairBars[r.id];
        if (!on) { if (had) { for (const m of had) m.dispose(); delete this.stairBars[r.id]; } return; }
        if (had) return;
        const s = this.scene, M = BABYLON.MeshBuilder, { x: cx, y: cy } = this.stairsAt(r), y0 = this.dungeon.baseY(r.j, r.i);
        const list = this.stairBars[r.id] = [];
        for (let k = -3; k <= 3; k++) for (const across of [false, true]) {
            const bar = M.CreateCylinder('stairs-bar', { height: 250, diameter: 12, tessellation: 6 }, s);
            bar.material = this.mats.iron;
            bar.rotation.set(across ? 0 : Math.PI / 2, 0, across ? Math.PI / 2 : 0);
            bar.position.set(cx + (across ? 0 : k * 32), y0 + (across ? 28 : 21), cy + (across ? k * 32 : 0));   // above the rim (16)
            list.push(this.register(bar));
        }
    }

    // The middle of the way down of a stairs room: its hatch's cell (2026-12-02, the pit under the pool: room.hatch,
    // from the room's corner), else the room's middle.
    /** @returns {{ x: number, y: number }} */
    stairsAt(r) {
        const cell = this.dungeon.c.cell, at = this.dungeon.cellCenter(r.i, r.j);
        if (r.hatch) { const h = this.dungeon.cellCenter(r.i + r.hatch[0], r.j + r.hatch[1]); return { x: h.x, y: h.y }; }
        return { x: (r.i + r.w / 2) * cell, y: at.y + (r.h - 1) / 2 * cell };
    }

    register(m) {
        World3D.addObject(this.view, m, 'prop', { castShadow: false, ink: false, outline: false });
        this.meshes.push(m);
        return m;
    }

    // Greybox props by room kind: the campfire, the stairs (the loot is the level's own list).
    addProps(r) {
        const s = this.scene, M = BABYLON.MeshBuilder, cell = this.dungeon.c.cell;
        const at = this.dungeon.cellCenter(r.i, r.j), cx = (r.i + r.w / 2) * cell, cy = at.y + (r.h - 1) / 2 * cell, y0 = this.dungeon.baseY(r.j, r.i);
        const list = this.roomProps[r.id] = [];
        const put = (mesh, material, x, y, z) => { mesh.material = material; mesh.position.set(x, y + y0, z); list.push(mesh); return this.register(mesh); };
        const kinds = [r.kind].concat(r.extra ? [r.extra] : []);
        if (kinds.includes('rest') && !this.dungeon.level.fires) {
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
            const h = this.stairsAt(r);
            put(M.CreateGround('stairs-pit', { width: 220, height: 220 }, s), this.mats.pit, h.x, 1, h.y);
            for (const [u, v, w, d] of [[0, -118, 256, 16], [0, 118, 256, 16], [-118, 0, 16, 220], [118, 0, 16, 220]]) {
                put(M.CreateBox('stairs-rim', { width: w, height: 16, depth: d }, s), this.dungeon.wallMat, h.x + u, 8, h.y + v);
            }
        }
    }
}
