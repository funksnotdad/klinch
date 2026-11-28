// loot-count.mjs — what the containers of each tier hold in a Moon on average (2026-11-28, decision 128: the silver
// halved, fewer remedies): every container a tier's level has this Moon (its loot, caches, niches) opened through the
// game's own Sortie.box, the coins, bandages and draughts summed; the bodies are not counted.
//   node tools/loot-count.mjs [moons]      (default 8 Moons, both layouts)
import { loadScripts } from '../tests/browser-scripts.mjs';

const g = loadScripts(['js/Constants.js', 'js/Levels.js', 'js/LevelsTier1.js', 'js/LevelsDeep.js', 'js/Storeys.js', 'js/LevelsTier1Low.js', 'js/LevelEditsData.js', 'js/LevelEdits.js',
  'js/Explore.js', 'js/ItemsData.js', 'js/BrawlData.js', 'js/Inventory.js', 'js/Brawl.js', 'js/Sortie.js', 'js/Trade.js', 'js/Fires.js', 'js/Traps.js', 'js/Devices.js',
  'js/Locks.js', 'js/Shortcuts.js', 'js/Vistas.js', 'js/Hazards.js']);
const Sortie = g.get('Sortie'), T = g.get('LEVEL_TIERS'), SOURCES = g.get('SORTIE_SOURCES');
const [Vistas, Shortcuts, Locks, Devices, Fires, Traps, Hazards] = ['Vistas', 'Shortcuts', 'Locks', 'Devices', 'Fires', 'Traps', 'Hazards'].map(n => g.get(n));
const moons = Number(process.argv[2]) || 8;

// the sortie's own chain of a level (KlinchGame.sortieLevel)
const make = (p, tier, v) => {
  const dug = Vistas.lay(p, Shortcuts.lay(p, T[tier][v], tier), tier);
  return Hazards.lay(p, Traps.lay(p, Locks.lay(p, Devices.lay(p, Fires.light(p, dug, tier)), tier), tier), tier);
};

// every source id the level mentions
const sourcesOf = (level) => {
  const out = new Set();
  JSON.stringify(level, (k, val) => { if (typeof val === 'string' && SOURCES[val]) out.add(val); return val; });
  return [...out];
};

const rows = [];
for (const tier of [1, 2, 3, 4, 5]) {
  const sum = { coins: 0, bandage: 0, draught: 0, boxes: 0 };
  let n = 0;
  for (const v of ['A', 'B']) for (let moon = 1; moon <= moons; moon++) {
    const p = Object.assign(Sortie.newProfile(), { moon, layout: v });
    for (const id of sourcesOf(make(p, tier, v))) {
      const box = Sortie.box(p, id);
      if (!box) continue;
      sum.boxes++;
      for (const it of box.items) {
        if (it.coins) sum.coins += it.coins;
        if (it.id === 'bandage') sum.bandage++;
        if (it.id === 'draught') sum.draught++;
      }
    }
    n++;
  }
  rows.push({ tier, boxes: +(sum.boxes / n).toFixed(1), coins: Math.round(sum.coins / n), bandage: +(sum.bandage / n).toFixed(1), draught: +(sum.draught / n).toFixed(1) });
}
console.table(rows);
