// Arch3D.js — the exploration dressing of a level (M03), view only: a stone wall with a doorway
// on every arch of Explore.build, a wooden door where the rules put one, omen plaques over the
// doorway on both faces (from the corridor — this room, from the room — the room behind the
// corridor), the omen glyph painted on the door at eye height, and greybox room props (campfire,
// chest, contract crate, sack, stairs). Plaques are self-lit: omens are true and always readable.
// M04/M13 «Шов Хранилища»: a seam arch gets a brass strip in the stone and the PAIR's emblem on
// both faces (both seams of a pair carry the same sign), a stone slab that slides in the doorway
// when the pair switches, and dust from under the vault while the countdown runs.
// Geometry per arch is in its own frame: n — from the room into the corridor, t — along the wall
// (map px; Babylon x = map x, z = map y, y — up).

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
        /** @type {Record<string, BABYLON.Mesh[]>} props by room (loot taken — they change) */
        this.roomProps = {};
        /** @type {Record<string, { hinge: BABYLON.TransformNode, slab: BABYLON.Mesh, t: number, open: boolean, t0: number, glyph: BABYLON.Mesh }>} */
        this.doors = {};
        /** @type {BABYLON.Mesh[]} */
        this.meshes = [];
        /** @type {Record<string, { slab: BABYLON.Mesh, open: boolean, t: number, from: number, to: number, dust: BABYLON.ParticleSystem[] }>} */
        this.seams = {};
        this.mats.brass = mat('seam-brass', 0xb08a46, 0.6);
        this.T = 26;            // wall thickness
        this.OW = 240;          // doorway width (PT-07: passages not cramped)
        this.OH = 270;          // doorway height under a 4.5 m vault
        this.buildWalls();
        for (const a of world.arches) {
            this.addPlaque(a, false);
            this.addPlaque(a, true);
            if (a.door) this.addDoor(a);
        }
        for (const id of Object.keys(world.rooms)) this.addProps(world.rooms[id]);
    }

    // The arch frame: n, t, the boundary center c (map px).
    frame(a) {
        const [nx, ny] = Explore.DIRS[a.dir], cell = this.dungeon.c.cell;
        const p = this.dungeon.cellCenter(a.i, a.j);
        return { nx, ny, tx: -ny, ty: nx, cx: p.x + nx * cell / 2, cy: p.y + ny * cell / 2 };
    }

    // A box in an arch frame: u — along t, v — along n (px from the boundary center), y — center height.
    boxAt(f, name, w, h, d, u, v, y) {
        const b = BABYLON.MeshBuilder.CreateBox(name, { width: w, height: h, depth: d }, this.scene);
        b.position.set(f.cx + f.tx * u + f.nx * v, y, f.cy + f.ty * u + f.ny * v);
        b.rotation.y = -Math.atan2(f.ty, f.tx);    // local +X along t (the kit: rotation.y = −heading)
        return b;
    }

    // Stone around every doorway, merged into one mesh with the dungeon's wall material.
    buildWalls() {
        const cell = this.dungeon.c.cell, ceil = this.dungeon.c.ceiling, T = this.T, OW = this.OW, OH = this.OH;
        const side = (cell - OW) / 2, parts = [];
        for (const a of this.world.arches) {
            const f = this.frame(a);
            parts.push(this.boxAt(f, 'arch-stone', side, ceil, T, -(OW / 2 + side / 2), 0, ceil / 2));
            parts.push(this.boxAt(f, 'arch-stone', side, ceil, T, OW / 2 + side / 2, 0, ceil / 2));
            parts.push(this.boxAt(f, 'arch-stone', OW, ceil - OH, T, 0, 0, OH + (ceil - OH) / 2));
            // a wooden lintel under the plaques, on both faces
            parts.push(this.boxAt(f, 'arch-lintel', OW + 40, 12, T + 8, 0, 0, OH + 6));
        }
        if (!parts.length) return;
        const stone = BABYLON.Mesh.MergeMeshes(parts.filter(p => p.name === 'arch-stone'), true, true);
        const lintel = BABYLON.Mesh.MergeMeshes(parts.filter(p => p.name === 'arch-lintel'), true, true);
        stone.material = this.dungeon.wallMat;
        lintel.material = this.mats.darkWood;
        for (const m of [stone, lintel]) this.register(m);
    }

    // An omen plaque: inner (fromRoom) — on the room face, names the far room; outer — the corridor
    // face, names this room. Text right is the viewer's right.
    addPlaque(a, fromRoom) {
        const f = this.frame(a), side = fromRoom ? -1 : 1;
        const kinds = Explore.omenFace(this.world, a, fromRoom);
        const text = kinds.map(k => EXPLORE_OMENS[k].glyph + ' ' + EXPLORE_OMENS[k].name).join('  ·  ');
        const tex = Arch3D.textTexture(this.scene, text, 512, 144, '#e0a35a', '#1c1612', true);
        const m = new BABYLON.StandardMaterial('omen-plaque', this.scene);
        m.disableLighting = true;
        m.emissiveTexture = tex;
        m.emissiveColor = new BABYLON.Color3(0, 0, 0);
        m.diffuseColor = new BABYLON.Color3(0, 0, 0);
        const plane = BABYLON.MeshBuilder.CreatePlane('omen-plaque', { width: 150, height: 42 }, this.scene);
        plane.material = m;
        const v = side * (this.T / 2 + 5);
        plane.position.set(f.cx + f.nx * v, this.OH + 34, f.cy + f.ny * v);
        // the plane's front looks along −Z: turn it so it faces out of its side of the wall
        plane.rotation.y = -Math.atan2(f.ny * side, f.nx * side) - Math.PI / 2;
        plane.isPickable = false;
        this.meshes.push(plane);
    }

    addDoor(a) {
        const f = this.frame(a), OW = this.OW, OH = this.OH, s = this.scene;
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
        // the omen glyph on the corridor face, at eye height: read it before opening
        const glyph = Explore.omenFace(this.world, a, false).map(k => EXPLORE_OMENS[k].glyph).join(' ');
        const gm = new BABYLON.StandardMaterial('door-glyph', s);
        gm.disableLighting = true;
        gm.emissiveTexture = Arch3D.textTexture(s, glyph, 256, 128, '#c98a45', '');
        gm.opacityTexture = gm.emissiveTexture;
        gm.diffuseColor = new BABYLON.Color3(0, 0, 0);
        const g = BABYLON.MeshBuilder.CreatePlane('door-glyph', { width: 90, height: 45 }, s);
        g.material = gm;
        g.parent = hinge;
        g.position.set(W / 2 + 3, 150, -6);    // local −Z is the corridor side of the door
        g.isPickable = false;
        this.register(door);
        this.doors[a.id] = { hinge, slab: door, t: 0, open: false, t0, glyph: g };
    }

    // The seams of the pair: brass strip, emblem on both faces, a slab (down — sealed), dust.
    addSeams(gates, state) {
        const s = this.scene, OW = this.OW, OH = this.OH, T = this.T, ceil = this.dungeon.c.ceiling;
        const emblem = Arch3D.emblemTexture(s);
        for (const g of gates) {
            const a = this.world.arches.find(x => (x.i === g.i && x.j === g.j && x.ci === g.ni && x.cj === g.nj) ||
                (x.i === g.ni && x.j === g.nj && x.ci === g.i && x.cj === g.j));
            if (!a) continue;
            const f = this.frame(a);
            for (const side of [-1, 1]) {
                const strip = this.boxAt(f, 'seam-strip', 8, ceil, 4, OW / 2 + 22, side * (T / 2 + 1), ceil / 2);
                strip.material = this.mats.brass;
                this.register(strip);
                const em = new BABYLON.StandardMaterial('seam-emblem', s);
                em.disableLighting = true;
                em.emissiveTexture = emblem;
                em.opacityTexture = emblem;
                em.diffuseColor = new BABYLON.Color3(0, 0, 0);
                const plane = BABYLON.MeshBuilder.CreatePlane('seam-emblem', { width: 56, height: 56 }, s);
                plane.material = em;
                const u = -(OW / 2 + 55), v = side * (T / 2 + 3);
                plane.position.set(f.cx + f.tx * u + f.nx * v, 160, f.cy + f.ty * u + f.ny * v);
                plane.rotation.y = -Math.atan2(f.ny * side, f.nx * side) - Math.PI / 2;
                plane.isPickable = false;
                this.meshes.push(plane);
            }
            const open = !!state[g.id];
            const down = OH / 2, up = OH / 2 + OH + 20;
            const slab = this.boxAt(f, 'seam-slab', OW + 4, OH, T - 8, 0, 0, open ? up : down);
            slab.material = this.dungeon.wallMat;
            this.register(slab);
            const dust = [-1, 1].map(side => this.dustAt(f, side));
            this.seams[g.id] = { slab, open, t: 1, from: open ? up : down, to: open ? up : down, dust };
        }
    }

    // Dust from under the vault on one face of a seam arch (off until the countdown).
    dustAt(f, side) {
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
        const v = side * (this.T / 2 + 30), h = this.OH + 40;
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

    // 0 — no dust, 1 — the switch is one action away.
    setDust(level) {
        for (const id in this.seams) for (const ps of this.seams[id].dust) ps.emitRate = level > 0 ? 40 + 160 * level : 0;
    }

    // The pair switches: slabs slide (0.8 s), a burst of dust.
    setSeam(id, open) {
        const sm = this.seams[id];
        if (!sm || sm.open === open) return;
        const OH = this.OH;
        sm.open = open;
        sm.from = sm.slab.position.y;
        sm.to = open ? OH / 2 + OH + 20 : OH / 2;
        sm.t = 0;
        for (const ps of sm.dust) ps.manualEmitCount = 160;
    }

    // Swing a door into the room (0.35 s).
    open(archId) {
        const d = this.doors[archId];
        if (d) d.open = true;
    }

    // Is a door mesh under the canvas point? Returns its arch id or ''.
    pickDoor(px, py) {
        const r = this.scene.pick(px, py, (m) => !!(m.metadata && m.metadata.archDoor));
        return r && r.hit && r.pickedMesh ? r.pickedMesh.metadata.archDoor : '';
    }

    update(dt) {
        for (const id in this.seams) {
            const sm = this.seams[id];
            if (sm.t >= 1) continue;
            sm.t = Math.min(1, sm.t + dt / 0.8);
            const e = sm.t * sm.t * (3 - 2 * sm.t);
            sm.slab.position.y = sm.from + (sm.to - sm.from) * e;
        }
        for (const id in this.doors) {
            const d = this.doors[id];
            if (!d.open || d.t >= 1) continue;
            d.t = Math.min(1, d.t + dt / 0.35);
            const e = 1 - (1 - d.t) * (1 - d.t);
            d.hinge.rotation.y = d.t0 - e * (100 * Math.PI / 180);
        }
    }

    register(m) {
        World3D.addObject(this.view, m, 'prop', { castShadow: false, ink: false, outline: false });
        this.meshes.push(m);
        return m;
    }

    // Greybox props by room kind: what the omen promised is in the room.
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
        if (r.kind === 'stash') {
            put(M.CreateBox('chest', { width: 80, height: 46, depth: 52 }, s), this.mats.wood, cx, 23, cy - 90);
            put(M.CreateBox('chest-lid', { width: 84, height: 12, depth: 56 }, s), this.mats.iron, cx, 52, cy - 90);
        }
        if (r.extra === 'stash') {
            const sack = put(M.CreateSphere('sack', { diameter: 70, segments: 10 }, s), this.mats.canvas, cx + 110, 30, cy - 110);
            sack.scaling.y = 0.8;
        }
        if (r.extra === 'contract') {
            const x = cx + 230, z = cy - 230;
            put(M.CreateBox('contract-crate', { size: 70 }, s), this.mats.wood, x, 35, z);
            const wax = put(M.CreateCylinder('contract-seal', { height: 4, diameter: 26, tessellation: 16 }, s), this.mats.seal, x, 35, z + 37);
            wax.rotation.x = Math.PI / 2;
        }
        if (r.kind === 'stairs') {
            put(M.CreateGround('stairs-pit', { width: 220, height: 220 }, s), this.mats.pit, cx, 1, cy);
            for (const [u, v, w, d] of [[0, -118, 256, 16], [0, 118, 256, 16], [-118, 0, 16, 220], [118, 0, 16, 220]]) {
                put(M.CreateBox('stairs-rim', { width: w, height: 16, depth: d }, s), this.dungeon.wallMat, cx + u, 8, cy + v);
            }
        }
    }

    // The pair's emblem: two linked rings in brass on dark wood — the same on both seams.
    static emblemTexture(scene) {
        const tex = new BABYLON.DynamicTexture('seam-emblem-tex', { width: 128, height: 128 }, scene, true);
        tex.hasAlpha = true;
        const ctx = /** @type {CanvasRenderingContext2D} */ (/** @type {unknown} */ (tex.getContext()));
        ctx.clearRect(0, 0, 128, 128);
        ctx.fillStyle = '#1c1612';
        ctx.beginPath(); ctx.arc(64, 64, 60, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#d9a54e';
        ctx.lineWidth = 9;
        for (const x of [46, 82]) { ctx.beginPath(); ctx.arc(x, 64, 24, 0, Math.PI * 2); ctx.stroke(); }
        ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(64, 64, 58, 0, Math.PI * 2); ctx.stroke();
        tex.update(true);
        return tex;
    }

    // The loot of a room is taken: the chest stands open, the sack and the contract crate are gone.
    clearLoot(roomId) {
        for (const m of this.roomProps[roomId] || []) {
            if (m.name === 'chest-lid') { m.rotation.x = -1.2; m.position.y += 18; m.position.z -= 26; }
            if (m.name === 'sack' || m.name === 'contract-crate' || m.name === 'contract-seal') m.setEnabled(false);
        }
    }

    // A canvas texture with centered text, scaled down to fit. bg '' — transparent. mirror — drawn
    // flipped: a plane seen from its front in this right-handed scene shows its texture mirrored.
    static textTexture(scene, text, w, h, color, bg, mirror) {
        const tex = new BABYLON.DynamicTexture('omen-tex', { width: w, height: h }, scene, true);
        tex.hasAlpha = !bg;
        const ctx = /** @type {CanvasRenderingContext2D} */ (/** @type {unknown} */ (tex.getContext()));
        ctx.clearRect(0, 0, w, h);
        if (bg) {
            ctx.fillStyle = bg;
            ctx.fillRect(0, 0, w, h);
            ctx.strokeStyle = '#a8803f';
            ctx.lineWidth = 6;
            ctx.strokeRect(5, 5, w - 10, h - 10);
        }
        let size = Math.round(h * 0.5);
        const font = (px) => 'bold ' + px + "px 'Segoe UI Symbol', 'Segoe UI', serif";
        ctx.font = font(size);
        while (size > 12 && ctx.measureText(text).width > w * 0.88) { size -= 2; ctx.font = font(size); }
        ctx.fillStyle = color;
        if (mirror) { ctx.translate(w, 0); ctx.scale(-1, 1); }
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(text, w / 2, h / 2 + size * 0.05);
        tex.update(true);
        return tex;
    }
}
