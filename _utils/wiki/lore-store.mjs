// lore-store.mjs — the world bible on disk for the editor server: the ../Lore markdown files (the
// Obsidian vault next to the game) and the illustrations of ../Артбук and ../Lore/_иллюстрации.
// Lists, reads and writes the same .md files Obsidian and the story CLI use — nothing is copied.
// A write checks the file's mtime (Obsidian or another session may have changed it) and keeps a
// backup in _utils/.backups/lore/. Node only; the server calls it, the tests — directly.
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { execFile } from 'node:child_process';
import { splitFront, parseFront, entryTitle, kindOf, statusOf, wikiLinks, isSafeRel, newEntryText, KINDS, NEW_KINDS, ID_RE, IMAGE_RE, linkTarget } from './wiki-format.mjs';

const BACKUP_KEEP = 60;
const IMAGE_DIRS = ['Артбук', 'Lore/_иллюстрации'];
const UPLOAD_DIR = 'Lore/_иллюстрации';
const MAX_IMAGE = 30 * 1024 * 1024;

/** Where the bible lives: KLINCH_LORE, else <game>/../Lore. */
export function loreDirs(root) {
    const lore = process.env.KLINCH_LORE ? path.resolve(process.env.KLINCH_LORE) : path.resolve(root, '..', 'Lore');
    return { lore, vault: path.dirname(lore) };
}

const fail = (code, error) => ({ ok: false, code, error });

function inside(dir, p) { const r = path.relative(dir, p); return !!r && !r.startsWith('..') && !path.isAbsolute(r); }

async function walk(dir, base, out, filter) {
    let ents;
    try { ents = await fsp.readdir(dir, { withFileTypes: true }); } catch (e) { return out; }
    for (const e of ents) {
        if (e.name.startsWith('.')) continue;
        const full = path.join(dir, e.name);
        if (e.isDirectory()) { if (filter.dir(e.name)) await walk(full, base, out, filter); }
        else if (filter.file(e.name)) out.push(path.relative(base, full).split(path.sep).join('/'));
    }
    return out;
}

/** Every entry: { path, id, kind, title, status, fm, links, images, mtime }. */
export async function listLore(root) {
    const { lore } = loreDirs(root);
    if (!fs.existsSync(lore)) return fail('no_lore', 'Lore folder not found: ' + lore);
    const files = await walk(lore, lore, [], { dir: (n) => !n.startsWith('_'), file: (n) => n.endsWith('.md') && n !== '_index.md' });
    const entries = [];
    for (const rel of files) {
        const full = path.join(lore, rel);
        const [text, st] = await Promise.all([fsp.readFile(full, 'utf8'), fsp.stat(full)]);
        const { front, body } = splitFront(text);
        const fm = parseFront(front);
        const links = wikiLinks(text);
        const fmLinks = Object.values(fm).flat().map(String).filter(v => v.includes('[[')).map(linkTarget);
        entries.push({
            path: rel, id: rel.split('/').pop().replace(/\.md$/, ''), kind: kindOf(rel), title: entryTitle(fm, body, rel),
            status: statusOf(fm), fm, mtime: st.mtimeMs,
            links: [...new Set([...links.filter(l => !l.embed).map(l => l.target), ...fmLinks])],
            images: [...new Set(links.filter(l => l.embed && IMAGE_RE.test(l.target)).map(l => l.target.split('/').pop()))],
            branches: [...body.matchAll(/^\s*-\s+\*\*(.+?)\*\*[^\n]*?(?:→|->)\s*\[\[([^\]|#]+)/gm)].map(m => ({ label: m[1].trim(), to: m[2].trim() }))
        });
    }
    return { ok: true, lore, entries };
}

export async function readLore(root, rel) {
    if (!isSafeRel(rel)) return fail('bad_path', 'bad path');
    const full = path.join(loreDirs(root).lore, rel);
    try {
        const [text, st] = await Promise.all([fsp.readFile(full, 'utf8'), fsp.stat(full)]);
        return { ok: true, path: rel, text, mtime: st.mtimeMs };
    } catch (e) { return fail('not_found', 'not found: ' + rel); }
}

async function backup(root, full, rel) {
    const dir = path.join(root, '_utils', '.backups', 'lore');
    await fsp.mkdir(dir, { recursive: true });
    const stamp = new Date().toISOString().replace(/[:T]/g, '-').replace('.', '-').slice(0, 23);
    await fsp.copyFile(full, path.join(dir, stamp + '__' + rel.replace(/\//g, '__')));
    const files = (await fsp.readdir(dir)).sort();
    for (const f of files.slice(0, Math.max(0, files.length - BACKUP_KEEP))) await fsp.unlink(path.join(dir, f)).catch(() => {});
}

/** Writes an existing entry. `mtime` — what the page loaded: a newer file on disk is a conflict, nothing is written. */
export async function saveLore(root, rel, text, mtime) {
    if (!isSafeRel(rel)) return fail('bad_path', 'bad path');
    if (typeof text !== 'string' || text.length > 2_000_000) return fail('bad_text', 'bad text');
    const full = path.join(loreDirs(root).lore, rel);
    let st;
    try { st = await fsp.stat(full); } catch (e) { return fail('not_found', 'not found: ' + rel); }
    if (typeof mtime === 'number' && Math.abs(st.mtimeMs - mtime) > 1) return fail('conflict', 'the file changed on disk since it was opened');
    const old = await fsp.readFile(full, 'utf8');
    if (old === text) return { ok: true, path: rel, mtime: st.mtimeMs, same: true };
    await backup(root, full, rel);
    await fsp.writeFile(full, text, 'utf8');
    const now = await fsp.stat(full);
    return { ok: true, path: rel, mtime: now.mtimeMs };
}

/** A new entry from the template of its kind: { ok, path } or fail('exists'). */
export async function createLore(root, kind, title, id) {
    if (!NEW_KINDS.includes(kind)) return fail('bad_kind', 'bad kind');
    title = String(title || '').trim();
    if (!title || title.length > 120 || /[\r\n]/.test(title)) return fail('bad_title', 'bad title');
    if (!ID_RE.test(id || '') || id.length > 60) return fail('bad_id', 'bad id');
    const rel = (KINDS[kind].dir ? KINDS[kind].dir + '/' : '') + id + '.md';
    const full = path.join(loreDirs(root).lore, rel);
    if (fs.existsSync(full)) return fail('exists', 'already exists: ' + rel);
    await fsp.mkdir(path.dirname(full), { recursive: true });
    await fsp.writeFile(full, newEntryText(kind, title), 'utf8');
    await reindex(root);
    return { ok: true, path: rel };
}

// The story CLI (story-skills plugin) rebuilds the _index.md registries; without it they just wait for the next `story reindex`.
function storyCli() {
    const base = path.join(os.homedir(), '.claude', 'plugins', 'cache', 'story-skills', 'story-skills');
    try {
        const vers = fs.readdirSync(base).sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
        for (const v of vers.reverse()) {
            const p = path.join(base, v, 'skills', 'story-maintenance', 'scripts', 'story.js');
            if (fs.existsSync(p)) return p;
        }
    } catch (e) { /* not installed */ }
    return '';
}
function reindex(root) {
    const cli = storyCli();
    if (!cli) return Promise.resolve(false);
    return new Promise((resolve) => execFile(process.execPath, [cli, 'reindex', '.'], { cwd: loreDirs(root).lore, timeout: 20000 }, (err) => resolve(!err)));
}

// --- Illustrations ------------------------------------------------------------------------------

/** Images of the vault: [{ name, path (vault-relative), bytes, archived }]; an archived one resolves a ![[link]] but the gallery hides it. */
export async function listImages(root) {
    const { vault } = loreDirs(root);
    const out = [];
    for (const d of [...IMAGE_DIRS, 'Архив']) {
        const files = await walk(path.join(vault, d), vault, [], { dir: () => true, file: (n) => IMAGE_RE.test(n) });
        for (const rel of files) {
            const st = await fsp.stat(path.join(vault, rel));
            const archived = rel.startsWith('Архив/') || rel.split('/').includes('archive');
            out.push({ name: rel.split('/').pop(), path: rel, bytes: st.size, mtime: st.mtimeMs, archived });
        }
    }
    out.sort((a, b) => Number(a.archived) - Number(b.archived));
    return { ok: true, images: out };
}

/** An image of the vault for GET /vault/<path>: { file } or null (only images, only inside the vault). */
export function vaultImage(root, rel) {
    const { vault } = loreDirs(root);
    if (!IMAGE_RE.test(rel) || rel.includes('\0')) return null;
    const full = path.resolve(vault, rel);
    return inside(vault, full) && fs.existsSync(full) ? { file: full } : null;
}

/** Saves an uploaded image into Lore/_иллюстрации (a free name: -2, -3…): { ok, name, path }. */
export async function uploadImage(root, name, data) {
    const { vault } = loreDirs(root);
    const base = String(name || '').split(/[\\/]/).pop().replace(/[^\p{L}\p{N}._ -]/gu, '').trim();
    if (!IMAGE_RE.test(base)) return fail('bad_name', 'png, jpg, webp or gif');
    if (!data || !data.length || data.length > MAX_IMAGE) return fail('bad_size', 'empty or larger than 30 MB');
    const dir = path.join(vault, UPLOAD_DIR);
    await fsp.mkdir(dir, { recursive: true });
    const ext = path.extname(base), stem = base.slice(0, -ext.length);
    let file = base;
    for (let n = 2; fs.existsSync(path.join(dir, file)); n++) file = stem + '-' + n + ext;
    await fsp.writeFile(path.join(dir, file), data);
    return { ok: true, name: file, path: UPLOAD_DIR + '/' + file };
}
