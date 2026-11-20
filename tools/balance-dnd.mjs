// tools/balance-dnd.mjs — PT 2026-11-20: the balance of the «Зоны» fight under the D&D 5 rules, by the
// kit bots (tools/brawl-sim.mjs: they read the enemy as a careful player would). The user's targets:
// against the Shnyr with bare fists about 10% of fights won, the strongest kit no more than 45%; the
// Rotter about the same. Steps: 1) the enemy's numbers (hit points, his damage factor) so that fists
// win ~10%; 2) each kit's D&D damage factor (the blows' «× D&D», dmul) so that it wins 25..45%;
// 3) the Rotter's numbers with those kits; 4) the deep tiers: each enemy so that the best kit wins
// ~40%. Writes ItemsData.js (dmul, through the editor's format) and prints BRAWL_DND_STATS to paste.
//   node tools/balance-dnd.mjs [--write] [--n 150]
import fs from 'node:fs';
import path from 'node:path';
import url from 'node:url';
import vm from 'node:vm';
import { loadScripts } from '../tests/browser-scripts.mjs';
import { simKit } from './brawl-sim.mjs';
import { formatItems, validateItems } from '../_utils/items/items-format.mjs';

const ROOT = path.resolve(path.dirname(url.fileURLToPath(import.meta.url)), '..');
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const N = Number(arg('--n', 150)), WRITE = process.argv.includes('--write'), ONLY = arg('--only', '');
const { get } = loadScripts(['js/Constants.js', 'js/ItemsData.js', 'js/BrawlData.js', 'js/Brawl.js']);
const B = get('Brawl'), S = get('BRAWL_DND_STATS'), K = get('BRAWL_KITS'), E = get('BRAWL_ENEMIES');
B.tuning = Object.assign({}, B.params(), { dnd: 1 });
const kits = Object.keys(K).filter(k => !/набора нет/.test(K[k].trait || ''));
const base = {};          // each blow's «Зоны» multiplier: the factor scales it
for (const k of kits) base[k] = K[k].stances.map(st => st.blows.map(b => (b.mul == null ? 1 : b.mul)));
const setFactor = (k, f) => K[k].stances.forEach((st, i) => st.blows.forEach((b, j) => { b.dmul = Math.round(base[k][i][j] * f * 100) / 100; }));
const win = (e, k, n) => simKit(B, e, k, n || N).win;
const pct = (x) => Math.round(x * 100) + '%';

// fists: two punches are two unarmed strikes (1 + Сила each), not one and a half of them
const FISTS = 'fists+fists';
K[FISTS].stances.forEach((st, i) => st.blows.forEach((b, j) => { base[FISTS][i][j] = 1; }));
setFactor(FISTS, 1);
for (const k of kits) if (k !== FISTS) setFactor(k, 1);

// 1) the enemy's hit points and damage factor: fists win about `target`
function fitEnemy(e, target, kit) {
    let best = null;
    for (const hp of [16, 20, 24, 28, 32, 38, 44, 50, 58]) {
        for (const dmg of [1, 1.4, 1.8, 2.2, 2.6, 3, 3.5, 4, 4.5]) {
            Object.assign(S[e], { hp, dmg });
            const w = win(e, kit, 120);
            const score = Math.abs(w - target) + Math.abs(hp - 22) * 0.002;
            if (!best || score < best.score) best = { hp, dmg, w, score };
        }
    }
    Object.assign(S[e], { hp: best.hp, dmg: best.dmg });
    return best;
}

// 2) a kit's factor: its best stance wins inside [lo, hi] (aim at the middle)
function fitKit(e, k, lo, hi) {
    let a = 0.15, b = 2.5, f = 1;
    setFactor(k, f);
    let w = win(e, k);
    if (w >= lo && w <= hi) return { f, w };
    for (let it = 0; it < 9; it++) {
        if (w > hi) b = f; else a = f;
        f = (a + b) / 2;
        setFactor(k, f);
        w = win(e, k);
        if (w >= lo && w <= hi) break;
    }
    return { f: Math.round(f * 100) / 100, w };
}

const table = (enemies) => {
    const rows = kits.map(k => [k, ...enemies.map(e => { const r = simKit(B, e, k, N), max = B.start(e, {}).hero.hpMax; return pct(r.win) + ' ' + pct(r.hpLost / max) + ' ' + r.rounds.toFixed(1); })]);
    rows.sort((x, y) => parseInt(y[1]) - parseInt(x[1]));
    console.log('kit'.padEnd(16) + enemies.map(e => (e + ': win, HP lost, exchanges').padEnd(30)).join(''));
    for (const r of rows) console.log(r[0].padEnd(16) + r.slice(1).map(x => x.padEnd(30)).join(''));
};

console.log('1) Shnyr for fists ~10%');
const sh = fitEnemy('shnyr', 0.10, FISTS);
console.log('   shnyr hp ' + sh.hp + ', dmg ×' + sh.dmg + ': fists ' + pct(sh.w));
console.log('2) every kit against the Shnyr: 25..45%');
const factors = {};
for (const k of kits) {
    if (k === FISTS) { factors[k] = 1; continue; }
    const r = fitKit('shnyr', k, 0.25, 0.45);
    factors[k] = r.f;
    console.log('   ' + k.padEnd(16) + ' × ' + r.f + ' → ' + pct(r.w));
}
// 3) the Rotter: fists ~10% and as many kits as can be inside the band, on a few telling kits
console.log('3) Rotter: fists ~10%, the kits in the band');
const band = (w, lo, hi) => (w < lo ? lo - w : w > hi ? w - hi : 0);
const PROBE = ['swords+fists', 'swords+shields', 'axes2h', 'knives+knives', 'mauls', 'polearms', 'shovel'];
let ro = null;
for (const hp of [40, 46, 52, 58, 64, 70]) for (const dmg of [2.6, 3, 3.5, 4, 4.5, 5]) {
    Object.assign(S.rotter, { hp, dmg });
    const f = win('rotter', FISTS, 100), ws = PROBE.map(k => win('rotter', k, 60));
    const score = Math.abs(f - 0.12) * 3 + ws.reduce((a, w) => a + band(w, 0.2, 0.55), 0) / PROBE.length;
    if (!ro || score < ro.score) ro = { hp, dmg, f, score, ws };
}
Object.assign(S.rotter, { hp: ro.hp, dmg: ro.dmg });
console.log('   rotter hp ' + ro.hp + ', dmg ×' + ro.dmg + ': fists ' + pct(ro.f) + '; ' + PROBE.map((k, i) => k + ' ' + pct(ro.ws[i])).join(', '));
// 3b) each kit's factor once more, against both: the Shnyr 25..45%, the Rotter 20..50%
console.log('3b) kits against both');
for (const k of kits) {
    if (k === FISTS) continue;
    let best = null;
    for (const m of [0.7, 0.8, 0.9, 1, 1.12, 1.25, 1.4]) {
        const f = Math.round(factors[k] * m * 100) / 100;
        setFactor(k, f);
        const a = win('shnyr', k, 80), r = win('rotter', k, 80);
        const score = band(a, 0.25, 0.45) * 1.5 + band(r, 0.2, 0.5);
        if (!best || score < best.score - 0.005) best = { f, a, r, score };
    }
    factors[k] = best.f;
    setFactor(k, best.f);
    console.log('   ' + k.padEnd(16) + ' × ' + best.f + ' → shnyr ' + pct(best.a) + ', rotter ' + pct(best.r));
}
if (!ONLY) {
    console.log('4) the deep tiers: the best kit ~40%');
    for (const e of ['warden', 'chained', 'faceless', 'drowned', 'communicant', 'scribe', 'executioner', 'gatekeeper', 'renye', 'collector', 'judge']) {
        let best = null;
        for (const hp of [16, 20, 24, 28, 34, 40, 48, 56]) for (const dmg of [1, 1.5, 2, 2.5, 3, 3.5]) {
            Object.assign(S[e], { hp, dmg });
            const top = Math.max(...['swords+shields', 'axes2h', 'knives+knives', 'polearms'].map(k => win(e, k, 50)));
            const score = Math.abs(top - (E[e].boss ? 0.35 : 0.42));
            if (!best || score < best.score) best = { hp, dmg, top, score };
        }
        Object.assign(S[e], { hp: best.hp, dmg: best.dmg });
        console.log('   ' + e.padEnd(12) + ' hp ' + best.hp + ', dmg ×' + best.dmg + ': best kit ~' + pct(best.top));
    }
}
console.log('\nFINAL (N=' + N + ')');
table(['shnyr', 'rotter']);
console.log('\nBRAWL_DND_STATS:');
for (const [k, v] of Object.entries(S)) console.log('    ' + k + ': ' + JSON.stringify(v).replace(/"(\w+)":/g, '$1: ').replace(/,/g, ', ') + ',');

if (WRITE) {
    const FILE = path.join(ROOT, 'js/ItemsData.js'), ctx = {};
    vm.createContext(ctx);
    vm.runInContext(fs.readFileSync(FILE, 'utf8').replace(/^const ITEM_DB =/m, 'globalThis.ITEM_DB ='), ctx);
    const db = JSON.parse(JSON.stringify(ctx.ITEM_DB));
    for (const kit of db.kits) {
        if (!(kit.id in factors)) continue;
        const k = K[kit.id];
        kit.stances.forEach((st, i) => st.blows.forEach((b, j) => { b.dmul = k.stances[i].blows[j].dmul; }));
    }
    const v = validateItems(db);
    if (!v.ok) { console.error('ItemsData: ' + v.where + ': ' + v.error); process.exit(1); }
    fs.writeFileSync(FILE, formatItems(db));
    console.log('\nItemsData.js: × D&D written for ' + Object.keys(factors).length + ' kits');
}
