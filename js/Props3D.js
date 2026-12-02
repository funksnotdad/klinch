// Props3D.js — the greybox dressing kit of tier 1 «Стоки и погреба» (2026-11-21, the user's three
// reference frames and Lore vizualnyy-gid-yarusov.md «Ярус 1»): timber posts with iron bands, ceiling
// beams, brick ribs of the collectors, mine frames in the crawls, blind arches, collapsed walls with
// roots, holes in the vault with a shaft of cold light, a water channel with plank footbridges and a
// culvert, barrel racks, vats, full shelves, a workbench with a candle, hanging lanterns, the bakery's
// oven and kneading trough, the forge's anvil and shackles, and the floor's clutter: puddles, straw,
// bricks, leaves, a child's shoe, a tipped bucket, chalk marks. Every piece is primitives in materials
// that a real asset replaces later; tools/level-kit.mjs places them (level.props), Arch3D.addLevelProps
// builds and merges them per material.
// Local frame of a prop: x along the wall, +z toward the wall (a wall prop's back wall at z = +80, it
// stands 0.4 of a cell from the cell's middle), y up; a floor prop is centred on its origin. Units: px = cm.
// p — the prop's record: h (a height to reach: a vault, a beam line), l (a length along x), w (a width
// across), n (a count), v (a variant 0..1).

/** @satisfies {Record<string, any>} */
const Props3D = {
    // A painted texture (a canvas the size of a tile) for a material: worn wood, brick, stone, sacking,
    // earth — the references' surfaces in their simplest form, until the real materials.
    paint(scene, name, hex, kind, seed) {
        const t = new BABYLON.DynamicTexture('prop-tex-' + name, { width: 256, height: 256 }, scene, true);
        const ctx = /** @type {CanvasRenderingContext2D} */ (/** @type {unknown} */ (t.getContext()));
        let a = seed >>> 0;
        const r = () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; };
        const c = World3D.hexColor3(hex), rgb = (k, al) => 'rgba(' + Math.round(Math.min(255, c.r * 255 * k)) + ',' + Math.round(Math.min(255, c.g * 255 * k)) + ',' + Math.round(Math.min(255, c.b * 255 * k)) + ',' + (al == null ? 1 : al) + ')';
        ctx.fillStyle = rgb(1);
        ctx.fillRect(0, 0, 256, 256);
        if (kind === 'wood') {
            for (let q = 0; q < 70; q++) { ctx.fillStyle = rgb(0.65 + r() * 0.6, 0.35); ctx.fillRect(0, r() * 256, 256, 1 + r() * 3); }
            for (let q = 0; q < 6; q++) { ctx.fillStyle = rgb(0.5, 0.5); ctx.beginPath(); ctx.ellipse(r() * 256, r() * 256, 4 + r() * 6, 2 + r() * 3, 0, 0, 7); ctx.fill(); }
            ctx.fillStyle = rgb(0.45, 0.8);
            for (let y = 0; y < 256; y += 64) ctx.fillRect(0, y, 256, 2);
        } else if (kind === 'brick') {
            for (let row = 0; row < 8; row++) for (let col = -1; col < 4; col++) {
                const x = col * 64 + (row % 2) * 32, y = row * 32;
                ctx.fillStyle = rgb(0.8 + r() * 0.45);
                ctx.fillRect(x + 2, y + 2, 60, 28);
            }
        } else if (kind === 'stone') {
            for (let q = 0; q < 9; q++) { ctx.fillStyle = rgb(0.8 + r() * 0.4); ctx.fillRect((q % 3) * 85 + 3, Math.floor(q / 3) * 85 + 3, 80, 80); }
        } else if (kind === 'cloth') {
            for (let q = 0; q < 256; q += 4) { ctx.fillStyle = rgb(0.85, 0.5); ctx.fillRect(q, 0, 1, 256); ctx.fillRect(0, q, 256, 1); }
            for (let q = 0; q < 40; q++) { ctx.fillStyle = rgb(0.7 + r() * 0.5, 0.25); ctx.fillRect(r() * 256, r() * 256, 10 + r() * 30, 8 + r() * 20); }
        } else {
            for (let q = 0; q < 160; q++) { ctx.fillStyle = rgb(0.6 + r() * 0.7, 0.4); ctx.beginPath(); ctx.arc(r() * 256, r() * 256, 2 + r() * 10, 0, 7); ctx.fill(); }
        }
        t.update(true);
        t.wrapU = t.wrapV = BABYLON.Texture.WRAP_ADDRESSMODE;
        return t;
    },

    // A material's flat colour becomes its painted texture (the colour is baked into it).
    textured(scene, m, kind, seed) {
        if (!m || m.diffuseTexture) return m;
        const c = m.diffuseColor, hex = (Math.round(c.r * 255) << 16) | (Math.round(c.g * 255) << 8) | Math.round(c.b * 255);
        m.diffuseTexture = this.paint(scene, m.name, hex, kind, seed);
        m.diffuseColor = new BABYLON.Color3(1, 1, 1);
        return m;
    },

    // The materials the kit needs beyond Arch3D's own (wood, dark wood, iron, canvas, ember).
    mats(scene, base) {
        const mat = (name, hex, spec, glow, alpha) => {
            const m = new BABYLON.StandardMaterial('prop-' + name, scene);
            m.diffuseColor = World3D.hexColor3(hex);
            m.specularColor = new BABYLON.Color3(spec, spec, spec);
            if (glow != null) m.emissiveColor = World3D.hexColor3(glow);
            if (alpha != null) {
                m.alpha = alpha;
                m.disableLighting = true;
                m.backFaceCulling = false;
            }
            m.maxSimultaneousLights = 6;
            return m;
        };
        const water = mat('water', 0x2c3024, 0.9);
        water.specularPower = 48;
        const mud = mat('mud', 0x3a2c20, 0.45);
        mud.specularPower = 30;
        const puddle = mat('puddle', 0x34322b, 0.85);
        puddle.specularPower = 70;
        // the props' own wood (painted): the base wood is cloned for every container, a painted texture
        // does not survive the clone
        const out = Object.assign({}, base, { wood: mat('wood', 0x4a3426, 0.08), darkWood: mat('dark-wood', 0x2a1e17, 0.05) }, {
            clay: mat('clay', 0x7b4b32, 0.06), bone: mat('bone', 0xb9ae95, 0.1), wax: mat('wax', 0xd6c38e, 0.05, 0x2a2010),
            paper: mat('paper', 0xcdbf9f, 0.02), cloth: mat('cloth', 0x5b2a2a, 0.04), straw: mat('straw', 0x8a7445, 0.03), green: mat('ledger', 0x3d4a36, 0.04),
            brick: mat('brick', 0x7a4b3a, 0.08), stone: mat('stone', 0x55564f, 0.12), earth: mat('earth', 0x7a6248, 0.03), root: mat('root', 0x2e2219, 0.04),
            moss: mat('moss', 0x3b4a2a, 0.04), leaf: mat('leaf', 0x8a4f22, 0.03), rope: mat('rope', 0x7a6644, 0.03), tin: mat('tin', 0x7d7b74, 0.5),
            rag: mat('rag', 0x9a8e74, 0.03), flour: mat('flour', 0xd9d2c0, 0.02), bread: mat('bread', 0x8c5a2e, 0.06), herb: mat('herb', 0x4c5a32, 0.03),
            coal: mat('coal', 0x161412, 0.2), chalk: mat('chalk', 0xd8d4c8, 0.02, 0x202020), plaster: mat('plaster', 0xb59c76, 0.03, 0x2e2415), warm: mat('warm', 0xffb868, 0, 0xd98a3a, 0.13),
            water, puddle, mud, glass: mat('glass', 0xe0a35a, 0.3, 0xd9883a), sky: mat('skyhole', 0x8fa6b8, 0, 0x8fa6b8),
            shaft: mat('shaft', 0xb8c8d6, 0, 0x8aa0b4, 0.16), spill: mat('spill', 0x5a6f78, 0, 0x2a3a44, 0.45)
        });
        const T = (m, kind, seed) => this.textured(scene, m, kind, seed);
        out.dark = out.darkWood;
        T(out.wood, 'wood', 3); T(out.darkWood, 'wood', 5); T(out.brick, 'brick', 7); T(out.stone, 'stone', 11);
        out.canvas = mat('canvas', 0x6b5a42, 0.05); T(out.canvas, 'cloth', 13); T(out.earth, 'earth', 17); T(out.plaster, 'earth', 29); T(out.straw, 'wood', 19); T(out.clay, 'earth', 23); T(out.rag, 'cloth', 29);
        return out;
    },

    // The builders: k — { box, cyl, ball, torus, mt } from Arch3D.addLevelProps (they add to the prop's root).
    kit(k) {
        const { box, cyl, ball, torus, mt } = k, P = Math.PI;
        // a pseudo-random series from the prop's variant (the same layout every load)
        const rnd = (p) => { let a = Math.floor((p.v || 0.5) * 2 ** 31) >>> 0; return () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; }; };
        const barrelLying = (x, y, z, d, len, m) => { cyl(d, d, len, x, y, z, m || mt.wood, P / 2, 0); for (const f of [-0.34, 0.34]) cyl(d + 4, d + 4, 5, x, y, z + f * len, mt.iron, P / 2, 0); };
        const jug = (x, y, z, s) => { cyl(14 * s, 22 * s, 26 * s, x, y + 13 * s, z, mt.clay); cyl(9 * s, 14 * s, 9 * s, x, y + 30 * s, z, mt.clay); };
        const bowls = (x, y, z, n) => { for (let q = 0; q < n; q++) cyl(26 - q * 2, 14, 6, x, y + 3 + q * 5, z, mt.clay); };
        const plate = (x, y, z) => cyl(24, 24, 2, x, y + 12, z, mt.clay, P / 2 - 0.25, 0);
        return {
            // --- structure -------------------------------------------------------------------------
            // a timber post to the vault: iron bands, a knee brace to each side under the beam line
            post: (p) => {
                const h = p.h || 360;
                box(34, h, 34, 0, h / 2, 0, mt.darkWood);
                for (const y of [h * 0.22, h * 0.7]) box(38, 7, 38, 0, y, 0, mt.iron);
                if (p.n !== 0) for (const sx of [-1, 1]) box(16, 90, 16, sx * 30, h - 52, 0, mt.darkWood, 0, 0, sx * 0.7);
                box(60, 18, 40, 0, h - 9, 0, mt.darkWood);
            },
            // a ceiling beam along x, l long, under the vault at h; corbels at its ends
            beam: (p) => {
                const l = p.l || 760, h = p.h || 350;
                box(l, 34, 30, 0, h - 17, 0, mt.darkWood);
                for (const sx of [-1, 1]) box(30, 40, 44, sx * (l / 2 - 15), h - 54, 0, mt.darkWood);
                for (let q = 0; q < Math.floor(l / 240); q++) box(8, 6, 32, -l / 2 + 120 + q * 240, h - 36, 0, mt.iron);
            },
            // a board ceiling under the vault (a low cellar): planks across the beams (w across x, l along z)
            boards: (p) => {
                const w = p.w || 780, l = p.l || 780, h = p.h || 360;
                box(w, 4, l, 0, h - 4, 0, mt.wood);
                for (let z = -l / 2 + 30; z < l / 2; z += 34) box(w, 2, 3, 0, h - 7, z, mt.darkWood);
            },
            // a collector's brick rib across it (w its width, h its vault): pilasters, haunches, a lintel
            rib: (p) => {
                const w = p.w || 400, h = p.h || 420;
                for (const sx of [-1, 1]) {
                    box(54, h, 44, sx * (w / 2 - 25), h / 2, 0, mt.stone);
                    // its foot down to the bed of the channel by that wall (p.sink px deep on the side p.sinkSide)
                    if (p.sink && p.sinkSide === sx) box(54, p.sink, 44, sx * (w / 2 - 25), -p.sink / 2, 0, mt.stone);
                    box(60, 14, 52, sx * (w / 2 - 25), 7, 0, mt.stone);
                    box(90, 44, 44, sx * (w / 2 - 60), h - 64, 0, mt.stone, 0, 0, sx * 0.6);
                }
                box(w, 40, 44, 0, h - 20, 0, mt.stone);
            },
            // a crawl's mine frame: two posts and a lintel, wedges
            frame: (p) => {
                const w = p.w || 240, h = p.h || 290;
                for (const sx of [-1, 1]) box(20, h, 20, sx * (w / 2 - 12), h / 2, 0, mt.wood, 0, 0, sx * 0.04);
                box(w, 22, 24, 0, h - 11, 0, mt.wood);
                for (const sx of [-1, 1]) box(14, 10, 26, sx * (w / 2 - 34), h - 27, 0, mt.darkWood);
            },
            // a blind brick arch on the wall: its frame and a dark recess
            alcove: (p) => {
                const h = p.h || 300, w = 200;
                box(w - 40, h - 40, 4, 0, (h - 40) / 2, 78, mt.coal);
                for (const sx of [-1, 1]) box(30, h - 40, 24, sx * (w / 2 - 15), (h - 40) / 2, 70, mt.brick);
                for (let q = 0; q < 7; q++) { const a = P * q / 6; box(34, 22, 24, -Math.cos(a) * 84, h - 60 + Math.sin(a) * 50, 70, mt.brick, 0, 0, a - P / 2); }
            },
            // the wall broken through: jagged brick, earth spilling in, roots, a beam's end, bricks around
            collapse: (p) => {
                const r = rnd(p), h = p.h || 360, gap = 300;
                // the earth showing through the gap: layered (Lore: «земля оврага влажная, слоистая»), each
                // layer its own tone and depth
                for (let y = 0, q = 0; y < h; q++) {
                    const t = 26 + r() * 40;
                    box(gap - 10, t, 30 + r() * 40, (r() - 0.5) * 16, y + t / 2, 70 - r() * 20, q % 3 === 1 ? mt.root : q % 3 === 2 ? mt.stone : mt.earth);
                    y += t;
                }
                // the wall's ragged edges: brick columns stepping down into the gap from both sides
                for (const sx of [-1, 1]) for (let c = 0; c < 4; c++) {
                    const top = h * (0.25 + c * 0.2) + r() * 30, x = sx * (gap / 2 - 30 + c * 26);
                    box(30, top, 34, x, top / 2, 70, mt.brick);
                }
                box(gap + 60, h * 0.18, 34, 0, h - h * 0.09, 70, mt.brick);
                // the rubble at its foot: a slope of earth and bricks into the room
                ball(gap + 40, 0, 0, 40, mt.earth, 0.35);
                for (let q = 0; q < 16; q++) box(22, 12, 11, (r() - 0.5) * 300, 6 + r() * 30, -40 + r() * 110, mt.brick, r(), r() * 3, 0);
                for (let q = 0; q < 6; q++) box(18 + r() * 16, 14, 16, (r() - 0.5) * 220, 8, -80 + r() * 60, mt.stone, 0, r() * 3, 0);
                // roots hanging over the gap, a beam's end, moss
                for (let q = 0; q < 7; q++) { const len = 60 + r() * 160; cyl(3, 8, len, -120 + q * 40, h - 30 - len / 2, 60 + r() * 15, mt.root, (r() - 0.5) * 0.4, (r() - 0.5) * 0.4); }
                box(26, 26, 230, 70, h * 0.62, 10, mt.darkWood, 0.5, 0.25, 0);
                ball(70, -80, 10, 10, mt.moss, 0.3);
                for (let q = 0; q < 5; q++) { const len = 40 + r() * 90; cyl(2, 2, len, -100 + q * 50, h - 40 - len / 2, 66, mt.herb); ball(10, -100 + q * 50, h - 40 - len, 66, mt.herb, 1.4); }
            },
            // a curved timber arch across the room (reference 1): posts at both walls, the arch to the vault
            timber_arch: (p) => {
                const l = p.l || 800, h = p.h || 360, spring = h * 0.42, rise = h - spring - 26, n = 9;
                for (const sx of [-1, 1]) { box(30, spring, 30, sx * (l / 2 - 16), spring / 2, 0, mt.darkWood); box(36, 8, 36, sx * (l / 2 - 16), spring - 30, 0, mt.iron); }
                for (let q = 0; q < n; q++) {
                    const a0 = P * q / n, a1 = P * (q + 1) / n, am = (a0 + a1) / 2;
                    const x0 = Math.cos(a0) * (l / 2 - 16), y0 = spring + Math.sin(a0) * rise, x1 = Math.cos(a1) * (l / 2 - 16), y1 = spring + Math.sin(a1) * rise;
                    const len = Math.hypot(x1 - x0, y1 - y0) + 6;
                    box(len, 28, 28, (x0 + x1) / 2, (y0 + y1) / 2, 0, mt.darkWood, 0, 0, Math.atan2(y1 - y0, x1 - x0));
                    void am;
                }
            },
            // a timber bay round the furniture at a wall (reference 2): posts, a low arch, beams to the wall
            bay: (p) => {
                const h = p.h || 360, spring = Math.min(h * 0.42, 190), top = Math.min(h - 24, spring + 170), w = 250, n = 7;
                for (const sx of [-1, 1]) { box(26, spring, 26, sx * w, spring / 2, -70, mt.darkWood); box(30, 7, 30, sx * w, spring - 24, -70, mt.iron); box(22, 22, 150, sx * w, spring - 11, 5, mt.darkWood); }
                for (let q = 0; q < n; q++) {
                    const a0 = P * q / n, a1 = P * (q + 1) / n;
                    const x0 = Math.cos(a0) * w, y0 = spring + Math.sin(a0) * (top - spring), x1 = Math.cos(a1) * w, y1 = spring + Math.sin(a1) * (top - spring);
                    box(Math.hypot(x1 - x0, y1 - y0) + 6, 24, 24, (x0 + x1) / 2, (y0 + y1) / 2, -70, mt.darkWood, 0, 0, Math.atan2(y1 - y0, x1 - x0));
                }
                if (top < h - 40) box(24, h - top, 24, 0, (h + top) / 2, -70, mt.darkWood);
            },
            // a candle on a wall bracket (a room's own light stands on it)
            sconce: (p) => { const h = p.h || 150; box(40, 6, 34, 0, h - 12, 54, mt.darkWood); box(8, 30, 8, 0, h - 30, 68, mt.darkWood, 0.6, 0, 0); cyl(22, 26, 5, 0, h - 7, 54, mt.iron); },
            // green strands hanging from where the daylight gets in
            vines: (p) => { const r = rnd(p), h = p.h || 500; for (let q = 0; q < 9; q++) { const len = 40 + r() * 180, x = (r() - 0.5) * 220, z = (r() - 0.5) * 80; cyl(2, 2.5, len, x, h - len / 2, z, mt.herb); for (let k2 = 0; k2 < 3; k2++) ball(14 + r() * 10, x + (r() - 0.5) * 10, h - len * (0.3 + k2 * 0.3), z, r() < 0.5 ? mt.herb : mt.moss, 0.7); } },
            // trodden mud on the stone (reference 2)
            mud: (p) => { const r = rnd(p); for (let q = 0; q < 4; q++) cyl(70 + r() * 90, 70 + r() * 90, 1, (r() - 0.5) * 200, 0.5 + q * 0.1, (r() - 0.5) * 200, mt.mud).scaling.z = 0.5 + r() * 0.4; },
            // a hole in the vault over the room's middle: the bright sky in it, broken boards round it,
            // roots hanging, a shaft of cold light to the floor and the earth and leaves it let in
            skyhole: (p) => {
                const r = rnd(p), h = p.h || 600;
                cyl(150, 150, 4, 0, h - 6, 0, mt.sky);
                for (let q = 0; q < 8; q++) { const a = q * P / 4; box(120, 10, 26, Math.cos(a) * 100, h - 12, Math.sin(a) * 100, mt.darkWood, 0, -a + P / 2, (r() - 0.5) * 0.3); }
                for (let q = 0; q < 7; q++) { const a = r() * 2 * P, len = 60 + r() * 160; cyl(3, 8, len, Math.cos(a) * 80, h - 10 - len / 2, Math.sin(a) * 80, mt.root, (r() - 0.5) * 0.4, (r() - 0.5) * 0.4); }
                cyl(170, 250, h - 10, 0, (h - 10) / 2, 0, mt.shaft);
                ball(220, 0, 0, 0, mt.earth, 0.12);
                for (let q = 0; q < 14; q++) cyl(12, 12, 1.5, (r() - 0.5) * 300, 4 + r() * 2, (r() - 0.5) * 300, mt.leaf);
                ball(70, 60, 10, -40, mt.moss, 0.3);
            },
            // a well's shaft up to the street grate: the grate's bars, the cold light down, rungs on the wall
            shaft: (p) => {
                const h = p.h || 600;
                cyl(120, 120, 4, 0, h - 6, 0, mt.sky);
                for (let q = -2; q <= 2; q++) box(6, 8, 130, q * 24, h - 14, 0, mt.iron);
                cyl(140, 210, h - 16, 0, (h - 16) / 2, 0, mt.shaft);
                cyl(150, 160, 2, 0, 1, 0, mt.puddle);
            },
            rungs: (p) => {
                const h = p.h || 560;
                for (let y = 40; y < h - 30; y += 46) { box(46, 5, 5, 0, y, 62, mt.iron); for (const sx of [-1, 1]) box(5, 5, 20, sx * 21, y, 72, mt.iron); }
            },
            // the water channel along the wall (l long): stone curbs, brown water
            // the channel sunk in the floor (the floor is cut there, level.floorCuts): stone walls down to
            // the water 40 cm below, a stone bottom, kerb stones at the edge, streaks on the water
            channel: (p) => {
                const l = p.l || 800, cw = 202, r = rnd(p), d = 80;
                box(l, 6, cw, 0, -d, 0, mt.stone);
                box(l, 6, cw - 8, 0, -40, 0, mt.water);
                for (const sz of [-1, 1]) { box(l, d, 12, 0, -d / 2, sz * (cw / 2 - 6), mt.stone); box(l, 5, 26, 0, 2.5, sz * (cw / 2 - 2), mt.stone); }
                for (let q = 0; q < 7; q++) box(40 + r() * 70, 1, 4, (r() - 0.5) * (l - 80), -36.5, (r() - 0.5) * 140, mt.flour);
            },
            // where the channel comes out of the wall: a brick culvert arch, the dark, the water spilling down
            culvert: (p) => {
                box(130, 110, 6, 0, 55, 78, mt.coal);
                for (const sx of [-1, 1]) box(30, 120, 30, sx * 80, 60, 68, mt.brick);
                for (let q = 0; q < 5; q++) { const a = P * q / 4; box(34, 22, 30, -Math.cos(a) * 66, 122 + Math.sin(a) * 30, 68, mt.brick, 0, 0, a - P / 2); }
                box(80, 120, 40, 0, 0, 56, mt.spill, 0.12, 0, 0);
            },
            // a plank footbridge across the channel (along z), rope railings on posts
            // a plank footbridge over the sunk channel (along z), on two sleepers, rope railings on posts
            footbridge: () => {
                for (let q = 0; q < 5; q++) box(34, 7, 300, -72 + q * 36, 4, 0, q % 2 ? mt.wood : mt.darkWood);
                for (const sx of [-1, 1]) box(16, 16, 320, sx * 80, -8, 0, mt.darkWood);
                for (const sx of [-1, 1]) {
                    for (const sz of [-1, 1]) cyl(12, 14, 170, sx * 100, 25, sz * 125, mt.darkWood);
                    cyl(4, 4, 270, sx * 100, 98, 0, mt.rope, P / 2, 0);
                    cyl(4, 4, 270, sx * 100, 70, 0, mt.rope, P / 2 + 0.03, 0);
                }
            },
            // --- the cellar's furniture ----------------------------------------------------------------
            vat: () => { cyl(150, 160, 190, 0, 95, 20, mt.wood); for (const y of [20, 95, 170]) cyl(166, 166, 9, 0, y, 20, mt.iron); cyl(150, 150, 6, 0, 192, 20, mt.darkWood); },
            // barrels lying on a cradle, their ends to the room, taps; n = 2 — a second tier
            rack: (p) => {
                const tiers = p.n || 1;
                for (const sx of [-1, 1]) box(16, 50 + (tiers - 1) * 70, 110, sx * 110, 25 + (tiers - 1) * 35, 20, mt.darkWood);
                for (let t = 0; t < tiers; t++) {
                    const y = 42 + t * 72, n = t ? 2 : 3;
                    for (const sz of [-20, 60]) box(240, 8, 10, 0, y - 32, sz, mt.darkWood);
                    for (let q = 0; q < n; q++) {
                        const x = (q - (n - 1) / 2) * 72;
                        barrelLying(x, y, 20, 64, 110);
                        cyl(5, 5, 14, x, y - 10, -42, mt.iron, P / 2, 0);
                    }
                }
            },
            // the full shelf: jugs, plates leaning back, bowls, a rag hanging, and the dusty outlines of
            // things the Hunger ate (Lore: empty places on the shelves)
            shelf_full: (p) => {
                const r = rnd(p);
                for (const x of [-86, 86]) box(8, 210, 44, x, 105, 52, mt.darkWood);
                box(180, 210, 4, 0, 105, 74, mt.darkWood);
                for (const y of [16, 76, 136, 200]) box(176, 6, 44, 0, y, 52, mt.wood);
                for (const y of [19, 79, 139]) {
                    let x = -72;
                    while (x < 70) {
                        const c = r();
                        if (c < 0.3) { jug(x + 8, y, 52, 0.8 + r() * 0.5); x += 34; }
                        else if (c < 0.5) { plate(x + 10, y, 62); x += 24; }
                        else if (c < 0.68) { bowls(x + 12, y, 50, 2 + Math.floor(r() * 3)); x += 30; }
                        else if (c < 0.82) { box(26, 1, 20, x + 12, y + 1, 50, mt.flour); x += 32; }
                        else x += 22;
                    }
                }
                if (r() < 0.7) box(40, 70, 2, -40 + r() * 80, 105, 29, mt.rag, 0.08, 0, 0.05);
            },
            // the workbench: a big jug, bowls, a rag over its edge, pots under it (one fallen); its candle
            // is the level's light at this spot
            bench: (p) => {
                const r = rnd(p);
                box(200, 10, 76, 0, 82, 34, mt.wood);
                for (const [x, z] of [[-90, 4], [90, 4], [-90, 64], [90, 64]]) box(10, 78, 10, x, 39, z, mt.darkWood);
                box(180, 6, 60, 0, 22, 34, mt.darkWood);
                jug(-60, 87, 40, 1.6);
                bowls(10, 87, 44, 3);
                cyl(22, 26, 6, 52, 90, 30, mt.iron);
                cyl(10, 10, 4, 52, 95, 30, mt.wax);
                box(46, 60, 2, 20 + r() * 30, 58, -4, mt.rag, -0.12, 0, 0);
                jug(-40, 25, 40, 1);
                cyl(20, 26, 30, 40, 13, 10, mt.clay, P / 2, 0.4);
            },
            cabinet: () => { box(120, 90, 50, 0, 45, 52, mt.wood); for (const sx of [-1, 1]) box(54, 70, 2, sx * 29, 48, 26, mt.darkWood); cyl(4, 4, 6, -6, 50, 24, mt.iron, P / 2, 0); cyl(4, 4, 6, 6, 50, 24, mt.iron, P / 2, 0); },
            // a hanging lantern on a chain from the vault at h; its light is the level's glow here
            lantern_hang: (p) => {
                const h = p.h || 360, low = h - 140;
                for (let y = low + 30; y < h; y += 14) torus(10, 2.5, 0, y, 0, mt.iron, (y / 14) % 2 ? 0 : P / 2);
                box(26, 34, 26, 0, low + 4, 0, mt.glass);
                for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(3, 38, 3, sx * 14, low + 4, sz * 14, mt.iron);
                cyl(34, 8, 12, 0, low + 26, 0, mt.iron);
                box(30, 4, 30, 0, low - 14, 0, mt.iron);
            },
            // a lantern on a nail in a collector's wall (its candle is the level's light inside it)
            lantern_wall: () => {
                box(4, 4, 30, 0, 270, 64, mt.iron);
                box(28, 36, 28, 0, 250, 50, mt.glass);
                for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(3, 40, 3, sx * 15, 250, 50 + sz * 15, mt.iron);
                cyl(34, 8, 12, 0, 273, 50, mt.iron);
            },
            // --- the trades ----------------------------------------------------------------------------
            oven: () => {
                box(200, 70, 150, 0, 35, 20, mt.brick);
                ball(190, 0, 70, 20, mt.brick, 0.65);
                box(60, 46, 10, 0, 92, -56, mt.coal);
                cyl(40, 34, 140, 0, 190, 50, mt.brick);
            },
            trough: () => {
                box(200, 50, 70, 0, 75, 34, mt.wood);
                for (const sx of [-1, 1]) box(12, 50, 60, sx * 86, 25, 34, mt.darkWood);
                box(200, 6, 74, 0, 108, 64, mt.darkWood, -1.1, 0, 0);
                box(170, 3, 50, 0, 101, 34, mt.flour);
            },
            peel: () => { cyl(6, 6, 220, 0, 112, 64, mt.wood, 0.2, 0); box(46, 70, 3, 0, 20, 52, mt.wood, 0.2, 0, 0); },
            flour: (p) => { const r = rnd(p); for (let q = 0; q < 3; q++) ball(60 + r() * 20, -50 + q * 50, 22, 30 + r() * 20, mt.flour, 0.75); box(120, 1, 80, 0, 0.5, -10, mt.flour); },
            loaves: () => { for (let q = 0; q < 6; q++) ball(26, -50 + q * 20, 92 + (q % 2) * 4, 40, mt.bread, 0.6); box(140, 6, 50, 0, 84, 40, mt.wood); for (const sx of [-1, 1]) box(8, 84, 8, sx * 62, 42, 40, mt.darkWood); },
            anvil: () => { cyl(70, 80, 60, 0, 30, 0, mt.darkWood); box(80, 26, 34, 0, 72, 0, mt.iron); box(40, 18, 24, 50, 76, 0, mt.iron); box(30, 20, 30, 0, 52, 0, mt.iron); },
            coal: (p) => { const r = rnd(p); for (let q = 0; q < 14; q++) ball(24 + r() * 20, (r() - 0.5) * 120, 8, 20 + (r() - 0.5) * 80, mt.coal, 0.7); },
            shackles: () => { for (let q = 0; q < 3; q++) { box(14, 14, 10, -60 + q * 60, 180, 76, mt.iron); for (let c = 0; c < 4; c++) torus(12, 3, -60 + q * 60, 166 - c * 14, 72, mt.iron, c % 2 ? P / 2 : 0); torus(26, 5, -60 + q * 60, 104, 70, mt.iron, 0); } },
            hay: () => { box(140, 70, 80, 0, 35, 30, mt.straw); box(120, 60, 70, 30, 100, 36, mt.straw, 0, 0.3, 0); },
            wheel: () => { torus(130, 10, 0, 68, 64, mt.darkWood, P / 2, 0.15); for (let q = 0; q < 6; q++) box(6, 120, 6, 0, 68, 64, mt.wood, 0, 0, q * P / 6); },
            spears: () => { box(160, 10, 14, 0, 140, 66, mt.darkWood); for (let q = 0; q < 5; q++) { cyl(5, 5, 230, -64 + q * 32, 115, 56, mt.wood, -0.08, 0); cyl(8, 0.5, 26, -64 + q * 32, 240, 46, mt.iron); } },
            herbs: (p) => { const h = p.h || 360; box(200, 6, 6, 0, h - 40, 50, mt.darkWood); for (let q = 0; q < 6; q++) { cyl(3, 3, 20, -80 + q * 32, h - 54, 50, mt.rope); cyl(22, 4, 40, -80 + q * 32, h - 84, 50, mt.herb); } },
            jars: () => { for (let q = 0; q < 5; q++) cyl(16 + (q % 2) * 8, 18 + (q % 2) * 8, 20 + (q % 3) * 8, -40 + q * 20, 12, 40 + (q % 2) * 16, mt.clay); },
            coffin: () => { box(70, 40, 200, 0, 20, 0, mt.wood, 0, 0.2, 0); box(74, 6, 204, 20, 46, 6, mt.darkWood, 0, 0.35, 0.15); },
            shovel: () => { cyl(6, 6, 150, 0, 100, 66, mt.wood, 0.15, 0); box(34, 44, 3, 0, 18, 56, mt.iron, 0.15, 0, 0); },
            nest: (p) => { const r = rnd(p); ball(200, 0, 0, 10, mt.straw, 0.2); for (let q = 0; q < 6; q++) box(40, 2, 30, (r() - 0.5) * 160, 8, (r() - 0.5) * 120, mt.rag, 0, r() * 3, 0.1); for (let q = 0; q < 5; q++) box(6, 6, 40, (r() - 0.5) * 180, 4, (r() - 0.5) * 140, mt.bone, 0, r() * 3, 0); ball(22, 60, 10, -40, mt.bone, 0.9); },
            // --- groups that stand on the floor, off the ways through the room -----------------------------
            barrels: (p) => {
                const r = rnd(p);
                for (const [x, z] of [[-40, -30], [34, -40], [0, 34]]) { cyl(56, 60, 90, x, 45, z, mt.wood); for (const y of [14, 76]) cyl(62, 62, 5, x, y, z, mt.iron); cyl(54, 54, 3, x, 91, z, mt.darkWood); }
                cyl(40, 42, 60, 70, 30, 40, mt.wood);
                if (r() < 0.6) barrelLying(-80, 30, 40, 58, 86);
                if (r() < 0.5) ball(44, 30, 112, -20, mt.canvas, 0.8);
            },
            crates: (p) => {
                const r = rnd(p);
                box(72, 62, 66, -40, 31, 0, mt.wood); box(74, 8, 68, -40, 54, 0, mt.darkWood);
                box(66, 58, 62, 36, 29, 10, mt.wood, 0, 0.2, 0);
                box(62, 56, 60, -30, 91, 4, mt.wood, 0, -0.25, 0); box(64, 7, 62, -30, 112, 4, mt.darkWood, 0, -0.25, 0);
                if (r() < 0.6) box(46, 36, 40, 60, 18, -50, mt.wood, 0, 0.6, 0);
            },
            table_set: (p) => {
                const r = rnd(p);
                box(150, 8, 84, 0, 76, 0, mt.wood);
                for (const [x, z] of [[-64, -32], [64, -32], [-64, 32], [64, 32]]) box(8, 72, 8, x, 36, z, mt.darkWood);
                for (const sx of [-1, 1]) { cyl(34, 34, 6, sx * 110, 46, (r() - 0.5) * 40, mt.wood); for (const a of [0, 2.1, 4.2]) box(5, 44, 5, sx * 110 + Math.cos(a) * 11, 22, Math.sin(a) * 11, mt.darkWood); }
                jug(-40, 80, -10, 1.2);
                bowls(20, 80, 16, 2);
                cyl(22, 26, 6, 40, 83, -20, mt.iron);
                if (r() < 0.5) box(40, 1, 30, 0, 80.5, 20, mt.rag, 0, 0.4, 0);
            },
            sack_pile: (p) => {
                const r = rnd(p);
                for (let q = 0; q < 5; q++) { const a = q * 1.25; ball(62 + r() * 10, Math.cos(a) * 46, 24 + (q === 4 ? 36 : 0), Math.sin(a) * 40, q === 4 ? mt.flour : mt.canvas, 0.8); }
                cyl(50, 40, 36, 80, 18, -40, mt.straw);
            },
            // --- the floor's clutter -------------------------------------------------------------------
            puddle: (p) => { const w = p.w || 160; cyl(w, w, 1.2, 0, 0.8, 0, mt.puddle).scaling.z = 0.6; },
            straw: (p) => { const r = rnd(p); for (let q = 0; q < 40; q++) box(2, 1.5, 18 + r() * 26, (r() - 0.5) * 170 * (0.4 + r()), 0.8 + r() * 2, (r() - 0.5) * 130 * (0.4 + r()), mt.straw, (r() - 0.5) * 0.3, r() * 3, 0); },
            bricks: (p) => { const r = rnd(p); for (let q = 0; q < 9; q++) box(22, 12, 11, (r() - 0.5) * 160, 6 + (q > 6 ? 12 : 0), (r() - 0.5) * 120, mt.brick, 0, r() * 3, 0); },
            rubble: (p) => { const r = rnd(p); ball(130, 0, 0, 30, mt.earth, 0.22); for (let q = 0; q < 10; q++) box(18 + r() * 20, 12 + r() * 10, 14 + r() * 16, (r() - 0.5) * 140, 8 + r() * 20, 20 + (r() - 0.5) * 80, q % 3 ? mt.brick : mt.stone, r(), r() * 3, 0); },
            // 2026-12-02 a stair down filled in (the gravediggers' stair of tier I): a broad heap of earth over the
            // pit, broken brick and stone on its slopes, a beam's end sticking out
            cavein: (p) => {
                const r = rnd(p);
                ball(460, 0, 0, 0, mt.earth, 0.3);
                ball(280, 70, 30, -50, mt.earth, 0.5);
                ball(200, -90, 10, 80, mt.stone, 0.4);
                for (let q = 0; q < 22; q++) {
                    const a = r() * 2 * P, d = 50 + r() * 170;
                    box(24 + r() * 22, 12 + r() * 10, 16 + r() * 16, Math.cos(a) * d, 10 + Math.max(0, 230 - d) * 0.45, Math.sin(a) * d, q % 3 ? mt.brick : mt.stone, r(), r() * 3, r());
                }
                box(300, 22, 26, 20, 80, -30, mt.darkWood, 0, 0.6, 0.38);
            },
            leaves: (p) => { const r = rnd(p); for (let q = 0; q < 16; q++) cyl(10 + r() * 6, 10 + r() * 6, 1.2, (r() - 0.5) * 200, 1 + r(), (r() - 0.5) * 160, mt.leaf); },
            shoe: () => { box(14, 10, 30, 0, 5, 0, mt.darkWood, 0, 0.6, 0); box(12, 14, 12, -6, 12, -8, mt.darkWood, 0, 0.6, 0); },
            bucket_spill: () => { cyl(36, 30, 36, 0, 16, 0, mt.tin, P / 2 - 0.15, 0.6); cyl(120, 120, 1, 30, 0.8, -50, mt.puddle).scaling.z = 0.55; },
            pots: () => { cyl(30, 36, 40, -30, 20, 30, mt.clay); cyl(22, 28, 30, 10, 15, 40, mt.clay); cyl(24, 30, 34, 40, 14, 10, mt.clay, P / 2, 0.8); },
            crate_open: (p) => { const r = rnd(p); box(80, 50, 70, 0, 25, 20, mt.wood); box(76, 4, 66, 0, 46, 20, mt.straw); box(80, 4, 70, 50, 30, -20, mt.wood, 0.5, r(), 0.4); },
            sacks: (p) => { const r = rnd(p); const n = p.n || 3; for (let q = 0; q < n; q++) { const x = (q - (n - 1) / 2) * 56; ball(60, x, 26, 40 + r() * 20, mt.canvas, 0.85); cyl(10, 18, 14, x, 54, 40, mt.canvas); torus(14, 2.5, x, 50, 40, mt.rope, 0); } },
            stool: () => { cyl(36, 36, 6, 0, 46, 10, mt.wood); for (const a of [0, 2.1, 4.2]) box(5, 44, 5, Math.cos(a) * 12, 22, 10 + Math.sin(a) * 12, mt.darkWood); },
            basket: () => { cyl(56, 42, 40, 0, 20, 10, mt.straw); cyl(58, 58, 4, 0, 40, 10, mt.darkWood); torus(46, 3, 0, 52, 10, mt.straw, 0, 0); },
            roots: (p) => { const r = rnd(p), h = p.h || 420; for (let q = 0; q < 6; q++) { const len = 50 + r() * 120; cyl(2.5, 6, len, (r() - 0.5) * 120, h - len / 2, (r() - 0.5) * 60, mt.root, (r() - 0.5) * 0.4, (r() - 0.5) * 0.4); } },
            // Карма's son's chalk on the wall: an arrow (Lore: arrows, crosses, no letters)
            chalk: (p) => { const y = 130 + (p.v || 0) * 40; box(60, 4, 1, 0, y, 78, mt.chalk); box(22, 4, 1, 24, y + 8, 78, mt.chalk, 0, 0, -0.7); box(22, 4, 1, 24, y - 8, 78, mt.chalk, 0, 0, 0.7); },
            // a drain grate in the floor of a collector
            grate_floor: () => { box(110, 1, 110, 0, 0.6, 0, mt.coal); for (let q = -2; q <= 2; q++) box(6, 3, 110, q * 22, 2, 0, mt.iron); },
            // Тибо's round: flour where he walks
            flour_trail: (p) => { const r = rnd(p); for (let q = 0; q < 4; q++) cyl(40 + r() * 30, 40 + r() * 30, 0.8, (r() - 0.5) * 200, 0.7, (r() - 0.5) * 120, mt.flour).scaling.z = 0.6; }
        };
    }
};
