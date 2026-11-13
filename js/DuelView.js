// DuelView.js — the duel on screen, no rules here: the enemy stand-in, «Две тени удара» (both
// possible trajectories as strokes in front of the enemy: solid — variant A, dashed — B, the
// same as the cards) and the clash response: exposure flash, camera shake, sounds.
// It reads the Duel state and never changes it.

/** Attack trajectories in the enemy's local frame (x — toward the hero it faces, y — up,
 *  z — the enemy's right = the hero's screen-left), px. Quadratic curve through 3 points. */
const DUEL_SHADOW_PATHS = {
    chop_top: [[5, 185, 6], [55, 175, 2], [105, 135, 0]],
    chop_right: [[10, 130, -60], [60, 128, -45], [110, 118, -12]],
    chop_left: [[10, 112, 60], [60, 114, 45], [110, 112, 12]],
    thrust: [[25, 98, 8], [65, 100, 4], [110, 104, 0]],
    grab: [[25, 78, -20], [65, 88, -14], [105, 100, -4]],
    feint: [[5, 185, 6], [55, 165, -4], [80, 170, -45]]
};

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
        /** @type {BABYLON.Mesh[]} */
        this.strokes = [];
        this.exposure = 0;
        this.shadowsOn = true;
        const mk = (name, hex, alpha) => {
            const m = new BABYLON.StandardMaterial(name, this.scene);
            m.disableLighting = true;
            m.emissiveColor = World3D.hexColor3(hex);
            m.alpha = alpha;
            m.fogEnabled = false;
            m.backFaceCulling = false;
            return m;
        };
        this.matA = mk('shadow-a', 0xe8d6b0, 0.7);
        this.matB = mk('shadow-b', 0xc4b08c, 0.6);
    }

    spawn(enemyId) {
        if (this.figure) this.figure.dispose();
        const p = this.dungeon.cellCenter(this.cell.i, this.cell.j);
        this.figure = new StandIn3D(this.dungeon.view, enemyId, p.x, p.y, Dungeon3D.headingOf(2));
        this.clearShadows();
    }

    setPose(poseId, sec) {
        if (this.figure) this.figure.setPose(poseId || 'neutral', sec);
    }

    clearShadows() {
        for (const m of this.strokes) m.dispose();
        this.strokes = [];
    }

    // variants — Duel.variants(state): index 0 is drawn solid, index 1 dashed; a variant with
    // chance 0 (excluded by «Присмотреться») is not drawn.
    showShadows(variants) {
        this.clearShadows();
        if (!this.shadowsOn || !this.figure) return;
        variants.forEach((v, i) => {
            if (v.chance <= 0) return;
            const path = DUEL_SHADOW_PATHS[v.attackId];
            if (!path) return;
            const pts = BABYLON.Curve3.CreateQuadraticBezier(
                this.figure.toWorld(path[0][0], path[0][1], path[0][2]),
                this.figure.toWorld(path[1][0], path[1][1], path[1][2]),
                this.figure.toWorld(path[2][0], path[2][1], path[2][2]), 24).getPoints();
            const pieces = i === 0 ? [pts] : [];
            if (i !== 0) for (let k = 0; k + 2 < pts.length; k += 4) pieces.push(pts.slice(k, k + 3));
            for (const piece of pieces) {
                const tube = BABYLON.MeshBuilder.CreateTube('attack-shadow', {
                    path: piece, radius: i === 0 ? 1.1 : 0.9, tessellation: 8, cap: BABYLON.Mesh.CAP_ALL
                }, this.scene);
                tube.material = i === 0 ? this.matA : this.matB;
                tube.isPickable = false;
                this.strokes.push(tube);
            }
        });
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
            : 'assets/sounds/step_stone.mp3';
        try { Sound3D.play(src); } catch (e) { /* no audio — the duel goes on */ }
    }

    update(dt) {
        if (this.figure) this.figure.update(dt);
        this.exposure = Math.max(0, this.exposure - dt / 0.12);
        this.scene.imageProcessingConfiguration.exposure = 1 + 0.9 * this.exposure;
    }
}
