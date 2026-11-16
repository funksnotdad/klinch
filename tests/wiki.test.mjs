// The world bible wiki (_utils/wiki): edits of the Lore markdown must touch only the lines they mean
// to (the files are also edited in Obsidian and by the story CLI), and the server must never write
// outside ../Lore or over a file changed since it was read.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { setStatus, addListItem, removeListItem, splitFront, joinFront, parseFront, statusOf, isSafeRel, slugify, newEntryText, NEW_KINDS } from '../_utils/wiki/wiki-format.mjs';

const QUEST = `---
type: quest
title: "Тихий заказ"
tags:
  - квест
  - статус/идея
chain: "Правда о разломе"
order: 1
leads_to:
  - "[[q-ispoved-isaury]]"
---

# Тихий заказ

Текст **как есть**.
`;

test('вики: статус меняет только свою строку, остальное байт в байт', () => {
    const out = setStatus(QUEST, 'взять-в-игру');
    assert.equal(out, QUEST.replace('статус/идея', 'статус/взять-в-игру'));
    assert.equal(statusOf(parseFront(splitFront(out).front)), 'взять-в-игру');
    assert.throws(() => setStatus(QUEST, 'готово'));
    const crlf = QUEST.replace(/\n/g, '\r\n');
    assert.equal(setStatus(crlf, 'реализовано'), crlf.replace('статус/идея', 'статус/реализовано'));
});

test('вики: связи leads_to добавляются и убираются, не задевая другое', () => {
    const one = addListItem(QUEST, 'leads_to', '[[q-kniga-desyatiny]]');
    assert.deepEqual(parseFront(splitFront(one).front).leads_to, ['[[q-ispoved-isaury]]', '[[q-kniga-desyatiny]]']);
    assert.equal(addListItem(one, 'leads_to', '[[q-kniga-desyatiny]]'), one, 'вторая такая же связь не добавляется');
    assert.equal(removeListItem(one, 'leads_to', 'q-kniga-desyatiny'), QUEST);
    const empty = QUEST.replace(/leads_to:\n  - "\[\[q-ispoved-isaury\]\]"/, 'leads_to: []');
    const added = addListItem(empty, 'leads_to', '[[x]]');
    assert.deepEqual(parseFront(splitFront(added).front).leads_to, ['[[x]]']);
    assert.equal(removeListItem(added, 'leads_to', 'x'), empty);
    assert.equal(joinFront(splitFront(QUEST).front, splitFront(QUEST).body), QUEST);
});

test('вики: пути только внутри Lore, id по-русски переводится в латиницу, шаблоны читаются', () => {
    for (const bad of ['../Klinch/js/Constants.js', '../x.md', '/etc/x.md', 'C:/x.md', 'a\\b.md', '.obsidian/x.md', 'a/../b.md', 'x.js']) assert.equal(isSafeRel(bad), false, bad);
    assert.equal(isSafeRel('characters/karma.md'), true);
    assert.equal(slugify('Ренье Ашкар'), 'renye-ashkar');
    for (const k of NEW_KINDS) assert.ok(parseFront(splitFront(newEntryText(k, 'Проба «x»')).front), k);
});

test('вики: запись — бэкап, конфликт по времени файла, отказ за пределами Lore', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'klinch-lore-'));
    const lore = path.join(dir, 'Lore');
    fs.mkdirSync(path.join(lore, 'quests'), { recursive: true });
    fs.writeFileSync(path.join(lore, 'quests', 'q.md'), QUEST);
    const game = path.join(dir, 'game');
    fs.mkdirSync(game);
    process.env.KLINCH_LORE = lore;
    try {
        const { readLore, saveLore, createLore, listLore } = await import('../_utils/wiki/lore-store.mjs');
        const r = await readLore(game, 'quests/q.md');
        assert.equal(r.ok, true);
        const w = await saveLore(game, 'quests/q.md', setStatus(r.text, 'в-работе'), r.mtime);
        assert.equal(w.ok, true);
        assert.match(fs.readFileSync(path.join(lore, 'quests', 'q.md'), 'utf8'), /статус\/в-работе/);
        assert.equal(fs.readdirSync(path.join(game, '_utils', '.backups', 'lore')).length, 1);
        assert.equal((await saveLore(game, 'quests/q.md', 'x', r.mtime - 5000)).code, 'conflict');
        assert.equal((await saveLore(game, '../outside.md', 'x')).code, 'bad_path');
        assert.equal(fs.existsSync(path.join(dir, 'outside.md')), false);
        const c = await createLore(game, 'characters', 'Новая', 'novaya');
        assert.equal(c.ok, true);
        assert.equal((await createLore(game, 'characters', 'Новая', 'novaya')).code, 'exists');
        const list = await listLore(game);
        assert.deepEqual(list.entries.map(e => e.path).sort(), ['characters/novaya.md', 'quests/q.md']);
    } finally {
        delete process.env.KLINCH_LORE;
        fs.rmSync(dir, { recursive: true, force: true });
    }
});
