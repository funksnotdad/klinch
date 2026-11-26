// Works3D.js — the look of the level's works of 2026-11-26 (the author's list 8 and 15): the standing water of a
// flooded side passage on a deep tier (Floods.js; the sluice's boards are Arch3D's and lower it through
// Storeys3D.setWater), the three statues on their plinths turning a quarter at a click, and the fresco that shows how
// they should stand (Statues.js). Statues and fresco answer a pick: metadata.lever 'statue:<id>#k', 'fresco:<id>'.

class Works3D {
    /**
     * @param {Dungeon3D} dungeon
     * @param {Arch3D} arches
     * @param {any} level
     * @param {any} profile
     * @param {Record<string, boolean>} gates the seams as they are now (a sluice let out stays so)
     */
    constructor(dungeon, arches, level, profile, gates) {
        this.dungeon = dungeon;
        this.arches = arches;
        this.scene = dungeon.scene;
        this.level = level;
        /** @type {{ node: BABYLON.TransformNode, goal: number }[]} the statues, their yaw going toward goal */
        this.figures = [];
        if (!level.storeys) this.water(level, gates);
        if (level.statues) this.statues(level.statues, profile);
    }

    mat(name, hex, spec) {
        const m = new BABYLON.StandardMaterial('works-' + name, this.scene);
        m.diffuseColor = World3D.hexColor3(hex);
        m.specularColor = new BABYLON.Color3(spec, spec, spec);
        m.maxSimultaneousLights = 6;
        return m;
    }

    put(mesh, m, parent, x, y, z, lever) {
        mesh.material = m;
        if (parent) mesh.parent = parent;
        mesh.position.set(x, y, z);
        mesh.metadata = lever ? { lever } : { noPick: true };
        mesh.isPickable = !!lever;
        return this.arches.register(mesh);
    }

    // The flooded passages of a deep tier: dark water up to the waist, sinking when the wheel lets it out.
    water(level, gates) {
        const d = this.dungeon, s = this.scene, cell = d.c.cell, ids = Object.keys(level.flood || {});
        if (!ids.length) return;
        const m = this.mat('water', 0x1f2a26, 0.5);
        m.specularPower = 90;
        m.alpha = 0.88;
        d.waters = d.waters || {};
        for (const id of ids) {
            const f = level.flood[id], parts = f.cells.map(([i, j]) => { const g = BABYLON.MeshBuilder.CreateGround('works-water', { width: cell, height: cell }, s), p = d.cellCenter(i, j); g.position.set(p.x, 0, p.y); return g; });
            const w = BABYLON.Mesh.MergeMeshes(parts, true, true);
            if (!w) continue;
            w.material = m;
            w.isPickable = false;
            World3D.addObject(d.view, w, 'prop', { castShadow: false, ink: false, outline: false });
            const base = d.baseY(f.cells[0][1]);
            d.waters[id] = [{ mesh: w, y0: base + f.y, y1: base - 30, dry: true }];
            Storeys3D.setWater(d, id, gates && gates[id] ? 1 : 0);
        }
    }

    // Three stone figures on round plinths, each with its arm out the way it looks and its sign in the hand.
    statues(st, profile) {
        const d = this.dungeon, s = this.scene, M = BABYLON.MeshBuilder, stone = d.wallMat, bronze = this.mat('statue-sign', 0x6a5430, 0.4);
        st.cells.forEach(([i, j, wall], k) => {
            const p = d.cellCenter(i, j), id = 'statue:' + st.id + '#' + k, root = new BABYLON.TransformNode('statue', s), [wx, wy] = Explore.DIRS[wall || 0], off = wall == null ? 0 : d.c.cell * 0.3;
            root.position.set(p.x + wx * off, p.h || 0, p.y + wy * off);
            this.put(M.CreateCylinder('statue-plinth', { height: 40, diameter: 120, tessellation: 16 }, s), stone, root, 0, 20, 0, id);
            const fig = new BABYLON.TransformNode('statue-fig', s);
            fig.parent = root;
            this.put(M.CreateCylinder('statue-body', { height: 160, diameterTop: 46, diameterBottom: 70, tessellation: 12 }, s), stone, fig, 0, 120, 0, id);
            this.put(M.CreateSphere('statue-head', { diameter: 40, segments: 10 }, s), stone, fig, 0, 220, 6, id);
            const arm = this.put(M.CreateBox('statue-arm', { width: 14, height: 14, depth: 70 }, s), stone, fig, 18, 168, 40, id);
            arm.rotation.x = 0.25;
            // the sign: a fish, a bell, a key (Statues.MARKS)
            const at = new BABYLON.Vector3(18, 160, 80);
            if (k === 0) { const f = this.put(M.CreateSphere('statue-fish', { diameter: 30, segments: 8 }, s), bronze, fig, at.x, at.y, at.z, id); f.scaling.set(0.4, 0.7, 1.4); }
            else if (k === 1) this.put(M.CreateCylinder('statue-bell', { height: 30, diameterTop: 10, diameterBottom: 30, tessellation: 12 }, s), bronze, fig, at.x, at.y - 18, at.z, id);
            else {
                const ring = this.put(M.CreateTorus('statue-key', { diameter: 22, thickness: 5, tessellation: 12 }, s), bronze, fig, at.x, at.y, at.z, id);
                ring.rotation.x = Math.PI / 2;
                this.put(M.CreateBox('statue-key', { width: 5, height: 5, depth: 34 }, s), bronze, fig, at.x, at.y, at.z + 22, id);
            }
            const yaw = this.yaw(Statues.facing(profile, st, k));
            fig.rotation.y = yaw;
            this.figures.push({ node: fig, goal: yaw });
        });
        this.fresco(st, profile);
    }

    // The yaw that looks a facing's way (local +Z toward it, as Arch3D.placeLever).
    yaw(f) { const [lx, ly] = Explore.DIRS[f]; return Math.atan2(lx, ly); }

    // Turned: it grinds a quarter round to its new facing.
    setFacing(k, f) {
        const x = this.figures[k];
        if (!x) return;
        let goal = this.yaw(f);
        while (goal < x.node.rotation.y - Math.PI) goal += Math.PI * 2;
        while (goal > x.node.rotation.y + Math.PI) goal -= Math.PI * 2;
        x.goal = goal;
    }

    // The fresco: a pale plaster square on a wall, the three drawn from above with their signs and the way each looks,
    // the north marked at its top (as the map's).
    fresco(st, profile) {
        const s = this.scene, W = 256, H = 180, t = new BABYLON.DynamicTexture('fresco-' + st.id, { width: W, height: H }, s, true);
        const c = /** @type {CanvasRenderingContext2D} */ (/** @type {unknown} */ (t.getContext()));
        c.fillStyle = '#b8ab92';
        c.fillRect(0, 0, W, H);
        c.strokeStyle = '#4a3a2a';
        c.fillStyle = '#4a3a2a';
        c.lineWidth = 4;
        c.lineCap = 'round';
        c.font = 'bold 20px serif';
        c.textAlign = 'center';
        c.fillText('С', W / 2, 24);
        c.beginPath(); c.moveTo(W / 2, 30); c.lineTo(W / 2 - 8, 44); c.moveTo(W / 2, 30); c.lineTo(W / 2 + 8, 44); c.stroke();
        const signs = ['рыба', 'колокол', 'ключ'];
        for (let k = 0; k < 3; k++) {
            const x = 50 + k * 78, y = 110, [dx, dy] = Explore.DIRS[Statues.goal(profile, st, k)];
            c.beginPath(); c.arc(x, y, 18, 0, Math.PI * 2); c.stroke();
            c.beginPath(); c.moveTo(x + dx * 20, y + dy * 20); c.lineTo(x + dx * 42, y + dy * 42); c.stroke();
            c.beginPath(); c.arc(x + dx * 42, y + dy * 42, 5, 0, Math.PI * 2); c.fill();
            c.font = '15px serif';
            c.fillText(signs[k], x, y + (dy > 0 ? -26 : 48));
        }
        t.update(true);
        // the canvas is drawn mirrored on a plane seen from the front: turn it back
        t.uScale = -1;
        t.uOffset = 1;
        const m = new BABYLON.StandardMaterial('fresco-' + st.id, s);
        m.diffuseTexture = t;
        m.emissiveColor = new BABYLON.Color3(0.22, 0.2, 0.17);
        m.specularColor = new BABYLON.Color3(0, 0, 0);
        m.maxSimultaneousLights = 6;
        const wall = new BABYLON.TransformNode('fresco', s);
        this.arches.placeLever(wall, st.fresco);
        this.put(BABYLON.MeshBuilder.CreatePlane('fresco', { width: 170, height: 120 }, s), m, wall, 0, 170, -4, 'fresco:' + st.id);
    }

    update(dt) {
        for (const x of this.figures) {
            const r = x.node.rotation;
            if (Math.abs(x.goal - r.y) < 0.002) continue;
            r.y += Math.sign(x.goal - r.y) * Math.min(Math.abs(x.goal - r.y), dt * 1.6);
        }
    }
}
