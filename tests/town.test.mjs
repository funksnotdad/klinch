// The map of Кромка: a place off the roads would leave the hero nowhere to walk; a place needs its
// room and its people.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadScripts } from './browser-scripts.mjs';

test('от любого места Кромки до любого есть дорога; у места есть комната, у жителя имя и облик', () => {
  const s = loadScripts(['js/TownData.js', 'js/Levels.js', 'js/TalkData.js', 'js/NpcFigure.js']);
  const places = s.get('TOWN_PLACES'), roads = s.get('TownRoads'), size = s.get('TOWN_MAP_SIZE');
  for (const a of Object.keys(places)) {
    assert.ok(s.get('LEVEL_TOWN')[a], 'комната ' + a);
    for (const id of places[a].npc) assert.ok(s.get('TALK_PEOPLE')[id] && s.get('NPC_LOOKS')[id], 'житель ' + id);
    for (const b of Object.keys(places)) {
      const way = roads.route(a, b);
      assert.ok(way.length >= 1, a + ': нет дороги к ' + b);
      assert.deepEqual([...way[way.length - 1]], [places[b].x, places[b].y]);
      for (let k = 1; k < way.length; k++) assert.ok(Math.hypot(way[k][0] - way[k - 1][0], way[k][1] - way[k - 1][1]) < 110, a + ' - ' + b + ': прыжок у ' + way[k]);
      for (const [x, y] of way) assert.ok(x > 0 && y > 0 && x < size.w && y < size.h);
    }
  }
});
