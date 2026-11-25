// GameLog.js — the game writes its log for the developer, whatever browser it runs in (PT
// 2026-11-20: «the game must write logs for you»). What goes in: every uncaught error and rejected
// promise, console.error and console.warn, the game's own events (GameLog.event: a scene, a
// descent, a card, a talk, a fight, a death, a save that failed) and «where the player is now»
// (GameLog.where, written only when it changes). It is sent in batches to the server the game came
// from (POST /api/log — tools/dev-server.mjs appends it to logs/game.log). Without such a server (a
// build on a site, an opened file) the first failed send turns sending off: the game never waits
// for the log and never breaks because of it. Loaded right after Constants.js, so the errors of
// every later script are caught too.

/** @satisfies {Record<string, any>} */
const GameLog = {
    session: '',
    /** @type {{ t: string, lv: string, msg: string, d?: any }[]} */
    queue: [],
    on: true,                     // false — no server takes the log: stop trying
    sending: false,
    last: '',                     // the last «where» line (written only on a change)
    /** @type {Record<string, number>} how many times each message came (a flood is cut) */
    seen: {},

    params() {
        const U = 'undefined';
        return {
            flushSec: typeof GAME_LOG_FLUSH_SEC !== U ? GAME_LOG_FLUSH_SEC : 2,
            repeats: typeof GAME_LOG_REPEATS !== U ? GAME_LOG_REPEATS : 20
        };
    },

    init() {
        if (typeof window === 'undefined' || !window.addEventListener || typeof fetch === 'undefined') { this.on = false; return; }
        this.session = Math.random().toString(36).slice(2, 8);
        const nav = typeof navigator !== 'undefined' ? navigator : null;
        this.line('start', 'страница открыта', { url: location.pathname + location.search, ua: nav ? nav.userAgent : '', screen: [window.innerWidth, window.innerHeight] });
        window.addEventListener('error', (e) => {
            const where = e.filename ? ' @ ' + String(e.filename).split('/').pop() + ':' + e.lineno + ':' + e.colno : '';
            this.line('error', (e.message || 'error') + where, e.error && e.error.stack ? { stack: String(e.error.stack).slice(0, 1500) } : undefined);
        });
        window.addEventListener('unhandledrejection', (e) => {
            const r = /** @type {any} */ (e).reason;
            this.line('error', 'необработанный отказ промиса: ' + (r && r.message ? r.message : String(r)), r && r.stack ? { stack: String(r.stack).slice(0, 1500) } : undefined);
        });
        for (const lv of ['error', 'warn']) {
            const orig = console[lv].bind(console);
            console[lv] = (...args) => {
                try { this.line(lv, args.map(a => (a instanceof Error ? a.message + '\n' + a.stack : typeof a === 'object' ? this.json(a) : String(a))).join(' ').slice(0, 2000)); } catch (err) { /* never break the console */ }
                orig(...args);
            };
        }
        setInterval(() => this.flush(false), this.params().flushSec * 1000);
        window.addEventListener('pagehide', () => { this.line('stop', 'страница закрыта'); this.flush(true); });
    },

    json(v) {
        try { return JSON.stringify(v).slice(0, 1500); } catch (e) { return String(v); }
    },

    line(lv, msg, d) {
        if (!this.on) return;
        const n = (this.seen[msg] = (this.seen[msg] || 0) + 1), max = this.params().repeats;
        if (n > max) { if (n === max + 1) this.queue.push({ t: new Date().toISOString(), lv: 'warn', msg: 'дальше не пишу повторы: ' + msg.slice(0, 200) }); return; }
        /** @type {{ t: string, lv: string, msg: string, d?: any }} */
        const e = { t: new Date().toISOString(), lv, msg };
        if (d !== undefined) e.d = d;
        this.queue.push(e);
        if (this.queue.length > 400) this.queue.splice(0, this.queue.length - 400);
    },

    // A deed of the game: a short name and what matters about it.
    event(name, data) {
        this.line('event', name, data);
    },

    // Where the player is (KlinchGame: the scene, the place, the tier, the cell, what is open):
    // written only when it changes — the log's last «where» is where he is now.
    where(text, d) {
        if (text === this.last) return;
        this.last = text;
        this.line('where', text, d);
    },

    flush(beacon) {
        if (!this.on || !this.queue.length || (this.sending && !beacon)) return;
        const body = JSON.stringify({ session: this.session, entries: this.queue.splice(0) });
        if (beacon && navigator.sendBeacon) { navigator.sendBeacon('api/log', new Blob([body], { type: 'application/json' })); return; }
        this.sending = true;
        fetch('api/log', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body, keepalive: true })
            .then(r => { if (!r.ok) this.on = false; })
            .catch(() => { this.on = false; })
            .then(() => { this.sending = false; });
    }
};

GameLog.init();
