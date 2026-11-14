// items.js — the items editor (Клинч, /_utils/items/): categories, items, hand kits and their
// stances, and a balance table by bot fights (tools/brawl-sim.mjs) on the numbers being edited.
// The page works on a copy of ITEM_DB (js/ItemsData.js); «Сохранить» sends it to the editor
// server (POST /api/save-items), which checks it again and rewrites the file with a backup.
// The game's rules (Brawl.js, BrawlData.js) are loaded too: brawlIndex() re-reads the copy after
// every edit, so the stance previews and the fights use what is on the screen, saved or not.
import { FIELDS, STANCE_FIELDS, BLOW_FIELDS, validateItems } from './items-format.mjs';
import { simKit, ENEMIES } from '/tools/brawl-sim.mjs';

// The game's classic scripts declare these with top-level const: they live in the global lexical
// scope (a module sees the bare names), not on globalThis.
/* global ITEM_DB, Brawl, BRAWL_ITEMS, brawlIndex */
// @ts-ignore — classic-script globals
const G = { ITEM_DB, Brawl, BRAWL_ITEMS, brawlIndex, __toastT: 0 };
const API_NEEDED = 21;
const LETTERS = ['Z', 'X', 'C', 'V'];
const ENEMY_NAMES = { goblin: 'Гоблин', rotter: 'Гнилец', marauder: 'Мародёр' };
const ID = /^[a-z][a-z0-9_]*$/;
const KIT_ID = /^[a-z][a-z0-9_+]*$/;

const clone = (x) => JSON.parse(JSON.stringify(x));
const store = {
    get(k, d) { try { const v = localStorage.getItem('klinch.items.' + k); return v == null ? d : v; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('klinch.items.' + k, v); } catch (e) { /* storage blocked */ } }
};

let db = clone(G.ITEM_DB);
let saved = JSON.stringify(db);
const ui = {
    tab: store.get('tab', 'items'), cat: '*', item: db.items.length ? db.items[0].id : '', kit: db.kits.length ? db.kits[0].id : '',
    search: '', simN: 200, sim: null, simBusy: false, kitSim: null, serverOk: true
};
/** @type {{ el: HTMLElement, fn: () => string }[]} texts recomputed on every edit (stance previews) */
let previews = [];

// --- DOM helpers ------------------------------------------------------------------------

function h(tag, attrs, ...kids) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
        if (v == null || v === false) continue;
        if (k === 'class') el.className = v;
        else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
        else if (k === 'value') /** @type {any} */ (el).value = v;
        else if (k === 'checked') /** @type {any} */ (el).checked = !!v;
        else el.setAttribute(k, v === true ? '' : String(v));
    }
    for (const c of kids.flat(3)) if (c != null && c !== false) el.append(c instanceof Node ? c : String(c));
    return el;
}

function toast(text, bad) {
    const t = document.getElementById('toast');
    t.textContent = text;
    t.className = 'show' + (bad ? ' bad' : '');
    clearTimeout(G.__toastT);
    G.__toastT = setTimeout(() => { t.className = ''; }, bad ? 4500 : 2500);
}

const itemById = (id) => db.items.find(x => x.id === id);
const kitById = (id) => db.kits.find(x => x.id === id);
const catById = (id) => db.categories.find(x => x.id === id);
const holdable = () => db.items.filter(x => (x.hands || 0) > 0);
const itemName = (id) => (itemById(id) ? itemById(id).name : id);
const kitAutoId = (k) => k.hands.join('+');

// --- Edits, dirty state, validation -----------------------------------------------------

// After any edit: the rules re-read the copy, the previews and the header update.
function touch() {
    try { G.brawlIndex(db); } catch (e) { /* an invalid record: the header says what */ }
    for (const p of previews) { try { p.el.textContent = p.fn(); } catch (e) { p.el.textContent = '—'; } }
    status();
}

function status() {
    const el = document.getElementById('status'), dirty = JSON.stringify(db) !== saved, v = validateItems(db);
    el.className = !v.ok ? 'bad' : dirty ? 'dirty' : '';
    el.textContent = !ui.serverOk ? 'Сервер старый или не отвечает — перезапустите items.bat'
        : !v.ok ? '⚠ ' + (v.where ? v.where + ': ' : '') + v.error : dirty ? '● есть несохранённые правки' : 'всё сохранено в js/ItemsData.js';
    /** @type {HTMLButtonElement} */ (document.getElementById('btn-save')).disabled = !v.ok || !dirty;
    /** @type {HTMLButtonElement} */ (document.getElementById('btn-revert')).disabled = !dirty;
}

async function save() {
    const v = validateItems(db);
    if (!v.ok) { toast('Не сохранено: ' + (v.where ? v.where + ' — ' : '') + v.error, true); return; }
    try {
        const r = await fetch('/api/save-items', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ db }) });
        const res = await r.json();
        if (!res.ok) { toast('Не сохранено: ' + (res.where ? res.where + ' — ' : '') + res.error, true); return; }
        saved = JSON.stringify(db);
        status();
        toast(res.same ? 'Без изменений.' : 'Сохранено в js/ItemsData.js — в гиме нажмите F5.');
    } catch (e) {
        toast('Сервер не ответил: запущен ли items.bat?', true);
    }
}

function revert() {
    if (!confirm('Вернуть всё, как в сохранённом файле?')) return;
    db = JSON.parse(saved);
    render();
}

// --- Field inputs -----------------------------------------------------------------------

// A number field: empty — the key is removed (the default applies).
function numField(obj, key, f, after) {
    return h('input', {
        type: 'number', min: f.min, max: f.max, step: f.step, value: obj[key] == null ? '' : obj[key],
        placeholder: f.def == null ? 'как у предмета' : String(f.def),
        oninput: (e) => {
            const raw = e.target.value;
            if (raw === '') delete obj[key]; else obj[key] = Number(raw);
            touch();
            if (after) after();
        }
    });
}

function textField(obj, key, max, multi) {
    return h(multi ? 'textarea' : 'input', { maxlength: max, value: obj[key] || '', oninput: (e) => { obj[key] = e.target.value; touch(); } });
}

function checkField(obj, key, after) {
    return h('input', { type: 'checkbox', checked: !!obj[key], onchange: (e) => { if (e.target.checked) obj[key] = true; else delete obj[key]; touch(); if (after) after(); } });
}

function selectField(obj, key, options, after, numeric) {
    const sel = h('select', { onchange: (e) => { obj[key] = numeric ? Number(e.target.value) : e.target.value; touch(); if (after) after(); } },
        options.map(([v, label]) => h('option', { value: v }, label)));
    sel.value = String(obj[key] == null ? options[0][0] : obj[key]);
    return sel;
}

// An id field: checked on change (format, unique), then `apply(old, new)` renames everything
// that points to it.
function idField(current, re, taken, apply) {
    return h('input', {
        class: 'mono', value: current,
        onchange: (e) => {
            const v = e.target.value.trim();
            if (v === current) return;
            if (!re.test(v)) { toast('Идентификатор: латиница в нижнем регистре, цифры, _' + (re === KIT_ID ? ' и +' : '') + '; с буквы', true); e.target.value = current; return; }
            if (taken(v)) { toast('Такой идентификатор уже есть', true); e.target.value = current; return; }
            apply(current, v);
            touch();
            render();
        }
    });
}

const field = (label, input, hint) => h('label', { class: 'f' }, h('span', {}, label), input, hint ? h('div', { class: 'hint' }, hint) : null);

// --- Items ------------------------------------------------------------------------------

function renameItem(old, nu) {
    itemById(old).id = nu;
    for (const k of db.kits) {
        const auto = k.id === kitAutoId(k);
        k.hands = k.hands.map(x => (x === old ? nu : x));
        for (const st of k.stances) for (const b of st.blows) if (b.w === old) b.w = nu;
        if (auto) k.id = kitAutoId(k);
    }
    if (ui.item === old) ui.item = nu;
}

function kitsUsing(id) {
    return db.kits.filter(k => k.hands.includes(id) || k.stances.some(st => st.blows.some(b => b.w === id)));
}

function newId(base, taken) {
    let id = base, n = 2;
    while (taken(id)) id = base + '_' + n++;
    return id;
}

function addItem() {
    const cat = ui.cat !== '*' ? ui.cat : db.categories.length ? db.categories[0].id : '';
    if (!cat) { toast('Сначала заведите категорию', true); return; }
    const id = newId('item', (x) => !!itemById(x));
    const it = { id, name: 'Новый предмет', category: cat, desc: '' };
    for (const f of catById(cat).fields) if (FIELDS[f].def != null && FIELDS[f].kind !== 'text') it[f] = FIELDS[f].def;
    db.items.push(it);
    ui.item = id;
    touch();
    render();
}

function dupItem(it) {
    const copy = clone(it);
    copy.id = newId(it.id + '_copy', (x) => !!itemById(x));
    copy.name = it.name + ' (копия)';
    db.items.splice(db.items.indexOf(it) + 1, 0, copy);
    ui.item = copy.id;
    touch();
    render();
}

function delItem(it) {
    const used = kitsUsing(it.id);
    if (used.length) { toast('Предмет в наборах: ' + used.map(k => k.name).join(', ') + ' — сначала уберите его оттуда', true); return; }
    if (!confirm('Удалить «' + it.name + '»?')) return;
    db.items.splice(db.items.indexOf(it), 1);
    ui.item = db.items.length ? db.items[0].id : '';
    touch();
    render();
}

function itemStats(it) {
    const out = [];
    if (it.hands) out.push(it.hands === 2 ? '2 руки' : '1 рука');
    if (it.dmg != null) out.push('урон ' + it.dmg);
    if (it.cleave) out.push('сквозь ' + it.cleave + '%');
    if (it.price) out.push(it.price + ' мон.');
    return out.join(' · ');
}

function renderItems(main) {
    const cats = h('div', { class: 'box' }, h('h3', {}, 'Категории'),
        [{ id: '*', name: 'Все' }, ...db.categories].map(c => h('div', {
            class: 'row' + (ui.cat === c.id ? ' sel' : ''), onclick: () => { ui.cat = c.id; render(); }
        }, c.name, h('span', { class: 'sub' }, String(c.id === '*' ? db.items.length : db.items.filter(x => x.category === c.id).length)))));
    const q = ui.search.toLowerCase();
    const list = db.items.filter(x => (ui.cat === '*' || x.category === ui.cat) && (!q || (x.name + ' ' + x.id).toLowerCase().includes(q)));
    const items = h('div', { class: 'box' }, h('h3', {}, 'Предметы'),
        h('div', { class: 'toolbar' },
            h('input', { placeholder: 'поиск', value: ui.search, oninput: (e) => { ui.search = e.target.value; const pos = e.target.selectionStart; render(); const s = /** @type {HTMLInputElement} */ (document.querySelector('#main input[placeholder="поиск"]')); if (s) { s.focus(); s.setSelectionRange(pos, pos); } } }),
            h('button', { onclick: addItem }, '+ Предмет')),
        list.length ? list.map(it => h('div', { class: 'row' + (ui.item === it.id ? ' sel' : ''), onclick: () => { ui.item = it.id; render(); } },
            h('div', {}, it.name, h('div', { class: 'id' }, it.id)), h('span', { class: 'sub' }, itemStats(it))))
            : h('div', { class: 'empty' }, 'Пусто — нажмите «+ Предмет»'));
    const it = itemById(ui.item);
    const form = h('div', { class: 'box' });
    if (!it) form.append(h('div', { class: 'empty' }, 'Выберите предмет слева'));
    else {
        const cat = catById(it.category);
        form.append(h('h3', {}, 'Предмет'),
            field('Идентификатор', idField(it.id, ID, (x) => !!itemById(x), renameItem), 'латиница: так предмет называется в наборах и в коде'),
            field('Название', textField(it, 'name', 60)),
            field('Категория', selectField(it, 'category', db.categories.map(c => [c.id, c.name]), () => render())),
            field('Описание', textField(it, 'desc', 400, true), 'видно в инвентаре гима'),
            ...(cat ? cat.fields : []).map(f => {
                const F = FIELDS[f];
                const input = F.kind === 'select' ? selectField(it, f, F.options, () => render(), true) : F.kind === 'text' ? textField(it, f, 40) : numField(it, f, F);
                return field(F.label, input, F.hint);
            }));
        const used = kitsUsing(it.id);
        if (used.length) form.append(h('div', { class: 'note links' }, 'В наборах: ', used.map(k => h('a', { onclick: () => { ui.kit = k.id; setTab('kits'); } }, k.name))));
        form.append(h('div', { class: 'toolbar' }, h('button', { onclick: () => dupItem(it) }, 'Дублировать'), h('button', { class: 'danger', onclick: () => delItem(it) }, 'Удалить')));
    }
    main.append(h('div', { class: 'cols items' }, cats, items, form));
}

// --- Kits and stances -------------------------------------------------------------------

// Which kit holds these hands (any order; a two-handed item alone).
function kitFor(hands) {
    const want = hands.slice().sort().join('+');
    return db.kits.find(k => k.hands.slice().sort().join('+') === want);
}

function newKit(hands) {
    const id = newId(hands.join('+'), (x) => !!kitById(x));
    const k = { id, hands, name: hands.map(itemName).join(' и '), trait: '', stances: [{ id: 'a1b1', label: 'Удар и блок', a: 1, b: 1, blows: [{ w: hands[0] }] }] };
    db.kits.push(k);
    ui.kit = id;
    touch();
    render();
}

function setHands(k, hands) {
    const auto = k.id === kitAutoId(k);
    k.hands = hands;
    for (const st of k.stances) for (const b of st.blows) if (!hands.includes(b.w)) b.w = hands[0];
    if (auto && !kitById(kitAutoId(k))) k.id = kitAutoId(k);
    ui.kit = k.id;
    touch();
    render();
}

// The stance in words with the numbers of the copy being edited (as the game's stance button).
function stanceText(st) {
    const B = G.Brawl, parts = [];
    if (st.a) {
        const bl = [];
        for (let i = 0; i < st.a; i++) bl.push(B.blow(st, i));
        const name = (x) => ((G.BRAWL_ITEMS[x.w] || {}).short || x.w) + ' ' + Math.round(x.dmg);
        const blows = bl.every(x => name(x) === name(bl[0])) ? (st.a > 1 ? st.a + '×' : '') + name(bl[0]) : bl.map(name).join(' + ');
        parts.push(st.span ? blows + ' в соседние зоны' : blows);
        const crit = Math.max(...bl.map(x => x.crit)), cleave = Math.max(...bl.map(x => x.cleave)), cm = Math.max(...bl.map(x => x.critMul));
        if (crit > 0) parts.push((crit >= 100 ? 'всегда крит' : 'крит ' + crit + '%') + ' ×' + cm + (st.critAll && st.a > 1 ? ', если все прошли' : ''));
        if (st.all) parts.push('все прошли ×' + st.all);
        if (cleave) parts.push('в его блок — ' + cleave + '% удара');
    }
    if (st.b) {
        const g = st.guard != null ? st.guard : 100;
        parts.push((st.b > 1 ? st.b + ' блока' : 'блок') + (g < 100 ? ', держит ' + g + '%' : ' полный'));
    }
    if (st.rest) parts.push('отдыхает ' + st.rest + ' ход' + (st.rest > 1 ? 'а' : ''));
    if (st.skip) parts.push('потом пропуск ' + st.skip + ' хода');
    return parts.join(' · ') || '—';
}

function moveStance(k, i, d) {
    const j = i + d;
    if (j < 0 || j >= k.stances.length) return;
    [k.stances[i], k.stances[j]] = [k.stances[j], k.stances[i]];
    touch();
    render();
}

function renderStance(k, st, i) {
    const card = h('div', { class: 'stance' });
    const preview = h('div', { class: 'preview' });
    previews.push({ el: preview, fn: () => stanceText(st) });
    card.append(h('div', { class: 'head' },
        h('span', { class: 'key', title: 'клавиша в гиме' }, LETTERS[i]),
        h('input', { value: st.label, maxlength: 40, title: 'надпись на кнопке', oninput: (e) => { st.label = e.target.value; touch(); } }),
        idField(st.id, ID, (x) => k.stances.some(o => o !== st && o.id === x), (old, nu) => { st.id = nu; }),
        h('button', { class: 'small', title: 'выше', disabled: i === 0, onclick: () => moveStance(k, i, -1) }, '↑'),
        h('button', { class: 'small', title: 'ниже', disabled: i === k.stances.length - 1, onclick: () => moveStance(k, i, 1) }, '↓'),
        h('button', { class: 'small', title: 'копия', disabled: k.stances.length >= 4, onclick: () => { const c = clone(st); c.id = newId(st.id + '_2', (x) => k.stances.some(o => o.id === x)); k.stances.splice(i + 1, 0, c); touch(); render(); } }, '⧉'),
        h('button', { class: 'small danger', title: 'удалить', disabled: k.stances.length <= 1, onclick: () => { k.stances.splice(i, 1); touch(); render(); } }, '✕')));
    const grid = h('div', { class: 'grid' });
    for (const [key, f] of Object.entries(STANCE_FIELDS)) {
        const input = f.kind === 'check' ? checkField(st, key) : numField(st, key, f, key === 'a' ? () => { if (st.a > 0 && !st.blows.length) { st.blows.push({ w: k.hands[0] }); render(); } } : null);
        grid.append(h('label', { class: f.kind === 'check' ? 'check' : '', title: f.hint }, f.kind === 'check' ? [input, f.label] : [f.label, input]));
    }
    card.append(grid);
    const opts = [...new Set(k.hands)].map(x => [x, itemName(x)]);
    const rows = st.blows.map((b, j) => h('tr', {},
        h('td', {}, j + 1 + (j === st.blows.length - 1 && st.a > st.blows.length ? '…' + st.a : '')),
        h('td', {}, selectField(b, 'w', opts)),
        ...Object.entries(BLOW_FIELDS).map(([key, f]) => h('td', {}, numField(b, key, f))),
        h('td', {}, h('button', { class: 'small danger', onclick: () => { st.blows.splice(j, 1); touch(); render(); } }, '✕'))));
    card.append(h('table', { class: 'blows' },
        h('tr', {}, h('th', {}, '№'), h('th', {}, 'Чем бьёт'), ...Object.values(BLOW_FIELDS).map(f => h('th', { title: f.hint }, f.label)), h('th', {}, '')),
        rows),
        h('div', { class: 'toolbar' }, h('button', { class: 'small', onclick: () => { st.blows.push({ w: k.hands[0] }); touch(); render(); } }, '+ удар'),
            h('span', { class: 'note' }, 'ударов в списке меньше, чем «Ударов» — последний повторяется')),
        preview);
    return card;
}

async function checkKit(k) {
    if (!validateItems(db).ok) { toast('Сначала исправьте ошибку в шапке', true); return; }
    G.brawlIndex(db);
    ui.kitSim = { kit: k.id, rows: null };
    render();
    const rows = [];
    for (const enemy of ENEMIES) {
        await new Promise(r => setTimeout(r));
        rows.push({ enemy, res: simKit(G.Brawl, enemy, k.id, ui.simN) });
    }
    ui.kitSim = { kit: k.id, rows };
    render();
}

function renderKitSim(k) {
    const box = h('div', { class: 'box' }, h('h3', {}, 'Бои ботом (' + ui.simN + ' на стойку, несохранённые правки — тоже)'));
    const r = ui.kitSim && ui.kitSim.kit === k.id ? ui.kitSim.rows : null;
    if (!r) { box.append(h('div', { class: 'note' }, ui.kitSim && ui.kitSim.kit === k.id ? 'Считаю…' : 'Нажмите «Проверить набор»: бот сыграет каждой стойкой против трёх врагов.')); return box; }
    box.append(h('table', {},
        h('tr', {}, h('th', {}, 'Основная стойка'), ...r.map(x => h('th', {}, ENEMY_NAMES[x.enemy] + ': −HP · побед · разменов'))),
        k.stances.map(st => h('tr', {}, h('td', {}, st.label),
            ...r.map(x => {
                const a = x.res.all.find(y => y.stance === st.id), best = x.res.stance === st.id;
                return h('td', {}, a ? [heat(a.hpLost), ' ', Math.round(a.win * 100) + '% · ' + a.rounds.toFixed(1), best ? ' ★' : ''] : '—');
            })))),
        h('div', { class: 'note' }, '★ — лучшая основная стойка; бот сам переходит в стойку с ударами на открытого врага и в стойку с двумя блоками на размах Гнильца.'));
    return box;
}

// HP lost as a coloured chip: green — little, red — a lot.
function heat(hp) {
    const t = Math.max(0, Math.min(1, (hp - 10) / 60));
    const c = 'hsl(' + Math.round(110 - 110 * t) + ', 55%, 55%)';
    return h('span', { class: 'heat', style: 'background:' + c }, '−' + Math.round(hp));
}

function renderKits(main) {
    const one = holdable().filter(x => x.hands === 1), two = holdable().filter(x => x.hands === 2);
    const cell = (hands) => {
        const k = kitFor(hands);
        return h('button', { class: (k ? '' : 'missing') + (k && k.id === ui.kit ? ' active' : ''), title: hands.map(itemName).join(' + ') + (k ? ' — ' + k.name : ' — набора нет, создать'),
            onclick: () => { if (k) { ui.kit = k.id; render(); } else newKit(hands); } }, k ? k.name : '+');
    };
    const matrix = h('table', { class: 'matrix' },
        h('tr', {}, h('th', {}, ''), one.map(x => h('th', {}, x.name))),
        one.map((r, i) => h('tr', {}, h('th', {}, r.name), one.map((c, j) => h('td', {}, j < i ? '' : cell(r.id === 'fist' ? [c.id, r.id] : [r.id, c.id]))))),
        two.length ? h('tr', {}, h('th', {}, 'обе руки'), two.map(x => h('td', {}, cell([x.id])))) : null);
    const left = h('div', { class: 'box' }, h('h3', {}, 'Что в руках → набор'), h('div', { class: 'matrix-wrap' }, matrix),
        h('div', { class: 'note' }, 'Клик по клетке — открыть набор; «+» — завести набор для этой пары.'),
        h('h3', { style: 'margin-top:12px' }, 'Все наборы (порядок — клавиша G в гиме)'),
        db.kits.map((k, i) => h('div', { class: 'row' + (ui.kit === k.id ? ' sel' : ''), onclick: () => { ui.kit = k.id; render(); } },
            h('div', {}, k.name, h('div', { class: 'id' }, k.id)), h('span', { class: 'sub' }, k.stances.length + ' ст.'),
            h('button', { class: 'small', disabled: i === 0, onclick: (e) => { e.stopPropagation(); [db.kits[i - 1], db.kits[i]] = [db.kits[i], db.kits[i - 1]]; touch(); render(); } }, '↑'))));
    const k = kitById(ui.kit);
    const right = h('div', {});
    if (!k) right.append(h('div', { class: 'box empty' }, 'Выберите набор слева или заведите новый в таблице'));
    else {
        const handOpts = holdable().map(x => [x.id, x.name + (x.hands === 2 ? ' (обе руки)' : '')]);
        const isTwo = (id) => itemById(id) && itemById(id).hands === 2;
        const h0 = { v: k.hands[0] }, h1 = { v: k.hands[1] || '' };
        const sel0 = selectField(h0, 'v', handOpts, () => setHands(k, isTwo(h0.v) ? [h0.v] : [h0.v, k.hands[1] && !isTwo(k.hands[1]) ? k.hands[1] : 'fist']));
        const sel1 = isTwo(k.hands[0]) ? h('select', { disabled: true }, h('option', {}, '— двуручное —'))
            : selectField(h1, 'v', one.map(x => [x.id, x.name]), () => setHands(k, [k.hands[0], h1.v]));
        const form = h('div', { class: 'box' }, h('h3', {}, 'Набор'),
            field('Идентификатор', idField(k.id, KIT_ID, (x) => !!kitById(x), (old, nu) => { k.id = nu; ui.kit = nu; }), 'обычно — руки через +'),
            field('Руки', h('div', { style: 'display:flex;gap:6px' }, sel0, sel1)),
            field('Название', textField(k, 'name', 60), 'видно на панели «В руках»'),
            field('Черта', textField(k, 'trait', 200, true), 'одна строка под названием: чем набор особенный'),
            h('h3', { style: 'margin-top:12px' }, 'Стойки — клавиши Z X C V в гиме, первая — по умолчанию'),
            k.stances.map((st, i) => renderStance(k, st, i)),
            h('div', { class: 'toolbar' },
                h('button', { disabled: k.stances.length >= 4, onclick: () => { k.stances.push({ id: newId('st', (x) => k.stances.some(o => o.id === x)), label: 'Новая стойка', a: 1, b: 1, blows: [{ w: k.hands[0] }] }); touch(); render(); } }, '+ Стойка'),
                h('button', { onclick: () => checkKit(k) }, 'Проверить набор'),
                h('button', { class: 'danger', onclick: () => { if (!confirm('Удалить набор «' + k.name + '»?')) return; db.kits.splice(db.kits.indexOf(k), 1); ui.kit = db.kits.length ? db.kits[0].id : ''; touch(); render(); } }, 'Удалить набор')));
        right.append(form, h('div', { style: 'height:12px' }), renderKitSim(k));
    }
    main.append(h('div', { class: 'cols kits' }, left, right));
}

// --- Categories -------------------------------------------------------------------------

function renderCats(main) {
    const box = h('div', { class: 'box' }, h('h3', {}, 'Категории предметов'),
        h('div', { class: 'note' }, 'Категория решает, какие поля есть у её предметов. Новые поля появятся вместе с новыми механиками (крафт, торговля).'));
    for (const c of db.categories) {
        const count = db.items.filter(x => x.category === c.id).length;
        box.append(h('div', { class: 'stance' },
            field('Идентификатор', idField(c.id, ID, (x) => !!catById(x), (old, nu) => { c.id = nu; for (const it of db.items) if (it.category === old) it.category = nu; if (ui.cat === old) ui.cat = nu; })),
            field('Название', textField(c, 'name', 60)),
            field('Описание', textField(c, 'desc', 400, true)),
            field('Поля предметов', h('div', { class: 'chips' }, Object.entries(FIELDS).map(([f, F]) => h('label', { title: F.hint },
                h('input', { type: 'checkbox', checked: c.fields.includes(f), onchange: (e) => { if (e.target.checked) c.fields.push(f); else c.fields.splice(c.fields.indexOf(f), 1); touch(); } }), F.label)))),
            h('div', { class: 'toolbar' }, h('span', { class: 'note' }, 'предметов: ' + count),
                h('button', { class: 'small danger', disabled: count > 0, title: count ? 'в категории есть предметы' : '', onclick: () => { db.categories.splice(db.categories.indexOf(c), 1); touch(); render(); } }, 'Удалить категорию'))));
    }
    box.append(h('button', { onclick: () => { db.categories.push({ id: newId('category', (x) => !!catById(x)), name: 'Новая категория', desc: '', fields: ['price', 'weight'] }); touch(); render(); } }, '+ Категория'));
    main.append(box);
}

// --- Balance ----------------------------------------------------------------------------

async function runBalance() {
    if (!validateItems(db).ok) { toast('Сначала исправьте ошибку в шапке', true); return; }
    G.brawlIndex(db);
    ui.simBusy = true;
    ui.sim = { rows: [], done: 0, total: db.kits.length * ENEMIES.length };
    render();
    for (const k of db.kits) {
        const row = { kit: k.id, name: k.name, res: {} };
        ui.sim.rows.push(row);
        for (const enemy of ENEMIES) {
            await new Promise(r => setTimeout(r));
            row.res[enemy] = simKit(G.Brawl, enemy, k.id, ui.simN);
            ui.sim.done++;
            if (ui.tab === 'balance') render();
        }
    }
    ui.simBusy = false;
    render();
}

function renderBalance(main) {
    const box = h('div', { class: 'box' }, h('h3', {}, 'Баланс наборов — бои ботом'),
        h('div', { class: 'note' }, 'Бот видит только то, что видит игрок: прошлые размены и позу врага. Для каждого набора он пробует каждую стойку основной и берёт лучшую. Числа — с вашими несохранёнными правками; HP героя и враги — из Constants.js.'),
        h('div', { class: 'toolbar' },
            h('span', { class: 'note' }, 'боёв на стойку:'),
            selectField(ui, 'simN', [[100, '100'], [200, '200'], [400, '400']], null, true),
            h('button', { class: 'primary', disabled: ui.simBusy, onclick: runBalance }, ui.simBusy ? 'Считаю… ' + ui.sim.done + ' / ' + ui.sim.total : 'Прогнать все наборы')));
    if (ui.sim && ui.sim.rows.length) {
        box.append(h('table', {},
            h('tr', {}, h('th', {}, 'Набор'), ...ENEMIES.map(e => h('th', {}, ENEMY_NAMES[e] + ': лучшая стойка · −HP · побед · разменов'))),
            ui.sim.rows.map(r => h('tr', {}, h('td', {}, h('a', { class: 'links', onclick: () => { ui.kit = r.kit; setTab('kits'); } }, r.name)),
                ...ENEMIES.map(e => {
                    const x = r.res[e];
                    return h('td', {}, x ? [heat(x.hpLost), ' ', x.label + ' · ' + Math.round(x.win * 100) + '% · ' + x.rounds.toFixed(1)] : '…');
                })))));
    }
    main.append(box);
}

// --- Tabs and start ---------------------------------------------------------------------

function setTab(tab) {
    ui.tab = tab;
    store.set('tab', tab);
    render();
}

function render() {
    const main = document.getElementById('main');
    previews = [];
    main.textContent = '';
    for (const b of document.querySelectorAll('#tabs button')) b.classList.toggle('active', /** @type {HTMLElement} */ (b).dataset.tab === ui.tab);
    if (ui.tab === 'kits') renderKits(main);
    else if (ui.tab === 'cats') renderCats(main);
    else if (ui.tab === 'balance') renderBalance(main);
    else renderItems(main);
    touch();
}

for (const b of document.querySelectorAll('#tabs button')) b.addEventListener('click', () => setTab(/** @type {HTMLElement} */ (b).dataset.tab));
document.getElementById('btn-save').addEventListener('click', save);
document.getElementById('btn-revert').addEventListener('click', revert);
window.addEventListener('keydown', (e) => { if ((e.ctrlKey || e.metaKey) && e.code === 'KeyS') { e.preventDefault(); save(); } });
window.addEventListener('beforeunload', (e) => { if (JSON.stringify(db) !== saved) { e.preventDefault(); e.returnValue = ''; } });
fetch('/api/status').then(r => r.json()).then(s => { ui.serverOk = !!s && s.api >= API_NEEDED; status(); }).catch(() => { ui.serverOk = false; status(); });
render();
