// tools/audio.mjs: the user's sound library (../Assets/AUDIO, bought packs) and what the game takes from it.
//
//   node tools/audio.mjs index     catalog every sound (one copy per sound: MP3 over WAV and OGG, stereo
//                                  over mono), its length and channels (ffprobe), and where the game uses it
//                                  -> ../Assets/AUDIO/INDEX.html (listen in a browser) and INDEX.md (Obsidian)
//   node tools/audio.mjs import    the picks (tools/audio-picks.json: game file <- library file) into
//                                  assets/sounds: re-encoded MP3, levelled by kind (music, ambience, effect)
//   node tools/audio.mjs import --force    re-encode even the files already there
//
// The library is not in the repo (3 GB, licensed per buyer); assets/sounds holds only what the game plays.
// Needs ffmpeg and ffprobe in PATH.
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const run = promisify(execFile);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const LIB = path.resolve(ROOT, '..', 'Assets', 'AUDIO');
const PICKS = path.join(ROOT, 'tools', 'audio-picks.json');
const OUT = path.join(ROOT, 'assets', 'sounds');

// Levels by kind: integrated loudness for the long beds, peak for the short effects (loudness of a
// 0.3 s click means little).
const KIND = {
    music: { lufs: -20, args: ['-ac', '2', '-ar', '44100', '-q:a', '5'] },
    ambience: { lufs: -24, args: ['-ac', '2', '-ar', '44100', '-q:a', '6'] },
    sfx: { peak: -2, args: ['-ac', '1', '-ar', '44100', '-q:a', '4'] },
    ui: { peak: -6, args: ['-ac', '1', '-ar', '44100', '-q:a', '5'] },
    voice: { peak: -3, args: ['-ac', '1', '-ar', '44100', '-q:a', '4'] }
};

const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap(e => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? walk(p) : [p];
});
const rel = (p) => path.relative(LIB, p).split(path.sep).join('/');

// One entry per sound: the MP3 when the pack has one, else the OGG, else the WAV; stereo over mono.
function library() {
    const files = walk(LIB).filter(p => /\.(mp3|ogg|wav)$/i.test(p)).map(rel);
    // the same sound in the pack's MP3, OGG and WAV trees (folder names differ between them: «SFX (Mp3
    // 320)» and «SFX»): the pack and the name, without spaces, case and a trailing «ambient»
    const key = (f) => {
        const parts = f.split('/'), name = parts[parts.length - 1].replace(/\.(mp3|ogg|wav)$/i, '').toLowerCase().replace(/[^a-z0-9]/g, '');
        return parts[0] + '/' + name.replace(/ambient$/, '');
    };
    const rank = (f) => (/\.mp3$/i.test(f) ? 0 : /\.ogg$/i.test(f) ? 1 : 2) + (/\/Mono\//.test(f) ? 3 : 0);
    const best = new Map();
    for (const f of files) {
        const k = key(f), cur = best.get(k);
        if (!cur || rank(f) < rank(cur)) best.set(k, f);
    }
    return [...best.values()].sort((a, b) => a.localeCompare(b));
}

async function probe(file) {
    try {
        const { stdout } = await run('ffprobe', ['-v', 'quiet', '-print_format', 'json', '-show_format', '-show_streams', path.join(LIB, file)]);
        const j = JSON.parse(stdout), s = (j.streams || []).find(x => x.codec_type === 'audio') || {};
        return { sec: Math.round(Number(j.format.duration) * 10) / 10, ch: s.channels || 0, kb: Math.round(fs.statSync(path.join(LIB, file)).size / 1024) };
    } catch (e) {
        return { sec: 0, ch: 0, kb: 0, error: String(e.message || e).slice(0, 80) };
    }
}

async function pool(items, n, fn) {
    const out = new Array(items.length);
    let next = 0;
    await Promise.all(Array.from({ length: n }, async () => {
        while (next < items.length) { const k = next++; out[k] = await fn(items[k], k); }
    }));
    return out;
}

const picks = () => (fs.existsSync(PICKS) ? JSON.parse(fs.readFileSync(PICKS, 'utf8')).files : {});
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const mmss = (sec) => Math.floor(sec / 60) + ':' + String(Math.round(sec % 60)).padStart(2, '0');

async function index() {
    const list = library();
    const cachePath = path.join(LIB, 'index.json');
    const cache = fs.existsSync(cachePath) ? JSON.parse(fs.readFileSync(cachePath, 'utf8')) : {};
    const info = await pool(list, 8, async (f) => cache[f] && cache[f].kb === Math.round(fs.statSync(path.join(LIB, f)).size / 1024) ? cache[f] : probe(f));
    const data = Object.fromEntries(list.map((f, k) => [f, info[k]]));
    fs.writeFileSync(cachePath, JSON.stringify(data, null, 1));
    // where the game plays each library file
    const used = {};
    for (const [dest, p] of Object.entries(picks())) (used[p.src] = used[p.src] || []).push(dest.replace('assets/sounds/', '') + (p.role ? ': ' + p.role : ''));
    // groups: pack / folder
    const groups = new Map();
    for (const f of list) {
        const parts = f.split('/'), g = parts.slice(0, -1).filter(x => !/^(mp3|ogg|wav|stereo)$/i.test(x)).map(x => x.replace(/ ?\((mp3 320|mp3)\)/i, '')).join(' / ');
        if (!groups.has(g)) groups.set(g, []);
        groups.get(g).push(f);
    }
    const total = list.reduce((a, f) => a + data[f].sec, 0), nUsed = list.filter(f => used[f]).length;
    // INDEX.md
    let md = '# Звуковая библиотека\n\nСобрано tools/audio.mjs index (Klinch). Звуков: ' + list.length + ', общая длина ' + Math.round(total / 60) + ' мин; в игре: ' + nUsed + '. Слушать: INDEX.html в браузере. Отбор для игры: Klinch/tools/audio-picks.json.\n';
    for (const [g, fs_] of groups) {
        md += '\n## ' + g + ' (' + fs_.length + ')\n\n| файл | длина | каналы | в игре |\n|---|---|---|---|\n';
        for (const f of fs_) md += '| ' + path.basename(f) + ' | ' + mmss(data[f].sec) + ' | ' + data[f].ch + ' | ' + (used[f] || []).join('; ') + ' |\n';
    }
    fs.writeFileSync(path.join(LIB, 'INDEX.md'), md);
    // INDEX.html: every sound with a player, a filter and "only what the game uses"
    const rows = [...groups].map(([g, fs_]) => '<section><h2>' + esc(g) + ' <small>' + fs_.length + '</small></h2>' + fs_.map(f =>
        '<div class="r' + (used[f] ? ' u' : '') + '" data-k="' + esc((f + ' ' + (used[f] || []).join(' ')).toLowerCase()) + '"><button data-src="' + esc(encodeURI(f)) + '">▶</button><span class="n">' + esc(path.basename(f).replace(/\.(mp3|ogg|wav)$/i, '')) +
        '</span><span class="d">' + mmss(data[f].sec) + '</span><span class="g">' + esc((used[f] || []).join('; ')) + '</span></div>').join('') + '</section>').join('');
    const html = '<!doctype html><html lang="ru"><meta charset="utf-8"><title>Звуки Клинча</title><style>' +
        'body{font:14px system-ui,sans-serif;background:#16130f;color:#e6d5b8;margin:0;padding:16px 24px}h1{font-size:20px;color:#e0a35a}h2{font-size:15px;color:#e0a35a;margin:22px 0 6px}small{color:#8a7c6a}' +
        '.bar{position:sticky;top:0;background:#16130f;padding:8px 0;display:flex;gap:12px;align-items:center}input[type=search]{flex:1;max-width:420px;padding:6px 10px;background:#221c16;color:#e6d5b8;border:1px solid #6b5434;border-radius:6px}' +
        '.r{display:flex;gap:10px;align-items:center;padding:2px 0;border-bottom:1px solid #241e18}.r.u .n{color:#f0dcb4;font-weight:600}.n{min-width:320px}.d{color:#8a7c6a;width:48px}.g{color:#c9a07a}' +
        'button{background:#2c2420;color:#e0a35a;border:1px solid #6b5434;border-radius:4px;width:30px;cursor:pointer}button.on{background:#e0a35a;color:#16130f}.hide{display:none}</style>' +
        '<h1>Звуки Клинча</h1><p>' + list.length + ' звуков, ' + Math.round(total / 60) + ' мин. Выделены ' + nUsed + ', что играет игра (справа: файл игры и где звучит).</p>' +
        '<div class="bar"><input type="search" placeholder="поиск: dungeon, step, дверь..."><label><input type="checkbox" id="only"> только то, что в игре</label></div>' + rows +
        '<script>const a=new Audio();let cur=null;document.addEventListener("click",e=>{const b=e.target.closest("button[data-src]");if(!b)return;if(cur===b&&!a.paused){a.pause();b.classList.remove("on");return}' +
        'if(cur)cur.classList.remove("on");a.src=b.dataset.src;a.play();b.classList.add("on");cur=b});a.onended=()=>cur&&cur.classList.remove("on");' +
        'const q=document.querySelector("input[type=search]"),o=document.getElementById("only");const f=()=>{const t=q.value.toLowerCase().trim();document.querySelectorAll(".r").forEach(r=>r.classList.toggle("hide",(o.checked&&!r.classList.contains("u"))||(t&&!r.dataset.k.includes(t))));' +
        'document.querySelectorAll("section").forEach(s=>s.classList.toggle("hide",!s.querySelector(".r:not(.hide)")))};q.oninput=f;o.onchange=f;</script></html>';
    fs.writeFileSync(path.join(LIB, 'INDEX.html'), html);
    console.log('index: ' + list.length + ' sounds, ' + Math.round(total / 60) + ' min, used ' + nUsed + ' -> ' + rel(path.join(LIB, 'INDEX.html')) + ', INDEX.md');
}

// Loudness of the long beds in two passes (measure, then a linear gain); effects by their peak.
// max (s): the effect cut there with a short fade (a long tail of a door, a whisper).
async function encode(dest, pick) {
    const { src, kind, max } = pick, input = path.join(LIB, src), output = path.join(ROOT, dest);
    if (pick.copy) {
        fs.copyFileSync(input, output);
        return;
    }
    if (pick.encodeArgs) {
        await run('ffmpeg', ['-hide_banner', '-y', '-i', input, ...pick.encodeArgs, output], { maxBuffer: 1 << 24 });
        return;
    }
    const k = KIND[kind] || KIND.sfx, cut = max ? ['-t', String(max)] : [];
    let filter = '';
    if (k.lufs != null) {
        const { stderr } = await run('ffmpeg', ['-hide_banner', '-i', input, '-af', 'loudnorm=I=' + k.lufs + ':TP=-1.5:LRA=11:print_format=json', '-f', 'null', '-'], { maxBuffer: 1 << 24 });
        const m = JSON.parse(stderr.match(/\{[^{}]*"target_offset"[^{}]*\}/)[0]);
        filter = 'loudnorm=I=' + k.lufs + ':TP=-1.5:LRA=11:linear=true:measured_I=' + m.input_i + ':measured_TP=' + m.input_tp + ':measured_LRA=' + m.input_lra + ':measured_thresh=' + m.input_thresh + ':offset=' + m.target_offset;
    } else {
        const { stderr } = await run('ffmpeg', ['-hide_banner', '-i', input, '-af', 'volumedetect', '-f', 'null', '-'], { maxBuffer: 1 << 24 });
        const peak = Number((stderr.match(/max_volume: (-?[\d.]+) dB/) || [])[1] || 0);
        filter = 'volume=' + (k.peak - peak).toFixed(1) + 'dB';
    }
    if (max) filter += ',afade=t=out:st=' + Math.max(0, max - 0.2).toFixed(2) + ':d=0.2';
    await run('ffmpeg', ['-hide_banner', '-y', '-i', input, ...cut, '-af', filter, '-map_metadata', '-1', '-c:a', 'libmp3lame', ...k.args, output], { maxBuffer: 1 << 24 });
}

async function importPicks(force) {
    const all = Object.entries(picks());
    let done = 0, skipped = 0;
    const missing = all.filter(([, p]) => !fs.existsSync(path.join(LIB, p.src)));
    if (missing.length) { console.error('нет в библиотеке:\n' + missing.map(([d, p]) => '  ' + d + ' <- ' + p.src).join('\n')); process.exit(1); }
    fs.mkdirSync(OUT, { recursive: true });
    await pool(all, 6, async ([dest, p]) => {
        if (!force && fs.existsSync(path.join(ROOT, dest))) { skipped++; return; }
        await encode(dest, p);
        done++;
    });
    const kb = all.reduce((a, [d]) => a + fs.statSync(path.join(ROOT, d)).size / 1024, 0);
    console.log('import: ' + done + ' encoded, ' + skipped + ' kept, ' + all.length + ' files, ' + (kb / 1024).toFixed(1) + ' MB in assets/sounds');
}

const cmd = process.argv[2];
if (cmd === 'index') await index();
else if (cmd === 'import') { await importPicks(process.argv.includes('--force')); await index(); }
else { console.log('node tools/audio.mjs index | import [--force]'); process.exit(2); }
