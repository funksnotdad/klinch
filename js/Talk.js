// Talk.js — a talk with one of the town's people in the manner of a visual novel (#58): the world
// dims, the speaker stands at the left (a silhouette with his mark until there are portraits), his
// line types out in the box below, then the answers come up as buttons (1–3 or a click). A click
// on the box or Space shows the whole line at once; Esc ends the talk. The talks are data
// (TalkData.js); a node's deed goes to the scene (onDeed), which says what was given.

/** Answer buttons in the box (UILayout: talkOpt0…). */
const TALK_ANSWERS = 5;

class Talk {
    /**
     * @param {{ onDeed?: (deed: string) => string, onEnd?: (id: string) => void, when?: (cond: string) => boolean }} hooks
     */
    constructor(hooks) {
        this.hooks = hooks || {};
        this.id = '';
        /** @type {any} */
        this.talk = null;
        /** @type {any} */
        this.node = null;
        this.full = '';          // the line, wrapped
        /** @type {any[][]} the node's answers that show now */
        this.answers = [];
        this.shown = 0;          // letters of it on screen
        this.got = '';           // what the line's deed gave
        for (let k = 0; k < TALK_ANSWERS; k++) {
            const e = UI.get('talkOpt' + k);
            if (e) e.onClick(() => this.answer(k));
        }
        const skip = UI.get('talkSkip');
        if (skip) skip.onClick(() => this.finishLine());
        this.onKey = (e) => this.key(e);
        window.addEventListener('keydown', this.onKey);
    }

    get open() {
        return !!this.talk;
    }

    params() {
        const U = 'undefined';
        return {
            cps: typeof TALK_TYPE_CPS !== U ? TALK_TYPE_CPS : 55,
            wrap: typeof TALK_WRAP !== U ? TALK_WRAP : 84
        };
    }

    // Lines no longer than n letters, broken at spaces (the UI's text does not wrap by itself).
    static wrap(text, n) {
        const lines = [];
        let cur = '';
        for (const w of String(text).split(/\s+/).filter(Boolean)) {
            if (cur && cur.length + 1 + w.length > n) { lines.push(cur); cur = w; } else cur = cur ? cur + ' ' + w : w;
        }
        if (cur) lines.push(cur);
        return lines.join('\n');
    }

    start(id) {
        const t = TALKS[id];
        if (!t) return;
        const who = TALK_PEOPLE[t.who] || { name: t.who, role: '', mark: '?' };
        this.id = id;
        this.talk = t;
        this.text('talkWho', who.name);
        this.text('talkRole', who.role);
        this.text('talkMark', who.mark);
        this.show('talkDim', true);
        this.go(t.start);
    }

    go(nodeId) {
        const n = this.talk.nodes[nodeId];
        if (!n) { this.end(); return; }
        this.node = n;
        this.full = Talk.wrap(n.say, this.params().wrap);
        this.shown = this.params().cps > 0 ? 0 : this.full.length;
        this.got = n.deed && this.hooks.onDeed ? this.hooks.onDeed(n.deed) || '' : '';
        // an answer [text, next, deed?, when?]: does a thing (the scene's), shows only when it can (#69)
        this.answers = n.answers.filter(a => !a[3] || !this.hooks.when || this.hooks.when(a[3]));
        this.draw();
    }

    // A click on the box or Space: the whole line now.
    finishLine() {
        if (!this.open || this.shown >= this.full.length) return;
        this.shown = this.full.length;
        this.draw();
    }

    answer(k) {
        if (!this.open || this.shown < this.full.length) return;
        const a = this.answers[k];
        if (!a) return;
        try { Sound3D.play('assets/sounds/step.wav', { volume: 0.25 }); } catch (e) { /* no audio */ }
        const got = a[2] && this.hooks.onDeed ? this.hooks.onDeed(a[2]) || '' : '';
        if (!a[1]) { this.end(); return; }
        this.go(a[1]);
        if (got && !this.got) { this.got = got; this.draw(); }     // an answer's deed shows under the next line
    }

    end() {
        const id = this.id;
        this.close();
        if (this.hooks.onEnd) this.hooks.onEnd(id);
    }

    close() {
        this.talk = null;
        this.node = null;
        this.id = '';
        this.show('talkDim', false);
    }

    key(e) {
        if (!this.open || e.repeat) return;
        const k = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Numpad1', 'Numpad2', 'Numpad3', 'Numpad4', 'Numpad5'].indexOf(e.code);
        if (k >= 0) { this.answer(k % TALK_ANSWERS); e.preventDefault(); return; }
        if (e.code === 'Space' || e.code === 'Enter') {
            if (this.shown < this.full.length) this.finishLine();
            else if (this.answers.length === 1) this.answer(0);
            e.preventDefault();
        } else if (e.code === 'Escape') this.end();
    }

    update(dt) {
        if (!this.open || this.shown >= this.full.length) return;
        this.shown = Math.min(this.full.length, this.shown + dt * this.params().cps);
        this.draw();
    }

    draw() {
        const done = this.shown >= this.full.length;
        this.text('talkLine', this.full.slice(0, Math.floor(this.shown)));
        this.text('talkGot', done && this.got ? 'Получено: ' + this.got : '');
        for (let k = 0; k < TALK_ANSWERS; k++) {
            const a = done && this.answers[k];
            this.show('talkOpt' + k, !!a);
            if (a) this.text('talkOpt' + k, (k + 1) + '. ' + a[0]);
        }
        this.text('talkHint', done ? (this.answers.length > 1 ? '1–' + this.answers.length + ' — ответ' : 'Пробел или 1 — дальше') + ' · Esc — уйти'
            : 'Клик или Пробел — сразу всю реплику');
    }

    text(id, v) { const e = UI.get(id); if (e) e.setText(v); }
    show(id, on) { const e = UI.get(id); if (e) e.show(on); }

    dispose() {
        window.removeEventListener('keydown', this.onKey);
        this.close();
    }
}
