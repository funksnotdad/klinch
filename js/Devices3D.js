// Devices3D.js — the look of Devices.js: the three levers under their signs, the chalk with their order, the slab.
// Levers and chalk answer a pick (metadata.lever 'gate#k' and 'note:gate'), the slab is loot (Arch3D.addLoot).

class Devices3D {
    /**
     * @param {Dungeon3D} dungeon
     * @param {Arch3D} arches
     * @param {any} level
     */
    constructor(dungeon, arches, level) {
        this.dungeon = dungeon;
        this.arches = arches;
        this.scene = dungeon.scene;
        /** @type {Record<string, { pivot: BABYLON.TransformNode, goal: number }[]>} */
        this.by = {};
        for (const g of level.gates || []) if (g.levers) this.by[g.id] = g.levers.map((L, k) => this.lever(g.id, L, k));
        for (const n of level.notes || []) this.note(n);
        /** @type {{ flames: BABYLON.Mesh[], scrawl: BABYLON.Mesh | null, id: string } | null} the three candles (list 13) */
        this.shrine = level.shrine ? this.candles(level.shrine) : null;
        /** @type {BABYLON.StandardMaterial | null} the crust in the bowl (list 17) */
        this.crust = level.altar ? this.bowl(level.altar) : null;
    }

    // A ledge with three black candles on the wall and, over them, a writing in a paint that shows only in the dark.
    candles(x) {
        const s = this.scene, M = BABYLON.MeshBuilder, wall = new BABYLON.TransformNode('shrine', s), d = this.dungeon;
        this.arches.placeLever(wall, x);
        const stone = this.mat('shrine-ledge', 0x5a524a, 0.08), wax = this.mat('shrine-wax', 0x2a2420, 0.05);
        this.put(M.CreateBox('shrine-ledge', { width: 150, height: 10, depth: 34 }, s), stone, wall, 0, 105, -17, 'candle:' + x.id + '#1');
        const flames = [];
        wall.computeWorldMatrix(true);
        for (let k = 0; k < 3; k++) {
            const id = 'candle:' + x.id + '#' + k, px = (k - 1) * 48, tall = [26, 34, 22][k];
            this.put(M.CreateCylinder('shrine-candle', { height: tall, diameter: 9, tessellation: 10 }, s), wax, wall, px, 110 + tall / 2, -17, id);
            const hit = this.put(M.CreateBox('shrine-hit', { width: 40, height: 70, depth: 40 }, s), wax, wall, px, 130, -20, id);
            hit.visibility = 0;
            const at = BABYLON.Vector3.TransformCoordinates(new BABYLON.Vector3(px, 110 + tall + 1, -17), wall.getWorldMatrix());
            flames.push(d.candleFlame(at, 4));
        }
        const scrawl = this.put(BABYLON.MeshBuilder.CreatePlane('shrine-scrawl', { width: 150, height: 96 }, s), this.glowing(x.id), wall, 0, 196, -3, 'scrawl:' + x.id);
        scrawl.setEnabled(false);
        return { flames, scrawl, id: x.id };
    }

    // The writing: lines of signs round a square drawn over a stone, an arrow to it; pale green, it glows.
    glowing(name) {
        const W = 256, H = 164, t = new BABYLON.DynamicTexture('shrine-paint-' + name, { width: W, height: H }, this.scene, true);
        const c = /** @type {CanvasRenderingContext2D} */ (/** @type {unknown} */ (t.getContext()));
        c.clearRect(0, 0, W, H);
        c.translate(W, 0);
        c.scale(-1, 1);
        c.strokeStyle = '#bff2c8';
        c.lineWidth = 5;
        c.lineCap = c.lineJoin = 'round';
        const rnd = Dungeon3D.rng(name.length * 977 + 13);
        for (const y of [22, 50]) {
            c.beginPath();
            for (let x = 20; x < W - 24; x += 18 + rnd() * 10) {
                const h = 8 + rnd() * 10;
                c.moveTo(x, y - h / 2);
                if (rnd() < 0.5) c.lineTo(x + 8, y + h / 2); else { c.lineTo(x, y + h / 2); c.lineTo(x + 9, y + h / 2); }
            }
            c.stroke();
        }
        c.strokeRect(W / 2 - 34, 82, 68, 58);
        c.beginPath();
        c.moveTo(W / 2 - 80, 110); c.lineTo(W / 2 - 46, 110); c.moveTo(W / 2 - 56, 100); c.lineTo(W / 2 - 46, 110); c.lineTo(W / 2 - 56, 120);
        c.moveTo(W / 2 + 80, 110); c.lineTo(W / 2 + 46, 110); c.moveTo(W / 2 + 56, 100); c.lineTo(W / 2 + 46, 110); c.lineTo(W / 2 + 56, 120);
        c.stroke();
        t.update();
        t.hasAlpha = true;
        const m = new BABYLON.StandardMaterial('shrine-paint', this.scene);
        m.diffuseTexture = t;
        m.emissiveTexture = t;
        m.emissiveColor = new BABYLON.Color3(0.75, 1, 0.8);
        m.disableLighting = true;
        m.useAlphaFromDiffuseTexture = true;
        m.backFaceCulling = false;
        return m;
    }

    // The candles burning as they are (n of them lit; an out one is a black stub), the writing when all are out.
    setCandles(lit) {
        const x = this.shrine;
        if (!x) return;
        x.flames.forEach((f, k) => f.setEnabled(lit[k]));
        this.dungeon.setCandle(x.id, lit.filter(Boolean).length);
        if (x.scrawl) x.scrawl.setEnabled(!lit.some(Boolean));
    }

    // A stone bowl on an iron bracket, a brown crust in it; fed, the crust glows dull red.
    bowl(x) {
        const s = this.scene, M = BABYLON.MeshBuilder, wall = new BABYLON.TransformNode('altar', s), id = 'altar:' + x.id;
        this.arches.placeLever(wall, x);
        const stone = this.mat('altar-stone', 0x6e655a, 0.1), iron = this.mat('altar-iron', 0x4a4640, 0.05), crust = this.mat('altar-crust', 0x4a1c14, 0.05);
        const arm = this.put(M.CreateBox('altar-bracket', { width: 14, height: 14, depth: 60 }, s), iron, wall, 0, 90, -30, id);
        arm.rotation.x = 0.35;
        this.put(M.CreateCylinder('altar-bowl', { height: 30, diameterTop: 84, diameterBottom: 40, tessellation: 18 }, s), stone, wall, 0, 112, -46, id);
        this.put(M.CreateCylinder('altar-crust', { height: 3, diameter: 70, tessellation: 18 }, s), crust, wall, 0, 126, -46, id);
        for (const k of [-1, 1]) this.put(M.CreateCylinder('altar-drip', { height: 40, diameter: 4, tessellation: 6 }, s), crust, wall, k * 22, 84, -3, id);
        return crust;
    }

    setFed(fed) {
        if (this.crust) this.crust.emissiveColor = fed ? new BABYLON.Color3(0.32, 0.05, 0.02) : World3D.hexColor3(0x4a1c14).scale(0.05);
    }

    mat(name, hex, glow) {
        const m = new BABYLON.StandardMaterial(name, this.scene);
        m.diffuseColor = World3D.hexColor3(hex);
        m.emissiveColor = World3D.hexColor3(hex).scale(glow);
        m.specularColor = new BABYLON.Color3(0.15, 0.15, 0.15);
        m.maxSimultaneousLights = 6;
        return m;
    }

    put(mesh, mat, parent, x, y, z, id) {
        mesh.material = mat;
        mesh.parent = parent;
        mesh.position.set(x, y, z);
        mesh.metadata = { lever: id };
        return this.arches.register(mesh);
    }

    lever(gate, L, k) {
        const s = this.scene, M = BABYLON.MeshBuilder, id = gate + '#' + k, wall = new BABYLON.TransformNode('combo-' + id, s);
        this.arches.placeLever(wall, L);
        const iron = this.mat('combo-iron', 0x6a6258, 0.12), knob = this.mat('combo-knob', 0x8a5a2c, 0.15);
        this.put(M.CreateBox('combo-plate', { width: 36, height: 74, depth: 8 }, s), iron, wall, 0, 120, -4, id);
        const pivot = new BABYLON.TransformNode('combo-pivot', s);
        pivot.parent = wall;
        pivot.position.set(0, 120, -10);
        this.put(M.CreateCylinder('combo-arm', { height: 56, diameter: 8, tessellation: 8 }, s), iron, pivot, 0, 28, -6, id);
        this.put(M.CreateSphere('combo-knob', { diameter: 18, segments: 6 }, s), knob, pivot, 0, 58, -6, id);
        this.put(M.CreatePlane('combo-sign', { size: 44 }, s), this.chalk(id, [k], false), wall, 0, 203, -3, id);
        pivot.rotation.x = -0.3;
        return { pivot, goal: -0.3 };
    }

    note(n) {
        const wall = new BABYLON.TransformNode('combo-note', this.scene);
        this.arches.placeLever(wall, n);
        this.put(BABYLON.MeshBuilder.CreatePlane('combo-note', { width: 108, height: 36 }, this.scene), this.chalk('note:' + n.gate, n.order, true), wall, 0, 165, -3, 'note:' + n.gate);
    }

    // Signs in chalk, left to right.
    chalk(name, signs, dots) {
        const W = 128 * signs.length, t = new BABYLON.DynamicTexture('combo-chalk-' + name, { width: W, height: 128 }, this.scene, true);
        const c = /** @type {CanvasRenderingContext2D} */ (/** @type {unknown} */ (t.getContext()));
        c.clearRect(0, 0, W, 128);
        // the scene is right-handed: a plane looked at from the room shows its texture mirrored
        c.translate(W, 0);
        c.scale(-1, 1);
        c.strokeStyle = c.fillStyle = '#e8dfc8';
        c.lineWidth = 7;
        c.lineCap = c.lineJoin = 'round';
        signs.forEach((k, n) => {
            c.save();
            c.translate(n * 128 + 64, 60);
            c.beginPath();
            if (k === 0) { c.ellipse(-8, 0, 34, 19, 0, 0, 7); c.moveTo(26, 0); c.lineTo(48, -17); c.lineTo(48, 17); c.closePath(); c.moveTo(-26, -4); c.arc(-27, -4, 2, 0, 7); }
            else if (k === 1) { c.moveTo(-34, 28); c.quadraticCurveTo(-20, 12, -20, -8); c.quadraticCurveTo(-18, -34, 0, -34); c.quadraticCurveTo(18, -34, 20, -8); c.quadraticCurveTo(20, 12, 34, 28); c.closePath(); c.moveTo(8, 36); c.arc(0, 36, 7, 0, 7); }
            else { c.arc(-24, 0, 18, 0, 7); c.moveTo(-6, 0); c.lineTo(44, 0); c.lineTo(44, 20); c.moveTo(28, 0); c.lineTo(28, 16); }
            c.stroke();
            c.restore();
            if (dots) for (let q = 0; q <= n; q++) { c.beginPath(); c.arc(n * 128 + 64 + (q - n / 2) * 16, 116, 4, 0, 7); c.fill(); }
        });
        t.update();
        t.hasAlpha = true;
        const m = this.mat('combo-chalk', 0xffffff, 0.35);
        m.diffuseTexture = t;
        m.emissiveColor = new BABYLON.Color3(0.3, 0.28, 0.22);
        m.specularColor = new BABYLON.Color3(0, 0, 0);
        m.useAlphaFromDiffuseTexture = true;
        m.backFaceCulling = false;
        return m;
    }

    // The levers of a grate as they stand: the ones down.
    set(gate, down, now) {
        (this.by[gate] || []).forEach((x, k) => { x.goal = down.includes(k) ? -2.5 : -0.3; if (now) x.pivot.rotation.x = x.goal; });
    }

    update(dt) {
        for (const id in this.by) for (const x of this.by[id]) {
            const d = x.goal - x.pivot.rotation.x;
            if (d) x.pivot.rotation.x += Math.sign(d) * Math.min(Math.abs(d), dt * 6);
        }
    }
}
