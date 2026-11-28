// 2026-11-28 the drain "Водосброс в глубину" (tier I, H2) is barred from below; the key is on пекарь Тибо, it opens
// the grate for good (a new Moon does not shut it again) and stays in the lock (Sortie.barred, stairsKey, unbar).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadScripts } from './browser-scripts.mjs';

const g = loadScripts(['js/Constants.js', 'js/Levels.js', 'js/LevelsTier1.js', 'js/LevelsDeep.js', 'js/ItemsData.js', 'js/BrawlData.js', 'js/Inventory.js', 'js/Brawl.js', 'js/Sortie.js']);
const Sortie = g.get('Sortie'), T = g.get('LEVEL_TIERS'), Inv = g.get('Inventory');

test('водосброс: решётка до ключа Тибо, ключ в его теле, после замка открыто навсегда', () => {
  for (const v of ['A', 'B']) {
    const lv = T[1][v];
    assert.ok(lv.rooms.some(r => r.id === 'H2' && r.kind === 'stairs'), v + ': H2 это лестница');
    assert.ok(lv.rooms.some(r => r.kind === 'stairs' && r.id !== 'H2'), v + ': вторая лестница вниз не заперта');
    assert.ok((lv.patrols || lv.walkers || []).some(x => x.kind === 'tibo') || JSON.stringify(lv).includes('"kind":"tibo"'), v + ': Тибо на ярусе');
  }
  const p = Sortie.newProfile();
  assert.equal(Sortie.barred(p, 1, 'H2'), true);
  assert.equal(Sortie.barred(p, 1, 'H'), false, 'лестница Земляных открыта');
  assert.equal(Sortie.barred(p, 2, 'H2'), false, 'на других ярусах ничего не заперто');
  assert.equal(Sortie.unbar(p, 1, 'H2').ok, false, 'без ключа не открыть');

  const other = Sortie.bodyBox(p, 'R1', 'shnyr', 'Шнырь');
  assert.ok(!other.items.some(x => x.lock === 'stairs:1:H2'), 'у Шныря ключа нет');
  const body = Sortie.bodyBox(p, 'TB', 'tibo', 'Пекарь Тибо');
  assert.equal(Sortie.stairsKey(p, 'tibo', body), true);
  assert.equal(Sortie.stairsKey(p, 'tibo', body), false, 'второй ключ не кладётся');
  const key = body.items.find(x => x.lock === 'stairs:1:H2');
  assert.ok(key && key.id === 'key');
  Inv.transfer(p, Inv.boxGrid(body), Inv.bagGrid(p), key.uid);
  assert.equal(Sortie.hasStairsKey(p, 1, 'H2'), true);

  assert.equal(Sortie.unbar(p, 1, 'H2').ok, true);
  assert.equal(Sortie.barred(p, 1, 'H2'), false);
  assert.equal(Sortie.hasStairsKey(p, 1, 'H2'), false, 'ключ остался в замке');
  Sortie.newMoon(p);
  assert.equal(Sortie.barred(p, 1, 'H2'), false, 'после новой Луны решётка не опускается');
  assert.equal(Sortie.stairsKey(p, 'tibo', Sortie.bodyBox(p, 'TB', 'tibo', 'Пекарь Тибо')), false, 'открыто: Тибо ключа больше не носит');
});
