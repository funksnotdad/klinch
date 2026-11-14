// save-items.mjs — writes js/ItemsData.js for the items editor (_utils/items): checks the database
// (items-format.mjs), formats it, keeps a backup of the old file in _utils/.backups/ (the last 20,
// like the editor's own saves) and writes the new one whole. Node only; the server calls it from
// POST /api/save-items, the tests — directly.
import fsp from 'node:fs/promises';
import path from 'node:path';
import { formatItems, validateItems } from './items-format.mjs';

const BACKUP_KEEP = 20;
export const ITEMS_FILE = path.join('js', 'ItemsData.js');

// A copy of the file in <root>/_utils/.backups/ItemsData-<time>.js; the last BACKUP_KEEP are kept.
async function backup(root, file) {
    const dir = path.join(root, '_utils', '.backups');
    await fsp.mkdir(dir, { recursive: true });
    const stamp = new Date().toISOString().replace(/[:T]/g, '-').replace('.', '-').slice(0, 23);
    const dest = path.join(dir, 'ItemsData-' + stamp + '.js');
    await fsp.copyFile(file, dest);
    const files = (await fsp.readdir(dir)).filter(f => f.startsWith('ItemsData-')).sort();
    for (const f of files.slice(0, Math.max(0, files.length - BACKUP_KEEP))) await fsp.unlink(path.join(dir, f)).catch(() => {});
    return path.relative(root, dest).split(path.sep).join('/');
}

/** Saves the database: { ok, backup, items, kits } or { ok: false, code, error, where }. */
export async function saveItems(root, db) {
    const v = validateItems(db);
    if (!v.ok) return v;
    const file = path.join(root, ITEMS_FILE);
    const text = formatItems(db);
    const old = await fsp.readFile(file, 'utf8').catch(() => null);
    if (old === text) return { ok: true, backup: '', items: db.items.length, kits: db.kits.length, same: true };
    const saved = old == null ? '' : await backup(root, file);
    await fsp.writeFile(file, text, 'utf8');
    return { ok: true, backup: saved, items: db.items.length, kits: db.kits.length };
}
