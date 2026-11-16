// wiki-format.mjs — the world bible's markdown files (../Lore, Obsidian vault) without a library:
// the YAML front matter subset the Lore files use, wiki links, quest status tags, and line-level
// edits that leave the rest of a file byte for byte as it was. Shared by the editor server
// (lore-store.mjs) and the wiki page (wiki.js); no Node or DOM APIs here.

export const STATUSES = ['идея', 'взять-в-игру', 'в-работе', 'реализовано'];
export const STATUS_LABEL = { 'идея': 'Идея', 'взять-в-игру': 'Взять в игру', 'в-работе': 'В работе', 'реализовано': 'Реализовано' };

// Lore folders -> a kind. `dir` is where a new entry of that kind goes.
export const KINDS = {
    characters: { label: 'Персонажи', dir: 'characters' },
    locations: { label: 'Места', dir: 'worldbuilding/locations' },
    factions: { label: 'Фракции', dir: 'worldbuilding/factions' },
    artifacts: { label: 'Предметы', dir: 'worldbuilding/artifacts' },
    systems: { label: 'Системы и правила', dir: 'worldbuilding/systems' },
    terms: { label: 'Словарь', dir: 'glossary/terms' },
    quests: { label: 'Задания', dir: 'quests' },
    arcs: { label: 'Сюжетные арки', dir: 'plot/arcs' },
    questions: { label: 'Открытые вопросы', dir: 'continuity/questions' },
    promises: { label: 'Обещания сюжета', dir: 'continuity/promises' },
    plot: { label: 'Сюжет', dir: 'plot' },
    general: { label: 'Общее', dir: '' }
};
export const KIND_ORDER = ['characters', 'locations', 'factions', 'artifacts', 'systems', 'quests', 'arcs', 'plot', 'questions', 'promises', 'terms', 'general'];

/** The kind of a Lore-relative path ('worldbuilding/locations/kromka.md' -> 'locations'). */
export function kindOf(rel) {
    const parts = rel.split('/');
    if (parts.length === 1) return 'general';
    const dir = parts.slice(0, -1).join('/');
    for (const [k, v] of Object.entries(KINDS)) if (v.dir && v.dir === dir) return k;
    if (parts[0] === 'glossary') return 'terms';
    if (parts[0] === 'plot') return 'plot';
    return 'general';
}

/** A path the wiki may read or write: Lore-relative, forward slashes, .md, no '..', no hidden parts. */
export function isSafeRel(rel) {
    if (typeof rel !== 'string' || !rel || rel.length > 200) return false;
    if (rel.startsWith('/') || /^[a-zA-Z]:/.test(rel) || rel.includes('\\') || rel.includes('\0')) return false;
    if (!rel.endsWith('.md')) return false;
    return rel.split('/').every(p => p && p !== '.' && p !== '..' && !p.startsWith('.'));
}

export const ID_RE = /^[a-z0-9][a-z0-9-]*$/;

const TRANSLIT = { а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'yo', ж: 'zh', з: 'z', и: 'i', й: 'y', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'kh', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'shch', ъ: '', ы: 'y', ь: '', э: 'e', ю: 'yu', я: 'ya' };
/** 'Ренье Ашкар' -> 'renye-ashkar' (the Lore id convention). */
export function slugify(name) {
    const s = String(name || '').toLowerCase().replace(/[ьъ](?=[еёюяи])/g, 'y').split('').map(c => (c in TRANSLIT ? TRANSLIT[c] : c)).join('');
    return s.replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);
}

// --- Front matter ---------------------------------------------------------------------------

/** { front, body, nl }: front — the YAML text between the --- lines (null when there is none). */
export function splitFront(text) {
    const nl = text.includes('\r\n') ? '\r\n' : '\n';
    const m = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(text);
    if (!m) return { front: null, body: text, nl };
    return { front: m[1], body: text.slice(m[0].length), nl };
}

export function joinFront(front, body, nl = '\n') {
    if (front == null) return body;
    return '---' + nl + front.replace(/\r?\n/g, nl) + nl + '---' + nl + body;
}

function scalar(v) {
    v = v.trim();
    if (v === '' || v === '~' || v === 'null') return '';
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
        const inner = v.slice(1, -1);
        return v[0] === '"' ? inner.replace(/\\"/g, '"').replace(/\\\\/g, '\\') : inner.replace(/''/g, "'");
    }
    if (/^-?\d+(\.\d+)?$/.test(v)) return Number(v);
    if (v === 'true') return true;
    if (v === 'false') return false;
    return v;
}

function inlineList(v) {
    const inner = v.trim().slice(1, -1);
    if (!inner.trim()) return [];
    const out = []; let cur = ''; let q = '';
    for (const c of inner) {
        if (q) { cur += c; if (c === q) q = ''; continue; }
        if (c === '"' || c === "'") { q = c; cur += c; continue; }
        if (c === ',') { out.push(scalar(cur)); cur = ''; continue; }
        cur += c;
    }
    if (cur.trim()) out.push(scalar(cur));
    return out;
}

/** The subset the Lore uses: `key: scalar`, `key: [a, b]`, `key:` + `  - item` lines. Nested maps are kept as raw text. */
export function parseFront(front) {
    const out = {};
    if (!front) return out;
    const lines = front.split(/\r?\n/);
    for (let i = 0; i < lines.length; i++) {
        const m = /^([A-Za-z_][\w-]*):\s*(.*)$/.exec(lines[i]);
        if (!m) continue;
        const [, key, rest] = m;
        if (rest.trim().startsWith('[') && rest.trim().endsWith(']')) { out[key] = inlineList(rest); continue; }
        if (rest.trim() !== '') { out[key] = scalar(rest); continue; }
        const items = []; let raw = [];
        while (i + 1 < lines.length && /^\s+\S|^\s*$/.test(lines[i + 1]) && !/^[A-Za-z_][\w-]*:/.test(lines[i + 1])) {
            i++;
            const li = /^\s*-\s+(.*)$/.exec(lines[i]);
            if (li) items.push(scalar(li[1])); else if (lines[i].trim()) raw.push(lines[i].trim());
        }
        out[key] = items.length ? items : raw.length ? raw.join('; ') : '';
    }
    return out;
}

// --- Links ----------------------------------------------------------------------------------

/** '[[kromka|Кромка]]' / 'kromka#History' / '"[[x]]"' -> 'kromka'. */
export function linkTarget(s) {
    s = String(s == null ? '' : s).trim().replace(/^"|"$/g, '').replace(/^\[\[|\]\]$/g, '');
    s = s.split('|')[0].split('#')[0].trim();
    return s.replace(/\.md$/, '');
}

/** All [[links]] and ![[embeds]] of a text: [{ target, label, embed }]. */
export function wikiLinks(text) {
    const out = [];
    const re = /(!?)\[\[([^\]\n]+)\]\]/g; let m;
    while ((m = re.exec(text))) {
        const [target, label] = m[2].split('|');
        out.push({ target: target.split('#')[0].trim(), label: (label || '').trim(), embed: m[1] === '!' });
    }
    return out;
}

export const IMAGE_RE = /\.(png|jpe?g|webp|gif)$/i;

/** The title of an entry: name / title / term in the front matter, else the first # heading, else the file name. */
export function entryTitle(fm, body, rel) {
    const t = fm.name || fm.title || fm.term;
    if (t) return String(t);
    const h = /^#\s+(.+)$/m.exec(body || '');
    if (h) return h[1].trim();
    return rel.split('/').pop().replace(/\.md$/, '');
}

/** The status tag of a quest ('статус/идея' -> 'идея'), '' when there is none. */
export function statusOf(fm) {
    const tags = Array.isArray(fm.tags) ? fm.tags : fm.tags ? [fm.tags] : [];
    const s = tags.map(String).filter(t => t.startsWith('статус/')).map(t => t.slice(7));
    return s.length === 1 ? s[0] : s.length ? s.join(',') : '';
}

// --- Line-level edits of the front matter ------------------------------------------------------

/** Sets the quest status tag; everything else stays as it was. */
export function setStatus(text, status) {
    if (!STATUSES.includes(status)) throw new Error('bad status ' + status);
    const { front, body, nl } = splitFront(text);
    if (front == null) return joinFront('tags:\n  - квест\n  - статус/' + status, body, nl);
    let lines = front.split(/\r?\n/);
    const had = lines.some(l => /^\s*-\s*["']?статус\//.test(l));
    if (had) {
        let done = false;
        lines = lines.filter(l => {
            if (!/^\s*-\s*["']?статус\//.test(l)) return true;
            if (done) return false;
            done = true; return true;
        }).map(l => (/^\s*-\s*["']?статус\//.test(l) ? l.replace(/статус\/[^\s"']+/, 'статус/' + status) : l));
        return joinFront(lines.join('\n'), body, nl);
    }
    return joinFront(addItemLines(lines, 'tags', 'статус/' + status).join('\n'), body, nl);
}

function quoteItem(v) { return /^[\w\/а-яё-]+$/i.test(v) ? v : '"' + v.replace(/"/g, '\\"') + '"'; }

function addItemLines(lines, key, value) {
    const i = lines.findIndex(l => new RegExp('^' + key + ':').test(l));
    const item = '  - ' + quoteItem(value);
    if (i < 0) return [...lines, key + ':', item];
    const rest = lines[i].slice(key.length + 1).trim();
    if (rest.startsWith('[')) {
        const items = inlineList(rest).map(String);
        return [...lines.slice(0, i), key + ':', ...items.map(x => '  - ' + quoteItem(x)), item, ...lines.slice(i + 1)];
    }
    let j = i + 1;
    while (j < lines.length && /^\s+-\s/.test(lines[j])) j++;
    return [...lines.slice(0, j), item, ...lines.slice(j)];
}

/** Adds `value` to the list `key` (creates it, turns `key: []` into a block list); a value already there is not doubled. */
export function addListItem(text, key, value) {
    const { front, body, nl } = splitFront(text);
    const fm = parseFront(front || '');
    const list = Array.isArray(fm[key]) ? fm[key].map(String) : [];
    if (list.some(x => linkTarget(x) === linkTarget(value) && x.includes('[[') === value.includes('[['))) return text;
    return joinFront(addItemLines((front || '').split(/\r?\n/).filter((l, i, a) => a.length > 1 || l), key, value).join('\n'), body, nl);
}

/** Removes from the list `key` every item whose link target is `target`. */
export function removeListItem(text, key, target) {
    const { front, body, nl } = splitFront(text);
    if (front == null) return text;
    const lines = front.split(/\r?\n/);
    const i = lines.findIndex(l => new RegExp('^' + key + ':').test(l));
    if (i < 0) return text;
    const rest = lines[i].slice(key.length + 1).trim();
    if (rest.startsWith('[')) {
        const items = inlineList(rest).map(String).filter(x => linkTarget(x) !== target);
        lines[i] = key + ': ' + (items.length ? '[' + items.map(quoteItem).join(', ') + ']' : '[]');
        return joinFront(lines.join('\n'), body, nl);
    }
    const out = [lines[i]]; let j = i + 1;
    for (; j < lines.length && /^\s+-\s/.test(lines[j]); j++) {
        const v = scalar(lines[j].replace(/^\s+-\s/, ''));
        if (linkTarget(String(v)) !== target) out.push(lines[j]);
    }
    if (out.length === 1) out[0] = key + ': []';
    return joinFront([...lines.slice(0, i), ...out, ...lines.slice(j)].join('\n'), body, nl);
}

// --- Templates of new entries -----------------------------------------------------------------

const SECTIONS = {
    characters: ['Appearance', 'Personality & Traits', 'Backstory', 'Motivations & Goals', 'Voice & Speech Patterns', 'Character Arc'],
    locations: ['Description', 'History', 'Culture & Customs', 'Notable Features', 'Current State'],
    factions: ['Purpose', 'Power Base', 'Members', 'Conflicts'],
    artifacts: ['Description', 'Function', 'History', 'Current State'],
    systems: ['Overview', 'Rules & Limitations', 'History', 'Practitioners', 'Impact on Society'],
    terms: ['Definition', 'Usage Notes'],
    quests: ['Суть', 'Шаги', 'Развилки', 'Награда', 'Заметки']
};

/** The text of a new entry of `kind` (the same front matter the story CLI writes for that kind). */
export function newEntryText(kind, title) {
    const q = (s) => '"' + String(s).replace(/"/g, '\\"') + '"';
    const fm = {
        characters: ['name: ' + q(title), 'role: supporting', 'status: alive', 'aliases: []', 'relationships: []', 'locations: []', 'tags: []', 'arc: ""'],
        locations: ['name: ' + q(title), 'type: place', 'region: ""', 'population: ""', 'controlled-by: ""', 'notable-characters: []', 'tags: []', 'status: unknown'],
        factions: ['name: ' + q(title), 'type: other', 'status: active', 'members: []', 'locations: []', 'tags: []'],
        artifacts: ['name: ' + q(title), 'type: object', 'status: active', 'owner: ""', 'location: ""', 'tags: []'],
        systems: ['name: ' + q(title), 'type: other', 'prevalence: uncommon'],
        terms: ['term: ' + q(title), 'category: term', 'aliases: []'],
        quests: ['type: quest', 'title: ' + q(title), 'tags:', '  - квест', '  - статус/идея', 'chain: ""', 'order: 1', 'giver: ""', 'characters: []',
            'location: ""', 'act: ""', 'tier: 0', 'game_id: ""', 'leads_to: []']
    }[kind];
    if (!fm) throw new Error('bad kind ' + kind);
    const body = SECTIONS[kind].map(s => '## ' + s + '\n\n').join('');
    return '---\n' + fm.join('\n') + '\n---\n\n# ' + title + '\n\n' + body.trimEnd() + '\n';
}
export const NEW_KINDS = Object.keys(SECTIONS);
