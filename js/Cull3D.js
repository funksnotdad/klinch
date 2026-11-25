// Cull3D.js - the dungeon draws only what can be seen from the hero's cell (2026-11-25: tier 1 drew all of itself
// in every frame, with everything behind the walls). Static geometry is merged by blocks of cells (merge); on every
// new cell of the eye rays over the plan find the cells it sees (sight), and the engine is given only the meshes
// that stand there (the frustum goes after it, as ever). Nothing is hidden by flags: picking, rules and setEnabled know
// nothing of it. The level editor has no eye on a cell, so there everything is drawn.
// The plan of a level of floors (Storeys) is folded: a block is seen with all that is under it; where the void or a
// stair is in sight, the other floors' passages count as open too.

/** @satisfies {Record<string, any>} */
const Cull3D = {
    BLOCK: 3,          // cells: the side of a block of merged geometry
    EVERY: 16,         // frames: how often a thing that may move is asked where it is (8 m cells, seen with neighbours)
    RAYS: 480,         // rays from every point of the eye's cell

    // Meshes of one material merged by blocks; each result knows the plan cells it touches.
    /** @param {BABYLON.Mesh[]} list @param {number} cell @returns {BABYLON.Mesh[]} */
    merge(list, cell) {
        /** @type {Map<string, { meshes: BABYLON.Mesh[], cells: Set<string> }>} */
        const by = new Map(), B = this.BLOCK * cell;
        for (const m of list) {
            m.computeWorldMatrix(true);
            const b = m.getBoundingInfo().boundingBox, lo = b.minimumWorld, hi = b.maximumWorld;
            const key = Math.floor((lo.x + hi.x) / 2 / B) + ',' + Math.floor((lo.z + hi.z) / 2 / B);
            if (!by.has(key)) by.set(key, { meshes: [], cells: new Set() });
            const q = by.get(key);
            q.meshes.push(m);
            for (let i = Math.floor((lo.x + 1) / cell); i <= Math.floor((hi.x - 1) / cell); i++)
                for (let k = Math.floor((lo.z + 1) / cell); k <= Math.floor((hi.z - 1) / cell); k++) q.cells.add(i + ',' + k);
        }
        const out = [];
        for (const q of by.values()) {
            const m = BABYLON.Mesh.MergeMeshes(q.meshes, true, true);
            if (!m) continue;
            m.metadata = Object.assign({}, m.metadata, { cullCells: [...q.cells] });
            m.freezeWorldMatrix();
            out.push(m);
        }
        return out;
    },

    // The plan cells seen from the plan cell (i, k) of a floor, with their neighbours; reach is in cells.
    /** @param {{ level: any, rows: string[], w: number, h: number }} d @param {number} i @param {number} k @param {number} floor @param {number} reach */
    sight(d, i, k, floor, reach) {
        const st = d.level.storeys, rows = st ? st.rows : d.h, n = st ? Math.round(d.h / rows) : 1;
        const ch = (a, b, f) => (a < 0 || b < 0 || a >= d.w || b >= rows ? '#' : (d.rows[b + f * rows] || '')[a] || '#');
        const isOpen = (c) => c !== '#' && c !== ' ';
        const anyFloor = (a, b) => { for (let f = 0; f < n; f++) if (isOpen(ch(a, b, f))) return true; return false; };
        const isWell = (a, b) => { for (let f = 0; f < n; f++) if ('o/='.includes(ch(a, b, f))) return true; return false; };
        const cast = (open) => {
            /** @type {Set<string>} */
            const seen = new Set([i + ',' + k]);
            let wells = n > 1 && isWell(i, k);
            for (const ou of [0.02, 0.5, 0.98]) for (const ov of [0.02, 0.5, 0.98]) for (let r = 0; r < this.RAYS; r++) {
                const a = (r + 0.5) / this.RAYS * 2 * Math.PI, dx = Math.cos(a), dy = Math.sin(a), sx = dx > 0 ? 1 : -1, sy = dy > 0 ? 1 : -1;
                const px = 1 / Math.abs(dx), py = 1 / Math.abs(dy);
                let x = i, y = k, tx = (dx > 0 ? 1 - ou : ou) * px, ty = (dy > 0 ? 1 - ov : ov) * py;
                while (Math.min(tx, ty) <= reach) {
                    if (tx < ty) { x += sx; tx += px; } else { y += sy; ty += py; }
                    seen.add(x + ',' + y);
                    if (!open(x, y)) break;
                    if (n > 1 && !wells && isWell(x, y)) wells = true;
                }
            }
            return { seen, wells };
        };
        let s = cast((a, b) => isOpen(ch(a, b, floor)));
        if (s.wells) s = cast(anyFloor);
        /** @type {Set<string>} */
        const out = new Set();
        for (const q of s.seen) {
            const [a, b] = q.split(',').map(Number);
            for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) out.add((a + u) + ',' + (b + v));
        }
        return out;
    },

    // The scene of a dungeon asks this for what to draw. A yard under the open sky and a level with low walls are
    // looked over: everything there is drawn.
    /** @param {Dungeon3D} d @param {BABYLON.Camera} camera */
    attach(d, camera) {
        const scene = d.scene, cell = d.c.cell;
        if (d.level.noCeiling || (d.level.wallHeight && d.level.wallHeight < d.c.ceiling)) return;
        /** @type {{ data: BABYLON.AbstractMesh[], length: number }} */
        const list = { data: [], length: 0 };
        /** @type {Map<string, Set<string>>} */
        const known = new Map();
        /** @type {WeakMap<BABYLON.AbstractMesh, boolean>} */
        let verdicts = new WeakMap();
        let last = '', frame = 0;
        const reach = camera.maxZ / cell + 1, st = d.level.storeys;
        const at = (x, z) => Math.floor(x / cell) + ',' + Math.floor(z / cell);
        const visible = (m, seen) => {
            const md = m.metadata;
            if (md && md.cullCells) return md.cullCells.some(q => seen.has(q));
            if (m.hasThinInstances || m.skeleton) return true;
            // a flame turns to the camera: its matrix is the frame's own business, its place is enough
            if (m.billboardMode) return !!m.parent || seen.has(at(m.position.x, m.position.z));
            m.computeWorldMatrix();
            const b = m.getBoundingInfo().boundingSphere;
            return b.radiusWorld > cell * 0.9 || seen.has(at(b.centerWorld.x, b.centerWorld.z));
        };
        /** @type {any} */ (scene).getActiveMeshCandidates = () => {
            const p = camera.globalPosition, c = d.cellAt(p.x, p.z, p.y), key = c.i + ',' + c.j;
            let seen = known.get(key);
            if (!seen) {
                const f = st ? Math.floor(c.j / st.rows) : 0;
                seen = this.sight(d, c.i, c.j - (st ? f * st.rows : 0), f, reach);
                known.set(key, seen);
            }
            if (key !== last) { verdicts = new WeakMap(); last = key; }
            frame++;
            list.data.length = 0;
            for (let n = 0; n < scene.meshes.length; n++) {
                const m = scene.meshes[n];
                if (!m.isEnabled()) { verdicts.delete(m); continue; }       // switched on again, it is asked anew
                let v = verdicts.get(m);
                if (v === undefined || ((frame + n) % this.EVERY === 0 && !(m.metadata && m.metadata.cullCells))) {
                    v = visible(m, seen);
                    verdicts.set(m, v);
                }
                if (v) list.data.push(m);
            }
            list.length = list.data.length;
            return list;
        };
    }
};
