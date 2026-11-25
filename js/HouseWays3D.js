// HouseWays3D.js — how a cellar of tier 1 leads up into its house (2026-11-25, the user: the tier is the
// cellars of real houses, so each has its way up): a ladder to an open hatch, a straight stair along
// the wall, a corner stair, stone steps to a boarded house door, a shut hatch with a broken ladder.
// Dressing only: nobody climbs them (most are broken), the rules never read them. A way that breaks
// through the vault is ONE prop that brings all of it: the stairs, a HOLE in the vault over them
// (Dungeon3D leaves it out of the ceiling, Arch3D of the board ceiling and the beams), a room of the
// house seen through it and its warm light. Moved in the level editor, all of it moves.
// Local frame as in Props3D: x along the wall, +z toward the wall (its face at z = +80 for a prop 0.4 of a
// cell off the middle), y up; px = cm. p.h — the vault; p.n = 1 — broken; p.v < 0.5 — mirrored along x.

/** @satisfies {Record<string, any>} */
const HouseWays3D = {
    DIRS: [[0, -1], [1, 0], [0, 1], [-1, 0]],

    mirror(p) { return (p.v == null ? 0.7 : p.v) < 0.5 ? -1 : 1; },

    // The hole in the vault, local [x0, z0, x1, z1]; null — the way does not break through it.
    hole(p) {
        const m = this.mirror(p), flip = (r) => (m > 0 ? r : [-r[2], r[1], -r[0], r[3]]);
        if (p.t === 'house_ladder') return [-74, -56, 74, 78];
        if (p.t === 'house_stair') return flip([-10, -46, 244, 78]);
        if (p.t === 'house_corner') return flip([262, -330, 398, -70]);
        return null;
    },

    // The room of the house over the hole, local [x0, z0, x1, z1] (inside the cell: the void over a low
    // cellar is closed rock on all sides).
    room(p) {
        const m = this.mirror(p), flip = (r) => (m > 0 ? r : [-r[2], r[1], -r[0], r[3]]);
        if (p.t === 'house_ladder') return [-260, -330, 260, 78];
        if (p.t === 'house_stair') return flip([-240, -330, 350, 78]);
        if (p.t === 'house_corner') return flip([-60, -460, 398, 78]);
        return null;
    },

    // A local rect of a prop on the map: its bounding rect [x0, y0, x1, y1] in map px.
    toMap(p, r, cell) {
        const [wx, wy] = this.DIRS[p.r || 0], th = Math.atan2(wx, wy) + (p.a || 0) * Math.PI / 180, s = p.s || 1, c = Math.cos(th), sn = Math.sin(th);
        const ox = (p.i + 0.5 + (p.dx || 0)) * cell, oy = (p.j + 0.5 + (p.dy || 0)) * cell, xs = [], ys = [];
        for (const [x, z] of [[r[0], r[1]], [r[2], r[1]], [r[0], r[3]], [r[2], r[3]]]) { xs.push(ox + s * (x * c + z * sn)); ys.push(oy + s * (-x * sn + z * c)); }
        return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
    },

    // The holes of a level's props, map px rects.
    holesOf(props, cell) {
        const out = [];
        for (const p of props || []) { const r = this.hole(p); if (r) out.push(this.toMap(p, r, cell)); }
        return out;
    },

    // The warm light of each room above and of each door's crack: level light records (Dungeon3D.addGlow).
    lightsOf(props, cell) {
        const out = [];
        for (const p of props || []) {
            const r = this.room(p), h = p.h || 360;
            if (r) {
                const b = this.toMap(p, this.hole(p), cell), x = (b[0] + b[2]) / 2, y = (b[1] + b[3]) / 2;
                out.push({ i: p.i, j: p.j, dx: x - (p.i + 0.5) * cell, dy: y - (p.j + 0.5) * cell, h: h + 70 + (p.y || 0), scale: 1.25, color: 0xffb060 });
            } else if (p.t === 'house_door') {
                const b = this.toMap(p, [this.mirror(p) * 75 - 5, 20, this.mirror(p) * 75 + 5, 30], cell), x = (b[0] + b[2]) / 2, y = (b[1] + b[3]) / 2;
                out.push({ i: p.i, j: p.j, dx: x - (p.i + 0.5) * cell, dy: y - (p.j + 0.5) * cell, h: 190, scale: 0.7, color: 0xffa850 });
            }
        }
        return out;
    },

    // The builders: k — { box, cyl, ball, torus, mt }, as Props3D.kit.
    kit(k) {
        const { box, cyl, ball, torus, mt } = k, P = Math.PI;
        const rnd = (p) => { let a = Math.floor((p.v == null ? 0.7 : p.v) * 2 ** 31 + 17) >>> 0; return () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; }; };
        // a plank from point to point of a local line (a board with its long axis along it), thick t, wide w
        const bar = (x0, y0, z0, x1, y1, z1, w, t, m) => {
            const dx = x1 - x0, dy = y1 - y0, dz = z1 - z0, len = Math.hypot(dx, dy, dz), flat = Math.hypot(dx, dz);
            return box(len, t, w, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, m, 0, -Math.atan2(dz, dx), Math.atan2(dy, flat));
        };
        // the room of the house over a hole: the floor's edge, plastered walls, a window, a door, a shelf, a lamp
        const upper = (p, r) => {
            const [hx0, hz0, hx1, hz1] = HouseWays3D.hole(p), [x0, z0, x1, z1] = HouseWays3D.room(p), h = p.h || 360, y = h + 30, H = 230;
            const W = x1 - x0, D = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, hw = hx1 - hx0, hd = hz1 - hz0, hcx = (hx0 + hx1) / 2, hcz = (hz0 + hz1) / 2;
            // the thickness of the floor round the hole: joists and the boards' ends
            for (const sz of [-1, 1]) { box(hw + 40, 36, 14, hcx, h + 14, sz < 0 ? hz0 - 7 : hz1 + 7, mt.darkWood); box(hw + 24, 6, 20, hcx, h + 33, sz < 0 ? hz0 - 6 : hz1 + 6, mt.wood); }
            for (const sx of [-1, 1]) { box(14, 36, hd + 40, sx < 0 ? hx0 - 7 : hx1 + 7, h + 14, hcz, mt.darkWood); box(20, 6, hd + 24, sx < 0 ? hx0 - 6 : hx1 + 6, h + 33, hcz, mt.wood); }
            // the warm light of the house falls through the hole: a shaft of it, a pool on the floor
            cyl(Math.min(hw, hd) * 0.95, Math.min(hw, hd) * 1.5, h - 6, hcx, (h - 6) / 2, hcz, mt.warm);
            // a fringe of splinters at the rim
            for (let q = 0; q < 8; q++) box(5 + r() * 8, 14 + r() * 26, 4, hx0 + r() * hw, h + 2 - r() * 10, r() < 0.5 ? hz0 : hz1, mt.wood, 0, 0, (r() - 0.5) * 0.4);
            // the walls: plaster over boards, the ceiling with beams, plaster fallen in patches
            const wall = (w, d, x, z) => { box(w, H, d, x, y + H / 2, z, mt.plaster); box(w + (w > d ? 0 : 2), 72, d + 2, x, y + 36, z, mt.wood); box(w + (w > d ? 2 : 4), 8, d + 4, x, y + 74, z, mt.darkWood); };
            wall(W, 8, cx, z1 + 0); wall(W, 8, cx, z0); wall(8, D, x0, cz); wall(8, D, x1, cz);
            box(W, 6, D, cx, y + H + 3, cz, mt.wood);
            for (let q = 0; q < Math.max(2, Math.round(W / 130)); q++) box(16, 20, D, x0 + W * (q + 0.5) / Math.max(2, Math.round(W / 130)), y + H - 8, cz, mt.darkWood);
            // a window in the far wall with a ragged curtain, a closed door at the side, a picture
            const wx = cx + W * 0.18, wy = y + 130;
            box(112, 106, 6, wx, wy, z0 + 6, mt.darkWood);
            box(96, 90, 4, wx, wy, z0 + 9, mt.sky);
            box(5, 92, 6, wx, wy, z0 + 11, mt.darkWood); box(98, 5, 6, wx, wy, z0 + 11, mt.darkWood);
            box(40, 120, 4, wx - 58, wy - 6, z0 + 12, mt.cloth, 0, 0, 0.04); box(34, 70, 4, wx + 60, wy + 26, z0 + 12, mt.cloth, 0, 0, -0.06);
            box(10, 190, 96, x0 + 5, y + 95, cz - 30, mt.darkWood); box(6, 178, 82, x0 + 10, y + 92, cz - 30, mt.wood); box(8, 8, 8, x0 + 16, y + 92, cz - 66, mt.iron);
            box(4, 4, 80, x0 + 13, y + 6, cz - 30, mt.glass);
            // furniture near the hole: a shelf of crockery, a stool tipped at the edge, a hanging lamp
            box(120, 6, 22, cx - W * 0.28, y + 120, z0 + 17, mt.wood);
            for (let q = 0; q < 4; q++) cyl(14, 16, 18, cx - W * 0.28 - 42 + q * 28, y + 132, z0 + 17, mt.clay);
            box(8, 46, 60, x1 - 14, y + 23, cz + D * 0.15, mt.darkWood); box(60, 6, 60, x1 - 40, y + 46, cz + D * 0.15, mt.wood);
            const lx = hcx + (hcx > cx ? -30 : 30);
            cyl(2, 2, 60, lx, y + H - 30, hcz - 40, mt.iron); cyl(16, 22, 24, lx, y + H - 70, hcz - 40, mt.iron); cyl(14, 14, 16, lx, y + H - 70, hcz - 40, mt.glass); cyl(10, 22, 8, lx, y + H - 56, hcz - 40, mt.iron);
            // boards fallen across the hole's far edge
            for (let q = 0; q < 2; q++) box(40 + r() * 40, 4, 16, hcx + (r() - 0.5) * hw, h + 40, hz0 - 10 - r() * 30, mt.wood, 0, r() * 2, 0);
        };
        const debris = (p, r, x, z, n) => {
            for (let q = 0; q < n; q++) box(50 + r() * 70, 5, 14 + r() * 10, x + (r() - 0.5) * 150, 3 + r() * 4 + q, z + (r() - 0.5) * 90, r() < 0.5 ? mt.wood : mt.darkWood, (r() - 0.5) * 0.3, r() * 3, (r() - 0.5) * 0.2);
            ball(46, x, 2, z, mt.earth, 0.25);
            for (let q = 0; q < 5; q++) box(16 + r() * 12, 10, 12, x + (r() - 0.5) * 140, 5, z + (r() - 0.5) * 80, mt.stone, 0, r() * 3, 0);
        };
        return {
            // --- the ways up into the house ---------------------------------------------------------------
            // a ladder propped against an open hatch; broken: rungs gone, one rail split
            house_ladder: (p) => {
                const r = rnd(p), h = p.h || 360, top = h + 46, broken = p.n === 1;
                upper(p, r);
                const z0 = -150, z1 = 26;
                for (const sx of [-1, 1]) {
                    if (broken && sx > 0) { bar(sx * 26, 0, z0, sx * 26, top * 0.46, z0 + (z1 - z0) * 0.46, 8, 10, mt.wood); bar(sx * 26, top * 0.6, z0 + (z1 - z0) * 0.6, sx * 30, top, z1, 8, 10, mt.wood); } else bar(sx * 26, 0, z0, sx * 26, top, z1, 8, 10, mt.wood);
                }
                const n = Math.round(top / 32);
                for (let q = 1; q < n; q++) {
                    if (broken && q >= 4 && q <= 6) continue;
                    const f = q / n, y = top * f, z = z0 + (z1 - z0) * f;
                    box(58, 5, 7, 0, y, z, mt.darkWood, 0, 0, broken && q === 7 ? 0.28 : 0);
                }
                for (const sx of [-1, 1]) { box(10, 6, 12, sx * 26, 3, z0, mt.iron); box(12, 10, 10, sx * 30, top - 6, z1, mt.iron); }
                // the hatch door laid open on the floor above, its iron ring
                box(150, 8, 124, 0, h + 110, -230, mt.wood, -0.5, 0, 0); for (const x of [-50, 50]) box(14, 12, 128, x, h + 112, -230, mt.darkWood, -0.5, 0, 0); torus(22, 4, 0, h + 128, -250, mt.iron, -0.5, 0);
                if (broken) debris(p, r, 30, -90, 4);
                box(120, 5, 40, 0, 2, -150, mt.straw);
            },
            // a straight stair along the wall up through the vault; broken: its middle fell
            house_stair: (p) => {
                const r = rnd(p), m = HouseWays3D.mirror(p), h = p.h || 360, rise = h + 34, n = 14, run = 31, x0 = -216, broken = p.n === 1;
                upper(p, r);
                const X = (q) => m * (x0 + q * run), Y = (q) => rise * q / n, gone = (q) => broken && q >= 6 && q <= 9;
                // the treads, the boards behind them, a string on each side in two parts where it broke
                for (let q = 1; q <= n; q++) {
                    if (gone(q)) continue;
                    box(run + 6, 5, 106, X(q - 0.5), Y(q), 26, mt.wood, 0, 0, broken && (q === 5 || q === 10) ? m * 0.16 : 0);
                    box(4, Y(q) - Y(q - 1) + 4, 100, X(q - 1) + m * 2, (Y(q) + Y(q - 1)) / 2, 26, mt.darkWood);
                }
                for (const z of [-30, 80]) {
                    if (broken) { bar(X(0), 6, z, X(5.4), Y(5.4), z, 10, 26, mt.darkWood); bar(X(9.6), Y(9.6) + 6, z, X(n), Y(n) + 8, z, 10, 26, mt.darkWood); } else bar(X(0), 6, z, X(n), Y(n) + 8, z, 10, 26, mt.darkWood);
                }
                // the handrail's posts and rail at the open side, the newel at its foot, struts under the upper part
                for (const q of [0, 3, 10, 13]) { if (gone(q)) continue; box(9, 74, 9, X(q) + m * 4, Y(q) + 40, -34, mt.darkWood); }
                bar(X(0) + m * 4, 80, -34, X(3) + m * 4, Y(3) + 76, -34, 9, 8, mt.wood); if (!broken) bar(X(3) + m * 4, Y(3) + 76, -34, X(13) + m * 4, Y(13) + 76, -34, 9, 8, mt.wood); else bar(X(10) + m * 4, Y(10) + 76, -34, X(13) + m * 4, Y(13) + 76, -34, 9, 8, mt.wood);
                for (const q of [10.6, 13]) box(16, Y(q) - 8, 16, X(q), (Y(q) - 8) / 2, -24, mt.darkWood);
                box(16, 80, 16, X(0) + m * 2, 40, -30, mt.darkWood); cyl(18, 18, 10, X(0) + m * 2, 84, -30, mt.darkWood);
                // the landing boards at the head of it, under the hole's rim
                box(70, 8, 120, m * (x0 + n * run + 40), h + 30, 20, mt.wood);
                if (broken) debris(p, r, m * -40, 20, 7);
                for (let q = 0; q < 4; q++) if (broken) box(6 + r() * 8, 30 + r() * 40, 8, X(5.3 + r() * 0.3), Y(5.6) + r() * 30, 20 + (r() - 0.5) * 90, mt.darkWood, 0, 0, (r() - 0.5) * 0.7);
            },
            // a stair in a corner, two flights with a landing between; broken: the upper one fell
            house_corner: (p) => {
                const r = rnd(p), m = HouseWays3D.mirror(p), h = p.h || 360, mid = Math.round((h + 34) / 2), n1 = 7, n2 = 7, broken = p.n === 1;
                upper(p, r);
                const x0 = 30, xl = 280, X1 = (q) => m * (x0 + (xl - x0) * q / n1), step = (xl - x0) / n1;
                const Y1 = (q) => mid * q / n1, zA = 24;
                for (let q = 1; q <= n1; q++) { box(step + 6, 5, 104, X1(q - 0.5), Y1(q), zA, mt.wood); box(4, mid / n1 + 4, 100, X1(q - 1) + m * 2, (Y1(q) + Y1(q - 1)) / 2, zA, mt.darkWood); }
                for (const z of [-28, 78]) bar(X1(0), 6, z, X1(n1), mid + 6, z, 10, 26, mt.darkWood);
                // the landing in the corner on posts
                box(126, 10, 126, m * 338, mid - 4, 20, mt.wood); for (const [x, z] of [[280, -36], [396, -36], [280, 76]]) box(14, mid - 8, 14, m * x, (mid - 8) / 2, z, mt.darkWood);
                // the upper flight turns along the next wall toward the cellar's middle, x stays, z falls
                const Z2 = (q) => -34 - q * 37, Y2 = (q) => mid + (h + 34 - mid) * q / n2;
                for (let q = 1; q <= n2; q++) {
                    if (broken && q >= 2 && q <= 4) continue;
                    box(104, 5, 43, m * 338, Y2(q), Z2(q - 0.5), mt.wood); box(100, (Y2(1) - Y2(0)) + 4, 4, m * 338, (Y2(q) + Y2(q - 1)) / 2, Z2(q - 1) - 2, mt.darkWood);
                }
                for (const x of [286, 392]) if (broken) { bar(m * x, Y2(4.4), Z2(4.4), m * x, Y2(n2) + 6, Z2(n2), 10, 26, mt.darkWood); bar(m * x, mid, Z2(0), m * x, Y2(1.2), Z2(1.2), 10, 26, mt.darkWood); } else bar(m * x, mid, Z2(0), m * x, Y2(n2) + 6, Z2(n2), 10, 26, mt.darkWood);
                // the rail on the open side, newels at the turn
                for (const q of [0, 3, 6]) box(9, 74, 9, X1(q), Y1(q) + 38, -30, mt.darkWood);
                bar(X1(0), 74, -30, X1(6), Y1(6) + 74, -30, 9, 8, mt.wood);
                box(14, 110, 14, m * 280, mid + 46, -36, mt.darkWood); cyl(18, 18, 10, m * 280, mid + 104, -36, mt.darkWood);
                if (!broken) { for (const q of [2, 5]) box(9, 74, 9, m * 284, Y2(q) + 38, Z2(q), mt.darkWood); bar(m * 284, mid + 74, Z2(0), m * 284, Y2(6) + 74, Z2(6), 9, 8, mt.wood); } else debris(p, r, m * 330, -150, 6);
            },
            // stone steps along the wall up to a house door, boarded shut; light in its crack; broken: the top steps
            house_door: (p) => {
                const r = rnd(p), m = HouseWays3D.mirror(p), n = 7, rise = 20, run = 32, broken = p.n === 1, top = n * rise;
                for (let q = 1; q <= n; q++) {
                    if (broken && q > n - 3) continue;
                    const hgt = q * rise;
                    box(run, hgt, 116, m * (-30 - (n - q + 0.5) * run), hgt / 2, 22, mt.stone); box(run + 4, 5, 120, m * (-30 - (n - q + 0.5) * run), hgt - 2, 22, mt.darkWood);
                }
                // the landing: a block of stone with a timber curb
                if (!broken) { box(160, top, 118, m * 64, top / 2, 22, mt.stone); box(164, 6, 122, m * 64, top - 2, 22, mt.darkWood); } else { box(150, top, 100, m * 64, top / 2 - 12, 32, mt.stone, 0, 0, m * 0.04); debris(p, r, m * -20, 10, 6); }
                // the house door in the wall: frame, boards nailed across, the lintel and a fanlight with warm light
                const dx = m * 75, dy = top;
                for (const sx of [-1, 1]) box(16, 216, 18, dx + sx * 62, dy + 106, 74, mt.darkWood);
                box(146, 20, 20, dx, dy + 216, 74, mt.darkWood);
                for (let q = 0; q < 5; q++) box(21, 196, 8, dx - 44 + q * 22, dy + 98, 74, q % 2 ? mt.wood : mt.darkWood);
                box(116, 10, 6, dx, dy + 60, 68, mt.darkWood, 0, 0, 0.18); box(116, 10, 6, dx, dy + 150, 68, mt.darkWood, 0, 0, -0.14);
                for (const [x, y] of [[-40, 58], [36, 70], [-34, 152], [40, 146]]) box(4, 4, 4, dx + x, dy + y, 63, mt.iron);
                box(98, 3, 3, dx, dy + 2, 69, mt.glass); box(3, 180, 3, dx - 52, dy + 96, 69, mt.glass);
                box(26, 26, 4, dx + 30, dy + 168, 70, mt.glass); box(26, 3, 5, dx + 30, dy + 168, 68, mt.darkWood); box(3, 26, 5, dx + 30, dy + 168, 68, mt.darkWood);
                // a rail on the open side, hung with a rag
                if (!broken) { for (const q of [0.4, 4, 6.6]) box(8, 70, 8, m * (-30 - (n - q) * run + 8), q * rise + 36, -32, mt.darkWood); box(6, 6, 6, 0, 0, 0, mt.darkWood); }
                box(8, 66, 8, dx + m * 76, top + 34, -30, mt.darkWood); bar(dx - m * 60, top + 66, -30, dx + m * 76, top + 66, -30, 8, 7, mt.wood);
                if (r() < 0.6) box(30, 44, 3, dx + m * 10, top + 46, -26, mt.rag, 0.1, 0, 0.05);
            },
            // a shut hatch in the vault: light in the boards' gaps, a ring, a broken ladder leaning and its rungs about
            house_hatch: (p) => {
                const r = rnd(p), h = p.h || 360;
                box(160, 12, 150, 0, h - 8, 0, mt.darkWood);
                for (let q = 0; q < 5; q++) box(28, 6, 132, -58 + q * 29, h - 16, 0, mt.wood);
                for (const z of [-40, 40]) box(150, 8, 16, 0, h - 22, z, mt.darkWood);
                for (let q = 0; q < 4; q++) box(2.5, 2, 128, -43 + q * 29, h - 19.5, 0, mt.glass);
                torus(26, 4, 0, h - 36, 0, mt.iron, P / 2, 0); cyl(3, 3, 20, 0, h - 28, 0, mt.iron);
                // a broken ladder against the wall: one rail long, one short, half the rungs
                bar(-30, 0, -20, -34, h * 0.78, 60, 8, 10, mt.wood); bar(34, 0, -20, 36, h * 0.5, 34, 8, 10, mt.wood);
                for (let q = 1; q < 7; q++) if (q !== 4) box(64 - (q > 4 ? 20 : 0), 5, 7, 0, q * 34, -18 + q * 11, mt.darkWood, 0, 0, (r() - 0.5) * 0.15);
                debris(p, r, 40, -30, 5);
            }
        };
    }
};
