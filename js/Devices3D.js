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
