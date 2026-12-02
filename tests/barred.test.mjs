// 2026-11-28 the drain "Водосброс в глубину" (tier I) is barred from below; the key is on пекарь Тибо, it opens
// the grate for good (a new Moon does not shut it again) and stays in the lock (Sortie.barred, stairsKey, unbar).
// 2026-12-02 (the author's list 4) the drain is the hatch at the bottom of the pool under the square (QW), the tier's
// only way down: an old save's key and lock of H2 count for it; once open, the pool is let out at every sortie.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadScripts } from './browser-scripts.mjs';

const g = loadScripts(['js/Constants.js', 'js/Levels.js', 'js/LevelsTier1.js', 'js/LevelsDeep.js', 'js/Storeys.js', 'js/LevelsTier1Low.js', 'js/ItemsData.js', 'js/BrawlData.js', 'js/Inventory.js', 'js/Brawl.js', 'js/Sortie.js']);
const Sortie = g.get('Sortie'), T = g.get('LEVEL_TIERS'), Inv = g.get('Inventory');

test('водосброс: решётка до ключа Тибо, ключ в его теле, после замка открыто навсегда', () => {
  for (const v of ['A', 'B']) {
    const lv = T[1][v];
    assert.deepEqual([...lv.rooms.filter(r => r.kind === 'stairs').map(r => r.id)], ['QW'], v + ': спуск один, люк на дне бассейна');
    assert.ok(lv.rooms.some(r => r.id === 'H' && r.caved), v + ': лестница Земляных завалена');
    assert.ok((lv.patrols || lv.walkers || []).some(x => x.kind === 'tibo') || JSON.stringify(lv).includes('"kind":"tibo"'), v + ': Тибо на ярусе');
  }
  const p = Sortie.newProfile();
  assert.equal(Sortie.barred(p, 1, 'QW'), true);
  assert.equal(Sortie.barred(p, 1, 'H'), false);
  assert.equal(Sortie.barred(p, 2, 'QW'), false, 'на других ярусах ничего не заперто');
  assert.equal(Sortie.unbar(p, 1, 'QW').ok, false, 'без ключа не открыть');

  const other = Sortie.bodyBox(p, 'R1', 'shnyr', 'Шнырь');
  assert.ok(!other.items.some(x => x.lock === 'stairs:1:QW'), 'у Шныря ключа нет');
  const body = Sortie.bodyBox(p, 'TB', 'tibo', 'Пекарь Тибо');
  assert.equal(Sortie.stairsKey(p, 'tibo', body), true);
  assert.equal(Sortie.stairsKey(p, 'tibo', body), false, 'второй ключ не кладётся');
  const key = body.items.find(x => x.lock === 'stairs:1:QW');
  assert.ok(key && key.id === 'key');
  Inv.transfer(p, Inv.boxGrid(body), Inv.bagGrid(p), key.uid);
  assert.equal(Sortie.hasStairsKey(p, 1, 'QW'), true);

  assert.equal(Sortie.unbar(p, 1, 'QW').ok, true);
  assert.equal(Sortie.barred(p, 1, 'QW'), false);
  assert.equal(Sortie.hasStairsKey(p, 1, 'QW'), false, 'ключ остался в замке');
  Sortie.newMoon(p);
  assert.equal(Sortie.barred(p, 1, 'QW'), false, 'после новой Луны решётка не опускается');
  assert.equal(Sortie.stairsKey(p, 'tibo', Sortie.bodyBox(p, 'TB', 'tibo', 'Пекарь Тибо')), false, 'открыто: Тибо ключа больше не носит');
});

test('водосброс: старое сохранение с решёткой H2, подъём снизу на щеколде, бассейн после ключа сухой', () => {
  // the grate of H2 opened before the change: the hatch is open
  const old = Sortie.newProfile();
  old.unbarred = { '1:H2': true };
  assert.equal(Sortie.barred(old, 1, 'QW'), false);
  // Тибо's key to H2 still in the bag opens the hatch, no second key is made
  const p = Sortie.newProfile();
  assert.ok(Inv.addIn(p, Inv.bagGrid(p), 'key', { lock: 'stairs:1:H2', label: 'Открывает: решётку водосброса в глубину' }));
  assert.equal(Sortie.hasStairsKey(p, 1, 'QW'), true);
  assert.equal(Sortie.stairsKey(p, 'tibo', Sortie.bodyBox(p, 'TB', 'tibo', 'Пекарь Тибо')), false, 'старый ключ в сумке: нового не кладут');
  assert.equal(Sortie.unbar(p, 1, 'QW').ok, true);
  assert.equal(Sortie.barred(p, 1, 'QW'), false);

  // up from tier II through the shut grate (the lift took him deeper): the latch opens it from beneath
  const up = Sortie.newProfile();
  assert.deepEqual([...Sortie.cameUp(up, 2)], []);
  assert.deepEqual([...Sortie.cameUp(up, 1)], ['QW']);
  assert.equal(Sortie.barred(up, 1, 'QW'), false);
  assert.deepEqual([...Sortie.cameUp(up, 1)], [], 'второй раз нечего открывать');

  // the pool: shut at the sortie's start while the grate is shut, open once it is not; the shared level stays
  for (const v of ['A', 'B']) {
    const lv = T[1][v], gate = (l) => l.gates.find(x => x.id === 't1lowS');
    assert.equal(lv.pool.gate, 't1lowS');
    assert.equal(Sortie.drained(Sortie.newProfile(), lv, 1), lv, v + ': вода стоит');
    const dry = Sortie.drained(up, lv, 1);
    assert.equal(gate(dry).open, true, v + ': вода ушла в люк');
    assert.equal(gate(lv).open, false, v + ': общий уровень не тронут');
    assert.equal(Sortie.drained(up, T[2][v], 2), T[2][v], 'на других ярусах ничего');
  }
});
