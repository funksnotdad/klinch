// TownScene.js — Кромка as places (#69, PT-17): the hero looks into one room at a time (LEVEL_TOWN[id];
// no walking) — the crypt he wakes in (the stash chest, the door to the cemetery), the cemetery
// (Ждан), the forge (Радим), the tavern (Карма), the descent at the fissure. A click on a person
// starts the talk (Talk.js; answers may do things: show the goods, light the forge, pay the debt); a
// click on a door, the chest or the stairs does what it says. «Выйти в Кромку» (M) opens the plan of
// the town (TownMap): a click on a place sends the hero's mark along the roads and opens that room;
// shut places stand on the plan. The forge lit: the fire and its light, the cart gone.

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
        /** @type {NpcFigure | null} */
        this.npc = null;
        /** @type {Record<string, BABYLON.StandardMaterial[]>} materials of each clickable thing (its glow) */
        this.actMats = {};
        this.hoverKey = '';
        this.hero.setAdvance(-110, 7);
        this.mats();
        this.build();
        this.show('hubHud', true);
        this.show('tmDim', false);
        this.talk = new Talk({ onDeed: (d) => this.deed(d), onEnd: () => this.talkEnded(), when: (c) => this.when(c) });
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

    // The person of this place now: in the prologue Ждан waits by the slab in the crypt (when the
    // hero wakes there, and again after the fog of the road), not on the cemetery.
    get npcId() {
        const st = this.stage, atSlab = st === 'slab' || st === 'back';
        if (this.place === 'crypt') return atSlab ? 'zhdan' : '';
        if (this.place === 'cemetery') return atSlab ? '' : 'zhdan';
        return this.info.npc || '';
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
            cloth: mat('town-cloth', 0x8a7a5e, 0.02), pit: mat('town-pit', 0x050505, 0), glow: mat('town-glow', 0xc98a45, 0)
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
        const f = { crypt: this.buildCrypt, cemetery: this.buildCemetery, forge: this.buildForge, tavern: this.buildTavern, descent: this.buildDescent, gate: this.buildGate, watch: this.buildWatch }[this.place];
        if (f) f.call(this);
        const npc = this.npcId;
        if (npc) {
            const at = this.npcAt || this.at(3, 1);
            this.npc = new NpcFigure(this.dungeon.view, npc, at.x, at.y, Math.PI / 2);   // he looks south — at the hero
        }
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
        // the cart, packed to leave: gone once the forge burns
        const ca = this.at(4, 1, 130, 40);
        this.cart = [
            this.put(M.CreateBox('cart-bed', { width: 200, height: 26, depth: 110 }, s), this.m.wood, ca.x, 60, ca.y),
            this.put(M.CreateBox('cart-load', { width: 130, height: 70, depth: 90 }, s), this.m.cloth, ca.x - 20, 108, ca.y)
        ];
        for (const [dx, dz] of [[-70, -60], [70, -60], [-70, 60], [70, 60]]) {
            const wh = this.put(M.CreateCylinder('cart-wheel', { height: 8, diameter: 66, tessellation: 16 }, s), this.m.wood, ca.x + dx, 33, ca.y + dz);
            wh.rotation.x = Math.PI / 2;
            this.cart.push(wh);
        }
        // tools on the wall
        for (let k = 0; k < 4; k++) { const t = this.at(3, 1, -90 + k * 60, -180); this.put(M.CreateBox('tool', { width: 8, height: 70, depth: 6 }, s), this.m.iron, t.x, 180, t.y); }
        this.npcAt = this.at(3, 1, 30, 40);
        this.applyForge();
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
        this.npcAt = this.at(3, 1, 0, -10);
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

    // --- Talks -----------------------------------------------------------------------------------

    // The knot of the talk with whoever stands here, by the prologue's stage (M24).
    talkId() {
        const p = this.profile, who = this.npcId, st = this.stage;
        if (who === 'zhdan') {
            if (st === 'slab') return 'zhdan_slab';
            if (st === 'back') return 'zhdan_back';
            if (st === 'road' || st === 'night' || st === 'morning') return 'zhdan_wait';
            return p.met.zhdan ? 'zhdan' : 'zhdan_first';
        }
        if (who === 'karma') return st === 'night' ? 'karma_night' : st === 'morning' ? 'karma_morning' : 'karma';
        if (who === 'radim') return p.forgeLit ? 'radim_lit' : 'radim';
        return who;
    }

    talkTo() {
        const who = this.npcId;
        if (!who) return;
        const id = this.talkId();
        // the talks (Ink, #73) load when the game starts; a click before that waits for them
        if (!Talk.story) { Talk.load().then(() => { if (!this.dead && Talk.story && !this.talk.open) this.talkTo(); }); return; }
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

    // An answer may show only when it can be done.
    when(c) {
        const p = this.profile;
        if (c === 'canRepay') return Sortie.canRepay(p, Math.min(10, p.debt, Sortie.wallet(p))).ok;
        if (c === 'canForge') return Sortie.canBuildForge(p).ok;
        if (c === 'canBed') return Sortie.canSleep(p).ok;
        if (c === 'inDebt') return p.debt > 0;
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
            return [g.bag ? BRAWL_ITEMS[g.bag].name : '', g.bandages ? 'бинт ×' + g.bandages : ''].filter(Boolean).join(', ') + ' — в мешке. Снаряжение (I): ПКМ по лопате — в руки, по бинту — на пояс';
        }
        if (d.startsWith('take:')) {
            const q = QUESTS.find(x => x.id === d.slice(5));
            if (!q || p.took[q.id]) return '';
            p.took[q.id] = true;
            Sfx.play('write');
            this.game.save('town');
            return 'задание «' + q.title + '» — в журнале (J)';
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

    // What is clickable under the point: 'npc' or an act ('door:…', 'stash', 'descend'), or ''.
    pickAt(px, py) {
        const r = this.scene.pick(px, py, (m) => m.isPickable && m.isEnabled() && !!(m.metadata && (m.metadata.npc || m.metadata.act)));
        if (!r || !r.hit || !r.pickedMesh) return '';
        return r.pickedMesh.metadata.npc ? 'npc' : r.pickedMesh.metadata.act;
    }

    hoverAt(k) {
        if (k === this.hoverKey) return;
        this.hoverKey = k || '';
        if (this.canvas) this.canvas.style.cursor = k ? 'pointer' : '';
        if (this.npc) this.npc.glow(k === 'npc');
        for (const a in this.actMats) for (const m of this.actMats[a]) m.emissiveColor = a === k ? new BABYLON.Color3(0.25, 0.16, 0.07) : new BABYLON.Color3(0, 0, 0);
        const p = TALK_PEOPLE[this.npcId];
        this.text('hubHint', k === 'npc' && p ? p.name + ' — поговорить' : k === 'stash' ? 'Сундук — кладовая (K)' : k === 'descend' ? 'Спуститься в Хранилище'
            : k === 'road' ? 'Западная дорога — прочь из Кромки'
            : k === 'bed' ? 'Кровать: ночь за ' + Sortie.params().bedPrice + ' серебра'
            : k && k.startsWith('door:') ? 'Дверь — ' + TOWN_PLACES[k.slice(5)].short.toLowerCase() : this.hintLine());
    }

    // Its name next to the cursor.
    tipOf(k) {
        const p = TALK_PEOPLE[this.npcId], price = Sortie.params().bedPrice;
        return !k ? null : k === 'npc' ? (p ? { name: p.name, sub: 'поговорить', color: '#f0c35e' } : null)
            : k === 'stash' ? { name: 'Кладовая', sub: 'вещи здесь не пропадают' } : k === 'descend' ? { name: 'Спуск в Хранилище', color: '#c98f7a' }
            : k === 'road' ? { name: 'Западная дорога' } : k === 'bed' ? { name: 'Кровать', sub: 'ночь за ' + price + ' серебра' }
            : k.startsWith('door:') ? { name: TOWN_PLACES[k.slice(5)].name || TOWN_PLACES[k.slice(5)].short } : null;
    }

    act(k) {
        this.hoverAt('');
        this.game.worldTip(null);
        if (k === 'npc') this.talkTo();
        else if (k === 'stash') this.game.heroWin.openStash();
        else if (k === 'descend') this.game.descend(1);
        else if (k === 'bed') this.askBed();
        else if (k === 'road') this.game.prologueRoad();
        else if (k.startsWith('door:')) {
            Sfx.play('doorSmall');
            this.game.toTown(k.slice(5));
        }
    }

    hintLine() {
        const p = TALK_PEOPLE[this.npcId];
        const hp = Sortie.hpOf(this.profile), max = Sortie.params().heroHp;
        if (this.place === 'descent' && hp < max / 2) return 'Вы ранены: HP ' + hp + ' / ' + max + '. Снадобье (I) или кровать в таверне';
        return p ? 'Кликните по человеку — поговорить · «Выйти в Кромку» — план города' : this.place === 'crypt' ? 'Сундук — кладовая · дверь — на кладбище' : this.place === 'descent' ? 'Ступени — вниз, в Хранилище' : '';
    }

    // --- The plan of the town -------------------------------------------------------------------

    bindUI() {
        const on = (id, fn) => { const e = UI.get(id); if (e) e.onClick(() => { if (!this.dead) fn(); }); };
        on('hubMapBtn', () => { if (!this.busy()) this.openMap(); });
        on('hubAct', () => { if (this.busy()) return; const a = this.placeAct(); if (a) a.fn(); });
        for (let n = 2; n <= 5; n++) on('hubLift' + n, () => { if (!this.busy()) this.game.descend(n); });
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
        if (this.place === 'descent') return { label: 'Спуститься в Хранилище · ярус I', fn: () => this.game.descend(1) };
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
        this.text('tmSub', 'Луна ' + Klinch.roman(this.profile.moon) + ' · 41 житель · вы — ' + this.info.short.toLowerCase());
        this.clearMade();
        const nd = UI.def('tmNode');
        for (const id of Object.keys(TOWN_PLACES)) {
            const p = TOWN_PLACES[id], here = id === this.place, why = this.shutWhy(id), shut = !!why;
            const e = this.addCopy(shut ? 'tmNodeShut' : here ? 'tmNodeHere' : 'tmNode', 'tmN_' + id, { x: p.x - nd.w / 2, y: p.y - 22 - nd.h, text: p.short });
            if (e) e.onClick(() => { if (shut) this.text('tmHint', p.name + ' — ' + why); else this.travel(id); });
        }
        const pt = TOWN_PLACES[this.place], hd = UI.def('tmHero');
        this.addCopy('tmHero', 'tmHeroNow', { x: pt.x - hd.w / 2, y: pt.y - hd.h / 2 });
        this.text('tmHint', 'Выберите место — герой пойдёт туда. Серые — закрыты.');
    }

    // Why a place of the plan is shut now ('' — open): closed places; in the prologue (M24) the
    // descent until the morning after the night, the gate until Ждан has let the hero go.
    shutWhy(id) {
        const p = TOWN_PLACES[id], st = this.stage;
        if (p.open === false) return 'закрыто. Позже здесь будет жизнь.';
        if (id === 'descent' && st !== 'done') return 'не сейчас. Сперва — Кромка, её люди и первая ночь.';
        if (id === 'gate' && (st === 'cellar' || st === 'slab')) return 'не сейчас: Ждан ещё не договорил.';
        return '';
    }

    closeMap() {
        if (this.walk) return;
        this.mapOpen = false;
        Sfx.play('mapClose');
        this.clearMade();
        this.show('tmDim', false);
    }

    // The hero's mark walks the roads (through the square, except on the slope), then the room opens.
    travel(id) {
        if (this.walk) return;
        if (id === this.place) { this.closeMap(); return; }
        const a = TOWN_PLACES[this.place], b = TOWN_PLACES[id];
        const pts = a.slope && b.slope ? [[a.x, a.y], [b.x, b.y]] : [[a.x, a.y], [TOWN_SQUARE.x, TOWN_SQUARE.y], [b.x, b.y]];
        let len = 0;
        for (let k = 1; k < pts.length; k++) len += Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]);
        this.walk = { id, pts, len, d: 0 };
        this.text('tmHint', 'Идём: ' + b.name + '…');
        Sfx.step({ volume: 0.7 });
    }

    stepWalk(dt) {
        const w = this.walk, e = UI.get('tmHeroNow');
        if (!w || !e) return;
        w.d = Math.min(w.len, w.d + dt * 300);
        let left = w.d, x = w.pts[0][0], y = w.pts[0][1];
        for (let k = 1; k < w.pts.length; k++) {
            const seg = Math.hypot(w.pts[k][0] - w.pts[k - 1][0], w.pts[k][1] - w.pts[k - 1][1]);
            const t = seg ? Math.min(1, left / seg) : 1;
            x = w.pts[k - 1][0] + (w.pts[k][0] - w.pts[k - 1][0]) * t;
            y = w.pts[k - 1][1] + (w.pts[k][1] - w.pts[k - 1][1]) * t;
            if (left <= seg) break;
            left -= seg;
        }
        e.def.x = x - e.def.w / 2;
        e.def.y = y - e.def.h / 2;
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
    seal(line) { this.text('hubSeal', line ? 'Печать: ' + line : ''); }

    // While someone talks, the room's buttons step aside.
    showChrome(on) {
        for (const id of ['hubStatus', 'hubSeal', 'hubHeroBtn', 'hubQuestBtn', 'hubStashBtn', 'hubDiaryBtn', 'hubMapBtn', 'hubAct', 'hubHint']) this.show(id, on);
        for (let n = 2; n <= 5; n++) this.show('hubLift' + n, on && this.place === 'descent' && this.profile.depth >= n);
        if (on) this.show('hubAct', !!this.placeAct());
    }

    refresh() {
        this.game.save('town');             // M08: every deed in the town is written
        const p = this.profile, sp = Sortie.params(), info = this.info;
        this.text('hubTitle', info.name);
        if (this.game.heroWin) this.game.heroWin.badge();
        const hp = Sortie.hpOf(p);
        this.text('hubSub', info.sub + ' · Луна ' + Klinch.roman(p.moon) + (p.forgeLit ? ' · горн горит' : '') + ', HP ' + hp + ' / ' + sp.heroHp + (hp < sp.heroHp ? ' (ранен)' : ''));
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
        if (this.npc) this.npc.update(dt);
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
