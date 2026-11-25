// levels.js — the level editor's page: the tier's own scene (Dungeon3D, Arch3D, Props3D, as in the game)
// dressed and rebuilt by hand. What is changed lives in state.edits (the same shape as LEVEL_EDITS,
// js/LevelEdits.js); the generated level under it is never touched. Two ways to work:
//   «Вещи»  — props and lights (placed from the catalog), chests, barrels and crates, levers and hidden
//             buttons, doors, the rooms' guards: picked by a click, moved, turned, copied, removed;
//   «Стены» — floors and walls painted cell by cell on a plan from above, a room's vault height and its
//             walls pulled in.
// Props are drawn in merged chunks (a few draw calls, fast); only the selected one is its own node under
// the gizmo. A change of the level itself (walls, rooms, doors, a new light, a way up into a house) opens the
// tier again (a second); a moved prop redraws its chunk, a moved chest, lever, guard or light is put where it
// stands now. Every edit is one step of the history.
(() => {
    const $ = (id) => document.getElementById(id);
    const CHUNK = 6;                                  // cells per chunk side
    const round = (v, n) => { const k = 10 ** n, x = Math.round(v * k) / k; return Object.is(x, -0) ? 0 : x; };
    const clone = (x) => JSON.parse(JSON.stringify(x));
    const STRUCT = ['cells', 'rooms', 'loot', 'spots', 'gates', 'doors', 'dummies'];
    const emptyEd = () => ({ add: [], mod: {}, del: [], lightAdd: [], lightMod: {}, lightDel: [], cells: {}, rooms: {}, loot: {}, spots: {}, gates: {}, doors: {}, dummies: {} });
    const SIDES = ['север', 'восток', 'юг', 'запад'], SIDE_KEYS = ['n', 'e', 's', 'w'];
    const LOOK_NAMES = { chest: 'Сундук', crate: 'Ящик контракта', sack: 'Мешок логова', barrel: 'Бочка с добычей', box: 'Ящик с добычей' };
    const FOE_NAMES = { shnyr: 'Шнырь', rotter: 'Гнилец', tibo: 'Тибо' };

    let nextId = 1;
    const state = {
        tier: 1, variant: 'A',
        /** @type {Record<string, any>} */
        edits: {},
        saved: '',
        mode: 'move', snap: true, ceiling: true, fog: false, bright: true, top: false,
        /** what is above this height (cm) is not drawn while the ceiling is off or the view is from above */
        cut: 190,
        /** the floor of the level worked on (Storeys: 0 - its first rows), others are cut off above or left below */
        floor: 0,
        /** the next click puts the selected thing there */
        carry: false,
        /** 'things' | 'walls' */
        work: 'things',
        /** the brush of the walls mode: 'room' picks a room, else a floor character */
        brush: 'room',
        room: '',
        /** @type {any} */
        placing: null,
        sel: '',
        force: false
    };
    const S = { dungeon: null, arch: null, scene: null, cam: null, camState: null, camBack: null, level: null, built: null, world: null, cell: 800, gizmo: null, sig: '',
        items: [], chunks: new Map(), markers: [], boxes: [], sel: null, hemi: null, busy: 0, hold: new Set(), nodes: new Map(), problems: [], stroke: null, hl: null, models: [],
        drag: null, ghost: null, caps: [], oldServer: false };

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
            const o = { add: e.add.map(strip), mod: e.mod, del: e.del, lightAdd: e.lightAdd.map(strip), lightMod: e.lightMod, lightDel: e.lightDel };
            for (const k of STRUCT) if (Object.keys(e[k]).length) o[k] = e[k];
            if (!o.add.length && !o.lightAdd.length && !o.del.length && !o.lightDel.length && !Object.keys(o.mod).length && !Object.keys(o.lightMod).length && !STRUCT.some(k => o[k])) continue;
            out[n] = o;
        }
        return out;
    }
    const fingerprint = () => JSON.stringify(payload());
    const dirty = () => fingerprint() !== state.saved;
    const base = () => LEVEL_TIERS[state.tier][state.variant];
    const built = () => LevelEdits.applyStruct(base(), ed());
    // Floors (Storeys.js): the rows of one under another; a place of the scene is a cell of the floor worked on.
    const rowsOf = () => (S.level && S.level.storeys ? S.level.storeys.rows : 0);
    const floorOf = (j) => (rowsOf() ? Math.floor(j / rowsOf()) : 0);
    const shift = () => state.floor * rowsOf();                       // the first row of the floor
    const foldJ = (j) => j - floorOf(j) * rowsOf();                   // the row of the plan
    const cellJ = (z) => Math.floor(z / S.cell) + shift();            // the row under a z of the scene
    const baseAt = (j) => (S.level && S.level.storeys ? Storeys.baseY(S.level, j) : 0);
    const baseNow = () => baseAt(shift());
    const jOf = (it) => (it.cat === 'gate' ? it.rec.lever.j : it.cat === 'door' ? it.rec.a.j : it.rec.j);
    const onFloor = (it) => floorOf(jOf(it)) === state.floor;
    const isHouse = (p) => typeof HouseWays3D !== 'undefined' && p.t && p.t.startsWith('house_');

    // What is on the tier now: the generated things with their edits, and the added ones.
    function effective() {
        const lvl = base(), L = S.built || built(), e = ed(), del = new Set(e.del), lightDel = new Set(e.lightDel), out = [];
        const item = (cat, o) => out.push(Object.assign({ cat, light: cat === 'light' }, o));
        const keys = LevelEdits.keysOf(lvl.props, LevelEdits.key);
        (lvl.props || []).forEach((p, k) => {
            if (del.has(keys[k]) || !LevelEdits.isFloor(L, p.i, p.j)) return;
            const mod = e.mod[keys[k]];
            item('prop', { rec: mod || p, key: keys[k], origin: mod ? 'mod' : 'gen', base: p, uid: keys[k] });
        });
        for (const p of e.add) if (LevelEdits.isFloor(L, p.i, p.j)) item('prop', { rec: p, key: '', origin: 'add', uid: 'add' + p._id });
        const lk = LevelEdits.keysOf(lvl.lights, LevelEdits.lightKey);
        (lvl.lights || []).forEach((l, k) => {
            if (lightDel.has(lk[k]) || !LevelEdits.isFloor(L, l.i, l.j)) return;
            const mod = e.lightMod[lk[k]];
            item('light', { rec: mod || l, key: lk[k], origin: mod ? 'mod' : 'gen', base: l, uid: 'light:' + lk[k] });
        });
        for (const l of e.lightAdd) if (LevelEdits.isFloor(L, l.i, l.j)) item('light', { rec: l, key: '', origin: 'add', uid: 'lightadd' + l._id });
        for (const [list, cat, m] of [[L.loot, 'loot', e.loot], [L.spots, 'spot', e.spots]]) {
            const gen = cat === 'loot' ? lvl.loot : lvl.spots;
            (list || []).forEach((x, k) => item(cat, { rec: x, key: x.source, origin: m[x.source] ? 'mod' : 'gen', base: (gen || [])[k], uid: cat + ':' + x.source }));
        }
        (L.gates || []).forEach((g, k) => { if (g.lever && g.kind !== 'bolt') item('gate', { rec: g, key: g.id, origin: e.gates[g.id] ? 'mod' : 'gen', base: (lvl.gates || [])[k], uid: 'gate:' + g.id }); });
        (L.dummies || []).forEach((d, k) => { if (d.room) item('dummy', { rec: d, key: d.room, origin: e.dummies[d.room] ? 'mod' : 'gen', base: (lvl.dummies || [])[k], uid: 'dummy:' + d.room }); });
        const doors = new Set(L.doorsAt || []), secret = new Set(L.secretAt || []), genDoors = new Set(lvl.doorsAt || []), genSecret = new Set(lvl.secretAt || []);
        for (const a of S.world ? S.world.arches : []) {
            const key = a.i + ',' + a.j + '>' + a.ci + ',' + a.cj;
            const now = secret.has(key) ? 'secret' : doors.has(key) ? 'door' : 'none', was = genSecret.has(key) ? 'secret' : genDoors.has(key) ? 'door' : 'none';
            item('door', { rec: { state: now, a }, key, origin: e.doors[key] ? 'mod' : 'gen', base: { state: was, a }, uid: 'door:' + key });
        }
        return out;
    }

    // Change a thing's record: the generated ones become an edit of their own kind, the added ones change in place.
    function writeRec(item, rec) {
        const e = ed();
        if (item.cat === 'prop' || item.cat === 'light') {
            const set = item.light ? e.lightMod : e.mod;
            if (item.origin === 'add') {
                const list = item.light ? e.lightAdd : e.add, k = list.findIndex(x => x._id === item.rec._id);
                if (k >= 0) list[k] = Object.assign({}, rec, { _id: item.rec._id });
            } else if (JSON.stringify(strip(rec)) === JSON.stringify(strip(item.base))) delete set[item.key];
            else set[item.key] = strip(rec);
            return;
        }
        const b = item.base, same = (x, y, ks) => ks.every(k => JSON.stringify(x[k]) === JSON.stringify(y[k]));
        if (item.cat === 'loot' || item.cat === 'spot') {
            const m = item.cat === 'loot' ? e.loot : e.spots, v = { i: rec.i, j: rec.j, dx: round(rec.dx || 0, 3), dy: round(rec.dy || 0, 3), facing: rec.facing || 0, a: round(rec.a || 0, 1) };
            if (same(v, { i: b.i, j: b.j, dx: round(b.dx || 0, 3), dy: round(b.dy || 0, 3), facing: b.facing || 0, a: 0 }, Object.keys(v))) delete m[item.key]; else { if (!v.a) delete v.a; m[item.key] = v; }
        } else if (item.cat === 'gate') {
            const v = { i: rec.lever.i, j: rec.lever.j, dir: rec.lever.dir, hidden: !!rec.lever.hidden, u: round(rec.lever.u || 0, 1), y: round(rec.lever.y || 0, 1) };
            if (same(v, Object.assign({ hidden: false, u: 0, y: 0 }, b.lever), Object.keys(v))) delete e.gates[item.key]; else { if (!v.u) delete v.u; if (!v.y) delete v.y; e.gates[item.key] = { lever: v }; }
        } else if (item.cat === 'dummy') {
            const v = { i: rec.i, j: rec.j, facing: rec.facing || 0 };
            if (same(v, { i: b.i, j: b.j, facing: b.facing || 0 }, Object.keys(v))) delete e.dummies[item.key]; else e.dummies[item.key] = v;
        } else if (item.cat === 'door') {
            if (rec.state === b.state) delete e.doors[item.key]; else e.doors[item.key] = rec.state;
        }
    }

    function removeItem(item) {
        const e = ed();
        if (item.cat !== 'prop' && item.cat !== 'light') return;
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
        if (before === after) return false;
        const sel = selectAfter === undefined ? state.sel : selectAfter;
        const put = (text, pick) => { state.edits = JSON.parse(text); redraw(pick); };
        EditHistory.record(label || null, () => put(before, state.sel), () => put(after, sel));
        state.force = false;
        redraw(sel);
        return true;
    }

    // --- The scene -------------------------------------------------------------------------------

    const chunkKey = (p) => Math.floor(p.i / CHUNK) + ',' + Math.floor(p.j / CHUNK);

    // What makes the scene open again: the level's structure, a light more or less, the ways up into the houses
    // (a chest, a lever, a guard, a light that only moved is put in its new place by placeNodes).
    function signature() {
        const e = ed(), items = effective();
        return JSON.stringify([state.tier, state.variant, e.cells, e.rooms, e.doors, items.filter(x => x.cat === 'gate').map(x => [x.key, !!x.rec.lever.hidden]),
            items.filter(x => x.light).map(x => [x.uid, x.rec.color == null ? '' : x.rec.color, !!x.rec.off]), items.filter(x => x.cat === 'prop' && isHouse(x.rec)).map(x => x.rec)]);
    }

    async function open(keepCam) {
        const n = ++S.busy;
        $('busy').classList.add('on');
        await new Promise(r => setTimeout(r, 30));
        const cam = !!(S.cam && keepCam);          // (the camera stays where it is, or where it was moved meanwhile)
        close();
        S.built = built();
        S.world = null;
        S.level = S.built;
        S.cell = S.built.cell || 800;
        const items = effective(), lights = items.filter(x => x.light), houses = items.filter(x => x.cat === 'prop' && isHouse(x.rec)).map(x => x.rec);
        Flipbook3D.assetBase = '/';
        S.dungeon = new Dungeon3D(Object.assign({}, S.built, { props: houses, lights: lights.map(x => x.rec) }));
        S.world = Explore.build(Object.assign({}, S.built, { props: [] }));
        // the spots of barrels and crates stand in the editor as loot, the game rolls whether they are there
        for (const sp of S.built.spots || []) S.world.loot.push(Object.assign({ room: '' }, sp));
        S.arch = new Arch3D(S.dungeon, S.world);
        S.arch.assetBase = '/';
        S.arch.addSeams(S.world.gates, {});
        S.scene = S.dungeon.scene;
        S.scene.attachControl(true, true, true);
        S.cam = S.dungeon.view.camera;
        if (!cam && !S.camState) S.camState = { x: 0, y: 300, z: 0, yaw: Math.PI, pitch: -0.15 };
        S.cam.fov = 60 * Math.PI / 180;
        S.hemi = S.dungeon.view.hemi ? { i: S.dungeon.view.hemi.intensity, c: S.dungeon.view.hemi.diffuse.clone() } : null;
        setupGizmo();
        buildAll();
        buildMarkers();
        buildNodes();
        S.plan = [];
        S.sig = signature();
        applyLook();
        await S.dungeon.ready;
        S.cam.minZ = 4;
        S.cam.maxZ = 40000;
        if (!cam) resetCamera();
        applyCamera();
        if (n === S.busy) $('busy').classList.remove('on');
        renderFloors();
        buildPlan();
        checkProblems();
        redraw(state.sel);
        renderPanel();
    }

    function close() {
        if (!S.dungeon) return;
        if (S.gizmo) { S.gizmo.attachToNode(null); S.gizmo.dispose(); S.gizmo = null; }
        S.dungeon.view.dispose();
        S.dungeon = S.arch = S.scene = null;
        S.chunks.clear();
        S.nodes.clear();
        S.markers = [];
        S.plan = [];
        S.caps = [];
        S.hl = S.ghost = S.drag = null;
        S.sel = null;
        S.items = [];
    }

    // Read and rebuild what changed: the whole tier (structure, lights, the ways into houses) or the chunks
    // whose content differs; then the selection.
    function redraw(pick) {
        if (!S.arch) return;
        const keepSel = pick !== undefined ? pick : state.sel;
        dropSelection(false);
        state.sel = keepSel;
        S.built = built();
        if (signature() !== S.sig) return void open(true);
        S.level = S.built;
        S.items = effective();
        placeNodes();
        checkProblems();
        const wanted = new Map();
        for (const it of S.items) if (it.cat === 'prop') {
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
        const wanted = new Map();
        for (const it of S.items) if (it.cat === 'prop') {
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

    // The things that are nodes of the level: chests, spots, levers, guards. uid -> { node, meshes }.
    function buildNodes() {
        S.nodes.clear();
        const put = (uid, node) => { if (node) S.nodes.set(uid, { node, meshes: node.getChildMeshes() }); };
        for (const it of S.items) {
            if (it.cat === 'loot' || it.cat === 'spot') { const l = S.arch.loot[it.key]; put(it.uid, l && l.root); } else if (it.cat === 'gate') { const m = S.arch.mechs[it.key]; put(it.uid, m && m.base); }
        }
        (S.level.dummies || []).forEach((d, k) => { const f = S.dungeon.dummies[k]; if (d.room && f) put('dummy:' + d.room, f.root); });
    }

    // Chests, levers, guards and lights where their records say (after an edit, an undo, a drag given up).
    function placeNodes() {
        const cell = S.cell;
        for (const it of S.items) {
            const n = S.nodes.get(it.uid), r = it.rec;
            if (!n) continue;
            n.node.rotationQuaternion = null;
            if (it.cat === 'gate') { n.node.rotation.set(0, 0, 0); S.arch.placeLever(n.node, r.lever); } else if (it.cat === 'dummy') {
                n.node.position.set((r.i + 0.5) * cell, baseAt(r.j), (foldJ(r.j) + 0.5) * cell);
                n.node.rotation.set(0, -Dungeon3D.headingOf(r.facing), 0);
            } else {
                n.node.position.set((r.i + 0.5 + (r.dx || 0)) * cell, baseAt(r.j), (foldJ(r.j) + 0.5 + (r.dy || 0)) * cell);
                n.node.rotation.set(0, Arch3D.lootYaw(r), 0);
            }
        }
        const lights = S.items.filter(x => x.light);
        lights.forEach((it, k) => {
            const r = it.rec, x = (r.i + 0.5) * cell + (r.dx || 0), z = (foldJ(r.j) + 0.5) * cell + (r.dy || 0), b = baseAt(r.j), c = S.dungeon.candles[k], m = S.markers.find(q => q.item.uid === it.uid);
            if (m) { m.item = it; m.node.position.set(x, b + (r.h != null ? r.h : 140), z); m.mesh.setEnabled(onFloor(it)); }
            if (!c) return;
            const scale = r.off ? 0 : (r.scale == null ? 1 : r.scale);
            if (r.color != null) { c.light.position.set(x, b + (r.h != null ? r.h : 300), z); c.light.intensity = S.dungeon.c.torchIntensity * scale; } else {
                const h = b + (r.h != null ? r.h : 140);
                c.light.position.set(x, h + 14, z);
                if (c.flame) c.flame.position.set(x, h + 14, z);
                if (c.wax) c.wax.position.set(x, h, z);
            }
            c.scale = scale;
        });
    }

    const boxOf = (node, meshes) => {
        const min = new BABYLON.Vector3(Infinity, Infinity, Infinity), max = new BABYLON.Vector3(-Infinity, -Infinity, -Infinity);
        for (const m of meshes) { m.computeWorldMatrix(true); const b = m.getBoundingInfo().boundingBox; min.minimizeInPlace(b.minimumWorld); max.maximizeInPlace(b.maximumWorld); }
        return { min, max };
    };

    // The box of a doorway (an arch of the world).
    function archBox(a) {
        const f = S.arch.frame(a), along = Math.abs(f.tx) > 0.5, w = S.arch.OW / 2 + 10, t = 70, oh = S.arch.ohOf(a);
        return { min: new BABYLON.Vector3(f.cx - (along ? w : t), f.y0, f.cy - (along ? t : w)), max: new BABYLON.Vector3(f.cx + (along ? w : t), f.y0 + oh, f.cy + (along ? t : w)) };
    }

    function updateBoxes() {
        S.boxes = [];
        for (const c of S.chunks.values()) S.boxes.push(...c.boxes);
        if (S.sel && S.sel.boxes) S.boxes.push(...S.sel.boxes);
        for (const it of S.items) {
            const n = S.nodes.get(it.uid);
            if (n && n.meshes.length) { const b = boxOf(n.node, n.meshes); S.boxes.push({ item: it, min: b.min, max: b.max, node: n }); }
            if (it.cat === 'door' && state.work === 'things') { const b = archBox(it.rec.a); S.boxes.push({ item: it, min: b.min, max: b.max, door: true }); }
        }
    }

    // The one being edited: its own node, out of its chunk, under the gizmo.
    function makeSelection(item) {
        S.sel = { uid: item.uid, item, root: null, boxes: [] };
        if (item.cat === 'prop') {
            const out = S.arch.buildProps([item.rec], { separate: true, boxes: true });
            S.sel.root = out.roots[0];
            S.sel.boxes = out.boxes.map(b => ({ item, min: b.min, max: b.max }));
            out.onModel = (p, r) => { const b = S.arch.propBox(p, r); S.sel.boxes = [{ item, min: b.min, max: b.max }]; updateBoxes(); };
        } else if (item.cat === 'light') {
            const m = S.markers.find(x => x.item.uid === item.uid);
            S.sel.root = m ? m.node : null;
        } else if (S.nodes.has(item.uid)) S.sel.root = S.nodes.get(item.uid).node;
        highlight(item);
        if (S.sel.root && item.cat !== 'door') S.gizmo.attachToNode(S.sel.root);
        setMode(state.mode);
    }

    // A yellow wire box round what is selected (doors and levers have no gizmo handle of their own size).
    function highlight(item) {
        if (S.hl) { S.hl.dispose(); S.hl = null; }
        let b = null;
        if (item.cat === 'door') b = archBox(item.rec.a);
        else if (item.cat === 'prop') b = S.sel.boxes[0];
        else { const n = S.nodes.get(item.uid); if (n && n.meshes.length) b = boxOf(n.node, n.meshes); }
        if (!b) return;
        const pad = 6, x = b.min.x - pad, y = b.min.y - pad, z = b.min.z - pad, X = b.max.x + pad, Y = b.max.y + pad, Z = b.max.z + pad;
        const q = [[x, y, z], [X, y, z], [X, y, Z], [x, y, Z], [x, Y, z], [X, Y, z], [X, Y, Z], [x, Y, Z]].map(v => new BABYLON.Vector3(v[0], v[1], v[2]));
        const lines = [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 4], [0, 4], [1, 5], [2, 6], [3, 7]].map(([a, c]) => [q[a], q[c]]);
        S.hl = BABYLON.MeshBuilder.CreateLineSystem('ed-hl', { lines }, S.scene);
        S.hl.color = new BABYLON.Color3(1, 0.82, 0.3);
        S.hl.isPickable = false;
        overCut(S.hl.material);
    }

    function dropSelection(rebuild) {
        if (S.hl) { S.hl.dispose(); S.hl = null; }
        dropGhost();
        if (!S.sel) return;
        const s = S.sel;
        if (S.gizmo) S.gizmo.attachToNode(null);
        if (s.item.cat === 'prop' && s.root) {
            for (const m of s.root.getChildMeshes()) { World3D.removeObject(S.dungeon.view, m); m.dispose(); }
            s.root.dispose(false, false);
        }
        S.sel = null;
        if (rebuild) redraw('');
    }

    function select(uid) {
        stopCarry();
        if (state.sel === uid) return;
        state.sel = uid;
        redraw(uid);
    }

    // --- Lights: a small ball at each, picked and dragged like a prop ----------------------------

    function buildMarkers() {
        for (const m of S.markers) { m.node.dispose(); m.mesh.dispose(); }
        S.markers = [];
        for (const item of S.items.filter(x => x.light)) {
            const l = item.rec, node = new BABYLON.TransformNode('ed-light', S.scene), c = S.dungeon.cellCenter(l.i, l.j);
            node.position.set(c.x + (l.dx || 0), baseAt(l.j) + (l.h != null ? l.h : 140), c.y + (l.dy || 0));
            const mesh = BABYLON.MeshBuilder.CreateSphere('ed-light', { diameter: 26, segments: 8 }, S.scene);
            mesh.parent = node;
            mesh.isPickable = false;
            const mat = new BABYLON.StandardMaterial('ed-light', S.scene);
            mat.disableLighting = true;
            mat.emissiveColor = l.color != null ? World3D.hexColor3(l.color) : new BABYLON.Color3(1, 0.75, 0.35);
            mesh.material = overCut(mat);
            mesh.setEnabled(onFloor(item));
            S.markers.push({ item, node, mesh });
        }
    }

    // --- Gizmo -----------------------------------------------------------------------------------

    function setupGizmo() {
        const gm = S.gizmo = new BABYLON.GizmoManager(S.scene, 2);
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
            const cat = S.sel ? S.sel.item.cat : 'prop', turns = cat !== 'light' && cat !== 'door', sizes = cat === 'prop', flat = cat === 'loot' || cat === 'spot' || cat === 'dummy';
            S.gizmo.positionGizmoEnabled = mode === 'move' || (mode === 'rotate' && !turns) || (mode === 'scale' && !sizes);
            S.gizmo.rotationGizmoEnabled = mode === 'rotate' && turns;
            S.gizmo.scaleGizmoEnabled = mode === 'scale' && sizes;
            const pg = S.gizmo.gizmos.positionGizmo, rg = S.gizmo.gizmos.rotationGizmo;
            if (pg) { pg.snapDistance = state.snap ? 10 : 0; if (pg.yGizmo) pg.yGizmo.isEnabled = !flat; }
            // a guard and a lever have four sides, the rest turn freely
            if (rg) rg.snapDistance = cat === 'dummy' || cat === 'gate' ? Math.PI / 2 : state.snap ? Math.PI / 12 : 0;
            if (S.gizmo.gizmos.scaleGizmo) S.gizmo.gizmos.scaleGizmo.snapDistance = state.snap ? 0.05 : 0;
        }
        for (const b of $('modes').children) b.classList.toggle('active', b.dataset.mode === mode);
    }

    // The mode chosen by hand: says so when the selected thing cannot be turned or sized.
    function pickMode(mode) {
        setMode(mode);
        const cat = S.sel ? S.sel.item.cat : '';
        if (mode === 'rotate' && (cat === 'light' || cat === 'door')) toast(cat === 'light' ? 'Свет не крутится, его можно только двигать' : 'Проём не крутится');
        else if (mode === 'scale' && cat && cat !== 'prop') toast('Размер меняется только у предметов');
    }

    function gizmoHit(e) {
        if (!S.gizmo || !S.sel) return false;
        // (not isHovered: the scene skips the pointer-move picking, so it stays true after a drag)
        const layer = S.gizmo.utilityLayer, r = $('canvas').getBoundingClientRect();
        if (!layer) return false;
        const hit = layer.utilityLayerScene.pick(e.clientX - r.left, e.clientY - r.top, (m) => m.isPickable && m.isEnabled(), false, S.cam);
        return !!(hit && hit.hit);
    }

    // Which cell a point stands in: its own, or (a thing at the very edge, in front of a wall) the one it came from.
    function cellOf(x, z, own) {
        const lvl = S.level, cell = S.cell, W = lvl.map[0].length, H = lvl.map.length, u = x / cell, v = z / cell + shift();
        const near = own && Math.abs(u - own.i - 0.5) <= 0.56 && Math.abs(v - own.j - 0.5) <= 0.56;
        let i = Math.max(0, Math.min(W - 1, Math.floor(u))), j = Math.max(0, Math.min(H - 1, Math.floor(v)));
        if (near || (own && !LevelEdits.isFloor(lvl, i, j) && LevelEdits.isFloor(lvl, own.i, own.j))) { i = own.i; j = own.j; }
        return { i, j };
    }

    // The record as the gizmo left the node; null — it does not stand there.
    function recOfNode() {
        const item = S.sel.item, n = S.sel.root, cell = S.cell, rec = Object.assign({}, item.rec);
        const yaw = n.rotationQuaternion ? n.rotationQuaternion.toEulerAngles().y : n.rotation.y;
        if (item.cat === 'gate') {
            const L = rec.lever;
            if (state.mode === 'rotate') {
                // turned: the wall of the same cell it looks at now (the nearest one that is there)
                const off = (d) => Math.abs(normDeg((yaw - Math.atan2(Explore.DIRS[d][0], Explore.DIRS[d][1])) * 180 / Math.PI));
                const d = [0, 1, 2, 3].filter(q => S.dungeon.wallAt(L.i, L.j, q) != null).sort((a, b) => off(a) - off(b))[0];
                if (d == null) return null;
                rec.lever = Object.assign({}, L, { dir: d }, d === L.dir ? {} : { u: 0 });
                return rec;
            }
            // moved: the wall nearest to where it was let go, in any room or passage
            const spot = nearestSpot(n.position.x, n.position.z);
            if (!spot) return null;
            rec.lever = Object.assign({}, L, spot, { y: round(Math.max(-90, Math.min(80, n.position.y - baseNow())), 1) });
            return rec;
        }
        const at = cellOf(n.position.x, n.position.z, item.rec);
        rec.i = at.i;
        rec.j = at.j;
        if (item.light) {
            rec.dx = round(n.position.x - (at.i + 0.5) * cell, 1);
            rec.dy = round(n.position.z - (foldJ(at.j) + 0.5) * cell, 1);
            rec.h = round(Math.max(0, n.position.y - baseNow()), 1);
            return rec;
        }
        rec.dx = round(n.position.x / cell - at.i - 0.5, 3);
        rec.dy = round(n.position.z / cell - foldJ(at.j) - 0.5, 3);
        if (item.cat === 'loot' || item.cat === 'spot') {
            if (!LevelEdits.isFloor(S.level, at.i, at.j)) return null;
            // never into the wall of its cell: the hero opens it from there
            const lim = (dir) => { const w = S.dungeon.wallAt(at.i, at.j, dir); return w == null ? Infinity : (w - 34) / cell; };
            rec.dx = round(Math.max(-lim(3), Math.min(lim(1), rec.dx)), 3);
            rec.dy = round(Math.max(-lim(0), Math.min(lim(2), rec.dy)), 3);
            if (state.mode === 'rotate') {
                const deg = yaw * 180 / Math.PI, q = Math.round(-deg / 90);
                rec.facing = ((q % 4) + 4) % 4;
                rec.a = round(normDeg(deg + q * 90), 1);
            }
            return rec;
        }
        if (item.cat === 'dummy') {
            const room = S.level.rooms.find(r => r.id === item.key);
            if (state.mode === 'rotate') rec.facing = [0, 1, 2, 3].map(d => [d, Math.abs(normDeg((-yaw - Dungeon3D.headingOf(d)) * 180 / Math.PI))]).sort((a, b) => a[1] - b[1])[0][0];
            return LevelEdits.isFloor(S.level, at.i, at.j) && room && at.i >= room.i && at.i < room.i + room.w && at.j >= room.j && at.j < room.j + room.h ? rec : null;
        }
        const y = round(n.position.y - baseNow(), 1);
        if (Math.abs(y) > 0.05) rec.y = y; else delete rec.y;
        const [wx, wy] = Explore.DIRS[rec.r || 0], a = normDeg((yaw - Math.atan2(wx, wy)) * 180 / Math.PI);
        if (Math.abs(a) > 0.05) rec.a = round(a, 1); else delete rec.a;
        const s = round(n.scaling.x, 3);
        if (Math.abs(s - 1) > 0.0005) rec.s = s; else delete rec.s;
        return rec;
    }
    const normDeg = (d) => ((d + 180) % 360 + 360) % 360 - 180;

    const WHY_NOT = { gate: 'Здесь рядом нет стены: рычагу нужна стена', dummy: 'Враг остаётся в своей комнате', loot: 'Там стена', spot: 'Там стена' };

    function commitNode() {
        if (!S.sel) return;
        const item = S.sel.item, rec = recOfNode();
        dropGhost();
        if (!rec) { toast(WHY_NOT[item.cat] || 'Так нельзя', true); redraw(item.uid); return; }
        // where it was let go can be where it already is (a lever on the same spot of the wall): put it back
        if (!step('move:' + item.uid, () => writeRec(item, rec), item.uid)) redraw(item.uid);
    }

    function syncPanelFromNode() {
        if (!S.sel) return;
        const rec = recOfNode(), cat = S.sel.item.cat;
        if (cat === 'gate') { if (rec) showGhost(rec.lever); return; }
        if (cat === 'prop' || cat === 'light' || (rec && cat !== 'dummy')) updateFields(rec);
    }

    // The wall nearest to a point of the map, in any room or passage: { i, j, dir, u }, or null.
    function nearestSpot(x, z) {
        const cell = S.cell, ci = Math.floor(x / cell), cj = cellJ(z);
        let best = null, bd = Infinity;
        for (let j = cj - 2; j <= cj + 2; j++) for (let i = ci - 2; i <= ci + 2; i++) {
            if (!LevelEdits.isFloor(S.level, i, j)) continue;
            const c = S.dungeon.cellCenter(i, j);
            for (let dir = 0; dir < 4; dir++) {
                const at = S.dungeon.wallAt(i, j, dir);
                if (at == null) continue;
                const [nx, nz] = Explore.DIRS[dir], [tx, tz] = Explore.DIRS[(dir + 1) % 4], [lo, hi] = S.dungeon.wallSpan(i, j, dir);
                if (hi < lo) continue;
                const u = Math.max(lo, Math.min(hi, (x - c.x) * tx + (z - c.y) * tz)), d = Math.hypot(c.x + nx * at + tx * u - x, c.y + nz * at + tz * u - z);
                if (d < bd - 0.5) { bd = d; best = { i, j, dir, u: state.snap ? Math.max(lo, Math.min(hi, Math.round(u / 10) * 10)) : round(u, 1) }; }
            }
        }
        return best;
    }

    // Where the lever being dragged by its arrows will hang: a bright plate on that wall.
    function showGhost(lever) {
        if (!S.ghost) {
            const node = new BABYLON.TransformNode('ed-ghost', S.scene), b = BABYLON.MeshBuilder.CreateBox('ed-ghost', { width: 46, height: 80, depth: 22 }, S.scene), m = new BABYLON.StandardMaterial('ed-ghost', S.scene);
            m.disableLighting = true;
            m.emissiveColor = new BABYLON.Color3(1, 0.82, 0.3);
            m.alpha = 0.75;
            b.material = overCut(m);
            b.isPickable = false;
            b.parent = node;
            b.position.set(0, 118, -8);
            S.ghost = { node, mesh: b };
        }
        S.arch.placeLever(S.ghost.node, lever);
    }

    function dropGhost() {
        if (!S.ghost) return;
        S.ghost.mesh.dispose();
        S.ghost.node.dispose();
        S.ghost = null;
    }

    // --- Camera ---------------------------------------------------------------------------------

    function resetCamera() {
        const s = S.level.start || { i: 0, j: 0 }, c = S.dungeon.cellCenter(s.i, s.j);
        state.floor = floorOf(s.j);
        renderFloors();
        S.camState = { x: c.x, y: c.h + 260, z: c.y, yaw: Math.PI, pitch: -0.15 };
        standOff(c.x, c.y, [500, 300], 0.15);
    }

    // Floor under the point, and not inside the stone of a tunnel or of a wall pulled into its room.
    function isOpen(x, z) {
        const cell = S.cell, i = Math.floor(x / cell), j = cellJ(z);
        if (!LevelEdits.isFloor(S.level, i, j)) return false;
        const c = S.dungeon.cellCenter(i, j), u = x - c.x, v = z - c.y, t = S.dungeon.tunnelAt(i, j);
        if (t && Math.abs(u) > t.w / 2 && Math.abs(v) > t.w / 2) return false;
        return [0, 1, 2, 3].every(d => { const w = S.dungeon.wallAt(i, j, d); return w == null || u * Explore.DIRS[d][0] + v * Explore.DIRS[d][1] <= w; });
    }

    // The height to look from at a point: under the vault of the place.
    function eyeAt(x, z) {
        const i = Math.floor(x / S.cell), j = cellJ(z), t = S.dungeon.tunnelAt(i, j);
        return baseNow() + Math.min(300, (t ? t.v : S.dungeon.vaultOf(i, j)) - 50);
    }

    // Stands the camera off a point where there is floor under it (never inside a wall), looking at it:
    // the first direction that fits, starting with the one it looks in now.
    function standOff(x, z, dists, down) {
        const c = S.camState, cell = S.cell, home = roomAt(Math.floor(x / cell), cellJ(z));
        for (const d of dists) for (const turn of [0, 0.78, -0.78, 1.57, -1.57, 2.36, -2.36, 3.14]) {
            const yaw = c.yaw + turn, px = x - Math.sin(yaw) * d, pz = z - Math.cos(yaw) * d;
            // in the same room: a doorway's wall stands between two rooms, cells alone do not show it
            let clear = isOpen(px, pz) && roomAt(Math.floor(px / cell), cellJ(pz)) === home;
            for (let k = 1; k < 8 && clear; k++) clear = isOpen(px + (x - px) * k / 8, pz + (z - pz) * k / 8);
            if (!clear) continue;
            Object.assign(c, { x: px, z: pz, yaw, y: eyeAt(px, pz), pitch: -0.1 - down });
            return true;
        }
        Object.assign(c, { x, z: z + 10, y: eyeAt(x, z), pitch: -1.2 });
        return false;
    }

    function applyCamera() {
        const c = S.camState, cp = Math.cos(c.pitch), dir = new BABYLON.Vector3(Math.sin(c.yaw) * cp, Math.sin(c.pitch), Math.cos(c.yaw) * cp);
        S.cam.position.set(c.x, c.y, c.z);
        S.cam.setTarget(new BABYLON.Vector3(c.x + dir.x, c.y + dir.y, c.z + dir.z));
    }

    function setTop(on) {
        if (on === state.top) return;
        state.top = on;
        $('top').classList.toggle('active', on);
        if (on) {
            S.camBack = Object.assign({}, S.camState);
            S.camState = Object.assign({}, S.camState, { pitch: -1.5, yaw: Math.PI, y: Math.max(S.camState.y, baseNow() + 3200) });
        } else if (S.camBack) S.camState = Object.assign({}, S.camState, { pitch: -0.3, y: Math.min(S.camState.y, baseNow() + 420) });
        applyLook();
        applyCamera();
    }
    const toggleTop = () => setTop(!state.top);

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

    function centerOf(item) {
        const r = item.rec, cell = S.cell;
        if (item.cat === 'door') { const f = S.arch.frame(r.a); return [f.cx, f.cy]; }
        if (item.cat === 'gate') return [(r.lever.i + 0.5) * cell, (foldJ(r.lever.j) + 0.5) * cell];
        return item.light ? [(r.i + 0.5) * cell + (r.dx || 0), (foldJ(r.j) + 0.5) * cell + (r.dy || 0)] : [(r.i + 0.5 + (r.dx || 0)) * cell, (foldJ(r.j) + 0.5 + (r.dy || 0)) * cell];
    }

    function focusOn(item) {
        const [x, z] = centerOf(item);
        if (item.cat === 'gate' && !state.top) {
            // face to face with the wall it hangs on
            const L = item.rec.lever, [nx, nz] = Explore.DIRS[L.dir], at = S.dungeon.wallAt(L.i, L.j, L.dir), p = S.sel && S.sel.root ? S.sel.root.position : { x, z };
            const d = Math.min(380, Math.max(120, (at || 120) * 2 - 60));
            Object.assign(S.camState, { x: p.x - nx * d, z: p.z - nz * d, y: baseNow() + 160, yaw: Math.atan2(nx, nz), pitch: -0.12 });
            applyCamera();
            return;
        }
        if (state.top) Object.assign(S.camState, { x, z: z + 60, y: Math.min(S.camState.y, baseNow() + 3200) }); else standOff(x, z, [500, 340, 220, 120], 0.3);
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

    const isStone = (m) => m.name === 'dungeon-walls' || m.name === 'dungeon-brick';

    // What is above the cut is not there: a ray from above starts at it, one from below ends at it.
    function cutRay(r) {
        if (!cutOn() || Math.abs(r.direction.y) < 1e-6) return { r, from: 0, to: Infinity };
        const t = (baseNow() + state.cut - r.origin.y) / r.direction.y;
        if (r.direction.y < 0 && t > 0) return { r: new BABYLON.Ray(r.origin.add(r.direction.scale(t)), r.direction, r.length), from: t, to: Infinity };
        return { r, from: 0, to: r.direction.y > 0 ? Math.max(0, t) : Infinity };
    }

    // How far the first wall is along the ray (nothing behind it is picked).
    function solidDistance(r) {
        if (!S.dungeon.walls || !isOpen(r.origin.x, r.origin.z)) return Infinity;      // the camera flew into a wall
        const h = S.scene.pickWithRay(r, isStone, false);
        return h && h.hit ? h.distance : Infinity;
    }

    // Where a thing is to be put by a click: a lever — the wall under the cursor (or nearest to the floor there),
    // the rest — the floor. { lever } or { x, z }, or null (a wall, the sky).
    function targetAt(e, item) {
        const { r } = cutRay(ray(e)), t = r.direction.y < -1e-6 ? (baseNow() - r.origin.y) / r.direction.y : Infinity;
        const h = isOpen(r.origin.x, r.origin.z) ? S.scene.pickWithRay(r, isStone, false) : null, wall = h && h.hit ? h.distance : Infinity;
        if (item.cat === 'gate') {
            const d = Math.min(t, wall);
            if (d === Infinity) return null;
            const p = r.origin.add(r.direction.scale(d)), lever = nearestSpot(p.x, p.z);
            return lever ? { lever } : null;
        }
        if (t === Infinity || wall < t - 20) return null;
        const p = r.origin.add(r.direction.scale(t));
        return isOpen(p.x, p.z) ? { x: p.x, z: p.z } : null;
    }

    // "Перенести": the next click puts the selected thing there, in any room.
    function startCarry() {
        const item = S.sel && S.sel.item;
        if (!item || item.cat === 'door') return;
        state.carry = true;
        hint(item.cat === 'gate' ? 'Щёлкни по стене в любом месте яруса: рычаг повиснет там. Лети к нужной комнате как обычно. Esc отменяет.' : 'Щёлкни по полу: вещь встанет туда. Esc отменяет.');
        renderPanel();
    }

    function stopCarry() {
        if (!state.carry) return;
        state.carry = false;
        hint('');
        renderPanel();
    }

    function carryTo(e) {
        const item = S.sel && S.sel.item;
        if (!item) { stopCarry(); return; }
        const to = targetAt(e, item), cell = S.cell;
        if (!to) { toast(item.cat === 'gate' ? 'Щёлкни по стене' : 'Здесь стена: щёлкни по полу', true); return; }
        const rec = Object.assign({}, item.rec);
        if (to.lever) rec.lever = Object.assign({}, rec.lever, to.lever);
        else {
            rec.i = Math.floor(to.x / cell);
            rec.j = cellJ(to.z);
            if (item.light) { rec.dx = round(to.x - (rec.i + 0.5) * cell, 1); rec.dy = round(to.z - (foldJ(rec.j) + 0.5) * cell, 1); } else { rec.dx = round(to.x / cell - rec.i - 0.5, 3); rec.dy = round(to.z / cell - foldJ(rec.j) - 0.5, 3); }
            if (item.cat === 'dummy' && (roomAt(rec.i, rec.j) || {}).id !== item.key) { toast(WHY_NOT.dummy, true); return; }
        }
        state.carry = false;
        hint('');
        if (!step('carry', () => writeRec(item, rec), item.uid)) renderPanel();
    }

    // Dragging the selected thing itself: over the floor (a light at its own height), a lever over the walls.
    function dragStart(e) {
        const item = S.sel.item, n = S.sel.root, p = planePoint(e, n.position.y);
        S.drag = { x: e.clientX, y: e.clientY, on: false, off: item.cat === 'gate' || !p ? null : [n.position.x - p.x, n.position.z - p.z], item };
    }

    function planePoint(e, y) {
        const r = ray(e);
        if (Math.abs(r.direction.y) < 0.02) return null;
        const t = (y - r.origin.y) / r.direction.y;
        return t > 0 && t < 30000 ? r.origin.add(r.direction.scale(t)) : null;
    }

    function dragMove(e) {
        const d = S.drag;
        if (!S.sel || S.sel.item !== d.item || !S.sel.root) { S.drag = null; return; }
        if (!d.on && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 6) return;
        d.on = true;
        if (S.hl) { S.hl.dispose(); S.hl = null; }
        const n = S.sel.root;
        if (d.item.cat === 'gate') {
            const to = targetAt(e, d.item);
            n.rotationQuaternion = null;
            if (to) S.arch.placeLever(n, Object.assign({}, d.item.rec.lever, to.lever));
        } else {
            const p = planePoint(e, n.position.y);
            if (p && d.off) {
                const k = state.snap ? 10 : 1;
                n.position.x = Math.round((p.x + d.off[0]) / k) * k;
                n.position.z = Math.round((p.z + d.off[1]) / k) * k;
            }
        }
        syncPanelFromNode();
        dropGhost();
    }

    function dragEnd() {
        const d = S.drag;
        S.drag = null;
        if (!d || !d.on || !S.sel) return false;
        const mode = state.mode;
        state.mode = 'move';
        const item = S.sel.item, rec = recOfNode();
        state.mode = mode;
        if (!rec) { toast(WHY_NOT[item.cat] || 'Так нельзя', true); redraw(item.uid); return true; }
        if (!step('drag', () => writeRec(item, rec), item.uid)) redraw(item.uid);
        return true;
    }

    function pickAt(e) {
        const whole = ray(e), { r, from, to } = cutRay(whole);
        let best = null, bestT = Infinity;
        // (a light above the cut is drawn all the same; from far away its ball is a few pixels: a wider aim)
        for (const m of S.markers) {
            if (!onFloor(m.item)) continue;
            const c = m.node.position, d = BABYLON.Vector3.Cross(whole.direction, c.subtract(whole.origin)).length() / Math.max(1e-6, whole.direction.length());
            const t = BABYLON.Vector3.Dot(c.subtract(whole.origin), whole.direction);
            if (t > 0 && d < Math.max(24, t * 0.008) && t - from < bestT) { best = m.item; bestT = t - from; }
        }
        // by the world boxes first, then by the triangles of those the ray crosses, nearest first: a big
        // thing (an arch, a beam) must not swallow a click on what stands behind its empty corner
        const solid = Math.min(to, solidDistance(r) + 60), hits = [];
        for (const b of S.boxes) { if (!onFloor(b.item)) continue; const t = hitBox(r, b); if (t >= 0 && t <= solid) hits.push({ b, item: b.item, t }); }
        hits.sort((a, b) => a.t - b.t);
        for (const h of hits.slice(0, 18)) {
            if (h.t >= bestT) break;
            // a doorway is a hole: it answers only where nothing nearer does
            const t = h.b.door ? h.t + 60 : hitTriangles(r, h.b, h.t);
            if (t >= 0 && t < bestT && t <= solid) { best = h.item; bestT = t; }
        }
        return best;
    }

    // Where the ray meets the thing's own triangles (-1: it does not); a model has only its box.
    function hitTriangles(r, b, boxT) {
        const item = b.item;
        if (b.node) return hitMeshes(r, b.node.meshes);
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

    // Where a ray meets the floor: the cell and the offsets (wall: true — the cell is rock), or null.
    function floorAt(e) {
        const r = ray(e);
        if (Math.abs(r.direction.y) < 1e-6) return null;
        const t = (baseNow() - r.origin.y) / r.direction.y;
        if (t <= 0) return null;
        const x = r.origin.x + r.direction.x * t, z = r.origin.z + r.direction.z * t, cell = S.cell;
        const i = Math.floor(x / cell), j = cellJ(z);
        return { i, j, x, z, wall: !LevelEdits.isFloor(S.level, i, j), dx: round(x / cell - i - 0.5, 3), dy: round(z / cell - foldJ(j) - 0.5, 3) };
    }

    // The wall a spot is next to (0 north .. 3 west): the facing of a prop that stands against it.
    function facingOf(i, j, dx, dy) {
        const near = [[0, 0.5 + dy], [1, 0.5 - dx], [2, 0.5 - dy], [3, 0.5 + dx]];
        near.sort((a, b) => a[1] - b[1]);
        for (const [r] of near) {
            const d = Explore.DIRS[r];
            if (!LevelEdits.isFloor(S.level, i + d[0], j + d[1])) return r;
        }
        return 0;
    }

    function startPlacing(p) {
        state.placing = p;
        for (const b of document.querySelectorAll('.cat .items button')) b.classList.toggle('placing', b.dataset.key === p.key);
        hint(p.name + ': щёлкни по полу, чтобы поставить. Shift: поставить ещё. Esc отменяет.');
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
        if (p.light) {
            const rec = { i: f.i, j: f.j, dx: round(f.x - (f.i + 0.5) * S.cell, 1), dy: round(f.z - (foldJ(f.j) + 0.5) * S.cell, 1), h: p.light === 'glow' ? 520 : 150, scale: 1 };
            if (p.light === 'glow') rec.color = 0x9fb0c4;
            rec._id = id;
            step('add light', () => ed().lightAdd.push(rec), 'lightadd' + id);
        } else {
            const rec = Object.assign({ t: p.t, i: f.i, j: f.j, dx: f.dx, dy: f.dy, r: p.t === 'model' ? 0 : facingOf(f.i, f.j, f.dx, f.dy) }, LEVEL_DEFAULTS[p.t] || {});
            if (p.src) rec.src = p.src;
            if (p.t === 'model' && p.s) rec.s = p.s;
            if (isHouse(rec)) {
                // a way up stands against its wall, as high as the room's vault, all of it inside the cell
                const room = S.level.rooms.find(r => f.i >= r.i && f.i < r.i + r.w && f.j >= r.j && f.j < r.j + r.h), D = Explore.DIRS[rec.r];
                rec.dx = D[0] * 0.4;
                rec.dy = D[1] * 0.4;
                rec.h = room && room.vault ? room.vault : S.level.ceiling || 600;
                rec.n = 1;
                rec.v = 0.7;
            }
            rec._id = id;
            step('add ' + p.t, () => ed().add.push(rec), 'add' + id);
        }
        if (!e.shiftKey) stopPlacing();
    }

    // --- Walls: floors and walls cell by cell, a room's vault and its walls pulled in -------------

    const BRUSHES = [['room', 'Выбрать комнату', ''], ['.', 'Пол зала (8 м)', '#c7b58a'], [',', 'Коллектор (4 м)', '#7a9a8a'], [':', 'Главный коллектор (6 м)', '#7ab0a0'], [';', 'Лаз (2,4 м)', '#a08a6a'], ['#', 'Стена', '#6a5a4a']];

    function setWork(work) {
        if (state.work === work) return;
        state.work = work;
        for (const b of $('work').children) b.classList.toggle('active', b.dataset.work === work);
        $('left').classList.toggle('walls', work === 'walls');
        state.sel = '';
        state.room = '';
        stopPlacing();
        setTop(work === 'walls');
        if (work === 'walls') { Object.assign(S.camState, { y: Math.max(S.camState.y, 9000), pitch: -1.5, yaw: Math.PI }); applyCamera(); }
        redraw('');
        renderWalls();
        buildPlan();
        renderPanel();
        hint('');
    }

    function renderWalls() {
        const host = $('brushes');
        host.textContent = '';
        for (const [k, name, color] of BRUSHES) {
            const b = document.createElement('button');
            b.textContent = name;
            b.dataset.brush = k;
            b.className = state.brush === k ? 'placing' : '';
            if (color) { const i = document.createElement('i'); i.style.background = color; b.prepend(i); }
            b.addEventListener('click', () => { state.brush = k; renderWalls(); hint(''); });
            host.append(b);
        }
    }

    // The plan over the walls: a coloured square on every floor cell by its kind, the rooms' names and frames.
    function buildPlan() {
        for (const m of S.plan || []) m.dispose();
        S.plan = [];
        if (state.work !== 'walls' || !S.scene) return;
        const lvl = S.level, cell = S.cell, byCh = {}, j0 = shift(), j1 = rowsOf() ? j0 + rowsOf() : lvl.map.length, base0 = baseNow();
        const put = (m) => { m.isPickable = false; S.plan.push(m); return m; };
        for (let j = j0; j < j1; j++) for (let i = 0; i < lvl.map[j].length; i++) if (LevelEdits.isFloor(lvl, i, j)) (byCh[lvl.map[j][i]] = byCh[lvl.map[j][i]] || []).push([i, j]);
        const flat = (w, d, x, z, color, alpha, y) => {
            const g = BABYLON.MeshBuilder.CreateGround('ed-plan', { width: w, height: d }, S.scene), m = new BABYLON.StandardMaterial('ed-plan', S.scene);
            m.disableLighting = true;
            m.emissiveColor = BABYLON.Color3.FromHexString(color);
            m.alpha = alpha;
            m.backFaceCulling = false;
            m.depthFunction = BABYLON.Constants.ALWAYS;
            g.material = overCut(m);
            g.position.set(x, base0 + y, z);
            return put(g);
        };
        for (const ch of Object.keys(byCh)) {
            const parts = byCh[ch].map(([i, j]) => { const g = BABYLON.MeshBuilder.CreateGround('ed-plan-cell', { width: cell - 24, height: cell - 24 }, S.scene); g.position.set((i + 0.5) * cell, base0 + 8, (foldJ(j) + 0.5) * cell); return g; });
            const m = BABYLON.Mesh.MergeMeshes(parts, true, true), mat = new BABYLON.StandardMaterial('ed-plan', S.scene);
            mat.disableLighting = true;
            mat.emissiveColor = BABYLON.Color3.FromHexString((BRUSHES.find(x => x[0] === ch) || ['', '', '#888888'])[2] || '#888888');
            mat.alpha = 0.4;
            mat.backFaceCulling = false;
            mat.depthFunction = BABYLON.Constants.ALWAYS;
            m.material = overCut(mat);
            put(m);
        }
        for (const r of lvl.rooms || []) {
            if (floorOf(r.j) !== state.floor) continue;
            const sel = r.id === state.room, x0 = r.i * cell + 14, z0 = foldJ(r.j) * cell + 14, x1 = (r.i + r.w) * cell - 14, z1 = (foldJ(r.j) + r.h) * cell - 14, t = sel ? 46 : 26, color = sel ? '#ffd24a' : '#f2e6c8';
            for (const [w, d, x, z] of [[x1 - x0, t, (x0 + x1) / 2, z0], [x1 - x0, t, (x0 + x1) / 2, z1], [t, z1 - z0, x0, (z0 + z1) / 2], [t, z1 - z0, x1, (z0 + z1) / 2]]) flat(w, d, x, z, color, sel ? 0.95 : 0.6, 10);
            const tex = new BABYLON.DynamicTexture('ed-name', { width: 512, height: 96 }, S.scene, true);
            tex.hasAlpha = true;
            tex.drawText(r.name || r.id, null, 64, 'bold 40px Segoe UI, sans-serif', '#fff6dc', 'transparent', true);
            const lab = BABYLON.MeshBuilder.CreateGround('ed-name', { width: 1300, height: 244 }, S.scene), lm = new BABYLON.StandardMaterial('ed-name', S.scene);
            lm.disableLighting = true;
            lm.emissiveTexture = tex;
            lm.opacityTexture = tex;
            lm.emissiveColor = new BABYLON.Color3(1, 1, 1);
            lm.backFaceCulling = false;
            lm.depthFunction = BABYLON.Constants.ALWAYS;
            lab.alphaIndex = 20;
            lab.material = overCut(lm);
            lab.scaling.z = -1;          // seen from above with the north up, a ground's picture is upside down
            lab.position.set((x0 + x1) / 2, base0 + 12, (z0 + z1) / 2);
            put(lab);
        }
    }

    function roomAt(i, j) { return (S.level.rooms || []).find(r => i >= r.i && i < r.i + r.w && j >= r.j && j < r.j + r.h) || null; }

    // A stroke of the brush: the cells passed, drawn over the plan, one step when the mouse is let go.
    function stroke(e, begin) {
        const f = floorAt(e);
        if (!f) return;
        const W = base().map[0].length, H = base().map.length;
        const lo = shift(), hi = rowsOf() ? lo + rowsOf() : H;
        if (f.i < 1 || f.j < lo + 1 || f.i > W - 2 || f.j > hi - 2) return;
        if (begin) S.stroke = { cells: new Map(), boxes: [] };
        if (!S.stroke) return;
        const k = f.i + ',' + f.j;
        if (S.stroke.cells.has(k)) return;
        S.stroke.cells.set(k, state.brush);
        const b = BABYLON.MeshBuilder.CreateBox('ed-brush', { width: S.cell - 16, height: 10, depth: S.cell - 16 }, S.scene), m = new BABYLON.StandardMaterial('ed-brush', S.scene);
        m.disableLighting = true;
        m.emissiveColor = BABYLON.Color3.FromHexString(BRUSHES.find(x => x[0] === state.brush)[2]);
        m.alpha = 0.55;
        m.depthFunction = BABYLON.Constants.ALWAYS;
        b.material = overCut(m);
        b.alphaIndex = 30;
        b.isPickable = false;
        b.position.set((f.i + 0.5) * S.cell, baseNow() + 8, (foldJ(f.j) + 0.5) * S.cell);
        S.stroke.boxes.push(b);
    }

    function endStroke() {
        const s = S.stroke;
        S.stroke = null;
        if (!s) return;
        for (const b of s.boxes) b.dispose();
        const src = base();
        step('cells', () => {
            const e = ed();
            for (const [k, ch] of s.cells) { const [i, j] = k.split(',').map(Number); if (src.map[j][i] === ch) delete e.cells[k]; else e.cells[k] = ch; }
        });
    }

    // The things standing against a wall of a room go with it when the wall is pulled in or pushed back.
    function shiftWall(room, side, delta) {
        const d = SIDE_KEYS.indexOf(side), [dx, dy] = Explore.DIRS[d], cell = S.cell;
        for (const it of S.items) {
            const r = it.rec;
            if (it.cat !== 'prop' && it.cat !== 'light' && it.cat !== 'loot' && it.cat !== 'spot') continue;
            if (r.i < room.i || r.i >= room.i + room.w || r.j < room.j || r.j >= room.j + room.h) continue;
            if ((dx > 0 && r.i !== room.i + room.w - 1) || (dx < 0 && r.i !== room.i) || (dy > 0 && r.j !== room.j + room.h - 1) || (dy < 0 && r.j !== room.j)) continue;
            const along = it.light ? (dx ? r.dx || 0 : r.dy || 0) * (dx || dy) : (dx ? r.dx || 0 : r.dy || 0) * (dx || dy) * cell;
            if (along < 220) continue;
            const o = Object.assign({}, r);
            if (it.light) { o.dx = round((o.dx || 0) - dx * delta, 1); o.dy = round((o.dy || 0) - dy * delta, 1); } else { o.dx = round((o.dx || 0) - dx * delta / cell, 3); o.dy = round((o.dy || 0) - dy * delta / cell, 3); }
            writeRec(it, o);
        }
    }

    function setRoom(id, patch) {
        const room = S.level.rooms.find(r => r.id === id), e = ed();
        step('room:' + id + ':' + Object.keys(patch).join(), () => {
            const cur = Object.assign({}, e.rooms[id]);
            if (patch.vault !== undefined) {
                const gen = base().rooms.find(r => r.id === id).vault, full = base().ceiling || 600;
                if (patch.vault === (gen == null ? full : gen)) delete cur.vault; else cur.vault = patch.vault;
                // the board ceiling, beams and posts are built to the vault: they follow it
                const was = room.vault || full;
                for (const it of S.items) if (it.cat === 'prop' && it.rec.h === was && it.rec.i >= room.i && it.rec.i < room.i + room.w && it.rec.j >= room.j && it.rec.j < room.j + room.h) writeRec(it, Object.assign({}, it.rec, { h: patch.vault }));
            }
            if (patch.inset) {
                const inset = Object.assign({}, cur.inset || {});
                for (const s of Object.keys(patch.inset)) {
                    const was = Number((room.inset || {})[s]) || 0, now = patch.inset[s];
                    shiftWall(room, s, now - was);
                    if (now) inset[s] = now; else delete inset[s];
                }
                if (Object.keys(inset).length) cur.inset = inset; else delete cur.inset;
            }
            if (Object.keys(cur).length) e.rooms[id] = cur; else delete e.rooms[id];
        });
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
    function updateFields(rec) { if (rec) for (const f of fields.values()) if (f.fromRec) f.inp.value = f.fromRec(rec); }
    const el = (tag, cls, text) => { const x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; return x; };
    function chooseRow(label, options, value, set) {
        const row = el('div', 'row'), s = document.createElement('select');
        for (const [v, t] of options) { const o = document.createElement('option'); o.value = v; o.textContent = t; s.append(o); }
        s.value = String(value);
        s.addEventListener('change', () => set(s.value));
        row.append(el('label', '', label), s);
        return row;
    }
    function checkRow(label, on, set) {
        const row = el('label', 'chk line'), c = document.createElement('input');
        c.type = 'checkbox';
        c.checked = on;
        c.addEventListener('change', () => set(c.checked));
        row.append(c, document.createTextNode(label));
        return row;
    }

    function renderPanel() {
        const box = $('panel');
        fields.clear();
        box.textContent = '';
        if (state.work === 'walls') { renderRoomPanel(box); return; }
        const item = S.items.find(x => x.uid === state.sel);
        if (!item) {
            box.append(el('h2', '', 'Ничего не выбрано'), el('p', 'note', 'Щёлкни по вещи: предмет, сундук, бочка, рычаг или кнопка, враг, дверной проём, шарик света. Слева выбери новую вещь и щёлкни по полу. Стены, комнаты и потолок: кнопка "Стены" сверху. Правки лежат отдельно от собранного яруса и не пропадут, если ярус пересобрать.'), keysNote());
            return;
        }
        const rec = item.rec;
        const name = { prop: LEVEL_KIND_NAMES[rec.t] || rec.t, light: rec.color != null ? 'Холодный свет' : 'Свеча', loot: LOOK_NAMES[rec.look] || 'Сундук', spot: LOOK_NAMES[rec.look] || 'Добыча', gate: rec.kind === 'bridge' ? 'Рычаг моста' : rec.lever && rec.lever.hidden ? 'Скрытая кнопка решётки' : 'Рычаг решётки', dummy: 'Враг: ' + (FOE_NAMES[rec.kind] || rec.kind), door: 'Дверной проём' }[item.cat];
        box.append(el('h2', '', name));
        const from = { gen: 'собран вместе с ярусом', mod: 'изменён вручную', add: 'добавлен вручную' }[item.origin];
        box.append(el('div', 'sub', ({ prop: rec.t, light: 'свет', loot: 'сундук', spot: 'место для бочек и ящиков', gate: rec.kind, dummy: 'страж комнаты', door: 'проём' })[item.cat] + ', ' + from + (item.cat === 'prop' || item.cat === 'loot' || item.cat === 'spot' ? ', клетка ' + rec.i + ',' + rec.j : '')));
        const cell = S.cell, light = item.light, flat = item.cat === 'loot' || item.cat === 'spot';
        const change = (mut) => step('field:' + state.sel, () => writeRec(item, mut(Object.assign({}, item.rec))), item.uid);
        const add = (label, key, get, set, opt, fromRec) => { const r = field(label, key, get, set, opt); if (fromRec) fields.get(key).fromRec = fromRec; box.append(r); };
        const px = (r) => light ? (r.i + 0.5) * cell + (r.dx || 0) : (r.i + 0.5 + (r.dx || 0)) * cell;
        const pz = (r) => light ? (foldJ(r.j) + 0.5) * cell + (r.dy || 0) : (foldJ(r.j) + 0.5 + (r.dy || 0)) * cell;
        const moveTo = (x, z) => {
            const i = Math.floor(x / cell), j = cellJ(z);
            if (!LevelEdits.isFloor(S.level, i, j)) { toast('Там стена', true); renderPanel(); return null; }
            const o = Object.assign({}, rec, { i, j });
            if (light) { o.dx = round(x - (i + 0.5) * cell, 1); o.dy = round(z - (foldJ(j) + 0.5) * cell, 1); } else { o.dx = round(x / cell - i - 0.5, 3); o.dy = round(z / cell - foldJ(j) - 0.5, 3); }
            return o;
        };
        if (item.cat === 'prop' || light || flat || item.cat === 'dummy') {
            add('Запад-восток, м', 'x', () => round(px(rec) / 100, 2), v => { const o = moveTo(v * 100, pz(rec)); if (o) change(() => o); }, { step: 0.1 }, r => round(px(r) / 100, 2));
            add('Север-юг, м', 'z', () => round(pz(rec) / 100, 2), v => { const o = moveTo(px(rec), v * 100); if (o) change(() => o); }, { step: 0.1 }, r => round(pz(r) / 100, 2));
        }
        if (flat) add('Довернуть, градусы', 'rot', () => rec.a || 0, v => change(r => { r.a = round(normDeg(v), 1); return r; }), { step: 15 }, r => r.a || 0);
        if (light) {
            add('Высота, см', 'y', () => rec.h != null ? rec.h : 140, v => change(r => { r.h = Math.max(0, v); return r; }), { step: 10, min: 0 }, r => r.h != null ? r.h : 140);
            add('Сила', 'scale', () => rec.scale != null ? rec.scale : 1, v => change(r => { r.scale = Math.max(0, Math.min(10, v)); return r; }), { step: 0.1, min: 0, max: 10 });
            if (rec.color != null) {
                const row = el('div', 'row'), c = document.createElement('input');
                c.type = 'color';
                c.value = '#' + rec.color.toString(16).padStart(6, '0');
                c.addEventListener('change', () => change(r => { r.color = parseInt(c.value.slice(1), 16); return r; }));
                row.append(el('label', '', 'Цвет'), c);
                box.append(row);
            }
        } else if (item.cat === 'prop') {
            add('Над полом, см', 'y', () => rec.y || 0, v => change(r => { if (Math.abs(v) < 0.05) delete r.y; else r.y = v; return r; }), { step: 10 }, r => r.y || 0);
            add('Поворот, градусы', 'rot', () => round(normDeg((rec.r || 0) * 90 + (rec.a || 0)), 1), v => change(r => { const a = normDeg(v - (r.r || 0) * 90); if (Math.abs(a) < 0.05) delete r.a; else r.a = round(a, 1); return r; }), { step: 15 }, r => round(normDeg((r.r || 0) * 90 + (r.a || 0)), 1));
            add('Размер', 'size', () => rec.s || 1, v => change(r => { if (Math.abs(v - 1) < 0.0005) delete r.s; else r.s = Math.max(0.05, Math.min(20, v)); return r; }), { step: 0.05, min: 0.05, max: 20 }, r => r.s || 1);
            for (const k of LEVEL_KIND_PARAMS[rec.t] || []) {
                const d = LEVEL_PARAMS[k], label = (LEVEL_KIND_LABELS[rec.t] || {})[k] || d.label;
                add(label, 'p' + k, () => rec[k] != null ? rec[k] : '', v => change(r => { r[k] = v; return r; }), { step: d.step, min: d.min, max: d.max });
            }
        } else if (flat || item.cat === 'dummy') {
            box.append(chooseRow('Смотрит на', SIDES.map((s, k) => [k, s]), rec.facing || 0, v => change(r => { r.facing = +v; return r; })));
        }
        if (item.cat === 'gate') {
            const L = rec.lever;
            const walls = SIDES.map((s, k) => [k, s]).filter(([k]) => k === L.dir || S.dungeon.wallAt(L.i, L.j, k) != null), [lo, hi] = S.dungeon.wallSpan(L.i, L.j, L.dir);
            box.append(chooseRow('Стена клетки', walls, L.dir, v => change(r => { r.lever = Object.assign({}, r.lever, { dir: +v, u: 0 }); return r; })));
            add('Вдоль стены, см', 'u', () => L.u || 0, v => change(r => { r.lever = Object.assign({}, r.lever, { u: Math.max(lo, Math.min(hi, v)) }); return r; }), { step: 10, min: lo, max: hi });
            add('Выше или ниже, см', 'uy', () => L.y || 0, v => change(r => { r.lever = Object.assign({}, r.lever, { y: Math.max(-90, Math.min(80, v)) }); return r; }), { step: 10, min: -90, max: 80 });
            box.append(checkRow('скрытая кнопка (камень в стене)', !!L.hidden, on => change(r => { r.lever = Object.assign({}, r.lever, { hidden: on }); return r; })));
            box.append(el('p', 'note', 'Рычаг висит на стене, герой дотягивается до него из клетки этой стены. Тащи его мышью по стенам, стрелками или нажми "Перенести" и щёлкни по стене в любой комнате. Открывает: ' + (rec.kind === 'bridge' ? 'мост' : 'решётку') + '. Если рычаг окажется за своим же мостом или решёткой, вверху появится предупреждение.'));
        }
        if (item.cat === 'door') box.append(chooseRow('Проём', [['none', 'пустой проём'], ['door', 'дверь'], ['secret', 'тайная дверь (кладка)']], rec.state, v => change(r => ({ state: v, a: r.a }))));
        if (item.cat === 'dummy') box.append(el('p', 'note', 'Враг стоит посередине клетки и не выходит из своей комнаты.'));
        if (flat) box.append(el('p', 'note', item.cat === 'loot' ? 'Сундук с добычей: содержимое не меняется, меняются место и поворот.' : 'Сундуки и ящики этого места появляются по шансу Луны. Меняются место и поворот.'));
        const btns = el('div', 'btns'), btn = (text, fn, title) => { const b = el('button', '', text); b.title = title || ''; b.addEventListener('click', fn); btns.append(b); return b; };
        btn('К вещи', () => focusOn(item), 'F');
        if (item.cat !== 'door') btn(state.carry ? 'Щёлкни, куда' : 'Перенести', () => (state.carry ? stopCarry() : startCarry()), 'M: следующий щелчок ставит вещь туда, хоть в другую комнату').classList.toggle('active', state.carry);
        if (item.cat === 'prop' || light) { btn('Копия', duplicate, 'Ctrl+D'); btn('Удалить', remove, 'Del'); }
        if (item.cat === 'prop') btn('На пол', () => change(r => { delete r.y; return r; }));
        if (item.origin === 'mod') btn('Вернуть как было', () => step('revert', () => revert(item), item.uid));
        box.append(btns, keysNote());
        updateStatus();
    }

    function revert(item) {
        const e = ed();
        if (item.cat === 'prop') delete e.mod[item.key];
        else if (item.light) delete e.lightMod[item.key];
        else if (item.cat === 'loot') delete e.loot[item.key];
        else if (item.cat === 'spot') delete e.spots[item.key];
        else if (item.cat === 'gate') delete e.gates[item.key];
        else if (item.cat === 'dummy') delete e.dummies[item.key];
        else if (item.cat === 'door') delete e.doors[item.key];
    }

    function renderRoomPanel(box) {
        const room = S.level && state.room ? S.level.rooms.find(r => r.id === state.room) : null;
        if (!room) {
            box.append(el('h2', '', 'Стены и потолок'), el('p', 'note', 'Слева выбери кисть и веди мышью по плану: клетка станет полом или стеной. Клетка 8 на 8 метров. Кисть "Выбрать комнату": щёлкни по комнате, чтобы поднять потолок и придвинуть её стены внутрь (в сантиметрах). Если что-то станет недостижимым, редактор скажет об этом вверху.'), keysNote());
            return;
        }
        const ins = room.inset || {}, gen = base().rooms.find(r => r.id === room.id);
        box.append(el('h2', '', room.name || room.id), el('div', 'sub', 'комната, ' + room.w + ' на ' + room.h + ' клеток, ' + (gen.vault ? 'низкий погреб' : 'зал')));
        box.append(field('Потолок, см', 'vault', () => room.vault || S.level.ceiling || 600, v => setRoom(room.id, { vault: Math.max(200, Math.min(600, Math.round(v))) }), { step: 10, min: 200, max: 600 }));
        box.append(el('div', 'sub', 'Стены внутрь, см (0: на месте)'));
        SIDE_KEYS.forEach((k, n) => box.append(field('Стена ' + SIDES[n], 'in' + k, () => ins[k] || 0, v => setRoom(room.id, { inset: { [k]: Math.max(0, Math.min(320, Math.round(v))) } }), { step: 10, min: 0, max: 320 })));
        box.append(el('p', 'note', 'Стену можно придвинуть до 320 см, вещи у неё сдвинутся вместе с ней. Стены с проёмом не двигаются. Потолок до 600 см: доски, балки и столбы поднимутся вместе с ним.'));
        const btns = el('div', 'btns'), reset = el('button', '', 'Вернуть комнату');
        reset.addEventListener('click', () => step('room reset', () => { const e = ed(); for (const k of SIDE_KEYS) if (ins[k]) shiftWall(room, k, -ins[k]); delete e.rooms[room.id]; }));
        btns.append(reset);
        box.append(btns, keysNote());
        updateStatus();
    }

    function keysNote() {
        return el('p', 'note', 'Камера: правая кнопка мыши крутит взгляд, W A S D летать, E Q вверх и вниз, Shift быстрее, колесо вперёд и назад, средняя кнопка тащит вид. Вещь: 1 двигать, 2 крутить, 3 размер, M перенести щелчком, F к вещи, Ctrl+D копия, Del удалить; выбранную вещь можно тащить мышью. T вид сверху, C срезать потолок, G привязка, Ctrl+S сохранить.');
    }

    function duplicate() {
        const item = S.items.find(x => x.uid === state.sel);
        if (!item || (item.cat !== 'prop' && !item.light)) return;
        const rec = Object.assign({}, strip(item.rec), { _id: nextId++ });
        if (item.light) rec.dx = (rec.dx || 0) + 60; else rec.dx = round((rec.dx || 0) + 0.12, 3);
        const list = item.light ? 'lightAdd' : 'add';
        step('copy', () => ed()[list].push(rec), (item.light ? 'lightadd' : 'add') + rec._id);
    }

    function remove() {
        const item = S.items.find(x => x.uid === state.sel);
        if (!item) return;
        if (item.cat !== 'prop' && !item.light) { toast('Это нельзя удалить: сундуки, рычаги, двери и враги можно только переставлять', true); return; }
        step('delete', () => removeItem(item), '');
    }

    // --- Catalog ---------------------------------------------------------------------------------

    function renderCatalog() {
        const host = $('catalog'), q = $('search').value.trim().toLowerCase();
        host.textContent = '';
        const group = (title, items) => {
            const list = items.filter(x => !q || x.name.toLowerCase().includes(q) || (x.t || '').includes(q));
            if (!list.length) return;
            const g = el('div', 'cat'), h = el('h3', '', title), box = el('div', 'items');
            h.addEventListener('click', () => g.classList.toggle('closed'));
            for (const it of list) {
                const b = el('button', '', it.name);
                b.dataset.key = it.key;
                b.addEventListener('click', () => state.placing && state.placing.key === it.key ? stopPlacing() : startPlacing(it));
                box.append(b);
            }
            g.append(h, box);
            host.append(g);
        };
        for (const [title, kinds] of LEVEL_CATALOG) group(title, Object.keys(kinds).map(t => ({ key: 'k:' + t, t, name: kinds[t] })));
        group('Свет', [{ key: 'light:candle', light: 'candle', name: 'Свеча (тёплый свет)' }, { key: 'light:glow', light: 'glow', name: 'Холодный свет' }]);
        group('Модели из assets/models', (S.models || []).map(src => ({ key: 'model:' + src, t: 'model', src, s: 1, name: src.split('/').pop() })));
        for (const b of document.querySelectorAll('.cat .items button')) b.classList.toggle('placing', !!state.placing && b.dataset.key === state.placing.key);
    }

    // --- Header, look, save ----------------------------------------------------------------------

    // The ceiling off (C), the view from above (T) and the walls mode: everything above the cut is not drawn, the
    // vaults, the boards, the beams and the tops of the walls alike; the stone is shown dark where it is cut.
    const cutOn = () => state.top || !state.ceiling;
    const NO_CUT = new BABYLON.Plane(0, 1, 0, -1e7);
    const overCut = (m) => { if (m) m.clipPlane = NO_CUT; return m; };

    function applyCut() {
        const on = cutOn();
        S.scene.clipPlane = on ? new BABYLON.Plane(0, 1, 0, -(baseNow() + state.cut)) : null;
        if (on && !S.caps.length) buildCaps();
        for (const m of S.caps) { m.setEnabled(on); if (m.name === 'ed-sheet') m.position.y = baseNow() + state.cut - 2; }
        for (const m of S.scene.meshes) if (m.name === 'dungeon-ceiling' || m.name === 'dungeon-sky') m.setEnabled(!on);
        $('cutRow').classList.toggle('on', on);
        $('cut').value = state.cut;
        $('cutText').textContent = state.cut + ' см';
    }

    // The cut stone seen from above: a dark sheet at the height of the cut over the rock, the stone of the tunnels
    // and the walls pulled in; the stone by the doorways shows its inner faces dark.
    function buildCaps() {
        const cell = S.cell, rows = S.level.map, D = S.dungeon, rects = [], dark = new BABYLON.Color3(0.075, 0.062, 0.05);
        const inner = new BABYLON.StandardMaterial('ed-cap', S.scene);
        inner.disableLighting = true;
        inner.emissiveColor = dark;
        inner.cullBackFaces = false;
        for (const src of S.scene.meshes.filter(q => q.name.startsWith('arch-stone'))) {
            const c = src.clone('ed-cap', null);
            c.material = inner;
            c.isPickable = false;
            S.caps.push(c);
        }
        const first = shift(), last = rowsOf() ? first + rowsOf() : rows.length;
        for (let j = first; j < last; j++) for (let i = 0; i < rows[j].length; i++) {
            const x = i * cell, z = foldJ(j) * cell;
            if (rows[j][i] === 'o') continue;                  // the void: the floor below is seen through it
            if (!LevelEdits.isFloor(S.level, i, j)) {
                let n = 1;
                while (i + n < rows[j].length && !LevelEdits.isFloor(S.level, i + n, j) && rows[j][i + n] !== 'o') n++;
                rects.push([x, z, x + n * cell, z + cell]);
                i += n - 1;
                continue;
            }
            const t = D.tunnelAt(i, j), e = t ? Math.max(0, (cell - t.w) / 2) : 0;
            if (e) for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) rects.push([x + a * (cell - e), z + b * (cell - e), x + a * (cell - e) + e, z + b * (cell - e) + e]);
            for (let d = 0; d < 4; d++) {
                const at = D.wallAt(i, j, d), k = at == null ? 0 : cell / 2 - at;
                if (k > 1) rects.push(d === 0 ? [x, z, x + cell, z + k] : d === 2 ? [x, z + cell - k, x + cell, z + cell] : d === 1 ? [x + cell - k, z, x + cell, z + cell] : [x, z, x + k, z + cell]);
            }
        }
        const parts = rects.map(([x0, z0, x1, z1]) => { const g = BABYLON.MeshBuilder.CreateGround('ed-sheet', { width: x1 - x0 + 2, height: z1 - z0 + 2 }, S.scene); g.position.set((x0 + x1) / 2, 0, (z0 + z1) / 2); return g; });
        const all = parts.length ? BABYLON.Mesh.MergeMeshes(parts, true, true) : null;
        if (!all) return;
        const sheet = new BABYLON.StandardMaterial('ed-sheet', S.scene);
        sheet.disableLighting = true;
        sheet.emissiveColor = dark;
        all.name = 'ed-sheet';
        all.material = sheet;
        all.isPickable = false;
        S.caps.push(all);
    }

    function applyLook() {
        if (!S.dungeon) return;
        applyCut();
        S.scene.fogMode = state.fog ? BABYLON.Scene.FOGMODE_EXP2 : BABYLON.Scene.FOGMODE_NONE;
        const h = S.dungeon.view.hemi;
        if (h && S.hemi) {
            h.intensity = state.bright ? (cutOn() ? 1.25 : 0.85) : S.hemi.i;
            h.diffuse = state.bright ? new BABYLON.Color3(1, 1, 1) : S.hemi.c;
        }
    }

    // The floors of the level: a button each, from the top one down.
    function renderFloors() {
        const host = $('floors'), st = S.level && S.level.storeys, n = st ? Storeys.count(S.level) : 1;
        host.textContent = '';
        host.style.display = n > 1 ? '' : 'none';
        if (n < 2) { state.floor = 0; return; }
        const order = [...Array(n).keys()].sort((a, b) => Storeys.elevation(S.level, b) - Storeys.elevation(S.level, a));
        order.forEach((f, k) => {
            const b = document.createElement('button');
            b.textContent = k === 0 ? 'Верхний этаж' : k === n - 1 ? 'Нижний этаж' : 'Этаж ' + (n - k);
            b.classList.toggle('active', f === state.floor);
            b.addEventListener('click', () => setFloor(f));
            host.append(b);
        });
    }

    function setFloor(f) {
        if (f === state.floor) return;
        const was = baseNow();
        state.floor = f;
        state.sel = '';
        state.room = '';
        for (const m of S.caps) m.dispose();
        S.caps = [];
        S.camState.y += baseNow() - was;
        // looked at with the ceiling on, the other floor may be rock here: go to its first room
        if (!state.top && !isOpen(S.camState.x, S.camState.z)) {
            const r = (S.level.rooms || []).find(q => floorOf(q.j) === f);
            if (r) { const c = S.dungeon.cellCenter(r.i, r.j); Object.assign(S.camState, { x: c.x, z: c.y, y: c.h + 220, pitch: -0.3 }); }
        }
        renderFloors();
        redraw('');
        applyLook();
        buildPlan();
        applyCamera();
        renderPanel();
    }

    // What the hand-changed map breaks (both layouts): shown in the header.
    function checkProblems() {
        S.problems = [];
        for (const v of ['A', 'B']) for (const x of LevelEdits.check(LevelEdits.applyStruct(LEVEL_TIERS[state.tier][v], ed()))) S.problems.push('план ' + v + ': ' + x);
        updateStatus();
    }

    function updateStatus() {
        const n = S.items.filter(x => x.origin !== 'gen').length + Object.keys(ed().cells).length + Object.keys(ed().rooms).length;
        const s = $('status'), bad = S.problems.length;
        s.textContent = (dirty() ? 'Есть несохранённые правки (' + n + ')' : 'Сохранено (' + n + ' правок)') + (bad ? ': ' + S.problems[0] + (bad > 1 ? ' (и ещё ' + (bad - 1) + ')' : '') : '');
        s.title = S.problems.join('\n');
        s.classList.toggle('dirty', dirty());
        s.classList.toggle('bad', bad > 0);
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
        toastT = setTimeout(() => { t.className = ''; }, 3200);
    }
    const hint = (text) => { $('hint').textContent = text || (state.placing ? '' : state.work === 'walls' ? (state.brush === 'room' ? 'Щёлкни по комнате, чтобы поднять потолок или сдвинуть стены.' : 'Веди мышью по клеткам: они станут ' + BRUSHES.find(x => x[0] === state.brush)[1].toLowerCase() + '.') : 'Щёлкни по вещи, чтобы выбрать.'); };

    async function save() {
        if (S.oldServer) { toast('Сервер редактора старый: закрой окно levels.bat и запусти его заново, потом сохрани ещё раз. Страницу не обновляй, правки пропадут.', true); checkServer(); return; }
        checkProblems();
        if (S.problems.length && !state.force) {
            state.force = true;
            toast('Проблемы: ' + S.problems.slice(0, 2).join('; ') + '. Нажми ещё раз, чтобы всё равно сохранить.', true);
            return;
        }
        try {
            const r = await fetch('/api/save-levels', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ edits: payload() }) });
            if (!r.ok) throw new Error(r.status === 404 ? 'нет сервера редактора: запусти levels.bat' : 'HTTP ' + r.status);
            const d = await r.json();
            if (!d.ok) throw new Error((d.where ? d.where + ': ' : '') + d.error);
            state.saved = fingerprint();
            state.force = false;
            toast('Сохранено. Обнови игру (F5), и ярус будет таким.');
            updateStatus();
        } catch (e) { toast('Не сохранилось: ' + e.message, true); }
    }

    // The server reads its own files once: an old one would drop the new kinds of edits without a word.
    const NEED_API = 25;
    async function checkServer() {
        try {
            const d = await (await fetch('/api/status', { cache: 'no-store' })).json();
            S.oldServer = !(d.api >= NEED_API);
        } catch (e) { S.oldServer = false; }
        return S.oldServer;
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
        tier.addEventListener('change', () => { state.tier = +tier.value; state.floor = 0; state.sel = ''; state.room = ''; EditHistory.undoStack = []; EditHistory.redoStack = []; open(false); });
        for (const b of $('variant').children) b.addEventListener('click', () => { state.variant = b.dataset.v; state.sel = ''; for (const x of $('variant').children) x.classList.toggle('active', x === b); open(true); });
        $('variant').children[0].classList.add('active');
        for (const b of $('modes').children) b.addEventListener('click', () => pickMode(b.dataset.mode));
        for (const b of $('work').children) b.addEventListener('click', () => setWork(b.dataset.work));
        $('snap').addEventListener('change', (e) => { state.snap = e.target.checked; setMode(state.mode); });
        $('ceiling').addEventListener('change', (e) => { state.ceiling = e.target.checked; applyLook(); });
        $('cut').addEventListener('input', (e) => { state.cut = +e.target.value; applyCut(); });
        $('fog').addEventListener('change', (e) => { state.fog = e.target.checked; applyLook(); });
        $('bright').addEventListener('change', (e) => { state.bright = e.target.checked; applyLook(); });
        $('top').addEventListener('click', toggleTop);
        $('undo').addEventListener('click', undo);
        $('redo').addEventListener('click', redo);
        $('save').addEventListener('click', save);
        $('search').addEventListener('input', () => renderCatalog());
        window.addEventListener('beforeunload', (e) => { if (dirty()) { e.preventDefault(); e.returnValue = ''; } });
        $('work').children[0].classList.add('active');
    }

    function bindPointer() {
        const canvas = $('canvas');
        let look = null, press = null, pan = null;
        canvas.addEventListener('contextmenu', (e) => e.preventDefault());
        canvas.addEventListener('pointerdown', (e) => {
            canvas.focus();
            if (e.button === 2) { look = { x: e.clientX, y: e.clientY }; canvas.setPointerCapture(e.pointerId); return; }
            if (e.button === 1) { e.preventDefault(); pan = { x: e.clientX, y: e.clientY }; canvas.setPointerCapture(e.pointerId); return; }
            if (e.button !== 0) return;
            if (state.work === 'walls' && state.brush !== 'room') { stroke(e, true); canvas.setPointerCapture(e.pointerId); return; }
            if (gizmoHit(e)) return;
            press = { x: e.clientX, y: e.clientY };
            // the selected thing itself is dragged by the mouse
            if (state.work === 'things' && !state.placing && !state.carry && S.sel && S.sel.root && S.sel.item.cat !== 'door') {
                const item = pickAt(e);
                if (item && item.uid === state.sel) { dragStart(e); canvas.setPointerCapture(e.pointerId); }
            }
        });
        canvas.addEventListener('pointermove', (e) => {
            if (S.stroke) { stroke(e, false); return; }
            if (S.drag) { dragMove(e); return; }
            const c = S.camState;
            if (pan) {
                // the ground follows the cursor: so many cm a pixel at the height of the camera
                const k = Math.max(0.6, 2 * c.y * Math.tan(S.cam.fov / 2) / Math.max(1, canvas.clientHeight)), dx = (e.clientX - pan.x) * k, dy = (e.clientY - pan.y) * k;
                pan = { x: e.clientX, y: e.clientY };
                c.x += Math.cos(c.yaw) * dx + Math.sin(c.yaw) * dy;
                c.z += -Math.sin(c.yaw) * dx + Math.cos(c.yaw) * dy;
                applyCamera();
                return;
            }
            if (!look) return;
            c.yaw -= (e.clientX - look.x) * 0.005;
            c.pitch = Math.max(-1.55, Math.min(1.2, c.pitch - (e.clientY - look.y) * 0.005));
            look = { x: e.clientX, y: e.clientY };
            applyCamera();
        });
        canvas.addEventListener('pointerup', (e) => {
            if (e.button === 2) { look = null; return; }
            if (e.button === 1) { pan = null; return; }
            if (S.stroke) { endStroke(); return; }
            if (S.drag && dragEnd()) { press = null; return; }
            if (e.button !== 0 || !press) return;
            const moved = Math.hypot(e.clientX - press.x, e.clientY - press.y);
            press = null;
            if (moved > 5) return;
            if (state.work === 'walls') {
                const f = floorAt(e), r = f && !f.wall ? roomAt(f.i, f.j) : null;
                state.room = r ? r.id : '';
                buildPlan();
                renderPanel();
                return;
            }
            if (state.placing) { placeAt(e); return; }
            if (state.carry) { carryTo(e); return; }
            const item = pickAt(e);
            select(item ? item.uid : '');
        });
        canvas.addEventListener('wheel', (e) => {
            e.preventDefault();
            const c = S.camState, cp = Math.cos(c.pitch), d = -Math.sign(e.deltaY) * Math.max(180, c.y > 800 ? c.y * 0.14 : 0) * (e.shiftKey ? 4 : 1);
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
            if (e.repeat && ['Digit1', 'Digit2', 'Digit3', 'KeyT', 'KeyC', 'KeyG', 'KeyM'].includes(e.code)) return;
            const map = { Digit1: () => pickMode('move'), Digit2: () => pickMode('rotate'), Digit3: () => pickMode('scale'), KeyT: toggleTop, KeyM: () => (state.carry ? stopCarry() : startCarry()),
                KeyC: () => { state.ceiling = !state.ceiling; $('ceiling').checked = state.ceiling; applyLook(); },
                KeyG: () => { state.snap = !state.snap; $('snap').checked = state.snap; setMode(state.mode); },
                KeyF: () => { const it = S.items.find(x => x.uid === state.sel); if (it) focusOn(it); },
                Delete: remove, Backspace: remove, Escape: () => { if (state.placing) stopPlacing(); else if (state.carry) stopCarry(); else if (state.work === 'walls') { state.room = ''; buildPlan(); renderPanel(); } else select(''); } };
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
        renderWalls();
        if (await checkServer()) toast('Сервер редактора старый: закрой окно levels.bat и запусти его заново, иначе правки не сохранятся', true);
        loop();
        new ResizeObserver(() => World3D.resize()).observe($('view'));
        await open(false);
        updateStatus();
        hint('');
        window.__EDITOR__ = { state, S, select, step, effective, save, undo, redo, placeAt, startPlacing, setWork, setRoom, checkProblems, writeRec, pickAt, nearestSpot, targetAt, cutOn, pickMode, setFloor };
        document.documentElement.dataset.ready = '1';
    }

    main();
})();
