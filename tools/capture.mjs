#!/usr/bin/env node
// tools/capture.mjs — frames of the running game without a human and without npm.
// Launches the installed Chrome (or Edge) and drives it over the DevTools protocol through
// Node's built-in WebSocket (Node 22+). Writes PNG frames, metrics.json (console errors,
// GPU, optional Debug3D.bench) and, when ImageMagick is installed, sheet.png.
//
//   node tools/capture.mjs --serve --out .gemdeff/captures/hello
//   node tools/capture.mjs --url "http://localhost:9378/?scene=hello" --frames 4 --every 1 --bench --headed
//   node tools/capture.mjs --eval "Debug3D.hold({ eye: [0, 0, 165], yaw: 0, pitch: 0 })"
//
// Options:
//   --url U          page (default http://localhost:9378/?scene=hello)
//   --serve          start tools/dev-server.mjs on the URL's port if nothing answers there
//   --out D          output folder (default .gemdeff/captures/capture)
//   --width W --height H   viewport (1280 x 720)
//   --wait "JS"      readiness expression (default: window.app exists and the loader is hidden)
//   --eval "JS"      evaluated (and awaited) after ready, before the first frame
//   --start S        seconds between ready and the first frame (1)
//   --frames N --every S   N frames, S seconds apart (1, 1)
//   --click X,Y      left click at viewport px before the frames (repeatable)
//   --bench          Debug3D.bench() after the frames, into metrics.json
//   --headed         visible window: the real GPU path, use it for FPS numbers
//   --allow-errors   do not fail on console errors (they still go into metrics.json)
//   --timeout S      overall limit (90)
// Browser: CAPTURE_BROWSER=<path> overrides the search.
// Exit: 0 — ok; 1 — page errors, not ready, no frames; 2 — bad arguments or no browser.

import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const argv = process.argv.slice(2);
const opt = { url: 'http://localhost:9378/?scene=hello', out: '.gemdeff/captures/capture', width: 1280, height: 720,
    wait: "!!window.app && (document.getElementById('loading-screen') || {}).style?.display === 'none'",
    eval: '', start: 1, frames: 1, every: 1, click: [], bench: false, headed: false, serve: false,
    allowErrors: false, timeout: 90 };
for (let i = 0; i < argv.length; i++) {
    const a = argv[i], next = () => { if (i + 1 >= argv.length) usage(`no value for ${a}`); return argv[++i]; };
    switch (a) {
        case '--url': opt.url = next(); break;
        case '--out': opt.out = next(); break;
        case '--width': opt.width = +next(); break;
        case '--height': opt.height = +next(); break;
        case '--wait': opt.wait = next(); break;
        case '--eval': opt.eval = next(); break;
        case '--start': opt.start = +next(); break;
        case '--frames': opt.frames = Math.max(1, +next()); break;
        case '--every': opt.every = +next(); break;
        case '--click': opt.click.push(next().split(',').map(Number)); break;
        case '--bench': opt.bench = true; break;
        case '--headed': opt.headed = true; break;
        case '--serve': opt.serve = true; break;
        case '--allow-errors': opt.allowErrors = true; break;
        case '--timeout': opt.timeout = +next(); break;
        default: usage(`unknown argument ${a}`);
    }
}

function usage(msg) {
    console.error(`capture: ${msg}\nsee the header of tools/capture.mjs`);
    process.exit(2);
}

const sleep = (ms) => new Promise(r => setTimeout(r, ms));

function findBrowser() {
    const pf = process.env['ProgramFiles'] || '', pf86 = process.env['ProgramFiles(x86)'] || '';
    const local = process.env.LOCALAPPDATA || '';
    return [process.env.CAPTURE_BROWSER,
        path.join(pf, 'Google/Chrome/Application/chrome.exe'),
        path.join(pf86, 'Google/Chrome/Application/chrome.exe'),
        path.join(local, 'Google/Chrome/Application/chrome.exe'),
        path.join(pf86, 'Microsoft/Edge/Application/msedge.exe'),
        path.join(pf, 'Microsoft/Edge/Application/msedge.exe'),
        '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
        '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'
    ].find(p => p && fs.existsSync(p));
}

async function answers(url) {
    try { const r = await fetch(url); return r.ok; } catch { return false; }
}

// Minimal DevTools protocol client over the built-in WebSocket.
class Cdp {
    constructor(url) {
        this.ws = new WebSocket(url);
        this.seq = 0;
        this.pending = new Map();
        this.listeners = [];
    }
    open() {
        return new Promise((resolve, reject) => {
            this.ws.onopen = () => resolve();
            this.ws.onerror = () => reject(new Error('DevTools websocket failed'));
            this.ws.onmessage = (m) => this.receive(JSON.parse(String(m.data)));
        });
    }
    receive(m) {
        if (m.id && this.pending.has(m.id)) {
            const p = this.pending.get(m.id);
            this.pending.delete(m.id);
            if (m.error) p.reject(new Error(m.error.message)); else p.resolve(m.result);
        } else if (m.method) {
            for (const l of this.listeners) l(m);
        }
    }
    send(method, params = {}) {
        const id = ++this.seq;
        this.ws.send(JSON.stringify({ id, method, params }));
        return new Promise((resolve, reject) => this.pending.set(id, { resolve, reject }));
    }
    on(fn) { this.listeners.push(fn); }
    close() { try { this.ws.close(); } catch { /* already closed */ } }
}

const metrics = { url: opt.url, viewport: [opt.width, opt.height], headed: opt.headed, ready: false,
    frames: [], errors: [], console: [], gpu: null, bench: null, game: null };
let browser = null, server = null, profile = null, cdp = null;

function cleanup() {
    if (cdp) cdp.close();
    for (const p of [browser, server]) {
        if (!p || p.exitCode !== null) continue;
        if (process.platform === 'win32') spawnSync('taskkill', ['/pid', String(p.pid), '/T', '/F'], { stdio: 'ignore' });
        else p.kill('SIGKILL');
    }
    if (profile) {
        try { fs.rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }); } catch { /* temp */ }
    }
}

function finish(code, msg) {
    if (msg) console.error(`capture: ${msg}`);
    fs.mkdirSync(opt.out, { recursive: true });
    fs.writeFileSync(path.join(opt.out, 'metrics.json'), JSON.stringify(metrics, null, 2));
    cleanup();
    process.exit(code);
}

setTimeout(() => finish(1, `timeout ${opt.timeout} s`), opt.timeout * 1000).unref();

async function main() {
    const exe = findBrowser();
    if (!exe) finish(2, 'no Chrome or Edge found (set CAPTURE_BROWSER)');
    fs.mkdirSync(opt.out, { recursive: true });
    for (const f of fs.readdirSync(opt.out)) if (/^frame_\d+\.png$|^sheet\.png$/.test(f)) fs.rmSync(path.join(opt.out, f));

    if (opt.serve && !(await answers(opt.url))) {
        const port = new URL(opt.url).port || '80';
        server = spawn(process.execPath, ['tools/dev-server.mjs', `--port=${port}`, '--no-open'], { stdio: 'ignore' });
        for (let i = 0; i < 50 && !(await answers(opt.url)); i++) await sleep(200);
        if (!(await answers(opt.url))) finish(1, `server did not answer at ${opt.url}`);
    }

    profile = fs.mkdtempSync(path.join(os.tmpdir(), 'klinch-capture-'));
    const flags = [`--user-data-dir=${profile}`, '--remote-debugging-port=0', '--no-first-run',
        '--no-default-browser-check', '--disable-extensions', '--mute-audio', '--hide-scrollbars',
        '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', `--window-size=${opt.width},${opt.height}`];
    if (!opt.headed) flags.push('--headless=new');
    flags.push('about:blank');
    browser = spawn(exe, flags, { stdio: 'ignore' });

    const portFile = path.join(profile, 'DevToolsActivePort');
    for (let i = 0; i < 100 && !fs.existsSync(portFile); i++) await sleep(100);
    if (!fs.existsSync(portFile)) finish(2, `browser did not open DevTools: ${exe}`);
    const port = fs.readFileSync(portFile, 'utf8').split('\n')[0].trim();
    let page = null;
    for (let i = 0; i < 50 && !page; i++) {
        try {
            const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
            page = list.find(t => t.type === 'page');
        } catch { /* not yet */ }
        if (!page) await sleep(100);
    }
    if (!page) finish(2, 'no page target in the browser');

    cdp = new Cdp(page.webSocketDebuggerUrl);
    await cdp.open();
    cdp.on((m) => {
        if (m.method === 'Runtime.consoleAPICalled') {
            const text = m.params.args.map(a => a.value ?? a.description ?? '').join(' ');
            metrics.console.push(`${m.params.type}: ${text}`);
            if (m.params.type === 'error') metrics.errors.push(text);
        } else if (m.method === 'Runtime.exceptionThrown') {
            const d = m.params.exceptionDetails;
            metrics.errors.push((d.exception && d.exception.description) || d.text);
        } else if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error') {
            const e = m.params.entry;
            if (!/favicon\.ico/.test(e.url || '')) metrics.errors.push(`${e.text}${e.url ? ' ' + e.url : ''}`);
        }
    });
    await cdp.send('Runtime.enable');
    await cdp.send('Log.enable');
    await cdp.send('Page.enable');
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: opt.width, height: opt.height, deviceScaleFactor: 1, mobile: false });

    const evaluate = async (expression) => {
        const r = await cdp.send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
        if (r.exceptionDetails) {
            const d = r.exceptionDetails;
            throw new Error((d.exception && d.exception.description) || d.text);
        }
        return r.result.value;
    };

    await cdp.send('Page.navigate', { url: opt.url });
    const t0 = Date.now();
    while (Date.now() - t0 < (opt.timeout - 5) * 1000) {
        try { if (await evaluate(opt.wait)) { metrics.ready = true; break; } } catch { /* page is still loading */ }
        await sleep(200);
    }
    if (!metrics.ready) finish(1, `not ready: ${opt.wait}`);

    try {
        metrics.gpu = await evaluate('(() => { try { return World3D.engine.getGlInfo(); } catch (e) { return null; } })()');
    } catch { /* optional */ }
    if (opt.eval) {
        try { metrics.eval = await evaluate(opt.eval); } catch (e) { metrics.errors.push(`--eval: ${e.message}`); }
    }
    for (const [x, y] of opt.click) {
        for (const type of ['mousePressed', 'mouseReleased']) {
            await cdp.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 });
        }
        await sleep(100);
    }
    await sleep(opt.start * 1000);
    for (let i = 0; i < opt.frames; i++) {
        if (i) await sleep(opt.every * 1000);
        const shot = await cdp.send('Page.captureScreenshot', { format: 'png' });
        const file = path.join(opt.out, `frame_${String(i).padStart(3, '0')}.png`);
        fs.writeFileSync(file, Buffer.from(shot.data, 'base64'));
        metrics.frames.push(path.basename(file));
    }
    if (opt.bench) {
        try { metrics.bench = await evaluate('Promise.resolve(Debug3D.bench())'); } catch (e) { metrics.errors.push(`bench: ${e.message}`); }
    }
    try { metrics.game = await evaluate('window.__metrics || null'); } catch { /* optional */ }

    if (metrics.frames.length > 1) {
        const files = metrics.frames.map(f => path.join(opt.out, f));
        const r = spawnSync('magick', ['montage', ...files, '-tile', '4x', '-geometry', '480x270+2+2',
            path.join(opt.out, 'sheet.png')], { stdio: 'ignore' });
        if (r.status === 0) metrics.sheet = 'sheet.png';
    }

    console.log(`capture: ${metrics.frames.length} frame(s) -> ${opt.out}` +
        (metrics.gpu ? ` | GPU: ${metrics.gpu.renderer}` : '') +
        (metrics.bench ? ` | bench: ${JSON.stringify(metrics.bench)}` : '') +
        (metrics.errors.length ? ` | errors: ${metrics.errors.length}` : ''));
    for (const e of metrics.errors.slice(0, 10)) console.log(`  error: ${e}`);
    if (!metrics.frames.length) finish(1, 'no frames');
    finish(metrics.errors.length && !opt.allowErrors ? 1 : 0);
}

main().catch(e => finish(1, e && e.stack || String(e)));
