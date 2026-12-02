// TownScene.js — Кромка as places (#69, PT-17): the hero looks into one room at a time (LEVEL_TOWN[id];
// no walking) — the crypt he wakes in (the stash chest, the door to the cemetery), the cemetery
// (Ждан), the forge (Радим), the tavern (Карма), the descent at the fissure and the rest of the
// author's map; a place may have several people. A click on a person
// starts the talk (Talk.js; answers may do things: show the goods, light the forge, pay the debt); a
// click on a door, the chest or the stairs does what it says. «Выйти в Кромку» (M) opens the plan of
// the town (TownMap): a click on a place sends the hero's mark along the drawn roads (TownRoads) and
// opens that room; shut places stand on the plan. The forge lit: the fire and its light, the cart gone.

class TownScene {
    /**
     * @param {{ dungeon: Dungeon3D, hero: FirstPerson }} app
     * @param {KlinchGame} game
     * @param {string} place TOWN_PLACES id
     */
    constructor(app, game, place) {
        this.dungeon = app.dungeon;
        this.scene = app.dungeon.scene;
        this.hero = app.hero;
        this.game = game;
        this.profile = game.profile;
        this.place = place;
        this.dead = false;
        this.mapOpen = false;
        /** @type {any} the hero's mark walking on the plan */
        this.walk = null;
        /** @type {string[]} the plan's runtime copies */
        this.made = [];
        /** @type {(() => void) | null} what to do when the talk ends (a shop opens after it) */
        this.after = null;
        /** @type {NpcFigure[]} the people of the room */
        this.npcs = [];
        /** @type {NpcFigure[]} those nobody talks to */
        this.crowd = [];
        /** @type {Record<string, BABYLON.StandardMaterial[]>} materials of each clickable thing (its glow) */
        this.actMats = {};
        this.hoverKey = '';
        this.hero.setAdvance(-110, 7);
        this.mats();
        this.build();
        this.show('hubHud', true);
        this.show('tmDim', false);
        this.talk = new Talk({ onDeed: (d) => this.deed(d), onEnd: () => this.talkEnded(), when: (c) => this.when(c), mendPrice: () => Sortie.mendPrice(this.profile), trade: (k) => this.tradeWord(k),
            // the voice in the night is heard to its end: the screen is black under it, and only its end brings the morning
            holds: (id) => id === 'night' });
        game.ambience('town:' + this.place);
        this.bindUI();
        this.bindPointer();
        this.seal('');                  // the last place's word stays there
        this.refresh();
        // The talks that open by themselves: Ждан by the slab (M24: the waking, the fog's return),
        // Карма in the morning; after the prologue, Ждан's gift the first time on the cemetery (#58).
        const st = this.stage, auto = (place === 'crypt' && (st === 'slab' || st === 'back')) || (place === 'tavern' && st === 'morning')
            || (place === 'cemetery' && st === 'done' && !this.profile.met.zhdan);
        if (auto && !game.inMenu) this.talkTo();
    }

    get info() { return TOWN_PLACES[this.place]; }

    // M24 the prologue's stage (Sortie.newProfile; a game from before it — 'done').
    get stage() { return this.profile.prologue || 'done'; }

    // The people of this place now: in the prologue Ждан waits by the slab in the crypt (when the
    // hero wakes there, and again after the fog of the road), not on the cemetery.
    get people() {
        const st = this.stage, atSlab = st === 'slab' || st === 'back';
        if (this.place === 'crypt') return atSlab ? ['zhdan'] : [];
        if (this.place === 'cemetery') return atSlab ? [] : ['zhdan'];
        // until the prologue ends Радим loads his cart on the square, his forge stays shut (prologueShut)
        if (this.place === 'square' && st !== 'done') return ['radim'];
        if (this.place === 'forge' && st !== 'done') return [];
        return this.info.npc;
    }

    mats() {
        const s = this.scene;
        const mat = (name, hex, spec) => {
            const m = new BABYLON.StandardMaterial(name, s);
            m.diffuseColor = World3D.hexColor3(hex);
            m.specularColor = new BABYLON.Color3(spec, spec, spec);
            m.maxSimultaneousLights = 6;
            return m;
        };
        this.m = {
            stone: this.dungeon.wallMat, wood: mat('town-wood', 0x4a3426, 0.05), darkWood: mat('town-dwood', 0x2c1f17, 0.05),
            iron: mat('town-iron', 0x2f2c29, 0.4), earth: mat('town-earth', 0x3a3024, 0.02), grave: mat('town-grave', 0x6a655a, 0.08),
            cloth: mat('town-cloth', 0x8a7a5e, 0.02), pit: mat('town-pit', 0x050505, 0),
            plaster: mat('town-plaster', 0x8a7c66, 0.02), roof: mat('town-roof', 0x2e3038, 0.06), awning: mat('town-awning', 0x5c2028, 0.02),
            bell: mat('town-bell', 0x7a6238, 0.35), herb: mat('town-herb', 0x4e5a34, 0.02), lavender: mat('town-lavender', 0x5c4a72, 0.02), glow: mat('town-glow', 0xc98a45, 0)
        };
        this.m.pit.disableLighting = true;
        this.m.glow.disableLighting = true;
        this.m.glow.emissiveColor = World3D.hexColor3(0xc98a45);
        this.fireMat = new BABYLON.StandardMaterial('town-fire', this.scene);
        this.fireMat.disableLighting = true;
        this.fireMat.emissiveColor = World3D.hexColor3(0xe0641e);        // the coals under a fire
        /** @type {any[]} the fires of the room (Flipbook3D) */
        this.flames = [];
    }

    // A mesh into the room; act — what a click on it does (its own material copy, to glow).
    put(mesh, material, x, y, z, act) {
        if (act) {
            const m = material.clone(material.name + '-' + act);
            (this.actMats[act] || (this.actMats[act] = [])).push(m);
            mesh.material = m;
            mesh.metadata = { act };
        } else {
            mesh.material = material;
            mesh.isPickable = false;
        }
        mesh.position.set(x, y, z);
        World3D.addObject(this.dungeon.view, mesh, 'prop', { castShadow: false, ink: false, outline: false });
        return mesh;
    }

    // Cell (i, j) centre + offsets, in map px.
    at(i, j, dx, dy) {
        const p = this.dungeon.cellCenter(i, j);
        return { x: p.x + (dx || 0), y: p.y + (dy || 0) };
    }

    // --- The rooms -------------------------------------------------------------------------------

    build() {
        const f = { crypt: this.buildCrypt, cemetery: this.buildCemetery, forge: this.buildForge, tavern: this.buildTavern, descent: this.buildDescent, gate: this.buildGate, watch: this.buildWatch,
            square: this.buildSquare, street: this.buildStreet, belfry: this.buildBelfry, trade: this.buildTrade, hall: this.buildHall, veda: this.buildVeda,
            chapel: this.buildChapel, northgate: this.buildNorthgate, yard: this.buildYard }[this.place];
        if (f) f.call(this);
        const spots = [].concat(this.npcAt || this.at(3, 1));
        this.npcs = this.people.map((id, k) => { const at = spots[k] || spots[0]; return new NpcFigure(this.dungeon.view, id, at.x, at.y, Math.PI / 2); });   // they look south — at the hero
    }

    // A chest in the room (the stash in the crypt).
    chest(x, z, act) {
        const M = BABYLON.MeshBuilder, s = this.scene;
        this.put(M.CreateBox('chest', { width: 100, height: 54, depth: 62 }, s), this.m.wood, x, 27, z, act);
        this.put(M.CreateBox('chest-lid', { width: 104, height: 16, depth: 66 }, s), this.m.darkWood, x, 62, z, act);
        for (const dx of [-34, 34]) this.put(M.CreateBox('chest-band', { width: 8, height: 72, depth: 68 }, s), this.m.iron, x + dx, 36, z, act);
    }

    // A door in a wall (a frame and a plank leaf), act — where it leads.
    door(x, z, act, w, h) {
        const M = BABYLON.MeshBuilder, s = this.scene, W = w || 150, H = h || 250;
        this.put(M.CreateBox('door-frame', { width: W + 40, height: H + 26, depth: 30 }, s), this.m.darkWood, x, (H + 26) / 2, z + 6);
        this.put(M.CreateBox('door', { width: W, height: H, depth: 12 }, s), this.m.wood, x, H / 2, z - 6, act);
        for (const y of [50, H - 60]) this.put(M.CreateBox('door-band', { width: W, height: 10, depth: 15 }, s), this.m.iron, x, y, z - 8, act);
        this.put(M.CreateSphere('door-ring', { diameter: 16, segments: 8 }, s), this.m.iron, x + W / 2 - 30, H / 2, z - 16, act);
    }

    buildCrypt() {
        const M = BABYLON.MeshBuilder, s = this.scene, c = this.dungeon.c.cell;
        // a small vault: the bier he woke on (right), the niches of the nameless dead, the door out
        // ahead between two candles, the stash chest at the left wall
        const b = this.at(3, 1, 10, -10);
        this.put(M.CreateBox('bier', { width: 120, height: 70, depth: 220 }, s), this.m.grave, b.x, 35, b.y);
        this.put(M.CreateBox('bier-cloth', { width: 110, height: 6, depth: 180 }, s), this.m.cloth, b.x, 73, b.y);
        for (const [i, dx, h] of [[1, -60, 150], [1, 90, 240], [3, -90, 240], [3, 60, 150]]) {
            const n = this.at(i, 1, dx, -c / 2 + 8);
            this.put(M.CreateBox('niche', { width: 110, height: 64, depth: 14 }, s), this.m.pit, n.x, h, n.y);
        }
        const d = this.at(2, 1, 0, -c / 2 + 18);
        this.door(d.x, d.y, 'door:cemetery', 150, 240);
        const ch = this.at(1, 1, 30, 10);
        this.chest(ch.x, ch.y, 'stash');
    }

    buildCemetery() {
        const M = BABYLON.MeshBuilder, s = this.scene, r = TownMap.rng(7);
        // graves in rows, crosses among them, a fresh pit where Ждан works
        for (let k = 0; k < 26; k++) {
            const i = 1 + Math.floor(r() * 7), j = 1 + Math.floor(r() * 3), p = this.at(i, j, (r() - 0.5) * 260, (r() - 0.5) * 220);
            if (Math.abs(p.x - this.at(4, 2).x) < 260 && p.y > this.at(4, 1).y) continue;   // the middle stays clear
            if (Math.abs(p.x - this.at(1, 1, 140).x) < 260 && Math.abs(p.y - this.at(1, 1, 0, 40).y) < 280) continue;   // the crypt's place
            if (r() < 0.45) {
                this.put(M.CreateBox('cross-v', { width: 12, height: 90, depth: 12 }, s), this.m.darkWood, p.x, 45, p.y);
                this.put(M.CreateBox('cross-h', { width: 50, height: 10, depth: 10 }, s), this.m.darkWood, p.x, 66, p.y);
            } else {
                const st = this.put(M.CreateBox('stone', { width: 50 + r() * 20, height: 60 + r() * 30, depth: 14 }, s), this.m.grave, p.x, 34, p.y);
                st.rotation.z = (r() - 0.5) * 0.2;
            }
        }
        const pit = this.at(5, 2, -40, 60);
        this.put(M.CreateBox('pit', { width: 90, height: 2, depth: 170 }, s), this.m.pit, pit.x, 1, pit.y);
        this.put(M.CreateSphere('mound', { diameter: 120, segments: 8 }, s), this.m.earth, pit.x + 110, -18, pit.y).scaling.y = 0.45;
        // the crypt: a stone hut on the slope, its door back in
        const h = this.at(1, 1, 140, 40);
        this.put(M.CreateBox('crypt-hut', { width: 300, height: 260, depth: 300 }, s), this.m.stone, h.x, 130, h.y);
        this.put(M.CreateBox('crypt-roof', { width: 330, height: 40, depth: 330 }, s), this.m.grave, h.x, 278, h.y);
        this.door(h.x, h.y + 162, 'door:crypt', 110, 190);           // on its south face, toward the hero
        // a lantern on a post by the path
        const l = this.at(6, 3, 120, 40);
        this.put(M.CreateCylinder('post', { height: 170, diameter: 10, tessellation: 8 }, s), this.m.darkWood, l.x, 85, l.y);
        this.put(M.CreateBox('lantern', { width: 20, height: 26, depth: 20 }, s), this.m.glow, l.x, 176, l.y);
        this.npcAt = this.at(4, 2, -60, -40);
    }

    buildForge() {
        const M = BABYLON.MeshBuilder, s = this.scene;
        const hf = this.at(1, 1, 20, 0);
        this.put(M.CreateBox('forge', { width: 180, height: 100, depth: 140 }, s), this.m.stone, hf.x, 50, hf.y);
        this.put(M.CreateBox('chimney', { width: 100, height: 320, depth: 90 }, s), this.m.stone, hf.x, 260, hf.y - 30);
        // the fire before the chimney, on its coals
        this.fire = this.put(M.CreateCylinder('forge-coals', { height: 10, diameterTop: 64, diameterBottom: 100, tessellation: 14 }, s), this.fireMat, hf.x, 104, hf.y + 44);
        this.fire.scaling.z = 0.5;
        this.flames = Flipbook3D.fire(s, { x: hf.x, y: 104, z: hf.y + 46, height: 180, spread: 1.6 });
        const an = this.at(4, 2, -80, 40);
        this.put(M.CreateBox('anvil', { width: 80, height: 22, depth: 36 }, s), this.m.iron, an.x, 70, an.y);
        this.put(M.CreateBox('anvil-foot', { width: 34, height: 60, depth: 30 }, s), this.m.iron, an.x, 30, an.y);
        // the cart, packed to leave: gone once the forge burns (in the prologue it stands on the square)
        const ca = this.at(4, 1, 130, 40);
        this.cart = this.stage === 'done' ? this.packedCart(ca.x, ca.y) : [];
        // tools on the wall
        for (let k = 0; k < 4; k++) { const t = this.at(3, 1, -90 + k * 60, -180); this.put(M.CreateBox('tool', { width: 8, height: 70, depth: 6 }, s), this.m.iron, t.x, 180, t.y); }
        this.npcAt = this.at(3, 1, 30, 40);
        this.applyForge();
    }

    // Радим's cart packed to leave: its meshes (the forge hides them once it burns).
    packedCart(x, z) {
        const M = BABYLON.MeshBuilder, s = this.scene;
        const cart = [
            this.put(M.CreateBox('cart-bed', { width: 200, height: 26, depth: 110 }, s), this.m.wood, x, 60, z),
            this.put(M.CreateBox('cart-load', { width: 130, height: 70, depth: 90 }, s), this.m.cloth, x - 20, 108, z)
        ];
        for (const [dx, dz] of [[-70, -60], [70, -60], [-70, 60], [70, 60]]) {
            const wh = this.put(M.CreateCylinder('cart-wheel', { height: 8, diameter: 66, tessellation: 16 }, s), this.m.wood, x + dx, 33, z + dz);
            wh.rotation.x = Math.PI / 2;
            cart.push(wh);
        }
        return cart;
    }

    // The forge's state on screen: fire, its light (the room's last candle) and the cart.
    applyForge() {
        if (!this.fire) return;
        const lit = this.profile.forgeLit, c = this.dungeon.candles[this.dungeon.candles.length - 1];
        this.fire.setEnabled(lit);
        for (const f of this.flames) f.mesh.setEnabled(lit);
        if (c) c.scale = lit ? 3 : 0;
        for (const m of this.cart) m.setEnabled(!lit);
    }

    buildTavern() {
        const M = BABYLON.MeshBuilder, s = this.scene;
        const bar = this.at(3, 1, 0, 70);
        this.put(M.CreateBox('counter', { width: 360, height: 100, depth: 60 }, s), this.m.wood, bar.x, 50, bar.y);
        for (const [i, j, dx, dy] of [[2, 2, -60, 20], [4, 2, 60, 20]]) {
            const t = this.at(i, j, dx, dy);
            this.put(M.CreateCylinder('table', { height: 8, diameter: 110, tessellation: 16 }, s), this.m.darkWood, t.x, 72, t.y);
            this.put(M.CreateCylinder('table-leg', { height: 70, diameter: 14, tessellation: 8 }, s), this.m.darkWood, t.x, 35, t.y);
            for (const a of [0, 2.1, 4.2]) this.put(M.CreateCylinder('stool', { height: 45, diameter: 34, tessellation: 10 }, s), this.m.wood, t.x + Math.cos(a) * 80, 22, t.y + Math.sin(a) * 80);
        }
        for (const k of [0, 1, 2]) { const bl = this.at(4, 1, 60 + k * 64, -130); this.put(M.CreateCylinder('barrel', { height: 90, diameter: 60, tessellation: 14 }, s), this.m.wood, bl.x, 45, bl.y); }
        const h = this.at(1, 1, -40, -60);
        this.put(M.CreateBox('hearth', { width: 160, height: 120, depth: 60 }, s), this.m.stone, h.x, 60, h.y);
        this.put(M.CreateBox('hearth-mouth', { width: 112, height: 88, depth: 4 }, s), this.m.pit, h.x, 48, h.y + 30);
        this.put(M.CreateCylinder('hearth-coals', { height: 10, diameterTop: 50, diameterBottom: 84, tessellation: 14 }, s), this.fireMat, h.x, 6, h.y + 46).scaling.z = 0.5;
        for (const [dx, a] of [[-18, 0.5], [16, -0.6], [0, 0.1]]) { const log = this.put(M.CreateCylinder('hearth-log', { height: 58, diameter: 10, tessellation: 8 }, s), this.m.wood, h.x + dx, 14, h.y + 46); log.rotation.z = Math.PI / 2 - 0.25; log.rotation.y = a; }
        this.flames = Flipbook3D.fire(s, { x: h.x, y: 12, z: h.y + 46, height: 130, spread: 1.5 });
        // the bed by the hearth (2026-11-25): a night costs silver
        const bed = this.at(2, 1, -110, -90);
        this.put(M.CreateBox('bed-frame', { width: 210, height: 34, depth: 110 }, s), this.m.darkWood, bed.x, 17, bed.y, 'bed');
        this.put(M.CreateBox('bed-tick', { width: 200, height: 16, depth: 100 }, s), this.m.cloth, bed.x, 42, bed.y, 'bed');
        this.put(M.CreateBox('bed-pillow', { width: 36, height: 14, depth: 80 }, s), this.m.cloth, bed.x - 76, 54, bed.y, 'bed');
        this.put(M.CreateBox('bed-blanket', { width: 120, height: 10, depth: 108 }, s), this.m.wood, bed.x + 34, 52, bed.y, 'bed');
        this.put(M.CreateBox('bed-head', { width: 10, height: 90, depth: 116 }, s), this.m.darkWood, bed.x - 108, 45, bed.y, 'bed');
        this.npcAt = [this.at(3, 1, 0, -10), this.at(2, 2, 90, -60)];
    }

    buildDescent() {
        const M = BABYLON.MeshBuilder, s = this.scene;
        // the broken cellar: a dark pit with steps going down, a lantern and a rope
        const p = this.at(3, 1, 0, 60);
        this.put(M.CreateGround('pit', { width: 260, height: 220 }, s), this.m.pit, p.x, 2, p.y, 'descend');
        for (let k = 0; k < 5; k++) this.put(M.CreateBox('step', { width: 200, height: 18, depth: 36 }, s), this.m.stone, p.x, -8 - k * 26, p.y + 80 - k * 34, 'descend');
        for (const [dx, dz, w, d] of [[0, -118, 290, 18], [0, 118, 290, 18], [-140, 0, 18, 236], [140, 0, 18, 236]]) this.put(M.CreateBox('rim', { width: w, height: 22, depth: d }, s), this.m.stone, p.x + dx, 11, p.y + dz);
        const l = this.at(2, 2, 0, 0);
        this.put(M.CreateCylinder('post', { height: 160, diameter: 10, tessellation: 8 }, s), this.m.darkWood, l.x, 80, l.y);
        this.put(M.CreateBox('lantern', { width: 20, height: 26, depth: 20 }, s), this.m.glow, l.x, 170, l.y);
        // the fissure's edge to the east: a dark gap
        const e = this.at(5, 2, 120, 0);
        this.put(M.CreateGround('fissure', { width: 220, height: 1200 }, s), this.m.pit, e.x, 3, e.y);
    }

    // PT 2026-11-20 Орса's guardhouse: a rack of spears by the wall, a table with a map of the descent
    // and a lamp on it, a bench; she stands by the rack facing the door.
    buildWatch() {
        const M = BABYLON.MeshBuilder, s = this.scene;
        const r = this.at(1, 1, -30, -120);
        this.put(M.CreateBox('rack', { width: 30, height: 12, depth: 220 }, s), this.m.darkWood, r.x, 120, r.y + 80);
        for (let k = 0; k < 5; k++) this.put(M.CreateCylinder('spear', { height: 230, diameter: 5, tessellation: 6 }, s), this.m.wood, r.x + 6, 115, r.y + k * 44);
        const t = this.at(3, 2, 0, 0);
        this.put(M.CreateBox('table', { width: 200, height: 8, depth: 110 }, s), this.m.wood, t.x, 80, t.y);
        for (const [dx, dz] of [[-88, -45], [88, -45], [-88, 45], [88, 45]]) this.put(M.CreateBox('table-leg', { width: 8, height: 78, depth: 8 }, s), this.m.darkWood, t.x + dx, 39, t.y + dz);
        this.put(M.CreateBox('map', { width: 120, height: 1, depth: 80 }, s), this.m.cloth, t.x - 20, 85, t.y);
        this.put(M.CreateBox('lamp', { width: 16, height: 22, depth: 16 }, s), this.m.glow, t.x + 70, 96, t.y - 30);
        const b = this.at(5, 3, 0, 40);
        this.put(M.CreateBox('bench', { width: 60, height: 40, depth: 200 }, s), this.m.wood, b.x, 20, b.y - 60);
        this.npcAt = this.at(2, 1, 40, 40);
    }

    // M24: the Western gate under the cemetery hill — the arch in the town wall, its leaves open on
    // the fog of the West road (a click — the road), Ульрих by his journal.
    buildGate() {
        const M = BABYLON.MeshBuilder, s = this.scene, c = this.dungeon.c.cell;
        const g = this.at(3, 1, 0, -c / 2 + 30);
        for (const dx of [-170, 170]) this.put(M.CreateBox('gate-post', { width: 70, height: 300, depth: 80 }, s), this.m.stone, g.x + dx, 150, g.y);
        this.put(M.CreateBox('gate-lintel', { width: 410, height: 60, depth: 80 }, s), this.m.stone, g.x, 300, g.y);
        // the open leaves, swung inward; between them, the white of the fog — the road
        for (const side of [-1, 1]) {
            const leaf = this.put(M.CreateBox('gate-leaf', { width: 130, height: 250, depth: 12 }, s), this.m.wood, g.x + side * 190, 125, g.y + 75, 'road');
            leaf.rotation.y = side * 1.2;
        }
        const fog = new BABYLON.StandardMaterial('gate-fog', s);
        fog.disableLighting = true;
        fog.emissiveColor = World3D.hexColor3(0xb9c0c4);
        fog.fogEnabled = false;
        this.put(M.CreatePlane('gate-fogwall', { width: 280, height: 270 }, s), fog, g.x, 135, g.y - 10, 'road').rotation.y = Math.PI;
        // Ульрих's journal on a barrel by the post
        const b = this.at(4, 1, 30, 40);
        this.put(M.CreateCylinder('barrel', { height: 90, diameter: 60, tessellation: 14 }, s), this.m.wood, b.x, 45, b.y);
        this.put(M.CreateBox('journal', { width: 34, height: 6, depth: 26 }, s), this.m.cloth, b.x, 93, b.y);
        this.npcAt = this.at(2, 1, 40, 60);
    }

    // --- 2026-11-25 the rest of the author's map ----------------------------------------------------

    // A lantern on a post.
    lantern(x, z) {
        const M = BABYLON.MeshBuilder, s = this.scene;
        this.put(M.CreateCylinder('post', { height: 170, diameter: 10, tessellation: 8 }, s), this.m.darkWood, x, 85, z);
        this.put(M.CreateBox('lantern', { width: 20, height: 26, depth: 20 }, s), this.m.glow, x, 178, z);
    }

    // A table, its board h over the floor.
    table(x, z, w, d, h) {
        const M = BABYLON.MeshBuilder, s = this.scene;
        this.put(M.CreateBox('table', { width: w, height: 8, depth: d }, s), this.m.wood, x, h - 4, z);
        for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) this.put(M.CreateBox('table-leg', { width: 8, height: h - 8, depth: 8 }, s), this.m.darkWood, x + a * (w / 2 - 10), (h - 8) / 2, z + b * (d / 2 - 10));
    }

    // A house front: a stone floor, timber and plaster over it, a roof, lit windows; act — its door.
    house(x, z, w, h, o) {
        const M = BABYLON.MeshBuilder, s = this.scene, q = o || {}, d = 220;
        this.put(M.CreateBox('house', { width: w, height: h, depth: d }, s), q.stone ? this.m.stone : this.m.plaster, x, h / 2, z);
        if (!q.stone) {
            this.put(M.CreateBox('house-base', { width: w + 10, height: 90, depth: d + 10 }, s), this.m.grave, x, 45, z);
            for (let k = 0; k <= 4; k++) this.put(M.CreateBox('beam', { width: 16, height: h - 90, depth: 8 }, s), this.m.darkWood, x - w / 2 + 8 + k * (w - 16) / 4, 90 + (h - 90) / 2, z + d / 2 + 4);
            for (const y of [94, h * 0.62, h - 8]) this.put(M.CreateBox('beam', { width: w, height: 16, depth: 8 }, s), this.m.darkWood, x, y, z + d / 2 + 5);
        }
        const roof = this.put(M.CreateCylinder('roof', { height: w + 50, diameter: d * 1.6, tessellation: 3 }, s), this.m.roof, x, h + d * 0.36, z);
        roof.rotation.z = Math.PI / 2;
        for (const dx of q.windows || []) this.put(M.CreateBox('window', { width: 44, height: 56, depth: 6 }, s), q.dark ? this.m.pit : this.m.glow, x + dx, h * 0.8, z + d / 2 + 6);
        if (q.act) this.door(x + (q.doorX || 0), z + d / 2 + 18, q.act, q.doorW || 110, q.doorH || 200);
        else if (q.open) this.put(M.CreateBox('doorway', { width: 100, height: 190, depth: 8 }, s), this.m.pit, x + (q.doorX || 0), 95, z + d / 2 + 8);
    }

    // The rift: a dark drop with pale fog over it, rows of stone posts and chains on its edge.
    rift(x, z, w, d) {
        const M = BABYLON.MeshBuilder, s = this.scene;
        this.put(M.CreateGround('rift', { width: w, height: d }, s), this.m.pit, x, 3, z);
        if (!this.m.mist) {
            this.m.mist = new BABYLON.StandardMaterial('town-mist', s);
            this.m.mist.disableLighting = true;
            this.m.mist.emissiveColor = World3D.hexColor3(0x5c5a70);
            this.m.mist.alpha = 0.28;
        }
        for (const k of [0.3, 0.6]) this.put(M.CreateGround('rift-mist', { width: w * 0.96, height: d * k }, s), this.m.mist, x, 6 + k * 20, z);
    }

    fence(x0, z0, x1, z1) {
        const M = BABYLON.MeshBuilder, s = this.scene, len = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(len / 130));
        for (let k = 0; k <= n; k++) this.put(M.CreateBox('fence-post', { width: 26, height: 90, depth: 26 }, s), this.m.grave, x0 + (x1 - x0) * k / n, 45, z0 + (z1 - z0) * k / n);
        const r = this.put(M.CreateBox('fence-rail', { width: len, height: 10, depth: 8 }, s), this.m.iron, (x0 + x1) / 2, 62, (z0 + z1) / 2);
        r.rotation.y = -Math.atan2(z1 - z0, x1 - x0);
    }

    // A wagon; cage — with bars, its door thrown open.
    wagon(x, z, cage, act) {
        const M = BABYLON.MeshBuilder, s = this.scene;
        this.put(M.CreateBox('wagon', { width: 260, height: 24, depth: 130 }, s), this.m.wood, x, 66, z, act);
        for (const [dx, dz] of [[-90, -70], [90, -70], [-90, 70], [90, 70]]) this.put(M.CreateCylinder('wheel', { height: 10, diameter: 84, tessellation: 16 }, s), this.m.darkWood, x + dx, 42, z + dz).rotation.x = Math.PI / 2;
        if (!cage) return;
        this.put(M.CreateBox('cage-top', { width: 250, height: 10, depth: 124 }, s), this.m.iron, x, 218, z);
        for (const dz of [-58, 58]) for (let k = 0; k <= 8; k++) this.put(M.CreateBox('bar', { width: 6, height: 140, depth: 6 }, s), this.m.iron, x - 122 + k * 30.5, 148, z + dz);
        for (let k = 1; k < 4; k++) this.put(M.CreateBox('bar', { width: 6, height: 140, depth: 6 }, s), this.m.iron, x - 122, 148, z - 58 + k * 29);
        const door = this.put(M.CreateBox('cage-door', { width: 6, height: 130, depth: 100 }, s), this.m.iron, x + 168, 148, z + 70);
        door.rotation.y = 0.9;
    }

    // The square at the rift: the tavern on the left, the trade house ahead, the forge on the right at
    // the very edge, the well between them; two dull ones by the stalls.
    buildSquare() {
        const M = BABYLON.MeshBuilder, s = this.scene;
        const t = this.at(2, 1, 0, 0);
        this.house(t.x, t.y, 520, 360, { windows: [-190, -60, 190], act: 'door:tavern', doorX: 60 });
        this.put(M.CreateBox('awning', { width: 520, height: 10, depth: 150 }, s), this.m.awning, t.x, 232, t.y + 190).rotation.x = 0.3;
        const h = this.at(4, 1, 0, -60);
        this.house(h.x, h.y, 340, 520, { stone: true, windows: [-100, 100], act: 'door:trade', doorW: 150, doorH: 260 });
        for (const dx of [-130, 130]) this.put(M.CreateBox('banner', { width: 50, height: 170, depth: 4 }, s), this.m.awning, h.x + dx, 290, h.y + 116);
        // the edge and the rift along the east
        const r = this.at(7, 2, -250, 100);
        this.rift(r.x, r.y, 420, 1600);
        this.fence(r.x - 205, r.y - 560, r.x - 205, r.y + 360);
        const f = this.at(5, 1, 110, 80);
        this.house(f.x, f.y, 280, 250, { windows: [-90, 90], act: 'door:forge', doorW: 120 });
        this.put(M.CreateBox('chimney', { width: 70, height: 320, depth: 70 }, s), this.m.stone, f.x + 110, 280, f.y - 60);
        // the well
        const w = this.at(4, 2, 0, 120);
        this.put(M.CreateCylinder('well', { height: 80, diameter: 170, tessellation: 18 }, s), this.m.grave, w.x, 40, w.y);
        this.put(M.CreateCylinder('well-water', { height: 4, diameter: 130, tessellation: 18 }, s), this.m.pit, w.x, 81, w.y);
        for (const dx of [-70, 70]) this.put(M.CreateBox('well-post', { width: 12, height: 150, depth: 12 }, s), this.m.darkWood, w.x + dx, 145, w.y);
        const wr = this.put(M.CreateCylinder('well-roof', { height: 190, diameter: 110, tessellation: 3 }, s), this.m.roof, w.x, 230, w.y);
        wr.rotation.z = Math.PI / 2;
        // a stall
        const st = this.at(2, 3, -80, -120);
        this.table(st.x, st.y, 220, 90, 84);
        for (const dx of [-105, 105]) this.put(M.CreateBox('stall-post', { width: 10, height: 200, depth: 10 }, s), this.m.darkWood, st.x + dx, 100, st.y);
        this.put(M.CreateBox('stall-roof', { width: 260, height: 8, depth: 150 }, s), this.m.cloth, st.x, 206, st.y).rotation.x = 0.2;
        const l = this.at(5, 2, -60, 120);
        this.lantern(l.x, l.y);
        // the prologue: Радим loads his cart by the forge's door (the forge itself is shut till it ends)
        if (this.stage !== 'done') {
            const ca = this.at(5, 2, -140, -60);
            this.packedCart(ca.x, ca.y);
            this.npcAt = this.at(5, 2, 10, -10);
        }
        this.crowd = [[2, 3, 120, -70, 2.4], [5, 2, 100, 40, 1.2]].filter((c, k) => k === 0 || this.stage === 'done').map(([i, j, dx, dy, a]) => { const p = this.at(i, j, dx, dy); return new NpcFigure(this.dungeon.view, 'dull', p.x, p.y, a); });
    }

    // The street along the rift: thrown-open houses on the left, the steps up to the bridge ahead, the
    // steps down to the Пролом on the right, the drop behind the wall.
    buildStreet() {
        const M = BABYLON.MeshBuilder, s = this.scene;
        for (const [j, wd] of [[1, 300], [3, 260]]) { const p = this.at(1, j, 20, j === 1 ? 40 : -120); this.house(p.x, p.y, wd, 300, { windows: [-80, 80], dark: true, open: true, doorX: 20 }); }
        const u = this.at(3, 1, 0, 90);
        for (let k = 0; k < 8; k++) this.put(M.CreateBox('step', { width: 260, height: 26, depth: 52 }, s), this.m.grave, u.x, 13 + k * 26, u.y - k * 46, 'door:belfry');
        for (const dx of [-150, 150]) this.put(M.CreateBox('stair-wall', { width: 30, height: 280, depth: 420 }, s), this.m.stone, u.x + dx, 100, u.y - 170);
        const r = this.at(5, 2, 90, 100);
        this.rift(r.x, r.y, 520, 1700);
        this.fence(r.x - 250, r.y - 560, r.x - 250, r.y - 60);
        const d = this.at(4, 3, 60, -130);
        for (let k = 0; k < 5; k++) this.put(M.CreateBox('step-down', { width: 46, height: 18, depth: 220 }, s), this.m.grave, d.x - 60 + k * 44, 70 - k * 14, d.y, 'door:descent');
        this.put(M.CreateBox('sign', { width: 120, height: 40, depth: 8 }, s), this.m.wood, d.x, 170, d.y - 120, 'door:descent');
        this.put(M.CreateBox('sign-post', { width: 12, height: 190, depth: 12 }, s), this.m.darkWood, d.x, 95, d.y - 128);
        const l = this.at(2, 3, 70, -170);
        this.lantern(l.x, l.y);
    }

    // The ledge: the stump of the belfry with its bell, broken arches of the bridge, the rift all round.
    buildBelfry() {
        const M = BABYLON.MeshBuilder, s = this.scene;
        const b = this.at(3, 1, 0, 40);
        for (const side of [-1, 1]) {
            const r = this.at(3, 2, side * 620, 0);
            this.rift(r.x, r.y, 640, 1900);
            this.fence(r.x - side * 320, r.y - 100, r.x - side * 320, r.y + 560);
        }
        for (const dx of [-170, 170]) {
            this.put(M.CreateBox('pier', { width: 90, height: 620, depth: 120 }, s), this.m.stone, b.x + dx, 310, b.y);
            this.put(M.CreateCylinder('pinnacle', { height: 150, diameterTop: 0, diameterBottom: 90, tessellation: 4 }, s), this.m.stone, b.x + dx, 690 - (dx > 0 ? 40 : 0), b.y);
        }
        // a pointed arch over the bell
        for (const side of [-1, 1]) {
            const a = this.put(M.CreateBox('arch', { width: 60, height: 260, depth: 110 }, s), this.m.stone, b.x + side * 76, 560, b.y);
            a.rotation.z = side * 0.75;
        }
        this.put(M.CreateBox('bell-beam', { width: 300, height: 22, depth: 30 }, s), this.m.darkWood, b.x, 520, b.y);
        this.put(M.CreateCylinder('bell', { height: 120, diameterTop: 60, diameterBottom: 150, tessellation: 18 }, s), this.m.bell, b.x, 430, b.y, 'bell');
        this.put(M.CreateSphere('bell-crown', { diameter: 62, segments: 10 }, s), this.m.bell, b.x, 488, b.y, 'bell');
        this.put(M.CreateSphere('bell-tongue', { diameter: 30, segments: 8 }, s), this.m.iron, b.x, 362, b.y, 'bell');
        // the rubble of the church, the end of the bridge
        const r = TownMap.rng(17);
        for (let k = 0; k < 16; k++) {
            const p = this.at(3, 2, (r() - 0.5) * 520, (r() - 0.4) * 460);
            if (Math.abs(p.x - b.x) < 110 && p.y > b.y + 60) continue;
            const q = 24 + r() * 50, m = this.put(M.CreateBox('rubble', { width: q * 1.4, height: q, depth: q }, s), this.m.grave, p.x, q * 0.35, p.y);
            m.rotation.set(r() * 0.5, r() * 3, r() * 0.5);
        }
        const l = this.at(2, 3, 60, -60);
        this.lantern(l.x, l.y);
    }

    buildTrade() {
        const M = BABYLON.MeshBuilder, s = this.scene;
        // the long counter, the scales, Тильда's desk with the book; shelves nearly bare
        const c = this.at(3, 1, 60, 90);
        this.put(M.CreateBox('counter', { width: 420, height: 100, depth: 70 }, s), this.m.wood, c.x, 50, c.y);
        this.put(M.CreateBox('book', { width: 60, height: 8, depth: 44 }, s), this.m.cloth, c.x + 20, 104, c.y);
        this.put(M.CreateCylinder('scale-post', { height: 60, diameter: 6, tessellation: 8 }, s), this.m.bell, c.x - 130, 130, c.y);
        this.put(M.CreateBox('scale-arm', { width: 80, height: 5, depth: 5 }, s), this.m.bell, c.x - 130, 158, c.y);
        for (const dx of [-38, 38]) this.put(M.CreateCylinder('scale-pan', { height: 4, diameter: 34, tessellation: 14 }, s), this.m.bell, c.x - 130 + dx, 128, c.y);
        for (const i of [1, 5]) for (const y of [70, 150, 230]) { const p = this.at(i, 1, 0, -170); this.put(M.CreateBox('shelf', { width: 340, height: 8, depth: 50 }, s), this.m.darkWood, p.x, y, p.y); }
        const g = TownMap.rng(23);
        for (let k = 0; k < 14; k++) { const p = this.at(g() < 0.5 ? 1 : 5, 1, (g() - 0.5) * 300, -168), h = 18 + g() * 34, y = [74, 154, 234][Math.floor(g() * 3)]; this.put(M.CreateBox('ware', { width: 18 + g() * 24, height: h, depth: 26 }, s), g() < 0.4 ? this.m.cloth : this.m.iron, p.x, y + h / 2, p.y); }
        for (const [i, dx, dy, q] of [[1, 0, 60, 90], [1, 90, 120, 64], [5, 40, 40, 96]]) { const p = this.at(i, 2, dx, dy); this.put(M.CreateBox('crate', { width: q, height: q, depth: q }, s), this.m.wood, p.x, q / 2, p.y).rotation.y = q; }
        for (const dx of [-150, 150]) { const p = this.at(3, 1, dx, -190); this.put(M.CreateBox('banner', { width: 80, height: 220, depth: 4 }, s), this.m.awning, p.x, 300, p.y); }
        this.npcAt = [this.at(2, 2, 70, -90), this.at(3, 1, 120, 20)];
    }

    buildHall() {
        const M = BABYLON.MeshBuilder, s = this.scene;
        // the council's table on a dais, empty chairs in rows, the stopped clock over it all
        const d = this.at(3, 1, 0, -40);
        this.put(M.CreateBox('dais', { width: 900, height: 20, depth: 280 }, s), this.m.wood, d.x, 10, d.y);
        this.table(d.x + 20, d.y + 70, 340, 90, 88);
        this.put(M.CreateCylinder('clock', { height: 16, diameter: 150, tessellation: 24 }, s), this.m.cloth, d.x, 370, d.y - 140).rotation.x = Math.PI / 2;
        for (const [a, len] of [[0.02, 56], [-1.5, 40]]) { const h = this.put(M.CreateBox('clock-hand', { width: 5, height: len, depth: 3 }, s), this.m.iron, d.x + Math.sin(a) * len / 2, 370 + Math.cos(a) * len / 2, d.y - 130); h.rotation.z = -a; }
        for (let row = 0; row < 2; row++) for (let k = 0; k < 6; k++) {
            if (k === 2 || k === 3) continue;
            const p = this.at(3, 2, -375 + k * 150, 20 + row * 140);
            this.put(M.CreateBox('chair', { width: 54, height: 8, depth: 54 }, s), this.m.wood, p.x, 46, p.y);
            this.put(M.CreateBox('chair-back', { width: 54, height: 70, depth: 6 }, s), this.m.darkWood, p.x, 84, p.y + 25);
            for (const [a, b] of [[-22, -22], [22, -22], [-22, 22], [22, 22]]) this.put(M.CreateBox('chair-leg', { width: 6, height: 44, depth: 6 }, s), this.m.darkWood, p.x + a, 22, p.y + b);
        }
        for (const dx of [-380, 380]) this.put(M.CreateBox('banner', { width: 100, height: 260, depth: 4 }, s), this.m.awning, d.x + dx, 310, d.y - 150);
        this.npcAt = this.at(3, 2, -40, -80);
    }

    buildVeda() {
        const M = BABYLON.MeshBuilder, s = this.scene;
        const t = this.at(4, 1, 20, 60);
        this.table(t.x, t.y, 260, 100, 88);
        const hues = [0x7a4a9a, 0x4a8a6a, 0xb07a3a, 0x8a3a44, 0x3a6a94], g = TownMap.rng(31);
        const glass = hues.map((hex, k) => { const m = new BABYLON.StandardMaterial('town-glass' + k, s); m.diffuseColor = World3D.hexColor3(hex); m.emissiveColor = World3D.hexColor3(hex).scale(0.35); m.specularColor = new BABYLON.Color3(0.5, 0.5, 0.5); m.maxSimultaneousLights = 6; return m; });
        const flask = (x, y, z, k, q) => { this.put(M.CreateSphere('flask', { diameter: 24 * q, segments: 8 }, s), glass[k % 5], x, y + 12 * q, z); this.put(M.CreateCylinder('flask-neck', { height: 20 * q, diameter: 8 * q, tessellation: 8 }, s), glass[k % 5], x, y + 30 * q, z); };
        for (let k = 0; k < 5; k++) flask(t.x - 110 + k * 36, 88, t.y - 20 + (k % 2) * 34, k, 0.8 + g() * 0.5);
        // shelves of jars along the back wall, the window
        for (const y of [110, 180, 250]) for (const i of [1, 2]) {
            const p = this.at(i, 1, 60, -172);
            this.put(M.CreateBox('shelf', { width: 330, height: 8, depth: 44 }, s), this.m.darkWood, p.x, y, p.y);
            for (let k = 0; k < 6; k++) if (g() < 0.8) flask(p.x - 135 + k * 54, y + 4, p.y, Math.floor(g() * 5), 0.8 + g() * 0.5);
        }
        const w = this.at(4, 1, 60, -196);
        this.put(M.CreateBox('window', { width: 170, height: 130, depth: 6 }, s), this.m.glow, w.x, 190, w.y);
        for (const dx of [-58, 0, 58]) this.put(M.CreateBox('window-bar', { width: 8, height: 136, depth: 10 }, s), this.m.darkWood, w.x + dx, 190, w.y + 2);
        // bundles of herbs under the beam
        const b = this.at(3, 2, 0, -120);
        this.put(M.CreateBox('herb-beam', { width: 1100, height: 18, depth: 18 }, s), this.m.darkWood, b.x, 300, b.y);
        for (let k = 0; k < 13; k++) this.put(M.CreateCylinder('herbs', { height: 50 + g() * 30, diameterTop: 8, diameterBottom: 34, tessellation: 8 }, s), k % 3 ? this.m.herb : this.m.lavender, b.x - 500 + k * 83, 262, b.y);
        const ch = this.at(1, 2, 0, 0);
        this.put(M.CreateCylinder('still', { height: 110, diameter: 100, tessellation: 16 }, s), this.m.bell, ch.x, 55, ch.y);
        this.put(M.CreateCylinder('still-cap', { height: 60, diameterTop: 14, diameterBottom: 96, tessellation: 16 }, s), this.m.bell, ch.x, 140, ch.y);
        this.npcAt = this.at(3, 1, 0, 100);
    }

    buildChapel() {
        const M = BABYLON.MeshBuilder, s = this.scene;
        // the altar of the gravediggers between two candles, skulls on shelves, names in chalk
        const a = this.at(3, 1, 0, -120);
        this.put(M.CreateBox('altar', { width: 420, height: 90, depth: 80 }, s), this.m.grave, a.x, 45, a.y);
        this.put(M.CreateBox('shovel-haft', { width: 10, height: 230, depth: 10 }, s), this.m.darkWood, a.x, 270, a.y - 60);
        this.put(M.CreateBox('shovel-blade', { width: 60, height: 76, depth: 6 }, s), this.m.iron, a.x, 400, a.y - 60);
        const g = TownMap.rng(41);
        const bone = new BABYLON.StandardMaterial('town-bone', s);
        bone.diffuseColor = World3D.hexColor3(0xb8ab90);
        bone.specularColor = new BABYLON.Color3(0.04, 0.04, 0.04);
        bone.maxSimultaneousLights = 6;
        for (const i of [1, 5]) for (const y of [90, 160, 230, 300]) {
            const p = this.at(i, 1, 0, -170);
            this.put(M.CreateBox('shelf', { width: 370, height: 8, depth: 50 }, s), this.m.darkWood, p.x, y, p.y);
            for (let k = 0; k < 8; k++) {
                if (g() < 0.15) continue;
                const x = p.x - 160 + k * 46, sk = this.put(M.CreateSphere('skull', { diameter: 28, segments: 8 }, s), bone, x, y + 18, p.y + 4);
                sk.scaling.set(0.85, 1, 1);
                for (const dx of [-5, 5]) this.put(M.CreateBox('skull-eye', { width: 6, height: 7, depth: 4 }, s), this.m.pit, x + dx, y + 18, p.y + 17);
                this.put(M.CreateBox('chalk', { width: 26, height: 4, depth: 2 }, s), this.m.cloth, x, y, p.y + 27);
            }
        }
        // the list of names on a board, benches
        const l = this.at(5, 2, 180, 0);
        this.put(M.CreateBox('board', { width: 8, height: 200, depth: 260 }, s), this.m.darkWood, l.x, 180, l.y);
        for (let k = 0; k < 9; k++) this.put(M.CreateBox('chalk', { width: 4, height: 5, depth: 120 + g() * 90 }, s), this.m.cloth, l.x - 5, 265 - k * 20, l.y);
        for (const [i, dx] of [[2, -60], [4, 60]]) { const p = this.at(i, 2, dx, 40); this.put(M.CreateBox('bench', { width: 260, height: 44, depth: 50 }, s), this.m.wood, p.x, 22, p.y); }
        this.npcAt = this.at(3, 1, 30, 90);
    }

    buildNorthgate() {
        const M = BABYLON.MeshBuilder, s = this.scene, c = this.dungeon.c.cell;
        const g = this.at(3, 1, 0, -c / 2 + 40);
        for (const dx of [-250, 250]) {
            this.put(M.CreateBox('tower', { width: 180, height: 560, depth: 180 }, s), this.m.stone, g.x + dx, 280, g.y);
            this.put(M.CreateCylinder('tower-roof', { height: 170, diameterTop: 0, diameterBottom: 270, tessellation: 4 }, s), this.m.roof, g.x + dx, 640, g.y).rotation.y = Math.PI / 4;
            this.put(M.CreateBox('banner', { width: 70, height: 200, depth: 4 }, s), this.m.awning, g.x + dx, 300, g.y + 94);
        }
        this.put(M.CreateBox('gate-lintel', { width: 340, height: 90, depth: 100 }, s), this.m.stone, g.x, 380, g.y);
        this.put(M.CreateBox('gate-dark', { width: 330, height: 340, depth: 6 }, s), this.m.pit, g.x, 170, g.y - 20);
        for (let k = 0; k < 7; k++) this.put(M.CreateBox('portcullis', { width: 10, height: 150, depth: 10 }, s), this.m.iron, g.x - 140 + k * 47, 270, g.y + 10);
        for (const y of [230, 290]) this.put(M.CreateBox('portcullis', { width: 330, height: 10, depth: 8 }, s), this.m.iron, g.x, y, g.y + 10);
        // carts shoved into the opening
        this.wagon(g.x - 60, g.y + 90, false);
        const cart = this.put(M.CreateBox('cart-turned', { width: 240, height: 130, depth: 30 }, s), this.m.wood, g.x + 60, 110, g.y + 130);
        cart.rotation.z = 0.25;
        for (const [dx, q] of [[-150, 70], [160, 80], [110, 56]]) this.put(M.CreateBox('crate', { width: q, height: q, depth: q }, s), this.m.wood, g.x + dx, q / 2, g.y + 190).rotation.y = q;
        // the dice on a barrel between the two
        const b = this.at(3, 2, 0, -60);
        this.put(M.CreateCylinder('barrel', { height: 84, diameter: 66, tessellation: 14 }, s), this.m.wood, b.x, 42, b.y);
        for (const dx of [-8, 10]) this.put(M.CreateBox('die', { width: 8, height: 8, depth: 8 }, s), this.m.cloth, b.x + dx, 88, b.y + dx).rotation.y = dx;
        const l = this.at(5, 1, -60, 120);
        this.lantern(l.x, l.y);
        this.npcAt = [this.at(3, 2, -110, -90), this.at(3, 2, 110, -90)];
    }

    buildYard() {
        const M = BABYLON.MeshBuilder, s = this.scene;
        // the last convoy in the middle, empty cages round it, the stable with no horses, the inn boarded up
        const w = this.at(5, 2, 20, -40);
        this.wagon(w.x, w.y, true);
        for (const [i, j, dx, dy] of [[2, 1, 0, 80], [7, 2, 0, 60]]) { const p = this.at(i, j, dx, dy); this.wagon(p.x, p.y, true); }
        const h = this.at(4, 1, 0, -60);
        this.house(h.x, h.y, 420, 320, { windows: [-140, 140], dark: true, open: true });
        for (const k of [-1, 0, 1]) this.put(M.CreateBox('plank', { width: 150, height: 18, depth: 6 }, s), this.m.wood, h.x, 100 + k * 52, h.y + 124).rotation.z = k * 0.12;
        const st = this.at(7, 1, 0, 0);
        this.put(M.CreateBox('stable-roof', { width: 420, height: 16, depth: 300 }, s), this.m.roof, st.x, 230, st.y).rotation.x = 0.15;
        for (const dx of [-190, 0, 190]) this.put(M.CreateBox('stable-post', { width: 16, height: 220, depth: 16 }, s), this.m.darkWood, st.x + dx, 110, st.y + 130);
        // the fire in a pan, the found things on a blanket
        const f = this.at(3, 3, -40, -160);
        this.put(M.CreateCylinder('pan', { height: 40, diameterTop: 90, diameterBottom: 60, tessellation: 14 }, s), this.m.iron, f.x, 20, f.y);
        this.put(M.CreateCylinder('pan-coals', { height: 8, diameter: 74, tessellation: 14 }, s), this.fireMat, f.x, 40, f.y);
        this.flames = Flipbook3D.fire(s, { x: f.x, y: 40, z: f.y, height: 110, spread: 1.2 });
        const b = this.at(2, 2, 60, 100);
        this.put(M.CreateBox('blanket', { width: 200, height: 3, depth: 130 }, s), this.m.cloth, b.x, 2, b.y);
        const g = TownMap.rng(53);
        for (let k = 0; k < 9; k++) this.put(M.CreateBox('find', { width: 10 + g() * 26, height: 8 + g() * 16, depth: 10 + g() * 20 }, s), k % 2 ? this.m.iron : this.m.bell, b.x - 80 + (k % 5) * 40, 10, b.y - 30 + Math.floor(k / 5) * 56);
        this.npcAt = this.at(4, 2, -90, 90);
    }

    // --- Talks -----------------------------------------------------------------------------------

    // The knot of the talk with a person of the room, by the prologue's stage (M24).
    talkId(who) {
        const p = this.profile, st = this.stage;
        if (who === 'zhdan') {
            if (st === 'slab') return 'zhdan_slab';
            if (st === 'back') return 'zhdan_back';
            if (st === 'road' || st === 'night' || st === 'morning') return 'zhdan_wait';
            return p.met.zhdan ? 'zhdan' : 'zhdan_first';
        }
        if (who === 'karma') return st === 'road' ? 'karma_day' : st === 'night' ? 'karma_night' : st === 'morning' ? 'karma_morning' : 'karma';
        if (who === 'radim') return p.forgeLit ? 'radim_lit' : 'radim';
        return who;
    }

    talkTo(person) {
        const who = person || this.people[0];
        if (!who) return;
        const id = this.talkId(who);
        // the talks (Ink, #73) load when the game starts; a click before that waits for them
        if (!Talk.story) { Talk.load().then(() => { if (!this.dead && Talk.story && !this.talk.open) this.talkTo(who); }); return; }
        this.showChrome(false);
        GameLog.event('разговор: ' + id);
        this.talk.start(id);
    }

    talkEnded() {
        if (this.dead) return;
        this.profile.ink = Talk.stateJson();     // what was said goes into the save with the profile
        this.showChrome(true);
        this.refresh();
        const f = this.after;
        this.after = null;
        if (f) f();
    }

    // 2026-11-26 the merchants' words and prices for the talk (Trade.js).
    tradeWord(k) {
        const p = this.profile, P = Trade.params(), o = Trade.offerWords(p), x = Trade.insureTarget(p);
        return k === 'barterGive' ? o.give : k === 'barterGet' ? o.get : k === 'rumorPrice' ? P.rumor : k === 'mapPrice' ? P.map
            : k === 'insureWhat' ? (x ? Inventory.name(x.id) : '') : k === 'insurePrice' ? (x ? Trade.canInsure(p).price : 0)
                // 2026-11-26 (list 43) the Seal's orders of this Moon, as the answers' words
                : k.startsWith('order:') ? this.orderWord(Number(k.slice(6)))
                    // 2026-11-28 Радим's work: what he would sharpen or fit, and the price
                    : k === 'honeWhat' ? Goods.names(Goods.toHone(p)) : k === 'honePrice' ? Goods.honePrice(p)
                        : k === 'fitWhat' ? Goods.names(Goods.toFit(p).map(z => Inventory.armorOf(p)[z])) : k === 'fitPrice' ? Goods.fitPrice(p) : '';
    }

    orderWord(k) {
        const o = Quests.offers(this.profile)[k];
        return o ? o.text + ' (плата ' + o.pay + ')' : '';
    }

    // An answer may show only when it can be done.
    when(c) {
        const p = this.profile;
        if (c === 'canRepay') return Sortie.canRepay(p, Math.min(10, p.debt, Sortie.wallet(p))).ok;
        if (c === 'canForge') return Sortie.canBuildForge(p).ok;
        if (c === 'canBed') return Sortie.canSleep(p).ok;
        if (c === 'fed') return (p.fed || 0) > 0;
        if (c === 'canEat') return Sortie.canEat(p).ok;
        // 2026-11-28 (decision 128) Карма's dish and drink (Goods.js); 'meal:any' — some of them can be had now
        if (c === 'mealFull') return Goods.mealFull(p);
        if (c === 'meal:any') return Object.keys(Goods.MEALS).some(id => Goods.canMeal(p, id).ok);
        if (c === 'meal:dish' || c === 'meal:drink') return Object.keys(Goods.MEALS).some(id => Goods.MEALS[id].kind === c.slice(5) && Goods.canMeal(p, id).ok);
        if (c.startsWith('meal:')) return Goods.canMeal(p, c.slice(5)).ok;
        if (c === 'canHone') return Goods.canHone(p).ok;
        if (c === 'canFit') return Goods.canFit(p).ok;
        if (c === 'hurt') return Sortie.hurtZones(p).length > 0;
        if (c === 'canMend') return Sortie.canMend(p).ok;
        // 2026-11-26 the merchants (Trade.js, list 39-41)
        if (c === 'canBarter') return Trade.canBarter(p).ok;
        if (c === 'barterDone') return p.barter === p.moon;
        if (c === 'canRumor') return Trade.canRumor(p).ok && !!Trade.rumorTarget(p, this.game.sortieLevel(Trade.tier(p)));
        if (c === 'canMap') return Trade.canMap(p).ok;
        if (c === 'canInsure') return Trade.canInsure(p).ok;
        if (c === 'inDebt') return p.debt > 0;
        // 2026-11-26 (list 42, 43) the merchants' chains, the Seal's orders
        if (c.startsWith('chain:')) { const [, ch, what] = c.split(':'); return Quests.is(p, ch, what); }
        if (c.startsWith('order:')) return !!Quests.offers(p)[Number(c.slice(6))];
        if (c === 'lastNight') return p.debt > 0 && (p.cycle || 0) >= Sortie.params().sealCycle - 1;
        if (c.startsWith('new:')) return !p.took[c.slice(4)];          // a task not taken yet
        if (c.startsWith('stage:')) return this.stage === c.slice(6);   // M24: the prologue's stage
        if (c === 'roadTried') return !!p.roadTried;
        if (c.startsWith('flag:')) return !!(p.story && p.story[c.slice(5)]);     // #82 the Vault's story
        // PT 2026-11-20 Орса and the diary: an enemy met that she has not told about yet, four at a
        // time (the talk has five answer buttons; the fifth is the way out)
        if (c.startsWith('ask:')) return Diary.askable(p).slice(0, 4).includes(c.slice(4));
        if (c === 'metAny') return !!(Diary.of(p) && Object.keys(p.foesMet).length);
        return true;
    }

    // What a line or an answer does; returns what was given, in words (the talk shows it).
    deed(d) {
        const p = this.profile;
        if (d === 'zhdanGift') {
            const g = Sortie.zhdanGift(p);
            if (!g) return '';
            Sfx.play('equipWood');
            this.refresh();
            return [g.bag ? BRAWL_ITEMS[g.bag].name : '', g.bandages ? 'бинт ×' + g.bandages : ''].filter(Boolean).join(', ') + ' в мешке. Снаряжение (I): правая кнопка по вещи открывает, что с ней сделать: лопату взять в руку, бинт повесить на пояс';
        }
        if (d.startsWith('take:')) {
            const q = QUESTS.find(x => x.id === d.slice(5));
            if (!q || p.took[q.id]) return '';
            p.took[q.id] = true;
            Sfx.play('write');
            this.game.save('town');
            return 'задание «' + q.title + '» — в журнале (J)';
        }
        // 2026-11-26 (list 42) a link of a merchant's chain taken, handed in, its choice made
        if (d.startsWith('ctake:')) {
            const l = Quests.take(p, d.slice(6));
            if (!l) return '';
            Sfx.play('write');
            this.game.save('town');
            return 'в журнале (J): ' + l.text;
        }
        if (d.startsWith('cgive:') || d.startsWith('cpick:')) {
            const [, ch, pick] = d.split(':'), got = Quests.give(p, ch, pick);
            if (got == null) return '';
            Sfx.play('coins');
            this.game.save('town');
            this.refresh();
            return got || 'сдано';
        }
        // 2026-11-26 (list 43) the Seal's order of this Moon (-1: none)
        if (d.startsWith('order:')) {
            const o = Quests.takeOrder(p, Number(d.slice(6)));
            if (o) Sfx.play('write');
            return o ? 'заказ в журнале (J): ' + o.text : '';
        }
        if (d === 'karmaGift') {
            for (let k = 0; k < 2; k++) Inventory.add(p, 'bandage');
            this.refresh();
            return 'бинт ×2 — в мешке';
        }
        if (d.startsWith('flag:')) { p.story[d.slice(5)] = true; return ''; }
        // PT 2026-11-20 the diary: what Орса told, the hero's thought
        if (d.startsWith('learn:')) {
            const k = d.slice(6);
            if (!Diary.learn(p, k)) return '';
            Sfx.play('write');
            this.game.save('town');
            return 'записано в дневник: ' + DIARY_FOES[k].name + ' (N)';
        }
        if (d.startsWith('think:')) { const t = Diary.think(p, d.slice(6)); if (t) Sfx.play('write', { volume: 0.6 }); return t ? 'мысль в дневнике: ' + t + ' (N)' : ''; }
        if (d.startsWith('shop:')) { const id = d.slice(5); this.after = () => this.game.heroWin.openShop(id); return ''; }
        // M24 the prologue: a stage reached; the road (after the talk); the night and the morning
        if (d.startsWith('stage:')) { p.prologue = d.slice(6); this.refresh(); return ''; }
        if (d === 'road') { this.after = () => this.game.prologueRoad(); return ''; }
        if (d === 'bed') { this.after = () => this.bedNight(); return ''; }
        if (d === 'eat') {
            const r = Sortie.eat(p);
            if (!r.ok) return '';
            Sfx.play('coins');
            this.game.save('town');
            this.refresh();
            return 'сыт: +' + r.hp + ' HP сверх полного на следующий спуск';
        }
        if (d.startsWith('meal:')) {
            const r = Goods.takeMeal(p, d.slice(5));
            if (!r.ok) return '';
            Sfx.play('coins');
            this.game.save('town');
            this.refresh();
            return Goods.MEALS[d.slice(5)].name.toLowerCase() + ': ' + r.what + ' на следующий спуск, -' + r.price + ' серебра';
        }
        // 2026-11-28 Радим's work (Goods.js)
        if (d === 'hone') {
            const r = Goods.hone(p);
            if (!r.ok) return '';
            Sfx.play('forge');
            this.game.save('town');
            return 'наточено: ' + Goods.names(r.ids) + ', +' + Goods.workParams().honeHit + ' к попаданию до конца следующей вылазки, -' + r.price + ' серебра';
        }
        if (d === 'fit') {
            const r = Goods.fit(p);
            if (!r.ok) return '';
            Sfx.play('forge');
            this.game.save('town');
            return 'подогнано: ' + r.zones.length + ' шт., КД +' + Goods.workParams().fitAc + ' на их местах до конца следующей вылазки, -' + r.price + ' серебра';
        }
        if (d === 'barter') {
            const o = Trade.barter(p);
            if (!o) return '';
            Sfx.play('forge');
            this.game.save('town');
            return Inventory.name(o.get) + ' в мешке, ' + o.give.map(id => Inventory.name(id).toLowerCase()).join(' и ') + ' у Радима';
        }
        if (d === 'rumor') {
            const r = Trade.buyRumor(p, this.game.sortieLevel(Trade.tier(p)));
            if (!r) return '';
            Sfx.play('write');
            this.game.save('town');
            return 'на карте яруса ' + Klinch.roman(r.tier) + ' отмечен сундук, до новой Луны';
        }
        if (d === 'map') {
            const n = Trade.buyMap(p, Explore.build(this.game.sortieLevel(Trade.tier(p))));
            if (!n && !Trade.hasMap(p)) return '';
            Sfx.play('page');
            this.game.save('town');
            return 'карта яруса ' + Klinch.roman(Trade.tier(p)) + ' у вас, до новой Луны';
        }
        if (d === 'insure') {
            const r = Trade.insure(p);
            if (!r) return '';
            Sfx.play('write');
            this.game.save('town');
            return 'застраховано: ' + Inventory.name(r.id).toLowerCase() + ', −' + r.price + ' серебра';
        }
        if (d === 'mend') {
            const r = Sortie.mend(p);
            if (!r.ok) return '';
            Sfx.play('bandage');
            this.game.save('town');
            this.refresh();
            return 'раны зашиты (' + r.zones.map(z => Brawl.WOUNDS[z].short).join(', ') + '), −' + r.price + ' серебра';
        }
        if (d === 'sleep') { this.after = () => this.night(); return ''; }
        if (d === 'wake') { this.after = () => this.morning(); return ''; }
        if (d === 'repay') {
            const a = Sortie.repay(p, Math.min(10, p.debt, Sortie.wallet(p)));
            this.seal(a ? 'Погашено ' + a + '. Долг ' + p.debt + '.' : 'Нечем гасить.');
            this.refresh();
            return a ? 'долг −' + a : '';
        }
        if (d === 'forge') {
            if (!Sortie.buildForge(p)) { this.seal('Горн ждёт: ' + Sortie.canBuildForge(p).reason + '.'); return ''; }
            this.applyForge();
            this.hero.shake(4, 0.3);
            Sfx.play('forge');
            Sfx.play('fire');
            this.seal(HUB_LINES.sealForge);
            this.refresh();
            // #82 (C02) «Первый огонь»: the forge burns — painted, once the talk is over
            this.after = () => this.game.card('assets/art/11c-radim-forge-quench.jpg', 'Первый огонь', 'Горн Радима горит. В Кромке снова куют — и, может быть, останутся.', 5);
            return 'Железный меч — в мешке (наденьте: I)';
        }
        return '';
    }

    // A descent from Кромка: the first of a Moon, the Seal offers its orders first (2026-11-26, list 43); the
    // descent goes on when the talk is over, whatever was answered.
    goDown(tier) {
        if (!Quests.orderDue(this.profile) || !Talk.story) { this.game.descend(tier); return; }
        Quests.takeOrder(this.profile, -1);           // asked once a Moon, even if the talk is left by Esc
        this.showChrome(false);
        GameLog.event('разговор: seal_orders');
        this.after = () => this.game.descend(tier);
        this.talk.start('seal_orders');
    }

    // --- Clicks in the room ------------------------------------------------------------------------

    busy() {
        return this.dead || this.talk.open || this.mapOpen || this.game.heroWin.isOpen || !!this.game.afterReport || this.game.inMenu || this.game.cardOn;
    }

    bindPointer() {
        const canvas = this.scene.getEngine().getRenderingCanvas();
        if (!canvas) return;
        this.canvas = canvas;
        this.onMove = (e) => { if (!this.dead) { this.hoverAt(this.busy() ? null : this.pickAt(e.offsetX, e.offsetY)); this.game.worldTip(this.tipOf(this.hoverKey), e.offsetX, e.offsetY); } };
        this.onDown = (e) => {
            if (e.button !== 0 || this.busy()) return;
            const k = this.pickAt(e.offsetX, e.offsetY);
            if (k) this.act(k);
        };
        canvas.addEventListener('pointermove', this.onMove);
        canvas.addEventListener('pointerdown', this.onDown);
    }

    // What is clickable under the point: 'npc:…' or an act ('door:…', 'stash', 'descend'), or ''.
    pickAt(px, py) {
        const r = this.scene.pick(px, py, (m) => m.isPickable && m.isEnabled() && !!(m.metadata && (m.metadata.npc || m.metadata.act)));
        if (!r || !r.hit || !r.pickedMesh) return '';
        return r.pickedMesh.metadata.npc ? 'npc:' + r.pickedMesh.metadata.npc : r.pickedMesh.metadata.act;
    }

    hoverAt(k) {
        if (k === this.hoverKey) return;
        this.hoverKey = k || '';
        if (this.canvas) this.canvas.style.cursor = k ? 'pointer' : '';
        for (const n of this.npcs) n.glow(k === 'npc:' + n.id);
        for (const a in this.actMats) for (const m of this.actMats[a]) m.emissiveColor = a === k ? new BABYLON.Color3(0.25, 0.16, 0.07) : new BABYLON.Color3(0, 0, 0);
        const p = k && k.startsWith('npc:') ? TALK_PEOPLE[k.slice(4)] : null;
        this.text('hubHint', p ? p.name + ' — поговорить' : k === 'stash' ? 'Сундук — кладовая (K)' : k === 'descend' ? 'Спуститься в Хранилище'
            : k === 'road' ? 'Западная дорога — прочь из Кромки'
            : k === 'bed' ? 'Кровать: ночь за ' + Sortie.params().bedPrice + ' серебра'
            : k === 'bell' ? 'Колокол Поворота'
            : k && k.startsWith('door:') ? 'Пройти: ' + TOWN_PLACES[k.slice(5)].short : this.hintLine());
    }

    // Its name next to the cursor.
    tipOf(k) {
        const p = k && k.startsWith('npc:') ? TALK_PEOPLE[k.slice(4)] : null, price = Sortie.params().bedPrice;
        return !k ? null : k.startsWith('npc:') ? (p ? { name: p.name, sub: 'поговорить', color: '#f0c35e' } : null)
            : k === 'stash' ? { name: 'Кладовая', sub: 'вещи здесь не пропадают' } : k === 'descend' ? { name: 'Спуск в Хранилище', color: '#c98f7a' }
            : k === 'bell' ? { name: 'Колокол Поворота', sub: 'висит над разломом' }
            : k === 'road' ? { name: 'Западная дорога' } : k === 'bed' ? { name: 'Кровать', sub: 'ночь за ' + price + ' серебра' }
            : k.startsWith('door:') ? { name: TOWN_PLACES[k.slice(5)].name || TOWN_PLACES[k.slice(5)].short } : null;
    }

    act(k) {
        this.hoverAt('');
        this.game.worldTip(null);
        if (k.startsWith('npc:')) this.talkTo(k.slice(4));
        else if (k === 'stash') this.game.heroWin.openStash();
        else if (k === 'descend') this.goDown(1);
        else if (k === 'bed') this.askBed();
        else if (k === 'road') this.game.prologueRoad();
        else if (k === 'bell') this.text('hubHint', 'До верёвки не дотянуться. Колокол чуть качается сам.');
        else if (k.startsWith('door:')) {
            const why = this.shutWhy(k.slice(5));
            if (why) { this.text('hubHint', TOWN_PLACES[k.slice(5)].short + ': ' + why); return; }
            Sfx.play('doorSmall');
            this.game.toTown(k.slice(5));
        }
    }

    hintLine() {
        const p = this.people.length;
        const hp = Sortie.hpOf(this.profile), max = Sortie.params().heroHp;
        if (this.place === 'descent' && hp < max / 2) return 'Вы ранены: HP ' + hp + ' / ' + max + '. Снадобье (I) или кровать в таверне';
        // 2026-11-26 the wounds a heavy blow left: a bed does not close them (list 26)
        if (Sortie.hurtWords(this.profile) && (this.place === 'descent' || this.place === 'veda')) return 'Раны: ' + Sortie.hurtWords(this.profile) + '. Сами не заживут, шьёт Веда (' + Sortie.mendPrice(this.profile) + ' серебра)';
        // the prologue: of the square's doors only the tavern's opens (prologueShut)
        if (this.place === 'square' && this.stage !== 'done') return 'Радим грузит телегу у кузни. ' + (this.shutWhy('tavern') ? 'Пора к Западным воротам' : 'Из дверей открыта только таверна');
        if (this.info.hint) return this.info.hint;
        return p ? 'Щёлкните по человеку, чтобы поговорить. "Выйти в Кромку" открывает карту города' : this.place === 'crypt' ? 'Сундук — кладовая · дверь — на кладбище' : this.place === 'descent' ? 'Ступени — вниз, в Хранилище' : '';
    }

    // --- The plan of the town -------------------------------------------------------------------

    bindUI() {
        const on = (id, fn) => { const e = UI.get(id); if (e) e.onClick(() => { if (!this.dead) fn(); }); };
        on('hubMapBtn', () => { if (!this.busy()) this.openMap(); });
        on('hubAct', () => { if (this.busy()) return; const a = this.placeAct(); if (a) a.fn(); });
        for (let n = 2; n <= 5; n++) on('hubLift' + n, () => { if (!this.busy()) this.goDown(n); });
        on('tmClose', () => this.closeMap());
        this.onKey = (e) => {
            if (this.dead || e.repeat) return;
            if (e.code === 'KeyM' && !this.talk.open && !this.game.heroWin.isOpen && !this.game.inMenu) { e.preventDefault(); if (this.mapOpen) this.closeMap(); else this.openMap(); }
            else if (e.code === 'Escape' && this.mapOpen && !this.walk) { e.preventDefault(); this.closeMap(); }
        };
        window.addEventListener('keydown', this.onKey);
    }

    // The room's second way out by a button: the crypt ↔ the cemetery, the stairs down.
    placeAct() {
        if (this.place === 'crypt') return { label: 'Выйти на кладбище', fn: () => this.act('door:cemetery') };
        if (this.place === 'cemetery') return { label: 'Войти в склеп', fn: () => this.act('door:crypt') };
        if (this.place === 'descent') return { label: 'Спуститься в Хранилище · ярус I', fn: () => this.goDown(1) };
        if (this.place === 'tavern' && this.stage === 'done') return { label: 'Кровать на ночь: ' + Sortie.params().bedPrice + ' серебра', fn: () => this.askBed() };
        if (this.place === 'gate') return { label: 'Уйти по Западной дороге', fn: () => this.game.prologueRoad() };
        if (this.place === 'tavern' && this.stage === 'night') return { label: 'Остаться на ночь', fn: () => this.talkTo() };
        return null;
    }

    clearMade() {
        for (const id of this.made) UI.remove(id);
        this.made = [];
    }

    addCopy(tpl, id, patch) {
        const d = UI.def(tpl);
        if (!d) return null;
        const e = UI.add(Object.assign({}, d, { id, visible: 1 }, patch || {}));
        if (e) this.made.push(id);
        return e;
    }

    openMap() {
        this.mapOpen = true;
        Sfx.play('mapOpen');
        this.hoverAt('');
        this.show('tmDim', true);
        const img = UI.get('tmImg');
        if (img) img.setImage(TownMap.image());
        this.text('tmSub', 'Луна ' + Klinch.roman(this.profile.moon) + ', 41 житель. Вы здесь: ' + this.info.short);
        this.clearMade();
        const nd = UI.def('tmNode');
        for (const id of Object.keys(TOWN_PLACES)) {
            const p = TOWN_PLACES[id], here = id === this.place, why = this.shutWhy(id), shut = !!why;
            const w = Math.round(p.short.length * 7.1 + 16), k = this.mapK();
            const e = this.addCopy(shut ? 'tmNodeShut' : here ? 'tmNodeHere' : 'tmNode', 'tmN_' + id, { w, x: p.lx * k - w / 2, y: p.ly * k - nd.h / 2, text: p.short });
            if (e) e.onClick(() => { if (this.walk) return; if (shut) this.text('tmHint', p.name + ': ' + why); else this.travel(id); });
        }
        const pt = TOWN_PLACES[this.place], hd = UI.def('tmHero'), k = this.mapK();
        this.addCopy('tmHero', 'tmHeroNow', { x: pt.x * k - hd.w / 2, y: pt.y * k - hd.h / 2 });
        this.text('tmHint', 'Выберите место, герой пойдёт туда по улицам. Серые пока закрыты.');
    }

    // Px of the layout per px of the map picture.
    mapK() { return UI.def('tmImg').w / TOWN_MAP_SIZE.w; }

    // Why a place of the plan is shut now ('' if open): the prologue opens Кромка step by step
    // (QuestData prologueShut, the author's list of 29.11, item 7).
    shutWhy(id) {
        return prologueShut(this.profile, id);
    }

    closeMap() {
        if (this.walk) return;
        this.mapOpen = false;
        Sfx.play('mapClose');
        this.clearMade();
        this.show('tmDim', false);
    }

    // The hero's mark walks the drawn roads (its way shows as a dotted line), then the room opens.
    travel(id) {
        if (this.walk) return;
        if (id === this.place) { this.closeMap(); return; }
        const pts = TownRoads.route(this.place, id), len = TownRoads.lengthOf(pts), K = this.mapK(), sd = UI.def('tmStep');
        // a short way at a walk, a long one no longer than TOWN_WALK_MAX seconds
        const pace = typeof TOWN_WALK_SPEED !== 'undefined' ? TOWN_WALK_SPEED : 230, most = typeof TOWN_WALK_MAX !== 'undefined' ? TOWN_WALK_MAX : 4;
        this.walk = { id, pts, len, d: 0, speed: Math.max(pace, len / most), stepT: 0 };
        if (sd) for (let d = 18, n = 0; d < len - 8; d += 18, n++) {
            const [x, y] = TownRoads.along(pts, d);
            this.addCopy('tmStep', 'tmS_' + n, { x: x * K - sd.w / 2, y: y * K - sd.h / 2 });
        }
        // the mark over its way
        this.made = this.made.filter(m => m !== 'tmHeroNow');
        const hero = UI.def('tmHeroNow'), hd = Object.assign({}, hero);
        UI.remove('tmHeroNow');
        this.addCopy('tmHero', 'tmHeroNow', { x: hd.x, y: hd.y });
        this.text('tmHint', 'Идём: ' + TOWN_PLACES[id].name);
    }

    stepWalk(dt) {
        const w = this.walk, e = UI.get('tmHeroNow');
        if (!w || !e) return;
        w.d = Math.min(w.len, w.d + dt * w.speed);
        if ((w.stepT -= dt) <= 0) { w.stepT = 0.42; Sfx.step({ volume: 0.6 }); }
        const [x, y] = TownRoads.along(w.pts, w.d), K = this.mapK();
        e.def.x = x * K - e.def.w / 2;
        e.def.y = y * K - e.def.h / 2;
        e.apply();
        if (w.d >= w.len) {
            this.walk = null;
            this.mapOpen = false;
            this.clearMade();
            this.show('tmDim', false);
            this.game.toTown(w.id);
        }
    }

    // --- HUD ---------------------------------------------------------------------------------------

    text(id, v) { const e = UI.get(id); if (e) e.setText(v); }
    show(id, on) { const e = UI.get(id); if (e) e.show(on); }
    // 2026-12-02 the Seal's word (its bookkeeping voice in Кромка) goes to the Chronicle.
    seal(line) { if (line) Chronicle.add('deed', 'Печать: ' + line); }

    // While someone talks, the room's buttons step aside.
    showChrome(on) {
        for (const id of ['hubStatus', 'hubHeroBtn', 'hubQuestBtn', 'hubStashBtn', 'hubDiaryBtn', 'hubMapBtn', 'hubAct', 'hubHint']) this.show(id, on);
        for (let n = 2; n <= 5; n++) this.show('hubLift' + n, on && this.place === 'descent' && this.profile.depth >= n);
        if (on) this.show('hubAct', !!this.placeAct());
    }

    // 2026-12-02 the place, the Moon, HP and wounds, the meal, the forge, the debt: to the Chronicle when they change
    // (the title and the line under it are gone). A meal or the forge is written once it has been there.
    chronicle(info) {
        const p = this.profile, sp = Sortie.params(), hp = Sortie.hpOf(p), hurt = Sortie.hurtWords(p), C = Chronicle;
        this.game.chronWhere(0);
        C.state('moon', p.moon, 'Луна ' + Klinch.roman(p.moon) + '.', 'moon');
        C.state('street', this.place, info.name + '. ' + info.sub + '.', 'street');
        C.state('hp', hp + '|' + hurt, 'HP ' + hp + ' из ' + sp.heroHp + (hp < sp.heroHp ? ', ранен' : '') + (hurt ? ', раны: ' + hurt : '') + '.', 'hp');
        const fed = !!(Goods.meal(p).dish || Goods.meal(p).drink);
        if (fed || C.known('fed') != null) C.state('fed', fed ? 1 : 0, fed ? 'Сыты.' : 'Сытость прошла.', 'fed');
        if (p.forgeLit || C.known('forge') != null) C.state('forge', p.forgeLit ? 1 : 0, p.forgeLit ? 'Горн горит.' : 'Горн погас.', 'fed');
        C.state('debt', p.debt + '|' + p.echo, 'Долг Печати: ' + p.debt + ' из ' + sp.debtMax + (p.echo ? ', Эхо ' + p.echo : '') + '.', 'debt');
    }

    refresh() {
        this.game.save('town');             // M08: every deed in the town is written
        const p = this.profile, sp = Sortie.params(), info = this.info;
        if (this.game.heroWin) this.game.heroWin.badge();
        this.chronicle(info);
        this.text('hubSilver', 'Серебро: ' + Sortie.wallet(p) + ' (мешок ' + Inventory.coins(p) + ' · кладовая ' + Sortie.stashCoins(p) + ')');
        this.text('hubDebt', 'Долг Печати: ' + p.debt + ' / ' + sp.debtMax + (p.debt > 0 && p.cycle ? ', срок: ' + p.cycle + ' из ' + sp.sealCycle : '') + (p.deaths ? ' · смертей ' + p.deaths : ''));
        const keys = ['word', 'gold', 'iron'].filter(k => p.keys[k]).length;
        this.text('hubIron', 'Железо: ' + p.iron + ' · глубина: ярус ' + Klinch.roman(p.depth) + ' · Эхо ' + p.echo + (p.silence ? ' · Silence ' + p.silence : '') + (keys ? ' · Ключей ' + keys + '/3' : ''));
        const a = this.placeAct();
        this.show('hubAct', !!a && !this.talk.open);
        if (a) this.text('hubAct', a.label);
        // #82 the Order's lift by the Пролом: down to any tier reached before
        for (let n = 2; n <= 5; n++) {
            const on = this.place === 'descent' && p.depth >= n && !this.talk.open;
            this.show('hubLift' + n, on);
            if (on) this.text('hubLift' + n, 'Подъёмник Ордена · ярус ' + Klinch.roman(n) + ' — ' + LEVEL_TIERS[n].short);
        }
        this.text('hubHint', this.hintLine());
        this.applyForge();
    }

    // M24 the first night at Карма's: the world goes dark, the voice from the fissure speaks over
    // the black (Ink knot «night»), then the morning (TownScene.morning).
    night() {
        this.dim = { from: 1, to: 0.06, t: 0, dur: 1.4 };
        this.showChrome(false);
        this.nightT = setTimeout(() => {
            if (this.dead) return;
            this.show('prolDim', true);
            this.talk.start('night');
        }, 1500);
    }

    // A bed for the night (2026-11-25): Карма names the price, the hero decides.
    askBed() {
        if (this.stage !== 'done') { this.talkTo(); return; }
        if (!Talk.story) { Talk.load().then(() => { if (!this.dead && Talk.story && !this.talk.open) this.askBed(); }); return; }
        this.showChrome(false);
        GameLog.event('разговор: karma_bed');
        this.talk.start('karma_bed');
    }

    // The night in that bed: the dark, the price paid, full HP, a new Moon, the light again.
    bedNight() {
        this.dim = { from: 1, to: 0.04, t: 0, dur: 1.2 };
        this.showChrome(false);
        this.nightT = setTimeout(() => {
            if (this.dead) return;
            const r = Sortie.sleep(this.profile);
            GameLog.event('ночь в таверне', { ok: r.ok, healed: r.healed, moon: this.profile.moon });
            this.dim = { from: 0.04, to: 1, t: 0, dur: 1.4 };
            this.showChrome(true);
            this.refresh();
            Sfx.play('heal');
            const d = r.seal;
            this.seal(!r.ok ? 'Не вышло: ' + r.reason + '.' : 'Ночь учтена. Луна ' + Klinch.roman(r.moon) + (d && d.debt ? ', долг ' + d.debt + ', срок ' + d.cycle + ' из ' + d.cycleMax + '.' : ', внизу всё заново.'));
            // the last night of the Seal's cycle: what it took out of the stash, and whether that was enough
            if (d && d.last) {
                this.game.save('town');
                this.game.sealWindow(d, () => { if (d.over) this.game.debtEnd(d); else this.refresh(); });
            }
        }, 1700);
    }

    // The morning: the light comes back; Карма has something to say (the talk opens by itself).
    morning() {
        this.show('prolDim', false);
        this.profile.prologue = 'morning';
        this.dim = { from: 0.06, to: 1, t: 0, dur: 1.2 };
        this.showChrome(true);
        this.refresh();
        this.seal('Ночь учтена. Утро.');
        this.talkTo();
    }

    update(dt) {
        // PT 2026-11-21: a crow now and then over the cemetery
        if (this.place === 'cemetery' && (this.crowT = (this.crowT == null ? 4 : this.crowT) - dt) <= 0) {
            this.crowT = 9 + Math.random() * 14;
            Sfx.play('crow', { volume: 0.5 + Math.random() * 0.5 });
        }
        if (this.dim) {
            const f = this.dim;
            f.t = Math.min(1, f.t + dt / f.dur);
            this.scene.imageProcessingConfiguration.exposure = f.from + (f.to - f.from) * f.t;
            if (f.t >= 1) this.dim = null;
        }
        for (const f of this.flames) Flipbook3D.step(f, dt);
        this.talk.update(dt);
        for (const n of this.npcs) n.update(dt);
        for (const n of this.crowd) n.update(dt);
        if (this.walk) this.stepWalk(dt);
    }

    dispose() {
        this.dead = true;
        if (this.nightT) clearTimeout(this.nightT);
        this.show('prolDim', false);
        this.scene.imageProcessingConfiguration.exposure = 1;
        this.talk.dispose();
        this.clearMade();
        this.show('tmDim', false);
        this.show('hubHud', false);
        if (this.canvas) {
            this.canvas.removeEventListener('pointermove', this.onMove);
            this.canvas.removeEventListener('pointerdown', this.onDown);
            this.canvas.style.cursor = '';
        }
        window.removeEventListener('keydown', this.onKey);
    }
}
