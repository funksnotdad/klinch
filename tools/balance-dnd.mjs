// tools/balance-dnd.mjs — the balance of the «Зоны» fight under the D&D 5 rules against the first
// tier's ordinary enemies, by the kit bots (tools/brawl-sim.mjs: they read the enemy as a careful player
// would). The user's targets of 2026-11-22: bare fists win 40..45% against the Shnyr and the Rotter, a
// one-handed weapon 45..50%, and so on up the gear, the strongest kit about 70%; the Shnyr no longer
// takes the hero in two or three blows. The deep tiers are not touched (they stay harder: the hero comes
// there better equipped, armor to come), nor are the kits' own factors (ItemsData dmul), which the deep
// tiers share; the masters of the tiers are tuned apart.
// Steps: 1) (only --fit-enemies: 2026-11-25 the author set the hit points himself, 15 and 20) each enemy's hit points
// and damage factor so that fists win their target in about ten exchanges;
// 2) for each enemy and kit, how much of the kit's blows he takes (BRAWL_DND_VS) so that the kit wins
// its share of the ladder; 3) the table: every enemy × every kit.
//   node tools/balance-dnd.mjs [--write] [--n 200] [--fast] [--fit-enemies] [--skip-kits] [--enemies shnyr,rotter]
//   --write   BrawlData.js (the enemies' stat lines and BRAWL_DND_VS), .gemdeff/research/balance-dnd.md
import fs from 'node:fs';
import path from 'node:path';
import url from 'node:url';
import { loadScripts } from '../tests/browser-scripts.mjs';
import { simKit } from './brawl-sim.mjs';

const ROOT = path.resolve(path.dirname(url.fileURLToPath(import.meta.url)), '..');
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const N = Number(arg('--n', 200)), WRITE = process.argv.includes('--write'), FAST = process.argv.includes('--fast');
const { get } = loadScripts(['js/Constants.js', 'js/ItemsData.js', 'js/BrawlData.js', 'js/Brawl.js']);
const B = get('Brawl'), S = get('BRAWL_DND_STATS'), K = get('BRAWL_KITS'), E = get('BRAWL_ENEMIES'), VS = get('BRAWL_DND_VS');
B.tuning = Object.assign({}, B.params(), { dnd: 1 });
const kits = Object.keys(K).filter(k => !/набора нет/.test(K[k].trait || ''));
const ENEMIES = String(arg('--enemies', 'shnyr,rotter')).split(',');      // the first tier's ordinary enemies
const FISTS = 'fists+fists';

// The user's ladder: what each kit should win against each of them.
const TARGET = (k) => {
    // 2026-11-25 the author: the Shnyr of 15 and the Rotter of 20 hit points with harder blows (it was 43% for the
    // fists), swords and axes harder (dmul of their blows x1.25, with a shield x1.17)
    if (k === FISTS) return 0.61;
    if (k === 'swords2h') return 0.90;                                  // the strongest
    if (k === 'axes2h') return 0.86;
    if (k === 'swords+fists' || k === 'axes+fists') return 0.73;
    if (k === 'swords+shields' || k === 'axes+shields') return 0.84;
    if (['swords+swords', 'axes+axes', 'swords+axes', 'swords+knives', 'axes+knives'].includes(k)) return 0.80;
    if (k === 'shields+fists') return 0.66;                             // a shield and a bare fist
    if (k === 'shovel') return 0.69;                                    // an improvised two-hander
    if (/\+fists$/.test(k)) return 0.63;                                // a one-handed weapon, the other hand free
    if (/\+shields$/.test(k)) return 0.78;                              // a weapon and a shield
    if (k === 'polearms' || k === 'mauls') return 0.78;
    return 0.71;                                                        // two weapons
};
const win = (e, k, n) => simKit(B, e, k, n || N).win;
const pct = (x) => Math.round(x * 100) + '%';

// 1) each enemy: fists ~43%. For each damage factor his hit points by bisection (the win falls as they
// rise); of those, the one whose fight lasts closest to EXCHANGES
const EXCHANGES = Number(arg('--ex', 10)), HP_CAP = 120;
// 0) a stance without blows wins only by breaking his Стойкость on the guard: with a weapon (the parry)
// that alone beat the Shnyr in 55% of fights. His Стойкость (BRAWL_ENEMIES posture, % of his hit
// points) rises until such a turtle wins no more than TURTLE: whoever wants to win has to strike.
const TURTLE = 0.38, TURTLE_KITS = ['swords+fists', 'maces+fists', 'shields+fists', 'swords+shields', 'knives+shields'];
const turtle = (e) => Math.max(...TURTLE_KITS.map(k => {
    const r = simKit(B, e, k, FAST ? 60 : 150);
    return Math.max(0, ...r.all.filter(x => (K[k].stances.find(st => st.id === x.stance) || {}).a === 0).map(x => x.win));
}));
const fitPosture = (e) => {
    let x = null;
    for (const p of [50, 65, 80, 100, 125, 150, 200, 260].filter(x => x >= (E[e].posture || 50))) {
        E[e].posture = p;
        x = { p, w: turtle(e) };
        if (x.w <= TURTLE) break;
    }
    return x;
};
const posture = {};
if (process.argv.includes('--fit-enemies')) {
    console.log('1) bare fists ~' + pct(TARGET(FISTS)) + ', about ' + EXCHANGES + ' exchanges; a turtle no more than ' + pct(TURTLE));
    for (const e of ENEMIES) {
        delete VS[e];
        const p0 = fitPosture(e);
        console.log('   ' + e.padEnd(12) + ' Стойкость ' + p0.p + '% of hp: the turtle ' + pct(p0.w));
        let best = null;
        for (const dmg of FAST ? [0.8, 1.2, 1.8, 2.6] : [0.7, 0.9, 1.1, 1.3, 1.6, 2, 2.5, 3]) {
            let lo = 6, hi = HP_CAP, x = null;
            for (let it = 0; it < (FAST ? 5 : 7); it++) {
                const hp = Math.round((lo + hi) / 2);
                Object.assign(S[e], { hp, dmg });
                const r = simKit(B, e, FISTS, FAST ? 60 : N);
                x = { hp, dmg, w: r.win, ex: r.rounds };
                if (r.win > TARGET(FISTS)) lo = hp; else hi = hp;
            }
            if (Math.abs(x.w - TARGET(FISTS)) > 0.05) continue;         // out of reach under the cap
            const score = Math.abs(x.ex - EXCHANGES);
            if (!best || score < best.score) best = Object.assign(x, { score });
        }
        if (!best) { console.log('   ' + e + ': no fit'); continue; }
        Object.assign(S[e], { hp: best.hp, dmg: best.dmg });
        console.log('   ' + e.padEnd(12) + ' hp ' + String(best.hp).padStart(3) + ', dmg ×' + best.dmg + ': fists ' + pct(best.w) + ', ' + best.ex.toFixed(1) + ' exchanges');
        // his hit points moved: the turtle once more (and the fists again if his Стойкость had to rise)
        const p1 = fitPosture(e);
        if (p1.p !== p0.p) {
            let lo = 6, hi = HP_CAP, w = 0;
            for (let it = 0; it < 7; it++) {
                const hp = Math.round((lo + hi) / 2);
                S[e].hp = hp;
                w = win(e, FISTS, FAST ? 60 : N);
                if (w > TARGET(FISTS)) lo = hp; else hi = hp;
            }
            console.log('   ' + e.padEnd(12) + ' Стойкость ' + p1.p + '%, hp ' + S[e].hp + ': fists ' + pct(w) + ', the turtle ' + pct(turtle(e)));
        }
        posture[e] = E[e].posture;
    }
}

// 2) each enemy, each kit: the share of its blows he takes (bisection; the win rises with it)
if (!process.argv.includes('--skip-kits')) console.log('2) each kit against each enemy');
for (const e of process.argv.includes('--skip-kits') ? [] : ENEMIES) {
    const vs = VS[e] = {};
    for (const k of kits) {
        if (k === FISTS) continue;
        const t = TARGET(k);
        let lo = 0.2, hi = 4, f = 1, best = null;
        for (let it = 0; it < (FAST ? 6 : 9); it++) {
            vs[k] = Math.round(f * 100) / 100;
            const w = win(e, k, FAST ? 40 : N);
            if (!best || Math.abs(w - t) < Math.abs(best.w - t)) best = { f: vs[k], w };
            if (Math.abs(w - t) < 0.01) break;
            if (w > t) hi = f; else lo = f;
            f = (lo + hi) / 2;
        }
        vs[k] = best.f;
    }
    console.log('   ' + e.padEnd(12) + ' ' + kits.filter(k => k !== FISTS).map(k => k + ' ×' + vs[k]).join(', '));
}

// 3) the table: every enemy × every kit (the win; the exchanges; how many of his blows kill the hero)
console.log('\n3) the table (N=' + N + ')');
const rows = kits.map(k => ({ k, t: TARGET(k), r: ENEMIES.map(e => { const x = simKit(B, e, k, N); return { w: x.win, ex: x.rounds, hp: x.hpLost }; }) }));
rows.sort((a, b) => a.t - b.t || a.k.localeCompare(b.k));
const head = '| связка | цель | ' + ENEMIES.map(e => E[e].short).join(' | ') + ' |';
const line = (x) => '| ' + x.k + ' | ' + pct(x.t) + ' | ' + x.r.map(c => pct(c.w) + ' (' + c.ex.toFixed(1) + ')').join(' | ') + ' |';
const md = [head, '|' + ' --- |'.repeat(ENEMIES.length + 2), ...rows.map(line)].join('\n');
console.log(md);
// his blows: the average die of each, and how many of them the hero's hit points take
const blows = (e) => {
    const p = B.params(), s = B.start(e, { dnd: true }), seen = new Map();
    for (let k = 0; k < 40; k++) {
        B.plan(s); const pl = s.foe.plan;
        for (const x of pl.strikes) { const d = B.foeDice(x.dmg, S[e]); seen.set(d, Math.ceil(p.dndHeroHp / B.avgDice(d))); }
    }
    return [...seen].map(([d, n]) => d + ' (' + n + ' таких до смерти)').join(', ');
};
const blowText = ENEMIES.map(e => E[e].short + ': ' + blows(e) + '; Стойкость ' + (E[e].posture || B.params().foePosturePct) + '% хитов, оборона без ударов ' + pct(turtle(e))).join('; ');
console.log('\nудары врагов: ' + blowText);
const statLine = (x) => 'ac: ' + x.ac + ', hp: ' + x.hp + ', atk: ' + x.atk + ', dex: ' + x.dex + ', save: ' + x.save + ', dmg: ' + x.dmg;
console.log('\nBRAWL_DND_STATS:');
for (const e of ENEMIES) console.log('    ' + e + ': { ' + statLine(S[e]) + ' },');

if (WRITE) {
    const BD = path.join(ROOT, 'js/BrawlData.js');
    let src = fs.readFileSync(BD, 'utf8');
    const nl = src.includes('\r\n') ? '\r\n' : '\n';
    for (const e of ENEMIES) src = src.replace(new RegExp('(\\n    ' + e + ': \\{ )ac: .*\\}(,?)'), (m, a, b) => a + statLine(S[e]) + ' }' + b);
    // his Стойкость: the line of his BRAWL_ENEMIES entry that names his ai
    for (const e of Object.keys(posture)) {
        src = src.replace(new RegExp("(\\n[^\\n]*ai: '" + e + "', [^\\n]*)"), (m, ln) => /posture: \d+/.test(ln) ? ln.replace(/posture: \d+/, 'posture: ' + posture[e]) : ln.replace(/ armor: /, ' posture: ' + posture[e] + ', armor: '));
    }
    const body = Object.keys(VS).map(e => '    ' + e + ': {' + nl + Object.keys(VS[e]).map(k => "        '" + k + "': " + VS[e][k]).join(',' + nl) + nl + '    }').join(',' + nl);
    src = src.replace(/const BRAWL_DND_VS = \{[\s\S]*?\n\};/, 'const BRAWL_DND_VS = {' + nl + body + nl + '};');
    fs.writeFileSync(BD, src);
    const doc = path.join(ROOT, '.gemdeff/research/balance-dnd.md');
    fs.writeFileSync(doc, '# Баланс D&D, первый ярус, ' + new Date().toISOString().slice(0, 10) + '\n\n'
        + 'tools/balance-dnd.mjs: боты по связкам (лучшая стойка каждой), ' + N + ' боёв на стойку, правила D&D, герой 30 хитов, КД 13, без снадобий. '
        + 'С 25.11 по правкам автора от 23.11: Шнырь 15 хитов (было 32) и нож 1d6+1 (был 1d4), Гнилец 20 хитов (было 50), атака +5 (была +3), плевок 1d8+2 и размах 5d6+7 (были 1d6+1 и 3d8+4); мечи и топоры сильнее: множитель удара +25%, со щитом +17%. '
        + 'До этого цели автора от 22.11 были: кулаки 40..45% против Шныря и Гнильца, одноручное оружие 45..50%, и так далее по снаряжению, самая сильная связка около 70%. '
        + 'Глубокие ярусы и боссы не трогали: там сложнее, герой придёт лучше снаряжённым (будет броня). В скобках: разменов в бою.\n\n'
        + md + '\n\nУдары врагов: ' + blowText + '.\n');
    console.log('\nwritten: BrawlData.js (' + ENEMIES.length + ' enemies, BRAWL_DND_VS), research/balance-dnd.md');
}
