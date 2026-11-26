// Locks3D.js — the look of Locks.js: a padlock on every shut chest, an iron lock plate with a keyhole on the locked door,
// a loose stone in a wall with a key behind it. The padlock is the chest's (a pick says loot), the plate the door's
// (archDoor), the stone a lever (metadata.lever 'cache:<lock id>').

class Locks3D {
    /**
     * @param {Dungeon3D} dungeon
     * @param {Arch3D} arches
     * @param {any} level
     */
    constructor(dungeon, arches, level) {
        this.dungeon = dungeon;
        this.arches = arches;
        this.scene = dungeon.scene;
        this.iron = this.mat('lock-iron', 0x3e3a35, 0.06);
        this.brass = this.mat('lock-brass', 0x9a7a3a, 0.12);
        this.dark = this.mat('lock-hole', 0x060505, 0);
        /** @type {Record<string, BABYLON.Mesh>} padlocks by chest source */
        this.pads = {};
        /** @type {Record<string, { stone: BABYLON.Mesh, glint: BABYLON.Mesh }>} the loose stones by cache id */
        this.stones = {};
        for (const L of level.locks || []) if (L.kind === 'door') this.plate(L);
        for (const c of level.caches || []) this.cache(c);
    }

    mat(name, hex, glow) {
        const m = new BABYLON.StandardMaterial(name, this.scene);
        m.diffuseColor = World3D.hexColor3(hex);
        m.emissiveColor = World3D.hexColor3(hex).scale(glow);
        m.specularColor = new BABYLON.Color3(0.25, 0.22, 0.18);
        m.maxSimultaneousLights = 6;
        return m;
    }

    part(mesh, mat, parent, x, y, z, meta) {
        mesh.material = mat;
        mesh.parent = parent;
        mesh.position.set(x, y, z);
        mesh.metadata = meta;
        return this.arches.register(mesh);
    }

    // A padlock through the hasp of a chest's front.
    padlock(source) {
        const x = this.arches.loot[source];
        if (!x || this.pads[source] || x.look !== 'chest') return;
        const s = this.scene, M = BABYLON.MeshBuilder, raw = (mesh, mat, x, y, z) => { mesh.material = mat; mesh.position.set(x, y, z); return mesh; };
        const ring = raw(M.CreateTorus('padlock-ring', { diameter: 14, thickness: 3, tessellation: 12 }, s), this.iron, 0, 10, 0);
        ring.rotation.x = Math.PI / 2;
        const parts = [raw(M.CreateBox('padlock-body', { width: 20, height: 18, depth: 7 }, s), this.iron, 0, 0, 0), ring,
            raw(M.CreateBox('padlock-hole', { width: 3, height: 7, depth: 1 }, s), this.dark, 0, -2, -3.8),
            raw(M.CreateBox('padlock-hasp', { width: 10, height: 20, depth: 3 }, s), this.brass, 0, 14, 3)];
        // one mesh a padlock: a tier has a score of chests
        const pad = BABYLON.Mesh.MergeMeshes(parts, true, true, undefined, false, true);
        this.part(pad, pad.material, x.root, 0, 34, -36, { loot: source });
        this.pads[source] = pad;
    }

    // The chest's lock is off: the padlock hangs open, then drops away.
    unlockChest(source) {
        const p = this.pads[source];
        if (!p) return;
        p.dispose();
        delete this.pads[source];
    }

    // An iron plate with a keyhole on both faces of the door, by its free edge.
    plate(L) {
        const a = this.findArch(L), d = this.arches.doors[a];
        if (!d) return;
        const s = this.scene, M = BABYLON.MeshBuilder, meta = { archDoor: a }, OW = this.arches.OW;
        const x = OW - 48;
        for (const z of [-6.5, 6.5]) {
            this.part(M.CreateBox('lockplate', { width: 30, height: 50, depth: 3 }, s), this.iron, d.slab, x, 110, z, meta);
            this.part(M.CreateBox('lockplate-hole', { width: 6, height: 14, depth: 1 }, s), this.dark, d.slab, x, 104, z + Math.sign(z) * 1.6, meta);
            this.part(M.CreateCylinder('lockplate-ring', { height: 3, diameter: 18, tessellation: 12 }, s), this.brass, d.slab, x, 80, z + Math.sign(z) * 2, meta).rotation.x = Math.PI / 2;
        }
    }

    // The arch id of the locked door (Explore names arches by room and cell).
    findArch(L) {
        const [a, b] = L.arch.split('>'), [i, j] = a.split(',').map(Number), [ci, cj] = b.split(',').map(Number);
        const dir = Explore.DIRS.findIndex(([dx, dy]) => i + dx === ci && j + dy === cj);
        return L.room + ':' + i + ',' + j + ':' + dir;
    }

    // A stone that sits a finger out of the wall, a glint of metal in the crack under it.
    cache(c) {
        const s = this.scene, M = BABYLON.MeshBuilder, wall = new BABYLON.TransformNode('cache-' + c.id, s), meta = { lever: c.id };
        this.arches.placeLever(wall, c);
        const stone = this.part(M.CreateBox('cache-stone', { width: 46, height: 30, depth: 18 }, s), this.dungeon.wallMat, wall, 0, 92, -6, meta);
        stone.rotation.z = 0.04;
        const glint = this.part(M.CreateBox('cache-glint', { width: 12, height: 3, depth: 4 }, s), this.brass, wall, 6, 75, -2, meta);
        this.part(M.CreateBox('cache-crack', { width: 50, height: 4, depth: 2 }, s), this.dark, wall, 0, 76, -1, meta);
        this.stones[c.id] = { stone, glint };
    }

    // The key is out: the stone lies on the floor below, a dark hole where it sat.
    emptyCache(id, now) {
        const x = this.stones[id];
        if (!x) return;
        x.glint.setEnabled(false);
        x.stone.position.set(18, 15, -30);
        x.stone.rotation.set(0.2, 0.6, 0.1);
        x.stone.metadata = {};
        if (!now) Sfx.play('crate', { volume: 0.4 });
    }
}
