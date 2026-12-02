// ============================================================================
//  Klinch — tier 1 «Стоки и погреба» under the whole of Кромка (#81, 2026-11-19)
// ----------------------------------------------------------------------------
//  node tools/make-tier1.mjs           write js/LevelsTier1.js (LEVEL_TIER1_A, LEVEL_TIER1_B)
//  node tools/make-tier1.mjs --print   also print both maps as text
//
//  The district follows the town plan (TownData.js, 900 × 560): one cell of 8 m is ~11.2 px of the
//  plan, so the 80 × 50 map lies under the whole town. Lore (Lore/worldbuilding/systems/
//  vizualnyy-gid-yarusov.md «Ярус 1»): a CELLAR under every house of the plan and under the empty
//  quarters, COLLECTORS under its streets, COLLECTION CHAMBERS where they meet, RAVINES torn open by
//  the fissure along the east edge, open to a strip of sky.
//  The structure (research/tier1-layout.md, playtest of 2026-11-19 «too big, too long, too alike»):
//  - a city sewer's hierarchy — the MAIN collector under the main street ':' (6 m), collectors under
//    the streets ',' (4 m), CRAWLS from the collectors to the houses and between cellars ';' (2.4 m);
//  - long runs are broken every 5–8 cells: WELLS (a shaft up to a street grate, cold light from
//    above), small sumps, and NICHES opening right off the collector — some behind SECRET masonry;
//  - Jaquays' non-linear dungeon: loops at every scale, three ways up (the Пролом, the gravediggers'
//    cellars under the crypt, Marten's crawl to the convoy yard), two ways down (the gravediggers'
//    stair, the overflow drop by the fissure), secret paths that reward a look at the wall;
//  - cellars are LOW (a 3.6 m vault, as under a house), the chambers and ravines high.
//  Vdokh (#81): the cellars and the collectors stay; the BREAKS between the cellars of a quarter are
//  re-dug — variant A and B are two spanning sets of breaks per quarter, chosen by a seed; the
//  Шевеление pair differs too.
//  Checks (the script stops on a failure): corridors touch only what they join, every floor cell
//  leads to the entrance in every state the seams can take, the variants differ in every quarter.
// ============================================================================
import fs from 'node:fs';
import path from 'node:path';
import url from 'node:url';
import { dressLevel, checkDressed } from './level-kit.mjs';
import { handEdits, houseWays, mirrorRooms } from './house-ways.mjs';
import { reliefTier1, checkRelief } from './relief-tier1.mjs';

const ROOT = path.resolve(path.dirname(url.fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'js', 'LevelsTier1.js');
const W = 44, H = 31, CELL = 800;

/** Corridor widths → map characters (Dungeon3D builds each its own way). */
const CH = { main: ':', col: ',', crawl: ';' };
const TUNNEL_CHARS = new Set(Object.values(CH));
/** A house cellar's vault (px): low, as under a house; chambers, ravines, wells keep the level's. */
const CELLAR_VAULT = 360;
const LOW = new Set(['home', 'tavern', 'forge', 'merchant', 'herbs', 'watch', 'yard', 'grave', 'hall', 'bakery', 'lair', 'niche']);

// --- The plan -----------------------------------------------------------------------------------
// Rooms: rect of cells; kind — its omen (stash only where a container stands, empty — nothing there;
// the omens stay true); own — whose cellar (dressing, the light, the vault); guard — the enemy at its
// post; loot — a container source (Sortie.js SORTIE_SOURCES); tap — a niche opening right off this
// corridor cell; secret — that opening is masonry that gives way. Ids A–H keep their parts of the
// code: A the entrance, B the fork, D Привал, E the tavern's stash, F the contract, G the Shnyr's
// lair (the Shade with your bag), H the stairs.
const ROOMS = [
  // the core: the chamber under the square inside the ring, its four spokes; caches in the ring's inner wall
  { id: 'B', name: 'Камера под площадью', short: 'Площадь', kind: 'fork', i: 25, j: 15, w: 3, h: 3, own: 'chamber' },
  { id: 'SN2', name: 'Замурованная ниша', short: 'Ниша', kind: 'stash', i: 23, j: 13, w: 1, h: 1, own: 'niche', tap: [23, 12], secret: true,
    loot: { source: 'chest_q', look: 'chest' } },
  { id: 'SN3', name: 'Каморка обходчика', short: 'Каморка', kind: 'stash', i: 29, j: 13, w: 1, h: 1, own: 'niche', tap: [29, 12], secret: true,
    loot: { source: 'chest_r', look: 'chest' } },
  { id: 'SN4', name: 'Ниша с костями', short: 'Ниша', kind: 'empty', i: 23, j: 19, w: 1, h: 1, own: 'niche', tap: [23, 20] },
  { id: 'SN1', name: 'Тайник контрабандиста', short: 'Тайник', kind: 'stash', i: 29, j: 19, w: 1, h: 1, own: 'niche', tap: [29, 20], secret: true,
    loot: { source: 'chest_p', look: 'chest' } },
  // east: the Пролом, the ravines by the fissure, the bakery and the cliff-edge houses
  { id: 'A', name: 'Ступени Пролома', short: 'Пролом', kind: 'exit', to: 'descent', i: 37, j: 15, w: 2, h: 2, own: 'entry' },
  { id: 'KW', name: 'Колодец под улицей', short: 'Колодец', kind: 'fork', i: 34, j: 16, w: 1, h: 1, own: 'well' },
  { id: 'BK', name: 'Погреб пекарни', short: 'Пекарня', kind: 'fight', extra: 'stash', echo: 'bakery', i: 34, j: 13, w: 1, h: 1, own: 'bakery',
    guard: { kind: 'rotter', pose: 'hunch' }, loot: { source: 'chest_d', look: 'chest' } },
  { id: 'W', name: 'Погреб караулки', short: 'Караулка', kind: 'stash', i: 34, j: 10, w: 1, h: 1, own: 'watch', loot: { source: 'chest_a', look: 'chest' } },
  { id: 'TN', name: 'Погреб скорняка', short: 'Скорняк', kind: 'stash', i: 34, j: 19, w: 1, h: 1, own: 'home', loot: { source: 'chest_b', look: 'chest' } },
  { id: 'R1', name: 'Первый провал', short: 'Провал', kind: 'fork', i: 37, j: 10, w: 2, h: 3, own: 'ravine', sky: true },
  { id: 'R2', name: 'Овраг у разлома', short: 'Овраг', kind: 'fork', i: 37, j: 19, w: 3, h: 2, own: 'ravine', sky: true },
  { id: 'H2', name: 'Водосброс в глубину', short: 'Водосброс', kind: 'stairs', i: 41, j: 22, w: 1, h: 1, own: 'well' },
  { id: 'G', name: 'Логово Шныря', short: 'Логово', kind: 'fight', extra: 'stash', chain: true, i: 38, j: 6, w: 2, h: 2, own: 'lair',
    guard: { kind: 'shnyr', pose: 'weight_right' }, loot: { source: 'cache_g', look: 'sack' } },
  { id: 'N6', name: 'Погреб над обрывом', short: 'Погреб', kind: 'stash', i: 41, j: 9, w: 1, h: 1, own: 'home', loot: { source: 'chest_c', look: 'chest' } },
  { id: 'K1', name: 'Погреб у обрыва', short: 'Погреб', kind: 'fight', i: 34, j: 23, w: 2, h: 1, own: 'home', guard: { kind: 'rotter', pose: 'hunch' } },
  { id: 'K2', name: 'Пустой погреб', short: 'Погреб', kind: 'empty', i: 38, j: 23, w: 1, h: 1, own: 'home' },
  { id: 'K3', name: 'Погреб с ларями', short: 'Погреб', kind: 'stash', i: 35, j: 26, w: 1, h: 1, own: 'home', loot: { source: 'chest_g', look: 'chest' } },
  // south: the campfire chamber, the trading house's store (the first contract), Veda's house
  { id: 'D', name: 'Камера с кострищем', short: 'Кострище', kind: 'rest', i: 25, j: 23, w: 2, h: 2, own: 'chamber' },
  { id: 'F', name: 'Склад торгового дома', short: 'Склад', kind: 'fight', extra: 'contract', i: 29, j: 23, w: 2, h: 2, own: 'merchant',
    guard: { kind: 'shnyr', pose: 'overhead' }, loot: { source: 'contract_f', look: 'crate' } },
  { id: 'SN6', name: 'Сухая ниша', short: 'Ниша', kind: 'empty', i: 28, j: 22, w: 1, h: 1, own: 'niche', tap: [28, 23] },
  { id: 'VD', name: 'Погреб дома Веды', short: 'Веда', kind: 'stash', i: 26, j: 27, w: 1, h: 2, own: 'herbs', loot: { source: 'chest_f', look: 'chest' } },
  { id: 'Y1', name: 'Погреб лавочника', short: 'Погреб', kind: 'fight', i: 21, j: 24, w: 2, h: 1, own: 'merchant', guard: { kind: 'rotter', pose: 'hunch' } },
  { id: 'Y2', name: 'Погреб с картошкой', short: 'Погреб', kind: 'empty', i: 19, j: 26, w: 1, h: 1, own: 'home' },
  { id: 'Y3', name: 'Погреб с бельём', short: 'Погреб', kind: 'stash', i: 22, j: 27, w: 1, h: 1, own: 'home', loot: { source: 'chest_n', look: 'chest' } },
  // west: the chambers, the forge's cellar, the gate road; the gravediggers: their cellars under the
  // crypt (a way up only) and their stair down
  { id: 'C4', name: 'Западная камера', short: 'Камера', kind: 'fight', i: 17, j: 15, w: 2, h: 2, own: 'chamber', guard: { kind: 'shnyr', pose: 'weight_right' } },
  { id: 'C', name: 'Кузнечный погреб', short: 'Кузня', kind: 'fight', extra: 'stash', i: 17, j: 19, w: 2, h: 1, own: 'forge',
    guard: { kind: 'rotter', pose: 'hunch' }, loot: { source: 'chest_j', look: 'chest' } },
  { id: 'N3', name: 'Решётчатая камера', short: 'Решётка', kind: 'empty', i: 17, j: 22, w: 1, h: 1, own: 'well' },
  { id: 'GT', name: 'Погреб воротной башни', short: 'Ворота', kind: 'stash', i: 16, j: 24, w: 2, h: 1, own: 'watch', loot: { source: 'chest_k', look: 'chest' } },
  { id: 'V1', name: 'Погреб у ворот', short: 'Погреб', kind: 'empty', i: 12, j: 24, w: 2, h: 1, own: 'home' },
  { id: 'V2', name: 'Погреб бондаря', short: 'Погреб', kind: 'fight', i: 16, j: 27, w: 1, h: 1, own: 'tavern', guard: { kind: 'rotter', pose: 'hunch' } },
  { id: 'V3', name: 'Погреб с ларём', short: 'Погреб', kind: 'stash', i: 13, j: 27, w: 1, h: 1, own: 'home', loot: { source: 'chest_l', look: 'chest' } },
  { id: 'C3', name: 'Камера у склона', short: 'Камера', kind: 'fight', i: 17, j: 11, w: 2, h: 2, own: 'chamber', guard: { kind: 'shnyr', pose: 'overhead' } },
  { id: 'SN5', name: 'Ниша с бочкой', short: 'Ниша', kind: 'empty', i: 16, j: 9, w: 1, h: 1, own: 'niche', tap: [17, 9] },
  { id: 'H', name: 'Лестница Земляных', short: 'Лестница', kind: 'stairs', i: 17, j: 6, w: 2, h: 2, own: 'grave' },
  { id: 'Z', name: 'Погреба Земляных', short: 'Склеп', kind: 'exit', to: 'crypt', echo: 'grave', i: 12, j: 11, w: 2, h: 2, own: 'grave', out: 'Подняться в склеп · расчёт' },
  { id: 'N5', name: 'Осыпь', short: 'Осыпь', kind: 'empty', i: 13, j: 15, w: 1, h: 1, own: 'well' },
  { id: 'X1', name: 'Погреб у стены', short: 'Погреб', kind: 'stash', i: 10, j: 17, w: 1, h: 1, own: 'home', loot: { source: 'chest_m', look: 'chest' } },
  { id: 'X2', name: 'Погреб с корзинами', short: 'Погреб', kind: 'fight', i: 13, j: 17, w: 2, h: 1, own: 'home', guard: { kind: 'rotter', pose: 'hunch' } },
  { id: 'X3', name: 'Погреб с кадушками', short: 'Погреб', kind: 'empty', i: 11, j: 20, w: 1, h: 1, own: 'home' },
  // north: the tavern, the town hall, the convoy yard and Marten's crawl up into it
  { id: 'E', name: 'Погреб «Старины Имп»', short: 'Таверна', kind: 'stash', i: 22, j: 8, w: 2, h: 2, own: 'tavern', loot: { source: 'cache_e', look: 'chest' } },
  { id: 'N2', name: 'Отстойник', short: 'Отстойник', kind: 'empty', i: 26, j: 9, w: 1, h: 1, own: 'well' },
  { id: 'HL', name: 'Погреб ратуши', short: 'Ратуша', kind: 'fight', extra: 'stash', i: 26, j: 4, w: 2, h: 2, own: 'hall',
    guard: { kind: 'rotter', pose: 'hunch' }, loot: { source: 'chest_e', look: 'chest' } },
  { id: 'YD', name: 'Погреб постоялого двора', short: 'Двор', kind: 'fight', extra: 'stash', i: 20, j: 4, w: 2, h: 1, own: 'yard',
    guard: { kind: 'shnyr', pose: 'overhead' }, loot: { source: 'chest_o', look: 'chest' } },
  { id: 'ML', name: 'Лаз Мартена', short: 'Лаз', kind: 'exit', to: 'cemetery', i: 19, j: 3, w: 1, h: 1, own: 'yard', out: 'Вылезти лазом на Обозный двор · расчёт' },
  { id: 'T1', name: 'Погреб с полками', short: 'Погреб', kind: 'stash', i: 22, j: 5, w: 2, h: 1, own: 'home', loot: { source: 'chest_h', look: 'chest' } },
  { id: 'T2', name: 'Погреб с бочками', short: 'Погреб', kind: 'fight', i: 24, j: 7, w: 1, h: 1, own: 'home', guard: { kind: 'rotter', pose: 'hunch' } },
  { id: 'U1', name: 'Погреб писаря', short: 'Погреб', kind: 'fight', i: 29, j: 5, w: 2, h: 1, own: 'home', guard: { kind: 'rotter', pose: 'hunch' } },
  { id: 'U2', name: 'Погреб с санками', short: 'Погреб', kind: 'stash', i: 32, j: 6, w: 1, h: 1, own: 'home', loot: { source: 'chest_i', look: 'chest' } },
  { id: 'U3', name: 'Погреб с соленьями', short: 'Погреб', kind: 'empty', i: 30, j: 8, w: 1, h: 1, own: 'home' }
];

// Fixed corridors (both variants): waypoints of straight runs; w — main | col | crawl (default col).
// A run's end cell sits next to the room (or the corridor) it joins; door — a cellar door on the
// room's arch at that end. A run of ONE cell joins the two places on its sides (door — at the room).
// The ring (loop) closes on itself and has no doors, seams, bridges or grates on it.
const TUNNELS = [
  // the ring under the market square: Тибо walks it round and round
  { id: 'RING', w: 'main', loop: true, pts: [[21, 12], [31, 12], [31, 20], [21, 20], [21, 13]] },
  // the core's spokes
  { id: 'B-n', pts: [[26, 14], [26, 13]] },
  { id: 'B-s', pts: [[26, 18], [26, 19]] },
  { id: 'B-w', pts: [[24, 16], [22, 16]] },
  { id: 'B-e', pts: [[28, 16], [30, 16]] },
  // the descent road: the Пролом, a well under the street, the ring
  { id: 'A-KW', w: 'main', pts: [[36, 16], [35, 16]] },
  { id: 'KW-ring', w: 'main', pts: [[33, 16], [32, 16]] },
  { id: 'A-R1', pts: [[37, 14], [37, 13]] },
  { id: 'A-R2', pts: [[38, 17], [38, 18]] },
  { id: 'W-R1', pts: [[35, 10], [36, 10]] },
  { id: 'KW-BK', w: 'crawl', pts: [[34, 15], [34, 14]], door: 'to' },
  { id: 'BK-W', w: 'crawl', pts: [[34, 12], [34, 11]], door: 'to' },
  { id: 'KW-TN', w: 'crawl', pts: [[34, 17], [34, 18]], door: 'to' },
  { id: 'R1-N6', w: 'crawl', pts: [[39, 11], [41, 11], [41, 10]] },
  { id: 'R2-H2', w: 'crawl', pts: [[40, 20], [41, 20], [41, 21]] },
  // south
  { id: 'D-ring', w: 'main', pts: [[26, 21], [26, 22]] },
  { id: 'D-F', pts: [[27, 23], [28, 23]], door: 'to' },
  { id: 'F-ring', pts: [[30, 22], [30, 21]] },
  { id: 'D-VD', pts: [[26, 25], [26, 26]], door: 'to' },
  // west
  { id: 'C4-ring', w: 'main', pts: [[20, 16], [19, 16]] },
  { id: 'C-ring', pts: [[20, 19], [19, 19]] },
  { id: 'C-C4', w: 'crawl', pts: [[17, 18], [17, 17]] },
  { id: 'C-N3', pts: [[17, 20], [17, 21]] },
  { id: 'N3-GT', pts: [[17, 23]], door: 'to' },
  { id: 'C3-ring', pts: [[20, 12], [19, 12]] },
  { id: 'C3-H', pts: [[17, 10], [17, 8]] },
  { id: 'C3-Z', w: 'crawl', pts: [[16, 12], [14, 12]] },
  { id: 'Z-N5', w: 'crawl', pts: [[13, 13], [13, 14]] },
  { id: 'H-YD', w: 'crawl', pts: [[19, 6], [20, 6], [20, 5]], door: 'to' },
  { id: 'YD-ML', w: 'crawl', pts: [[19, 4]] },
  // north
  { id: 'E-ring', pts: [[22, 10], [22, 11]], door: 'from' },
  { id: 'N2-ring', pts: [[26, 10], [26, 11]] },
  { id: 'N2-HL', pts: [[26, 8], [26, 6]], door: 'to' }
];

// Quarters: their breaks (crawls) are re-dug by the Vdokh. hub — the network outside the quarter.
const QUARTERS = [
  { id: 'Q6', nodes: ['G', 'N6'], edges: [
    { a: 'hub', b: 'N6', fixed: 'R1-N6' },
    { a: 'G', b: 'N6', pts: [[40, 7], [41, 7], [41, 8]] },
    { a: 'hub', b: 'G', pts: [[38, 9], [38, 8]] }] },
  { id: 'Q5', nodes: ['K1', 'K2', 'K3'], edges: [
    { a: 'hub', b: 'K1', pts: [[34, 20], [34, 22]] },
    { a: 'hub', b: 'K2', pts: [[38, 21], [38, 22]] },
    { a: 'K1', b: 'K2', pts: [[36, 23], [37, 23]] },
    { a: 'K1', b: 'K3', pts: [[35, 24], [35, 25]] },
    { a: 'K2', b: 'K3', pts: [[38, 24], [38, 26], [36, 26]] }] },
  { id: 'Q7', nodes: ['T1', 'T2'], edges: [
    { a: 'hub', b: 'T1', pts: [[22, 7], [22, 6]] },
    { a: 'hub', b: 'T2', pts: [[25, 7]] },
    { a: 'T1', b: 'T2', pts: [[24, 5], [24, 6]] }] },
  { id: 'Q4', nodes: ['U1', 'U2', 'U3'], edges: [
    { a: 'hub', b: 'U1', pts: [[28, 5]] },
    { a: 'hub', b: 'U3', pts: [[30, 9], [30, 11]] },
    { a: 'U1', b: 'U2', pts: [[31, 5], [32, 5]] },
    { a: 'U1', b: 'U3', pts: [[30, 6], [30, 7]] },
    { a: 'U2', b: 'U3', pts: [[32, 7], [32, 8], [31, 8]] }] },
  { id: 'Q3', nodes: ['Y1', 'Y2', 'Y3'], edges: [
    { a: 'hub', b: 'Y1', pts: [[22, 21], [22, 23]] },
    { a: 'hub', b: 'Y3', pts: [[25, 27], [23, 27]] },
    { a: 'Y1', b: 'Y2', pts: [[20, 24], [19, 24], [19, 25]] },
    { a: 'Y1', b: 'Y3', pts: [[22, 25], [22, 26]] },
    { a: 'Y2', b: 'Y3', pts: [[19, 27], [21, 27]] }] },
  { id: 'Q2', nodes: ['V1', 'V2', 'V3'], edges: [
    { a: 'hub', b: 'V1', pts: [[15, 24], [14, 24]] },
    { a: 'hub', b: 'V2', pts: [[16, 25], [16, 26]] },
    { a: 'V1', b: 'V3', pts: [[13, 25], [13, 26]] },
    { a: 'V2', b: 'V3', pts: [[15, 27], [14, 27]] }] },
  { id: 'Q1', nodes: ['X1', 'X2', 'X3'], edges: [
    { a: 'hub', b: 'X2', pts: [[16, 16], [15, 16], [15, 17]] },
    { a: 'hub', b: 'X1', pts: [[12, 15], [10, 15], [10, 16]] },
    { a: 'X1', b: 'X2', pts: [[11, 17], [12, 17]] },
    { a: 'X1', b: 'X3', pts: [[10, 18], [10, 20]] },
    { a: 'X2', b: 'X3', pts: [[13, 18], [13, 20], [12, 20]] }] }
];

// The Шевеление pair of each variant: seams on room arches that both lie on loops (the room cell, the
// corridor cell), never on the ring. open — at the start.
const SEAMS = {
  A: [{ id: 'S1', room: 'C', at: [17, 18], open: true, rooms: ['C', 'C4'] }, { id: 'S2', room: 'F', at: [30, 22], open: false, rooms: ['F', 'D'] }],
  B: [{ id: 'S1', room: 'W', at: [34, 11], open: true, rooms: ['W', 'BK'] }, { id: 'S2', room: 'C4', at: [19, 16], open: false, rooms: ['C4', 'C'] }]
};

// Walkers (M17): through their waypoints and back; Тибо, the tier's master, round the ring (loop).
const PATROLS = [
  { id: 'P1', kind: 'shnyr', pose: 'weight_right', via: [[32, 16], [34, 16], [34, 18]] },
  { id: 'P2', kind: 'shnyr', pose: 'overhead', via: [[26, 11], [26, 9], [26, 7]] },
  { id: 'P3', kind: 'shnyr', pose: 'weight_right', via: [[19, 16], [17, 17], [17, 21]] },
  { id: 'P4', kind: 'shnyr', pose: 'overhead', via: [[17, 10], [17, 12], [15, 12]] },
  { id: 'P5', kind: 'rotter', pose: 'hunch', via: [[26, 21], [26, 23], [28, 23]] },
  { id: 'P6', kind: 'shnyr', pose: 'weight_right', via: [[37, 13], [38, 11], [40, 11]] },
  { id: 'TB', kind: 'tibo', pose: 'hunch', loop: true, via: [[21, 12], [31, 12], [31, 20], [21, 20]] }
];

// Lanterns left on nails in the collectors (art bible: the collectors are darker, rare lights); the
// ring has its own every few cells.
const LANTERNS = [[24, 12], [28, 12], [31, 14], [31, 18], [28, 20], [24, 20], [21, 14], [21, 18],
  [35, 16], [17, 9], [34, 17], [15, 12], [40, 20], [17, 21], [26, 7]];

// --- Building ----------------------------------------------------------------------------------

const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]];
const key = (i, j) => i + ',' + j;

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// The cells of a run of waypoints, in order.
function cellsOf(pts) {
  const out = [];
  for (let k = 0; k < pts.length - 1; k++) {
    const [i0, j0] = pts[k], [i1, j1] = pts[k + 1];
    if (i0 !== i1 && j0 !== j1) throw new Error('не прямой отрезок ' + JSON.stringify(pts));
    const n = Math.abs(i1 - i0) + Math.abs(j1 - j0), di = Math.sign(i1 - i0), dj = Math.sign(j1 - j0);
    for (let s = k ? 1 : 0; s <= n; s++) out.push([i0 + di * s, j0 + dj * s]);
  }
  if (pts.length === 1) out.push(pts[0]);
  return out;
}

// One variant: the fixed tunnels plus a spanning set of breaks in every quarter (Kruskal over a
// seeded order; sometimes one more break — a loop inside the quarter).
function pickBreaks(seed) {
  const r = rng(seed), out = {};
  for (const q of QUARTERS) {
    const parent = {};
    const find = (x) => (parent[x] === undefined || parent[x] === x ? (parent[x] = x) : (parent[x] = find(parent[x])));
    const order = q.edges.map((e, k) => ({ e, k, r: r() })).sort((a, b) => a.r - b.r);
    const chosen = [], rest = [];
    for (const { e, k } of order) {
      const a = find(e.a), b = find(e.b);
      if (a !== b) { parent[a] = b; chosen.push(k); } else rest.push(k);
    }
    if (rest.length && r() < 0.35) chosen.push(rest[0]);
    out[q.id] = chosen.sort((a, b) => a - b);
  }
  return out;
}

function build(variant, breaks) {
  const grid = [];
  for (let j = 0; j < H; j++) grid.push(new Array(W).fill('#'));
  const roomAt = {};
  for (const r of ROOMS) {
    for (let j = r.j; j < r.j + r.h; j++) for (let i = r.i; i < r.i + r.w; i++) {
      if (roomAt[key(i, j)]) throw new Error('комнаты ' + r.id + ' и ' + roomAt[key(i, j)] + ' на одной клетке');
      roomAt[key(i, j)] = r.id;
      grid[j][i] = '.';
    }
  }
  // every corridor of this variant: fixed tunnels, then the quarters' chosen breaks (crawls)
  const runs = [];
  for (const t of TUNNELS) runs.push({ id: t.id, cells: cellsOf(t.pts), door: t.door || '', ch: CH[t.w || 'col'], loop: !!t.loop });
  for (const q of QUARTERS) {
    q.edges.forEach((e, k) => {
      if (!e.fixed && breaks[q.id].includes(k)) runs.push({ id: q.id + ':' + e.a + '-' + e.b, cells: cellsOf(e.pts), door: '', ch: CH.crawl, quarter: q.id });
    });
  }
  const tunAt = {}, problems = [];
  // a mistake of the fixed plan stops the script; a chosen break that does not fit — another seed
  const fail = (t, msg) => { if (t.quarter) problems.push(msg); else throw new Error(msg); };
  runs.forEach((t, n) => {
    for (const [i, j] of t.cells) {
      if (roomAt[key(i, j)]) { fail(t, t.id + ': ход по комнате ' + roomAt[key(i, j)] + ' в ' + key(i, j)); continue; }
      if (tunAt[key(i, j)] !== undefined) { fail(t, t.id + ': ход по ходу ' + runs[tunAt[key(i, j)]].id + ' в ' + key(i, j)); continue; }
      tunAt[key(i, j)] = n;
      grid[j][i] = t.ch;
    }
  });
  // Every adjacency of floor cells must be one we meant: inside a room, along a run, a run's end
  // at its room or at another run (a junction), a niche at its tap. Anything else is a hole.
  const allowed = new Set();
  const allow = (a, b) => { allowed.add(a + '|' + b); allowed.add(b + '|' + a); };
  const doorsAt = [], secretAt = [];
  for (const t of runs) {
    for (let k = 0; k < t.cells.length - 1; k++) allow(key(...t.cells[k]), key(...t.cells[k + 1]));
    // the ring closes on itself: its ends meet, and what joins it joins at its cells
    if (t.loop) { allow(key(...t.cells[0]), key(...t.cells[t.cells.length - 1])); continue; }
    // a run of one cell joins the two places on its sides (2026-11-21: the shortest way between them)
    if (t.cells.length === 1) {
      const [i, j] = t.cells[0], near = [];
      for (const [dx, dy] of DIRS) {
        const kk = key(i + dx, j + dy);
        if (roomAt[kk] || (tunAt[kk] !== undefined && runs[tunAt[kk]] !== t)) near.push([i + dx, j + dy]);
      }
      if (near.length !== 2) { fail(t, t.id + ' (' + key(i, j) + '): ход в одну клетку касается ' + near.length + ' мест, нужно два'); continue; }
      for (const c of near) {
        allow(key(i, j), key(...c));
        if (t.door && roomAt[key(...c)]) doorsAt.push(key(...c) + '>' + key(i, j));
      }
      continue;
    }
    const ends = [[t.cells[0], 'from'], [t.cells[t.cells.length - 1], 'to']];
    for (const [[i, j], side] of ends) {
      const rooms = [], joins = [];
      for (const [dx, dy] of DIRS) {
        const ni = i + dx, nj = j + dy, kk = key(ni, nj);
        if (roomAt[kk]) rooms.push([ni, nj]);
        else if (tunAt[kk] !== undefined && runs[tunAt[kk]] !== t) joins.push([ni, nj]);
      }
      // a niche's own tap is not this end's business
      const taps = rooms.filter(([ri, rj]) => { const r = ROOMS.find(x => x.id === roomAt[key(ri, rj)]); return r.tap && r.tap[0] === i && r.tap[1] === j; });
      const ends2 = rooms.filter(c => !taps.includes(c));
      // a quarter's break that lands on a fixed run's end is that break's fault: another seed
      const blame = joins.some(c => runs[tunAt[key(...c)]].quarter) ? { quarter: true } : t;
      if (ends2.length + joins.length !== 1) { fail(blame, t.id + ' (' + side + ' ' + key(i, j) + '): конец хода касается ' + (ends2.length + joins.length) + ' мест, нужно одно'); continue; }
      const [oi, oj] = ends2[0] || joins[0];
      allow(key(i, j), key(oi, oj));
      if (ends2.length && (t.door === side || t.door === 'both')) doorsAt.push(key(oi, oj) + '>' + key(i, j));
    }
  }
  for (const r of ROOMS) {
    if (!r.tap) continue;
    const [ti, tj] = r.tap, at = DIRS.map(([dx, dy]) => [ti + dx, tj + dy]).find(([ri, rj]) => roomAt[key(ri, rj)] === r.id);
    if (!at || !TUNNEL_CHARS.has(grid[tj][ti])) throw new Error(r.id + ': ниша не открывается на ход ' + key(ti, tj));
    allow(key(...at), key(ti, tj));
    if (r.secret) secretAt.push(key(...at) + '>' + key(ti, tj));
  }
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    if (grid[j][i] === '#') continue;
    for (const [dx, dy] of [[1, 0], [0, 1]]) {
      const ni = i + dx, nj = j + dy;
      if (ni >= W || nj >= H || grid[nj][ni] === '#') continue;
      const a = key(i, j), b = key(ni, nj);
      if (roomAt[a] && roomAt[a] === roomAt[b]) continue;
      if (roomAt[a] && roomAt[b]) { problems.push('комнаты ' + roomAt[a] + ' и ' + roomAt[b] + ' касаются: ' + a + ' ' + b); continue; }
      if (!allowed.has(a + '|' + b)) problems.push('лишний проём ' + a + ' — ' + b);
    }
  }
  for (let i = 0; i < W; i++) if (grid[0][i] !== '#' || grid[H - 1][i] !== '#') problems.push('край карты открыт');
  for (let j = 0; j < H; j++) if (grid[j][0] !== '#' || grid[j][W - 1] !== '#') problems.push('край карты открыт');
  return { grid, roomAt, tunAt, runs, doorsAt, secretAt, problems };
}

// Floor cells reachable from the entrance with these seams (sealed boundaries stop the walk).
function reach(grid, start, sealed) {
  const seen = new Set([key(...start)]), queue = [start];
  while (queue.length) {
    const [i, j] = queue.shift();
    for (const [dx, dy] of DIRS) {
      const ni = i + dx, nj = j + dy, k = key(ni, nj);
      if (seen.has(k) || ni < 0 || nj < 0 || ni >= W || nj >= H || grid[nj][ni] === '#') continue;
      if (sealed.has(key(i, j) + '>' + k)) continue;
      seen.add(k);
      queue.push([ni, nj]);
    }
  }
  return seen;
}

// The arches of a room: its cells next to corridor cells — [room cell, corridor cell, dir].
function archesOf(b, r) {
  const out = [];
  for (let j = r.j; j < r.j + r.h; j++) for (let i = r.i; i < r.i + r.w; i++) {
    DIRS.forEach(([dx, dy], dir) => {
      const ni = i + dx, nj = j + dy;
      if (b.grid[nj] && TUNNEL_CHARS.has(b.grid[nj][ni])) out.push({ i, j, ci: ni, cj: nj, dir });
    });
  }
  return out;
}

// Every arch a room may have in some variant (the fixed tunnels, its tap and every candidate break):
// its dressing is placed once for all of them — the same in A and B, never in a doorway.
function possibleArches(r, fixedOnly) {
  const cells = new Set();
  for (const t of TUNNELS) for (const c of cellsOf(t.pts)) cells.add(key(...c));
  if (r.tap) cells.add(key(...r.tap));
  if (!fixedOnly) for (const q of QUARTERS) for (const e of q.edges) if (e.pts) for (const c of cellsOf(e.pts)) cells.add(key(...c));
  const out = [];
  for (let j = r.j; j < r.j + r.h; j++) for (let i = r.i; i < r.i + r.w; i++) {
    DIRS.forEach(([dx, dy], dir) => { if (cells.has(key(i + dx, j + dy))) out.push({ i, j, ci: i + dx, cj: j + dy, dir }); });
  }
  return out;
}

// The level record of a variant.
function levelOf(variant, b) {
  const map = b.grid.map(row => row.join(''));
  const rooms = [], dummies = [], loot = [], lights = [], sky = [];
  for (const r of ROOMS) {
    const rec = { id: r.id, name: r.name, short: r.short, kind: r.kind };
    if (r.extra) rec.extra = r.extra;
    if (r.chain) rec.chain = true;
    if (r.out) rec.out = r.out;
    if (r.echo) rec.echo = r.echo;                 // #82: a memory read there (vault.ink)
    if (r.to) rec.to = r.to;                       // an exit: the place of Кромка it comes out at
    if (r.id === 'G') rec.lair = true;             // the Shade waits with your bag here
    Object.assign(rec, { i: r.i, j: r.j, w: r.w, h: r.h, own: r.own });
    if (LOW.has(r.own)) rec.vault = CELLAR_VAULT;
    rooms.push(rec);
    const arches = possibleArches(r);
    // the light: a candle on a wall of the room without an arch, the north one first; chambers — a
    // lamp on a hook high in the middle, the campfire — on the floor; a ravine — cold light from the
    // sky; a well — cold light down its shaft from the street grate
    const cx = (r.w / 2 - 0.5) * CELL, cy = (r.h / 2 - 0.5) * CELL;
    if (r.kind === 'rest') lights.push({ i: r.i, j: r.j, dx: cx, dy: cy, h: 45 });
    else if (r.sky) lights.push({ i: r.i, j: r.j, dx: cx, dy: cy, h: 900, scale: 1.3, color: 0x8fa6b8 });
    else if (r.own === 'well') lights.push({ i: r.i, j: r.j, dx: cx, dy: cy, h: 560, scale: 0.75, color: 0x9fb2c2 });
    else if (r.own === 'chamber') lights.push({ i: r.i, j: r.j, dx: cx, dy: cy, h: 330, scale: 1.2 });
    else {
      const walls = [[0, -1], [1, 0], [0, 1], [-1, 0]].map(([dx, dy], dir) => {
        const ci = dx > 0 ? r.i + r.w - 1 : r.i + Math.floor((r.w - 1) / 2), cj = dy > 0 ? r.j + r.h - 1 : r.j + Math.floor((r.h - 1) / 2);
        const bi = dx < 0 ? r.i : ci, bj = dy < 0 ? r.j : cj;
        return { dir, i: bi, j: bj, dx, dy, arch: arches.some(a => a.dir === dir && a.i === bi && a.j === bj) };
      });
      const w = walls.find(x => !x.arch) || walls[0];
      const ex = w.dy ? (r.w % 2 ? 0 : CELL / 2) : 0, ey = w.dx ? (r.h % 2 ? 0 : CELL / 2) : 0;
      lights.push({ i: w.i, j: w.j, dx: ex + w.dx * 330, dy: ey + w.dy * 330, h: LOW.has(r.own) ? 150 : 170, scale: r.own === 'niche' ? 0.6 : 1 });
    }
    if (r.sky) for (let j = r.j; j < r.j + r.h; j++) for (let i = r.i; i < r.i + r.w; i++) sky.push([i, j]);
    // the guard: in the room's middle (its first cell for 1 × 1), facing its first arch
    if (r.guard) {
      // facing a way that is there in every variant (a fixed tunnel), else any
      const gi = r.i + Math.floor((r.w - 1) / 2), gj = r.j + Math.floor((r.h - 1) / 2), a = possibleArches(r, true)[0] || arches[0];
      const facing = a ? (Math.abs(a.ci - gi) >= Math.abs(a.cj - gj) ? (a.ci > gi ? 1 : 3) : (a.cj > gj ? 2 : 0)) : 2;
      dummies.push({ i: gi, j: gj, facing, kind: r.guard.kind, pose: r.guard.pose, room: r.id });
    }
    // the container: in the corner whose two walls have no arch
    if (r.loot) {
      let best = null;
      for (const [sx, sy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
        const ci = sx > 0 ? r.i + r.w - 1 : r.i, cj = sy > 0 ? r.j + r.h - 1 : r.j;
        const dirX = sx > 0 ? 1 : 3, dirY = sy > 0 ? 2 : 0;
        const score = arches.filter(a => a.i === ci && a.j === cj && (a.dir === dirX || a.dir === dirY)).length;
        if (!best || score < best.score) best = { score, ci, cj, sx, sy };
      }
      const g = r.guard ? dummies[dummies.length - 1] : null;
      const off = g && g.i === best.ci && g.j === best.cj ? 0.34 : 0.3;
      loot.push({ source: r.loot.source, look: r.loot.look, i: best.ci, j: best.cj, dx: best.sx * off, dy: best.sy * off, facing: best.sx > 0 ? 3 : 1 });
    }
  }
  for (const [i, j] of LANTERNS) {
    if (!TUNNEL_CHARS.has(b.grid[j][i])) throw new Error('фонарь не в коллекторе: ' + key(i, j));
    const side = DIRS.find(([dx, dy]) => b.grid[j + dy][i + dx] === '#');
    const half = b.grid[j][i] === CH.main ? 280 : 180;      // on the wall of its tunnel
    lights.push({ i, j, dx: side[0] * half, dy: side[1] * half, h: 250, scale: 0.55 });
  }
  // waypoints (2026-11-21): each walker's own; Тибо's is a loop round the ring
  const patrols = PATROLS.map(p => {
    for (const [i, j] of p.via) if (!TUNNEL_CHARS.has(b.grid[j][i]) && !b.roomAt[key(i, j)]) throw new Error(p.id + ': точка ' + key(i, j) + ' не на полу');
    const rec = { id: p.id, kind: p.kind, pose: p.pose, via: p.via, route: [p.via[0]] };
    if (p.loop) rec.loop = true;
    return rec;
  });
  const gates = SEAMS[variant].map(s => {
    const r = ROOMS.find(x => x.id === s.room), a = archesOf(b, r).find(x => x.ci === s.at[0] && x.cj === s.at[1]);
    if (!a) throw new Error('шов ' + s.id + ' не на арке комнаты ' + s.room);
    return { id: s.id, i: a.i, j: a.j, ni: a.ci, nj: a.cj, open: s.open, rooms: s.rooms };
  });
  const a = ROOMS.find(r => r.id === 'A');
  return {
    name: 'tier1-' + variant.toLowerCase(), cell: CELL, ceiling: 600, fogDensity: 0.00035, torchRange: 1300, fillIntensity: 0.12,
    // 2026-11-21 the references' light: dark corners, warm pools of candles and lanterns, cold daylight from above
    fillColor: 0x283240, torchIntensity: 1.45, wallTile: 0.45, floorTile: 200, floorSpecular: 0.2, mortarColor: 0x1e1612,
    // 2026-11-21 the cellars in sooty brick, wet stone flags underfoot (references; Lore palette)
    wallPattern: 'bricks', wallColor: 0x5e3e2e, floorPattern: 'flags', floorColor: 0x4c4339, ceilingColor: 0x3a3029,
    map, start: { i: a.i + 1, j: a.j + 1, facing: 3 }, rooms, doorsAt: b.doorsAt, secretAt: b.secretAt, gates,
    shift: { warnAt: 3, countdown: 3, pair: gates.map(g => g.id) }, dummies, patrols, loot, lights, sky,
    ring: b.runs.find(t => t.loop).cells
  };
}

// Every floor cell leads to the entrance, at the start and after the pair flips.
function checkLevel(level) {
  const errors = [];
  const states = [Object.fromEntries(level.gates.map(g => [g.id, g.open]))];
  states.push(Object.fromEntries(level.gates.map(g => [g.id, !g.open])));
  let floor = 0;
  for (const row of level.map) for (const ch of row) if (ch !== '#') floor++;
  const grid = level.map.map(r => [...r]);
  for (const st of states) {
    const sealed = new Set();
    for (const g of level.gates) if (!st[g.id]) { sealed.add(key(g.i, g.j) + '>' + key(g.ni, g.nj)); sealed.add(key(g.ni, g.nj) + '>' + key(g.i, g.j)); }
    const seen = reach(grid, [level.start.i, level.start.j], sealed);
    if (seen.size !== floor) errors.push(level.name + ' ' + JSON.stringify(st) + ': ко входу ведут ' + seen.size + ' из ' + floor + ' клеток');
  }
  // no straight stretch of corridor longer than LONG cells with nothing at its sides (a room, a
  // niche, a branch): the playtest's «too long» (2026-11-19)
  const LONG = 4;
  for (const [dx, dy] of [[1, 0], [0, 1]]) {
    const lines = dx ? H : W, len = dx ? W : H;
    for (let l = 0; l < lines; l++) {
      let n = 0, from = '';
      for (let p = 0; p < len; p++) {
        const i = dx ? p : l, j = dx ? l : p;
        const bare = TUNNEL_CHARS.has(grid[j][i]) && (dx ? grid[j - 1][i] === '#' && grid[j + 1][i] === '#' : grid[j][i - 1] === '#' && grid[j][i + 1] === '#');
        if (bare) { if (!n) from = key(i, j); n++; } else n = 0;
        if (n === LONG + 1) errors.push(level.name + ': пустой прямой ход длиннее ' + LONG + ' клеток от ' + from);
      }
    }
  }
  return errors;
}

// --- Main ------------------------------------------------------------------------------------

const variants = {};
// the fixed part alone first: a hole there is a mistake in the plan, not bad luck
const fixed = build('A', Object.fromEntries(QUARTERS.map(q => [q.id, []])));
if (fixed.problems.length) { console.error('план: ' + fixed.problems.join('\n')); process.exit(1); }
let seedA = 11, seedB = 23;
for (let tries = 0; ; tries++) {
  if (tries > 400) {
    // say why: what the last attempt broke (a break that opens a wall, a quarter the same in both)
    const bA = pickBreaks(seedA), bB = pickBreaks(seedB), A = build('A', bA), B = build('B', bB);
    console.error(['не нашлось вариантов без лишних проёмов', ...A.problems.concat(B.problems).slice(0, 12),
      'одинаковые кварталы: ' + QUARTERS.filter(q => bA[q.id].join() === bB[q.id].join()).map(q => q.id).join(', ')].join(String.fromCharCode(10)));
    process.exit(1);
  }
  const bA = pickBreaks(seedA), bB = pickBreaks(seedB);
  const same = QUARTERS.filter(q => bA[q.id].join() === bB[q.id].join());
  const A = build('A', bA), B = build('B', bB);
  if (A.problems.length || B.problems.length || same.length) {
    // a chosen break that opens a wall, or a quarter the same in both — another seed
    if (A.problems.length || same.length) seedA += 101;
    if (B.problems.length || same.length) seedB += 103;
    continue;
  }
  variants.A = levelOf('A', A);
  variants.B = levelOf('B', B);
  variants.A.breaks = bA;
  variants.B.breaks = bB;
  variants.A.runs = A.runs;
  variants.B.runs = B.runs;
  break;
}
const errors = checkLevel(variants.A).concat(checkLevel(variants.B));
if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
// PT 2026-11-20: dead ends, grates with hidden buttons, bridges over pits with levers, props and the
// spots of loot containers (tools/level-kit.mjs); every cell still leads to the entrance
dressLevel(variants.A, { seed: seedA * 31 + 5, tier: 1, spurs: 9, bridges: 3, grates: 2, rich: 5, dense: true });
dressLevel(variants.B, { seed: seedB * 31 + 5, tier: 1, spurs: 9, bridges: 3, grates: 2, rich: 5, dense: true });
// 2026-11-25: every house cellar leads up into its house (tools/house-ways.mjs), clear of the hand edits
const edits = handEdits()[1] || handEdits()['1'];
const waysA = houseWays(variants.A, { edits });
// layout B takes A's rooms (a tier is dressed by hand once), then its own ways up where A's do not fit
const mirrored = mirrorRooms(variants.A, variants.B);
const waysB = houseWays(variants.B, { edits, prefer: waysA.placed });
const dressed = checkDressed(variants.A).concat(checkDressed(variants.B));
if (dressed.length) { console.error(dressed.join('\n')); process.exit(1); }
// 2026-12-02 the relief: steps up and down, platforms in the halls, the channel by the wall (tools/relief-tier1.mjs)
const reliefBad = reliefTier1(variants.A, variants.A.runs).concat(reliefTier1(variants.B, variants.B.runs));
reliefBad.push(...checkRelief(variants.A), ...checkRelief(variants.B));
if (reliefBad.length) { console.error(reliefBad.join('\n')); process.exit(1); }

const dump = (name, level) => {
  const { breaks, runs, ...rec } = level;
  const lines = ['/** @type {LevelDef} */', 'const ' + name + ' = {'];
  const keys = Object.keys(rec);
  keys.forEach((k, n) => {
    const v = rec[k], comma = n < keys.length - 1 ? ',' : '';
    if (k === 'map') lines.push('    map: [\n' + v.map(row => "        '" + row + "'").join(',\n') + '\n    ]' + comma);
    else if (Array.isArray(v) && v.length && typeof v[0] === 'object' && !Array.isArray(v[0])) lines.push('    ' + k + ': [\n' + v.map(x => '        ' + JSON.stringify(x)).join(',\n') + '\n    ]' + comma);
    else lines.push('    ' + k + ': ' + JSON.stringify(v) + comma);
  });
  lines.push('};');
  return lines.join('\n');
};
const breakLine = (v) => QUARTERS.map(q => q.id + ' ' + v.breaks[q.id].map(k => q.edges[k].a + '-' + q.edges[k].b).join(' ')).join(' · ');
const text = [
  '// LevelsTier1.js — GENERATED by tools/make-tier1.mjs (do not edit by hand: change the plan there and',
  '// run it). Tier 1 «Стоки и погреба» under the whole of Кромка: cellars under the houses of the plan,',
  '// the main collector \':\' (6 m), collectors \',\' (4 m) and crawls \';\' (2.4 m), wells and niches on the',
  '// long runs, secret masonry, collection chambers, the ravines of the fissure. A and B — the two sets',
  '// of breaks between the cellars that the Vdokh switches (#81).',
  '// A breaks: ' + breakLine(variants.A),
  '// B breaks: ' + breakLine(variants.B),
  '',
  dump('LEVEL_TIER1_A', variants.A),
  '',
  dump('LEVEL_TIER1_B', variants.B),
  ''
].join('\n');
fs.writeFileSync(OUT, text);
const floor = (l) => l.map.join('').replace(/#/g, '').length;
console.log('комнаты B взяли обстановку A: ' + mirrored.rooms + ' комнат, предметов ' + mirrored.kept + ', не взято ' + mirrored.left);
console.log('выходы в дома: A ' + waysA.ways + ', B ' + waysB.ways + '; ' + waysA.report.join(' | '));
console.log('LevelsTier1.js: A ' + floor(variants.A) + ' клеток пола, B ' + floor(variants.B) + '; комнат ' + ROOMS.length + ', стражей '
  + variants.A.dummies.length + ', ходоков ' + PATROLS.length + ', тайников ' + variants.A.loot.length + ' (за кладкой ' + variants.A.secretAt.length + '), огней ' + variants.A.lights.length);
for (const v of ['A', 'B']) {
  const l = variants[v], g = (k) => l.gates.filter(x => x.kind === k).length;
  console.log(v + ': мостков ' + g('bridge') + ', решёток ' + g('grate') + ', пропсов ' + l.props.length + ', мест для ящиков и сундуков ' + l.spots.length
    + ' (богатых ' + l.spots.filter(x => x.type === 'rich_chest').length + ')');
}
console.log('A: ' + breakLine(variants.A));
console.log('B: ' + breakLine(variants.B));
if (process.argv.includes('--print')) for (const v of ['A', 'B']) console.log('\n' + v + '\n' + variants[v].map.join('\n'));
