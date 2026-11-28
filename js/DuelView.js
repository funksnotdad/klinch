// DuelView.js — the duel on screen, no rules here: the enemy stand-in, the attack SHADOWS
// (every attack has its own stroke shape — DuelData `shadow`; an enemy has its own attacks, so
// its own shadows and its own tint) and the clash response: exposure flash, camera shake, sounds.
// It reads the Duel state and never changes it.
// Shapes are polylines in the enemy's local frame: x — toward the hero it faces, y — up,
// z — the enemy's right = the hero's screen-LEFT; px = cm.

class DuelView {
    /**
     * @param {Dungeon3D} dungeon
     * @param {FirstPerson} hero
     * @param {{ i: number, j: number }} cell the enemy's cell; it faces south, toward the hero
     */
    constructor(dungeon, hero, cell) {
        this.dungeon = dungeon;
        this.hero = hero;
        this.scene = dungeon.scene;
        this.cell = cell;
        /** @type {StandIn3D | null} */
        this.figure = null;
        this.enemyId = 'shnyr';
        this.facing = 2;               // the enemy faces the hero: the gym hero looks north
        this.look = '';                // 'shade' — the shnyr with your bag (M14)
        /** @type {BABYLON.Mesh[]} */
        this.strokes = [];
        this.exposure = 0;
        this.shadowsOn = true;
        const mk = (name, hex) => {
            const m = new BABYLON.StandardMaterial(name, this.scene);
            m.disableLighting = true;
            m.emissiveColor = World3D.hexColor3(hex);
            m.alpha = 0.78;
            m.fogEnabled = false;
            m.backFaceCulling = false;
            return m;
        };
        /** Shadow tint per enemy: the shnyr's parchment, the rotter's sickly green. */
        this.mats = { shnyr: mk('shadow-shnyr', 0xe8d6b0), rotter: mk('shadow-rotter', 0xb9c79a) };
    }

    spawn(enemyId) {
        if (this.figure) this.figure.dispose();
        this.enemyId = enemyId;
        const p = this.dungeon.cellCenter(this.cell.i, this.cell.j);
        this.figure = new StandIn3D(this.dungeon.view, enemyId, p.x, p.y, Dungeon3D.headingOf(this.facing), this.look);
        this.clearShadows();
    }

    // The beaten body stays where it fell: the next duel spawns its own figure.
    detach() {
        this.exposure = 0;
        ScreenFlash.set(0);              // a flash cut short by the end of the fight goes too
        const f = this.figure;
        this.figure = null;
        return f;
    }

    setPose(poseId, sec) {
        if (this.figure) this.figure.setPose(poseId || 'neutral', sec);
    }

    clearShadows() {
        for (const m of this.strokes) m.dispose();
        this.strokes = [];
    }

    // variants — Duel.variants(state): every attack with a chance above zero gets its shadow;
    // after «Присмотреться» only the real one is left.
    showShadows(variants) {
        this.clearShadows();
        if (!this.shadowsOn || !this.figure) return;
        const mat = this.mats[this.enemyId] || this.mats.shnyr;
        for (const v of variants) {
            if (v.chance <= 0) continue;
            for (const piece of DuelView.shape(DUEL_ATTACKS[v.attackId])) {
                const path = piece.pts.map(q => this.figure.toWorld(q[0], q[1], q[2]));
                const n = path.length, r = piece.r, tip = piece.tip;
                const tube = BABYLON.MeshBuilder.CreateTube('attack-shadow', {
                    path, tessellation: 8, cap: BABYLON.Mesh.CAP_ALL,
                    // an arrowhead: the last points swell and close to a point
                    radiusFunction: (i) => !tip || i < n - 5 ? r : r * 3.2 * (n - 1 - i) / 4
                }, this.scene);
                tube.material = mat;
                tube.isPickable = false;
                this.strokes.push(tube);
            }
        }
    }

    // The stroke pieces of an attack's shadow: [{ pts: [[x, y, z]…], r, tip? }].
    static shape(atk) {
        const bez = (a, b, c, n) => {
            const out = [];
            for (let i = 0; i <= n; i++) {
                const t = i / n, u = 1 - t;
                out.push([0, 1, 2].map(k => u * u * a[k] + 2 * u * t * b[k] + t * t * c[k]));
            }
            return out;
        };
        const line = (a, b, n, wave) => {
            const out = [];
            for (let i = 0; i <= n; i++) {
                const t = i / n;
                const w = wave ? wave(i, t) : 0;
                out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t + w]);
            }
            return out;
        };
        const add = (p, d) => [p[0] + d[0], p[1] + d[1], p[2] + d[2]];
        const ARC = {
            top: [[5, 185, 6], [55, 175, 2], [105, 135, 0]],
            right: [[10, 130, -60], [60, 128, -45], [110, 118, -12]],
            left: [[10, 112, 60], [60, 114, 45], [110, 112, 12]]
        };
        switch (atk.shadow) {
            case 'arc': {
                const a = ARC[atk.sector] || ARC.top;
                return [{ pts: bez(a[0], a[1], a[2], 24), r: 2.0 }];
            }
            case 'spear':   // diagonal from the weapon hand: a stroke straight at the camera reads as a dot
                return [{ pts: line([15, 82, 45], [110, 112, 0], 24), r: 1.6, tip: true }];
            case 'claw': {
                const base = bez([25, 78, -20], [65, 88, -14], [100, 100, -4], 18), e = base[base.length - 1];
                return [{ pts: base, r: 1.4 }].concat([[16, 11, 0], [19, 0, -9], [16, -11, 0]]
                    .map(d => ({ pts: line(e, add(e, d), 6), r: 1.1 })));
            }
            case 'zigzag':
                return [{ pts: line([5, 185, 6], [85, 140, -40], 10, (i) => (i % 2 ? 9 : -9) * (i > 0 && i < 10 ? 1 : 0)), r: 1.3 }];
            case 'slam': {
                const a = ARC.top, arc = bez(a[0], a[1], a[2], 24);
                return [{ pts: arc, r: 3.0 }].concat([8, 14, 20].map(k => ({ pts: line(arc[k], add(arc[k], [0, -18, 0]), 4), r: 1.1 })));
            }
            case 'bite':
                return [{ pts: bez([30, 124, 14], [70, 134, 6], [102, 116, 0], 18), r: 1.6 },
                    { pts: bez([30, 96, 14], [70, 88, 6], [102, 110, 0], 18), r: 1.6 }];
            case 'lurch':
                return [{ pts: line([15, 72, -45], [110, 108, 0], 28, (i, t) => Math.sin(t * Math.PI * 4) * 8 * (1 - t)), r: 1.8, tip: true }];
            case 'rake': {
                const a = ARC.left;
                return [-11, 0, 11].map(dy => ({ pts: bez(add(a[0], [0, dy, 0]), add(a[1], [0, dy, 0]), add(a[2], [0, dy, 0]), 20), r: 0.9 }));
            }
            default:
                return [];
        }
    }

    // A clash beat: flash (0..1), camera shake (px), sound by name.
    impact(flash, shake, sound) {
        this.exposure = Math.max(this.exposure, flash);
        if (shake) this.hero.shake(shake, 0.14);
        if (sound) this.sound(sound);
    }

    sound(name) {
        // Paths stay literals: the builder's asset scanner finds them only that way.
        const src = name === 'clash' ? 'assets/sounds/clash_sword.mp3'
            : name === 'hit' ? 'assets/sounds/hit_sword.mp3'
            : name === 'strike' ? 'assets/sounds/strike_sword.mp3'
            : name === 'chain' ? 'assets/sounds/chain.wav'
            : name === 'potion' ? 'assets/sounds/potion.wav'
            : 'assets/sounds/step_stone.mp3';
        try { Sound3D.play(src); } catch (e) { /* no audio — the duel goes on */ }
    }

    update(dt) {
        if (this.figure) this.figure.update(dt);
        this.exposure = Math.max(0, this.exposure - dt / 0.12);
        ScreenFlash.set(this.exposure);
    }
}
