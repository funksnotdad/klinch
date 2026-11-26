// Hazards3D.js — the look of Hazards.js: gas is a sickly haze hanging low and drifting, the etching water a pale
// green sheet on the floor, the burning oil a dark slick with flames over it and its own light. Seen from afar; no
// pick. The haze moves (update); the rest stands.

class Hazards3D {
    /**
     * @param {Dungeon3D} dungeon
     * @param {any} level
     */
    constructor(dungeon, level) {
        this.dungeon = dungeon;
        this.scene = dungeon.scene;
        /** @type {{ mesh: BABYLON.Mesh, y: number, ph: number, x: number, z: number, amp: number }[]} the haze's puffs, the water's bubbles */
        this.puffs = [];
        this.t = 0;
        this.sheet = null;
        for (const h of level.hazards || []) this.add(h);
    }

    mat(name, hex, alpha, add) {
        const m = new BABYLON.StandardMaterial('hazard-' + name, this.scene);
        m.diffuseColor = new BABYLON.Color3(0, 0, 0);
        m.specularColor = new BABYLON.Color3(0, 0, 0);
        m.emissiveColor = World3D.hexColor3(hex);
        m.disableLighting = true;
        m.alpha = alpha;
        if (add) m.alphaMode = BABYLON.Engine.ALPHA_ADD;
        m.disableDepthWrite = alpha < 1;
        m.backFaceCulling = false;
        return m;
    }

    put(mesh, m) {
        mesh.material = m;
        mesh.isPickable = false;
        World3D.addObject(this.dungeon.view, mesh, 'prop', { castShadow: false, ink: false, outline: false });
        return mesh;
    }

    add(h) {
        const d = this.dungeon, s = this.scene, M = BABYLON.MeshBuilder;
        const rnd = Dungeon3D.rng(h.cells[0][0] * 97 + h.cells[0][1] * 13);
        if (h.kind === 'gas' && !this.gasMat) this.gasMat = this.mat('gas', 0x5f7a2a, 0.2, true);
        if (h.kind === 'acid' && !this.acidMat) { this.acidMat = this.mat('acid', 0x5e7a1e, 0.42, false); this.bubbleMat = this.mat('bubble', 0xc8e05a, 0.6, true); }
        if (h.kind === 'fire' && !this.oilMat) this.oilMat = this.mat('oil', 0x1a0d06, 0.85, false);
        for (const [i, j] of h.cells) {
            const p = d.cellCenter(i, j), t = d.tunnelAt(i, j), w = t ? t.w : d.c.cell * 0.6;
            if (h.kind === 'gas') {
                for (let k = 0; k < 4; k++) {
                    const sz = w * (0.5 + rnd() * 0.35), x = p.x + (rnd() - 0.5) * w * 0.4, z = p.y + (rnd() - 0.5) * d.c.cell * 0.6, y = p.h + 40 + rnd() * 90;
                    const puff = M.CreateSphere('hazard-gas', { diameter: sz, segments: 8 }, s);
                    puff.scaling.y = 0.55;
                    puff.position.set(x, y, z);
                    this.put(puff, this.gasMat);
                    this.puffs.push({ mesh: puff, y, ph: rnd() * 6.28, x, z, amp: 1 });
                }
            } else {
                const sheet = M.CreateGround('hazard-floor', { width: (h.axis === 'x' ? d.c.cell : w) - 10, height: (h.axis === 'x' ? w : d.c.cell) - 10 }, s);
                sheet.position.set(p.x, p.h + 3, p.y);
                this.put(sheet, h.kind === 'acid' ? this.acidMat : this.oilMat);
                if (h.kind === 'acid') for (let k = 0; k < 5; k++) {
                    const x = p.x + (rnd() - 0.5) * w * 0.7, z = p.y + (rnd() - 0.5) * d.c.cell * 0.7, b = M.CreateSphere('hazard-bubble', { diameter: 10 + rnd() * 16, segments: 6 }, s);
                    b.position.set(x, p.h + 6, z);
                    this.put(b, this.bubbleMat);
                    this.puffs.push({ mesh: b, y: p.h + 6, ph: rnd() * 6.28, x, z, amp: 0.25 });
                }
                if (h.kind === 'fire') {
                    if (!this.sheet) this.sheet = Flipbook3D.play(s, 'campfire', { phase: 0.3, fps: 22, add: true, level: 1.2 });
                    for (let k = 0; k < 3; k++) {
                        const u = (k - 1) * d.c.cell * 0.3, x = p.x + (h.axis === 'x' ? u : (rnd() - 0.5) * w * 0.4), z = p.y + (h.axis === 'x' ? (rnd() - 0.5) * w * 0.4 : u);
                        Flipbook3D.quad(s, this.sheet, { height: 70 + rnd() * 40, x, y: p.h, z });
                    }
                }
            }
        }
        if (h.kind === 'fire') {
            const [i, j] = h.cells[Math.floor(h.cells.length / 2)], p = d.cellCenter(i, j);
            const light = new BABYLON.PointLight('hazard-fire', new BABYLON.Vector3(p.x, p.h + 90, p.y), s);
            light.diffuse = World3D.hexColor3(0xff8a3a);
            light.specular = light.diffuse.scale(0.4);
            light.intensity = d.c.torchIntensity;
            light.range = d.c.torchRange * 0.9;
        }
    }

    // The haze drifts and breathes.
    update(dt) {
        this.t += dt;
        for (const q of this.puffs) {
            q.mesh.position.y = q.y + Math.sin(this.t * 0.7 / q.amp + q.ph) * 14 * q.amp;
            q.mesh.position.x = q.x + Math.sin(this.t * 0.31 + q.ph * 2) * 18 * q.amp;
            q.mesh.position.z = q.z + Math.cos(this.t * 0.27 + q.ph) * 18 * q.amp;
        }
    }
}
