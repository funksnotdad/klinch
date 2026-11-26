// Vistas3D.js — the look of Vistas.js: iron bars at both ends of every window, the landmark's own thing in its hall
// (the art guide: a shaft of light from the rift over the fallen church, candles standing in the water among the
// columns, the great scales, the crimson channel of the Door; tier 1's well under the square is the level's own).
// Nothing here answers a pick. The bars are one mesh; the landmark is a few.

class Vistas3D {
    /**
     * @param {Dungeon3D} dungeon
     * @param {Arch3D} arches
     * @param {any} level
     */
    constructor(dungeon, arches, level) {
        this.dungeon = dungeon;
        this.arches = arches;
        this.scene = dungeon.scene;
        this.bars(level.windows || []);
        if (level.landmark) this.landmark(level.landmark);
    }

    mat(name, hex, spec, glow) {
        const m = new BABYLON.StandardMaterial('vista-' + name, this.scene);
        m.diffuseColor = World3D.hexColor3(hex);
        m.specularColor = new BABYLON.Color3(spec, spec, spec);
        if (glow != null) m.emissiveColor = World3D.hexColor3(glow);
        m.maxSimultaneousLights = 6;
        return m;
    }

    // A mesh into the world: no pick, no shadow.
    add(mesh, mat) {
        mesh.material = mat;
        mesh.isPickable = false;
        return this.arches.register(mesh);
    }

    // The bars across the mouth of a window on both ends: a row of round bars, two flat ones across.
    bars(windows) {
        const d = this.dungeon, s = this.scene, M = BABYLON.MeshBuilder, c = d.c, list = [];
        const w = c.crawl - 20, h = c.crawlCeiling - 6, n = Math.max(3, Math.floor(w / 42));
        const at = (a, b, dir) => {
            const p = d.cellCenter(a[0], a[1]), q = d.cellCenter(b[0], b[1]), [tx, ty] = Explore.DIRS[(dir + 1) % 4], y0 = d.baseY(a[1]);
            const x = (p.x + q.x) / 2, z = (p.y + q.y) / 2;
            for (let k = 0; k < n; k++) {
                const u = -w / 2 + (k + 0.5) * w / n, bar = M.CreateCylinder('vista-bar', { height: h, diameter: 8, tessellation: 6 }, s);
                bar.position.set(x + tx * u, y0 + h / 2, z + ty * u);
                list.push(bar);
            }
            for (const y of [h * 0.3, h * 0.72]) {
                const cross = M.CreateBox('vista-cross', { width: tx ? w + 10 : 10, height: 10, depth: tx ? 10 : w + 10 }, s);
                cross.position.set(x, y0 + y, z);
                list.push(cross);
            }
        };
        for (const v of windows) {
            const first = v.cells[0], last = v.cells[v.cells.length - 1];
            at([v.i, v.j], first, v.dir);
            at(last, [v.ai, v.aj], v.dir);
        }
        if (!list.length) return;
        const m = BABYLON.Mesh.MergeMeshes(list, true, true);
        if (m) this.add(m, this.arches.mats.iron);
    }

    // The landmark's thing, standing in the middle of its hall.
    landmark(L) {
        const d = this.dungeon, cell = d.c.cell, p = d.cellCenter(L.i, L.j), y0 = d.baseY(L.j);
        const x = p.x + (L.w % 2 ? 0 : cell / 2), z = p.y + (L.h % 2 ? 0 : cell / 2), top = d.vaultOf(L.i, L.j);
        if (L.kind === 'shaft') this.shaft(x, z, y0, top, L);
        else if (L.kind === 'candles') this.candles(x, z, y0, top, L);
        else if (L.kind === 'scales') this.scales(x, z, y0, top);
        else if (L.kind === 'door') this.channel(x, z, y0, L);
    }

    // Tier 2: a pale shaft of light from the rift down to the rubble, and a broken ring of the church's keyhole window.
    shaft(x, z, y0, top, L) {
        const s = this.scene, M = BABYLON.MeshBuilder, cell = this.dungeon.c.cell, stone = this.dungeon.wallMat;
        const ray = M.CreateCylinder('vista-ray', { height: top + 400, diameterTop: 260, diameterBottom: 520, tessellation: 24, cap: BABYLON.Mesh.NO_CAP }, s);
        ray.position.set(x, y0 + (top + 400) / 2, z);
        const glow = this.mat('ray', 0x000000, 0, 0x9db4c4);
        glow.alpha = 0.15;
        glow.fogEnabled = false;            // a beacon: seen through the tier's haze
        glow.alphaMode = BABYLON.Engine.ALPHA_ADD;
        glow.disableDepthWrite = true;
        glow.disableLighting = true;
        glow.backFaceCulling = false;
        this.add(ray, glow);
        const rnd = Dungeon3D.rng(L.i * 131 + L.j * 7);
        for (let k = 0; k < 7; k++) {
            const a = rnd() * Math.PI * 2, r = 60 + rnd() * 160, sz = 40 + rnd() * 70;
            const b = M.CreateBox('vista-rubble', { width: sz, height: sz * 0.6, depth: sz * 0.8, faceUV: Dungeon3D.boxUV(sz, sz * 0.6, sz * 0.8), wrap: true }, s);
            b.position.set(x + Math.cos(a) * r, y0 + sz * 0.25, z + Math.sin(a) * r);
            b.rotation.set(rnd() * 0.5, rnd() * 3, rnd() * 0.5);
            this.add(b, stone);
        }
        const ring = M.CreateTorus('vista-ring', { diameter: 300, thickness: 44, tessellation: 20 }, s);
        ring.position.set(x + cell * 0.32, y0 + 90, z - cell * 0.18);
        ring.rotation.set(1.2, 0.6, 0.3);
        this.add(ring, stone);
    }

    // Tier 3: four columns going up into the dark and the candles standing in the black water between them.
    candles(x, z, y0, top, L) {
        const s = this.scene, M = BABYLON.MeshBuilder, d = this.dungeon, cell = d.c.cell, stone = d.wallMat;
        const span = Math.min(L.w, L.h) * cell * 0.3;
        for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
            const col = M.CreateCylinder('vista-column', { height: top, diameter: 90, tessellation: 12 }, s);
            col.position.set(x + sx * span, y0 + top / 2, z + sz * span);
            this.add(col, stone);
        }
        const wax = this.mat('wax', 0x7a6c52, 0.1, 0x3a2a14), rnd = Dungeon3D.rng(L.i * 17 + L.j * 991), list = [];
        for (let k = 0; k < 14; k++) {
            const u = (k % 7 - 3) * span * 0.32 + (rnd() - 0.5) * 40, v = (k < 7 ? -1 : 1) * span * 0.45 + (rnd() - 0.5) * 60, tall = 16 + rnd() * 20;
            const c = M.CreateCylinder('vista-candle', { height: tall, diameter: 7, tessellation: 8 }, s);
            c.position.set(x + u, y0 + tall / 2, z + v);
            list.push(c);
            d.candleFlame(new BABYLON.Vector3(x + u, y0 + tall + 1, z + v), 4);
        }
        const m = BABYLON.Mesh.MergeMeshes(list, true, true);
        if (m) this.add(m, wax);
    }

    // Tier 4: the great scales of the weighing room: a post, a beam a little down to one side, two pans on chains.
    scales(x, z, y0, top) {
        const s = this.scene, M = BABYLON.MeshBuilder, iron = this.arches.mats.iron, wood = this.arches.mats.darkWood, brass = this.mat('brass', 0x8a6a34, 0.5);
        const H = Math.min(top - 60, 380), tilt = 0.12, beam = 560;
        const post = M.CreateBox('vista-post', { width: 46, height: H, depth: 46 }, s);
        post.position.set(x, y0 + H / 2, z);
        this.add(post, wood);
        const foot = M.CreateBox('vista-foot', { width: 180, height: 30, depth: 180 }, s);
        foot.position.set(x, y0 + 15, z);
        this.add(foot, wood);
        const bar = M.CreateBox('vista-beam', { width: beam, height: 22, depth: 22 }, s);
        bar.position.set(x, y0 + H, z);
        bar.rotation.z = tilt;
        this.add(bar, iron);
        for (const side of [-1, 1]) {
            const ex = x + side * beam / 2 * Math.cos(tilt), ey = y0 + H + side * beam / 2 * Math.sin(tilt), hang = 160 + side * 30;
            const chain = M.CreateCylinder('vista-chain', { height: hang, diameter: 5, tessellation: 6 }, s);
            chain.position.set(ex, ey - hang / 2, z);
            this.add(chain, iron);
            const pan = M.CreateCylinder('vista-pan', { height: 14, diameterTop: 190, diameterBottom: 120, tessellation: 20 }, s);
            pan.position.set(ex, ey - hang, z);
            this.add(pan, brass);
        }
    }

    // Tier 5: the crimson channel cut in the floor, out from the Door across its hall, glowing; a ring of it round
    // the middle.
    channel(x, z, y0, L) {
        const s = this.scene, M = BABYLON.MeshBuilder, cell = this.dungeon.c.cell;
        const red = this.mat('channel', 0x400808, 0, 0xa01818);
        red.disableLighting = true;
        red.fogEnabled = false;
        const long = Math.max(L.w, L.h) * cell - 80, across = L.w >= L.h;
        const strip = M.CreateBox('vista-channel', { width: across ? long : 34, height: 4, depth: across ? 34 : long }, s);
        strip.position.set(x, y0 + 3, z);
        this.add(strip, red);
        const ring = M.CreateTorus('vista-channel-ring', { diameter: 260, thickness: 22, tessellation: 32 }, s);
        ring.position.set(x, y0 + 3, z);
        ring.scaling.y = 0.15;
        this.add(ring, red);
    }
}
