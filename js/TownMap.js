// TownMap.js — the plan of Кромка drawn on a canvas (#69) in the artbook's ink-map manner
// («Карта оставшихся»): parchment, worn roads to the square, the cemetery slope with its crosses,
// houses as hatched blocks, empty quarters outlined, the eastern fissure, the north arrow. The names
// are UI buttons over it (TownScene) — the picture has no text of places. One data URL, cached.

/** @satisfies {Record<string, any>} */
const TownMap = {
    W: 900,
    H: 560,
    K: 2,                      // drawn twice as big: crisp on a large screen
    /** @type {string} */
    url: '',

    image() {
        if (this.url) return this.url;
        const c = document.createElement('canvas'), W = this.W, H = this.H, K = this.K;
        c.width = W * K;
        c.height = H * K;
        const g = /** @type {CanvasRenderingContext2D} */ (c.getContext('2d'));
        g.scale(K, K);
        this.draw(g, W, H);
        return (this.url = c.toDataURL());
    },

    // A small seeded generator: the plan is the same every time.
    rng(seed) {
        let a = seed >>> 0;
        return () => {
            a = (a + 0x6D2B79F5) >>> 0;
            let t = Math.imul(a ^ (a >>> 15), a | 1);
            t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
            return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
    },

    draw(g, W, H) {
        const r = this.rng(41), INK = '#3a2f24', MUTED = '#8a7c66';
        // parchment
        g.fillStyle = '#e3d8c2';
        g.fillRect(0, 0, W, H);
        for (let k = 0; k < 2600; k++) {
            g.fillStyle = 'rgba(120,96,64,' + (0.03 + r() * 0.05) + ')';
            g.fillRect(r() * W, r() * H, 1 + r() * 2, 1 + r() * 2);
        }
        // roads to the square
        const S = TOWN_SQUARE, P = TOWN_PLACES;
        g.lineCap = 'round';
        g.lineJoin = 'round';
        const road = (pts, w) => {
            g.strokeStyle = '#c4b291';
            g.lineWidth = w;
            g.beginPath();
            g.moveTo(pts[0][0], pts[0][1]);
            for (let k = 1; k < pts.length - 1; k++) { const mx = (pts[k][0] + pts[k + 1][0]) / 2, my = (pts[k][1] + pts[k + 1][1]) / 2; g.quadraticCurveTo(pts[k][0], pts[k][1], mx, my); }
            const l = pts[pts.length - 1];
            g.lineTo(l[0], l[1]);
            g.stroke();
        };
        road([[0, 470], [P.gate.x, P.gate.y], [210, 420], [S.x, S.y]], 22);
        road([[S.x, S.y], [P.tavern.x, P.tavern.y], [P.hall.x, P.hall.y + 20]], 14);
        road([[S.x, S.y], [330, 300], [235, 230], [P.crypt.x + 20, P.crypt.y + 10]], 14);
        road([[P.crypt.x + 20, P.crypt.y], [P.cemetery.x, P.cemetery.y + 18]], 9);
        road([[S.x, S.y], [P.forge.x + 20, P.forge.y - 10]], 12);
        road([[S.x, S.y], [520, 360], [P.market.x, P.market.y]], 12);
        road([[S.x, S.y], [520, 300], [640, 300], [P.descent.x, P.descent.y]], 12);
        road([[520, 300], [P.watch.x, P.watch.y + 15]], 9);
        road([[520, 360], [P.veda.x, P.veda.y - 15]], 8);
        // the square
        g.fillStyle = '#d2c3a2';
        g.beginPath(); g.ellipse(S.x, S.y, 46, 30, 0, 0, Math.PI * 2); g.fill();
        g.strokeStyle = '#a99674'; g.lineWidth = 1.2; g.stroke();
        // the eastern fissure: a jagged dark tongue down the east edge, hatched
        const pts = [];
        for (let y = -10; y <= H + 10; y += 26) pts.push([800 + (r() - 0.5) * 34 + Math.sin(y / 70) * 14, y]);
        g.fillStyle = '#4f463b';
        g.beginPath();
        g.moveTo(pts[0][0], pts[0][1]);
        for (const p of pts) g.lineTo(p[0], p[1]);
        for (let k = pts.length - 1; k >= 0; k--) g.lineTo(pts[k][0] + 62 + (r() - 0.5) * 20, pts[k][1]);
        g.closePath();
        g.fill();
        g.strokeStyle = '#7d6f5a'; g.lineWidth = 1.5; g.stroke();
        g.strokeStyle = 'rgba(200,184,150,0.35)'; g.lineWidth = 1;
        for (let y = 10; y < H; y += 22) { g.beginPath(); g.moveTo(812, y); g.lineTo(848, y + 12); g.stroke(); }
        g.save(); g.translate(833, H * 0.74); g.rotate(Math.PI / 2);
        g.fillStyle = '#e3d8c2'; g.font = 'bold 13px serif'; g.textAlign = 'center';
        g.fillText('ВОСТОЧНЫЙ  РАЗЛОМ', 0, 4); g.restore();
        // the cemetery slope: grass hatching, stones and crosses
        g.fillStyle = 'rgba(128,120,88,0.18)';
        g.beginPath(); g.ellipse(205, 140, 150, 92, -0.2, 0, Math.PI * 2); g.fill();
        for (let k = 0; k < 34; k++) {
            const x = 80 + r() * 250, y = 70 + r() * 150;
            if (Math.hypot(x - P.crypt.x, y - P.crypt.y) < 34 || Math.hypot(x - P.cemetery.x, y - P.cemetery.y) < 28) continue;
            g.strokeStyle = INK; g.lineWidth = 1.2;
            if (r() < 0.5) { g.beginPath(); g.moveTo(x, y - 6); g.lineTo(x, y + 6); g.moveTo(x - 4, y - 2); g.lineTo(x + 4, y - 2); g.stroke(); }
            else { g.fillStyle = '#9b8c72'; g.beginPath(); g.ellipse(x, y, 4, 5.5, 0, Math.PI, 0); g.lineTo(x + 4, y + 4); g.lineTo(x - 4, y + 4); g.closePath(); g.fill(); g.stroke(); }
        }
        g.fillStyle = MUTED; g.font = 'bold 11px sans-serif'; g.textAlign = 'left';
        g.fillText('КЛАДБИЩЕНСКИЙ СКЛОН', 60, 238);
        // empty quarters: outlined, crossed out lightly
        for (const [x, y, w, h] of [[95, 300, 46, 30], [160, 470, 52, 30], [350, 445, 46, 28], [500, 150, 50, 30], [680, 450, 44, 30], [690, 130, 40, 26], [380, 190, 44, 28]]) {
            g.strokeStyle = '#a89a80'; g.lineWidth = 1; g.setLineDash([4, 3]);
            g.strokeRect(x, y, w, h); g.setLineDash([]);
            g.beginPath(); g.moveTo(x, y); g.lineTo(x + w, y + h); g.stroke();
        }
        // houses of the places: hatched blocks (closed ones paler); the descent — a dark pit
        for (const id of Object.keys(P)) {
            const p = P[id];
            if (id === 'descent') {
                g.fillStyle = '#1b1612'; g.beginPath(); g.ellipse(p.x, p.y, 24, 15, 0, 0, Math.PI * 2); g.fill();
                g.strokeStyle = '#b8913f'; g.lineWidth = 2; g.stroke();
                for (let k = 0; k < 4; k++) { g.strokeStyle = '#6e5f4a'; g.lineWidth = 2; g.beginPath(); g.moveTo(p.x - 14 + k * 3, p.y - 8 + k * 4); g.lineTo(p.x + 10 - k * 3, p.y - 8 + k * 4); g.stroke(); }
                continue;
            }
            const w = id === 'crypt' ? 40 : 54, h = id === 'crypt' ? 30 : 34, x = p.x - w / 2, y = p.y - h / 2;
            const shut = p.open === false;
            g.fillStyle = shut ? '#cbbd9f' : id === 'crypt' ? '#9b927f' : '#ad9271';
            g.fillRect(x, y, w, h);
            g.strokeStyle = shut ? '#9c8e74' : INK; g.lineWidth = shut ? 1 : 1.4;
            g.strokeRect(x, y, w, h);
            g.beginPath(); g.moveTo(x, y); g.lineTo(x + w, y + h); g.moveTo(x + w, y); g.lineTo(x, y + h);
            g.strokeStyle = shut ? '#b4a688' : '#76624a'; g.lineWidth = 0.8; g.stroke();
            if (id === 'forge') { g.fillStyle = '#e0a35a'; g.beginPath(); g.arc(p.x + w / 2 - 8, p.y - h / 2 + 7, 4, 0, Math.PI * 2); g.fill(); }
        }
        g.fillStyle = INK; g.font = 'bold 12px sans-serif'; g.textAlign = 'center';
        g.fillText('ЖИЛОЕ ЯДРО', S.x, S.y + 4);
        // the way out of town and the north arrow
        g.strokeStyle = INK; g.lineWidth = 1.4;
        g.beginPath(); g.moveTo(60, 500); g.lineTo(18, 500); g.lineTo(26, 494); g.moveTo(18, 500); g.lineTo(26, 506); g.stroke();
        g.fillStyle = MUTED; g.font = '11px sans-serif'; g.textAlign = 'left'; g.fillText('дорога из города', 20, 520);
        g.beginPath(); g.moveTo(770, 70); g.lineTo(770, 30); g.lineTo(764, 40); g.moveTo(770, 30); g.lineTo(776, 40); g.stroke();
        g.fillStyle = INK; g.font = 'bold 14px serif'; g.textAlign = 'center'; g.fillText('С', 770, 22);
        g.fillStyle = MUTED; g.font = 'italic 11px serif'; g.textAlign = 'left'; g.fillText('Схема связей. Без масштаба.', 14, H - 12);
        // a frame
        g.strokeStyle = '#8f7a55'; g.lineWidth = 3; g.strokeRect(2, 2, W - 4, H - 4);
    }
};
