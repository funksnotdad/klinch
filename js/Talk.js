// Talk.js — a talk with one of the town's people in the manner of a visual novel (#58): the world
// dims, the speaker stands at the left (a silhouette with his mark until there are portraits), his
// line types out in the box below, then the answers come up as buttons (1–5 or a click). A click
// on the box or Space shows the whole line at once; Esc ends the talk.
// #73 — the talks are Ink: assets/story/kromka.ink (edited in Inky), compiled once by inkjs
// (libs/ink-full.js) when the game starts (Talk.load). A talk is a knot of that story (its name —
// the person before «_»); the game's deeds and checks are the story's EXTERNAL functions: Talk binds
// them once and passes them to the scene of the talk now open — hooks.onDeed (what a deed gave, in
// words: shown under the next line), hooks.when (whether an answer shows). The story's state
// (visits, variables) goes into the save with the profile (Talk.stateJson / restore).

/** Answer buttons in the box (UILayout: talkOpt0…). */
const TALK_ANSWERS = 5;

class Talk {
    /**
     * @param {{ onDeed?: (deed: string) => string, onEnd?: (id: string) => void, when?: (cond: string) => boolean, tier?: () => number, mendPrice?: () => number, trade?: (k: string) => any, holds?: (id: string) => boolean }} hooks
     */
    constructor(hooks) {
        this.hooks = hooks || {};
        this.id = '';
        /** @type {string | null} the knot of the talk now open; null — closed */
        this.talk = null;
        this.full = '';          // the line, wrapped
        /** @type {{ who: string, text: string }[]} the lines up to the answers, page by page (#82) */
        this.pages = [];
        this.page = 0;
        /** @type {string[][]} the answers that show now ([text]) */
        this.answers = [];
        this.shown = 0;          // letters of it on screen
        this.got = '';           // what the deeds of this step gave
        this.sceneOn = false;    // #82 a painted scene lies behind this talk
        this.speaker = '';       // the person of the knot (a line's «who:» tag may give the word to another)
        for (let k = 0; k < TALK_ANSWERS; k++) {
            const e = UI.get('talkOpt' + k);
            if (e) e.onClick(() => this.answer(k));
        }
        const skip = UI.get('talkSkip');
        if (skip) skip.onClick(() => this.finishLine());
        this.onKey = (e) => this.key(e);
        window.addEventListener('keydown', this.onKey);
    }

    // --- The story (one for the whole game) ------------------------------------------------------

    // Fetch and compile the talks once; the promise settles when they are ready (or failed — a
    // console error, talks stay closed).
    static load() {
        if (!Talk.loading) {
            // #82: the Vault's story is joined after the town's (one story, one state)
            const get = (path) => fetch(path, { cache: 'no-store' }).then(r => (r.ok ? r.text() : Promise.reject(new Error(path + ': HTTP ' + r.status))));
            Talk.loading = Promise.all([get('assets/story/kromka.ink'), get('assets/story/vault.ink')])
                .then(([town, vault]) => { Talk.compile(town + '\n' + vault); })
                .catch(e => console.error('Talk: разговоры не загрузились — ' + e.message));
        }
        return Talk.loading;
    }

    // The story from Ink source, its externals bound to whatever talk is open (tests use it too).
    static compile(src) {
        const c = new inkjs.Compiler(src);
        const story = c.Compile();
        const deed = (d) => { const t = Talk.current; if (t) t.deed(d); };
        const when = (cond) => { const t = Talk.current; return !t || !t.hooks.when || t.hooks.when(cond); };
        story.BindExternalFunction('zhdan_gift', () => deed('zhdanGift'), false);
        story.BindExternalFunction('open_shop', (who) => deed('shop:' + who), false);
        story.BindExternalFunction('pay_debt', () => deed('repay'), false);
        story.BindExternalFunction('light_forge', () => deed('forge'), false);
        story.BindExternalFunction('take_task', (q) => deed('take:' + q), false);
        story.BindExternalFunction('can_pay_debt', () => when('canRepay'), true);
        // 2026-11-25 a bed at the tavern
        story.BindExternalFunction('bed_price', () => Sortie.params().bedPrice, true);
        story.BindExternalFunction('can_bed', () => when('canBed'), true);
        story.BindExternalFunction('in_debt', () => when('inDebt'), true);
        story.BindExternalFunction('last_night', () => when('lastNight'), true);
        story.BindExternalFunction('take_bed', () => deed('bed'), false);
        // 2026-11-26 a meal at Карма's, Веда sews up the wounds (list 27, 26)
        story.BindExternalFunction('food_price', () => (typeof Sortie !== 'undefined' ? Sortie.careParams().foodPrice : 4), true);
        story.BindExternalFunction('is_fed', () => when('fed'), true);
        story.BindExternalFunction('can_eat', () => when('canEat'), true);
        story.BindExternalFunction('eat', () => deed('eat'), false);
        // 2026-11-28 (decision 128) Карма's dishes and drinks (Goods.js)
        const G = () => typeof Goods !== 'undefined';
        story.BindExternalFunction('meal_price', (id) => (G() ? Goods.mealPrice(id) : 0), true);
        story.BindExternalFunction('meal_what', (id) => (G() ? Goods.mealWhat(id) : ''), true);
        story.BindExternalFunction('can_meal', (id) => when('meal:' + id), true);
        story.BindExternalFunction('take_meal', (id) => deed('meal:' + id), false);
        story.BindExternalFunction('meal_full', () => when('mealFull'), true);
        // 2026-11-28 Радим's whetstone and fitting (Goods.js); the words and prices from the scene (hooks.trade)
        const tw = (k, d) => { const t = Talk.current; return t && t.hooks.trade ? t.hooks.trade(k) : d; };
        story.BindExternalFunction('hone_what', () => tw('honeWhat', 'меч'), true);
        story.BindExternalFunction('hone_price', () => tw('honePrice', 30), true);
        story.BindExternalFunction('can_hone', () => when('canHone'), true);
        story.BindExternalFunction('hone', () => deed('hone'), false);
        story.BindExternalFunction('fit_what', () => tw('fitWhat', 'броню'), true);
        story.BindExternalFunction('fit_price', () => tw('fitPrice', 20), true);
        story.BindExternalFunction('can_fit', () => when('canFit'), true);
        story.BindExternalFunction('fit', () => deed('fit'), false);
        story.BindExternalFunction('is_hurt', () => when('hurt'), true);
        story.BindExternalFunction('mend_price', () => (Talk.current && Talk.current.hooks.mendPrice ? Talk.current.hooks.mendPrice() : 0), true);
        story.BindExternalFunction('can_mend', () => when('canMend'), true);
        story.BindExternalFunction('mend', () => deed('mend'), false);
        // 2026-11-26 the merchants (Trade.js, list 39-41); the words and prices come from the scene (hooks.trade)
        const tr = (k, d) => { const t = Talk.current; return t && t.hooks.trade ? t.hooks.trade(k) : d; };
        story.BindExternalFunction('barter_give', () => tr('barterGive', 'две железки'), true);
        story.BindExternalFunction('barter_get', () => tr('barterGet', 'одну получше'), true);
        story.BindExternalFunction('can_barter', () => when('canBarter'), true);
        story.BindExternalFunction('barter_done', () => when('barterDone'), true);
        story.BindExternalFunction('barter', () => deed('barter'), false);
        story.BindExternalFunction('rumor_price', () => tr('rumorPrice', 8), true);
        story.BindExternalFunction('map_price', () => tr('mapPrice', 20), true);
        story.BindExternalFunction('can_rumor', () => when('canRumor'), true);
        story.BindExternalFunction('can_map', () => when('canMap'), true);
        story.BindExternalFunction('buy_rumor', () => deed('rumor'), false);
        story.BindExternalFunction('buy_map', () => deed('map'), false);
        story.BindExternalFunction('insure_what', () => tr('insureWhat', 'Меч'), true);
        story.BindExternalFunction('insure_price', () => tr('insurePrice', 8), true);
        story.BindExternalFunction('can_insure', () => when('canInsure'), true);
        story.BindExternalFunction('insure', () => deed('insure'), false);
        // 2026-11-26 (list 42) a merchant's chain: what the link now is, take it, hand it in, its choice
        story.BindExternalFunction('chain_is', (c, what) => when('chain:' + c + ':' + what), true);
        story.BindExternalFunction('chain_take', (c) => deed('ctake:' + c), false);
        story.BindExternalFunction('chain_give', (c) => deed('cgive:' + c), false);
        story.BindExternalFunction('chain_pick', (c, k) => deed('cpick:' + c + ':' + k), false);
        // 2026-11-26 (list 43) the Seal's three orders of this Moon (k 0…2; take_order(-1): none)
        story.BindExternalFunction('order_text', (k) => tr('order:' + k, 'заказ'), true);
        story.BindExternalFunction('order_can', (k) => when('order:' + k), true);
        story.BindExternalFunction('take_order', (k) => deed('order:' + k), false);
        story.BindExternalFunction('can_light_forge', () => when('canForge'), true);
        story.BindExternalFunction('task_taken', (q) => !when('new:' + q), true);
        // M24 the prologue
        story.BindExternalFunction('set_stage', (st) => deed('stage:' + st), false);
        story.BindExternalFunction('walk_road', () => deed('road'), false);
        story.BindExternalFunction('sleep', () => deed('sleep'), false);
        story.BindExternalFunction('wake_up', () => deed('wake'), false);
        story.BindExternalFunction('stage_is', (st) => when('stage:' + st), true);
        story.BindExternalFunction('road_tried', () => when('roadTried'), true);
        // #82 the Vault
        story.BindExternalFunction('gain_echo', (n) => deed('echo:' + n), false);
        story.BindExternalFunction('gain_silence', (n) => deed('silence:' + n), false);
        story.BindExternalFunction('take_key', (k) => deed('key:' + k), false);
        story.BindExternalFunction('set_flag', (f) => deed('flag:' + f), false);
        story.BindExternalFunction('give_silver', (n) => deed('silver:' + n), false);
        story.BindExternalFunction('clear_debt', () => deed('cleardebt'), false);
        story.BindExternalFunction('heal', () => deed('heal'), false);
        story.BindExternalFunction('end_game', (k) => deed('end:' + k), false);
        story.BindExternalFunction('echo_at_least', (n) => when('echo:' + n), true);
        story.BindExternalFunction('can_end', (k) => when('end:' + k), true);
        story.BindExternalFunction('follow_me', (who) => deed('follow:' + who), false);
        story.BindExternalFunction('flag_is', (f) => when('flag:' + f), true);
        story.BindExternalFunction('karma_gift', () => deed('karmaGift'), false);
        // PT 2026-11-20 Орса and the hero's diary
        story.BindExternalFunction('ask_about', (k) => when('ask:' + k), true);
        story.BindExternalFunction('met_any', () => when('metAny'), true);
        story.BindExternalFunction('learn', (k) => deed('learn:' + k), false);
        story.BindExternalFunction('think', (id) => deed('think:' + id), false);
        // 2026-11-26 the bowl in the wall (Devices.js)
        story.BindExternalFunction('altar_can', (k) => when('altar:' + k), true);
        story.BindExternalFunction('altar_price', () => { const t = Talk.current, tier = t && t.hooks && t.hooks.tier ? t.hooks.tier() : 1; return typeof Devices !== 'undefined' ? Devices.price(tier) : 10 * tier; }, true);
        story.BindExternalFunction('altar_give', (k) => deed('altar:' + k), false);
        Talk.story = story;
        return story;
    }

    // The story's state for the save, and back from it; a new game starts it afresh.
    static stateJson() {
        return Talk.story ? Talk.story.state.ToJson() : '';
    }

    static restore(json) {
        if (!Talk.story) return;
        if (!json) { Talk.story.ResetState(); return; }
        try { Talk.story.state.LoadJson(json); } catch (e) { console.warn('Talk: состояние разговоров не читается — с начала'); Talk.story.ResetState(); }
    }

    get open() {
        return !!this.talk;
    }

    params() {
        const U = 'undefined';
        return {
            cps: typeof TALK_TYPE_CPS !== U ? TALK_TYPE_CPS : 55,
            wrap: typeof TALK_WRAP !== U ? TALK_WRAP : 84,
            page: typeof TALK_PAGE !== U ? TALK_PAGE : 260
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

    // A talk by the knot's name; false — the talks are not loaded yet.
    start(id) {
        const story = Talk.story;
        if (!story) return false;
        Talk.current = this;
        this.id = id;
        this.talk = id;
        this.speaker = id.split('_')[0];
        this.who(this.speaker);
        // #82 the scene behind the talk (the artbook), by the knot or by its speaker
        const scenes = typeof TALK_SCENES !== 'undefined' ? TALK_SCENES : {}, sc = scenes[id] || scenes[this.speaker] || '';
        const e = UI.get('talkScene');
        if (e) { e.setImage(sc); e.show(!!sc); }
        this.sceneOn = !!sc;
        this.who(this.speaker);
        this.show('talkDim', true);
        story.ChoosePathString(id);
        this.step();
        return true;
    }

    // Who speaks: a person of TALK_PEOPLE (by the knot's name, or a line's tag «who: golos»); one
    // who is not there — the narrator (no name, no mark).
    who(key) {
        const p = TALK_PEOPLE[key] || TALK_PEOPLE.narr || { name: '', role: '', mark: '' };
        this.text('talkWho', p.name);
        this.text('talkRole', p.role);
        this.text('talkMark', p.mark);
        // #82 a portrait from the artbook, when the speaker has one; else the silhouette with his mark
        const face = (typeof TALK_FACES !== 'undefined' && TALK_FACES[key]) || '';
        const f = UI.get('talkFace');
        if (f) { f.setImage(face); f.show(!!face); }
        // a painted scene shows the speaker already: no silhouette over it
        this.show('talkBody', !face && !!p.mark && !this.sceneOn);
        this.show('talkHead', !face && !!p.mark && !this.sceneOn);
    }

    // A deed of the story (an EXTERNAL call): the scene does it; what it gave shows under the line.
    deed(d) {
        const got = this.hooks.onDeed ? this.hooks.onDeed(d) || '' : '';
        if (got) this.got = this.got ? this.got + '; ' + got : got;
    }

    // The story runs on to the next answers: the line (its deeds happen on the way); nothing more
    // to say and no answers — the talk is over.
    // #82 (visual-novel): the lines come as PAGES — a line of another speaker (a «who:» tag gives it
    // to him) is a page of its own, lines of one speaker run together while they fit; a click or
    // Space types the page out, then turns it; the answers show on the last page.
    step() {
        const story = Talk.story;
        this.got = '';
        /** @type {{ who: string, text: string }[]} */
        const pages = [];
        while (story.canContinue) {
            const line = story.Continue().trim();
            let who = this.speaker;
            for (const tag of story.currentTags) { const m = /^who:\s*(\w+)/.exec(tag); if (m) who = m[1]; }
            if (!line) continue;
            const last = pages[pages.length - 1];
            if (last && last.who === who && last.text.length + line.length < this.params().page) last.text += ' ' + line;
            else pages.push({ who, text: line });
        }
        if (!this.talk) return;                        // a deed closed the talk
        this.answers = story.currentChoices.map(c => [c.text]);
        if (!pages.length && !this.answers.length) { this.end(); return; }
        this.pages = pages.length ? pages : [{ who: this.speaker, text: '' }];
        this.showPage(0);
    }

    showPage(n) {
        this.page = n;
        const pg = this.pages[n];
        this.who(pg.who);
        this.full = Talk.wrap(pg.text, this.params().wrap);
        this.shown = this.params().cps > 0 ? 0 : this.full.length;
        this.draw();
    }

    // The answers wait for the last page, typed out.
    get last() {
        return this.page >= this.pages.length - 1;
    }

    // A click on the box or Space: the whole line now; typed out — the next page.
    finishLine() {
        if (!this.open) return;
        if (this.shown < this.full.length) { this.shown = this.full.length; this.draw(); }
        else if (!this.last) this.showPage(this.page + 1);
        else if (this.answers.length <= 1) this.answer(0);      // the last line with no choice: a click goes on or ends the talk
    }

    answer(k) {
        if (!this.open || this.shown < this.full.length) return;
        if (!this.last) { this.showPage(this.page + 1); return; }
        if (!this.answers.length) { this.end(); return; }   // a last line with no answers: «дальше» ends it
        if (!this.answers[k]) return;
        Sfx.play('select');
        Talk.story.ChooseChoiceIndex(k);
        this.step();
    }

    end() {
        const id = this.id;
        this.close();
        if (this.hooks.onEnd) this.hooks.onEnd(id);
    }

    close() {
        this.talk = null;
        this.id = '';
        this.answers = [];
        if (Talk.current === this) Talk.current = null;
        this.show('talkDim', false);
    }

    key(e) {
        if (!this.open || e.repeat) return;
        const k = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Numpad1', 'Numpad2', 'Numpad3', 'Numpad4', 'Numpad5'].indexOf(e.code);
        if (k >= 0) { this.answer(k % TALK_ANSWERS); e.preventDefault(); return; }
        if (e.code === 'Space' || e.code === 'Enter') {
            if (this.shown < this.full.length || !this.last) this.finishLine();
            else if (this.answers.length <= 1) this.answer(0);
            e.preventDefault();
        } else if (e.code === 'Escape' && !this.held) this.end();
    }

    // A talk that cannot be left in the middle (the scene's say: hooks.holds).
    get held() {
        return !!(this.hooks.holds && this.hooks.holds(this.id));
    }

    update(dt) {
        if (!this.open || this.shown >= this.full.length) return;
        this.shown = Math.min(this.full.length, this.shown + dt * this.params().cps);
        this.draw();
    }

    draw() {
        const typed = this.shown >= this.full.length, done = typed && this.last;
        this.text('talkLine', this.full.slice(0, Math.floor(this.shown)));
        this.text('talkGot', done && this.got ? 'Получено: ' + this.got : '');
        for (let k = 0; k < TALK_ANSWERS; k++) {
            const a = done && this.answers[k];
            this.show('talkOpt' + k, !!a);
            if (a) this.text('talkOpt' + k, (k + 1) + '. ' + a[0]);
        }
        this.text('talkHint', done ? (this.answers.length > 1 ? '1–' + this.answers.length + ' — ответ' : 'Клик или Пробел - ' + (this.answers.length ? 'дальше' : 'закрыть')) + (this.held ? '' : ' · Esc - уйти')
            : typed ? 'Клик или Пробел — дальше (' + (this.page + 1) + '/' + this.pages.length + ')' : 'Клик или Пробел — сразу всю реплику');
    }

    text(id, v) { const e = UI.get(id); if (e) e.setText(v); }
    show(id, on) { const e = UI.get(id); if (e) e.show(on); }

    dispose() {
        window.removeEventListener('keydown', this.onKey);
        this.close();
    }
}

/** @type {any} the compiled talks (inkjs Story); null — not loaded yet */
Talk.story = null;
/** @type {Promise<void> | null} */
Talk.loading = null;
/** @type {Talk | null} the talk now open — the story's deeds go to its scene */
Talk.current = null;
