// BrawlView.js — the «Зоны» exchange on screen (M19), no rules here: the enemy stand-in in front of
// the hero's eye, a gold ring on the zone you aim at, a brass shield on the zone he covered (shown
// in the reveal), his blows by zone (StandIn3D tracks), the hit response (flash, shake, a lunge of
// the eye, sound). It reads the Brawl state and never changes it.

/** Zone marks ride the figure's joints (StandIn3D: torso — the body, the head and the arms bend
 *  with it; root — the legs): the node, the mark's local point there, the ring's diameter (px). */
const BRAWL_ZONE_MARKS = {
    head: { node: 'torso', x: 6, y: 64, d: 34 },
    arms: { node: 'torso', x: 0, y: 34, d: 70 },
    body: { node: 'torso', x: 0, y: 22, d: 46 },
    legs: { node: 'root', x: 0, y: 22, d: 40 }
};

class BrawlView {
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
        this.exposure = 0;
        this.lunge = 0;               // px the eye leans on the hero's blow (decays)
        this.ringPulse = 0;           // 0..1: the aimed ring flares when the blow lands
        this.guardT = 0;              // s left of his shield on screen
        this.aimZone = '';
        const c = dungeon.cellCenter(at.i, at.j), f = FirstPerson.dir(at.facing);
        this.cx = c.x;
        this.cy = c.y;
        this.dx = f[0];
        this.dy = f[1];
        const mk = (name, hex, alpha) => {
            const m = new BABYLON.StandardMaterial(name, this.scene);
            m.disableLighting = true;
            m.emissiveColor = World3D.hexColor3(hex);
            m.alpha = alpha;
            m.fogEnabled = false;
            m.backFaceCulling = false;
            return m;
        };
        this.mats = { aim: mk('brawl-aim', 0xe0a35a, 0.85), hit: mk('brawl-hit', 0xfff0c8, 1), dull: mk('brawl-dull', 0x8a8f96, 0.8), guard: mk('brawl-guard', 0xc79a4a, 0.78) };
        this.ring = BABYLON.MeshBuilder.CreateTorus('brawl-aim', { diameter: 1, thickness: 0.07, tessellation: 40 }, this.scene);
        this.ring.material = this.mats.aim;
        this.ring.isPickable = false;
        this.ring.setEnabled(false);
        this.guard = BABYLON.MeshBuilder.CreateDisc('brawl-guard', { radius: 17, tessellation: 28 }, this.scene);
        this.guard.material = this.mats.guard;
        this.guard.isPickable = false;
        this.guard.setEnabled(false);
    }

    static cfg() {
        const U = 'undefined';
        return {
            advance: typeof FIGHT_CAMERA_ADVANCE !== U ? FIGHT_CAMERA_ADVANCE : 40,
            drop: typeof FIGHT_EYE_DROP !== U ? FIGHT_EYE_DROP : 25,
            dist: typeof BRAWL_DIST_PX !== U ? BRAWL_DIST_PX : 175,
            pitch: typeof BRAWL_PITCH_DEG !== U ? BRAWL_PITCH_DEG : 16
        };
    }

    // A map point `s` px along the fight's axis from the hero's cell centre.
    point(s) {
        return { x: this.cx + this.dx * s, y: this.cy + this.dy * s };
    }

    // A fresh enemy facing the hero; the eye leans and crouches like in M18.
    spawn(enemyId) {
        this.ring.parent = null;              // the ring rides the old figure's joints — free it first
        this.ring.setEnabled(false);
        if (this.figure) this.figure.dispose();
        this.enemyId = enemyId;
        const e = BRAWL_ENEMIES[enemyId], c = BrawlView.cfg();
        // A taller enemy stands a little further back, so its raised arms stay under the top HUD.
        const tall = e.kind === 'rotter' ? 1.3 : 1, p = this.point(c.advance + c.dist * (1 + (tall - 1) * 0.6));
        this.figure = new StandIn3D(this.dungeon.view, e.kind, p.x, p.y, Math.atan2(-this.dy, -this.dx), e.look);
        this.figure.setPose(e.pose, 0);
        this.guardT = 0;
        this.guard.setEnabled(false);
        this.eye();
    }

    eye() {
        const c = BrawlView.cfg();
        this.hero.setAdvance(c.advance + this.lunge, c.pitch, c.drop);
    }

    // The world position of a zone mark as the figure stands now, `toward` px closer to the eye.
    zonePos(zone, toward) {
        const f = this.figure, m = BRAWL_ZONE_MARKS[zone];
        if (!f || !m) return null;
        const node = m.node === 'torso' ? f.torso : f.root;
        node.computeWorldMatrix(true);
        const w = BABYLON.Vector3.TransformCoordinates(new BABYLON.Vector3(m.x, m.y, 0), node.getWorldMatrix());
        w.x -= this.dx * (toward || 0);
        w.z -= this.dy * (toward || 0);
        return w;
    }

    // The gold ring on the zone you aim at ('' — none: the action does not strike). The ring is
    // parented to the joint, so it bends and moves with the pose and the blows.
    aim(zone) {
        this.aimZone = zone || '';
        const m = zone && this.figure ? BRAWL_ZONE_MARKS[zone] : null;
        this.ring.setEnabled(!!m);
        if (!m) return;
        this.ring.parent = m.node === 'torso' ? this.figure.torso : this.figure.root;
        this.ring.position.set(m.x, m.y, 0);
        this.ring.scaling.set(m.d, m.d, m.d);
        this.ring.material = this.mats.aim;
    }

    // The reveal on the figure: your blow landed (the ring flares) or hit his guard (the ring
    // dulls, his brass shield stands on that zone).
    blow(landed) {
        this.ring.material = landed ? this.mats.hit : this.mats.dull;
        this.ringPulse = 1;
    }

    showGuard(zone, sec) {
        const pos = zone ? this.zonePos(zone, 30) : null;
        this.guard.setEnabled(!!pos);
        this.guardT = pos ? sec : 0;
        if (!pos) return;
        this.guard.position.copyFrom(pos);
        const eye = this.point(0);
        this.guard.lookAt(new BABYLON.Vector3(eye.x, pos.y, eye.y));
        const sc = this.figure.baseScale * (zone === 'arms' ? 1.25 : 1);
        this.guard.scaling.set(sc, sc, sc);
    }

    // His blow at a zone: the stand-in's strike track.
    attack(zone, act) {
        if (!this.figure) return;
        const anim = act === 'swing' ? 'rot_slam' : act === 'spit' ? 'rot_lurch' : BRAWL_STRIKE_ANIMS[zone] || 'thrust';
        this.figure.attack(anim);
    }

    // The hero's blow: the eye lunges toward the enemy for a moment.
    strike() {
        this.lunge = 34;
    }

    // A beat of the exchange: flash (0..1), camera shake (px), sound by name.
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
            : name === 'potion' ? 'assets/sounds/potion.wav'
            : name === 'tick' ? 'assets/sounds/tick.wav'
            : 'assets/sounds/step_stone.mp3';
        try { Sound3D.play(src); } catch (e) { /* no audio — the fight goes on */ }
    }

    update(dt) {
        if (this.figure) this.figure.update(dt);
        if (this.lunge) {
            this.lunge *= Math.exp(-dt * 9);
            if (Math.abs(this.lunge) < 0.5) this.lunge = 0;
            this.eye();
        }
        if (this.ringPulse > 0) {
            this.ringPulse = Math.max(0, this.ringPulse - dt / 0.5);
            const d = BRAWL_ZONE_MARKS[this.aimZone] ? BRAWL_ZONE_MARKS[this.aimZone].d : 1;
            const k = d * (1 + 0.35 * this.ringPulse);
            this.ring.scaling.set(k, k, k);
            if (this.ringPulse === 0) this.ring.material = this.mats.aim;
        }
        if (this.guardT > 0 && (this.guardT -= dt) <= 0) this.guard.setEnabled(false);
        this.exposure = Math.max(0, this.exposure - dt / 0.12);
        this.scene.imageProcessingConfiguration.exposure = 1 + 0.9 * this.exposure;
    }
}
