// items.js — the items editor (Клинч, /_utils/items/): categories, weapon groups, items, hand kits
// and their stances, and bot fights (tools/brawl-sim.mjs) on the numbers being edited.
// The page works on a copy of ITEM_DB (js/ItemsData.js); «Сохранить» sends it to the editor
// server (POST /api/save-items), which checks it again and rewrites the file with a backup.
// The game's rules (Brawl.js, BrawlData.js) are loaded too: brawlIndex() re-reads the copy after
// every edit, so the stance previews and the fights use what is on the screen, saved or not.
// A kit names weapon groups (any sword with any shield) or a very item (its own kit, which wins
// over the group's): a new sword joins every sword kit at once and strikes with its own numbers.
import { FIELDS, STANCE_FIELDS, BLOW_FIELDS, CONTAINER_FIELDS, CONTAINER_LOOKS, ARMOR_SLOTS, validateItems } from './items-format.mjs';
import { simKit, ENEMIES } from '/tools/brawl-sim.mjs';
import { Wiki } from '/_utils/wiki/wiki.js';

// The game's classic scripts declare these with top-level const: they live in the global lexical
// scope (a module sees the bare names), not on globalThis.
/* global ITEM_DB, Brawl, BRAWL_ITEMS, BRAWL_KITS, brawlIndex */
// @ts-ignore — classic-script globals
const G = { ITEM_DB, Brawl, BRAWL_ITEMS, BRAWL_KITS, brawlIndex, toastT: 0 };
const API_NEEDED = 21;
const LETTERS = ['Z', 'X', 'C', 'V'];
const ENEMY_NAMES = { shnyr: 'Шнырь', rotter: 'Гнилец', shade: 'Тень', warden: 'Надзиратель', chained: 'Цепной', faceless: 'Безликий', drowned: 'Утопленник', communicant: 'Причастник', scribe: 'Писарь', executioner: 'Палач', gatekeeper: 'Привратник', renye: 'Ренье', collector: 'Коллектор', judge: 'Судья' };
const ID = /^[a-z][a-z0-9_]*$/;
const KIT_ID = /^[a-z][a-z0-9_+]*$/;

const clone = (x) => JSON.parse(JSON.stringify(x));
const store = {
    get(k, d) { try { const v = localStorage.getItem('klinch.items.' + k); return v == null ? d : v; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('klinch.items.' + k, v); } catch (e) { /* storage blocked */ } }
};

let db = clone(G.ITEM_DB);
if (!db.groups) db.groups = [];
let saved = JSON.stringify(db);
const ui = {
    tab: store.get('tab', 'items'), cat: '*', item: db.items.length ? db.items[0].id : '', kit: db.kits.length ? db.kits[0].id : '',
    search: '', simN: 200, sim: null, simBusy: false, kitSim: null, itemSim: null, serverOk: true,
    /** @type {Record<string, string>} group id → the item the kit previews and fights with */
    example: {}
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
    clearTimeout(G.toastT);
    G.toastT = setTimeout(() => { t.className = ''; }, bad ? 4500 : 2500);
}

const itemById = (id) => db.items.find(x => x.id === id);
const kitById = (id) => db.kits.find(x => x.id === id);
const catById = (id) => db.categories.find(x => x.id === id);
const groupById = (id) => db.groups.find(x => x.id === id);
const holdable = () => db.items.filter(x => groupById(x.group));
const kitAutoId = (k) => k.hands.join('+');
// A kit ref (group or item): its name, its hands, its group.
const refName = (ref) => (groupById(ref) ? groupById(ref).name : itemById(ref) ? itemById(ref).name : ref);
const refGroup = (ref) => (groupById(ref) ? ref : itemById(ref) ? itemById(ref).group : '');
const handsOf = (ref) => (groupById(refGroup(ref)) ? groupById(refGroup(ref)).hands : 0);
const isSpecial = (k) => k.hands.some(r => !!itemById(r));
const groupItems = (g) => db.items.filter(x => x.group === g);
// The item a kit's ref stands for in the previews and fights: the item itself, or the example
// chosen for the group (its first item by default).
const exampleOf = (ref) => (itemById(ref) ? ref : ui.example[ref] && itemById(ui.example[ref]) && itemById(ui.example[ref]).group === ref ? ui.example[ref] : (groupItems(ref)[0] || {}).id || '');
const kitItems = (k) => k.hands.map(exampleOf);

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

// A select; options: [[value, label]] or { 'Optgroup': [[value, label]] }. An empty value removes the key.
function selectField(obj, key, options, after, numeric) {
    const opt = ([v, label]) => h('option', { value: v }, label);
    const kids = Array.isArray(options) ? options.map(opt) : Object.entries(options).map(([g, list]) => h('optgroup', { label: g }, list.map(opt)));
    const sel = h('select', {
        onchange: (e) => {
            const v = e.target.value;
            if (v === '') delete obj[key]; else obj[key] = numeric ? Number(v) : v;
            touch();
            if (after) after();
        }
    }, kids);
    sel.value = String(obj[key] == null ? '' : obj[key]);
    if (sel.selectedIndex < 0 && sel.options.length) sel.selectedIndex = 0;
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
            if (taken(v)) { toast('Такой идентификатор уже есть (среди предметов, групп или наборов)', true); e.target.value = current; return; }
            apply(current, v);
            touch();
            render();
        }
    });
}

const field = (label, input, hint) => h('label', { class: 'f' }, h('span', {}, label), input, hint ? h('div', { class: 'hint' }, hint) : null);
const takenRef = (x) => !!itemById(x) || !!groupById(x);

// Renames a kit ref (an item or a group) in every kit: hands, blows, an automatic kit id.
function renameRef(old, nu) {
    for (const k of db.kits) {
        const auto = k.id === kitAutoId(k);
        k.hands = k.hands.map(x => (x === old ? nu : x));
        for (const st of k.stances) for (const b of st.blows) if (b.w === old) b.w = nu;
        if (auto && !kitById(kitAutoId(k))) { if (ui.kit === k.id) ui.kit = kitAutoId(k); k.id = kitAutoId(k); }
    }
}

function newId(base, taken) {
    let id = base, n = 2;
    while (taken(id)) id = base + '_' + n++;
    return id;
}

// --- Items ------------------------------------------------------------------------------

function renameItem(old, nu) {
    itemById(old).id = nu;
    renameRef(old, nu);
    if (ui.item === old) ui.item = nu;
}

// Kits that name this very item (its own kits).
function ownKits(id) {
    return db.kits.filter(k => k.hands.includes(id) || k.stances.some(st => st.blows.some(b => b.w === id)));
}

function addItem() {
    const cat = ui.cat !== '*' ? ui.cat : db.categories.length ? db.categories[0].id : '';
    if (!cat) { toast('Сначала заведите категорию', true); return; }
    const id = newId('item', takenRef);
    const it = { id, name: 'Новый предмет', category: cat, desc: '' };
    for (const f of catById(cat).fields) if (FIELDS[f].def != null && FIELDS[f].kind === 'number') it[f] = FIELDS[f].def;
    db.items.push(it);
    ui.item = id;
    touch();
    render();
}

function dupItem(it) {
    const copy = clone(it);
    copy.id = newId(it.id + '_copy', takenRef);
    copy.name = it.name + ' (копия)';
    db.items.splice(db.items.indexOf(it) + 1, 0, copy);
    ui.item = copy.id;
    touch();
    render();
}

function delItem(it) {
    const used = ownKits(it.id);
    if (used.length) { toast('У предмета свои наборы: ' + used.map(k => k.name).join(', ') + ' — сначала удалите их', true); return; }
    if (!confirm('Удалить «' + it.name + '»?')) return;
    db.items.splice(db.items.indexOf(it), 1);
    ui.item = db.items.length ? db.items[0].id : '';
    touch();
    render();
}

function itemStats(it) {
    const out = [];
    if (groupById(it.group)) out.push(groupById(it.group).name + (handsOf(it.id) === 2 ? ' · 2 руки' : ''));
    if (it.dmg != null) out.push('урон ' + it.dmg);
    if (it.cleave) out.push('сквозь ' + it.cleave + '%');
    if (it.price) out.push(it.price + ' мон.');
    return out.join(' · ');
}

// What this item fights with: for each other hand (a one-handed group's first item, the empty
// hand among them) — the kit the game takes and whether it is a group's or the item's own.
function itemPairs(it) {
    if (!groupById(it.group)) return [];
    if (handsOf(it.id) === 2) return [{ with: '', hands: [it.id] }];
    return db.groups.filter(g => g.hands === 1 && groupItems(g.id).length).map(g => ({ with: g.id, hands: [it.id, groupItems(g.id)[0].id] }));
}

async function checkItem(it) {
    if (!validateItems(db).ok) { toast('Сначала исправьте ошибку в шапке', true); return; }
    G.brawlIndex(db);
    const pairs = itemPairs(it);
    ui.itemSim = { item: it.id, rows: [], total: pairs.length * ENEMIES.length, done: 0 };
    render();
    for (const p of pairs) {
        const kit = G.Brawl.kitKey(p.hands[0], p.hands[1] || p.hands[0]), row = { with: p.with, kit, res: {} };
        ui.itemSim.rows.push(row);
        for (const enemy of ENEMIES) {
            await new Promise(r => setTimeout(r));
            row.res[enemy] = simKit(G.Brawl, enemy, kit, ui.simN, p.hands);
            ui.itemSim.done++;
        }
        if (ui.tab === 'items' && ui.item === it.id) render();
    }
}

function renderItemPairs(it) {
    const pairs = itemPairs(it);
    if (!pairs.length) return null;
    G.brawlIndex(db);
    const sim = ui.itemSim && ui.itemSim.item === it.id ? ui.itemSim : null;
    const rows = pairs.map(p => {
        const key = G.Brawl.kitKey(p.hands[0], p.hands[1] || p.hands[0]), k = kitById(key), r = sim && sim.rows.find(x => x.with === p.with);
        const kind = !k ? 'нет набора — только «удар и блок»' : isSpecial(k) ? 'свой набор предмета' : 'набор группы';
        return h('tr', {},
            h('td', {}, p.with ? 'с: ' + refName(p.with) : 'обе руки'),
            h('td', {}, k ? h('a', { class: 'links', onclick: () => { ui.kit = k.id; ui.example[refGroup(it.id)] = it.id; setTab('kits'); } }, k.name) : '—', h('div', { class: 'note' }, kind)),
            ...ENEMIES.map(e => h('td', {}, r && r.res[e] ? [heat(r.res[e].hpLost), ' ', Math.round(r.res[e].win * 100) + '%'] : '')));
    });
    return h('div', { class: 'stance' }, h('h3', {}, 'В бою: какой набор берёт игра'),
        h('table', {}, h('tr', {}, h('th', {}, 'Другая рука'), h('th', {}, 'Набор'), ...ENEMIES.map(e => h('th', {}, ENEMY_NAMES[e]))), rows),
        h('div', { class: 'toolbar' },
            h('button', { onclick: () => checkItem(it) }, sim && sim.done < sim.total ? 'Считаю… ' + sim.done + ' / ' + sim.total : 'Проверить в бою'),
            h('span', { class: 'note' }, 'бот: −HP за бой и доля побед, лучшая стойка; другая рука — первый предмет своей группы')));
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
            field('Идентификатор', idField(it.id, ID, takenRef, renameItem), 'латиница: так предмет называется в наборах и в коде'),
            field('Название', textField(it, 'name', 60)),
            field('Категория', selectField(it, 'category', db.categories.map(c => [c.id, c.name]), () => render())),
            field('Описание', textField(it, 'desc', 400, true), 'видно в инвентаре гима'),
            ...(cat ? cat.fields : []).map(f => {
                const F = FIELDS[f];
                const input = F.kind === 'group' ? selectField(it, f, [['', '— не оружие —'], ...db.groups.map(g => [g.id, g.name + (g.hands === 2 ? ' (обе руки)' : '')])], () => render())
                    : F.kind === 'slot' ? selectField(it, f, [['', 'не надевается'], ...Object.entries(ARMOR_SLOTS)])
                    : F.kind === 'text' ? textField(it, f, 40) : numField(it, f, F);
                return field(F.label, input, F.hint);
            }),
            renderItemPairs(it));
        const own = ownKits(it.id);
        form.append(h('div', { class: 'note links' }, own.length ? ['Свои наборы: ', own.map(k => h('a', { onclick: () => { ui.kit = k.id; setTab('kits'); } }, k.name))] : null),
            h('div', { class: 'toolbar' },
                h('button', { onclick: () => dupItem(it) }, 'Дублировать'),
                groupById(it.group) ? h('button', { onclick: () => newSpecialKit(it) }, '+ Свой набор предмета') : null,
                h('button', { class: 'danger', onclick: () => delItem(it) }, 'Удалить')));
    }
    main.append(h('div', { class: 'cols items' }, cats, items, form));
}

// --- Kits and stances -------------------------------------------------------------------

// Which kit has exactly these refs (any order).
function kitFor(hands) {
    const want = hands.slice().sort().join('+');
    return db.kits.find(k => k.hands.slice().sort().join('+') === want);
}

function newKit(hands, copyFrom) {
    const id = newId(hands.join('+'), (x) => !!kitById(x) || takenRef(x));
    const k = copyFrom ? Object.assign(clone(copyFrom), { id, hands, name: hands.map(refName).join(' и ') })
        : { id, hands, name: hands.map(refName).join(' и '), trait: '', stances: [{ id: 'a1b1', label: 'Удар и блок', a: 1, b: 1, blows: [{ w: hands[0] }] }] };
    if (copyFrom) for (const st of k.stances) for (const b of st.blows) if (!hands.includes(b.w)) b.w = hands.find(r => refGroup(r) === refGroup(b.w)) || hands[0];
    db.kits.push(k);
    ui.kit = id;
    touch();
    setTab('kits');
}

// The item's own kit: the item with the empty hand (or alone, two-handed), starting from the
// stances the game takes for it now.
function newSpecialKit(it) {
    G.brawlIndex(db);
    const two = handsOf(it.id) === 2, fist = db.groups.find(g => g.id === 'fists') ? 'fists' : (db.groups.find(g => g.hands === 1) || {}).id;
    const hands = two ? [it.id] : [it.id, fist];
    if (kitFor(hands)) { ui.kit = kitFor(hands).id; setTab('kits'); return; }
    const base = kitById(G.Brawl.kitKey(it.id, two ? it.id : (groupItems(fist)[0] || {}).id));
    newKit(hands, base && !isSpecial(base) ? base : null);
}

function setHands(k, hands) {
    const auto = k.id === kitAutoId(k);
    k.hands = hands;
    for (const st of k.stances) for (const b of st.blows) if (!hands.includes(b.w)) b.w = hands.find(r => refGroup(r) === refGroup(b.w)) || hands[0];
    if (auto && !kitById(kitAutoId(k)) && !takenRef(kitAutoId(k))) k.id = kitAutoId(k);
    ui.kit = k.id;
    touch();
    render();
}

// The stance in words with the example items in the hands (as the game's stance button).
function stanceText(st, items) {
    const B = G.Brawl, parts = [];
    if (st.a) {
        const bl = [];
        for (let i = 0; i < st.a; i++) bl.push(B.blow(st, i, items));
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
    previews.push({ el: preview, fn: () => stanceText(st, kitItems(k)) });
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
    const opts = [...new Set(k.hands)].map(r => [r, groupById(r) ? refName(r) + ' (что в руке)' : refName(r)]);
    const rows = st.blows.map((b, j) => h('tr', {},
        h('td', {}, j + 1 + (j === st.blows.length - 1 && st.a > st.blows.length ? '…' + st.a : '')),
        h('td', {}, selectField(b, 'w', opts)),
        ...Object.entries(BLOW_FIELDS).map(([key, f]) => h('td', {}, numField(b, key, f))),
        h('td', {}, h('button', { class: 'small danger', onclick: () => { st.blows.splice(j, 1); touch(); render(); } }, '✕'))));
    card.append(h('table', { class: 'blows' },
        h('tr', {}, h('th', {}, '№'), h('th', {}, 'Чем бьёт'), ...Object.values(BLOW_FIELDS).map(f => h('th', { title: f.hint }, f.label)), h('th', {}, '')),
        rows),
        h('div', { class: 'toolbar' }, h('button', { class: 'small', onclick: () => { st.blows.push({ w: k.hands[0] }); touch(); render(); } }, '+ удар'),
            h('span', { class: 'note' }, 'ударов в списке меньше, чем «Ударов» — последний повторяется; группа — бьёт предмет этой группы в руке')),
        preview);
    return card;
}

async function checkKit(k) {
    if (!validateItems(db).ok) { toast('Сначала исправьте ошибку в шапке', true); return; }
    G.brawlIndex(db);
    const hands = kitItems(k);
    ui.kitSim = { kit: k.id, hands, rows: null };
    render();
    const rows = [];
    for (const enemy of ENEMIES) {
        await new Promise(r => setTimeout(r));
        rows.push({ enemy, res: simKit(G.Brawl, enemy, k.id, ui.simN, hands) });
    }
    ui.kitSim = { kit: k.id, hands, rows };
    render();
}

function renderKitSim(k) {
    const box = h('div', { class: 'box' }, h('h3', {}, 'Бои ботом (' + ui.simN + ' на стойку, несохранённые правки — тоже)'));
    const sim = ui.kitSim && ui.kitSim.kit === k.id ? ui.kitSim : null, r = sim ? sim.rows : null;
    if (!r) { box.append(h('div', { class: 'note' }, sim ? 'Считаю…' : 'Нажмите «Проверить набор»: бот сыграет каждой стойкой против трёх врагов — предметами из «Пример в руках».')); return box; }
    box.append(h('div', { class: 'note' }, 'В руках: ' + sim.hands.map(refName).join(' + ')),
        h('table', {},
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
    const one = db.groups.filter(g => g.hands === 1), two = db.groups.filter(g => g.hands === 2);
    const cell = (hands) => {
        const k = kitFor(hands);
        return h('button', { class: (k ? '' : 'missing') + (k && k.id === ui.kit ? ' active' : ''), title: hands.map(refName).join(' + ') + (k ? ' — ' + k.name : ' — набора нет, создать'),
            onclick: () => { if (k) { ui.kit = k.id; render(); } else newKit(hands); } }, k ? k.name : '+');
    };
    const matrix = h('table', { class: 'matrix' },
        h('tr', {}, h('th', {}, ''), one.map(x => h('th', {}, x.name))),
        one.map((r, i) => h('tr', {}, h('th', {}, r.name), one.map((c, j) => h('td', {}, j < i ? '' : cell(r.id === 'fists' ? [c.id, r.id] : [r.id, c.id]))))),
        two.length ? h('tr', {}, h('th', {}, 'обе руки'), two.map(x => h('td', {}, cell([x.id])))) : null);
    const kitRow = (k, i) => h('div', { class: 'row' + (ui.kit === k.id ? ' sel' : ''), onclick: () => { ui.kit = k.id; render(); } },
        h('div', {}, k.name, h('div', { class: 'id' }, k.hands.map(refName).join(' + '))), h('span', { class: 'sub' }, k.stances.length + ' ст.'),
        h('button', { class: 'small', disabled: i === 0, title: 'выше в списке (клавиша G в гиме)', onclick: (e) => { e.stopPropagation(); [db.kits[i - 1], db.kits[i]] = [db.kits[i], db.kits[i - 1]]; touch(); render(); } }, '↑'));
    const special = db.kits.filter(isSpecial);
    const left = h('div', { class: 'box' }, h('h3', {}, 'Группы в руках → набор'), h('div', { class: 'matrix-wrap' }, matrix),
        h('div', { class: 'note' }, 'Набор группы — для любого её предмета: новый меч сразу бьёт во всех наборах мечей своим уроном. Клик — открыть, «+» — завести.'),
        h('h3', { style: 'margin-top:12px' }, 'Свои наборы предметов'),
        special.length ? special.map(k => kitRow(k, db.kits.indexOf(k))) : h('div', { class: 'note' }, 'Пока нет. Особые стойки для одного предмета — кнопка «+ Свой набор предмета» на его странице: такой набор главнее группового.'),
        h('h3', { style: 'margin-top:12px' }, 'Все наборы (порядок — клавиша G в гиме)'),
        db.kits.map(kitRow));
    const k = kitById(ui.kit);
    const right = h('div', {});
    if (!k) right.append(h('div', { class: 'box empty' }, 'Выберите набор слева или заведите новый в таблице'));
    else {
        const refOpts = (n) => ({
            'Группы оружия': db.groups.filter(g => n === 0 || g.hands === 1).map(g => [g.id, g.name + (g.hands === 2 ? ' (обе руки)' : '')]),
            'Конкретный предмет': holdable().filter(x => n === 0 || handsOf(x.id) === 1).map(x => [x.id, x.name])
        });
        const h0 = { v: k.hands[0] }, h1 = { v: k.hands[1] || '' };
        const sel0 = selectField(h0, 'v', refOpts(0), () => setHands(k, handsOf(h0.v) === 2 ? [h0.v] : [h0.v, k.hands[1] && handsOf(k.hands[1]) === 1 ? k.hands[1] : 'fists']));
        const sel1 = handsOf(k.hands[0]) === 2 ? h('select', { disabled: true }, h('option', {}, '— двуручное —'))
            : selectField(h1, 'v', refOpts(1), () => setHands(k, [k.hands[0], h1.v]));
        // The example items the previews and the fights use, one per group ref.
        const examples = k.hands.filter((r, i) => groupById(r) && k.hands.indexOf(r) === i).map(r => {
            const o = { v: exampleOf(r) };
            return h('span', {}, refName(r) + ': ', selectField(o, 'v', groupItems(r).map(x => [x.id, x.name]), () => { ui.example[r] = o.v; render(); }));
        });
        const form = h('div', { class: 'box' }, h('h3', {}, isSpecial(k) ? 'Свой набор предмета' : 'Набор группы'),
            field('Идентификатор', idField(k.id, KIT_ID, (x) => !!kitById(x) || takenRef(x), (old, nu) => { k.id = nu; ui.kit = nu; }), 'обычно — руки через +'),
            field('Руки', h('div', { style: 'display:flex;gap:6px' }, sel0, sel1), 'группа — любой её предмет; конкретный предмет — только он (такой набор главнее группового)'),
            examples.length ? field('Пример в руках', h('div', { class: 'chips' }, examples), 'чьи числа показывают стойки ниже и с чем бьётся бот') : null,
            field('Название', textField(k, 'name', 60), 'видно на панели «В руках»'),
            field('Черта', textField(k, 'trait', 200, true), 'одна строка под названием: чем набор особенный'),
            h('h3', { style: 'margin-top:12px' }, 'Стойки — в бою стойку выбирают зоны: сколько отмечено бить и закрывать; у каждой стойки своё число ударов и блоков'),
            k.stances.map((st, i) => renderStance(k, st, i)),
            h('div', { class: 'toolbar' },
                h('button', { disabled: k.stances.length >= 4, onclick: () => { k.stances.push({ id: newId('st', (x) => k.stances.some(o => o.id === x)), label: 'Новая стойка', a: 1, b: 1, blows: [{ w: k.hands[0] }] }); touch(); render(); } }, '+ Стойка'),
                h('button', { onclick: () => checkKit(k) }, 'Проверить набор'),
                h('button', { class: 'danger', onclick: () => { if (!confirm('Удалить набор «' + k.name + '»?')) return; db.kits.splice(db.kits.indexOf(k), 1); ui.kit = db.kits.length ? db.kits[0].id : ''; touch(); render(); } }, 'Удалить набор')));
        right.append(form, h('div', { style: 'height:12px' }), renderKitSim(k));
    }
    main.append(h('div', { class: 'cols kits' }, left, right));
}

// --- Categories and weapon groups -------------------------------------------------------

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
    const groups = h('div', { class: 'box' }, h('h3', {}, 'Группы оружия'),
        h('div', { class: 'note' }, 'Группа — это «руки» в наборах: набор «Мечи + Щиты» подходит любому мечу с любым щитом. Предмет попадает в группу полем «Группа оружия».'));
    for (const g of db.groups) {
        const count = groupItems(g.id).length, kits = db.kits.filter(k => k.hands.includes(g.id)).length;
        groups.append(h('div', { class: 'stance' },
            field('Идентификатор', idField(g.id, ID, takenRef, (old, nu) => { g.id = nu; for (const it of db.items) if (it.group === old) it.group = nu; renameRef(old, nu); })),
            field('Название', textField(g, 'name', 60)),
            field('Рук', selectField(g, 'hands', [[1, 'одна'], [2, 'обе (двуручное)']], () => render(), true)),
            field('Описание', textField(g, 'desc', 400, true)),
            h('div', { class: 'toolbar' }, h('span', { class: 'note' }, 'предметов: ' + count + ' · наборов: ' + kits),
                h('button', { class: 'small danger', disabled: count > 0 || kits > 0, title: count || kits ? 'группа занята предметами или наборами' : '', onclick: () => { db.groups.splice(db.groups.indexOf(g), 1); touch(); render(); } }, 'Удалить группу'))));
    }
    groups.append(h('button', { onclick: () => { db.groups.push({ id: newId('group', takenRef), name: 'Новая группа', hands: 1, desc: '' }); touch(); render(); } }, '+ Группа'));
    main.append(box, h('div', { style: 'height:12px' }), groups);
}

// --- Containers (PT 2026-11-20) --------------------------------------------------------
// The kinds of loot containers: the grid, the chance to stand at their spot in a Moon, the silver
// (at least the minimum with one chance, the maximum with another, smoothly between) and the items
// that may lie inside, each with its own chance. Sortie.typedBox in the game rolls them.

// The same curve as Sortie.coinRoll: the chance to find at least x silver.
function coinChance(c, x) {
    if (x <= c.coinsMin) return c.minChance;
    if (x > c.coinsMax || c.coinsMax <= c.coinsMin) return 0;
    const lo = c.minChance / 100, hi = c.maxChance / 100;
    return Math.round(100 * lo * Math.pow(hi / lo, (x - c.coinsMin) / (c.coinsMax - c.coinsMin)) * 10) / 10;
}

function coinLine(c) {
    if (!c.coinsMax) return 'серебра нет';
    const steps = [c.coinsMin, Math.round(c.coinsMin + (c.coinsMax - c.coinsMin) / 4), Math.round((c.coinsMin + c.coinsMax) / 2), Math.round(c.coinsMin + 3 * (c.coinsMax - c.coinsMin) / 4), c.coinsMax];
    return 'шанс найти хотя бы: ' + [...new Set(steps)].map(x => x + ' сер. ' + coinChance(c, x) + '%').join(', ');
}

function renderConts(main) {
    if (!db.containers) db.containers = [];
    const box = h('div', { class: 'box' }, h('h3', {}, 'Контейнеры'),
        h('div', { class: 'note' }, 'Виды контейнеров в подземелье: ящики, бочки, мешки, сундуки. Вместимость - сетка в ячейках. Шанс появиться - стоит ли контейнер на своём месте в эту Луну (места раскиданы генератором уровня). Серебро: от минимума до максимума, минимум выпадает с первым шансом, максимум со вторым, между ними шанс падает плавно. Предметы бросаются каждый по своему шансу.'));
    for (const c of db.containers) {
        const curve = h('div', { class: 'note' }, coinLine(c));
        previews.push({ el: curve, fn: () => coinLine(c) });
        const rows = h('div', {});
        const drawRows = () => {
            rows.textContent = '';
            c.items.forEach((x, k) => rows.append(h('div', { class: 'toolbar' },
                selectField(x, 'id', db.items.filter(it => it.id !== 'fist').map(it => [it.id, it.name]), null),
                h('span', { class: 'note' }, 'шанс, %'), numField(x, 'chance', { min: 0, max: 100, step: 1, def: 10 }),
                h('button', { class: 'small danger', onclick: () => { c.items.splice(k, 1); touch(); drawRows(); } }, 'Убрать'))));
            rows.append(h('button', { class: 'small', onclick: () => { c.items.push({ id: 'bandage', chance: 10 }); touch(); drawRows(); } }, '+ Предмет'));
        };
        drawRows();
        box.append(h('div', { class: 'stance' },
            field('Идентификатор', idField(c.id, ID, (x) => db.containers.some(o => o.id === x), (old, nu) => { c.id = nu; })),
            field('Название', textField(c, 'name', 60)),
            field(CONTAINER_FIELDS.look.label, selectField(c, 'look', Object.entries(CONTAINER_LOOKS), null), CONTAINER_FIELDS.look.hint),
            ...Object.entries(CONTAINER_FIELDS).filter(([, f]) => f.kind === 'number').map(([k, f]) => field(f.label, numField(c, k, f), f.hint)),
            curve,
            field('Что может лежать внутри', rows),
            h('div', { class: 'toolbar' }, h('button', { class: 'small danger', onclick: () => { db.containers.splice(db.containers.indexOf(c), 1); touch(); render(); } }, 'Удалить контейнер'))));
    }
    box.append(h('button', { onclick: () => {
        db.containers.push({ id: newId('container', (x) => db.containers.some(o => o.id === x)), name: 'Новый контейнер', look: 'crate', w: 4, h: 3, spawn: 50, coinsMin: 1, coinsMax: 10, minChance: 90, maxChance: 2, items: [] });
        touch(); render();
    } }, '+ Контейнер'));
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
        const hands = kitItems(k), row = { kit: k.id, name: k.name, hands, res: {} };
        ui.sim.rows.push(row);
        for (const enemy of ENEMIES) {
            await new Promise(r => setTimeout(r));
            row.res[enemy] = simKit(G.Brawl, enemy, k.id, ui.simN, hands);
            ui.sim.done++;
            if (ui.tab === 'balance') render();
        }
    }
    ui.simBusy = false;
    render();
}

function renderBalance(main) {
    const box = h('div', { class: 'box' }, h('h3', {}, 'Баланс наборов — бои ботом'),
        h('div', { class: 'note' }, 'Бот видит только то, что видит игрок: прошлые размены и позу врага. Для каждого набора он пробует каждую стойку основной и берёт лучшую. В руках — предметы из «Пример в руках» набора (по умолчанию первый предмет группы); отдельное оружие проверяется на его странице. Числа — с вашими несохранёнными правками; HP героя и враги — из Constants.js.'),
        h('div', { class: 'toolbar' },
            h('span', { class: 'note' }, 'боёв на стойку:'),
            selectField(ui, 'simN', [[100, '100'], [200, '200'], [400, '400']], null, true),
            h('button', { class: 'primary', disabled: ui.simBusy, onclick: runBalance }, ui.simBusy ? 'Считаю… ' + ui.sim.done + ' / ' + ui.sim.total : 'Прогнать все наборы')));
    if (ui.sim && ui.sim.rows.length) {
        box.append(h('table', {},
            h('tr', {}, h('th', {}, 'Набор · в руках'), ...ENEMIES.map(e => h('th', {}, ENEMY_NAMES[e] + ': лучшая стойка · −HP · побед · разменов'))),
            ui.sim.rows.map(r => h('tr', {}, h('td', {}, h('a', { class: 'links', onclick: () => { ui.kit = r.kit; setTab('kits'); } }, r.name), h('div', { class: 'note' }, r.hands.map(refName).join(' + '))),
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
    const wiki = ui.tab === 'wiki' || ui.tab === 'quests';
    for (const id of ['btn-save', 'btn-revert', 'status']) document.getElementById(id).style.display = wiki ? 'none' : '';
    if (ui.tab === 'wiki') { Wiki.renderWiki(main); return; }
    if (ui.tab === 'quests') { Wiki.renderQuests(main); return; }
    if (ui.tab === 'kits') renderKits(main);
    else if (ui.tab === 'cats') renderCats(main);
    else if (ui.tab === 'conts') renderConts(main);
    else if (ui.tab === 'balance') renderBalance(main);
    else renderItems(main);
    touch();
}

for (const b of document.querySelectorAll('#tabs button')) b.addEventListener('click', () => setTab(/** @type {HTMLElement} */ (b).dataset.tab));
document.getElementById('btn-save').addEventListener('click', save);
document.getElementById('btn-revert').addEventListener('click', revert);
window.addEventListener('keydown', (e) => { if ((e.ctrlKey || e.metaKey) && e.code === 'KeyS') { e.preventDefault(); if (ui.tab === 'wiki' || ui.tab === 'quests') Wiki.save(); else save(); } });
window.addEventListener('beforeunload', (e) => { if (JSON.stringify(db) !== saved || Wiki.isDirty()) { e.preventDefault(); e.returnValue = ''; } });
Wiki.init({ setTab, toast });
fetch('/api/status').then(r => r.json()).then(s => { ui.serverOk = !!s && s.api >= API_NEEDED; status(); }).catch(() => { ui.serverOk = false; status(); });
render();
