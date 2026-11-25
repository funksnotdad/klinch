// levels-format.mjs — the hand edits of the levels (js/LevelEditsData.js, LEVEL_EDITS): checked and
// written by the level editor (/_utils/levels/). Shared by the server (save-levels.mjs) and the tests.
// A tier's edits: { del, mod, add, lightDel, lightMod, lightAdd } — see js/LevelEdits.js.

export const TIERS = ['1', '2', '3', '4', '5'];
const MODEL_PATH = /^assets\/models\/(?:[A-Za-z0-9_.-]+\/)*[A-Za-z0-9_.-]+\.(?:glb|fbx)$/i;
const KIND = /^[a-z][a-z0-9_]{1,30}$/;
const KEY = /^[A-Za-z][A-Za-z0-9_]*@-?\d+,-?\d+:[-0-9.]*,[-0-9.]*:[-0-9.]*(?:#\d+)?$/;

const round = (v, n) => { const k = 10 ** n, x = Math.round(v * k) / k; return Object.is(x, -0) ? 0 : x; };
const num = (v, lo, hi) => typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi;
const int = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;

/** A prop record, cleaned: { ok, rec } or { ok: false, error }. */
export function cleanProp(p) {
    if (!p || typeof p !== 'object') return { ok: false, error: 'предмет не объект' };
    const { t } = p;
    if (typeof t !== 'string' || !KIND.test(t)) return { ok: false, error: 'неизвестный вид предмета: ' + t };
    if (!int(p.i, 0, 999) || !int(p.j, 0, 999)) return { ok: false, error: t + ': клетка вне карты' };
    const rec = { t, i: p.i, j: p.j, dx: round(p.dx || 0, 3), dy: round(p.dy || 0, 3) };
    if (!num(rec.dx, -8, 8) || !num(rec.dy, -8, 8)) return { ok: false, error: t + ': сдвиг больше 8 клеток' };
    const r = p.r == null ? 0 : p.r;
    if (!int(r, 0, 3)) return { ok: false, error: t + ': поворот к стене 0..3' };
    rec.r = r;
    for (const [k, lo, hi] of [['h', 0, 4000], ['l', 0, 6000], ['w', 0, 6000], ['n', 0, 200], ['v', 0, 1]]) {
        if (p[k] == null) continue;
        if (!num(p[k], lo, hi)) return { ok: false, error: t + ': ' + k + ' вне ' + lo + '..' + hi };
        rec[k] = round(p[k], 3);
    }
    if (p.a != null) { if (!num(p.a, -360, 360)) return { ok: false, error: t + ': угол -360..360' }; if (round(p.a, 1)) rec.a = round(p.a, 1); }
    if (p.s != null) { if (!num(p.s, 0.05, 20)) return { ok: false, error: t + ': масштаб 0.05..20' }; if (round(p.s, 3) !== 1) rec.s = round(p.s, 3); }
    if (p.y != null) { if (!num(p.y, -500, 4000)) return { ok: false, error: t + ': высота -500..4000' }; if (round(p.y, 1)) rec.y = round(p.y, 1); }
    if (t === 'model') {
        if (typeof p.src !== 'string' || !MODEL_PATH.test(p.src)) return { ok: false, error: 'модель: путь assets/models/….glb или .fbx' };
        rec.src = p.src;
    }
    return { ok: true, rec };
}

/** A light record, cleaned. */
export function cleanLight(l) {
    if (!l || typeof l !== 'object') return { ok: false, error: 'свет не объект' };
    if (!int(l.i, 0, 999) || !int(l.j, 0, 999)) return { ok: false, error: 'свет: клетка вне карты' };
    const rec = { i: l.i, j: l.j, dx: round(l.dx || 0, 1), dy: round(l.dy || 0, 1) };
    if (!num(rec.dx, -6000, 6000) || !num(rec.dy, -6000, 6000)) return { ok: false, error: 'свет: сдвиг' };
    if (l.h != null) { if (!num(l.h, 0, 4000)) return { ok: false, error: 'свет: высота 0..4000' }; rec.h = round(l.h, 1); }
    if (l.scale != null) { if (!num(l.scale, 0, 10)) return { ok: false, error: 'свет: сила 0..10' }; rec.scale = round(l.scale, 2); }
    if (l.color != null) { if (!int(l.color, 0, 0xffffff)) return { ok: false, error: 'свет: цвет' }; rec.color = l.color; }
    if (l.off) rec.off = true;
    return { ok: true, rec };
}

const list = (v, what) => {
    if (v == null) return { ok: true, v: [] };
    return Array.isArray(v) && v.length <= 20000 ? { ok: true, v } : { ok: false, error: what + ': нужен список' };
};

/** The whole LEVEL_EDITS, cleaned: { ok, value } or { ok: false, error, where }. */
export function cleanEdits(edits) {
    const out = {};
    if (!edits || typeof edits !== 'object' || Array.isArray(edits)) return { ok: false, error: 'правки: нужен объект по ярусам' };
    for (const tier of Object.keys(edits)) {
        const fail = (error) => ({ ok: false, error, where: 'ярус ' + tier });
        if (!TIERS.includes(tier)) return fail('неизвестный ярус');
        const ed = edits[tier] || {}, o = {};
        for (const [k, clean] of [['add', cleanProp], ['lightAdd', cleanLight]]) {
            const l = list(ed[k], k);
            if (!l.ok) return fail(l.error);
            o[k] = [];
            for (const x of l.v) { const c = clean(x); if (!c.ok) return fail(c.error); o[k].push(c.rec); }
        }
        for (const k of ['del', 'lightDel']) {
            const l = list(ed[k], k);
            if (!l.ok) return fail(l.error);
            if (l.v.some(x => typeof x !== 'string' || !KEY.test(x))) return fail(k + ': неверный ключ');
            o[k] = [...new Set(l.v)];
        }
        for (const [k, clean] of [['mod', cleanProp], ['lightMod', cleanLight]]) {
            if (ed[k] != null && (typeof ed[k] !== 'object' || Array.isArray(ed[k]))) return fail(k + ': нужен объект');
            o[k] = {};
            for (const key of Object.keys(ed[k] || {})) {
                if (!KEY.test(key)) return fail(k + ': неверный ключ ' + key);
                const c = clean(ed[k][key]);
                if (!c.ok) return fail(c.error);
                o[k][key] = c.rec;
            }
        }
        const empty = !o.add.length && !o.lightAdd.length && !o.del.length && !o.lightDel.length && !Object.keys(o.mod).length && !Object.keys(o.lightMod).length;
        if (!empty) out[tier] = o;
    }
    return { ok: true, value: out };
}

const HEADER = `// LevelEditsData.js — the hand edits of the levels by tier (LevelEdits.js lays them over the generated
// levels). Written whole by the level editor (/_utils/levels/) — edit there, not here.

/** @type {Record<string, any>} */
`;

/** js/LevelEditsData.js, whole. */
export function formatEdits(edits) {
    const tiers = Object.keys(edits).sort(), lines = [];
    for (const tier of tiers) {
        const o = edits[tier], ls = [];
        const arr = (name, items, one) => { if (items.length) ls.push('        ' + name + ': [\n' + items.map(x => '            ' + one(x)).join(',\n') + '\n        ]'); };
        const obj = (name, m) => { const ks = Object.keys(m); if (ks.length) ls.push('        ' + name + ': {\n' + ks.map(k => '            ' + JSON.stringify(k) + ': ' + JSON.stringify(m[k])).join(',\n') + '\n        }'); };
        arr('add', o.add, x => JSON.stringify(x));
        obj('mod', o.mod);
        arr('del', o.del, x => JSON.stringify(x));
        arr('lightAdd', o.lightAdd, x => JSON.stringify(x));
        obj('lightMod', o.lightMod);
        arr('lightDel', o.lightDel, x => JSON.stringify(x));
        lines.push('    ' + tier + ': {\n' + ls.join(',\n') + '\n    }');
    }
    return HEADER + 'const LEVEL_EDITS = {\n' + (lines.length ? lines.join(',\n') + '\n' : '') + '};\n';
}
