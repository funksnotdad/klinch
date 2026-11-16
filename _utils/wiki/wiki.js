// wiki.js — the world bible and the quest board inside the items editor (/_utils/items/, tabs
// «Библия мира» and «Задания»). Reads and writes the very .md files of ../Lore (the Obsidian
// vault) through the editor server (/api/lore/*): nothing is copied, Obsidian and this page edit
// the same text. Illustrations come from ../Артбук and ../Lore/_иллюстрации (GET /vault/…).
// Quests: notes in Lore/quests with a status tag (статус/идея → взять-в-игру → в-работе →
// реализовано), `leads_to` links between them and `game_id` — the id in js/QuestData.js.
import {
    STATUSES, STATUS_LABEL, KINDS, KIND_ORDER, NEW_KINDS, splitFront, joinFront, parseFront, linkTarget,
    setStatus, addListItem, removeListItem, slugify, ID_RE, IMAGE_RE
} from './wiki-format.mjs';

/* global QUESTS */
const store = {
    get(k, d) { try { const v = localStorage.getItem('klinch.wiki.' + k); return v == null ? d : v; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('klinch.wiki.' + k, v); } catch (e) { /* storage blocked */ } }
};

const W = {
    loaded: false, loading: false, err: '', lore: '', entries: [], byId: new Map(), byPath: new Map(), images: [], imgByName: new Map(),
    sel: store.get('sel', ''), page: null, edit: null, kind: store.get('kind', '*'), search: '', view: 'page',
    qview: store.get('qview', 'board'), qsel: '', linking: '', main: null, mode: 'wiki',
    /** @type {{ setTab: (t: string) => void, toast: (t: string, bad?: boolean) => void }} */
    host: { setTab: () => {}, toast: () => {} }
};

// Section and property names of the Lore files (English in the files, the story CLI's) shown in Russian.
const SEC_RU = {
    'Appearance': 'Внешность', 'Personality & Traits': 'Характер', 'Backstory': 'Предыстория', 'Motivations & Goals': 'Мотивы и цели',
    'Voice & Speech Patterns': 'Голос и речь', 'Character Arc': 'Арка', 'Timeline': 'Хронология', 'Description': 'Описание', 'History': 'История',
    'Culture & Customs': 'Обычаи', 'Notable Features': 'Особенности', 'Current State': 'Сейчас', 'Overview': 'Обзор', 'Rules & Limitations': 'Правила',
    'Practitioners': 'Кто причастен', 'Impact on Society': 'Влияние', 'Purpose': 'Цель', 'Power Base': 'Опора', 'Members': 'Состав', 'Conflicts': 'Конфликты',
    'Function': 'Действие', 'Definition': 'Определение', 'Usage Notes': 'Как употреблять', 'Question': 'Вопрос', 'Evidence': 'Что известно',
    'Resolution Plan': 'Как разрешится', 'Setup': 'Завязка', 'Payoff': 'Развязка', 'Tracking Notes': 'Заметки', 'Rising Action': 'Развитие',
    'Climax': 'Кульминация', 'Resolution': 'Итог', 'Plot Points': 'Поворотные точки', 'Foreshadowing': 'Предвестия', 'Synopsis': 'Синопсис',
    'Tone & Style': 'Тон и стиль', 'Inspirations': 'Вдохновения', 'Notes': 'Заметки'
};
const PROP_RU = {
    name: 'Имя', title: 'Название', term: 'Термин', role: 'Роль', status: 'Статус', aliases: 'Также', relationships: 'Связи', locations: 'Места',
    tags: 'Теги', arc: 'Арка', type: 'Тип', region: 'Регион', population: 'Население', 'controlled-by': 'Под чьей властью', 'notable-characters': 'Кто здесь',
    members: 'Состав', owner: 'Владелец', location: 'Где', prevalence: 'Распространённость', category: 'Категория', chain: 'Цепочка', order: 'Порядок',
    giver: 'Кто даёт', characters: 'Персонажи', act: 'Акт', tier: 'Ярус', game_id: 'id в игре', leads_to: 'Ведёт к', introduced: 'Введён',
    resolved: 'Разрешён', planted: 'Посеяно', payoff: 'Развязка', arcs: 'Арки', themes: 'Темы', acts: 'Акты', genre: 'Жанр', 'sub-genre': 'Поджанр',
    'setting-era': 'Эпоха', pov: 'Точка зрения', 'pov-note': 'О точке зрения', tense: 'Время', form: 'Форма', language: 'Язык', premise: 'Премиса',
    'counter-premise': 'Контрпремиса', born: 'Родился', 'died-in': 'Погиб'
};
const VAL_RU = {
    protagonist: 'главный герой', antagonist: 'противник', supporting: 'второй план', minor: 'эпизод', deuteragonist: 'второй герой', narrator: 'рассказчик',
    alive: 'жив(а)', deceased: 'мёртв(а)', missing: 'пропал(а)', unknown: 'неизвестно', active: 'действует', hidden: 'скрыто', lost: 'утрачено',
    destroyed: 'уничтожено', disbanded: 'распущено', planning: 'замысел', open: 'открыт', answered: 'отвечен', planned: 'задумано', planted: 'посеяно',
    'paid-off': 'развязано', approved: 'утверждено', draft: 'черновик', main: 'главная', subplot: 'побочная', character: 'персонажная', thematic: 'тематическая'
};
const PROP_HIDE = ['name', 'title', 'term', 'schema-version', 'type'];

// --- Helpers ------------------------------------------------------------------------------------

function h(tag, attrs, ...kids) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
        if (v == null || v === false) continue;
        if (k === 'class') el.className = v;
        else if (k === 'html') el.innerHTML = v;
        else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
        else if (k === 'value') /** @type {any} */ (el).value = v;
        else el.setAttribute(k, v === true ? '' : String(v));
    }
    for (const c of kids.flat(3)) if (c != null && c !== false) el.append(c instanceof Node ? c : String(c));
    return el;
}
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const toast = (t, bad) => W.host.toast(t, bad);
const isQuest = (e) => e.fm.type === 'quest' || (e.kind === 'quests' && !!e.status);

async function api(path, body) {
    const r = await fetch(path, body === undefined ? undefined : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const j = await r.json().catch(() => ({ ok: false, error: 'HTTP ' + r.status }));
    if (r.status === 404 && j.error === undefined) return { ok: false, code: 'old_server', error: 'перезапустите items.bat' };
    return j;
}

async function load(keepPage) {
    if (W.loading) return;
    W.loading = true;
    const [list, imgs] = await Promise.all([api('/api/lore/list'), api('/api/lore/images')]).catch(() => [{ ok: false, error: 'сервер недоступен' }, {}]);
    W.loading = false; W.loaded = true;
    if (!list.ok) { W.err = list.code === 'old_server' || !list.error ? 'Сервер редактора старый — перезапустите items.bat' : list.error; rerender(); return; }
    W.err = ''; W.lore = list.lore; W.entries = list.entries;
    W.byId = new Map(W.entries.map(e => [e.id, e])); W.byPath = new Map(W.entries.map(e => [e.path, e]));
    W.images = imgs.ok ? imgs.images : []; W.imgByName = new Map();
    for (const i of W.images) if (!W.imgByName.has(i.name)) W.imgByName.set(i.name, i);
    if (!keepPage || !W.page) await open(W.byPath.has(W.sel) ? W.sel : (W.byId.get('story') || W.entries[0] || {}).path, true);
    else rerender();
}

async function open(rel, quiet) {
    if (!rel) { W.page = null; rerender(); return; }
    if (W.edit && dirty() && !confirm('Есть несохранённые правки. Уйти без сохранения?')) return;
    const r = await api('/api/lore/read?path=' + encodeURIComponent(rel));
    if (!r.ok) { if (!quiet) toast('Не открылось: ' + r.error, true); return; }
    W.page = r; W.sel = rel; W.edit = null; W.view = 'page'; store.set('sel', rel);
    rerender();
    if (W.main) W.main.scrollTop = 0;
    window.scrollTo(0, 0);
}

function go(rel) {
    if (W.mode !== 'wiki') { W.sel = rel; store.set('sel', rel); W.page = null; W.host.setTab('wiki'); open(rel); return; }
    open(rel);
}

function rerender() {
    if (!W.main || !W.main.isConnected) return;
    W.main.textContent = '';
    if (W.mode === 'quests') buildQuests(W.main); else buildWiki(W.main);
}

/** Writes a text over the open file (mtime check); reloads the list. */
async function write(rel, text, mtime) {
    const r = await api('/api/lore/save', { path: rel, text, mtime });
    if (!r.ok) {
        toast(r.code === 'conflict' ? 'Файл изменили в другом месте (Obsidian?). Откройте заново и повторите.' : 'Не сохранено: ' + r.error, true);
        return null;
    }
    toast(r.same ? 'Без изменений' : 'Сохранено: ' + rel);
    return r;
}

/** Reads a file fresh, applies fn(text), writes it back. */
async function patch(rel, fn) {
    const cur = await api('/api/lore/read?path=' + encodeURIComponent(rel));
    if (!cur.ok) { toast('Не открылось: ' + cur.error, true); return false; }
    const r = await write(rel, fn(cur.text), cur.mtime);
    if (!r) return false;
    if (W.page && W.page.path === rel) W.page = { ...W.page, text: fn(cur.text), mtime: r.mtime };
    await load(true);
    return true;
}

// --- Markdown -> HTML (the subset the Lore uses) --------------------------------------------------

function imgUrl(src, baseRel) {
    src = linkTarget(src);
    let rel;
    if (src.includes('/')) {
        const parts = ('Lore/' + baseRel).split('/').slice(0, -1);
        for (const p of src.split('/')) { if (p === '..') parts.pop(); else if (p !== '.') parts.push(p); }
        rel = parts.join('/');
    } else {
        const im = W.imgByName.get(src);
        if (!im) return '';
        rel = im.path;
    }
    return '/vault/' + rel.split('/').map(encodeURIComponent).join('/');
}

function linkHtml(target, label) {
    const id = linkTarget(target);
    const e = W.byId.get(id);
    if (e) return `<a class="wl" data-go="${esc(e.path)}">${esc(label || e.title)}</a>`;
    if (/\.canvas$|\.base$/.test(id)) return `<span class="wl-dim">${esc(label || id)}</span>`;
    return `<span class="wl-broken" title="нет такой записи">${esc(label || id)}</span>`;
}

function inline(s, baseRel) {
    const codes = [];
    s = s.replace(/`([^`]+)`/g, (m, c) => { codes.push(c); return '\u0000' + (codes.length - 1) + '\u0000'; });
    s = esc(s);
    s = s.replace(/!\[\[([^\]]+)\]\]/g, (m, t) => {
        const name = t.split('|')[0];
        if (!IMAGE_RE.test(name)) return linkHtml(name, '');
        const u = imgUrl(name, baseRel);
        return u ? `<img class="wimg" src="${u}" alt="${esc(name)}" data-img="${esc(name)}">` : `<span class="wl-broken">нет картинки ${esc(name)}</span>`;
    });
    s = s.replace(/!\[([^\]]*)\]\(([^)]+)\)/g, (m, alt, u) => {
        const src = /^https?:/.test(u) ? '' : imgUrl(decodeURI(u.replace(/&amp;/g, '&')), baseRel);
        return src ? `<img class="wimg" src="${src}" alt="${alt}">` : `<span class="wl-broken">${alt || u}</span>`;
    });
    s = s.replace(/\[\[([^\]]+)\]\]/g, (m, t) => { const [a, b] = t.split('|'); return linkHtml(a.replace(/&amp;/g, '&'), b); });
    s = s.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (m, t, u) => {
        const file = decodeURI(u).split('/').pop().replace(/\.md$/, '');
        return W.byId.has(file) ? linkHtml(file, t) : `<span class="wl-dim" title="${u}">${t}</span>`;
    });
    s = s.replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/(^|[^*])\*([^*\s][^*]*)\*/g, '$1<i>$2</i>');
    return s.replace(/\u0000(\d+)\u0000/g, (m, i) => '<code>' + esc(codes[+i]) + '</code>');
}

function md(text, baseRel, skipTitle) {
    const lines = text.replace(/\r\n/g, '\n').split('\n');
    const out = []; let para = []; let i = 0;
    const flush = () => { if (para.length) { out.push('<p>' + inline(para.join(' '), baseRel) + '</p>'); para = []; } };
    while (i < lines.length) {
        const l = lines[i];
        if (/^```/.test(l)) {
            flush(); const code = []; i++;
            while (i < lines.length && !/^```/.test(lines[i])) code.push(lines[i++]);
            out.push('<pre>' + esc(code.join('\n')) + '</pre>'); i++; continue;
        }
        const hm = /^(#{1,6})\s+(.*)$/.exec(l);
        if (hm) {
            flush();
            const lvl = hm[1].length, t = hm[2].trim();
            if (!(lvl === 1 && skipTitle && skipTitle(t))) out.push(`<h${lvl + 1}>${inline(SEC_RU[t] || t, baseRel)}</h${lvl + 1}>`);
            i++; continue;
        }
        if (/^\s*---+\s*$/.test(l)) { flush(); out.push('<hr>'); i++; continue; }
        if (/^\|/.test(l)) {
            flush(); const rows = [];
            while (i < lines.length && /^\|/.test(lines[i])) rows.push(lines[i++]);
            const cells = (r) => r.replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map(c => c.trim().replace(/\\\|/g, '|'));
            const body = rows.filter(r => !/^\|[\s:|-]+\|?$/.test(r));
            out.push('<table class="md">' + body.map((r, k) => '<tr>' + cells(r).map(c => (k === 0 ? '<th>' : '<td>') + inline(c, baseRel) + (k === 0 ? '</th>' : '</td>')).join('') + '</tr>').join('') + '</table>');
            continue;
        }
        if (/^\s*>/.test(l)) {
            flush(); const q = [];
            while (i < lines.length && /^\s*>/.test(lines[i])) q.push(lines[i++].replace(/^\s*>\s?/, ''));
            out.push('<blockquote>' + md(q.join('\n'), baseRel) + '</blockquote>'); continue;
        }
        if (/^\s*([-*]|\d+\.)\s+/.test(l)) {
            flush(); const ordered = /^\s*\d+\./.test(l); const items = [];
            while (i < lines.length && /^\s*([-*]|\d+\.)\s+/.test(lines[i])) {
                const m = /^(\s*)([-*]|\d+\.)\s+(.*)$/.exec(lines[i]);
                items.push(`<li${m[1].length >= 2 ? ' class="sub"' : ''}>` + inline(m[3], baseRel) + '</li>'); i++;
                while (i < lines.length && /^\s{2,}\S/.test(lines[i]) && !/^\s*([-*]|\d+\.)\s+/.test(lines[i])) items[items.length - 1] = items[items.length - 1].replace('</li>', ' ' + inline(lines[i++].trim(), baseRel) + '</li>');
            }
            out.push((ordered ? '<ol>' : '<ul>') + items.join('') + (ordered ? '</ol>' : '</ul>')); continue;
        }
        if (!l.trim()) { flush(); i++; continue; }
        para.push(l.trim()); i++;
    }
    flush();
    return out.join('\n');
}

function bindLinks(el) {
    el.addEventListener('click', (ev) => {
        const a = /** @type {HTMLElement} */ (ev.target).closest('[data-go]');
        if (a) { ev.preventDefault(); go(a.getAttribute('data-go')); return; }
        const im = /** @type {HTMLElement} */ (ev.target).closest('img.wimg');
        if (im) lightbox(/** @type {HTMLImageElement} */ (im).src, im.getAttribute('alt'));
    });
    return el;
}

function propValue(v) {
    const list = Array.isArray(v) ? v : [v];
    if (!list.length || (list.length === 1 && (list[0] === '' || list[0] == null))) return h('span', { class: 'dim' }, '—');
    return h('span', { html: list.map(x => inline(String(x).includes('[[') ? '[[' + linkTarget(x) + ']]' : W.byId.has(String(x)) ? '[[' + x + ']]' : VAL_RU[String(x)] || String(x), '')).join(', ') });
}

// --- Modals -------------------------------------------------------------------------------------

function modal(title, body, wide) {
    const back = h('div', { class: 'wmodal-back', onclick: (e) => { if (e.target === back) back.remove(); } },
        h('div', { class: 'wmodal' + (wide ? ' wide' : '') }, h('div', { class: 'wmodal-head' }, h('b', {}, title), h('button', { class: 'small', onclick: () => back.remove() }, '✕')), body));
    document.body.append(back);
    return back;
}

function lightbox(src, name) {
    const back = modal(name || '', h('img', { class: 'wlight', src }), true);
    back.querySelector('.wlight').addEventListener('click', () => back.remove());
}

async function uploadFiles(files) {
    let last = '';
    for (const f of files) {
        const r = await fetch('/api/lore/upload?name=' + encodeURIComponent(f.name), { method: 'POST', body: f }).then(x => x.json()).catch(() => ({ ok: false, error: 'сеть' }));
        if (r.ok) { last = r.name; toast('Загружено: ' + r.path); } else toast('Не загружено ' + f.name + ': ' + r.error, true);
    }
    await load(true);
    return last;
}

/** A picker of illustrations: calls pick(name). */
function pickImage(pick) {
    let q = '';
    const grid = h('div', { class: 'wgal' });
    const fill = () => {
        grid.textContent = '';
        for (const im of W.images.filter(x => !x.archived && (!q || x.path.toLowerCase().includes(q)))) {
            grid.append(h('div', { class: 'wcard', onclick: () => { back.remove(); pick(im.name); } },
                h('img', { src: '/vault/' + im.path.split('/').map(encodeURIComponent).join('/'), loading: 'lazy' }), h('div', { class: 'cap' }, im.name)));
        }
    };
    const up = h('input', { type: 'file', accept: 'image/png,image/jpeg,image/webp,image/gif', onchange: async () => { const n = await uploadFiles([...up.files]); if (n) { back.remove(); pick(n); } } });
    const back = modal('Иллюстрация', h('div', {},
        h('div', { class: 'toolbar' }, h('input', { placeholder: 'Поиск по имени…', oninput: (e) => { q = e.target.value.toLowerCase(); fill(); } }),
            h('label', { class: 'upl' }, 'Загрузить с диска…', up)), grid), true);
    fill();
}

function pickEntry(pick) {
    let q = '';
    const list = h('div', { class: 'wpick' });
    const fill = () => {
        list.textContent = '';
        for (const e of W.entries.filter(x => !q || (x.title + ' ' + x.id).toLowerCase().includes(q)).sort((a, b) => a.title.localeCompare(b.title, 'ru')))
            list.append(h('div', { class: 'row', onclick: () => { back.remove(); pick(e); } }, e.title, h('span', { class: 'sub' }, KINDS[e.kind].label)));
    };
    const back = modal('Ссылка на запись', h('div', {}, h('input', { placeholder: 'Поиск…', oninput: (e) => { q = e.target.value.toLowerCase(); fill(); } }), list));
    fill();
}

function newEntry(kind, after) {
    const kindSel = h('select', {}, NEW_KINDS.map(k => h('option', { value: k, selected: k === kind }, KINDS[k].label)));
    const title = h('input', { placeholder: 'Название по-русски' });
    const id = h('input', { class: 'mono', placeholder: 'id-latinitsey' });
    let touched = false;
    title.addEventListener('input', () => { if (!touched) /** @type {any} */ (id).value = slugify(/** @type {any} */ (title).value); });
    id.addEventListener('input', () => { touched = true; });
    const back = modal('Новая запись', h('div', {},
        h('label', { class: 'f' }, h('span', {}, 'Вид'), kindSel), h('label', { class: 'f' }, h('span', {}, 'Название'), title),
        h('label', { class: 'f' }, h('span', {}, 'Имя файла (id)'), id),
        h('div', { class: 'note' }, 'Файл ляжет в Lore/' + '…' + ' по виду; id — латиницей через дефис, по нему ставятся ссылки [[id]].'),
        h('div', { class: 'toolbar' }, h('button', { class: 'primary', onclick: async () => {
            const v = /** @type {any} */ (id).value.trim();
            if (!ID_RE.test(v)) { toast('id: латиница, цифры и дефис', true); return; }
            if (W.byId.has(v)) { toast('Запись с таким id уже есть', true); return; }
            const r = await api('/api/lore/new', { kind: /** @type {any} */ (kindSel).value, title: /** @type {any} */ (title).value, id: v });
            if (!r.ok) { toast('Не создано: ' + r.error, true); return; }
            back.remove(); toast('Создано: ' + r.path);
            await load(true);
            if (after) await after(r.path, v);
            go(r.path); W.page = null;
            await open(r.path); startEdit();
        } }, 'Создать'))));
    setTimeout(() => title.focus(), 0);
}

// --- The wiki tab -------------------------------------------------------------------------------

function dirty() {
    if (!W.edit || !W.page) return false;
    const { front, body, nl } = splitFront(W.page.text);
    return W.edit.front !== (front == null ? null : front.replace(/\r\n/g, '\n')) || W.edit.body !== body.replace(/\r\n/g, '\n');
}

function startEdit() {
    if (!W.page) return;
    const { front, body, nl } = splitFront(W.page.text);
    W.edit = { front: front == null ? null : front.replace(/\r\n/g, '\n'), body: body.replace(/\r\n/g, '\n'), nl };
    rerender();
}

async function saveEdit() {
    if (!W.edit || !W.page) return;
    const text = joinFront(W.edit.front, W.edit.body, W.edit.nl).replace(/\n/g, W.edit.nl);
    const r = await write(W.page.path, text, W.page.mtime);
    if (!r) return;
    W.page = { ...W.page, text, mtime: r.mtime };
    W.edit = null;
    await load(true);
}

function sidebar() {
    const counts = {};
    for (const e of W.entries) counts[e.kind] = (counts[e.kind] || 0) + 1;
    const q = W.search.toLowerCase();
    const list = W.entries.filter(e => (W.kind === '*' || e.kind === W.kind) && (!q || (e.title + ' ' + e.id + ' ' + (e.fm.aliases || '')).toLowerCase().includes(q)))
        .sort((a, b) => (KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind)) || a.title.localeCompare(b.title, 'ru'));
    const search = h('input', { placeholder: 'Поиск…', value: W.search, oninput: (e) => { W.search = e.target.value; const pos = e.target.selectionStart; rerender(); const s = /** @type {HTMLInputElement} */ (document.querySelector('.wside input')); if (s) { s.focus(); s.setSelectionRange(pos, pos); } } });
    return h('div', { class: 'box wside' },
        h('div', { class: 'toolbar' }, h('button', { class: 'primary small', onclick: () => newEntry(W.kind !== '*' && NEW_KINDS.includes(W.kind) ? W.kind : 'characters') }, '+ Новая запись'),
            h('button', { class: 'small' + (W.view === 'gallery' ? ' active' : ''), onclick: () => { W.view = W.view === 'gallery' ? 'page' : 'gallery'; rerender(); } }, 'Галерея')),
        search,
        h('div', { class: 'wkinds' }, h('button', { class: 'small' + (W.kind === '*' ? ' active' : ''), onclick: () => { W.kind = '*'; store.set('kind', '*'); rerender(); } }, 'Все ' + W.entries.length),
            KIND_ORDER.filter(k => counts[k]).map(k => h('button', { class: 'small' + (W.kind === k ? ' active' : ''), onclick: () => { W.kind = k; store.set('kind', k); rerender(); } }, KINDS[k].label + ' ' + counts[k]))),
        h('div', { class: 'wlist' }, list.map(e => h('div', { class: 'row' + (W.page && W.page.path === e.path ? ' sel' : ''), onclick: () => open(e.path) },
            isQuest(e) ? h('span', { class: 'dot st-' + (e.status || 'none'), title: STATUS_LABEL[e.status] || 'без статуса' }) : null,
            e.title, W.kind === '*' ? h('span', { class: 'sub' }, KINDS[e.kind].label) : null))));
}

function pageView() {
    const p = W.page, e = W.byPath.get(p.path) || { kind: 'general', fm: {}, title: p.path, id: '' };
    const { front, body } = splitFront(p.text);
    const fm = parseFront(front);
    const back = W.entries.filter(x => x.links.includes(e.id) && x.path !== p.path);
    const box = h('div', { class: 'box wpage' });
    box.append(h('div', { class: 'whead' },
        h('div', {}, h('div', { class: 'wkind' }, KINDS[e.kind].label), h('h1', {}, e.title), h('div', { class: 'note mono' }, 'Lore/' + p.path)),
        h('div', { class: 'toolbar' },
            isQuest(e) ? h('select', { class: 'st-sel st-' + (e.status || 'none'), onchange: async (ev) => { await patch(p.path, (t) => setStatus(t, ev.target.value)); } },
                h('option', { value: '', disabled: true, selected: !e.status }, 'статус…'), STATUSES.map(s => h('option', { value: s, selected: e.status === s }, STATUS_LABEL[s]))) : null,
            h('button', { class: 'small', onclick: () => pickImage(async (name) => { await patch(p.path, (t) => insertImage(t, name)); }) }, '+ Иллюстрация'),
            h('button', { class: 'primary small', onclick: startEdit }, 'Править'),
            W.lore ? h('a', { class: 'small btnlink', href: 'obsidian://open?path=' + encodeURIComponent(W.lore.replace(/\\/g, '/') + '/' + p.path) }, 'В Obsidian') : null)));
    const keys = Object.keys(fm).filter(k => !PROP_HIDE.includes(k) || (k === 'type' && !isQuest(e)));
    if (keys.length) box.append(h('table', { class: 'wprops' }, keys.map(k => h('tr', {}, h('th', {}, PROP_RU[k] || k), h('td', {}, propValue(fm[k]))))));
    box.append(bindLinks(h('div', { class: 'wmd', html: md(body, p.path, (t) => t === e.title || t.startsWith(e.title)) })));
    if (back.length) box.append(h('div', { class: 'wback' }, h('h3', {}, 'Ссылаются сюда'), h('div', { class: 'links' }, back.map(x => h('a', { onclick: () => go(x.path) }, x.title)))));
    return box;
}

/** Puts ![[name]] under the first ## heading (Appearance for a character), else after the # title. */
function insertImage(text, name) {
    const { front, body, nl } = splitFront(text);
    const lines = body.split(/\r?\n/);
    let at = lines.findIndex(l => /^##\s/.test(l));
    if (at < 0) at = lines.findIndex(l => /^#\s/.test(l));
    const add = ['', '![[' + name + ']]'];
    const out = at < 0 ? [...add.slice(1), '', ...lines] : [...lines.slice(0, at + 1), ...add, ...lines.slice(at + 1)];
    return joinFront(front, out.join(nl), nl);
}

function editView() {
    const p = W.page, ed = W.edit;
    const preview = bindLinks(h('div', { class: 'wmd' }));
    const upd = () => { preview.innerHTML = md(ed.body, p.path); };
    const fr = ed.front == null ? null : h('textarea', { class: 'mono wfront', spellcheck: 'false', oninput: (e) => { ed.front = e.target.value; } });
    if (fr) /** @type {any} */ (fr).value = ed.front;
    const bd = h('textarea', { class: 'wbody', oninput: (e) => { ed.body = e.target.value; upd(); } });
    /** @type {any} */ (bd).value = ed.body;
    const ins = (s) => {
        const ta = /** @type {HTMLTextAreaElement} */ (bd);
        const a = ta.selectionStart, b = ta.selectionEnd;
        ta.setRangeText(s, a, b, 'end'); ed.body = ta.value; upd(); ta.focus();
    };
    upd();
    return h('div', { class: 'box wpage' },
        h('div', { class: 'whead' }, h('h1', {}, 'Правка: ' + ((W.byPath.get(p.path) || {}).title || p.path)),
            h('div', { class: 'toolbar' },
                h('button', { class: 'small', onclick: () => pickImage((n) => ins('![[' + n + ']]')) }, '+ Иллюстрация'),
                h('button', { class: 'small', onclick: () => pickEntry((e) => ins('[[' + e.id + '|' + e.title + ']]')) }, '+ Ссылка'),
                h('button', { class: 'small', onclick: () => { if (!dirty() || confirm('Отменить правки?')) { W.edit = null; rerender(); } } }, 'Отмена'),
                h('button', { class: 'primary small', onclick: saveEdit }, 'Сохранить · Ctrl+S'))),
        h('div', { class: 'wedit' },
            h('div', {}, fr ? [h('div', { class: 'note' }, 'Свойства (YAML) — технические поля, как в шаблоне'), fr] : null,
                h('div', { class: 'note' }, 'Текст (Markdown): ## раздел, **жирный**, [[id|ссылка]], ![[картинка.png]]'), bd),
            h('div', {}, h('div', { class: 'note' }, 'Просмотр'), preview)));
}

function galleryView() {
    const used = new Map();
    for (const e of W.entries) for (const n of e.images) { if (!used.has(n)) used.set(n, []); used.get(n).push(e); }
    const up = h('input', { type: 'file', multiple: true, accept: 'image/png,image/jpeg,image/webp,image/gif', onchange: async () => { await uploadFiles([...up.files]); rerender(); } });
    return h('div', { class: 'box wpage' },
        h('div', { class: 'whead' }, h('div', {}, h('h1', {}, 'Иллюстрации'), h('div', { class: 'note' }, W.images.filter(i => !i.archived).length + ' файлов · Артбук/ и Lore/_иллюстрации/ (архивы скрыты, но в записях показываются)')),
            h('div', { class: 'toolbar' }, h('label', { class: 'upl primary' }, 'Загрузить…', up))),
        h('div', { class: 'wgal big' }, W.images.filter(im => !im.archived).map(im => {
            const src = '/vault/' + im.path.split('/').map(encodeURIComponent).join('/');
            const u = used.get(im.name) || [];
            return h('div', { class: 'wcard' }, h('img', { src, loading: 'lazy', onclick: () => lightbox(src, im.name) }),
                h('div', { class: 'cap' }, im.name, h('div', { class: 'links' }, u.length ? u.map(e => h('a', { onclick: () => go(e.path) }, e.title)) : h('span', { class: 'dim' }, 'нигде не используется'))));
        })));
}

function buildWiki(main) {
    if (!W.loaded) { main.append(h('div', { class: 'empty' }, 'Загрузка библии мира…')); load(); return; }
    if (W.err) { main.append(h('div', { class: 'box' }, h('b', {}, 'Библия мира недоступна: '), W.err)); return; }
    main.append(h('div', { class: 'cols wiki' }, sidebar(),
        W.view === 'gallery' ? galleryView() : !W.page ? h('div', { class: 'empty' }, 'Выберите запись слева') : W.edit ? editView() : pageView()));
}

// --- The quests tab -----------------------------------------------------------------------------

const quests = () => W.entries.filter(isQuest);
const leadsOf = (e) => (Array.isArray(e.fm.leads_to) ? e.fm.leads_to : []).map(linkTarget).filter(Boolean);
const gameIds = () => (typeof QUESTS !== 'undefined' ? QUESTS.map(q => q.id) : null);

function questCard(e) {
    const card = h('div', { class: 'qcard st-' + (e.status || 'none'), draggable: 'true', onclick: () => { W.qsel = e.id; W.qview === 'board' ? go(e.path) : rerender(); } },
        h('b', {}, e.title), h('div', { class: 'note' }, [e.fm.chain, e.fm.giver].filter(Boolean).join(' · ')),
        e.fm.game_id ? h('div', { class: 'note mono' }, 'игра: ' + e.fm.game_id) : null);
    card.addEventListener('dragstart', (ev) => { ev.dataTransfer.setData('text/plain', e.path); });
    return card;
}

function board() {
    const cols = [...STATUSES, ''].filter(s => s || quests().some(e => !STATUSES.includes(e.status)));
    return h('div', { class: 'qboard' }, cols.map(s => {
        const col = h('div', { class: 'qcol' }, h('h3', {}, s ? STATUS_LABEL[s] : 'Без статуса'),
            quests().filter(e => (s ? e.status === s : !STATUSES.includes(e.status))).sort((a, b) => String(a.fm.chain).localeCompare(String(b.fm.chain), 'ru') || (a.fm.order || 0) - (b.fm.order || 0)).map(questCard));
        if (s) {
            col.addEventListener('dragover', (ev) => { ev.preventDefault(); col.classList.add('over'); });
            col.addEventListener('dragleave', () => col.classList.remove('over'));
            col.addEventListener('drop', async (ev) => { ev.preventDefault(); col.classList.remove('over'); const rel = ev.dataTransfer.getData('text/plain'); if (rel) await patch(rel, (t) => setStatus(t, s)); });
        }
        return col;
    }));
}

function map() {
    const qs = quests();
    const chains = [];
    for (const e of [...qs].sort((a, b) => (a.fm.tier || 0) - (b.fm.tier || 0))) { const c = String(e.fm.chain || 'Без цепочки'); if (!chains.includes(c)) chains.push(c); }
    const NW = 210, NH = 62, GX = 250, GY = 110, PAD = 30;
    const pos = new Map();
    chains.forEach((c, ci) => {
        qs.filter(e => String(e.fm.chain || 'Без цепочки') === c).sort((a, b) => (a.fm.order || 0) - (b.fm.order || 0))
            .forEach((e, k) => pos.set(e.id, { x: PAD + ci * GX, y: 50 + k * GY }));
    });
    const width = PAD * 2 + chains.length * GX, height = 80 + Math.max(1, ...[...pos.values()].map(p => p.y)) + NH;
    const NS = 'http://www.w3.org/2000/svg';
    const s = (tag, attrs, text) => { const el = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v)); if (text != null) el.textContent = text; return el; };
    const svg = s('svg', { width, height, class: 'qmap' });
    const defs = s('defs', {}); const mk = s('marker', { id: 'arr', viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: 7, markerHeight: 7, orient: 'auto' });
    mk.append(s('path', { d: 'M0,0 L10,5 L0,10 z', class: 'arrhead' })); defs.append(mk); svg.append(defs);
    chains.forEach((c, ci) => svg.append(s('text', { x: PAD + ci * GX, y: 26, class: 'qchain' }, c)));
    for (const e of qs) {
        const a = pos.get(e.id);
        for (const t of leadsOf(e)) {
            const b = pos.get(t);
            if (!b) continue;
            const same = a.x === b.x;
            const x1 = same ? a.x + NW / 2 : a.x + (b.x > a.x ? NW : 0), y1 = same ? a.y + NH : a.y + NH / 2;
            const x2 = same ? b.x + NW / 2 : b.x + (b.x > a.x ? 0 : NW), y2 = same ? b.y : b.y + NH / 2;
            const d = same ? `M${x1},${y1} C${x1},${y1 + 30} ${x2},${y2 - 30} ${x2},${y2}` : `M${x1},${y1} C${(x1 + x2) / 2},${y1} ${(x1 + x2) / 2},${y2} ${x2},${y2}`;
            svg.append(s('path', { d, class: 'qedge', 'marker-end': 'url(#arr)' }));
            const br = (e.branches || []).find(x => x.to === t);
            if (br) svg.append(s('text', { x: (x1 + x2) / 2 + 4, y: (y1 + y2) / 2 - 4, class: 'qlabel' }, br.label));
        }
    }
    for (const e of qs) {
        const p = pos.get(e.id);
        const g = s('g', { class: 'qnode st-' + (e.status || 'none') + (W.qsel === e.id ? ' sel' : '') + (W.linking ? ' linking' : ''), transform: `translate(${p.x},${p.y})` });
        g.append(s('rect', { width: NW, height: NH, rx: 8 }));
        g.append(s('text', { x: 10, y: 24, class: 'qt' }, e.title.length > 26 ? e.title.slice(0, 25) + '…' : e.title));
        g.append(s('text', { x: 10, y: 44, class: 'qs' }, (STATUS_LABEL[e.status] || 'без статуса') + (e.fm.game_id ? ' · ' + e.fm.game_id : '')));
        g.addEventListener('click', async () => {
            if (W.linking && W.linking !== e.id) {
                const from = W.byId.get(W.linking); W.linking = '';
                await patch(from.path, (t) => addListItem(t, 'leads_to', '[[' + e.id + ']]'));
                toast('Связь: ' + from.title + ' → ' + e.title); return;
            }
            W.linking = ''; W.qsel = e.id; rerender();
        });
        g.addEventListener('dblclick', () => go(e.path));
        svg.append(g);
    }
    const sel = W.byId.get(W.qsel);
    const side = h('div', { class: 'box qside' }, sel && isQuest(sel) ? [
        h('div', { class: 'wkind' }, 'Задание'), h('h2', {}, sel.title),
        h('div', { class: 'note' }, [sel.fm.chain, sel.fm.giver].filter(Boolean).join(' · ')),
        h('select', { class: 'st-sel st-' + (sel.status || 'none'), onchange: async (ev) => { await patch(sel.path, (t) => setStatus(t, ev.target.value)); } },
            h('option', { value: '', disabled: true, selected: !sel.status }, 'статус…'), STATUSES.map(s2 => h('option', { value: s2, selected: sel.status === s2 }, STATUS_LABEL[s2]))),
        h('h3', {}, 'Ведёт к'),
        leadsOf(sel).length ? leadsOf(sel).map(t => h('div', { class: 'row' }, (W.byId.get(t) || { title: t }).title,
            h('button', { class: 'small danger', title: 'убрать связь', onclick: async (ev) => { ev.stopPropagation(); await patch(sel.path, (x) => removeListItem(x, 'leads_to', t)); } }, '✕'))) : h('div', { class: 'note' }, 'никуда — конец цепочки'),
        h('div', { class: 'toolbar' },
            h('button', { class: W.linking ? 'active small' : 'small', onclick: () => { W.linking = W.linking ? '' : sel.id; rerender(); } }, W.linking ? 'Кликните цель… (отмена)' : 'Связать →'),
            h('button', { class: 'small', onclick: () => newEntry('quests', async (rel, id) => { await patch(sel.path, (t) => addListItem(t, 'leads_to', '[[' + id + ']]')); }) }, '+ Следующее задание'),
            h('button', { class: 'primary small', onclick: () => go(sel.path) }, 'Открыть'))
    ] : h('div', { class: 'note' }, 'Кликните задание на карте. Двойной клик — открыть страницу. «Связать →», затем клик по другому заданию — добавить стрелку (поле leads_to).'));
    return h('div', { class: 'cols qmapwrap' }, h('div', { class: 'box qmapbox' }, svg), side);
}

function check() {
    const qs = quests(), ids = gameIds(), issues = [];
    const add = (e, text) => issues.push({ e, text });
    for (const e of qs) {
        if (!e.status) add(e, 'нет тега статуса (#статус/…)');
        else if (!STATUSES.includes(e.status)) add(e, 'странный или двойной статус: ' + e.status);
        if (e.status === 'реализовано' && !e.fm.game_id) add(e, '«реализовано», но не указан game_id');
        if (e.fm.game_id && ids && !ids.includes(String(e.fm.game_id))) add(e, 'game_id «' + e.fm.game_id + '» нет в js/QuestData.js');
        if (e.fm.game_id && e.status !== 'реализовано' && ids && ids.includes(String(e.fm.game_id))) add(e, 'есть в игре, а статус «' + (STATUS_LABEL[e.status] || '—') + '»');
        for (const t of leadsOf(e)) if (!W.byId.has(t)) add(e, 'ведёт к несуществующему «' + t + '»');
    }
    const wikiGame = new Set(qs.map(e => String(e.fm.game_id || '')).filter(Boolean));
    const orphans = ids ? ids.filter(id => !wikiGame.has(id)) : [];
    return h('div', { class: 'box wpage' }, h('h1', {}, 'Сверка заданий с игрой'),
        h('div', { class: 'note' }, ids ? 'В коде игры (js/QuestData.js): ' + ids.length + ' заданий. В вики: ' + qs.length + '.' : 'js/QuestData.js не загрузился — сверка с кодом недоступна.'),
        issues.length ? h('table', {}, issues.map(x => h('tr', {}, h('td', {}, h('a', { class: 'links', onclick: () => go(x.e.path) }, x.e.title)), h('td', {}, x.text))))
            : h('div', { class: 'ok' }, '✓ Вики и код согласованы'),
        orphans.length ? [h('h3', {}, 'В игре есть, в вики нет'), h('div', {}, orphans.map(id => h('div', { class: 'row' }, h('span', { class: 'mono' }, id),
            h('button', { class: 'small', onclick: () => newEntry('quests', async (rel) => { await patch(rel, (t) => setStatus(t, 'реализовано').replace(/^game_id: .*$/m, 'game_id: "' + id + '"')); }) }, '+ Завести в вики'))))] : null);
}

function buildQuests(main) {
    if (!W.loaded) { main.append(h('div', { class: 'empty' }, 'Загрузка заданий…')); load(); return; }
    if (W.err) { main.append(h('div', { class: 'box' }, h('b', {}, 'Задания недоступны: '), W.err)); return; }
    const counts = STATUSES.map(s => STATUS_LABEL[s] + ' ' + quests().filter(e => e.status === s).length).join(' · ');
    main.append(h('div', { class: 'toolbar' },
        ['board', 'map', 'check'].map(v => h('button', { class: W.qview === v ? 'active' : '', onclick: () => { W.qview = v; store.set('qview', v); rerender(); } }, { board: 'Доска', map: 'Карта связей', check: 'Сверка с игрой' }[v])),
        h('button', { onclick: () => newEntry('quests') }, '+ Новое задание'),
        h('button', { onclick: () => load(true) }, 'Обновить'),
        h('span', { class: 'note' }, counts)));
    main.append(W.qview === 'map' ? map() : W.qview === 'check' ? check() : board());
}

export const Wiki = {
    init(host) { W.host = host; },
    renderWiki(main) { W.main = main; W.mode = 'wiki'; buildWiki(main); },
    renderQuests(main) { W.main = main; W.mode = 'quests'; buildQuests(main); },
    save() { if (W.edit) saveEdit(); },
    isDirty: dirty
};
