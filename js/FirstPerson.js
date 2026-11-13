// FirstPerson.js — the hero's eye on the dungeon grid: one cell per step, 90° turns. The move is
// decided at once (cell and facing change in the state), the animation only illustrates it
// (GDD §8.1: durations do not affect the rules). Input: left clicks on screen zones — left /
// right edge turn, the bottom strip steps back, the rest steps forward; keys are accelerators
// (W/S, arrows, A/D or Q/E). Facing: 0 — north (−y on the map), 1 — east, 2 — south, 3 — west.

class FirstPerson {
    /**
     * @param {Dungeon3D} dungeon
     * @param {{ i: number, j: number, facing: number }} start
     */
    constructor(dungeon, start) {
        this.dungeon = dungeon;
        this.scene = dungeon.scene;
        this.camera = dungeon.view.camera;
        this.i = start.i;
        this.j = start.j;
        this.facing = ((start.facing % 4) + 4) % 4;
        const p = dungeon.cellCenter(this.i, this.j);
        this.x = p.x;
        this.y = p.y;
        this.yaw = this.facing * Math.PI / 2;
        this.bob = 0;
        /** @type {{ kind: string, t: number, dur: number, x0: number, y0: number, x1: number, y1: number, yaw0: number, yaw1: number } | null} */
        this.move = null;
        /** @type {string | null} */
        this.queued = null;
        this.stats = { steps: 0, turns: 0, bumps: 0 };
        const c = FirstPerson.cfg();
        this.c = c;
        this.camera.fov = c.fov * Math.PI / 180;
        this.camera.minZ = 5;
        this.camera.maxZ = 6000;
        // The Seal's weak warm glow around the hero (GDD §8.3): enough to read a pose and walk back.
        this.seal = new BABYLON.PointLight('seal-light', new BABYLON.Vector3(this.x, c.eye, this.y), this.scene);
        this.seal.diffuse = World3D.hexColor3(dungeon.c.torchColor);
        this.seal.specular = this.seal.diffuse.scale(0.3);
        this.seal.intensity = c.sealIntensity;
        this.seal.range = c.sealRange;
        dungeon.sunLast();
        this.apply();
        this.publish();
    }

    static cfg() {
        const U = 'undefined';
        return {
            eye: typeof FP_EYE_HEIGHT !== U ? FP_EYE_HEIGHT : 165,
            stepSec: typeof FP_STEP_SEC !== U ? FP_STEP_SEC : 0.35,
            turnSec: typeof FP_TURN_SEC !== U ? FP_TURN_SEC : 0.25,
            bob: typeof FP_BOB !== U ? FP_BOB : 3,
            fov: typeof CAMERA_FOV_DEG !== U ? CAMERA_FOV_DEG : 60,
            sealIntensity: typeof DUNGEON_SEAL_LIGHT_INTENSITY !== U ? DUNGEON_SEAL_LIGHT_INTENSITY : 0.35,
            sealRange: typeof DUNGEON_SEAL_LIGHT_RANGE !== U ? DUNGEON_SEAL_LIGHT_RANGE : 450
        };
    }

    // Map direction of a facing: north is −y.
    static dir(f) {
        return [[0, -1], [1, 0], [0, 1], [-1, 0]][((f % 4) + 4) % 4];
    }

    attach(canvas) {
        canvas.addEventListener('pointerdown', (e) => {
            if (e.button !== 0) return;
            const r = canvas.getBoundingClientRect();
            const u = (e.clientX - r.left) / r.width, v = (e.clientY - r.top) / r.height;
            if (u < 0.2) this.command('left');
            else if (u > 0.8) this.command('right');
            else if (v > 0.85) this.command('back');
            else this.command('forward');
        });
        window.addEventListener('keydown', (e) => {
            const t = /** @type {HTMLElement} */ (e.target);
            if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return;
            const map = {
                KeyW: 'forward', ArrowUp: 'forward', KeyS: 'back', ArrowDown: 'back',
                KeyA: 'left', KeyQ: 'left', ArrowLeft: 'left', KeyD: 'right', KeyE: 'right', ArrowRight: 'right'
            };
            const cmd = map[e.code];
            if (cmd) { e.preventDefault(); this.command(cmd); }
        });
    }

    // forward | back | left | right. A command that arrives mid-animation waits for its end.
    command(cmd) {
        if (this.move) { this.queued = cmd; return; }
        if (cmd === 'left' || cmd === 'right') {
            const d = cmd === 'left' ? -1 : 1;
            this.facing = (this.facing + d + 4) % 4;
            this.stats.turns++;
            this.move = { kind: 'turn', t: 0, dur: this.c.turnSec, x0: this.x, y0: this.y, x1: this.x, y1: this.y,
                yaw0: this.yaw, yaw1: this.yaw + d * Math.PI / 2 };
        } else if (cmd === 'forward' || cmd === 'back') {
            const [dx, dy] = FirstPerson.dir(cmd === 'forward' ? this.facing : this.facing + 2);
            if (this.dungeon.isWall(this.i + dx, this.j + dy)) { this.stats.bumps++; this.publish(); return; }
            this.i += dx;
            this.j += dy;
            this.stats.steps++;
            const p = this.dungeon.cellCenter(this.i, this.j);
            this.move = { kind: 'step', t: 0, dur: this.c.stepSec, x0: this.x, y0: this.y, x1: p.x, y1: p.y,
                yaw0: this.yaw, yaw1: this.yaw };
        }
        this.publish();
    }

    update(dt) {
        const m = this.move;
        if (m) {
            m.t = m.dur > 0 ? Math.min(1, m.t + dt / m.dur) : 1;
            const e = m.t * m.t * (3 - 2 * m.t);   // smoothstep
            this.x = m.x0 + (m.x1 - m.x0) * e;
            this.y = m.y0 + (m.y1 - m.y0) * e;
            this.yaw = m.yaw0 + (m.yaw1 - m.yaw0) * e;
            this.bob = m.kind === 'step' ? Math.sin(Math.PI * m.t) * this.c.bob : 0;
            if (m.t >= 1) {
                this.move = null;
                this.yaw = this.facing * Math.PI / 2;
                this.bob = 0;
                this.publish();
                const q = this.queued;
                this.queued = null;
                if (q) this.command(q);
            }
        }
        this.apply();
    }

    apply() {
        const h = this.c.eye + this.bob;
        const sx = Math.sin(this.yaw), sy = -Math.cos(this.yaw);
        this.camera.position.set(this.x, h, this.y);
        this.camera.setTarget(new BABYLON.Vector3(this.x + sx * 100, h, this.y + sy * 100));
        // The Seal glows at the left wrist: a little below and to the left of the eye.
        this.seal.position.set(this.x + sy * 25 + sx * 30, h - 55, this.y - sx * 25 + sy * 30);
    }

    publish() {
        window.__metrics = Object.assign(window.__metrics || {}, {
            cell: [this.i, this.j], facing: this.facing, moving: !!this.move,
            steps: this.stats.steps, turns: this.stats.turns, bumps: this.stats.bumps
        });
    }
}
