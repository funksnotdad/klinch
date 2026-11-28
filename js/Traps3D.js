// Traps3D.js — the traps of the level on screen (Traps.js has the rules): each one's sign in its cell, what comes
// out of it when it is stepped on, what is left when it was made safe. Everything answers a pick (metadata.trap).

class Traps3D {
    /**
     * @param {Dungeon3D} dungeon
     * @param {Arch3D} arches
     * @param {any[]} traps level.traps (Traps.of)
     */
    constructor(dungeon, arches, traps) {
        this.dungeon = dungeon;
        this.arches = arches;
        this.scene = dungeon.scene;
        const mat = (name, hex, spec) => {
            const m = new BABYLON.StandardMaterial(name, this.scene);
            m.diffuseColor = World3D.hexColor3(hex);
            m.specularColor = new BABYLON.Color3(spec, spec, spec);
            m.maxSimultaneousLights = 6;
            return m;
        };
        const floor = World3D.hexColor3(dungeon.c.floorColor);
        this.m = {
            slab: mat('trap-slab', 0x888888, 0.08), hole: mat('trap-hole', 0x050505, 0), spike: mat('trap-spike', 0x8f8a80, 0.6),
            cord: mat('trap-cord', 0xb9a877, 0.02), wood: mat('trap-wood', 0x4e3c28, 0.03), rot: mat('trap-rot', 0x3f3a28, 0.02),
            brass: mat('trap-brass', 0xb8913f, 0.7), bolt: mat('trap-bolt', 0x7a5434, 0.1)
        };
        // the slab is cut of the floor's own stone, only fresher
        this.m.slab.diffuseColor = new BABYLON.Color3(floor.r * 0.62, floor.g * 0.6, floor.b * 0.6);
        this.m.hole.disableLighting = true;
        // the signs read in the half-dark of a passage too
        this.m.cord.emissiveColor = World3D.hexColor3(0x3a3020);
        this.m.brass.emissiveColor = World3D.hexColor3(0x3a2a0c);
        this.m.slab.emissiveColor = World3D.hexColor3(0x0e0d0b);
        /** @type {Record<string, any>} */
        this.by = {};
        for (const t of traps || []) this.build(t);
    }

    put(mesh, mat, parent, x, y, z, id) {
        mesh.material = mat;
        mesh.parent = parent;
        mesh.position.set(x, y, z);
        if (id) mesh.metadata = { trap: id };
        return this.arches.register(mesh);
    }

    // A thing the pointer hits instead of a thin one.
    hit(mesh, parent, x, y, z, id) {
        mesh.parent = parent;
        mesh.position.set(x, y, z);
        mesh.visibility = 0;
        mesh.metadata = { trap: id };
        return mesh;
    }

    build(t) {
        const s = this.scene, M = BABYLON.MeshBuilder, d = this.dungeon, p = d.cellCenter(t.i, t.j), way = d.tunnelAt(t.i, t.j), w = way ? way.w : d.c.cell;
        const root = new BABYLON.TransformNode('trap-' + t.id, s);
        root.position.set(p.x, p.h, p.y);
        root.rotation.y = t.axis === 'x' ? Math.PI / 2 : 0;         // local X — across the way
        const v = this.by[t.id] = { t, root, state: '', k: 1, parts: [], w };
        if (t.kind === 'spikes') this.buildSpikes(v, M, s, Math.min(230, w - 60));
        else if (t.kind === 'bolt') this.buildBolt(v, M, s, w);
        else if (t.kind === 'bell') this.buildBell(v, M, s, w);
        else this.buildRot(v, M, s, Math.min(250, w - 50));
    }

    // A slab a finger higher than its neighbours, a seam round it, dark holes in it.
    buildSpikes(v, M, s, W) {
        const id = v.t.id;
        this.put(M.CreateBox('trap-seam', { width: W + 14, height: 2, depth: W + 14 }, s), this.m.hole, v.root, 0, 1, 0);
        v.slab = this.put(M.CreateBox('trap-slab', { width: W, height: 10, depth: W }, s), this.m.slab, v.root, 0, 1.5, 0, id);
        v.spikes = new BABYLON.TransformNode('trap-spikes', s);
        v.spikes.parent = v.root;
        for (let x = -1; x <= 1; x++) for (let z = -1; z <= 1; z++) {
            this.put(M.CreateCylinder('trap-hole', { height: 1, diameter: 15, tessellation: 12 }, s), this.m.hole, v.root, x * W * 0.28, 7, z * W * 0.28, id);
            this.put(M.CreateCylinder('trap-spike', { height: 74, diameterTop: 0, diameterBottom: 11, tessellation: 8 }, s), this.m.spike, v.spikes, x * W * 0.28, 44, z * W * 0.28, id);
        }
        v.spikes.position.y = -92;
        v.wedge = this.put(M.CreateBox('trap-wedge', { width: 34, height: 16, depth: 12 }, s), this.m.wood, v.root, W * 0.2, 8, W / 2 + 3);
        v.wedge.rotation.z = 0.25;
        v.wedge.setEnabled(false);
    }

    // A cord a palm over the floor, a hole in the masonry at the chest's height.
    buildBolt(v, M, s, w) {
        const id = v.t.id, side = v.t.side, x = side * (w / 2 - 5);
        v.cord = this.cord(v, M, s, w, 26, id);
        this.put(M.CreateBox('trap-frame', { width: 10, height: 46, depth: 58 }, s), this.m.wood, v.root, x, 122, 0, id);
        this.put(M.CreateBox('trap-slit', { width: 14, height: 24, depth: 34 }, s), this.m.hole, v.root, x - side, 122, 0, id);
        v.bolt = new BABYLON.TransformNode('trap-bolt', s);
        v.bolt.parent = v.root;
        const shaft = this.put(M.CreateCylinder('trap-shaft', { height: 56, diameter: 3, tessellation: 6 }, s), this.m.bolt, v.bolt, 0, 0, 0);
        shaft.rotation.z = Math.PI / 2;
        this.put(M.CreateBox('trap-fletch', { width: 12, height: 9, depth: 1 }, s), this.m.cord, v.bolt, side * 24, 0, 0);
        v.bolt.position.set(x, 122, 0);
        v.bolt.setEnabled(false);
    }

    // A cord at the knee that runs up the wall to a little brass bell.
    buildBell(v, M, s, w) {
        const id = v.t.id, side = v.t.side, x = side * (w / 2 - 8), top = 205;
        v.cord = this.cord(v, M, s, w, 44, id);
        v.up = this.put(M.CreateCylinder('trap-cord-up', { height: top - 44, diameter: 2.2, tessellation: 6 }, s), this.m.cord, v.root, x, (top + 44) / 2, 0, id);
        this.put(M.CreateBox('trap-bracket', { width: 34, height: 5, depth: 6 }, s), this.m.wood, v.root, x - side * 12, top + 22, 0);
        v.bell = new BABYLON.TransformNode('trap-bell', s);
        v.bell.parent = v.root;
        v.bell.position.set(x - side * 22, top + 20, 0);
        this.put(M.CreateCylinder('trap-bell', { height: 24, diameterTop: 9, diameterBottom: 28, tessellation: 16 }, s), this.m.brass, v.bell, 0, -14, 0, id);
        this.put(M.CreateSphere('trap-clapper', { diameter: 8, segments: 6 }, s), this.m.spike, v.bell, 0, -27, 0);
    }

    cord(v, M, s, w, y, id) {
        const root = new BABYLON.TransformNode('trap-cord', s);
        root.parent = v.root;
        const c = this.put(M.CreateCylinder('trap-cord', { height: w - 8, diameter: 2.4, tessellation: 6 }, s), this.m.cord, root, 0, y, 0, id);
        c.rotation.z = Math.PI / 2;
        const big = this.hit(M.CreateCylinder('trap-cord-hit', { height: w - 30, diameter: 34, tessellation: 8 }, s), root, 0, y, 0, id);
        big.rotation.z = Math.PI / 2;
        for (const e of [-1, 1]) this.put(M.CreateBox('trap-peg', { width: 14, height: 8, depth: 8 }, s), this.m.wood, root, e * (w / 2 - 6), y, 0);
        return root;
    }

    // Old boards over a hole: gaps, broken ends, the dark under them.
    buildRot(v, M, s, W) {
        const id = v.t.id, rnd = Dungeon3D.rng(v.t.i * 131 + v.t.j * 17);
        v.pit = this.put(M.CreateBox('trap-pit', { width: W, height: 2, depth: W }, s), this.m.hole, v.root, 0, 1.2, 0, id);
        v.boards = [];
        const n = 6;
        for (let k = 0; k < n; k++) {
            const len = W + 24 - rnd() * 26, b = this.put(M.CreateBox('trap-board', { width: W / n - 6 - rnd() * 8, height: 5, depth: len }, s), rnd() < 0.5 ? this.m.rot : this.m.wood, v.root, -W / 2 + (k + 0.5) * W / n, 4 + rnd() * 2, (rnd() - 0.5) * 12, id);
            b.rotation.y = (rnd() - 0.5) * 0.07;
            b.rotation.x = (rnd() - 0.5) * 0.02;
            v.boards.push(b);
        }
        // below: the dark in the vault, the boards that fell (after it gave way)
        const d = this.dungeon, p = d.cellCenter(v.t.i, v.t.nj), way = d.tunnelAt(v.t.i, v.t.nj), top = way ? way.v : d.vaultOf(v.t.i, v.t.nj);
        v.below = new BABYLON.TransformNode('trap-below', s);
        v.below.position.set(p.x, p.h, p.y);
        this.put(M.CreateBox('trap-above', { width: W, height: 4, depth: W }, s), this.m.hole, v.below, 0, top - 3, 0);
        for (let k = 0; k < 5; k++) { const b = this.put(M.CreateBox('trap-debris', { width: 22 + rnd() * 10, height: 5, depth: 60 + rnd() * 90 }, s), this.m.rot, v.below, (rnd() - 0.5) * 190, 4 + k, (rnd() - 0.5) * 190); b.rotation.y = rnd() * 3; }
        v.below.setEnabled(false);
    }

    // What came of a trap: 'sprung' | 'off'; now — at once (the Moon remembers it).
    set(id, state, now) {
        const v = this.by[id];
        if (!v) return;
        v.state = state;
        v.k = now ? 1 : 0;
        const kind = v.t.kind;
        if (kind === 'spikes') { v.wedge.setEnabled(state === 'off'); }
        if (v.cord) v.cord.setEnabled(false);
        if (v.up && state === 'off') v.up.setEnabled(false);
        if (kind === 'bolt') v.bolt.setEnabled(state === 'sprung');
        if (kind === 'rot') v.below.setEnabled(true);
        this.pose(v);
    }

    pose(v) {
        const kind = v.t.kind, k = v.k;
        if (kind === 'spikes' && v.state === 'sprung') {
            const e = Math.min(1, k * 9);
            v.slab.position.y = 1.5 - 4 * e;
            v.spikes.position.y = -92 + 92 * (e < 1 ? e : 1 - 0.28 * Math.min(1, Math.max(0, k * 1.6 - 0.5)));
        } else if (kind === 'bolt' && v.state === 'sprung') {
            const w = v.w, e = Math.min(1, k * 14), side = v.t.side;
            v.bolt.position.x = side * (w / 2 - 5) * (1 - 2 * e) + side * 22 * e;
        } else if (kind === 'bell' && v.state === 'sprung') {
            v.bell.rotation.z = k >= 1 ? 0 : Math.sin(k * 30) * 0.9 * (1 - k);
        } else if (kind === 'rot') {
            const e = Math.min(1, k * 3);
            v.boards.forEach((b, n) => {
                if (n === 0 || n === v.boards.length - 1) { b.rotation.x = 0.16 * e; return; }          // the ends that hold
                b.position.y = 5 - 260 * e * e;
                b.rotation.z = (n % 2 ? 1 : -1) * 0.9 * e;
                b.setEnabled(e < 1);
            });
        }
    }

    update(dt) {
        for (const id in this.by) {
            const v = this.by[id];
            if (v.k >= 1) continue;
            v.k = Math.min(1, v.k + dt / 2.2);
            this.pose(v);
        }
    }

    // 2026-11-28 the tincture of sight (Goods.js): these traps' signs stand out in a red tint, the others go plain.
    glow(ids) {
        const on = new Set(ids || []), c = new BABYLON.Color3(0.95, 0.25, 0.15);
        for (const id in this.by) {
            const lit = on.has(id);
            for (const m of this.by[id].root.getChildMeshes(false)) {
                if (!m.visibility) continue;
                m.renderOverlay = lit;
                m.overlayColor = c;
                m.overlayAlpha = 0.55;
            }
        }
    }

    // The trap under the canvas point: its id or ''.
    pick(px, py) {
        const r = this.scene.pick(px, py, (m) => m.isPickable && m.isEnabled() && m.isVisible && !(m.metadata && m.metadata.noPick));
        return r && r.hit && r.pickedMesh && r.pickedMesh.metadata && r.pickedMesh.metadata.trap || '';
    }
}
