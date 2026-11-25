// NpcFigure.js — a person of the town (#69), greybox like the enemies' stand-ins: legs, a coat, an
// upper body, arms, a head with a hat, and the thing in hand (Ждан — a shovel, Радим — a hammer,
// Карма — a mug). Every part carries { npc: id } so a click on it starts the talk; glow(on) — a
// warm tint under the cursor; it breathes. 1 px = 1 cm.

/** Looks by person: colors and the tool; big — a broad build. */
const NPC_LOOKS = {
    zhdan: { coat: 0x4a4339, upper: 0x3c362e, skin: 0xc4a184, hat: 0x2c2823, tool: 'shovel', long: true },
    radim: { coat: 0x3d3128, upper: 0x6a4428, skin: 0xb88a68, hat: 0x2a211b, tool: 'hammer', big: true, apron: 0x5a3a22 },
    karma: { coat: 0x5e3434, upper: 0x6a3d3a, skin: 0xd2ad8e, hat: 0xb9a37a, tool: 'mug', dress: true },
    // Ульрих (M24): a faded town tabard, a dented helmet, the halberd
    ulrich: { coat: 0x5c5644, upper: 0x7a6a4c, skin: 0xc09a7c, hat: 0x7d7b74, tool: 'halberd', long: true },
    // Орса (PT 2026-11-20): dark skin, short grey hair, the old order gambeson with its marks cut off, a spear
    orsa: { coat: 0x4a463e, upper: 0x6a5f4c, skin: 0x6b4a36, hat: 0x8f8a80, tool: 'halberd', long: true },
    // 2026-11-25 the places of the author's map; size — of a whole person, hair — no hat, the head's top
    beppo: { coat: 0x6a5a44, upper: 0x8a7a60, skin: 0xb98a66, hat: 0x241c18, hair: true, tool: 'bucket', apron: 0x5c5240, size: 0.95 },
    kaspar: { coat: 0x4a1c26, upper: 0x5a2230, skin: 0xd8b89c, hat: 0x3a1620, tool: 'book', long: true },
    tilda: { coat: 0x4a4e44, upper: 0x7a705c, skin: 0xd8b498, hat: 0x9a4a24, hair: true, tool: 'book', dress: true, size: 0.94 },
    borislav: { coat: 0x3c3a44, upper: 0x4a4650, skin: 0xc8aa90, hat: 0x8a8680, hair: true, tool: '', long: true, big: true, chain: true },
    veda: { coat: 0x2e2a30, upper: 0xb0a48c, skin: 0xd0ac8e, hat: 0x3a2a22, hair: true, tool: 'flask', dress: true, apron: 0x6a4a78, size: 0.97 },
    ida: { coat: 0x4c463c, upper: 0x5a5448, skin: 0xd2b296, hat: 0x3c3028, hair: true, tool: '', apron: 0x7a6e58, size: 0.8 },
    yoost: { coat: 0x5c5644, upper: 0x7a6a4c, skin: 0xc88a6c, hat: 0x7d7b74, tool: 'halberd', big: true },
    kornelis: { coat: 0x5c5644, upper: 0x7a6a4c, skin: 0xc8a27c, hat: 0x7d7b74, tool: 'halberd', long: true, size: 1.06 },
    marten: { coat: 0x2e2620, upper: 0x4a3424, skin: 0x4e3626, hat: 0x4e3626, hair: true, tool: '', big: true },
    // the dull ones: nobody to talk to
    dull: { coat: 0x4a4844, upper: 0x45433f, skin: 0x9a9184, hat: 0x3a3835, tool: '', long: true }
};

class NpcFigure {
    /**
     * @param {View3D} view
     * @param {string} id NPC_LOOKS key (and TALK_PEOPLE id)
     * @param {number} x map px
     * @param {number} y map px
     * @param {number} heading rad, atan2(vy, vx) on the map — where he looks
     */
    constructor(view, id, x, y, heading) {
        const s = view.scene, M = BABYLON.MeshBuilder, L = NPC_LOOKS[id] || NPC_LOOKS.zhdan;
        this.id = id;
        this.t = Math.random() * 3;
        this.root = new BABYLON.TransformNode('npc-' + id, s);
        this.root.position.set(x, 0, y);
        this.root.rotation.y = -heading - Math.PI / 2;     // local −Z (his front) along heading
        const size = L.size || 1;
        this.sy = (L.big ? 1.04 : 1) * size;
        this.root.scaling.set((L.big ? 1.12 : 1) * size, this.sy, (L.big ? 1.12 : 1) * size);
        /** @type {BABYLON.StandardMaterial[]} */
        this.mats = [];
        /** @type {BABYLON.Mesh[]} */
        this.parts = [];
        const mat = (hex, spec) => {
            const m = new BABYLON.StandardMaterial('npc-' + id + '-m', s);
            m.diffuseColor = World3D.hexColor3(hex);
            m.specularColor = new BABYLON.Color3(spec || 0.05, spec || 0.05, spec || 0.05);
            m.maxSimultaneousLights = 6;
            this.mats.push(m);
            return m;
        };
        const part = (mesh, m, px, py, pz, parent) => {
            mesh.material = m;
            mesh.parent = parent || this.root;
            mesh.position.set(px, py, pz);
            if (TALK_PEOPLE[id]) mesh.metadata = { npc: id };
            else mesh.isPickable = false;
            World3D.addObject(view, mesh, 'actor', { castShadow: false });
            this.parts.push(mesh);
            return mesh;
        };
        const coat = mat(L.coat), upper = mat(L.upper), skin = mat(L.skin), hat = mat(L.hat), dark = mat(0x241e19), wood = mat(0x6b4a32), iron = mat(0x6d6a64, 0.3);
        // legs and boots
        for (const sx of [-11, 11]) {
            part(M.CreateBox('npc-leg', { width: 15, height: 70, depth: 17 }, s), dark, sx, 35, 0);
            part(M.CreateBox('npc-boot', { width: 17, height: 12, depth: 26 }, s), dark, sx, 6, -4);
        }
        // the coat (a long skirt of it), the upper body, an apron
        part(M.CreateCylinder('npc-coat', { height: L.dress ? 96 : L.long ? 88 : 64, diameterTop: 44, diameterBottom: L.dress ? 70 : 58, tessellation: 14 }, s), coat, 0, L.dress ? 70 : L.long ? 82 : 98, 0);
        part(M.CreateBox('npc-chest', { width: L.big ? 58 : 48, height: 46, depth: L.big ? 34 : 28 }, s), upper, 0, 148, 0);
        if (L.apron) part(M.CreateBox('npc-apron', { width: 40, height: 76, depth: 3 }, s), mat(L.apron), 0, 112, -18);
        if (L.dress && !L.hair) part(M.CreateTorus('npc-shawl', { diameter: 42, thickness: 12, tessellation: 18 }, s), hat, 0, 168, 0);
        // arms: the right one holds the tool
        this.armR = new BABYLON.TransformNode('npc-armR', s);
        this.armR.parent = this.root;
        this.armR.position.set(L.big ? 34 : 30, 166, 0);
        this.armR.rotation.x = -0.35;
        part(M.CreateBox('npc-arm', { width: 13, height: 62, depth: 13 }, s), upper, 0, -31, 0, this.armR);
        part(M.CreateSphere('npc-hand', { diameter: 13, segments: 6 }, s), skin, 0, -64, 0, this.armR);
        const armL = new BABYLON.TransformNode('npc-armL', s);
        armL.parent = this.root;
        armL.position.set(L.big ? -34 : -30, 166, 0);
        armL.rotation.z = -0.12;
        part(M.CreateBox('npc-arm', { width: 13, height: 62, depth: 13 }, s), upper, 0, -31, 0, armL);
        part(M.CreateSphere('npc-hand', { diameter: 13, segments: 6 }, s), skin, 0, -64, 0, armL);
        // the head and the hat (a hood for Карма)
        this.head = new BABYLON.TransformNode('npc-head', s);
        this.head.parent = this.root;
        this.head.position.set(0, 186, 0);
        part(M.CreateSphere('npc-head', { diameter: 28, segments: 10 }, s), skin, 0, 0, 0, this.head);
        part(M.CreateBox('npc-nose', { width: 5, height: 7, depth: 6 }, s), skin, 0, -2, -14, this.head);
        if (L.chain) part(M.CreateTorus('npc-chain', { diameter: 46, thickness: 4, tessellation: 18 }, s), mat(0x8a7238, 0.4), 0, 160, -6).rotation.x = -0.35;
        if (L.hair) part(M.CreateSphere('npc-hair', { diameter: 31, segments: 10, slice: 0.5 }, s), hat, 0, 1, 2, this.head);
        else if (L.dress) part(M.CreateSphere('npc-hood', { diameter: 32, segments: 10, slice: 0.55 }, s), hat, 0, 2, 3, this.head);
        else {
            part(M.CreateCylinder('npc-hat', { height: 12, diameter: 30, tessellation: 12 }, s), hat, 0, 14, 0, this.head);
            part(M.CreateCylinder('npc-brim', { height: 3, diameter: 44, tessellation: 14 }, s), hat, 0, 9, 0, this.head);
        }
        // the tool in the right hand
        const hand = new BABYLON.TransformNode('npc-tool', s);
        hand.parent = this.armR;
        hand.position.set(0, -66, -2);
        if (L.tool === 'shovel') {
            part(M.CreateCylinder('npc-haft', { height: 150, diameter: 5, tessellation: 8 }, s), wood, 0, 30, 0, hand);
            part(M.CreateBox('npc-blade', { width: 26, height: 30, depth: 3 }, s), iron, 0, -54, 0, hand);
        } else if (L.tool === 'halberd') {
            part(M.CreateCylinder('npc-haft', { height: 200, diameter: 5, tessellation: 8 }, s), wood, 0, 50, 0, hand);
            part(M.CreateBox('npc-axe', { width: 4, height: 26, depth: 22 }, s), iron, 0, 136, -10, hand);
            part(M.CreateCylinder('npc-spike', { height: 26, diameterTop: 0.5, diameterBottom: 5, tessellation: 6 }, s), iron, 0, 163, 0, hand);
        } else if (L.tool === 'hammer') {
            part(M.CreateCylinder('npc-haft', { height: 46, diameter: 5, tessellation: 8 }, s), wood, 0, -14, 0, hand);
            part(M.CreateBox('npc-hammer', { width: 26, height: 14, depth: 14 }, s), iron, 0, -38, 0, hand);
        } else if (L.tool === 'book') {
            part(M.CreateBox('npc-book', { width: 8, height: 34, depth: 26 }, s), mat(0x5a3a24), 0, 4, -8, hand);
        } else if (L.tool === 'bucket') {
            part(M.CreateCylinder('npc-bucket', { height: 30, diameterTop: 30, diameterBottom: 24, tessellation: 12 }, s), wood, 0, -24, 0, hand);
        } else if (L.tool === 'flask') {
            part(M.CreateSphere('npc-flask', { diameter: 14, segments: 8 }, s), mat(0x7a5a9a, 0.4), 0, -4, -6, hand);
            part(M.CreateCylinder('npc-flask-neck', { height: 12, diameter: 5, tessellation: 8 }, s), mat(0x7a5a9a, 0.4), 0, 6, -6, hand);
        } else if (L.tool) {
            part(M.CreateCylinder('npc-mug', { height: 14, diameter: 12, tessellation: 10 }, s), wood, 0, -6, -6, hand);
        }
    }

    // A warm tint under the cursor: «this one can be talked to».
    glow(on) {
        for (const m of this.mats) m.emissiveColor = on ? new BABYLON.Color3(0.22, 0.14, 0.06) : new BABYLON.Color3(0, 0, 0);
    }

    // He breathes and shifts his weight; the head turns a little.
    update(dt) {
        this.t += dt;
        const b = Math.sin(this.t * 1.6);
        this.root.scaling.y = this.sy * (1 + b * 0.008);
        this.head.rotation.y = Math.sin(this.t * 0.37) * 0.25;
        this.armR.rotation.z = Math.sin(this.t * 0.9) * 0.04;
    }

    dispose() {
        for (const m of this.parts) m.dispose();
        this.root.dispose();
    }
}
