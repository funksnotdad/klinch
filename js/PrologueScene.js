// PrologueScene.js — the prologue on the hero's own feet (M24, Lore/quests q-prolog-*): two short
// walks with no rules but the walls.
//  cellar — the cellars under the crypt where the hero first wakes: no weapon, the ribbon in his
//    fist; a dark corridor north into a vault where a Шнырь crouches; at its threshold the thing
//    lunges — a staged death (no debt): the world goes black, the Seal books the return, the ribbon
//    stays with the hero's Shade (KlinchGame.prologueWake → the slab in the crypt).
//  road — the West road out of Кромка: a heath lane north; past the boundary stone the fog thickens,
//    goes white — and the Seal says the leaving is not provided for (KlinchGame.prologueBack → the slab
//    again, no death).
// Keys W/↑ a step, S/↓ a step back, A/D (Q/E, ←/→) a turn; a click — the middle steps, the sides turn.

class PrologueScene {
    /**
     * @param {{ dungeon: Dungeon3D, hero: FirstPerson }} app
     * @param {KlinchGame} game
     * @param {'cellar' | 'road'} kind
     */
    constructor(app, game, kind) {
        this.dungeon = app.dungeon;
        this.hero = app.hero;
        this.scene = app.dungeon.scene;
        this.game = game;
        this.kind = kind;
        game.ambience(kind === 'cellar' ? 1 : 'town');    // #82: the cellars sound like the sewers, the road like Кромка
        this.dead = false;
        this.locked = false;
        /** @type {{ t: number, fn: () => void }[]} */
        this.timeline = [];
        this.clock = 0;
        /** @type {{ from: number, to: number, t: number, dur: number } | null} exposure easing */
        this.fade = null;
        /** @type {StandIn3D | null} */
        this.thing = null;
        /** @type {any} the thing's lunge: from, to, t */
        this.lunge = null;
        this.waitClick = null;
        this.passed = false;
        this.show('hubHud', false);
        this.show('prolHint', true);
        this.text('prolHint', 'W — шаг · A, D — поворот · S — шаг назад · клик по середине — шаг');
        if (kind === 'cellar') this.buildCellar();
        else this.buildRoad();
        this.bindInput();
    }

    // --- The places ------------------------------------------------------------------------------

    buildCellar() {
        const M = BABYLON.MeshBuilder, s = this.scene, c = this.dungeon.c.cell;
        const p = this.dungeon.cellCenter(3, 1);
        this.thing = new StandIn3D(this.dungeon.view, 'shnyr', p.x, p.y, Dungeon3D.headingOf(2), '');
        this.thing.setPose('crouch', 0);
        this.dungeon.dummies.push(this.thing);
        // bones and rags along the walls of the vault: the thing has eaten here before
        const bone = new BABYLON.StandardMaterial('prol-bone', s);
        bone.diffuseColor = World3D.hexColor3(0x8c8473);
        for (const [i, dx, dy, r] of [[1, 40, -60, 0.4], [2, -30, 80, 1.2], [4, 50, 30, 2.1], [5, -40, -70, 0.9]]) {
            const q = this.dungeon.cellCenter(i, 1);
            const m = M.CreateCylinder('prol-bone', { height: 34, diameter: 5, tessellation: 6 }, s);
            m.material = bone;
            m.rotation.set(Math.PI / 2, r, 0);
            m.position.set(q.x + dx, 4, q.y + dy - c * 0.1);
            m.isPickable = false;
            World3D.addObject(this.dungeon.view, m, 'prop', { castShadow: false, outline: false });
        }
        this.seal('Носитель поднят. Снаряжения нет. При носителе — лента детская, одна. Опись приложена.');
    }

    buildRoad() {
        const M = BABYLON.MeshBuilder, s = this.scene;
        const stone = new BABYLON.StandardMaterial('prol-stone', s);
        stone.diffuseColor = World3D.hexColor3(0x77746a);
        const wood = new BABYLON.StandardMaterial('prol-wood', s);
        wood.diffuseColor = World3D.hexColor3(0x3c2c20);
        const put = (mesh, mat, x, y, z) => {
            mesh.material = mat;
            mesh.position.set(x, y, z);
            mesh.isPickable = false;
            World3D.addObject(this.dungeon.view, mesh, 'prop', { castShadow: false, outline: false });
            return mesh;
        };
        // the boundary stone at the lane's side, a roadside cross further on, heather tufts
        const b = this.dungeon.cellCenter(3, 3);
        put(M.CreateBox('prol-boundary', { width: 34, height: 90, depth: 22 }, s), stone, b.x + 60, 45, b.y);
        const x = this.dungeon.cellCenter(1, 2);
        put(M.CreateBox('prol-cross-v', { width: 10, height: 170, depth: 10 }, s), wood, x.x - 50, 85, x.y);
        put(M.CreateBox('prol-cross-h', { width: 70, height: 10, depth: 10 }, s), wood, x.x - 50, 135, x.y);
        this.fogBase = this.scene.fogDensity;
    }

    // --- Moving -------------------------------------------------------------------------------------

    bindInput() {
        this.onKey = (e) => {
            if (this.dead || this.locked || e.repeat) return;
            const map = { KeyW: 'forward', ArrowUp: 'forward', KeyS: 'back', ArrowDown: 'back', KeyA: 'left', KeyQ: 'left', ArrowLeft: 'left', KeyD: 'right', KeyE: 'right', ArrowRight: 'right' };
            const cmd = map[e.code];
            if (cmd) { e.preventDefault(); this.hero.command(cmd); }
            if ((e.code === 'Space' || e.code === 'Enter') && this.waitClick) { e.preventDefault(); this.release(); }
        };
        window.addEventListener('keydown', this.onKey);
        const canvas = this.scene.getEngine().getRenderingCanvas();
        this.canvas = canvas;
        this.onDown = (e) => {
            if (this.dead || e.button !== 0) return;
            if (this.waitClick) { this.release(); return; }
            if (this.locked) return;
            const r = canvas.getBoundingClientRect(), u = (e.clientX - r.left) / r.width, v = (e.clientY - r.top) / r.height;
            const side = typeof EXPLORE_TAP_SIDE !== 'undefined' ? EXPLORE_TAP_SIDE : 0.2, low = typeof EXPLORE_TAP_BACK !== 'undefined' ? EXPLORE_TAP_BACK : 0.85;
            this.hero.command(u < side ? 'left' : u > 1 - side ? 'right' : v > low ? 'back' : 'forward');
        };
        if (canvas) canvas.addEventListener('pointerdown', this.onDown);
    }

    later(delay, fn) {
        this.timeline.push({ t: this.clock + delay, fn });
    }

    // The world's light eased to an exposure (0 — black; 1 — as it is; more — white).
    fadeTo(to, dur) {
        const ip = this.scene.imageProcessingConfiguration;
        this.fade = { from: ip.exposure, to, t: 0, dur: Math.max(0.01, dur) };
    }

    // --- The cellar: the threshold of the vault ----------------------------------------------------

    stagedDeath() {
        this.locked = true;
        this.show('prolHint', false);
        const from = this.dungeon.cellCenter(3, 1), to = this.dungeon.cellCenter(3, 2);
        this.thing.windup('thrust', 0.3);
        this.later(0.25, () => { this.lunge = { x0: from.x, y0: from.y, x1: to.x, y1: to.y + 120, t: 0 }; });
        this.later(0.5, () => this.thing.attack('thrust'));
        this.later(0.62, () => {
            this.hero.shake(14, 0.4);
            try { Sound3D.play('assets/sounds/hit_sword.mp3', { volume: 0.9 }); } catch (e) { /* no audio */ }
            this.scene.imageProcessingConfiguration.exposure = 2.2;
            this.fadeTo(0, 0.9);
        });
        this.later(1.7, () => {
            this.show('prolDim', true);
            this.seal('');
            this.line('Возврат принят. Первый — за счёт учреждения: долг не начислен.', 'Опись: лента детская — при Тени. Клик или Пробел — дальше.');
            this.waitClick = () => this.game.prologueWake();
        });
    }

    // --- The road: past the boundary stone ----------------------------------------------------------

    roadStep() {
        const j = this.hero.j;
        // the fog closes in with every step north of the gate
        this.scene.fogDensity = this.fogBase * (1 + (6 - j) * 1.1);
        if (j <= 3 && !this.passed) {
            this.passed = true;
            this.seal('Носитель за межевым камнем. Отметка внесена.');
        }
        if (j <= 2) {
            this.locked = true;
            this.show('prolHint', false);
            this.fadeTo(7, 1.2);
            this.later(1.3, () => {
                this.show('prolWhite', true);
                this.later(0.6, () => {
                    this.show('prolWhite', false);
                    this.show('prolDim', true);
                    this.seal('');
                    this.line('Уход не предусмотрен.', 'Носитель возвращён на плиту. Долг не начислен. Клик или Пробел — дальше.');
                    this.waitClick = () => this.game.prologueBack();
                });
            });
        }
    }

    release() {
        const f = this.waitClick;
        this.waitClick = null;
        if (f) f();
    }

    update(dt) {
        if (this.dead) return;
        this.clock += dt;
        const due = this.timeline.filter(k => k.t <= this.clock);
        this.timeline = this.timeline.filter(k => k.t > this.clock);
        for (const k of due) k.fn();
        if (this.fade) {
            const f = this.fade;
            f.t = Math.min(1, f.t + dt / f.dur);
            this.scene.imageProcessingConfiguration.exposure = f.from + (f.to - f.from) * f.t;
            if (f.t >= 1) this.fade = null;
        }
        if (this.lunge && this.thing) {
            const l = this.lunge;
            l.t = Math.min(1, l.t + dt / 0.3);
            this.thing.root.position.x = l.x0 + (l.x1 - l.x0) * l.t;
            this.thing.root.position.z = l.y0 + (l.y1 - l.y0) * l.t;
            if (l.t >= 1) this.lunge = null;
        }
        if (this.locked || this.hero.move) return;
        const key = this.hero.i + ',' + this.hero.j;
        if (key === this.lastCell) return;
        this.lastCell = key;
        if (this.kind === 'cellar' && this.hero.j <= 3) this.stagedDeath();
        if (this.kind === 'road') this.roadStep();
    }

    line(text, sub) {
        this.show('prolText', !!text);
        this.show('prolSub', !!sub);
        this.text('prolText', text || '');
        this.text('prolSub', sub || '');
    }

    seal(line) {
        this.show('prolSeal', !!line);
        this.text('prolSeal', line ? 'Печать: ' + line : '');
    }

    text(id, v) { const e = UI.get(id); if (e) e.setText(v); }
    show(id, on) { const e = UI.get(id); if (e) e.show(on); }

    dispose() {
        this.dead = true;
        window.removeEventListener('keydown', this.onKey);
        if (this.canvas) this.canvas.removeEventListener('pointerdown', this.onDown);
        for (const id of ['prolDim', 'prolWhite', 'prolText', 'prolSub', 'prolHint', 'prolSeal']) this.show(id, false);
        this.scene.imageProcessingConfiguration.exposure = 1;
    }
}
