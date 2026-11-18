// StandIn3D.js — a greybox humanoid enemy from primitives, until the Tripo models arrive.
// Joints: hips -> torso pivot -> head and two shoulder pivots -> arms; the blade rides the right
// arm. A pose is a set of joint targets (STANDIN_POSES); attacks, hit, stagger and death are
// short keyed tracks over them. The animation only illustrates an already resolved event.
// Local frame (kit convention): the nose looks along +X, up is +Y, the figure's RIGHT is +Z —
// that is the player's screen-LEFT while it faces the camera. Units: px = cm.

/** Joint values: hipsY/X/Z — px; the rest — radians (Z — swing in the front plane, X — to the side). */
const STANDIN_NEUTRAL = { hipsY: 46, hipsX: 0, hipsZ: 0, torsoZ: -0.08, torsoX: 0, armRZ: 0.5, armRX: -0.15, armLZ: 0.35, armLX: 0.15 };

/** Duel poses (GDD §5.1): what the silhouette tells before the attack. */
const STANDIN_POSES = {
    neutral: {},
    overhead: { torsoZ: 0.12, armRZ: 3.49, armRX: -0.2, armLZ: 0.6, armLX: 0.35 },
    weight_right: { hipsZ: -14, torsoX: -0.18, armRZ: 0.45, armRX: 1.35, armLZ: 0.25, armLX: 0.5 },
    crouch: { hipsY: 30, hipsX: -4, torsoZ: -0.4, armLZ: 1.0, armLX: 0.15, armRZ: 0.55, armRX: -0.8 },
    hunch: { hipsY: 40, hipsX: -2, torsoZ: -0.5, torsoX: 0.1, armRZ: 0.9, armRX: -0.5, armLZ: 0.9, armLX: 0.5 },
    stagger: { hipsY: 40, hipsX: -10, torsoZ: 0.35, armRZ: 0.2, armRX: -0.3, armLZ: 0.2, armLX: 0.3 },
    dead: { hipsY: 14, hipsX: -30, torsoZ: 1.4, armRZ: 0.1, armRX: -0.6, armLZ: 0.1, armLX: 0.6 }
};

/** M23: the wind-up before each attack — the arm drawn back the other way, the body loaded; held
 *  until the strike (the anticipation the player reads). */
const STANDIN_WINDUPS = {
    chop_top: { torsoZ: 0.25, armRZ: 3.3, armRX: -0.25, hipsX: -8 },
    chop_right: { torsoX: 0.3, armRZ: 2.1, armRX: -1.2, hipsX: -6 },
    chop_left: { torsoX: -0.3, armRZ: 2.1, armRX: 1.2, hipsX: -6 },
    thrust: { torsoZ: 0.2, armRZ: 1.1, armRX: 0.1, hipsX: -12 },
    grab: { hipsY: 34, torsoZ: 0.1, armLZ: 0.6, armLX: 0.4, hipsX: -10 },
    rot_slam: { torsoZ: 0.35, armRZ: 3.4, armRX: -0.2, hipsX: -8 },
    rot_lurch: { torsoZ: 0.3, hipsX: -14, armRZ: 0.9, armLZ: 0.9 },
    rot_bite: { hipsY: 40, torsoZ: 0.2, hipsX: -10 },
    rot_rake: { torsoX: -0.3, armRZ: 2.0, armRX: 1.0, hipsX: -6 }
};

/** The moment of each attack (screen-right is the figure's −Z side). */
const STANDIN_STRIKES = {
    chop_top: [{ to: { torsoZ: -0.3, armRZ: 1.2, armRX: -0.1, hipsX: 10 }, dur: 0.18 }],
    chop_right: [{ to: { torsoX: -0.25, armRZ: 1.4, armRX: 0.7, hipsX: 10 }, dur: 0.18 }],
    chop_left: [{ to: { torsoX: 0.2, armRZ: 1.3, armRX: -0.7, hipsX: 10 }, dur: 0.18 }],
    thrust: [{ to: { torsoZ: -0.35, armRZ: 1.57, armRX: 0, hipsX: 22 }, dur: 0.16 }],
    grab: [{ to: { hipsY: 36, torsoZ: -0.35, armLZ: 1.57, armLX: 0.1, hipsX: 25 }, dur: 0.18 }],
    feint: [{ to: { armRZ: 2.2, armRX: -0.1, hipsX: 4 }, dur: 0.12 }, { to: { armRZ: 1.0, armRX: 0.9, hipsX: 6 }, dur: 0.12 }],
    rot_slam: [{ to: { torsoZ: -0.4, armRZ: 1.1, armRX: -0.1, hipsX: 12 }, dur: 0.22 }],
    rot_bite: [{ to: { hipsY: 40, torsoZ: -0.7, hipsX: 30, armLZ: 1.3, armRZ: 1.3 }, dur: 0.2 }],
    rot_lurch: [{ to: { torsoZ: -0.55, hipsX: 36, armRZ: 1.5, armLZ: 1.5, armRX: -0.2, armLX: 0.2 }, dur: 0.2 }],
    rot_rake: [{ to: { torsoX: 0.25, armRZ: 1.3, armRX: -0.9, hipsX: 10 }, dur: 0.2 }]
};

class StandIn3D {
    /**
     * @param {View3D} view
     * @param {string} kind 'shnyr' | 'rotter'
     * @param {number} x map px
     * @param {number} y map px
     * @param {number} heading rad, atan2(vy, vx) on the map
     * @param {string} [look] 'shade' — a shnyr carrying the hero's bag on a strap (M14)
     */
    constructor(view, kind, x, y, heading, look) {
        const s = view.scene, M = BABYLON.MeshBuilder;
        this.view = view;
        this.kind = kind;
        const rotter = kind === 'rotter';
        this.root = new BABYLON.Mesh('standin-' + kind, s);
        this.root.position.set(x, 0, y);
        this.root.rotation.y = -heading;
        const scale = rotter ? 1.3 : 1;
        this.root.scaling.set(scale, scale, scale);
        this.baseScale = scale;
        const mat = (name, hex, spec) => {
            const m = new BABYLON.StandardMaterial(name, s);
            m.diffuseColor = World3D.hexColor3(hex);
            m.specularColor = new BABYLON.Color3(spec, spec, spec);
            m.maxSimultaneousLights = 6;
            return m;
        };
        this.skin = mat('standin-skin', rotter ? 0x5f6656 : 0x5d5a3f, 0.08);
        this.cloth = mat('standin-cloth', rotter ? 0x4b463e : 0x4a3a2c, 0.03);
        this.steel = mat('standin-steel', 0x7d7a74, 0.6);
        this.steel.specularPower = 40;
        this.mats = [this.skin, this.cloth, this.steel];

        const node = (name, parent, px, py, pz) => {
            const n = new BABYLON.TransformNode(name, s);
            n.parent = parent;
            n.position.set(px, py, pz);
            return n;
        };
        const part = (mesh, m, parent, px, py, pz) => {
            mesh.material = m;
            mesh.parent = parent;
            mesh.position.set(px, py, pz);
            return mesh;
        };
        this.hips = node('hips', this.root, 0, 46, 0);
        this.legs = [9, -9].map(z => part(M.CreateCylinder('leg', { height: 1, diameter: 10, tessellation: 10 }, s), this.skin, this.root, 0, 23, z));
        this.torso = node('torso', this.hips, 0, 0, 0);
        part(M.CreateCapsule('body', { height: 56, radius: 15, tessellation: 12 }, s), this.cloth, this.torso, 0, 30, 0);
        const head = part(M.CreateSphere('head', { diameter: 26, segments: 12 }, s), this.skin, this.torso, 6, 64, 0);
        head.scaling.set(rotter ? 0.9 : 1, rotter ? 1.1 : 1, 1);
        if (!rotter) {
            for (const z of [15, -15]) {
                const ear = part(M.CreateCylinder('ear', { height: 16, diameterTop: 0, diameterBottom: 7, tessellation: 8 }, s), this.skin, this.torso, 4, 68, z);
                ear.rotation.x = z > 0 ? -1.2 : 1.2;
            }
        }
        this.shoulderR = node('shoulderR', this.torso, 0, 50, 17);
        this.shoulderL = node('shoulderL', this.torso, 0, 50, -17);
        part(M.CreateCylinder('armR', { height: 44, diameter: 8, tessellation: 8 }, s), this.skin, this.shoulderR, 0, -22, 0);
        part(M.CreateSphere('handR', { diameter: 10, segments: 6 }, s), this.skin, this.shoulderR, 0, -44, 0);
        part(M.CreateCylinder('armL', { height: 44, diameter: 8, tessellation: 8 }, s), this.skin, this.shoulderL, 0, -22, 0);
        part(M.CreateSphere('handL', { diameter: 10, segments: 6 }, s), this.skin, this.shoulderL, 0, -44, 0);
        part(M.CreateBox('blade', { width: 3, height: 46, depth: 7 }, s), this.steel, this.shoulderR, 0, -70, 0);
        if (look === 'shade') {
            // YOUR bag: the same canvas sack on its back, a leather strap across the chest (M14).
            const sackMat = mat('standin-sack', 0x6b5a42, 0.05), strapMat = mat('standin-strap', 0x2b1d14, 0.1);
            this.mats.push(sackMat, strapMat);
            const sack = part(M.CreateSphere('sack', { diameter: 44, segments: 10 }, s), sackMat, this.torso, -22, 38, 0);
            sack.scaling.set(0.8, 1.05, 0.95);
            part(M.CreateCylinder('sack-neck', { height: 12, diameterTop: 8, diameterBottom: 16, tessellation: 8 }, s), sackMat, this.torso, -22, 62, 0);
            const strap = part(M.CreateBox('strap', { width: 3, height: 66, depth: 5 }, s), strapMat, this.torso, 14, 34, 0);
            strap.rotation.x = 0.75;
        }

        this.j = Object.assign({}, STANDIN_NEUTRAL);
        this.base = Object.assign({}, STANDIN_NEUTRAL);
        /** @type {{ to: Record<string, number>, dur: number }[]} */
        this.track = [];
        /** @type {{ from: Record<string, number>, to: Record<string, number>, dur: number, t: number } | null} */
        this.step = null;
        this.flash = 0;
        this.punch = 0;
        this.apply();
        World3D.addObject(view, this.root, 'actor', { castShadow: false, ink: false, outline: false });
        for (const m of this.mats) m.maxSimultaneousLights = 6;
    }

    // The pose held between events; tweened over `sec`.
    setPose(id, sec) {
        this.base = Object.assign({}, STANDIN_NEUTRAL, STANDIN_POSES[id] || {});
        this.track = [{ to: this.base, dur: sec == null ? 0.3 : sec }];
        this.step = null;
    }

    // M23: the wind-up for an attack — drawn back over `sec` and held until attack() strikes from it.
    windup(attackId, sec) {
        const w = STANDIN_WINDUPS[attackId] || { torsoZ: 0.2, hipsX: -8 };
        this.track = [{ to: Object.assign({}, this.base, w), dur: Math.max(0.05, sec) }];
        this.step = null;
    }

    // An attack: wind-up from the current pose, the strike, then back to the base pose.
    attack(attackId) {
        const keys = STANDIN_STRIKES[attackId] || [];
        let prev = Object.assign({}, this.j);
        this.track = [];
        for (const k of keys) {
            prev = Object.assign({}, prev, k.to);   // every key continues the previous one
            this.track.push({ to: prev, dur: k.dur });
        }
        this.track.push({ to: prev, dur: 0.1 });    // hold the strike for a beat
        this.track.push({ to: this.base, dur: 0.35 });
        this.step = null;
    }

    // The hero's blade landed: recoil, a warm flash and a scale punch.
    hit() {
        this.track = [{ to: Object.assign({}, this.j, { torsoZ: this.j.torsoZ + 0.3, hipsX: this.j.hipsX - 8 }), dur: 0.08 },
            { to: this.base, dur: 0.3 }];
        this.step = null;
        this.flash = 1;
        this.punch = 1;
    }

    // Blocked or parried: a short jolt without the flash.
    jolt() {
        this.track = [{ to: Object.assign({}, this.j, { hipsX: this.j.hipsX - 6 }), dur: 0.06 }, { to: this.base, dur: 0.25 }];
        this.step = null;
    }

    update(dt) {
        if (!this.step && this.track.length) {
            const k = this.track.shift();
            this.step = { from: Object.assign({}, this.j), to: k.to, dur: Math.max(0.001, k.dur), t: 0 };
        }
        if (this.step) {
            const st = this.step;
            st.t = Math.min(1, st.t + dt / st.dur);
            const e = st.t * st.t * (3 - 2 * st.t);
            for (const key of Object.keys(st.to)) this.j[key] = st.from[key] + (st.to[key] - st.from[key]) * e;
            if (st.t >= 1) this.step = null;
        }
        this.flash = Math.max(0, this.flash - dt / 0.12);
        this.punch = Math.max(0, this.punch - dt / 0.15);
        this.apply();
    }

    apply() {
        const j = this.j;
        this.hips.position.set(j.hipsX, j.hipsY, j.hipsZ);
        for (const leg of this.legs) {
            leg.scaling.y = Math.max(1, j.hipsY);
            leg.position.y = j.hipsY / 2;
            leg.position.x = j.hipsX / 2;
        }
        this.torso.rotation.set(j.torsoX, 0, j.torsoZ);
        this.shoulderR.rotation.set(j.armRX, 0, j.armRZ);
        this.shoulderL.rotation.set(j.armLX, 0, j.armLZ);
        // the hit flash, over a faint light of its own: an enemy never sinks into the dark (ART_BIBLE:
        // the enemy's face, shoulders and hands read in the cellars)
        const f = this.flash * 0.6, g = typeof DUNGEON_ENEMY_GLOW !== 'undefined' ? DUNGEON_ENEMY_GLOW : 0.2;
        for (const m of this.mats) m.emissiveColor = new BABYLON.Color3(f + m.diffuseColor.r * g, f * 0.7 + m.diffuseColor.g * g, f * 0.45 + m.diffuseColor.b * g);
        const sc = this.baseScale * (1 + 0.06 * this.punch);
        this.root.scaling.set(sc, sc, sc);
    }

    // A point given in the figure's local frame (x toward the viewer it faces) -> world.
    toWorld(x, y, z) {
        this.root.computeWorldMatrix(true);
        return BABYLON.Vector3.TransformCoordinates(new BABYLON.Vector3(x, y, z), this.root.getWorldMatrix());
    }

    dispose() {
        World3D.removeObject(this.view, this.root);
        for (const m of this.mats) m.dispose();
    }
}
