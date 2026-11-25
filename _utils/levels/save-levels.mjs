// save-levels.mjs — writes js/LevelEditsData.js for the level editor (_utils/levels): checks the edits
// (levels-format.mjs), formats them, keeps a backup of the old file in _utils/.backups/ (the last 20)
// and writes the new one whole. Node only; the server calls it from POST /api/save-levels.
import fsp from 'node:fs/promises';
import path from 'node:path';
import { cleanEdits, formatEdits } from './levels-format.mjs';

const BACKUP_KEEP = 20;
export const LEVELS_FILE = path.join('js', 'LevelEditsData.js');

async function backup(root, file) {
    const dir = path.join(root, '_utils', '.backups');
    await fsp.mkdir(dir, { recursive: true });
    const stamp = new Date().toISOString().replace(/[:T]/g, '-').replace('.', '-').slice(0, 23);
    const dest = path.join(dir, 'LevelEditsData-' + stamp + '.js');
    await fsp.copyFile(file, dest);
    const files = (await fsp.readdir(dir)).filter(f => f.startsWith('LevelEditsData-')).sort();
    for (const f of files.slice(0, Math.max(0, files.length - BACKUP_KEEP))) await fsp.unlink(path.join(dir, f)).catch(() => {});
    return path.relative(root, dest).split(path.sep).join('/');
}

/** Saves the edits: { ok, backup, tiers } or { ok: false, error, where }. */
export async function saveLevels(root, edits) {
    const v = cleanEdits(edits);
    if (!v.ok) return v;
    const file = path.join(root, LEVELS_FILE);
    const text = formatEdits(v.value);
    const old = await fsp.readFile(file, 'utf8').catch(() => null);
    const tiers = Object.keys(v.value);
    if (old === text) return { ok: true, backup: '', tiers, same: true };
    const saved = old == null ? '' : await backup(root, file);
    await fsp.writeFile(file, text, 'utf8');
    return { ok: true, backup: saved, tiers };
}
