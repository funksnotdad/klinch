// BrawlView.js — the «Зоны» exchange on screen (M19), no rules here: the enemy stand-in in front of
// the hero's eye, a gold ring on each zone you aim at, a brass shield on the zone he covered (shown
// in the reveal), his blows by zone (StandIn3D tracks), the hit response (flash, shake, a lunge of
// the eye, sound), the hero's own hands with what they hold (Hands3D, M22). It reads the Brawl state
// and never changes it.

/** Zone marks ride the figure's joints (StandIn3D: torso — the body, the head and the arms bend
 *  with it; root — the legs): the node, the mark's local point there, the ring's diameter (px). */
const BRAWL_ZONE_MARKS = {
    head: { node: 'torso', x: 6, y: 64, d: 34 },
    arms: { node: 'torso', x: 0, y: 34, d: 70 },
    body: { node: 'torso', x: 0, y: 22, d: 46 },
    legs: { node: 'root', x: 0, y: 22, d: 40 }
};

// M23: a burst of sparks where a blow meets a guard — thin glowing streaks flying apart and fading.
// parent — a node (the hands) or null (the world); group — the render group to draw in.
class Sparks3D {
    /** @param {BABYLON.Scene} scene */
    constructor(scene) {
        this.scene = scene;
        /** @type {{ parts: BABYLON.Mesh[], dirs: BABYLON.Vector3[], mat: BABYLON.StandardMaterial, core: BABYLON.Mesh, at: BABYLON.Vector3, size: number, t: number }[]} */
        this.list = [];
    }

    burst(parent, at, group, size) {
        const mat = new BABYLON.StandardMaterial('spark', this.scene);
        mat.disableLighting = true;
        mat.emissiveColor = new BABYLON.Color3(1, 0.92, 0.62);
        mat.fogEnabled = false;
        const parts = [], dirs = [];
        for (let k = 0; k < 10; k++) {
            const a = (k / 10) * Math.PI * 2 + Math.random() * 0.5, up = (Math.random() - 0.3) * 1.2;
            const d = new BABYLON.Vector3(Math.cos(a), up, Math.sin(a) * 0.6 - 0.4).normalize();
            const m = BABYLON.MeshBuilder.CreateBox('spark-streak', { width: 0.9 * size, height: 6 * size, depth: 0.9 * size }, this.scene);
            m.material = mat;
            m.parent = parent;
            m.isPickable = false;
            m.renderingGroupId = group;
            m.rotationQuaternion = Hands3D.alignY(d);
            m.position.copyFrom(at);
            parts.push(m);
            dirs.push(d);
        }
        // the bright core of the hit: a flash that swells and fades
        const core = BABYLON.MeshBuilder.CreateSphere('spark-core', { diameter: 1, segments: 8 }, this.scene);
        core.material = mat;
        core.parent = parent;
        core.isPickable = false;
        core.renderingGroupId = group;
        core.position.copyFrom(at);
        this.list.push({ parts, dirs, mat, core, at: at.clone(), size, t: 0 });
    }

    update(dt) {
        for (const b of this.list) {
            b.t += dt / 0.22;
            const e = Math.min(1, b.t), r = (1 - (1 - e) * (1 - e)) * 9 * b.size;
            b.parts.forEach((m, k) => { m.position.copyFrom(b.at.add(b.dirs[k].scale(r))); m.scaling.y = 1 - e * 0.8; });
            const cs = b.size * (6 + 8 * e) * (1 - e * 0.7);
            b.core.scaling.set(cs, cs, cs);
            b.mat.alpha = e < 0.4 ? 1 : 1 - (e - 0.4) / 0.6;
        }
        for (const b of this.list.filter(x => x.t >= 1)) { for (const m of b.parts) m.dispose(); b.core.dispose(); b.mat.dispose(); }
        this.list = this.list.filter(x => x.t < 1);
    }
}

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
        /** @type {((fig: StandIn3D) => { x: number, y: number, f: number }) | null} where a beaten enemy comes to lie */
        this.lie = null;
        this.exposure = 0;
        this.lunge = 0;               // px the eye leans on the hero's blow (decays)
        /** @type {Record<string, number>} 0..1 per zone: its ring flares when the blow lands */
        this.pulse = {};
        this.guardT = 0;              // s left of his shield on screen
        /** @type {string[]} */
        this.aimZones = [];
        this.cx = 0;
        this.cy = 0;
        this.dx = 0;
        this.dy = 1;
        this.setAt(at);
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
        // One ring per zone: a stance may strike up to four zones at once (PT-12).
        /** @type {Record<string, BABYLON.Mesh>} */
        this.rings = {};
        for (const z of BRAWL_ZONES) {
            const r = BABYLON.MeshBuilder.CreateTorus('brawl-aim-' + z, { diameter: 1, thickness: 0.07, tessellation: 40 }, this.scene);
            r.material = this.mats.aim;
            r.isPickable = false;
            r.setEnabled(false);
            this.rings[z] = r;
        }
        this.hands = new Hands3D(dungeon.view, hero.camera);
        this.sparks = new Sparks3D(this.scene);
        this.guard = BABYLON.MeshBuilder.CreateDisc('brawl-guard', { radius: 17, tessellation: 28 }, this.scene);
        this.guard.material = this.mats.guard;
        this.guard.isPickable = false;
        this.guard.setEnabled(false);
    }

    // The fight's axis: from the hero's cell along his facing (the sortie moves it to every room).
    setAt(at) {
        const c = this.dungeon.cellCenter(at.i, at.j), f = FirstPerson.dir(at.facing);
        this.cx = c.x;
        this.cy = c.y;
        this.dx = f[0];
        this.dy = f[1];
        this.at = { i: at.i, j: at.j };
    }

    // The ground under a point of the fight's axis (a floor of the level; a ramp rises under it).
    ground(p) {
        return this.at ? this.dungeon.groundAt(this.at.i, this.at.j, p.x, p.y) : 0;
    }

    // What is in the hands (BRAWL_ITEMS ids) and the order marked: the hands show both (M22).
    setHands(r, l) {
        this.hands.set(r, l);
    }

    order(atk, block) {
        this.hands.pose(atk, block);
    }

    // He falls: where he stood, or beside a body lying there (the sortie says where: lie).
    fall(sec) {
        const f = this.figure;
        if (!f) return;
        f.setPose('dead', sec);
        const at = this.lie ? this.lie(f) : null;
        if (at) f.slide(at.x, at.y, at.f, sec);
    }

    // A beaten enemy stays where he fell (the sortie); the next spawn makes a new figure.
    detach() {
        this.exposure = 0;
        ScreenFlash.set(0);              // a flash cut short by the end of the fight goes too
        for (const z of BRAWL_ZONES) {
            this.rings[z].parent = null;
            this.rings[z].setEnabled(false);
        }
        this.guard.setEnabled(false);
        this.pulse = {};
        this.aimZones = [];
        this.figure = null;
    }

    static cfg() {
        const U = 'undefined';
        return {
            advance: typeof FIGHT_CAMERA_ADVANCE !== U ? FIGHT_CAMERA_ADVANCE : 40,
            drop: typeof FIGHT_EYE_DROP !== U ? FIGHT_EYE_DROP : 25,
            dist: typeof BRAWL_DIST_PX !== U ? BRAWL_DIST_PX : 175,
            pitch: typeof BRAWL_PITCH_DEG !== U ? BRAWL_PITCH_DEG : 16,
            fov: typeof BRAWL_FOV_DEG !== U ? BRAWL_FOV_DEG : 60
        };
    }

    // A map point `s` px along the fight's axis from the hero's cell centre.
    point(s) {
        return { x: this.cx + this.dx * s, y: this.cy + this.dy * s };
    }

    // A fresh enemy facing the hero; the eye leans and crouches like in M18.
    spawn(enemyId) {
        for (const z of BRAWL_ZONES) {        // the rings ride the old figure's joints — free them first
            this.rings[z].parent = null;
            this.rings[z].setEnabled(false);
        }
        this.pulse = {};
        this.aimZones = [];
        if (this.figure) this.figure.dispose();
        this.enemyId = enemyId;
        const e = BRAWL_ENEMIES[enemyId], c = BrawlView.cfg();
        // A taller enemy stands a little further back, so its raised arms stay under the top HUD.
        const tall = StandIn3D.scaleOf(e.kind, e.look), p = this.point(c.advance + c.dist * (1 + (tall - 1) * 0.6));
        this.figure = new StandIn3D(this.dungeon.view, e.kind, p.x, p.y, Math.atan2(-this.dy, -this.dx), e.look);
        this.figure.root.position.y = this.ground(p);
        this.figure.setPose(e.pose, 0);
        this.guardT = 0;
        this.guard.setEnabled(false);
        this.hands.show(true);
        this.eye();
    }

    eye() {
        const c = BrawlView.cfg(), f = this.figure;
        // on a stair the enemy stands higher or lower: the eye goes up or down after him
        const h0 = this.ground(this.point(0)), p = f ? { x: f.root.position.x, y: f.root.position.z } : null;
        const rise = p ? this.ground(p) - h0 : 0, far = p ? Math.max(60, Math.hypot(p.x - this.cx, p.y - this.cy) - c.advance) : 1;
        const tilt = Math.atan2(rise, far) * 180 / Math.PI;
        this.hero.setAdvance(c.advance + this.lunge, c.pitch - tilt * (tilt > 0 ? 0.95 : 1.05), c.drop, c.fov);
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

    // The gold rings on the zones you aim at (none — the stance does not strike). Each ring is
    // parented to its joint, so it bends and moves with the pose and the blows.
    aim(zones) {
        this.aimZones = (zones || []).slice();
        for (const z of BRAWL_ZONES) {
            const r = this.rings[z], m = BRAWL_ZONE_MARKS[z], on = !!this.figure && this.aimZones.includes(z);
            r.setEnabled(on);
            if (!on) continue;
            r.parent = m.node === 'torso' ? this.figure.torso : this.figure.root;
            r.position.set(m.x, m.y, 0);
            if (!this.pulse[z]) { r.scaling.set(m.d, m.d, m.d); r.material = this.mats.aim; }
        }
    }

    // The reveal on the figure: a blow landed (its ring flares) or hit his guard (the ring dulls,
    // his brass shield stands on that zone).
    blow(zone, landed) {
        const r = this.rings[zone];
        if (!r) return;
        r.material = landed ? this.mats.hit : this.mats.dull;
        this.pulse[zone] = 1;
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

    // His blow at a zone — which strike track the stand-in plays for it.
    static animFor(zone, act) {
        return act === 'swing' ? 'rot_slam' : act === 'spit' ? 'rot_lurch' : BRAWL_STRIKE_ANIMS[zone] || 'thrust';
    }

    // His blow at a zone: the stand-in's strike track (from the wind-up, if he wound up).
    attack(zone, act) {
        if (!this.figure) return;
        this.figure.attack(BrawlView.animFor(zone, act));
    }

    // M23 — the wind-up before the outcome: your striking hands draw back, he draws back for his
    // first blow (none — he holds). sec — how long it takes.
    windup(foeZone, act, sec) {
        this.hands.windup();
        if (this.figure && foeZone) this.figure.windup(BrawlView.animFor(foeZone, act), sec);
    }

    // The hero's blow at a zone: the eye lunges toward the enemy for a moment, the hand swings.
    strike(zone) {
        this.lunge = 34;
        this.hands.swing(zone);
    }

    // Your blow met his guard: sparks on him at that zone, your hand bounces back.
    parried(zone) {
        const at = this.zonePos(zone, 45);
        if (at) this.sparks.burst(null, at, 0, 3);
        this.hands.recoil(zone);
    }

    // His blow met your guard: the hand that covers takes it — sparks there.
    guarded(zone) {
        const at = this.hands.parry(zone);
        if (at) this.sparks.burst(this.hands.root, at, HANDS_LAYER, 0.8);
    }

    // His blow got through: the covering hand lunges for the zone too late.
    missedGuard(zone) {
        this.hands.flinch(zone);
    }

    // A beat of the exchange: flash (0..1), camera shake (px), sound by name.
    impact(flash, shake, sound) {
        this.exposure = Math.max(this.exposure, flash);
        if (shake) this.hero.shake(shake, 0.14);
        if (sound) this.sound(sound);
    }

    sound(name) {
        // PT 2026-11-21: an effect of the sound bank by its name (SoundData.js); the old names below.
        if (!name) return;
        if (typeof SOUND_FX !== 'undefined' && SOUND_FX[name]) { Sfx.play(name); return; }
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
        this.hands.update(dt);
        this.sparks.update(dt);
        if (this.lunge) {
            this.lunge *= Math.exp(-dt * 9);
            if (Math.abs(this.lunge) < 0.5) this.lunge = 0;
            this.eye();
        }
        for (const z of BRAWL_ZONES) {
            if (!this.pulse[z]) continue;
            this.pulse[z] = Math.max(0, this.pulse[z] - dt / 0.5);
            const k = BRAWL_ZONE_MARKS[z].d * (1 + 0.35 * this.pulse[z]);
            this.rings[z].scaling.set(k, k, k);
            if (this.pulse[z] === 0) this.rings[z].material = this.mats.aim;
        }
        if (this.guardT > 0 && (this.guardT -= dt) <= 0) this.guard.setEnabled(false);
        this.exposure = Math.max(0, this.exposure - dt / 0.12);
        ScreenFlash.set(this.exposure);
    }
}
