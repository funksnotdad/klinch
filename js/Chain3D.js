// Chain3D.js — «Рвануть цепь» (M02): an iron cage lamp hanging on a chain in the duel room. The
// player clicks the chain or the lamp; the hook gives, the lamp swings onto the enemy's shoulder
// and lands on the floor, the links rain down into a pile. View only: Duel.pullChain decides the
// numbers, this shows them. Greybox from primitives in the art bible palette (iron, warm candle).
// Picking goes through an invisible proxy (a 48 px target at duel distance, GDD §3.3).

class Chain3D {
    /** s from the yank to the lamp hitting the enemy: the gym plays its impact beat then. */
    static get IMPACT_SEC() { return 0.38; }
    /** s until the lamp lies still. */
    static get REST_SEC() { return 0.7; }

    /**
     * @param {Dungeon3D} dungeon
     * @param {{ i: number, j: number, dx?: number, dy?: number, h?: number }} def lamp top: cell + offset, h px above the floor
     * @param {{ x: number, y: number, h: number, restX: number, restY: number }} hit the point on the enemy the lamp
     *   strikes (map px, h above the floor) and where it comes to rest on the floor
     */
    constructor(dungeon, def, hit) {
        this.dungeon = dungeon;
        this.scene = dungeon.scene;
        this.def = def;
        this.hit = hit;
        const p = dungeon.cellCenter(def.i, def.j);
        this.x = p.x + (def.dx || 0);
        this.y = p.y + (def.dy || 0);
        this.top = def.h != null ? def.h : 150;          // where the lamp hangs from the chain
        this.ceiling = dungeon.c.ceiling;
        const s = this.scene;
        const mat = (name, hex, spec) => {
            const m = new BABYLON.StandardMaterial(name, s);
            m.diffuseColor = World3D.hexColor3(hex);
            m.specularColor = new BABYLON.Color3(spec, spec, spec);
            m.maxSimultaneousLights = 6;
            return m;
        };
        this.iron = mat('chain-iron', 0x34302c, 0.45);
        this.wax = mat('chain-wax', 0xd9cdb0, 0.1);
        this.wax.emissiveColor = World3D.hexColor3(0x3a2a14);
        this.flameMat = new BABYLON.StandardMaterial('chain-flame', s);
        this.flameMat.disableLighting = true;
        this.flameMat.emissiveColor = World3D.hexColor3(0xffd08a);
        this.hover = false;
        /** @type {(() => void) | null} */
        this.onImpact = null;
        this.build();
    }

    build() {
        const s = this.scene, M = BABYLON.MeshBuilder;
        this.time = 0;
        this.state = 'hang';
        this.t = 0;
        // Root at the ceiling hook: the sway pivots there, like a real hanging lamp.
        this.root = new BABYLON.Mesh('chain-root', s);
        this.root.position.set(this.x, this.ceiling, this.y);
        const len = this.ceiling - this.top;
        /** @type {{ mesh: BABYLON.Mesh, vy: number, delay: number, spin: number, x0: number, z0: number, dx: number, dz: number }[]} */
        this.links = [];
        const pitch = 7;
        for (let k = 0, y = -4; y > -len; k++, y -= pitch) {
            const link = M.CreateTorus('chain-link', { diameter: 9, thickness: 2.2, tessellation: 10 }, s);
            link.material = this.iron;
            link.parent = this.root;
            link.position.set(0, y, 0);
            link.rotation.x = Math.PI / 2;
            link.rotation.y = k % 2 ? Math.PI / 2 : 0;
            link.scaling.z = 1.5;                         // oval links
            this.links.push({ mesh: link, vy: 0, delay: 0, spin: 0, x0: 0, z0: 0, dx: 0, dz: 0 });
        }
        // The lamp: a node at the chain's end, the cage hangs below it.
        this.lamp = new BABYLON.Mesh('chain-lamp', s);
        this.lamp.parent = this.root;
        this.lamp.position.set(0, -len, 0);
        const part = (mesh, material, x, y, z) => { mesh.material = material; mesh.parent = this.lamp; mesh.position.set(x, y, z); return mesh; };
        part(M.CreateTorus('lamp-ring', { diameter: 10, thickness: 2.4, tessellation: 12 }, s), this.iron, 0, -4, 0);
        part(M.CreateCylinder('lamp-cap', { height: 6, diameterTop: 8, diameterBottom: 30, tessellation: 16 }, s), this.iron, 0, -10, 0);
        part(M.CreateCylinder('lamp-base', { height: 4, diameter: 26, tessellation: 16 }, s), this.iron, 0, -42, 0);
        for (let k = 0; k < 4; k++) {
            const a = k * Math.PI / 2 + Math.PI / 4;
            part(M.CreateBox('lamp-bar', { width: 2.2, height: 28, depth: 2.2 }, s), this.iron, 11 * Math.cos(a), -26, 11 * Math.sin(a));
        }
        part(M.CreateCylinder('lamp-candle', { height: 14, diameter: 7, tessellation: 10 }, s), this.wax, 0, -33, 0);
        this.flame = part(M.CreateSphere('lamp-flame', { diameter: 5, segments: 8 }, s), this.flameMat, 0, -22, 0);
        this.flame.scaling.y = 2.2;
        // An invisible pick target over the chain's lower part and the lamp (Chain3D.pick).
        this.proxy = M.CreateCylinder('chain-pick', { height: 150, diameter: 46, tessellation: 8 }, s);
        this.proxy.parent = this.root;
        this.proxy.position.set(0, -len + 50, 0);
        this.proxy.isVisible = false;
        World3D.addObject(this.dungeon.view, this.root, 'prop', { castShadow: false, ink: false, outline: false });
        this.setHover(false);
    }

    dispose() {
        this.root.dispose(false, false);
        this.lamp.dispose(false, false);
        for (const l of this.links) l.mesh.dispose(false, false);
    }

    // Back on its hook for a new duel.
    reset() {
        this.dispose();
        this.hover = false;
        this.build();
    }

    // Is the chain under the canvas point (CSS px)? Only while it hangs.
    pick(px, py) {
        if (this.state !== 'hang') return false;
        const r = this.scene.pick(px, py, (m) => m === this.proxy);
        return !!(r && r.hit);
    }

    // Under the cursor and available: the iron warms up, the flame flares.
    setHover(on) {
        this.hover = on;
        this.iron.emissiveColor = World3D.hexColor3(on ? 0x6a3f12 : 0x000000);
        this.flameMat.emissiveColor = World3D.hexColor3(on ? 0xffe2b0 : 0xffd08a);
    }

    // The yank: the lamp swings into the enemy (onImpact at IMPACT_SEC), then lands on the floor.
    drop() {
        if (this.state !== 'hang') return;
        this.setHover(false);
        this.state = 'fall';
        this.t = 0;
        // Everything leaves the hook: keep the world positions, simulate on our own.
        this.root.computeWorldMatrix(true);
        this.lamp.computeWorldMatrix(true);
        this.lamp.setParent(null);
        this.lampFrom = this.lamp.position.clone();
        const toward = new BABYLON.Vector3(this.hit.x - this.x, 0, this.hit.y - this.y);
        const side = toward.length() > 1 ? toward.normalize() : new BABYLON.Vector3(1, 0, 0);
        this.side = side;
        // The lamp bounces off the shoulder and lies on its side where the floor is in view.
        this.lampRest = new BABYLON.Vector3(this.hit.restX, 14, this.hit.restY);
        const n = this.links.length;
        this.links.forEach((l, k) => {
            l.mesh.computeWorldMatrix(true);
            l.mesh.setParent(null);
            l.vy = 0;
            l.delay = 0.07 + 0.004 * k;                  // the hook gave: the whole chain drops
            l.spin = (k % 2 ? 1 : -1) * (3 + (k % 5));
            // the pile drifts toward where the lamp lands
            l.dx = (this.lampRest.x - l.mesh.position.x) * (0.4 + 0.5 * k / n) + ((k * 37) % 17 - 8);
            l.dz = (this.lampRest.z - l.mesh.position.z) * (0.4 + 0.5 * k / n) + ((k * 53) % 15 - 7);
            l.x0 = l.mesh.position.x;
            l.z0 = l.mesh.position.z;
        });
        this.impacted = false;
    }

    update(dt) {
        this.time += dt;
        if (this.state === 'hang') {
            // A slow sway: the lamp is loose, it can be pulled.
            this.root.rotation.x = 0.025 * Math.sin(this.time * 1.1);
            this.root.rotation.z = 0.018 * Math.sin(this.time * 1.6 + 1);
            this.flame.scaling.y = 2.2 + 0.25 * Math.sin(this.time * 9.3);
            return;
        }
        if (this.state !== 'fall') return;
        this.t += dt;
        const t = this.t, I = Chain3D.IMPACT_SEC, R = Chain3D.REST_SEC;
        const lamp = this.lamp, a = this.lampFrom, hit = this.hit;
        const hitTop = new BABYLON.Vector3(hit.x - this.side.x * 6, hit.h + 26, hit.y - this.side.z * 6);
        if (t < 0.08) {                                   // the yank: up a little
            const k = t / 0.08;
            lamp.position.set(a.x, a.y + 7 * Math.sin(k * Math.PI / 2), a.z);
        } else if (t < I) {                               // falls and swings into the shoulder
            const k = (t - 0.08) / (I - 0.08), e = k * k;
            lamp.position.set(a.x + (hitTop.x - a.x) * e, a.y + 7 * (1 - k) + (hitTop.y - a.y) * e, a.z + (hitTop.z - a.z) * e);
            lamp.rotation.z = -0.5 * e;
        } else if (t < R) {                               // bounces off and lies down
            if (!this.impacted) { this.impacted = true; if (this.onImpact) this.onImpact(); }
            const k = (t - I) / (R - I), e = 1 - (1 - k) * (1 - k);
            const b = this.lampRest;
            lamp.position.set(hitTop.x + (b.x - hitTop.x) * e, hitTop.y + (b.y - hitTop.y) * k * k + 18 * Math.sin(k * Math.PI) * (1 - k), hitTop.z + (b.z - hitTop.z) * e);
            lamp.rotation.z = -0.5 - (Math.PI / 2 - 0.5) * e;
            lamp.rotation.y = 0.8 * e;
        } else {
            lamp.position.copyFrom(this.lampRest);
            lamp.rotation.set(0, 0.8, -Math.PI / 2);
            this.flame.scaling.y = 1.2;
        }
        // The links: free fall with a delay, drift toward the pile, settle flat on the floor.
        let moving = t < R;
        for (const l of this.links) {
            const m = l.mesh;
            if (t < l.delay) { moving = true; continue; }
            if (m.position.y > 2) {
                moving = true;
                l.vy -= 980 * dt;
                m.position.y = Math.max(2, m.position.y + l.vy * dt);
                const k = Math.min(1, (t - l.delay) / 0.7);
                m.position.x = l.x0 + l.dx * k;
                m.position.z = l.z0 + l.dz * k;
                m.rotation.y += l.spin * dt;
            } else {
                m.rotation.x = 0;                         // lies flat
                m.rotation.z = 0;
            }
        }
        if (!moving) this.state = 'down';
    }
}
