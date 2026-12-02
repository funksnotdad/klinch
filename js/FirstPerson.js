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
        this.fy = p.h;             // the height under the feet (Storeys: the floors, a ramp between them)
        this.slope = 0;            // rad, the eye tilts with a stair under the feet
        this.slopeTarget = 0;
        this.yaw = this.facing * Math.PI / 2;
        this.bob = 0;
        /** @type {{ kind: string, t: number, dur: number, x0: number, y0: number, x1: number, y1: number, yaw0: number, yaw1: number, h0?: number, h1?: number, r0?: boolean, r1?: boolean, rungs?: number, shape?: string } | null} */
        this.move = null;
        /** @type {string[]} commands that came mid-animation, in order (PT 2026-11-19: one slot lost
         *  the second of two — the eye drifted off the hero's cell and facing) */
        this.queued = [];
        this.stats = { steps: 0, turns: 0, bumps: 0 };
        /** @type {{ x: number, y: number, yaw: number } | null} by a fire: where the hero sits and looks */
        this.seat = null;
        this.seatK = 0;            // 0 — on his feet, 1 — sat down
        this.seatT = 0;
        this.advance = 0;          // px the eye leans toward the facing (a duel: half a cell)
        this.advanceTarget = 0;
        this.pitch = 0;            // rad, look down (a duel: toward the enemy's chest)
        this.pitchTarget = 0;
        this.drop = 0;             // px the eye sinks (a fight: the hero crouches)
        this.dropTarget = 0;
        this.shakeAmp = 0;         // px, decays over shakeDur
        this.shakeDur = 0.12;
        this.shakeT = 0;
        const c = FirstPerson.cfg();
        this.c = c;
        // M25 (PT-18): a cell is crossed in footfalls — strides of FP_STRIDE_PX, each FP_FOOTSTEP_SEC
        // (8 m — 5 of them), not a glide; stepSec — the whole cell (the walkers keep its pace).
        this.strides = Math.max(2, Math.round(dungeon.c.cell / c.stride));
        this.stepSec = this.strides * c.footstepSec;
        this.sway = 0;             // px to the side (the planted foot), during a step
        this.roll = 0;             // rad, the head's tilt with the sway
        this.nod = 0;              // rad, the head dips forward with each footfall
        this.feet = 0;             // footfalls already sounded in this move
        this.fov = c.fov;
        this.fovTarget = c.fov;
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
        Cull3D.attach(dungeon, this.camera);
        this.publish();
    }

    static cfg() {
        const U = 'undefined';
        return {
            eye: typeof FP_EYE_HEIGHT !== U ? FP_EYE_HEIGHT : 165,
            stride: typeof FP_STRIDE_PX !== U ? FP_STRIDE_PX : 170,
            footstepSec: typeof FP_FOOTSTEP_SEC !== U ? FP_FOOTSTEP_SEC : 0.2,
            turnSec: typeof FP_TURN_SEC !== U ? FP_TURN_SEC : 0.25,
            climbSec: typeof FP_CLIMB_SEC !== U ? FP_CLIMB_SEC : 2.4,
            dropSec: typeof FP_DROP_SEC !== U ? FP_DROP_SEC : 1.1,
            bob: typeof FP_BOB !== U ? FP_BOB : 4,
            swayPx: typeof FP_SWAY_PX !== U ? FP_SWAY_PX : 2,
            rollDeg: typeof FP_ROLL_DEG !== U ? FP_ROLL_DEG : 0.5,
            fov: typeof FP_FOV_DEG !== U ? FP_FOV_DEG : typeof CAMERA_FOV_DEG !== U ? CAMERA_FOV_DEG : 60,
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

    // forward | back | left | right. A command that arrives mid-animation waits for its end — every
    // one of them, in order: the eye must end where the rules put the hero.
    command(cmd) {
        if (this.move) { this.queued.push(cmd); return; }
        if (cmd.startsWith('sink:')) {
            // the floor gave way under him: straight down, onto the cell below (Traps.js)
            const [i, j] = cmd.slice(5).split(',').map(Number), p = this.dungeon.cellCenter(i, j);
            this.i = i;
            this.j = j;
            this.move = { kind: 'sink', t: 0, dur: this.c.dropSec * 0.7, x0: this.x, y0: this.y, x1: p.x, y1: p.y, yaw0: this.yaw, yaw1: this.yaw, h0: this.fy, h1: p.h };
            this.publish();
            return;
        }
        if (cmd === 'left' || cmd === 'right') {
            const d = cmd === 'left' ? -1 : 1;
            this.facing = (this.facing + d + 4) % 4;
            this.stats.turns++;
            this.move = { kind: 'turn', t: 0, dur: this.c.turnSec, x0: this.x, y0: this.y, x1: this.x, y1: this.y,
                yaw0: this.yaw, yaw1: this.yaw + d * Math.PI / 2 };
        } else if (cmd === 'forward' || cmd === 'back') {
            const to = this.dungeon.stepTo(this.i, this.j, (this.facing + (cmd === 'forward' ? 0 : 2)) % 4);
            if (!to) { this.stats.bumps++; this.publish(); return; }
            const ramp = (i, j) => !!this.dungeon.level.storeys && Storeys.isRamp(this.dungeon.level, i, j), r0 = ramp(this.i, this.j);
            // relief (2026-12-02): up or down a flight by the edge, or a jump off a ledge
            const shape = !to.kind && this.dungeon.level.rise ? Storeys.edgeShape(this.dungeon.level, this.i, this.j, to.i, to.j) : 'flat';
            this.i = to.i;
            this.j = to.j;
            this.stats.steps++;
            const p = this.dungeon.cellCenter(this.i, this.j), kind = to.kind === 'ladder' ? 'climb' : to.kind === 'drop' ? 'drop' : 'step';
            const dur = kind === 'climb' ? this.c.climbSec : kind === 'drop' ? this.c.dropSec : this.stepSec * (cmd === 'back' ? 1.15 : 1) * (r0 || ramp(to.i, to.j) ? 1.2 : 1);
            this.move = { kind, t: 0, dur, x0: this.x, y0: this.y, x1: p.x, y1: p.y, yaw0: this.yaw, yaw1: this.yaw, h0: this.fy, h1: p.h, r0, r1: ramp(to.i, to.j), rungs: 0, shape };
            this.feet = 0;
        }
        this.publish();
    }

    // The eye on a cell at once, facing that way (a sortie resumed from a save, #79).
    place(i, j, facing) {
        const p = this.dungeon.cellCenter(i, j);
        Object.assign(this, { i, j, facing: ((facing % 4) + 4) % 4, x: p.x, y: p.y, fy: p.h, slopeTarget: 0, seat: null, seatK: 0, move: null, queued: [] });
        this.yaw = this.facing * Math.PI / 2;
        this.apply();
        this.publish();
    }

    // Lean the eye toward the facing: the duel camera (GDD §8.1 + art bible: enemy ~2 m away);
    // dropPx — the eye sinks that much (the fight stance, M18); fovDeg — the fight's narrower view
    // (none — back to the walk's).
    setAdvance(px, pitchDeg, dropPx, fovDeg) {
        this.advanceTarget = px;
        this.pitchTarget = (pitchDeg || 0) * Math.PI / 180;
        this.dropTarget = dropPx || 0;
        this.fovTarget = fovDeg || this.c.fov;
    }

    // Sits down by a point of the map (a fire), facing it; null — gets up. He squats where he is closest to it.
    sit(at) {
        if (!at) { this.seat = null; return; }
        const dx = at.x - this.x, dy = at.y - this.y, d = Math.hypot(dx, dy) || 1, near = 130, k = Math.max(0, d - near) / d;
        this.seat = { x: this.x + dx * k, y: this.y + dy * k, yaw: Math.atan2(dx, -dy) };
        this.seatAt = this.seat;
        this.seatT = 0;
    }

    // A camera reaction to a hit: amplitude in px, decays to zero over `sec`.
    shake(amp, sec) {
        this.shakeAmp = amp;
        this.shakeDur = Math.max(0.01, sec);
        this.shakeT = 0;
    }

    update(dt) {
        this.advance += (this.advanceTarget - this.advance) * (1 - Math.exp(-dt * 8));
        this.pitch += (this.pitchTarget - this.pitch) * (1 - Math.exp(-dt * 8));
        this.drop += (this.dropTarget - this.drop) * (1 - Math.exp(-dt * 8));
        this.slope += (this.slopeTarget - this.slope) * (1 - Math.exp(-dt * 5));
        this.fov += (this.fovTarget - this.fov) * (1 - Math.exp(-dt * 8));
        this.seatK = Math.max(0, Math.min(1, this.seatK + (this.seat ? dt / 1.6 : -dt / 1.1)));
        this.seatT += dt;
        this.camera.fov = this.fov * Math.PI / 180;
        if (this.shakeAmp > 0) {
            this.shakeT += dt;
            if (this.shakeT >= this.shakeDur) this.shakeAmp = 0;
        }
        const m = this.move;
        if (m) {
            m.t = m.dur > 0 ? Math.min(1, m.t + dt / m.dur) : 1;
            if (m.kind === 'step') this.stride(m);
            else if (m.kind === 'climb') this.climb(m);
            else if (m.kind === 'drop') this.fall(m);
            else if (m.kind === 'sink') { this.x = m.x0 + (m.x1 - m.x0) * m.t; this.y = m.y0 + (m.y1 - m.y0) * m.t; this.fy = m.h0 + (m.h1 - m.h0) * m.t * m.t; this.slopeTarget = 0.35; }
            else {
                const e = m.t * m.t * (3 - 2 * m.t);   // smoothstep
                this.x = m.x0 + (m.x1 - m.x0) * e;
                this.y = m.y0 + (m.y1 - m.y0) * e;
                this.yaw = m.yaw0 + (m.yaw1 - m.yaw0) * e;
            }
            if (m.t >= 1) {
                this.move = null;
                if (m.kind !== 'turn') { this.x = m.x1; this.y = m.y1; this.fy = m.h1 || 0; this.slopeTarget = 0; }
                if (m.kind === 'drop' || m.kind === 'sink') { this.shake(14, 0.45); Sfx.step({ volume: 1 }); }
                if (m.shape === 'ledge' && m.h1 < m.h0) this.shake(6, 0.25);          // down off a ledge: the landing
                this.yaw = this.facing * Math.PI / 2;
                this.bob = 0;
                this.sway = 0;
                this.roll = 0;
                this.nod = 0;
                this.publish();
                const q = this.queued.shift();
                if (q) this.command(q);
            }
        }
        this.apply();
    }

    // M25 — a step as footfalls. The body moves with weight: it gathers speed over the first half
    // stride and slows over the last (with a hair of overshoot as it stops), surging within each
    // stride; the head dips and nods on each footfall and shifts to the planted foot, tilting a
    // little; each footfall sounds (the pitch and the volume vary, the last one plants harder).
    stride(m) {
        const n = this.strides, t = m.t, a = 0.5 / n;
        // a trapezoid of speed: accelerate over [0, a], cruise, brake over [1 − a, 1]
        const d = t < a ? t * t / (2 * a * (1 - a)) : t > 1 - a ? 1 - (1 - t) * (1 - t) / (2 * a * (1 - a)) : (t - a / 2) / (1 - a);
        const u = d * n, k = Math.floor(u), f = u - k;
        // within a stride the body surges: slower at the footfall, faster between them
        let s = Math.min(n, k + f + Math.sin(2 * Math.PI * f) * 0.06) / n;
        s += 0.012 * Math.sin(Math.PI * Math.max(0, (t - 0.86) / 0.14));   // the stop: a hair past, then back
        this.x = m.x0 + (m.x1 - m.x0) * s;
        this.y = m.y0 + (m.y1 - m.y0) * s;
        this.yaw = m.yaw0;
        if (m.h0 !== m.h1) {
            // a stair under the feet: the height follows the ramp, the eye tilts along it
            const t1 = Math.max(0, Math.min(1, s));
            this.fy = m.shape && m.shape !== 'flat' && !m.r0 && !m.r1 ? Storeys.alongEdge(m.h0, m.h1, m.shape, t1, this.dungeon.c.cell) : Storeys.along(m.h0, m.r0, m.h1, m.r1, t1);
            const on = m.r0 === m.r1 || (m.r1 ? s > 0.4 : s < 0.6), back = Math.abs(Math.sin(this.yaw) * (m.x1 - m.x0) - Math.cos(this.yaw) * (m.y1 - m.y0)) > 1 && Math.sin(this.yaw) * (m.x1 - m.x0) - Math.cos(this.yaw) * (m.y1 - m.y0) < 0;
            this.slopeTarget = on ? (m.h1 > m.h0 ? -1 : 1) * (back ? -0.4 : 1) * 0.2 : 0;
        }
        // footfalls at the middle of every stride: the head lowest there, highest between
        const dip = (1 - Math.cos(2 * Math.PI * u)) / 2;
        this.bob = -this.c.bob * dip;
        this.nod = dip * 0.006;
        this.sway = this.c.swayPx * Math.sin(Math.PI * u);
        this.roll = this.c.rollDeg * Math.PI / 180 * Math.sin(Math.PI * u);
        while (this.feet < n && u >= this.feet + 0.5) {
            const last = this.feet === n - 1;
            this.feet++;
            this.footfall(last);
        }
    }

    // Up or down the rungs: to the wall, along it, back to the middle of the cell on the other floor.
    climb(m) {
        const sx = Math.sin(this.yaw), sy = -Math.cos(this.yaw), reach = this.dungeon.c.cell * 0.4, t = m.t, ease = (a) => a * a * (3 - 2 * a);
        const near = t < 0.2 ? ease(t / 0.2) : t > 0.8 ? ease((1 - t) / 0.2) : 1, up = ease(Math.max(0, Math.min(1, (t - 0.2) / 0.6)));
        this.x = m.x0 + (m.x1 - m.x0) * up + sx * reach * near;
        this.y = m.y0 + (m.y1 - m.y0) * up + sy * reach * near;
        this.fy = m.h0 + (m.h1 - m.h0) * up;
        this.slopeTarget = t > 0.15 && t < 0.75 ? (m.h1 > m.h0 ? -0.35 : 0.5) : 0;
        this.bob = -3 * Math.abs(Math.sin(up * Math.PI * 6));
        while (m.rungs < 6 && t > 0.22 + m.rungs * 0.1) { m.rungs++; Sfx.step({ volume: 0.5 }); }
    }

    // Over the edge: two strides to it, then down.
    fall(m) {
        const t = m.t, go = Math.min(1, t / 0.45), down = Math.max(0, (t - 0.4) / 0.6), k = t < 0.45 ? 0.62 * go : 0.62 + 0.38 * (t - 0.45) / 0.55;
        this.x = m.x0 + (m.x1 - m.x0) * k;
        this.y = m.y0 + (m.y1 - m.y0) * k;
        this.fy = m.h0 + (m.h1 - m.h0) * down * down;
        this.slopeTarget = t > 0.2 ? 0.55 : 0;
        this.bob = t < 0.4 ? -this.c.bob * (1 - Math.cos(t * 30)) / 2 : 0;
        while (m.rungs < 2 && t > 0.1 + m.rungs * 0.15) { m.rungs++; Sfx.step({ volume: 0.7 }); }
    }

    footfall(last) {
        const left = this.feet % 2 === 0;
        // Paths stay literals: the builder's asset scanner finds them only that way.
        Sfx.step({ volume: (last ? 0.9 : 0.65) + (left ? 0 : 0.06) });
    }

    apply() {
        // sitting by a fire: over to it, turned to it, down on the haunches; then the breath and a lazy look about
        const q = this.seatK > 0 ? this.seatAt : null, e = this.seatK * this.seatK * (3 - 2 * this.seatK);
        let yaw = this.yaw, down = 0, look = 0;
        let bx = this.x, by = this.y;
        if (q) {
            let dy = q.yaw - this.yaw;
            while (dy > Math.PI) dy -= 2 * Math.PI;
            while (dy < -Math.PI) dy += 2 * Math.PI;
            const go = Math.min(1, this.seatK * 1.5), g = go * go * (3 - 2 * go), low = Math.max(0, (this.seatK - 0.35) / 0.65), l = low * low * (3 - 2 * low);
            yaw += dy * g + 0.05 * e * Math.sin(this.seatT * 0.5);
            bx += (q.x - this.x) * g;
            by += (q.y - this.y) * g;
            down = 88 * l + 6 * Math.sin(Math.PI * l) - 1.2 * e * Math.sin(this.seatT * 1.7);
            look = 0.3 * l + 0.02 * e * Math.sin(this.seatT * 0.8);
        }
        const sx = Math.sin(yaw), sy = -Math.cos(yaw);
        // Shake: a decaying sine pair, no randomness (frames stay repeatable).
        const k = this.shakeAmp > 0 ? this.shakeAmp * (1 - this.shakeT / this.shakeDur) : 0;
        const jx = k * Math.sin(this.shakeT * 90) + this.sway, jy = k * Math.sin(this.shakeT * 67 + 1.3);
        const h = this.fy + this.c.eye - this.drop - down + this.bob + jy;
        const ex = bx + sx * this.advance - sy * jx, ey = by + sy * this.advance + sx * jx;
        this.camera.position.set(ex, h, ey);
        this.camera.setTarget(new BABYLON.Vector3(ex + sx * 100, h - Math.tan(this.pitch + this.nod + this.slope + look) * 100, ey + sy * 100));
        // the head's tilt with the sway: the up vector leans toward the planted foot
        this.camera.upVector.set(-sy * Math.sin(this.roll), Math.cos(this.roll), sx * Math.sin(this.roll));
        // The Seal glows at the left wrist: a little below and to the left of the eye.
        this.seal.position.set(ex + sy * 25 + sx * 30, h - 55, ey - sx * 25 + sy * 30);
    }

    publish() {
        window.__metrics = Object.assign(window.__metrics || {}, {
            cell: [this.i, this.j], facing: this.facing, moving: !!this.move,
            steps: this.stats.steps, turns: this.stats.turns, bumps: this.stats.bumps
        });
    }
}
