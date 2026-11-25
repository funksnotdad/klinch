// levels.js — the level editor's page: the tier's own scene (Dungeon3D, Arch3D, Props3D, as in the game)
// in which the props and the lights are placed by hand. What is changed lives in state.edits (the same
// shape as LEVEL_EDITS); the generated level under it is never touched. Props are drawn in merged chunks
// (a few draw calls, fast); only the selected one is its own node under the gizmo. A click picks a prop
// by its world box. Every edit is one step of the history (history.js).
(() => {
    const $ = (id) => document.getElementById(id);
    const CHUNK = 6;                                  // cells per chunk side
    const round = (v, n) => { const k = 10 ** n, x = Math.round(v * k) / k; return Object.is(x, -0) ? 0 : x; };
    const clone = (x) => JSON.parse(JSON.stringify(x));
    const emptyEd = () => ({ add: [], mod: {}, del: [], lightAdd: [], lightMod: {}, lightDel: [] });

    let nextId = 1;
    const state = {
        tier: 1, variant: 'A',
        /** @type {Record<string, any>} */
        edits: {},
        saved: '',
        mode: 'move', snap: true, ceiling: true, fog: false, bright: true, top: false,
        /** @type {any} */
        placing: null,
        /** @type {string} */
        sel: ''
    };
    const S = { dungeon: null, arch: null, scene: null, cam: null, level: null, world: null, cell: 800, gizmo: null,
        items: [], chunks: new Map(), lights: [], markers: [], boxes: [], sel: null, hemi: null, busy: 0, hold: new Set() };

    // --- The edits ------------------------------------------------------------------------------

    function loadEdits() {
        const src = typeof LEVEL_EDITS !== 'undefined' ? clone(LEVEL_EDITS) : {};
        for (const n of Object.keys(src)) state.edits[n] = Object.assign(emptyEd(), src[n]);
        for (const n of Object.keys(state.edits)) for (const p of [...state.edits[n].add, ...state.edits[n].lightAdd]) p._id = nextId++;
        state.saved = fingerprint();
    }

    const ed = (tier) => state.edits[tier || state.tier] || (state.edits[tier || state.tier] = emptyEd());
    const strip = (x) => { const o = Object.assign({}, x); delete o._id; return o; };
    function payload() {
        const out = {};
        for (const n of Object.keys(state.edits)) {
            const e = state.edits[n];
            if (!e.add.length && !e.lightAdd.length && !e.del.length && !e.lightDel.length && !Object.keys(e.mod).length && !Object.keys(e.lightMod).length) continue;
            out[n] = { add: e.add.map(strip), mod: e.mod, del: e.del, lightAdd: e.lightAdd.map(strip), lightMod: e.lightMod, lightDel: e.lightDel };
        }
        return out;
    }
    const fingerprint = () => JSON.stringify(payload());
    const dirty = () => fingerprint() !== state.saved;
    const base = () => LEVEL_TIERS[state.tier][state.variant];

    // What is on the tier now: the generated props with their edits, and the added ones.
    function effective() {
        const lvl = base(), e = ed(), del = new Set(e.del), lightDel = new Set(e.lightDel), out = [];
        const keys = LevelEdits.keysOf(lvl.props, LevelEdits.key);
        (lvl.props || []).forEach((p, k) => {
            if (del.has(keys[k])) return;
            const mod = e.mod[keys[k]];
            out.push({ light: false, rec: mod || p, key: keys[k], origin: mod ? 'mod' : 'gen', base: p, uid: keys[k] });
        });
        for (const p of e.add) if (LevelEdits.isFloor(lvl, p.i, p.j)) out.push({ light: false, rec: p, key: '', origin: 'add', uid: 'add' + p._id });
        const lk = LevelEdits.keysOf(lvl.lights, LevelEdits.lightKey);
        (lvl.lights || []).forEach((l, k) => {
            if (lightDel.has(lk[k])) return;
            const mod = e.lightMod[lk[k]];
            out.push({ light: true, rec: mod || l, key: lk[k], origin: mod ? 'mod' : 'gen', base: l, uid: 'light:' + lk[k] });
        });
        for (const l of e.lightAdd) if (LevelEdits.isFloor(lvl, l.i, l.j)) out.push({ light: true, rec: l, key: '', origin: 'add', uid: 'lightadd' + l._id });
        return out;
    }

    // Change a record: the generated ones become `mod`, the added ones change in place.
    function writeRec(item, rec) {
        const e = ed();
        const set = item.light ? e.lightMod : e.mod;
        if (item.origin === 'add') {
            const list = item.light ? e.lightAdd : e.add, k = list.findIndex(x => x._id === item.rec._id);
            if (k >= 0) list[k] = Object.assign({}, rec, { _id: item.rec._id });
        } else if (JSON.stringify(strip(rec)) === JSON.stringify(strip(item.base))) delete set[item.key];
        else set[item.key] = strip(rec);
    }

    function removeItem(item) {
        const e = ed();
        if (item.origin === 'add') {
            const list = item.light ? e.lightAdd : e.add, k = list.findIndex(x => x._id === item.rec._id);
            if (k >= 0) list.splice(k, 1);
        } else {
            (item.light ? e.lightDel : e.del).push(item.key);
            delete (item.light ? e.lightMod : e.mod)[item.key];
        }
    }

    // One step: what the edits were and what they became; undo and redo put them back and redraw.
    function step(label, fn, selectAfter) {
        const before = JSON.stringify(state.edits);
        fn();
        const after = JSON.stringify(state.edits);
        if (before === after) return;
        const sel = selectAfter === undefined ? state.sel : selectAfter;
        const put = (text, pick) => { state.edits = JSON.parse(text); redraw(pick); };
        EditHistory.record(label || null, () => put(before, state.sel), () => put(after, sel));
        redraw(sel);
    }

    // --- The scene -------------------------------------------------------------------------------

    const chunkKey = (p) => Math.floor(p.i / CHUNK) + ',' + Math.floor(p.j / CHUNK);

    async function open(keepCam) {
        const n = ++S.busy;
        $('busy').classList.add('on');
        await new Promise(r => setTimeout(r, 30));
        const cam = S.cam && keepCam ? Object.assign({}, S.camState) : null;
        close();
        const lvl = base();
        S.level = lvl;
        S.cell = lvl.cell || 800;
        const lights = effective().filter(x => x.light);
        S.lights = lights;
        S.dungeon = new Dungeon3D(Object.assign({}, lvl, { props: [], lights: lights.map(x => x.rec) }));
        S.world = Explore.build(Object.assign({}, lvl, { props: [] }));
        S.arch = new Arch3D(S.dungeon, S.world);
        S.arch.assetBase = '/';
        S.scene = S.dungeon.scene;
        S.scene.attachControl(true, true, true);
        S.cam = S.dungeon.view.camera;
        if (!cam && !S.camState) S.camState = { x: 0, y: 300, z: 0, yaw: Math.PI, pitch: -0.15 };
        S.cam.fov = 60 * Math.PI / 180;
        S.hemi = S.dungeon.view.hemi ? { i: S.dungeon.view.hemi.intensity, c: S.dungeon.view.hemi.diffuse.clone() } : null;
        setupGizmo();
        buildAll();
        buildMarkers();
        applyLook();
        await S.dungeon.ready;
        S.cam.minZ = 4;
        S.cam.maxZ = 40000;
        if (cam) S.camState = cam; else resetCamera();
        applyCamera();
        if (n === S.busy) $('busy').classList.remove('on');
        if (state.sel) redraw(state.sel);
        renderPanel();
    }

    function close() {
        if (!S.dungeon) return;
        if (S.gizmo) { S.gizmo.attachToNode(null); S.gizmo.dispose(); S.gizmo = null; }
        S.dungeon.view.dispose();
        S.dungeon = S.arch = S.scene = null;
        S.chunks.clear();
        S.markers = [];
        S.sel = null;
        S.items = [];
    }

    // Read and rebuild what changed: the chunks whose content differs; then the selection.
    function redraw(pick) {
        if (!S.arch) return;
        const keepSel = pick !== undefined ? pick : state.sel;
        const before = effective().filter(x => x.light).map(x => JSON.stringify(x.rec)).join();
        dropSelection(false);
        state.sel = keepSel;
        S.items = effective();
        const lights = S.items.filter(x => x.light);
        const lightsNow = lights.map(x => JSON.stringify(x.rec)).join();
        if (before !== S.lightsText) { S.lightsText = lightsNow; return void open(true); }
        const wanted = new Map();
        for (const it of S.items) if (!it.light) {
            if (it.uid === state.sel) continue;
            const k = chunkKey(it.rec);
            if (!wanted.has(k)) wanted.set(k, []);
            wanted.get(k).push(it);
        }
        for (const k of new Set([...S.chunks.keys(), ...wanted.keys()])) {
            const sig = (wanted.get(k) || []).map(x => JSON.stringify(x.rec)).join('|');
            const old = S.chunks.get(k);
            if (old && old.sig === sig) continue;
            buildChunk(k, wanted.get(k) || [], sig);
        }
        const it = S.items.find(x => x.uid === state.sel);
        if (it) makeSelection(it); else state.sel = '';
        updateBoxes();
        renderPanel();
        updateStatus();
    }

    function buildAll() {
        S.items = effective();
        S.lightsText = S.items.filter(x => x.light).map(x => JSON.stringify(x.rec)).join();
        const wanted = new Map();
        for (const it of S.items) if (!it.light) {
            const k = chunkKey(it.rec);
            if (!wanted.has(k)) wanted.set(k, []);
            wanted.get(k).push(it);
        }
        for (const [k, list] of wanted) buildChunk(k, list, list.map(x => JSON.stringify(x.rec)).join('|'));
        updateBoxes();
        updateStatus();
    }

    function dropChunk(c) {
        for (const m of c.meshes) { World3D.removeObject(S.dungeon.view, m); m.dispose(); }
        for (const r of c.roots || []) r.dispose(false, false);
    }

    function buildChunk(key, items, sig) {
        const old = S.chunks.get(key);
        if (old) dropChunk(old);
        if (!items.length) { S.chunks.delete(key); return; }
        const byRec = new Map(items.map(x => [x.rec, x]));
        const out = S.arch.buildProps(items.map(x => x.rec), { boxes: true });
        const chunk = { sig, meshes: out.meshes.slice(), roots: out.roots, boxes: out.boxes.map(b => ({ item: byRec.get(b.p), min: b.min, max: b.max })) };
        out.onModel = (p, root) => { const b = S.arch.propBox(p, root); chunk.boxes.push({ item: byRec.get(p), min: b.min, max: b.max }); chunk.meshes.push(...root.getChildMeshes()); updateBoxes(); };
        S.chunks.set(key, chunk);
        S.arch.meshes = S.arch.meshes.filter(m => !m.isDisposed());
    }

    function updateBoxes() {
        S.boxes = [];
        for (const c of S.chunks.values()) S.boxes.push(...c.boxes);
        if (S.sel && S.sel.boxes) S.boxes.push(...S.sel.boxes);
    }

    // The one being edited: its own node, out of its chunk, under the gizmo.
    function makeSelection(item) {
        if (item.light) {
            const marker = S.markers.find(m => m.item.uid === item.uid);
            S.sel = { uid: item.uid, item, root: marker ? marker.node : null, boxes: [] };
        } else {
            const out = S.arch.buildProps([item.rec], { separate: true, boxes: true });
            const root = out.roots[0];
            S.sel = { uid: item.uid, item, root, boxes: out.boxes.map(b => ({ item, min: b.min, max: b.max })) };
            out.onModel = (p, r) => { const b = S.arch.propBox(p, r); S.sel.boxes = [{ item, min: b.min, max: b.max }]; updateBoxes(); };
        }
        if (S.sel.root) S.gizmo.attachToNode(S.sel.root);
        setMode(state.mode);
    }

    function dropSelection(rebuild) {
        if (!S.sel) return;
        const s = S.sel;
        S.gizmo.attachToNode(null);
        if (!s.item.light && s.root) {
            for (const m of s.root.getChildMeshes()) { World3D.removeObject(S.dungeon.view, m); m.dispose(); }
            s.root.dispose(false, false);
        }
        S.sel = null;
        if (rebuild) redraw('');
    }

    function select(uid) {
        if (state.sel === uid) return;
        state.sel = uid;
        redraw(uid);
    }

    // --- Lights: a small ball at each, picked and dragged like a prop ----------------------------

    function buildMarkers() {
        for (const m of S.markers) { m.node.dispose(); m.mesh.dispose(); }
        S.markers = [];
        S.lights = S.items.filter(x => x.light);
        for (const item of S.lights) {
            const l = item.rec, node = new BABYLON.TransformNode('ed-light', S.scene), c = S.dungeon.cellCenter(l.i, l.j);
            node.position.set(c.x + (l.dx || 0), l.h != null ? l.h : 140, c.y + (l.dy || 0));
            const mesh = BABYLON.MeshBuilder.CreateSphere('ed-light', { diameter: 26, segments: 8 }, S.scene);
            mesh.parent = node;
            mesh.isPickable = false;
            const mat = new BABYLON.StandardMaterial('ed-light', S.scene);
            mat.disableLighting = true;
            mat.emissiveColor = l.color != null ? World3D.hexColor3(l.color) : new BABYLON.Color3(1, 0.75, 0.35);
            mesh.material = mat;
            S.markers.push({ item, node, mesh });
        }
    }

    // --- Gizmo -----------------------------------------------------------------------------------

    function setupGizmo() {
        const gm = S.gizmo = new BABYLON.GizmoManager(S.scene);
        gm.usePointerToAttachGizmos = false;
        const C = (hex) => BABYLON.Color3.FromHexString(hex), colors = { x: C('#f0525f'), y: C('#62d26f'), z: C('#4a90f0') }, hover = C('#ffd24a');
        const paint = (g, color) => { for (const [m, c] of [[g.coloredMaterial, color], [g.hoverMaterial, hover]]) { if (!m) continue; m.disableLighting = true; m.emissiveColor = c; m.diffuseColor = BABYLON.Color3.Black(); m.specularColor = BABYLON.Color3.Black(); } };
        gm.positionGizmoEnabled = gm.rotationGizmoEnabled = gm.scaleGizmoEnabled = true;
        const pg = gm.gizmos.positionGizmo, rg = gm.gizmos.rotationGizmo, sg = gm.gizmos.scaleGizmo;
        for (const g of [pg, rg]) g.updateGizmoRotationToMatchAttachedMesh = false;
        for (const g of [pg, rg, sg]) g.scaleRatio = 1.3;
        for (const a of ['x', 'y', 'z']) { paint(pg[a + 'Gizmo'], colors[a]); paint(rg[a + 'Gizmo'], colors[a]); paint(sg[a + 'Gizmo'], colors[a]); }
        pg.planarGizmoEnabled = true;
        pg.xPlaneGizmo.isEnabled = false;
        pg.zPlaneGizmo.isEnabled = false;
        paint(pg.yPlaneGizmo, colors.y);
        paint(sg.uniformScaleGizmo, C('#e8ecf1'));
        for (const a of ['x', 'z']) { rg[a + 'Gizmo'].isEnabled = false; }
        for (const a of ['x', 'y', 'z']) sg[a + 'Gizmo'].isEnabled = false;
        for (const g of [pg.xGizmo, pg.yGizmo, pg.zGizmo, pg.yPlaneGizmo, rg.yGizmo, sg.uniformScaleGizmo]) {
            g.dragBehavior.onDragObservable.add(() => syncPanelFromNode());
            g.dragBehavior.onDragEndObservable.add(() => commitNode());
        }
        setMode(state.mode);
    }

    function setMode(mode) {
        state.mode = mode;
        if (S.gizmo) {
            const light = S.sel && S.sel.item.light;
            S.gizmo.positionGizmoEnabled = mode === 'move' || !!light;
            S.gizmo.rotationGizmoEnabled = mode === 'rotate' && !light;
            S.gizmo.scaleGizmoEnabled = mode === 'scale' && !light;
            const snap = state.snap;
            const pg = S.gizmo.gizmos.positionGizmo, rg = S.gizmo.gizmos.rotationGizmo;
            if (pg) pg.snapDistance = snap ? 10 : 0;
            if (rg) rg.snapDistance = snap ? Math.PI / 12 : 0;
            if (S.gizmo.gizmos.scaleGizmo) S.gizmo.gizmos.scaleGizmo.snapDistance = snap ? 0.05 : 0;
        }
        for (const b of $('modes').children) b.classList.toggle('active', b.dataset.mode === mode);
    }

    function gizmoHit(e) {
        if (!S.gizmo || !S.sel) return false;
        // (not isHovered: the scene skips the pointer-move picking, so it stays true after a drag)
        const layer = S.gizmo.utilityLayer, r = $('canvas').getBoundingClientRect();
        if (!layer) return false;
        const hit = layer.utilityLayerScene.pick(e.clientX - r.left, e.clientY - r.top, (m) => m.isPickable && m.isEnabled(), false, S.cam);
        return !!(hit && hit.hit);
    }

    // The record as the gizmo left the node.
    function recOfNode() {
        const item = S.sel.item, n = S.sel.root, cell = S.cell, lvl = base();
        const W = lvl.map[0].length, H = lvl.map.length;
        const rec = Object.assign({}, item.rec);
        // its cell: the one it stands in, but a thing at the very edge (a wall prop, a candle on the wall)
        // stays in its own cell — the next one over may be a wall, where an added thing is left out
        const u = n.position.x / cell, v = n.position.z / cell, own = item.rec, near = Math.abs(u - own.i - 0.5) <= 0.56 && Math.abs(v - own.j - 0.5) <= 0.56;
        let i = Math.max(0, Math.min(W - 1, Math.floor(u))), j = Math.max(0, Math.min(H - 1, Math.floor(v)));
        if (near || (!LevelEdits.isFloor(lvl, i, j) && LevelEdits.isFloor(lvl, own.i, own.j))) { i = own.i; j = own.j; }
        rec.i = i;
        rec.j = j;
        if (item.light) {
            rec.dx = round(n.position.x - (i + 0.5) * cell, 1);
            rec.dy = round(n.position.z - (j + 0.5) * cell, 1);
            rec.h = round(Math.max(0, n.position.y), 1);
            return rec;
        }
        rec.dx = round(n.position.x / cell - i - 0.5, 3);
        rec.dy = round(n.position.z / cell - j - 0.5, 3);
        const y = round(n.position.y, 1);
        if (Math.abs(y) > 0.05) rec.y = y; else delete rec.y;
        const yaw = n.rotationQuaternion ? n.rotationQuaternion.toEulerAngles().y : n.rotation.y;
        const [wx, wy] = Explore.DIRS[rec.r || 0], a = normDeg((yaw - Math.atan2(wx, wy)) * 180 / Math.PI);
        if (Math.abs(a) > 0.05) rec.a = round(a, 1); else delete rec.a;
        const s = round(n.scaling.x, 3);
        if (Math.abs(s - 1) > 0.0005) rec.s = s; else delete rec.s;
        return rec;
    }
    const normDeg = (d) => ((d + 180) % 360 + 360) % 360 - 180;

    function commitNode() {
        if (!S.sel) return;
        const item = S.sel.item, rec = recOfNode();
        step('move:' + item.uid, () => writeRec(item, rec), item.uid);
    }

    function syncPanelFromNode() {
        if (S.sel && !S.sel.item.light) updateFields(recOfNode());
        if (S.sel && S.sel.item.light) updateFields(recOfNode());
    }

    // --- Camera ---------------------------------------------------------------------------------

    function resetCamera() {
        const s = base().start || { i: 0, j: 0 }, c = S.dungeon.cellCenter(s.i, s.j);
        S.camState = { x: c.x, y: 260, z: c.y, yaw: Math.PI, pitch: -0.15 };
        standOff(c.x, c.y, [500, 300], 0.15);
    }

    const isOpen = (x, z) => LevelEdits.isFloor(base(), Math.floor(x / S.cell), Math.floor(z / S.cell));

    // Stands the camera off a point where there is floor under it (never inside a wall), looking at it:
    // the first direction that fits, starting with the one it looks in now.
    function standOff(x, z, dists, down) {
        const c = S.camState;
        for (const d of dists) for (const turn of [0, 0.78, -0.78, 1.57, -1.57, 2.36, -2.36, 3.14]) {
            const yaw = c.yaw + turn, px = x - Math.sin(yaw) * d, pz = z - Math.cos(yaw) * d;
            let clear = isOpen(px, pz);
            for (let k = 1; k < 8 && clear; k++) clear = isOpen(px + (x - px) * k / 8, pz + (z - pz) * k / 8);
            if (!clear) continue;
            Object.assign(c, { x: px, z: pz, yaw, y: 300, pitch: -0.1 - down });
            return true;
        }
        Object.assign(c, { x, z: z + 10, y: 420, pitch: -1.2 });
        return false;
    }

    function applyCamera() {
        const c = S.camState, cp = Math.cos(c.pitch), dir = new BABYLON.Vector3(Math.sin(c.yaw) * cp, Math.sin(c.pitch), Math.cos(c.yaw) * cp);
        S.cam.position.set(c.x, c.y, c.z);
        S.cam.setTarget(new BABYLON.Vector3(c.x + dir.x, c.y + dir.y, c.z + dir.z));
    }

    function toggleTop() {
        state.top = !state.top;
        $('top').classList.toggle('active', state.top);
        if (state.top) {
            S.camBack = Object.assign({}, S.camState);
            S.camState = Object.assign({}, S.camState, { pitch: -1.5, yaw: Math.PI, y: Math.max(S.camState.y, 3200) });
            if (state.ceiling) setCeiling(false);
        } else if (S.camBack) { S.camState = Object.assign({}, S.camState, { pitch: -0.3, y: Math.min(S.camState.y, 420) }); setCeiling(true); }
        applyCamera();
    }

    function flyCamera(dt) {
        const c = S.camState, k = S.hold;
        const fast = k.has('ShiftLeft') || k.has('ShiftRight') ? 4 : 1, speed = 1100 * fast * dt * (state.top ? 1.4 : 1);
        let fx = 0, fz = 0, fy = 0;
        const fwd = [Math.sin(c.yaw), Math.cos(c.yaw)], right = [Math.cos(c.yaw), -Math.sin(c.yaw)];
        if (k.has('KeyW')) { fx += fwd[0]; fz += fwd[1]; }
        if (k.has('KeyS')) { fx -= fwd[0]; fz -= fwd[1]; }
        if (k.has('KeyD')) { fx -= right[0]; fz -= right[1]; }
        if (k.has('KeyA')) { fx += right[0]; fz += right[1]; }
        if (k.has('KeyE')) fy += 1;
        if (k.has('KeyQ')) fy -= 1;
        if (!fx && !fz && !fy) return;
        c.x += fx * speed;
        c.z += fz * speed;
        c.y += fy * speed * 0.8;
        applyCamera();
    }

    function focusOn(item) {
        const l = item.rec, cell = S.cell, light = item.light;
        const x = light ? (l.i + 0.5) * cell + (l.dx || 0) : (l.i + 0.5 + (l.dx || 0)) * cell, z = light ? (l.j + 0.5) * cell + (l.dy || 0) : (l.j + 0.5 + (l.dy || 0)) * cell;
        standOff(x, z, [500, 340, 220], 0.3);
        applyCamera();
    }

    // --- Picking and placing --------------------------------------------------------------------

    function ray(e) {
        const r = $('canvas').getBoundingClientRect();
        return S.scene.createPickingRay(e.clientX - r.left, e.clientY - r.top, BABYLON.Matrix.Identity(), S.cam);
    }

    function hitBox(r, b) {
        let tmin = 0, tmax = Infinity;
        for (const k of ['x', 'y', 'z']) {
            const o = r.origin[k], d = r.direction[k];
            if (Math.abs(d) < 1e-9) { if (o < b.min[k] || o > b.max[k]) return -1; continue; }
            let a = (b.min[k] - o) / d, c = (b.max[k] - o) / d;
            if (a > c) { const t = a; a = c; c = t; }
            tmin = Math.max(tmin, a);
            tmax = Math.min(tmax, c);
            if (tmin > tmax) return -1;
        }
        return tmin;
    }

    // How far the first wall or floor is along the ray (nothing behind it is picked unless the ceiling
    // is off).
    function solidDistance(r) {
        if (!S.dungeon.walls || !isOpen(S.cam.position.x, S.cam.position.z)) return Infinity;      // the camera flew into a wall
        const h = S.scene.pickWithRay(r, (m) => m === S.dungeon.walls, false);
        return h && h.hit ? h.distance : Infinity;
    }

    function pickAt(e) {
        const r = ray(e);
        let best = null, bestT = Infinity;
        for (const m of S.markers) {
            const c = m.node.position, d = BABYLON.Vector3.Cross(r.direction, c.subtract(r.origin)).length() / Math.max(1e-6, r.direction.length());
            const t = BABYLON.Vector3.Dot(c.subtract(r.origin), r.direction);
            if (t > 0 && d < 24 && t < bestT) { best = m.item; bestT = t; }
        }
        // by the world boxes first, then by the triangles of those the ray crosses, nearest first: a big
        // thing (an arch, a beam) must not swallow a click on what stands behind its empty corner
        const solid = state.top ? Infinity : solidDistance(r) + 60, hits = [];
        for (const b of S.boxes) { const t = hitBox(r, b); if (t >= 0 && t <= solid) hits.push({ item: b.item, t }); }
        hits.sort((a, b) => a.t - b.t);
        for (const h of hits.slice(0, 14)) {
            if (h.t >= bestT) break;
            const t = hitTriangles(r, h.item, h.t);
            if (t >= 0 && t < bestT && t <= solid) { best = h.item; bestT = t; }
        }
        return best;
    }

    // Where the ray meets the prop's own triangles (-1: it does not); a model has only its box.
    function hitTriangles(r, item, boxT) {
        if (item.rec.t === 'model') return boxT;
        if (S.sel && S.sel.item.uid === item.uid) return hitMeshes(r, S.sel.root ? S.sel.root.getChildMeshes() : []);
        const out = S.arch.buildProps([item.rec], { bare: true });
        const t = hitMeshes(r, out.meshes);
        for (const x of out.roots) x.dispose(false, false);
        return t;
    }

    function hitMeshes(r, meshes) {
        let t = -1;
        for (const m of meshes) {
            m.computeWorldMatrix(true);
            const h = r.intersectsMesh(m, false);
            if (h.hit && (t < 0 || h.distance < t)) t = h.distance;
        }
        return t;
    }

    // Where a ray meets the floor: the cell and the offsets, or null.
    function floorAt(e) {
        const r = ray(e);
        if (Math.abs(r.direction.y) < 1e-6) return null;
        const t = -r.origin.y / r.direction.y;
        if (t <= 0) return null;
        const x = r.origin.x + r.direction.x * t, z = r.origin.z + r.direction.z * t, cell = S.cell;
        const i = Math.floor(x / cell), j = Math.floor(z / cell);
        if (!LevelEdits.isFloor(base(), i, j)) return { wall: true };
        return { i, j, x, z, dx: round(x / cell - i - 0.5, 3), dy: round(z / cell - j - 0.5, 3) };
    }

    // The wall a spot is next to (0 north .. 3 west): the facing of a prop that stands against it.
    function facingOf(i, j, dx, dy) {
        const lvl = base(), near = [[0, 0.5 + dy], [1, 0.5 - dx], [2, 0.5 - dy], [3, 0.5 + dx]];
        near.sort((a, b) => a[1] - b[1]);
        for (const [r] of near) {
            const d = Explore.DIRS[r];
            if (!LevelEdits.isFloor(lvl, i + d[0], j + d[1])) return r;
        }
        return 0;
    }

    function startPlacing(p) {
        state.placing = p;
        for (const b of document.querySelectorAll('.cat .items button')) b.classList.toggle('placing', b.dataset.key === p.key);
        hint(p.name + ': щёлкни по полу, чтобы поставить. Esc отменяет.');
    }

    function stopPlacing() {
        state.placing = null;
        for (const b of document.querySelectorAll('.cat .items button')) b.classList.remove('placing');
        hint('');
    }

    function placeAt(e) {
        const f = floorAt(e);
        if (!f || f.wall) { toast('Здесь стена: щёлкни по полу', true); return; }
        const p = state.placing, id = nextId++;
        let item;
        if (p.light) {
            const rec = { i: f.i, j: f.j, dx: round(f.x - (f.i + 0.5) * S.cell, 1), dy: round(f.z - (f.j + 0.5) * S.cell, 1), h: p.light === 'glow' ? 520 : 150, scale: 1 };
            if (p.light === 'glow') rec.color = 0x9fb0c4;
            rec._id = id;
            step('add light', () => ed().lightAdd.push(rec), 'lightadd' + id);
        } else {
            const rec = Object.assign({ t: p.t, i: f.i, j: f.j, dx: f.dx, dy: f.dy, r: p.t === 'model' ? 0 : facingOf(f.i, f.j, f.dx, f.dy) }, LEVEL_DEFAULTS[p.t] || {});
            if (p.src) rec.src = p.src;
            if (p.t === 'model' && p.s) rec.s = p.s;
            rec._id = id;
            step('add ' + p.t, () => ed().add.push(rec), 'add' + id);
        }
        void item;
        if (!e.shiftKey) stopPlacing();
    }

    // --- Panel ----------------------------------------------------------------------------------

    const fields = new Map();
    function field(label, key, get, set, opt) {
        const row = document.createElement('div');
        row.className = 'row';
        const l = document.createElement('label');
        l.textContent = label;
        const inp = document.createElement('input');
        inp.type = 'number';
        Object.assign(inp, opt || {});
        inp.value = get();
        inp.addEventListener('change', () => { const v = parseFloat(inp.value); if (Number.isFinite(v)) set(v); else inp.value = get(); });
        row.append(l, inp);
        fields.set(key, { inp, get });
        return row;
    }

    function updateFields(rec) {
        for (const [k, f] of fields) if (f.fromRec) f.inp.value = f.fromRec(rec);
        void rec;
    }

    function renderPanel() {
        const box = $('panel');
        fields.clear();
        box.textContent = '';
        const item = S.items.find(x => x.uid === state.sel);
        if (!item) {
            const h = document.createElement('h2');
            h.textContent = 'Ничего не выбрано';
            const n = document.createElement('p');
            n.className = 'note';
            n.textContent = 'Щёлкни по предмету или по шарику света, чтобы выбрать. Слева выбери вещь и щёлкни по полу, чтобы поставить новую. Правки лежат отдельно от собранного яруса и не пропадут, если ярус пересобрать.';
            box.append(h, n, keysNote());
            return;
        }
        const rec = item.rec, name = item.light ? (rec.color != null ? 'Холодный свет' : 'Свеча') : (LEVEL_KIND_NAMES[rec.t] || rec.t);
        const h = document.createElement('h2');
        h.textContent = name;
        const sub = document.createElement('div');
        sub.className = 'sub';
        sub.textContent = (item.light ? 'свет' : rec.t) + ', ' + { gen: 'собранный вместе с ярусом', mod: 'изменён вручную', add: 'добавлен вручную' }[item.origin] + (item.light ? '' : ', клетка ' + rec.i + ',' + rec.j);
        box.append(h, sub);
        const cell = S.cell;
        const px = (r) => item.light ? (r.i + 0.5) * cell + (r.dx || 0) : (r.i + 0.5 + (r.dx || 0)) * cell;
        const pz = (r) => item.light ? (r.j + 0.5) * cell + (r.dy || 0) : (r.j + 0.5 + (r.dy || 0)) * cell;
        const change = (mut) => step('field:' + state.sel, () => writeRec(item, mut(Object.assign({}, item.rec))), item.uid);
        const moveTo = (x, z, r) => {
            const i = Math.floor(x / cell), j = Math.floor(z / cell);
            if (!LevelEdits.isFloor(base(), i, j)) { toast('Там стена', true); renderPanel(); return null; }
            const o = Object.assign({}, r || rec, { i, j });
            if (item.light) { o.dx = round(x - (i + 0.5) * cell, 1); o.dy = round(z - (j + 0.5) * cell, 1); } else { o.dx = round(x / cell - i - 0.5, 3); o.dy = round(z / cell - j - 0.5, 3); }
            return o;
        };
        const add = (label, key, get, set, opt, fromRec) => { const r = field(label, key, get, set, opt); if (fromRec) fields.get(key).fromRec = fromRec; box.append(r); };
        add('Запад-восток, м', 'x', () => round(px(rec) / 100, 2), v => { const o = moveTo(v * 100, pz(rec)); if (o) change(() => o); }, { step: 0.1 }, r => round(px(r) / 100, 2));
        add('Север-юг, м', 'z', () => round(pz(rec) / 100, 2), v => { const o = moveTo(px(rec), v * 100); if (o) change(() => o); }, { step: 0.1 }, r => round(pz(r) / 100, 2));
        if (item.light) {
            add('Высота, см', 'y', () => rec.h != null ? rec.h : 140, v => change(r => { r.h = Math.max(0, v); return r; }), { step: 10, min: 0 }, r => r.h != null ? r.h : 140);
            add('Сила', 'scale', () => rec.scale != null ? rec.scale : 1, v => change(r => { r.scale = Math.max(0, Math.min(10, v)); return r; }), { step: 0.1, min: 0, max: 10 });
            if (rec.color != null) {
                const row = document.createElement('div');
                row.className = 'row';
                const l = document.createElement('label');
                l.textContent = 'Цвет';
                const c = document.createElement('input');
                c.type = 'color';
                c.value = '#' + rec.color.toString(16).padStart(6, '0');
                c.addEventListener('change', () => change(r => { r.color = parseInt(c.value.slice(1), 16); return r; }));
                row.append(l, c);
                box.append(row);
            }
        } else {
            add('Над полом, см', 'y', () => rec.y || 0, v => change(r => { if (Math.abs(v) < 0.05) delete r.y; else r.y = v; return r; }), { step: 10 }, r => r.y || 0);
            add('Поворот, градусы', 'rot', () => round(normDeg((rec.r || 0) * 90 + (rec.a || 0)), 1), v => change(r => { const a = normDeg(v - (r.r || 0) * 90); if (Math.abs(a) < 0.05) delete r.a; else r.a = round(a, 1); return r; }), { step: 15 }, r => round(normDeg((r.r || 0) * 90 + (r.a || 0)), 1));
            add('Размер', 'size', () => rec.s || 1, v => change(r => { if (Math.abs(v - 1) < 0.0005) delete r.s; else r.s = Math.max(0.05, Math.min(20, v)); return r; }), { step: 0.05, min: 0.05, max: 20 }, r => r.s || 1);
            for (const k of LEVEL_KIND_PARAMS[rec.t] || []) {
                const d = LEVEL_PARAMS[k];
                add(d.label, 'p' + k, () => rec[k] != null ? rec[k] : '', v => change(r => { r[k] = v; return r; }), { step: d.step, min: d.min, max: d.max });
            }
        }
        const btns = document.createElement('div');
        btns.className = 'btns';
        const btn = (text, fn, title) => { const b = document.createElement('button'); b.textContent = text; b.title = title || ''; b.addEventListener('click', fn); btns.append(b); return b; };
        btn('К предмету', () => focusOn(item), 'F');
        btn('Копия', duplicate, 'Ctrl+D');
        btn('Удалить', remove, 'Del');
        if (!item.light) btn('На пол', () => change(r => { delete r.y; return r; }));
        if (item.origin === 'mod') btn('Вернуть как было', () => step('revert', () => { const e = ed(); delete (item.light ? e.lightMod : e.mod)[item.key]; }, item.uid));
        box.append(btns, keysNote());
        updateStatus();
    }

    function keysNote() {
        const n = document.createElement('p');
        n.className = 'note';
        n.textContent = 'Камера: правая кнопка мыши крутит взгляд, W A S D летать, E Q вверх и вниз, Shift быстрее, колесо вперёд и назад. Предмет: 1 двигать, 2 крутить, 3 размер, F к предмету, Ctrl+D копия, Del удалить. T вид сверху, C потолок, G привязка, Ctrl+S сохранить.';
        return n;
    }

    function duplicate() {
        const item = S.items.find(x => x.uid === state.sel);
        if (!item) return;
        const rec = Object.assign({}, strip(item.rec), { _id: nextId++ }), cell = S.cell;
        if (item.light) { rec.dx = (rec.dx || 0) + 60; } else { rec.dx = round((rec.dx || 0) + 0.12, 3); }
        const list = item.light ? 'lightAdd' : 'add';
        step('copy', () => ed()[list].push(rec), (item.light ? 'lightadd' : 'add') + rec._id);
        void cell;
    }

    function remove() {
        const item = S.items.find(x => x.uid === state.sel);
        if (!item) return;
        step('delete', () => removeItem(item), '');
    }

    // --- Catalog ---------------------------------------------------------------------------------

    function renderCatalog(models) {
        const host = $('catalog'), q = $('search').value.trim().toLowerCase();
        host.textContent = '';
        const group = (title, items) => {
            const list = items.filter(x => !q || x.name.toLowerCase().includes(q) || (x.t || '').includes(q));
            if (!list.length) return;
            const g = document.createElement('div');
            g.className = 'cat';
            const h = document.createElement('h3');
            h.textContent = title;
            h.addEventListener('click', () => g.classList.toggle('closed'));
            const box = document.createElement('div');
            box.className = 'items';
            for (const it of list) {
                const b = document.createElement('button');
                b.textContent = it.name;
                b.dataset.key = it.key;
                b.addEventListener('click', () => state.placing && state.placing.key === it.key ? stopPlacing() : startPlacing(it));
                box.append(b);
            }
            g.append(h, box);
            host.append(g);
        };
        for (const [title, kinds] of LEVEL_CATALOG) group(title, Object.keys(kinds).map(t => ({ key: 'k:' + t, t, name: kinds[t] })));
        group('Свет', [{ key: 'light:candle', light: 'candle', name: 'Свеча (тёплый свет)' }, { key: 'light:glow', light: 'glow', name: 'Холодный свет' }]);
        group('Модели из assets/models', (models || S.models || []).map(src => ({ key: 'model:' + src, t: 'model', src, s: 1, name: src.split('/').pop() })));
        for (const b of document.querySelectorAll('.cat .items button')) b.classList.toggle('placing', !!state.placing && b.dataset.key === state.placing.key);
    }

    // --- Header, look, save ----------------------------------------------------------------------

    function setCeiling(on) {
        const c = S.dungeon.ceiling;
        for (const m of Array.isArray(c) ? c : [c]) if (m) m.setEnabled(on);
    }

    function applyLook() {
        setCeiling(state.ceiling);
        S.scene.fogMode = state.fog ? BABYLON.Scene.FOGMODE_EXP2 : BABYLON.Scene.FOGMODE_NONE;
        const h = S.dungeon.view.hemi;
        if (h && S.hemi) {
            h.intensity = state.bright ? 0.85 : S.hemi.i;
            h.diffuse = state.bright ? new BABYLON.Color3(1, 1, 1) : S.hemi.c;
        }
    }

    function updateStatus() {
        const n = S.items.filter(x => x.origin !== 'gen').length;
        const s = $('status');
        s.textContent = dirty() ? 'Есть несохранённые правки (' + n + ')' : 'Сохранено (' + n + ' правок)';
        s.classList.toggle('dirty', dirty());
        $('save').disabled = !dirty();
        $('undo').disabled = !EditHistory.undoStack.length;
        $('redo').disabled = !EditHistory.redoStack.length;
    }

    let toastT = 0;
    function toast(text, bad) {
        const t = $('toast');
        t.textContent = text;
        t.className = 'on' + (bad ? ' bad' : '');
        clearTimeout(toastT);
        toastT = setTimeout(() => { t.className = ''; }, 2600);
    }
    const hint = (text) => { $('hint').textContent = text || (state.placing ? '' : 'Щёлкни по предмету, чтобы выбрать.'); };

    async function save() {
        try {
            const r = await fetch('/api/save-levels', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ edits: payload() }) });
            if (!r.ok) throw new Error(r.status === 404 ? 'нет сервера редактора: запусти levels.bat' : 'HTTP ' + r.status);
            const d = await r.json();
            if (!d.ok) throw new Error((d.where ? d.where + ': ' : '') + d.error);
            state.saved = fingerprint();
            toast('Сохранено. Обнови игру (F5), и ярус будет таким.');
            updateStatus();
        } catch (e) { toast('Не сохранилось: ' + e.message, true); }
    }

    function undo() { if (EditHistory.undo()) updateStatus(); else toast('Отменять нечего'); }
    function redo() { if (EditHistory.redo()) updateStatus(); }

    // --- Boot ------------------------------------------------------------------------------------

    function bindUi() {
        const tier = $('tier');
        for (const n of Object.keys(LEVEL_TIERS)) {
            const o = document.createElement('option');
            o.value = n;
            o.textContent = 'Ярус ' + n + ' · ' + LEVEL_TIERS[n].name;
            tier.append(o);
        }
        tier.addEventListener('change', () => { state.tier = +tier.value; state.sel = ''; EditHistory.undoStack = []; EditHistory.redoStack = []; open(false); });
        for (const b of $('variant').children) b.addEventListener('click', () => { state.variant = b.dataset.v; state.sel = ''; for (const x of $('variant').children) x.classList.toggle('active', x === b); open(false); });
        $('variant').children[0].classList.add('active');
        for (const b of $('modes').children) b.addEventListener('click', () => setMode(b.dataset.mode));
        $('snap').addEventListener('change', (e) => { state.snap = e.target.checked; setMode(state.mode); });
        $('ceiling').addEventListener('change', (e) => { state.ceiling = e.target.checked; applyLook(); });
        $('fog').addEventListener('change', (e) => { state.fog = e.target.checked; applyLook(); });
        $('bright').addEventListener('change', (e) => { state.bright = e.target.checked; applyLook(); });
        $('top').addEventListener('click', toggleTop);
        $('undo').addEventListener('click', undo);
        $('redo').addEventListener('click', redo);
        $('save').addEventListener('click', save);
        $('search').addEventListener('input', () => renderCatalog());
        window.addEventListener('beforeunload', (e) => { if (dirty()) { e.preventDefault(); e.returnValue = ''; } });
    }

    function bindPointer() {
        const canvas = $('canvas');
        let look = null, press = null;
        canvas.addEventListener('contextmenu', (e) => e.preventDefault());
        canvas.addEventListener('pointerdown', (e) => {
            canvas.focus();
            if (e.button === 2) { look = { x: e.clientX, y: e.clientY }; canvas.setPointerCapture(e.pointerId); return; }
            if (e.button === 0 && !gizmoHit(e)) press = { x: e.clientX, y: e.clientY };
        });
        canvas.addEventListener('pointermove', (e) => {
            if (!look) return;
            const c = S.camState;
            c.yaw -= (e.clientX - look.x) * 0.005;
            c.pitch = Math.max(-1.55, Math.min(1.2, c.pitch - (e.clientY - look.y) * 0.005));
            look = { x: e.clientX, y: e.clientY };
            applyCamera();
        });
        canvas.addEventListener('pointerup', (e) => {
            if (e.button === 2) { look = null; return; }
            if (e.button !== 0 || !press) return;
            const moved = Math.hypot(e.clientX - press.x, e.clientY - press.y);
            press = null;
            if (moved > 5 || S.busyNow) return;
            if (state.placing) { placeAt(e); return; }
            const item = pickAt(e);
            select(item ? item.uid : '');
        });
        canvas.addEventListener('wheel', (e) => {
            e.preventDefault();
            const c = S.camState, cp = Math.cos(c.pitch), d = -Math.sign(e.deltaY) * 180 * (e.shiftKey ? 4 : 1);
            c.x += Math.sin(c.yaw) * cp * d;
            c.y += Math.sin(c.pitch) * d;
            c.z += Math.cos(c.yaw) * cp * d;
            applyCamera();
        }, { passive: false });
        const typing = (t) => t && (t.tagName === 'INPUT' && t.type !== 'checkbox' || t.tagName === 'SELECT' || t.tagName === 'TEXTAREA');
        window.addEventListener('keydown', (e) => {
            if (typing(e.target)) { if (e.code === 'Escape') e.target.blur(); if (!(e.ctrlKey && e.code === 'KeyS')) return; }
            if (e.ctrlKey || e.metaKey) {
                if (e.code === 'KeyS') { e.preventDefault(); save(); } else if (e.code === 'KeyD') { e.preventDefault(); duplicate(); } else if (e.code === 'KeyY') { e.preventDefault(); redo(); } else if (e.code === 'KeyZ') { e.preventDefault(); if (e.shiftKey) redo(); else undo(); }
                return;
            }
            if (e.repeat && ['Digit1', 'Digit2', 'Digit3', 'KeyT', 'KeyC', 'KeyG'].includes(e.code)) return;
            const map = { Digit1: () => setMode('move'), Digit2: () => setMode('rotate'), Digit3: () => setMode('scale'), KeyT: toggleTop,
                KeyC: () => { state.ceiling = !state.ceiling; $('ceiling').checked = state.ceiling; applyLook(); },
                KeyG: () => { state.snap = !state.snap; $('snap').checked = state.snap; setMode(state.mode); },
                KeyF: () => { const it = S.items.find(x => x.uid === state.sel); if (it) focusOn(it); },
                Delete: remove, Backspace: remove, Escape: () => { if (state.placing) stopPlacing(); else select(''); } };
            if (map[e.code]) { e.preventDefault(); map[e.code](); return; }
            S.hold.add(e.code);
        });
        window.addEventListener('keyup', (e) => S.hold.delete(e.code));
        window.addEventListener('blur', () => S.hold.clear());
    }

    function loop() {
        let last = performance.now();
        World3D.engine.runRenderLoop(() => {
            const now = performance.now(), dt = Math.min(0.1, (now - last) / 1000);
            last = now;
            if (S.dungeon && S.camState && S.cam) { flyCamera(dt); S.dungeon.update(dt); World3D.renderFrame(); }
        });
    }

    async function main() {
        const canvas = $('canvas');
        canvas.tabIndex = 0;
        if (!World3D.init(canvas)) { $('busy').textContent = '3D недоступен: нет WebGL или libs/babylon.js'; $('busy').classList.add('on'); return; }
        loadEdits();
        bindUi();
        bindPointer();
        EditHistory.undoStack = [];
        const record = EditHistory.record.bind(EditHistory);
        EditHistory.record = (...a) => { record(...a); updateStatus(); };
        try { S.models = (await (await fetch('/api/models')).json()).models || []; } catch (e) { S.models = []; }
        renderCatalog();
        loop();
        new ResizeObserver(() => World3D.resize()).observe($('view'));
        await open(false);
        updateStatus();
        hint('');
        window.__EDITOR__ = { state, S, select, step, effective, save, undo, redo, placeAt, startPlacing };
        document.documentElement.dataset.ready = '1';
    }

    main();
})();
