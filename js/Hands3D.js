// Hands3D.js — the hero's own hands in a fight (M22, PT-18), greybox like the stand-ins: two forearms
// in the quilted ochre sleeves, bandaged wrists, the Seal on the left wrist (ART_BIBLE: a wide band of
// dark brass, a round plate, the crimson keyhole) and what the hands hold, by its weapon group — a
// fist, a sword, a knife, an axe, a shield, a two-handed sword or axe, the shovel (one item in both
// hands). They ride the camera in their own render group (HANDS_LAYER: its depth is cleared, so a
// wall never cuts them), low and near the middle — the fight's HUD covers the sides. The pose
// follows the marked zones: the striking hand draws back with the blade tilted toward its zone, the
// guarding one covers its zone; they breathe; a blow swings the weapon. It reads the order and
// never changes it. Sizes in px = cm; camera space: x right, y up, the eye looks along −z.

/** Render group of the hands: after World3D.LAYER (0..2), its depth cleared — never behind a wall. */
const HANDS_LAYER = 3;

/** Colours: skin, the quilted ochre sleeve, the bandage, the Seal, metal, wood. */
const HANDS_LOOK = {
    skin: 0xb88a68, sleeve: 0x8a6a3c, quilt: 0x6b5947, bandage: 0xcdbf9f, sealBand: 0x5e4a2c, sealPlate: 0xa8803f,
    sealGlow: 0x8e1f1f, steel: 0x8d8f92, iron: 0x55524d, wood: 0x5a3f2a, leather: 0x3a2a1e, shield: 0x6b4a30
};

/** Zone → the height a covering hand goes to (px from the eye, at the guard's distance) and how the
 *  held thing turns (rad): tilt — the blade drawn back to strike it (x), roll — turned across to cover it (z). */
const HANDS_ZONE = {
    head: { y: -1, tilt: -0.55, roll: 1.35 },
    arms: { y: -5, tilt: -0.85, roll: 0.95 },
    body: { y: -8.5, tilt: -1.1, roll: 0.8 },
    legs: { y: -13, tilt: -1.45, roll: 2.2 }
};

class Hands3D {
    /**
     * @param {View3D} view
     * @param {BABYLON.Camera} camera
     */
    constructor(view, camera) {
        this.view = view;
        this.scene = view.scene;
        this.scene.setRenderingAutoClearDepthStencil(HANDS_LAYER, true, true, false);
        this.root = new BABYLON.TransformNode('hands', this.scene);
        this.root.parent = camera;
        this.t = 0;
        this.r = '';
        this.l = '';
        this.two = false;
        /** @type {Record<string, { node: BABYLON.TransformNode, wrist: BABYLON.TransformNode, pos: BABYLON.Vector3, rot: BABYLON.Vector3, swing: number, item: string, group: string, second: number, atk?: string, blk?: string, wind?: number, w?: number, knock?: number, late?: number, lateZone?: string, goal?: { pos: BABYLON.Vector3, rot: BABYLON.Vector3 } }>} */
        this.hands = {};
        /** @type {{ atk: string[], block: string[] }} */
        this.zones = { atk: [], block: [] };
        this.mats = this.makeMats();
        this.root.setEnabled(false);
    }

    static cfg() {
        const U = 'undefined';
        return {
            forward: typeof HANDS_FORWARD_PX !== U ? HANDS_FORWARD_PX : 38,
            side: typeof HANDS_SIDE_PX !== U ? HANDS_SIDE_PX : 7,
            drop: typeof HANDS_DROP_PX !== U ? HANDS_DROP_PX : 14,
            follow: typeof HANDS_FOLLOW !== U ? HANDS_FOLLOW : 12,
            swingSec: typeof HANDS_SWING_SEC !== U ? HANDS_SWING_SEC : 0.26
        };
    }

    makeMats() {
        /** @type {Record<string, BABYLON.StandardMaterial>} */
        const m = {};
        for (const k of Object.keys(HANDS_LOOK)) {
            const mat = new BABYLON.StandardMaterial('hands-' + k, this.scene);
            mat.diffuseColor = World3D.hexColor3(HANDS_LOOK[k]);
            const spec = k === 'steel' ? 0.45 : k === 'iron' || k === 'sealPlate' ? 0.3 : 0.05;
            mat.specularColor = new BABYLON.Color3(spec, spec, spec);
            mat.maxSimultaneousLights = 6;
            mat.emissiveColor = World3D.hexColor3(HANDS_LOOK[k]).scale(0.22);   // never lost in a dark room
            m[k] = mat;
        }
        m.sealGlow.emissiveColor = World3D.hexColor3(HANDS_LOOK.sealGlow).scale(0.7);
        return m;
    }

    // One mesh of the hands: its material, parent, place and turn; drawn in the hands' own group.
    part(mesh, mat, parent, x, y, z, rx, ry, rz) {
        mesh.material = this.mats[mat];
        mesh.parent = parent;
        mesh.position.set(x || 0, y || 0, z || 0);
        mesh.rotation.set(rx || 0, ry || 0, rz || 0);
        mesh.renderingGroupId = HANDS_LAYER;
        mesh.isPickable = false;
        World3D.addObject(this.view, mesh, 'actor', { castShadow: false, outline: false, receiveShadows: false });
        return mesh;
    }

    node(name, parent, x, y, z) {
        const n = new BABYLON.TransformNode(name, this.scene);
        n.parent = parent;
        n.position.set(x || 0, y || 0, z || 0);
        return n;
    }

    // Babylon's Y axis turned onto a direction.
    static alignY(dir) {
        const up = new BABYLON.Vector3(0, 1, 0), axis = BABYLON.Vector3.Cross(up, dir);
        const ang = Math.acos(Math.max(-1, Math.min(1, BABYLON.Vector3.Dot(up, dir))));
        return axis.lengthSquared() < 1e-6 ? BABYLON.Quaternion.Identity() : BABYLON.Quaternion.RotationAxis(axis.normalize(), ang);
    }

    // The weapon group of an item in the hand ('' or 'fist' — the bare fist).
    static groupOf(id) {
        const it = id && typeof BRAWL_ITEMS !== 'undefined' ? BRAWL_ITEMS[id] : null;
        return it && it.group ? it.group : 'fists';
    }

    // What is in the hands now (BRAWL_ITEMS ids): the hands are built anew.
    set(r, l) {
        if (r === this.r && l === this.l && Object.keys(this.hands).length) return;
        this.r = r;
        this.l = l;
        for (const c of this.root.getChildren()) c.dispose();
        this.hands = {};
        this.two = typeof Brawl !== 'undefined' && (Brawl.handsOf(r) === 2 || Brawl.handsOf(l) === 2);
        if (this.two) {
            const id = Brawl.handsOf(r) === 2 ? r : l;
            this.hands.r = this.makeHand(1, id);
            this.hands.l = this.makeHand(-1, '');
        } else {
            this.hands.r = this.makeHand(1, r);
            this.hands.l = this.makeHand(-1, l);
        }
        this.pose(this.zones.atk, this.zones.block, true);
    }

    // A hand: its node stands where the fist is; the forearm goes from it back, down and outward,
    // out of the frame (it keeps that line whatever the wrist does); the wrist turns the fist and
    // what it holds (grip along local y). The bandage on the wrist, the Seal on the left one.
    makeHand(side, item) {
        const S = this.scene, M = BABYLON.MeshBuilder, group = Hands3D.groupOf(item);
        const hand = this.node(side > 0 ? 'hand-r' : 'hand-l', this.root);
        const dir = new BABYLON.Vector3(side * 0.62, -0.42, 0.66).normalize(), len = 46;
        const arm = this.node('forearm', hand, 0, -2.5, 3);
        arm.rotationQuaternion = Hands3D.alignY(dir);
        this.part(M.CreateCylinder('arm', { height: len, diameterTop: 7.4, diameterBottom: 9.8, tessellation: 12 }, S), 'skin', arm, 0, len / 2);
        this.part(M.CreateCylinder('sleeve', { height: len * 0.5, diameterTop: 11.5, diameterBottom: 13, tessellation: 12 }, S), 'sleeve', arm, 0, len * 0.75);
        for (const k of [0, 1, 2]) this.part(M.CreateTorus('quilt', { diameter: 12.4, thickness: 1.1, tessellation: 14 }, S), 'quilt', arm, 0, len * 0.55 + k * 6.5);
        for (const k of [0, 1]) this.part(M.CreateTorus('bandage', { diameter: 8.2, thickness: 1.7, tessellation: 14 }, S), 'bandage', arm, 0, 3.5 + k * 3.2);
        if (side < 0) {
            // the Seal: a wide band of dark brass with rims, the round plate on its upper side with
            // the crimson keyhole — turned toward the eye
            this.part(M.CreateCylinder('seal-band', { height: 6.4, diameter: 10.8, tessellation: 18 }, S), 'sealBand', arm, 0, 12);
            for (const dy of [-3.2, 3.2]) this.part(M.CreateTorus('seal-rim', { diameter: 11, thickness: 1.1, tessellation: 18 }, S), 'sealPlate', arm, 0, 12 + dy);
            const up = new BABYLON.Vector3(0, 1, 0), n = up.subtract(dir.scale(BABYLON.Vector3.Dot(up, dir))).normalize();
            const at = dir.scale(12).add(n.scale(5.4)).add(new BABYLON.Vector3(0, -2.5, 3));
            const plate = this.node('seal-face', hand, at.x, at.y, at.z);
            plate.rotationQuaternion = Hands3D.alignY(n);
            this.part(M.CreateCylinder('seal-plate', { height: 1.6, diameter: 6, tessellation: 16 }, S), 'sealPlate', plate);
            for (const a of [0, 1, 2, 3]) this.part(M.CreateSphere('seal-rivet', { diameter: 0.9, segments: 4 }, S), 'sealBand', plate, Math.cos(a * Math.PI / 2 + 0.78) * 2.3, 0.8, Math.sin(a * Math.PI / 2 + 0.78) * 2.3);
            this.part(M.CreateBox('seal-key', { width: 1, height: 0.6, depth: 2.8 }, S), 'sealGlow', plate, 0, 0.9, 0.5);
            this.part(M.CreateCylinder('seal-key-top', { height: 0.6, diameter: 1.8, tessellation: 10 }, S), 'sealGlow', plate, 0, 0.9, -1.2);
        }
        // the fist on the wrist: knuckles forward, the thumb over the grip, the knuckles wrapped
        const wrist = this.node('wrist', hand);
        const palm = this.part(M.CreateSphere('palm', { diameter: 1, segments: 10 }, S), 'skin', wrist, 0, -0.5, 1);
        palm.scaling.set(8.6, 9, 9.4);
        for (let k = 0; k < 4; k++) this.part(M.CreateSphere('knuckle', { diameter: 2.8, segments: 6 }, S), 'skin', wrist, side * (k - 1.5) * 2.1, 2.4 - Math.abs(k - 1.5) * 0.5, -3.6);
        const wrap = this.part(M.CreateCylinder('knuckle-wrap', { height: 8.4, diameter: 4.6, tessellation: 12 }, S), 'bandage', wrist, 0, 0.6, -2.4, 0, 0, Math.PI / 2);
        wrap.scaling.z = 0.75;
        const thumb = this.part(M.CreateCapsule('thumb', { height: 7, radius: 1.5, tessellation: 8 }, S), 'skin', wrist, -side * 3.6, 2.6, -1.6, -1.2, 0, side * 0.3);
        thumb.isPickable = false;
        const h = { node: hand, wrist, pos: new BABYLON.Vector3(), rot: new BABYLON.Vector3(), swing: 0, item, group, second: 0 };
        if (group !== 'fists' || item === 'shovel') this.makeItem(h, group);
        return h;
    }

    // The item in the hand by its group (Ждан's shovel — by its id); second — where the other hand
    // holds a two-handed one (px along the item from this hand, down the grip).
    makeItem(h, group) {
        const S = this.scene, M = BABYLON.MeshBuilder, n = this.node('item-' + group, h.wrist);
        const blade = (len, wide, at) => {
            const b = this.part(M.CreateCylinder('blade', { height: len, diameterTop: 0.6, diameterBottom: wide, tessellation: 4 }, S), 'steel', n, 0, at + len / 2);
            b.scaling.z = 0.22;
            return b;
        };
        if (h.item === 'shovel') {
            const haft = 110, below = 38;
            this.part(M.CreateCylinder('haft', { height: haft, diameter: 3.8, tessellation: 10 }, S), 'wood', n, 0, haft / 2 - below);
            this.part(M.CreateCylinder('socket', { height: 9, diameterTop: 4.2, diameterBottom: 6, tessellation: 10 }, S), 'iron', n, 0, haft - below + 2);
            this.part(M.CreateBox('spade', { width: 22, height: 27, depth: 1.2 }, S), 'iron', n, 0, haft - below + 18);
            h.second = -16;
        } else if (group === 'swords' || group === 'knives' || group === 'swords2h') {
            const big = group === 'swords2h', knife = group === 'knives';
            const g = knife ? 10 : big ? 26 : 13, top = big ? 6 : g / 2;   // the hand sits under the guard
            this.part(M.CreateCylinder('grip', { height: g, diameter: 3.2, tessellation: 10 }, S), 'leather', n, 0, top - g / 2);
            this.part(M.CreateSphere('pommel', { diameter: knife ? 3.4 : 4.8, segments: 8 }, S), 'iron', n, 0, top - g - 1.6);
            this.part(M.CreateBox('guard', { width: knife ? 7 : big ? 27 : 18, height: 2.2, depth: 3.2 }, S), 'iron', n, 0, top + 1.1);
            blade(knife ? 22 : big ? 100 : 78, knife ? 3.4 : big ? 5.6 : 4.8, top + 2.2);
            if (big) h.second = -11;
        } else if (group === 'axes' || group === 'axes2h') {
            const big = group === 'axes2h', haft = big ? 112 : 62, below = big ? 40 : 14;
            this.part(M.CreateCylinder('haft', { height: haft, diameter: big ? 4 : 3.4, tessellation: 10 }, S), 'wood', n, 0, haft / 2 - below);
            const hy = haft - below - (big ? 12 : 8), hw = big ? 22 : 13;
            this.part(M.CreateBox('axe-head', { width: 2.4, height: big ? 20 : 12, depth: hw }, S), 'iron', n, 0, hy, -hw / 2 + 1);
            this.part(M.CreateBox('axe-edge', { width: 1.2, height: big ? 26 : 15, depth: 2.4 }, S), 'steel', n, 0, hy, -hw);
            if (big) h.second = -16;
        } else if (group === 'maces' || group === 'mauls') {
            // PT 2026-11-20 the D&D weapons: a club, a mace, a morningstar, hammers, a war pick, a flail; two-handed — a maul, a greatclub
            const id = h.item, big = group === 'mauls', club = id === 'club' || id === 'greatclub';
            const haft = big ? 100 : id === 'flail' ? 40 : club ? 54 : 58, below = big ? 36 : 12, top = haft - below;
            this.part(M.CreateCylinder('haft', { height: haft, diameterTop: club ? (big ? 10 : 7) : big ? 4.2 : 3.4, diameterBottom: club ? 3.6 : big ? 4 : 3.2, tessellation: 10 }, S), 'wood', n, 0, haft / 2 - below);
            if (id === 'mace' || id === 'morningstar') {
                this.part(M.CreateSphere('mace-head', { diameter: 9, segments: 10 }, S), 'iron', n, 0, top + 2);
                const k = id === 'morningstar' ? 8 : 6;
                for (let i = 0; i < k; i++) {
                    const a = i * Math.PI * 2 / k;
                    this.part(M.CreateCylinder(id === 'morningstar' ? 'spike' : 'flange', { height: id === 'morningstar' ? 7 : 9, diameterTop: 0.2, diameterBottom: id === 'morningstar' ? 2 : 1.4, tessellation: 4 }, S), 'steel', n,
                        Math.cos(a) * 4.5, top + 2, Math.sin(a) * 4.5, 0, -a, Math.PI / 2);
                }
            } else if (id === 'light_hammer' || id === 'warhammer' || id === 'maul') {
                const w = id === 'maul' ? 14 : id === 'warhammer' ? 7 : 5, d = id === 'maul' ? 26 : id === 'warhammer' ? 15 : 10;
                this.part(M.CreateBox('hammer-head', { width: w, height: w, depth: d }, S), 'iron', n, 0, top);
            } else if (id === 'war_pick') {
                this.part(M.CreateBox('pick-socket', { width: 4.5, height: 6, depth: 6 }, S), 'iron', n, 0, top);
                this.part(M.CreateCylinder('pick-beak', { height: 18, diameterTop: 0.4, diameterBottom: 3.4, tessellation: 4 }, S), 'steel', n, 0, top, -10, Math.PI / 2);
            } else if (id === 'flail') {
                for (let i = 0; i < 4; i++) this.part(M.CreateTorus('flail-link', { diameter: 3.4, thickness: 0.9, tessellation: 10 }, S), 'iron', n, 0, top + 2 + i * 2.6, -i * 0.8, i % 2 ? Math.PI / 2 : 0);
                this.part(M.CreateSphere('flail-ball', { diameter: 8, segments: 8 }, S), 'iron', n, 0, top + 15, -4);
            }
            if (big) h.second = -16;
        } else if (group === 'spears' || group === 'polearms') {
            // a spear, a javelin, a trident, a quarterstaff; on long hafts — a glaive, a halberd, a pike, a lance
            const id = h.item, pole = group === 'polearms', staff = id === 'quarterstaff';
            const haft = pole ? 150 : id === 'javelin' ? 80 : 118, below = pole ? 52 : staff ? 56 : 34, top = haft - below;
            this.part(M.CreateCylinder('haft', { height: haft, diameter: staff ? 4 : 3.2, tessellation: 10 }, S), 'wood', n, 0, haft / 2 - below);
            if (staff) {
                for (const y of [top, -below]) this.part(M.CreateCylinder('staff-cap', { height: 6, diameter: 4.6, tessellation: 10 }, S), 'iron', n, 0, y);
            } else if (id === 'trident') {
                this.part(M.CreateBox('trident-bar', { width: 1.6, height: 2, depth: 13 }, S), 'iron', n, 0, top + 1);
                for (const z of [-5.5, 0, 5.5]) blade(z ? 12 : 15, 1.8, top + 2).position.z = z;
            } else if (id === 'glaive') {
                blade(34, 6.5, top);
            } else if (id === 'halberd') {
                this.part(M.CreateBox('halberd-axe', { width: 2.2, height: 16, depth: 14 }, S), 'steel', n, 0, top - 2, -7);
                this.part(M.CreateBox('halberd-hook', { width: 2, height: 4, depth: 7 }, S), 'iron', n, 0, top - 2, 4);
                blade(20, 3.4, top + 6);
            } else {
                this.part(M.CreateCylinder('socket', { height: 6, diameterTop: 3, diameterBottom: 3.8, tessellation: 8 }, S), 'iron', n, 0, top + 1);
                blade(id === 'pike' ? 24 : id === 'lance' ? 30 : 17, id === 'lance' ? 5 : 4, top + 3);
            }
            if (pole || staff) h.second = pole ? -26 : -22;
        } else if (group === 'whips') {
            // a whip: the grip, then the lash hanging forward in a few links
            this.part(M.CreateCylinder('grip', { height: 16, diameter: 3.2, tessellation: 8 }, S), 'leather', n, 0, 0);
            let y = 8, z = 0;
            for (let i = 0; i < 6; i++) {
                const a = 0.25 + i * 0.22;
                this.part(M.CreateCylinder('lash', { height: 12, diameterTop: 1.4 - i * 0.18, diameterBottom: 1.6 - i * 0.18, tessellation: 6 }, S), 'leather', n, 0, y + Math.cos(a) * 6, z - Math.sin(a) * 6, -a);
                y += Math.cos(a) * 12;
                z -= Math.sin(a) * 12;
            }
        } else if (group === 'shields') {
            const face = this.node('shield-face', n, 0, 4, -5);
            this.part(M.CreateCylinder('shield', { height: 2.6, diameter: 32, tessellation: 28 }, S), 'shield', face, 0, 0, 0, Math.PI / 2);
            this.part(M.CreateTorus('shield-rim', { diameter: 32, thickness: 2.4, tessellation: 32 }, S), 'iron', face, 0, 0, 0, Math.PI / 2);
            const boss = this.part(M.CreateSphere('shield-boss', { diameter: 9, segments: 10 }, S), 'iron', face, 0, 0, -1.6);
            boss.scaling.z = 0.5;
            for (const dx of [-7.5, 7.5]) this.part(M.CreateBox('shield-plank', { width: 0.8, height: 28, depth: 0.6 }, S), 'leather', face, dx, 0, -1.4);
        }
        return n;
    }

    show(on) {
        this.root.setEnabled(!!on);
    }

    // The order as marked: the striking hand draws back for its zone, the guarding one covers its
    // zone; nothing marked — the rest guard. now — no easing (a fresh build).
    pose(atk, block, now) {
        this.zones = { atk: (atk || []).slice(), block: (block || []).slice() };
        const c = Hands3D.cfg(), a = this.zones.atk.slice(), b = this.zones.block.slice();
        /** @type {Record<string, string[] | null>} */
        const role = { r: null, l: null };
        if (this.two) role.r = a.length ? ['atk', a[0]] : b.length ? ['block', b[0]] : null;
        else {
            const shield = (k) => this.hands[k] && this.hands[k].group === 'shields';
            for (const k of ['l', 'r']) if (shield(k) && b.length) role[k] = ['block', b.shift()];
            if (!role.r && a.length && !shield('r')) role.r = ['atk', a.shift()];
            if (!role.l && a.length && !shield('l')) role.l = ['atk', a.shift()];
            if (!role.l && b.length) role.l = ['block', b.shift()];
            if (!role.r && b.length) role.r = ['block', b.shift()];
        }
        for (const k of ['r', 'l']) {
            const h = this.hands[k];
            if (!h) continue;
            const ro = role[k];
            h.atk = ro && ro[0] === 'atk' ? ro[1] : '';
            h.blk = ro && ro[0] === 'block' ? ro[1] : '';
            if (!h.atk) h.wind = 0;
            h.goal = this.target(h, k === 'r' ? 1 : -1, ro, c);
            if (now) { h.pos.copyFrom(h.goal.pos); h.rot.copyFrom(h.goal.rot); }
        }
    }

    // Where a hand goes and how the wrist turns: the rest guard (fists low near the middle — the
    // fight's HUD covers the sides; a blade forward and up), drawn back to strike a zone (the hand a
    // little back and out, the blade tilted toward the zone), or covering a zone (the hand in the
    // middle at the zone's height, a blade turned across it; the shield rises, staying on the left).
    target(h, side, ro, c) {
        const fist = h.group === 'fists' && h.item !== 'shovel', shield = h.group === 'shields', big = this.two;
        const pos = new BABYLON.Vector3(side * c.side, -c.drop, -c.forward);
        const rot = new BABYLON.Vector3(fist ? 0.1 : -1.05, 0, fist ? -side * 0.15 : -side * 0.3);
        if (big) { pos.set(4, -c.drop, -c.forward); rot.set(-1.2, 0, -0.3); }
        if (shield) { pos.set(side * (c.side + 22), -c.drop - 9, -c.forward - 6); rot.set(0.15, side * 0.8, 0); }
        if (!ro) return { pos, rot };
        const z = HANDS_ZONE[ro[1]] || HANDS_ZONE.body;
        if (ro[0] === 'atk') {
            pos.x = big ? 6 : side * (c.side + 2.5);
            pos.y = -c.drop + 2.5 + (z.y - HANDS_ZONE.body.y) * 0.15;
            pos.z = -c.forward + 6;
            if (fist) rot.set(0.25, 0, -side * 0.3);
            else { rot.x = z.tilt; rot.z = -side * (big ? 0.35 : 0.45); }
        } else {
            pos.x = side * (shield ? c.side + 15 : 4);
            pos.y = shield ? -c.drop - 4 + (z.y - HANDS_ZONE.body.y) * 0.4 : z.y + (fist ? 1 : 2);
            pos.z = -c.forward - (shield ? 8 : 3);
            if (shield) rot.set(0.05, side * 0.45, 0);
            else if (fist) rot.set(0.45, 0, -side * 0.1);
            else rot.set(-1, 0, side * z.roll);
        }
        return { pos, rot };
    }

    // M23 — the exchange on the hands. The hand that strikes a zone (the right, if none drew back for it).
    striker(zone) {
        return this.hands[['r', 'l'].find(k => this.hands[k] && this.hands[k].atk === zone) || 'r'] || null;
    }

    // The hands that cover something (a two-handed item covers with the right).
    guards() {
        return ['r', 'l'].map(k => this.hands[k]).filter(h => h && h.blk);
    }

    // The wind-up before the exchange: every striking hand draws further back and holds.
    windup() {
        for (const k of ['r', 'l']) { const h = this.hands[k]; if (h) h.wind = h.atk ? 1 : 0; }
    }

    // The hero's blow at a zone: the hand that drew back for it swings through.
    swing(zone) {
        const h = this.striker(zone);
        if (h) { h.wind = 0; h.swing = 1; }
    }

    // His guard stopped that blow: the striking hand bounces back.
    recoil(zone) {
        const h = this.striker(zone);
        if (h) h.knock = 1;
    }

    // His blow into your guard: the hand that covers the zone takes it — a jolt; returns where the
    // blow met it (hands space, for the spark) or null when nothing covers it.
    parry(zone) {
        const g = this.guards(), h = g.find(x => x.blk === zone) || g[0] || this.hands.r;
        if (!h) return null;
        h.knock = 0.7;
        return this.contact(h);
    }

    // His blow past your guard: the covering hand lunges for the zone — too late; no guard — both flinch.
    flinch(zone) {
        const g = this.guards();
        if (!g.length) { for (const k of ['r', 'l']) if (this.hands[k]) this.hands[k].knock = 0.6; return; }
        for (const h of g) { h.late = 1; h.lateZone = zone; }
    }

    // A point on what the hand holds where a blow meets it: up the blade or the haft, the shield's
    // face, the knuckles.
    contact(h) {
        const w = h.wrist.rotation, m = BABYLON.Matrix.RotationYawPitchRoll(w.y, w.x, w.z);
        const along = h.group === 'shields' ? new BABYLON.Vector3(4, 19, -6) : h.group === 'fists' && h.item !== 'shovel' ? new BABYLON.Vector3(0, 2, -6) : new BABYLON.Vector3(0, 20, -1);
        return h.node.position.add(BABYLON.Vector3.TransformCoordinates(along, m));
    }

    update(dt) {
        if (!this.root.isEnabled()) return;
        const c = Hands3D.cfg();
        this.t += dt;
        const ease = 1 - Math.exp(-dt * c.follow), breath = Math.sin(this.t * 1.7), sway = Math.sin(this.t * 0.83);
        for (const k of ['r', 'l']) {
            const h = this.hands[k];
            if (!h || !h.goal) continue;
            const side = k === 'r' ? 1 : -1, fist = h.group === 'fists' && h.item !== 'shovel';
            h.pos.addInPlace(h.goal.pos.subtract(h.pos).scale(ease));
            h.rot.addInPlace(h.goal.rot.subtract(h.rot).scale(ease));
            h.w = (h.w || 0) + ((h.wind || 0) - (h.w || 0)) * (1 - Math.exp(-dt * 9));
            let sw = 0, kn = 0, lt = 0, ly = 0, lx = 0;
            if (h.swing > 0) { h.swing = Math.max(0, h.swing - dt / c.swingSec); sw = Math.sin(Math.PI * (1 - h.swing)); }
            if (h.knock > 0) { h.knock = Math.max(0, h.knock - dt / 0.22); kn = h.knock; }
            if (h.late > 0) {
                h.late = Math.max(0, h.late - dt / 0.32);
                lt = Math.sin(Math.PI * (1 - h.late));
                const z = HANDS_ZONE[h.lateZone] || HANDS_ZONE.body;
                ly = (z.y + 2 - h.pos.y) * 0.75;
                lx = -h.pos.x * 0.6;
            }
            const w = h.w;
            h.node.position.set(h.pos.x + sway * 0.4 * side - sw * side * 5 + lt * lx,
                h.pos.y + breath * 0.5 - sw * 3 + w * 2.5 + lt * ly,
                h.pos.z - sw * 14 + w * 8 + kn * 6);
            h.wrist.rotation.set(h.rot.x - sw * 0.9 + w * (fist ? -0.3 : 0.6) + kn * 0.45, h.rot.y, h.rot.z + sw * side * 0.5 - lt * side * 0.4);
        }
        // two hands on one item: the left one holds the grip below the right
        if (this.two && this.hands.r && this.hands.l) {
            const r = this.hands.r, l = this.hands.l, w = r.wrist.rotation;
            const p = BABYLON.Vector3.TransformCoordinates(new BABYLON.Vector3(0, r.second, 0), BABYLON.Matrix.RotationYawPitchRoll(w.y, w.x, w.z));
            l.node.position.copyFrom(r.node.position.add(p));
            l.wrist.rotation.copyFrom(w);
        }
    }

    dispose() {
        this.root.dispose();
        for (const k of Object.keys(this.mats)) this.mats[k].dispose();
    }
}
