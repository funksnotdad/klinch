// FightView.js — the «Дистанция» fight on screen (M18), no rules here: the enemy stand-in on one of
// three floor plates before the hero (Клинч, Рядом, Далеко), the red and gold cells on those
// plates, the lamp on a chain over «Далеко», the hero's eye (pitch by distance, a lunge on a
// step), thrown knives and spit, the hit response (flash, shake, sound). It reads the Fight state
// and never changes it.
// The eye stands in its cell: a hero's step and an enemy's move both slide the enemy between the
// plates — the plates are the distance, not world cells (decision #45).

class FightView {
    /**
     * @param {Dungeon3D} dungeon
     * @param {FirstPerson} hero
     * @param {{ i: number, j: number, facing: number }} at the hero's cell and facing
     */
    constructor(dungeon, hero, at) {
        this.dungeon = dungeon;
        this.hero = hero;
        this.scene = dungeon.scene;
        /** @type {StandIn3D | null} */
        this.figure = null;
        this.enemyId = '';
        /** @type {Chain3D | null} */
        this.chain = null;
        /** @type {BABYLON.Mesh[]} */
        this.tiles = [];
        /** @type {{ mesh: BABYLON.Mesh, t: number, dur: number, from: BABYLON.Vector3, to: BABYLON.Vector3 }[]} */
        this.missiles = [];
        this.exposure = 0;
        this.lunge = 0;               // px the eye leans on a step (decays)
        this.pitchDeg = 14;
        this.pos = 0;                 // px along the axis from the hero cell centre: the enemy
        this.slide = { from: 0, to: 0, t: 1, dur: 0.2 };
        const mk = (name, hex, alpha) => {
            const m = new BABYLON.StandardMaterial(name, this.scene);
            m.disableLighting = true;
            m.emissiveColor = World3D.hexColor3(hex);
            m.alpha = alpha;
            m.fogEnabled = false;
            return m;
        };
        /** Plate looks: a dim plate, danger (red), the hero strikes first there (gold). */
        this.mats = { base: mk('fight-tile', 0x8a7350, 0.22), red: mk('fight-tile-red', 0xd2391c, 0.62), gold: mk('fight-tile-gold', 0xe0a35a, 0.5) };
        this.knifeMat = new BABYLON.StandardMaterial('fight-knife', this.scene);
        this.knifeMat.diffuseColor = World3D.hexColor3(0x9a968e);
        this.knifeMat.specularColor = new BABYLON.Color3(0.8, 0.8, 0.8);
        this.spitMat = mk('fight-spit', 0x8fa35a, 0.9);
        this.place(at);
    }

    static cfg() {
        const U = 'undefined';
        return {
            advance: typeof FIGHT_CAMERA_ADVANCE !== U ? FIGHT_CAMERA_ADVANCE : 40,
            drop: typeof FIGHT_EYE_DROP !== U ? FIGHT_EYE_DROP : 25,
            dist: [0, typeof FIGHT_DIST_CLINCH_PX !== U ? FIGHT_DIST_CLINCH_PX : 120,
                typeof FIGHT_DIST_NEAR_PX !== U ? FIGHT_DIST_NEAR_PX : 190,
                typeof FIGHT_DIST_FAR_PX !== U ? FIGHT_DIST_FAR_PX : 290],
            pitch: [0, typeof FIGHT_PITCH_CLINCH_DEG !== U ? FIGHT_PITCH_CLINCH_DEG : 18,
                typeof FIGHT_PITCH_NEAR_DEG !== U ? FIGHT_PITCH_NEAR_DEG : 20,
                typeof FIGHT_PITCH_FAR_DEG !== U ? FIGHT_PITCH_FAR_DEG : 18]
        };
    }

    // The fight's axis: from the hero's cell centre along its facing; screen-right is facing + 1.
    place(at) {
        this.at = at;
        const c = this.dungeon.cellCenter(at.i, at.j);
        this.cx = c.x;
        this.cy = c.y;
        const f = FirstPerson.dir(at.facing), r = FirstPerson.dir(at.facing + 1);
        this.dx = f[0];
        this.dy = f[1];
        this.rx = r[0];
        this.ry = r[1];
        this.buildTiles();
    }

    // A map point `s` px along the axis and `r` px to the screen-right of it.
    point(s, r) {
        return { x: this.cx + this.dx * s + this.rx * (r || 0), y: this.cy + this.dy * s + this.ry * (r || 0) };
    }

    distS(d) {
        const c = FightView.cfg();
        return c.advance + c.dist[Math.max(1, Math.min(3, d))];
    }

    buildTiles() {
        for (const t of this.tiles) t.dispose();
        this.tiles = [];
        for (let d = 1; d <= 3; d++) {
            const box = BABYLON.MeshBuilder.CreateBox('fight-plate', { width: 118, height: 1.2, depth: 50 }, this.scene);
            const p = this.point(this.distS(d), 0);
            box.position.set(p.x, 1, p.y);
            box.rotation.y = this.at.facing * Math.PI / 2;
            box.material = this.mats.base;
            box.isPickable = false;
            this.tiles[d] = box;
        }
    }

    /** @param {string[]} looks index 1..3: 'base' | 'red' | 'gold' */
    setTiles(looks) {
        for (let d = 1; d <= 3; d++) if (this.tiles[d]) this.tiles[d].material = this.mats[looks[d]] || this.mats.base;
    }

    // A fresh enemy on the plate of distance d, facing the hero.
    spawn(enemyId, d) {
        if (this.figure) this.figure.dispose();
        this.enemyId = enemyId;
        const e = FIGHT_ENEMIES[enemyId];
        this.pos = this.distS(d);
        this.slide = { from: this.pos, to: this.pos, t: 1, dur: 0.2 };
        const p = this.point(this.pos, 0);
        this.figure = new StandIn3D(this.dungeon.view, e.kind, p.x, p.y, Dungeon3D.headingOf((this.at.facing + 2) % 4), e.look);
        this.eye(d);
    }

    // The beaten body stays where it fell: the next fight spawns its own figure.
    detach() {
        this.exposure = 0;
        ScreenFlash.set(0);              // a flash cut short by the end of the fight goes too
        const f = this.figure;
        this.figure = null;
        return f;
    }

    // The enemy slides to distance d over sec (the eye's pitch follows).
    setDistance(d, sec) {
        this.slide = { from: this.pos, to: this.distS(d), t: 0, dur: Math.max(0.01, sec) };
        this.eye(d);
    }

    // The Shade leaves with the bag: back past «Далеко» into the dark, then gone.
    leave(sec) {
        this.slide = { from: this.pos, to: this.distS(3) + 260, t: 0, dur: sec };
    }

    // Snap every running move to its end (a skipped enemy turn).
    finish() {
        this.slide.t = 1;
        this.pos = this.slide.to;
        for (const m of this.missiles) m.mesh.dispose();
        this.missiles = [];
        this.applyFigure();
    }

    eye(d) {
        this.pitchDeg = FightView.cfg().pitch[Math.max(1, Math.min(3, d))];
        this.hero.setAdvance(FightView.cfg().advance + this.lunge, this.pitchDeg, FightView.cfg().drop);
    }

    // A hero's step: the eye leans that way for a moment (+1 forward, −1 back).
    step(sign) {
        this.lunge = 30 * sign;
    }

    // The lamp on a chain hangs over «Далеко», a little to the screen-right (on = the room has it).
    makeLamp(on, enemyId) {
        if (this.chain) { this.chain.dispose(); this.chain = null; }
        if (!on) return;
        const far = this.distS(3), top = this.point(far, 58), c = this.dungeon.cellCenter(this.at.i, this.at.j);
        const shoulder = this.point(far, 14), rest = this.point(far + 70, 75);
        const h = (enemyId === 'rotter' ? 1.3 : 1) * 100;
        this.chain = new Chain3D(this.dungeon, { i: this.at.i, j: this.at.j, dx: top.x - c.x, dy: top.y - c.y, h: 150 },
            { x: shoulder.x, y: shoulder.y, h, restX: rest.x, restY: rest.y });
    }

    // A thrown knife or a gob of spit from the enemy's hand to the eye (or past it on a miss).
    missile(kind, hit) {
        const M = BABYLON.MeshBuilder;
        const mesh = kind === 'spit' ? M.CreateSphere('fight-spit', { diameter: 9, segments: 6 }, this.scene)
            : M.CreateBox('fight-knife', { width: 3, height: 2, depth: 20 }, this.scene);
        mesh.material = kind === 'spit' ? this.spitMat : this.knifeMat;
        mesh.isPickable = false;
        const a = this.point(this.pos - 12, -8), b = this.point(FightView.cfg().advance + 20, hit ? 6 : 42);
        const from = new BABYLON.Vector3(a.x, 110, a.y), to = new BABYLON.Vector3(b.x, hit ? 122 : 160, b.y);
        mesh.position.copyFrom(from);
        mesh.lookAt(to);
        this.missiles.push({ mesh, t: 0, dur: 0.22, from, to });
    }

    // A beat of the fight: flash (0..1), camera shake (px), sound by name.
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
        try { Sound3D.play(src); } catch (e) { /* no audio — the fight goes on */ }
    }

    applyFigure() {
        if (!this.figure) return;
        const p = this.point(this.pos, 0);
        this.figure.root.position.x = p.x;
        this.figure.root.position.z = p.y;
    }

    update(dt) {
        const sl = this.slide;
        if (sl.t < 1) {
            sl.t = Math.min(1, sl.t + dt / sl.dur);
            const e = sl.t * sl.t * (3 - 2 * sl.t);
            this.pos = sl.from + (sl.to - sl.from) * e;
        }
        this.applyFigure();
        if (this.figure) this.figure.update(dt);
        if (this.lunge) {
            this.lunge *= Math.exp(-dt * 9);
            if (Math.abs(this.lunge) < 0.5) this.lunge = 0;
            this.hero.setAdvance(FightView.cfg().advance + this.lunge, this.pitchDeg, FightView.cfg().drop);
        }
        for (const m of this.missiles) {
            m.t = Math.min(1, m.t + dt / m.dur);
            BABYLON.Vector3.LerpToRef(m.from, m.to, m.t, m.mesh.position);
            if (m.t >= 1) m.mesh.dispose();
        }
        this.missiles = this.missiles.filter(m => m.t < 1);
        if (this.chain) this.chain.update(dt);
        this.exposure = Math.max(0, this.exposure - dt / 0.12);
        ScreenFlash.set(this.exposure);
    }

    dispose() {
        if (this.figure) this.figure.dispose();
        this.figure = null;
        if (this.chain) this.chain.dispose();
        this.chain = null;
        for (const t of this.tiles) if (t) t.dispose();
        this.tiles = [];
        for (const m of this.missiles) m.mesh.dispose();
        this.missiles = [];
    }
}
