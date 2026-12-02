// Storeys3D.js — the geometry of a level of several floors (Storeys.js), view only: Dungeon3D.buildGeometry
// hands it the level when the level has `storeys`. Every floor: rock boxes as high as the floor, slabs under the
// floor cells (the ceiling of the floor below), the void left open through all the floors, a parapet along every
// edge over the void (none where a stair comes out, a broken one where the hero may jump), columns at the corners
// of the void, plank walks, flights of steps with stringers, rungs with a hatch, the pool at the bottom and the
// water a sluice holds back. Merged by material: a few draw calls for the whole level.

/** @satisfies {Record<string, any>} */
const Storeys3D = {
    SLAB: 40,                  // px: the thickness of a floor
    POOL: 260,                 // px: how deep the bottom of the void is
    STEPS: 24,                 // steps of a flight
    STAIR_W: 520,              // px: the width of a flight

    /** @param {Dungeon3D} d */
    build(d) {
        const level = d.level, st = level.storeys, c = d.c, s = d.scene, M = BABYLON.MeshBuilder, cell = c.cell, H = st.height, SL = this.SLAB;
        const floors = Storeys.count(level), links = Storeys.links(level), ch = (i, j) => Storeys.char(level, i, j), DIRS = Storeys.DIRS;
        const walk = (q) => '.,:;=/'.includes(q), isFloorCell = (q) => '.,:;'.includes(q);
        // dug under a level (storeys.down): its own floor is built already, only its edges over the void are here
        const under = !!st.down;
        Dungeon3D.tileK = c.wallTile || 1;
        const wallMat = under ? d.wallMat : d.stoneMaterial('dungeon-wall', c.wallPattern, c.wallColor, 512, 448, 1, 1, 11);
        const floorMat = d.stoneMaterial('dungeon-floor', c.floorPattern, c.floorColor, 512, 512, 1, 1, 23);
        const brickMat = d.stoneMaterial('dungeon-brick', c.brickPattern, c.brickColor, 512, 448, 1, 1, 53);
        const plain = (name, hex, spec, power) => {
            const m = new BABYLON.StandardMaterial(name, s);
            m.diffuseColor = World3D.hexColor3(hex);
            m.specularColor = new BABYLON.Color3(spec, spec, spec);
            m.specularPower = power || 64;
            m.maxSimultaneousLights = 6;
            return m;
        };
        const wood = plain('storey-wood', 0x4a3426, 0.08), dark = plain('storey-dark', 0x2a1e17, 0.05), iron = plain('storey-iron', 0x2f2c29, 0.4);
        /** @type {{ stone: BABYLON.Mesh[], floor: BABYLON.Mesh[], brick: BABYLON.Mesh[], wood: BABYLON.Mesh[], dark: BABYLON.Mesh[], iron: BABYLON.Mesh[] }} */
        const lists = { stone: [], floor: [], brick: [], wood: [], dark: [], iron: [] };
        const ft = c.floorTile || 400;
        const box = (list, w, h, dd, x, y, z, rotY) => {
            const uv = Dungeon3D.boxUV(w, h, dd);
            if (list === lists.floor) uv[4] = uv[5] = new BABYLON.Vector4(0, 0, w / ft, dd / ft);
            const b = M.CreateBox('storey', { width: w, height: h, depth: dd, faceUV: uv, wrap: true }, s);
            b.position.set(x, y, z);
            if (rotY) b.rotation.y = rotY;
            list.push(b);
            return b;
        };
        // a box along an edge of a cell: u — along it, v — from the edge into the cell (px), dir — the edge
        const edge = (list, p, dir, w, h, t, u, v, y) => {
            const [nx, ny] = DIRS[dir], tx = -ny, ty = nx, x = p.x + nx * (cell / 2 - v) + tx * u, z = p.y + ny * (cell / 2 - v) + ty * u;
            return box(list, nx ? t : w, h, nx ? w : t, x, y, z);
        };

        for (let L = 0; L < floors; L++) for (let k = 0; k < st.rows; k++) for (let i = 0; i < d.w; i++) {
            const j = L * st.rows + k, q = ch(i, j), y0 = Storeys.elevation(level, L), p = d.cellCenter(i, j), up = Storeys.over(level, j), above = level.map[up] ? ch(i, up) : '#';
            const built = under && L === 0, lowest = under ? L === floors - 1 : L === 0;
            // 2026-12-02 a second floor dug under (the pit under the pool): the floor over it is this file's, its slabs
            // and its rock close this one from above; rock stays under a slab
            const deeper = under && L >= 2, slabOver = deeper && (walk(above) || above === '!') && above !== '=';
            if (q === '#') {
                const h = slabOver ? H - SL - 2 : H;
                if (!built && d.touchesFloor(i, j)) box(lists.stone, cell, h, cell, p.x, y0 + h / 2, p.y);
                continue;
            }
            // the floor and the vault (the slab of the floor above is the vault; over rock — a slab of its own)
            if (!built) {
                if ((walk(q) || q === '!') && q !== '=') box(lists.floor, cell, SL, cell, p.x, y0 - SL / 2, p.y);
                if (under ? (deeper ? above === '#' && !d.touchesFloor(i, up) : above !== 'o') : above === '#') box(lists.stone, cell, under ? SL - 2 : 8, cell, p.x, under ? y0 + H - SL / 2 - 1 : y0 + H + 4, p.y);
                if (d.tunnelAt(i, j)) for (const b of d.narrowBoxes(i, j, under ? H - 2 : 0)) { b.position.y += y0; (d.tunnelAt(i, j).brick ? lists.brick : lists.stone).push(b); }
            }
            if (isFloorCell(q)) {
                for (let dir = 0; dir < 4; dir++) {
                    const ni = i + DIRS[dir][0], nj = j + DIRS[dir][1], n = ch(ni, nj);
                    if (n !== 'o') continue;
                    const way = links[i + ',' + j + ':' + dir];
                    if (way && way.kind === 'stair') { this.mouth(edge, lists, p, dir, y0, cell); continue; }
                    if (built) { this.rail(edge, lists, p, dir, y0, cell, !!(way && way.kind === 'drop')); continue; }
                    if (way && way.kind === 'drop') { this.broken(box, edge, lists, p, dir, y0, cell); continue; }
                    edge(lists.stone, p, dir, cell, 92, 30, 0, 15, y0 + 46);
                    edge(lists.floor, p, dir, cell, 12, 42, 0, 15, y0 + 98);
                    edge(lists.stone, p, dir, cell, 26, 18, 0, -9, y0 - SL - 6);      // the cornice under the edge
                }
            }
            // the columns at the corners of the void: a floor cell with the void at its corner and floor on both sides
            for (const [sx, sy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
                if (built || q === 'o' || ch(i + sx, j + sy) !== 'o' || ch(i + sx, j) === 'o' || ch(i, j + sy) === 'o') continue;
                const x = p.x + sx * (cell / 2 - 26), z = p.y + sy * (cell / 2 - 26);
                box(lists.stone, 74, H - SL, 74, x, y0 + (H - SL) / 2, z);
                box(lists.floor, 98, 20, 98, x, y0 + 10, z);
                box(lists.floor, 98, 26, 98, x, y0 + H - SL - 13, z);
            }
            if (q === '=') this.planks(level, box, lists, d, i, j, y0);
            if (q === 'o' && lowest) this.pool(box, edge, lists, d, i, j, ch, y0);
            if (q === '/') {
                const w = (level.ways || []).find(x => x.kind === 'stair' && x.i === i && x.j === j);
                if (w) this.flight(d, box, lists, p, w.dir, y0, H, cell);
            }
        }
        for (const o of level.oculus || []) this.oculus(d, box, lists, o, o.top != null ? o.top : floors * H);
        for (const w of level.ways || []) if (w.kind === 'ladder') this.rungs(d, box, lists, w, H, cell);
        // dug under a level (2026-12-02): this floor's top keeps under the level's floor, its cells a step down and the
        // bed of its channel
        if (under) for (const k of /** @type {('stone' | 'brick')[]} */ (['stone', 'brick'])) lists[k] = this.underTop(d, lists[k]);

        const merge = (list, name, mat) => {
            const out = Cull3D.merge(list, cell);
            for (const m of out) {
                m.name = name;
                m.material = mat;
                World3D.addObject(d.view, m, 'prop', { castShadow: false, ink: false, outline: false });
                m.receiveShadows = false;
            }
            return out;
        };
        const walls = merge(lists.stone, 'dungeon-walls', wallMat), floor = merge(lists.floor, 'dungeon-floor-low', floorMat);
        if (!under) { d.walls = walls[0] || null; d.floor = floor[0] || null; }
        const brick = merge(lists.brick, 'dungeon-brick', brickMat);
        merge(lists.wood, 'storey-wood', wood);
        merge(lists.dark, 'storey-dark', dark);
        merge(lists.iron, 'storey-iron', iron);
        d.wallMat = wallMat;
        for (const m of [...walls, ...floor, ...brick]) d.stoneFinish(/** @type {BABYLON.StandardMaterial} */ (m.material));
        if (c.floorSpecular) { floorMat.specularColor = new BABYLON.Color3(c.floorSpecular, c.floorSpecular, c.floorSpecular); floorMat.specularPower = 64; }
        this.water(d, level, cell);
    },

    // The mouth of a stair: the side posts where the parapet ends.
    mouth(edge, lists, p, dir, y0, cell) {
        for (const s of [-1, 1]) {
            const w = (cell - Storeys3D.STAIR_W) / 2;
            edge(lists.stone, p, dir, w, 92, 30, s * (cell / 2 - w / 2), 15, y0 + 46);
            edge(lists.floor, p, dir, w + 10, 12, 42, s * (cell / 2 - w / 2), 15, y0 + 98);
        }
    },

    // An iron rail over a narrow void (a parapet would hide what is below): a curb, posts, two bars; broken — the
    // bars are gone in the middle, the stumps bent out.
    rail(edge, lists, p, dir, y0, cell, gone) {
        const part = (w, u) => {
            edge(lists.iron, p, dir, w, 6, 6, u, 14, y0 + 96);
            edge(lists.iron, p, dir, w, 5, 5, u, 14, y0 + 54);
        };
        edge(lists.floor, p, dir, cell, 14, 34, 0, 17, y0 + 7);
        if (gone) { part(180, -cell / 2 + 90); part(180, cell / 2 - 90); } else part(cell, 0);
        for (let k = 0; k <= 8; k++) {
            const u = -cell / 2 + 6 + k * (cell - 12) / 8;
            if (!gone || Math.abs(u) > cell / 2 - 200) edge(lists.iron, p, dir, 9, 100, 9, u, 14, y0 + 50);
            else { const b = edge(lists.iron, p, dir, 9, 26 + (k % 3) * 10, 9, u, 10, y0 + 22); b.rotation.z = (k % 2 ? 0.5 : -0.4); }
        }
        edge(lists.stone, p, dir, cell, 26, 18, 0, -9, y0 - Storeys3D.SLAB - 6);
    },

    // A broken parapet: stubs at the sides, a low jagged rest, rubble.
    broken(box, edge, lists, p, dir, y0, cell) {
        for (const s of [-1, 1]) {
            edge(lists.stone, p, dir, 190, 92, 30, s * (cell / 2 - 95), 15, y0 + 46);
            edge(lists.stone, p, dir, 60, 46, 30, s * (cell / 2 - 220), 15, y0 + 23);
            edge(lists.stone, p, dir, 70, 16, 34, s * (cell / 2 - 285), 17, y0 + 8);
        }
        [[-60, 70, 22], [40, 110, 16], [120, 60, 26], [-140, 120, 14]].forEach(([u, v, h], n) => { edge(lists.stone, p, dir, 34 + n * 6, h, 28, u, v, y0 + h / 2).rotation.y += 0.5 * n; });
    },

    // A plank walk over the void: boards across two beams, rope rails on posts; its way — toward the floor or
    // the next planks.
    planks(level, box, lists, d, i, j, y0) {
        const cell = d.c.cell, p = d.cellCenter(i, j), ch = (a, b) => Storeys.char(level, a, b), on = (q) => '.,:;='.includes(q);
        const ew = on(ch(i - 1, j)) || on(ch(i + 1, j)), W = 230, put = (list, along, h, across, u, y, v) => (ew ? box(list, along, h, across, p.x + u, y, p.y + v) : box(list, across, h, along, p.x + v, y, p.y + u));
        for (const v of [-80, 80]) put(lists.dark, cell, 26, 22, 0, y0 - 24, v);
        const n = 22;
        for (let k = 0; k < n; k++) {
            const r = ((i * 31 + j * 17 + k * 13) % 11) / 11;
            if (r > 0.94) continue;                    // a board gone
            put(lists.wood, cell / n - 5, 8, W - 14 + r * 20, -cell / 2 + (k + 0.5) * cell / n, y0 - 5 + (r - 0.5) * 3, (r - 0.5) * 10);
        }
        for (const v of [-W / 2 - 4, W / 2 + 4]) {
            for (const u of [-cell / 2 + 20, 0, cell / 2 - 20]) put(lists.dark, 10, 106, 10, u, y0 + 46, v);
            put(lists.dark, cell, 5, 5, 0, y0 + 92, v);
            put(lists.dark, cell, 4, 4, 0, y0 + 52, v);
        }
        // the struts from under the walk
        if ((i + j) % 2 === 0) for (const v of [-80, 80]) put(lists.dark, 20, 110, 18, 0, y0 - 80, v);
    },

    // The pool at the bottom of the void: its floor and the walls of its edge.
    pool(box, edge, lists, d, i, j, ch, y0) {
        const cell = d.c.cell, p = d.cellCenter(i, j), D = this.POOL;
        box(lists.floor, cell, 20, cell, p.x, y0 - D - 10, p.y);
        for (let dir = 0; dir < 4; dir++) {
            const [dx, dy] = Storeys.DIRS[dir];
            if ('o='.includes(ch(i + dx, j + dy))) continue;
            edge(lists.stone, p, dir, cell, D, 40, 0, -20, y0 - D / 2);
        }
    },

    // A flight of steps up toward dir: solid steps, a low wall with a rail on both sides.
    flight(d, box, lists, p, dir, y0, H, cell) {
        const [nx, ny] = Storeys.DIRS[dir], n = this.STEPS, run = cell / n, rise = H / n, W = this.STAIR_W;
        for (let k = 0; k < n; k++) {
            const v = -cell / 2 + (k + 0.5) * run, h = rise * (k + 1);
            box(lists.floor, nx ? run : W, h, nx ? W : run, p.x + nx * v, y0 + h / 2, p.y + ny * v);
        }
        const len = Math.hypot(cell, H), tilt = Math.atan2(H, cell);
        for (const s of [-1, 1]) {
            const x = p.x - ny * s * (W / 2 + 14), z = p.y + nx * s * (W / 2 + 14);
            // the side of the flight and its sloping coping
            for (let k = 0; k < 8; k++) {
                const v = -cell / 2 + (k + 0.5) * cell / 8, h = H * (k + 1) / 8;
                box(lists.stone, nx ? cell / 8 : 28, h, nx ? 28 : cell / 8, x + nx * v, y0 + h / 2, z + ny * v);
            }
            const rail = box(lists.dark, nx ? len : 22, 18, nx ? 22 : len, x, y0 + H / 2 + 96, z);
            if (nx) rail.rotation.z = nx * tilt; else rail.rotation.x = -ny * tilt;
            for (let k = 0; k < 5; k++) { const v = -cell / 2 + (k + 0.5) * cell / 5; box(lists.dark, 14, 100, 14, x + nx * v, y0 + H * (v / cell + 0.5) + 46, z + ny * v); }
        }
    },

    // The boxes of the floor under a level that reach up to the level's floor (their top at 0, the level's at 0 too:
    // the two fought for the same pixels): kept 2 px under it, and under its lower places (a cell a step down,
    // level.rise; the bed of its channel, d.chPieces) split round them, the part under one cut to under it (a
    // thin slab there, the vault of a cellar, goes down with it).
    /** @param {Dungeon3D} d @param {BABYLON.Mesh[]} list */
    underTop(d, list) {
        const out = [], s = d.scene, zones = this.zonesOf(d);
        const piece = (x0, y0, z0, x1, y1, z1) => {
            const w = x1 - x0, h = y1 - y0, dd = z1 - z0;
            if (w < 0.5 || h < 0.5 || dd < 0.5) return;
            const b = BABYLON.MeshBuilder.CreateBox('storey', { width: w, height: h, depth: dd, faceUV: Dungeon3D.boxUV(w, h, dd), wrap: true }, s);
            b.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
            out.push(b);
        };
        // the part of a box over [x0, z0, x1, z1] with its top at cut: down to its own bottom, or, a slab wholly over
        // the cut, its thickness under it
        const under = (r, lo, hi, cut) => {
            const top = Math.min(hi, cut), bot = lo < top - 0.5 ? lo : top - (hi - lo);
            piece(r[0], bot, r[1], r[2], top, r[3]);
        };
        for (const b of list) {
            b.computeWorldMatrix(true);
            const bb = b.getBoundingInfo().boundingBox, lo = bb.minimumWorld, hi = bb.maximumWorld, r = [lo.x, lo.z, hi.x, hi.z];
            if (hi.y > 0.5 || hi.y < -2.5 && !zones.some(z => z.cut < hi.y) || b.rotation.y) { out.push(b); continue; }
            const over = zones.filter(z => z.cut < hi.y - 0.5 && z.r[0] < r[2] - 0.5 && z.r[2] > r[0] + 0.5 && z.r[1] < r[3] - 0.5 && z.r[3] > r[1] + 0.5);
            if (!over.length) {
                if (hi.y > -2) { const top = -2; b.scaling.y = (top - lo.y) / (hi.y - lo.y); b.position.y = (lo.y + top) / 2; }
                out.push(b);
                continue;
            }
            let left = [r];
            for (const z of over) {
                for (const q of left) {
                    const x0 = Math.max(q[0], z.r[0]), z0 = Math.max(q[1], z.r[1]), x1 = Math.min(q[2], z.r[2]), z1 = Math.min(q[3], z.r[3]);
                    if (x1 - x0 > 0.5 && z1 - z0 > 0.5) under([x0, z0, x1, z1], lo.y, hi.y, z.cut);
                }
                left = left.flatMap(q => Dungeon3D.subtract(q, [z.r]));
            }
            for (const q of left) under(q, lo.y, hi.y, -2);
            b.dispose();
        }
        return out;
    },

    // The places of a level that go lower than its floor, which the floor dug under it keeps under: the channel's
    // pieces (to under the bed) and the cells a step down; map px rects with the height to keep under, lowest first.
    /** @param {Dungeon3D} d @returns {{ r: number[], cut: number }[]} */
    zonesOf(d) {
        if (d.underZones) return d.underZones;
        const cell = d.c.cell, rows = d.level.storeys ? d.level.storeys.rows : d.h;
        const zones = d.chPieces.map(P => ({ r: P.r, cut: P.h - d.c.channelDepth - 6 }));
        for (const [k, v] of Object.entries(d.level.rise || {})) {
            const [i, j] = k.split(',').map(Number);
            if (v < 0 && j < rows) zones.push({ r: [i * cell, j * cell, (i + 1) * cell, (j + 1) * cell], cut: v - 2 });
        }
        return (d.underZones = zones.sort((a, b) => a.cut - b.cut));
    },

    // How high the floor dug under a level may reach over the rect [x0, z0, x1, z1]: 2 px under the level's floor,
    // lower under its lower places (zonesOf).
    topAt(d, r) {
        const z = this.zonesOf(d).find(q => q.r[0] < r[2] - 0.5 && q.r[2] > r[0] + 0.5 && q.r[1] < r[3] - 0.5 && q.r[3] > r[1] + 0.5);
        return z ? Math.min(-2, z.cut) : -2;
    },

    // Iron rungs up a wall through a hatch: the hatch's frame on the floor above and a dark hole (the slab is not
    // cut: the hatch is a lid, up when the hero goes).
    rungs(d, box, lists, w, H, cell) {
        const p = d.cellCenter(w.i, w.j), [nx, ny] = Storeys.DIRS[w.dir], at = d.wallAt(w.i, w.j, w.dir), far = (at == null ? cell / 2 : at) - 16, y0 = Storeys.baseY(d.level, w.j);
        const x = p.x + nx * far, z = p.y + ny * far;
        // a ladder that is set up (w.need, Shortcuts.js): no rungs, the ladder is Arch3D's (it moves)
        if (!w.need) for (const s of [-1, 1]) box(lists.iron, 8, H + 100, 8, x - ny * s * 30, y0 + (H + 100) / 2, z + nx * s * 30);
        if (!w.need) for (let k = 0; k < Math.floor((H + 80) / 30); k++) box(lists.iron, nx ? 6 : 60, 6, nx ? 60 : 6, x, y0 + 26 + k * 30, z);
        const hx = p.x + nx * (far - 60), hz = p.y + ny * (far - 60);
        // below: a dark square in the vault; above: a wooden frame and the lid leaning on the wall
        const hole = BABYLON.MeshBuilder.CreateBox('storey-hatch', { width: 130, height: 4, depth: 130 }, d.scene);
        const m = new BABYLON.StandardMaterial('storey-hatch', d.scene);
        m.disableLighting = true;
        m.emissiveColor = new BABYLON.Color3(0.012, 0.011, 0.01);
        hole.material = m;
        hole.isPickable = false;
        hole.position.set(hx, y0 + H - this.SLAB - 2, hz);
        const top = hole.clone('storey-hatch-top');
        top.position.set(hx, y0 + H + 1, hz);
        for (const s of [-1, 1]) { box(lists.dark, 150, 14, 14, hx, y0 + H + 7, hz + s * 70); box(lists.dark, 14, 14, 150, hx + s * 70, y0 + H + 7, hz); }
        const lid = box(lists.wood, nx ? 10 : 132, 132, nx ? 132 : 10, hx - nx * 92, y0 + H + 62, hz - ny * 92);
        if (nx) lid.rotation.z = nx * 0.22; else lid.rotation.x = -ny * 0.22;
    },

    // A street grate high in the vault: a pale square behind iron bars, a stone collar, a shaft of cold light down
    // (o.to — the floor it falls to, px).
    oculus(d, box, lists, o, top) {
        const s = d.scene, p = d.cellCenter(o.i, o.j), R = o.r || 150;
        const ray = () => {
            const h = top - (o.to || 0), cone = BABYLON.MeshBuilder.CreateCylinder('storey-ray', { height: h, diameterTop: R * 1.7, diameterBottom: o.bare ? R * 2 : R * 3.4, tessellation: 24, cap: BABYLON.Mesh.NO_CAP }, s);
            cone.position.set(p.x, (o.to || 0) + h / 2, p.y);
            const m = glow('storey-ray', 0x9db4c4, 0.05);
            m.alphaMode = BABYLON.Engine.ALPHA_ADD;
            m.disableDepthWrite = true;
            cone.material = m;
            cone.isPickable = false;
        };
        const glow = (name, hex, a) => { const m = new BABYLON.StandardMaterial(name, s); m.disableLighting = true; m.emissiveColor = World3D.hexColor3(hex); m.alpha = a; m.backFaceCulling = false; return m; };
        // bare: only the light going on down, the grate is the level's own
        if (o.bare) { ray(); return; }
        const pane = BABYLON.MeshBuilder.CreateBox('storey-oculus', { width: R * 2, height: 4, depth: R * 2 }, s);
        pane.position.set(p.x, top - 2, p.y);
        pane.material = glow('storey-oculus', 0x9db4c4, 1);
        pane.isPickable = false;
        for (let k = -3; k <= 3; k++) { box(lists.iron, 12, 14, R * 2, p.x + k * R * 0.28, top - 14, p.y); box(lists.iron, R * 2, 8, 10, p.x, top - 22, p.y + k * R * 0.28); }
        for (const q of [-1, 1]) { box(lists.stone, R * 2 + 120, 60, 60, p.x, top - 30, p.y + q * (R + 30)); box(lists.stone, 60, 60, R * 2, p.x + q * (R + 30), top - 30, p.y); }
        ray();
    },

    // The standing water: the pool's, sinking with the sluice, and what the sluice holds back (level.flood).
    water(d, level, cell) {
        const s = d.scene, m = new BABYLON.StandardMaterial('storey-water', s);
        m.diffuseColor = World3D.hexColor3(0x26312c);
        m.specularColor = new BABYLON.Color3(0.5, 0.5, 0.46);
        m.specularPower = 90;
        m.alpha = 0.86;
        m.maxSimultaneousLights = 6;
        /** @type {Record<string, { mesh: BABYLON.Mesh, y0: number, y1: number, dry: boolean }[]>} */
        d.waters = {};
        const sheet = (cells, y) => {
            const parts = cells.map(([i, j]) => { const g = BABYLON.MeshBuilder.CreateGround('storey-water', { width: cell, height: cell }, s), p = d.cellCenter(i, j); g.position.set(p.x, y, p.y); return g; });
            const w = BABYLON.Mesh.MergeMeshes(parts, true, true);
            w.material = m;
            w.isPickable = false;
            World3D.addObject(d.view, w, 'prop', { castShadow: false, ink: false, outline: false });
            return w;
        };
        const pool = [];
        // the pool is the void of the lowest floor; under the planks over it the water goes on
        const st = level.storeys, last = st.down ? level.map.length - st.rows : 0, base = Storeys.baseY(level, last);
        for (let j = last; j < last + st.rows; j++) for (let i = 0; i < d.w; i++) {
            const q = Storeys.char(level, i, j);
            if (q === 'o' || (q === '=' && Storeys.DIRS.some(([dx, dy]) => Storeys.char(level, i + dx, j + dy) === 'o'))) pool.push([i, j]);
        }
        const ids = Object.keys(level.flood || {});
        for (const id of ids) {
            const f = level.flood[id];
            d.waters[id] = [{ mesh: sheet(f.cells, 0), y0: Storeys.baseY(level, f.cells[0][1]) + f.y, y1: Storeys.baseY(level, f.cells[0][1]) - 30, dry: true }];
        }
        if (pool.length) (d.waters[ids[0] || ''] = d.waters[ids[0] || ''] || []).push({ mesh: sheet(pool, 0), y0: base - 46, y1: base - this.POOL + 26, dry: false });
        // 2026-12-02 a pit a whole floor deep under the void (level.pool): full to under the floor above, let out by
        // its gate down to the bottom, and gone
        const P = level.pool;
        if (P && P.cells.length) {
            const y = Storeys.baseY(level, P.cells[0][1]);
            (d.waters[P.gate] = d.waters[P.gate] || []).push({ mesh: sheet(P.cells, 0), y0: y + st.height - 46, y1: y - 30, dry: true });
        }
        for (const id in d.waters) this.setWater(d, id, 0);
    },

    // k — 0 full, 1 let out.
    setWater(d, id, k) {
        for (const w of (d.waters || {})[id] || []) { w.mesh.position.y = w.y0 + (w.y1 - w.y0) * k; w.mesh.setEnabled(k < 1 || !w.dry); }
    }
};
