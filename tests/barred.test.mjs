// 2026-11-28 the drain "Водосброс в глубину" (tier I, H2) is barred from below until the lair (G) is beaten;
// then it stays open, also after a new Moon clears the beaten rooms (Sortie.barred).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadScripts } from './browser-scripts.mjs';

const g = loadScripts(['js/Constants.js', 'js/Levels.js', 'js/LevelsTier1.js', 'js/LevelsDeep.js', 'js/ItemsData.js', 'js/BrawlData.js', 'js/Inventory.js', 'js/Brawl.js', 'js/Sortie.js']);
const Sortie = g.get('Sortie'), T = g.get('LEVEL_TIERS');

test('водосброс заперт до победы в Логове и открыт навсегда после неё', () => {
  for (const v of ['A', 'B']) {
    const rooms = T[1][v].rooms;
    assert.ok(rooms.some(r => r.id === 'H2' && r.kind === 'stairs'), v + ': H2 это лестница');
    assert.ok(rooms.some(r => r.id === 'G' && r.lair), v + ': G это Логово');
    assert.ok(rooms.some(r => r.kind === 'stairs' && r.id !== 'H2'), v + ': вторая лестница вниз не заперта');
  }
  const p = Sortie.newProfile();
  assert.equal(Sortie.barred(p, 1, 'H2'), true);
  assert.equal(Sortie.barred(p, 1, 'H'), false, 'лестница Земляных открыта');
  assert.equal(Sortie.barred(p, 2, 'H2'), false, 'на других ярусах ничего не заперто');
  p.defeated.G = true;
  assert.equal(Sortie.barred(p, 1, 'H2'), false);
  p.defeated = {};                                        // a new Moon
  assert.equal(Sortie.barred(p, 1, 'H2'), false, 'после новой Луны решётка не опускается');
});
