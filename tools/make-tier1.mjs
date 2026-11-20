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

const ROOT = path.resolve(path.dirname(url.fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'js', 'LevelsTier1.js');
const W = 80, H = 50, CELL = 800;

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
  // east: the Пролом, the ravines by the fissure, the cliff-edge houses
  { id: 'A', name: 'Ступени Пролома', short: 'Пролом', kind: 'exit', to: 'descent', i: 65, j: 27, w: 2, h: 2, own: 'entry' },
  { id: 'R1', name: 'Первый провал', short: 'Провал', kind: 'fork', i: 66, j: 19, w: 2, h: 3, own: 'ravine', sky: true },
  { id: 'R2', name: 'Овраг у разлома', short: 'Овраг', kind: 'fork', i: 66, j: 34, w: 3, h: 2, own: 'ravine', sky: true },
  { id: 'H2', name: 'Водосброс в глубину', short: 'Водосброс', kind: 'stairs', i: 68, j: 39, w: 1, h: 1, own: 'well' },
  { id: 'G', name: 'Логово Шныря', short: 'Логово', kind: 'fight', extra: 'stash', chain: true, i: 62, j: 11, w: 2, h: 2, own: 'lair',
    guard: { kind: 'shnyr', pose: 'weight_right' }, loot: { source: 'cache_g', look: 'sack' } },
  { id: 'N6', name: 'Погреб над обрывом', short: 'Погреб', kind: 'stash', i: 66, j: 12, w: 1, h: 1, own: 'home', loot: { source: 'chest_c', look: 'chest' } },
  { id: 'W', name: 'Погреб караулки', short: 'Караулка', kind: 'stash', i: 54, j: 18, w: 1, h: 1, own: 'watch', loot: { source: 'chest_a', look: 'chest' } },
  { id: 'BK', name: 'Погреб пекарни', short: 'Пекарня', kind: 'fight', extra: 'stash', echo: 'bakery', i: 56, j: 24, w: 1, h: 1, own: 'bakery',
    guard: { kind: 'rotter', pose: 'hunch' }, loot: { source: 'chest_d', look: 'chest' } },
  { id: 'TN', name: 'Погреб скорняка', short: 'Скорняк', kind: 'stash', i: 59, j: 31, w: 1, h: 1, own: 'home', loot: { source: 'chest_b', look: 'chest' } },
  { id: 'K1', name: 'Погреб у обрыва', short: 'Погреб', kind: 'fight', i: 61, j: 39, w: 2, h: 1, own: 'home', guard: { kind: 'rotter', pose: 'hunch' } },
  { id: 'K2', name: 'Пустой погреб', short: 'Погреб', kind: 'empty', i: 64, j: 41, w: 1, h: 1, own: 'home' },
  { id: 'K3', name: 'Погреб с ларями', short: 'Погреб', kind: 'stash', i: 60, j: 42, w: 1, h: 1, own: 'home', loot: { source: 'chest_g', look: 'chest' } },
  // the descent road: the main collector with a well halfway, a niche off it
  { id: 'KW', name: 'Колодец под улицей', short: 'Колодец', kind: 'fork', i: 56, j: 28, w: 1, h: 1, own: 'well' },
  { id: 'SN5', name: 'Ниша с бочкой', short: 'Ниша', kind: 'empty', i: 51, j: 27, w: 1, h: 1, own: 'niche', tap: [51, 28] },
  // the market and the trading house: the store with the iron (the first contract)
  { id: 'F', name: 'Склад торгового дома', short: 'Склад', kind: 'fight', extra: 'contract', i: 52, j: 35, w: 2, h: 2, own: 'merchant',
    guard: { kind: 'shnyr', pose: 'overhead' }, loot: { source: 'contract_f', look: 'crate' } },
  { id: 'SN6', name: 'Сухая ниша', short: 'Ниша', kind: 'empty', i: 58, j: 36, w: 1, h: 1, own: 'niche', tap: [58, 35] },
  { id: 'VD', name: 'Погреб дома Веды', short: 'Веда', kind: 'stash', i: 45, j: 43, w: 1, h: 2, own: 'herbs', loot: { source: 'chest_f', look: 'chest' } },
  { id: 'SN3', name: 'Каморка обходчика', short: 'Каморка', kind: 'stash', i: 50, j: 19, w: 1, h: 1, own: 'niche', tap: [50, 20], secret: true,
    loot: { source: 'chest_r', look: 'chest' } },
  // the collection chambers
  { id: 'D', name: 'Камера с кострищем', short: 'Кострище', kind: 'rest', i: 45, j: 28, w: 2, h: 2, own: 'chamber' },
  { id: 'B', name: 'Камера под площадью', short: 'Площадь', kind: 'fork', i: 34, j: 29, w: 3, h: 3, own: 'chamber' },
  { id: 'C3', name: 'Камера у склона', short: 'Камера', kind: 'fight', i: 20, j: 19, w: 2, h: 2, own: 'chamber', guard: { kind: 'shnyr', pose: 'overhead' } },
  { id: 'C4', name: 'Западная камера', short: 'Камера', kind: 'fight', i: 17, j: 37, w: 2, h: 2, own: 'chamber', guard: { kind: 'shnyr', pose: 'weight_right' } },
  // the square's houses and the tavern street with its sump
  { id: 'E', name: 'Погреб «Старины Имп»', short: 'Таверна', kind: 'stash', i: 38, j: 24, w: 2, h: 2, own: 'tavern', loot: { source: 'cache_e', look: 'chest' } },
  { id: 'N2', name: 'Отстойник', short: 'Отстойник', kind: 'empty', i: 39, j: 17, w: 1, h: 1, own: 'well' },
  { id: 'HL', name: 'Погреб ратуши', short: 'Ратуша', kind: 'fight', extra: 'stash', i: 39, j: 9, w: 2, h: 2, own: 'hall',
    guard: { kind: 'rotter', pose: 'hunch' }, loot: { source: 'chest_e', look: 'chest' } },
  { id: 'C', name: 'Кузнечный погреб', short: 'Кузня', kind: 'fight', extra: 'stash', i: 24, j: 34, w: 2, h: 1, own: 'forge',
    guard: { kind: 'rotter', pose: 'hunch' }, loot: { source: 'chest_j', look: 'chest' } },
  // the gate road: a grated chamber halfway, a smugglers' cache behind the masonry
  { id: 'N3', name: 'Решётчатая камера', short: 'Решётка', kind: 'empty', i: 26, j: 37, w: 1, h: 1, own: 'well' },
  { id: 'SN1', name: 'Тайник контрабандиста', short: 'Тайник', kind: 'stash', i: 22, j: 36, w: 1, h: 1, own: 'niche', tap: [22, 37], secret: true,
    loot: { source: 'chest_p', look: 'chest' } },
  { id: 'GT', name: 'Погреб воротной башни', short: 'Ворота', kind: 'stash', i: 6, j: 40, w: 2, h: 1, own: 'watch', loot: { source: 'chest_k', look: 'chest' } },
  // the north: the convoy yard's cellar and Marten's crawl up into the yard
  { id: 'YD', name: 'Погреб постоялого двора', short: 'Двор', kind: 'fight', extra: 'stash', i: 31, j: 4, w: 2, h: 1, own: 'yard',
    guard: { kind: 'shnyr', pose: 'overhead' }, loot: { source: 'chest_o', look: 'chest' } },
  { id: 'ML', name: 'Лаз Мартена', short: 'Лаз', kind: 'exit', to: 'cemetery', i: 35, j: 4, w: 1, h: 1, own: 'yard', out: 'Вылезти лазом на Обозный двор · расчёт' },
  { id: 'SN2', name: 'Замурованная ниша', short: 'Ниша', kind: 'stash', i: 35, j: 7, w: 1, h: 1, own: 'niche', tap: [35, 8], secret: true,
    loot: { source: 'chest_q', look: 'chest' } },
  // the crypt road with a well, the gravediggers: their cellars under the crypt (a way up only) and
  // their stair down
  { id: 'N4', name: 'Колодец у дороги к склепу', short: 'Колодец', kind: 'empty', i: 29, j: 24, w: 1, h: 1, own: 'well' },
  { id: 'Z', name: 'Погреба Земляных', short: 'Склеп', kind: 'exit', to: 'crypt', echo: 'grave', i: 12, j: 15, w: 2, h: 2, own: 'grave', out: 'Подняться в склеп · расчёт' },
  { id: 'H', name: 'Лестница Земляных', short: 'Лестница', kind: 'stairs', i: 21, j: 8, w: 2, h: 2, own: 'grave' },
  { id: 'SN4', name: 'Ниша с костями', short: 'Ниша', kind: 'empty', i: 22, j: 14, w: 1, h: 1, own: 'niche', tap: [21, 14] },
  { id: 'N5', name: 'Осыпь', short: 'Осыпь', kind: 'empty', i: 14, j: 24, w: 1, h: 1, own: 'well' },
  // the empty quarters of the plan: house cellars in clusters
  { id: 'T1', name: 'Погреб с полками', short: 'Погреб', kind: 'stash', i: 35, j: 16, w: 2, h: 1, own: 'home', loot: { source: 'chest_h', look: 'chest' } },
  { id: 'T2', name: 'Погреб с бочками', short: 'Погреб', kind: 'fight', i: 36, j: 19, w: 1, h: 1, own: 'home', guard: { kind: 'rotter', pose: 'hunch' } },
  { id: 'U1', name: 'Погреб писаря', short: 'Погреб', kind: 'fight', i: 44, j: 13, w: 2, h: 1, own: 'home', guard: { kind: 'rotter', pose: 'hunch' } },
  { id: 'U2', name: 'Погреб с санками', short: 'Погреб', kind: 'stash', i: 48, j: 14, w: 1, h: 1, own: 'home', loot: { source: 'chest_i', look: 'chest' } },
  { id: 'U3', name: 'Погреб с соленьями', short: 'Погреб', kind: 'empty', i: 46, j: 16, w: 1, h: 1, own: 'home' },
  { id: 'Y1', name: 'Погреб лавочника', short: 'Погреб', kind: 'fight', i: 31, j: 40, w: 2, h: 1, own: 'merchant', guard: { kind: 'rotter', pose: 'hunch' } },
  { id: 'Y2', name: 'Погреб с картошкой', short: 'Погреб', kind: 'empty', i: 35, j: 40, w: 1, h: 1, own: 'home' },
  { id: 'Y3', name: 'Погреб с бельём', short: 'Погреб', kind: 'stash', i: 32, j: 43, w: 1, h: 1, own: 'home', loot: { source: 'chest_n', look: 'chest' } },
  { id: 'V1', name: 'Погреб у ворот', short: 'Погреб', kind: 'empty', i: 13, j: 41, w: 2, h: 1, own: 'home' },
  { id: 'V2', name: 'Погреб бондаря', short: 'Погреб', kind: 'fight', i: 17, j: 42, w: 1, h: 1, own: 'tavern', guard: { kind: 'rotter', pose: 'hunch' } },
  { id: 'V3', name: 'Погреб с ларём', short: 'Погреб', kind: 'stash', i: 14, j: 44, w: 1, h: 1, own: 'home', loot: { source: 'chest_l', look: 'chest' } },
  { id: 'X1', name: 'Погреб у стены', short: 'Погреб', kind: 'stash', i: 8, j: 27, w: 1, h: 1, own: 'home', loot: { source: 'chest_m', look: 'chest' } },
  { id: 'X2', name: 'Погреб с корзинами', short: 'Погреб', kind: 'fight', i: 11, j: 28, w: 2, h: 1, own: 'home', guard: { kind: 'rotter', pose: 'hunch' } },
  { id: 'X3', name: 'Погреб с кадушками', short: 'Погреб', kind: 'empty', i: 9, j: 31, w: 1, h: 1, own: 'home' }
];

// Fixed corridors (both variants): waypoints of straight runs; w — main | col | crawl (default col).
// A run's end cell sits next to the room (or the corridor) it joins; door — a cellar door on the
// room's arch at that end.
const TUNNELS = [
  // the main collector under the descent road and the gate road — the spine of the district
  { id: 'A-KW', w: 'main', pts: [[64, 28], [57, 28]] },
  { id: 'KW-D', w: 'main', pts: [[55, 28], [47, 28]] },
  { id: 'D-B', w: 'main', pts: [[44, 29], [37, 29]] },
  { id: 'B-N3', w: 'main', pts: [[34, 32], [34, 37], [27, 37]] },
  { id: 'N3-C4', w: 'main', pts: [[25, 37], [19, 37]] },
  // collectors under the streets
  { id: 'A-R1', pts: [[66, 26], [66, 22]] },
  { id: 'A-R2', pts: [[66, 29], [66, 33]] },
  { id: 'D-W', pts: [[46, 27], [46, 20], [54, 20], [54, 19]], door: 'to' },     // up the watch street
  { id: 'W-R1', pts: [[55, 18], [65, 18], [65, 19]] },
  { id: 'D-F', pts: [[45, 30], [45, 35], [51, 35]], door: 'to' },     // the market street
  { id: 'F-R2', pts: [[54, 35], [65, 35]] },
  { id: 'D-VD', pts: [[45, 36], [45, 42]], door: 'to' },              // Veda's lane
  { id: 'B-E', pts: [[35, 28], [35, 25], [37, 25]] },
  { id: 'E-N2', pts: [[39, 23], [39, 18]], door: 'from' },            // the tavern street up to the town hall
  { id: 'N2-HL', pts: [[39, 16], [39, 11]], door: 'to' },
  { id: 'B-C', pts: [[33, 31], [28, 31], [28, 34], [26, 34]] },       // the forge street
  { id: 'C4-GT', pts: [[16, 38], [8, 38], [8, 40]], door: 'to' },
  { id: 'B-N4', pts: [[33, 29], [29, 29], [29, 25]] },                // the crypt road
  { id: 'N4-C3', pts: [[29, 23], [29, 20], [22, 20]] },
  { id: 'C3-H', pts: [[21, 18], [21, 10]] },
  { id: 'H-HL', pts: [[23, 8], [38, 8], [38, 9]] },                   // the north collector under the empty streets
  { id: 'Q1', pts: [[10, 37], [10, 31]] },                            // the west drain to the houses by the wall
  // crawls: breaks dug between cellars, drains up to a cellar door, the gravediggers' collapsed way
  { id: 'R1-N6', w: 'crawl', pts: [[67, 18], [67, 14], [66, 14], [66, 13]] },
  { id: 'R2-H2', w: 'crawl', pts: [[68, 36], [68, 38]] },
  { id: 'C-C4', w: 'crawl', pts: [[23, 34], [18, 34], [18, 36]] },
  { id: 'C3-Z', w: 'crawl', pts: [[19, 19], [14, 19], [14, 16]] },
  { id: 'H-YD', w: 'crawl', pts: [[31, 7], [31, 5]], door: 'to' },
  { id: 'YD-ML', w: 'crawl', pts: [[33, 4], [34, 4]] },
  { id: 'BK', w: 'crawl', pts: [[56, 27], [56, 25]], door: 'to' },
  { id: 'TN', w: 'crawl', pts: [[59, 29], [59, 30]], door: 'to' },
  { id: 'Q1s', w: 'crawl', pts: [[14, 20], [14, 23]] },
  { id: 'Q1n', w: 'crawl', pts: [[14, 25], [14, 28], [13, 28]] }
];

// Quarters: their breaks (crawls) are re-dug by the Vdokh. hub — the network outside the quarter.
const QUARTERS = [
  { id: 'Q6', nodes: ['G', 'N6'], edges: [
    { a: 'hub', b: 'N6', fixed: 'R1-N6' },
    { a: 'G', b: 'N6', pts: [[64, 12], [65, 12]] },
    { a: 'hub', b: 'G', pts: [[61, 12], [58, 12], [58, 17]] }] },
  { id: 'Q5', nodes: ['K1', 'K2', 'K3'], edges: [
    { a: 'hub', b: 'K1', pts: [[62, 36], [62, 38]] },
    { a: 'hub', b: 'K2', pts: [[66, 36], [66, 41], [65, 41]] },
    { a: 'K1', b: 'K2', pts: [[63, 39], [64, 39], [64, 40]] },
    { a: 'K1', b: 'K3', pts: [[61, 40], [61, 41], [60, 41]] },
    { a: 'K2', b: 'K3', pts: [[64, 42], [64, 43], [60, 43]] }] },
  { id: 'Q7', nodes: ['T1', 'T2'], edges: [
    { a: 'hub', b: 'T1', pts: [[37, 16], [37, 15], [38, 15]] },
    { a: 'hub', b: 'T2', pts: [[37, 19], [38, 19]] },
    { a: 'T1', b: 'T2', pts: [[36, 17], [36, 18]] }] },
  { id: 'Q4', nodes: ['U1', 'U2', 'U3'], edges: [
    { a: 'hub', b: 'U3', pts: [[46, 19], [46, 17]] },
    { a: 'hub', b: 'U1', pts: [[41, 10], [44, 10], [44, 12]] },
    { a: 'U1', b: 'U2', pts: [[46, 13], [48, 13]] },
    { a: 'U1', b: 'U3', pts: [[45, 14], [45, 15], [46, 15]] },
    { a: 'U2', b: 'U3', pts: [[48, 15], [48, 16], [47, 16]] }] },
  { id: 'Q3', nodes: ['Y1', 'Y2', 'Y3'], edges: [
    { a: 'hub', b: 'Y1', pts: [[31, 38], [31, 39]] },
    { a: 'hub', b: 'Y2', pts: [[34, 38], [34, 39], [35, 39]] },
    { a: 'Y1', b: 'Y2', pts: [[33, 40], [34, 40]] },
    { a: 'Y1', b: 'Y3', pts: [[32, 41], [32, 42]] },
    { a: 'Y2', b: 'Y3', pts: [[35, 41], [35, 43], [33, 43]] }] },
  { id: 'Q2', nodes: ['V1', 'V2', 'V3'], edges: [
    { a: 'hub', b: 'V1', pts: [[13, 39], [13, 40]] },
    { a: 'hub', b: 'V2', pts: [[17, 39], [17, 41]] },
    { a: 'V1', b: 'V2', pts: [[15, 41], [15, 42], [16, 42]] },
    { a: 'V1', b: 'V3', pts: [[13, 42], [13, 44]] },
    { a: 'V2', b: 'V3', pts: [[17, 43], [17, 44], [15, 44]] }] },
  { id: 'Q1', nodes: ['X1', 'X2', 'X3'], edges: [
    { a: 'hub', b: 'X3', fixed: 'Q1' },
    { a: 'hub', b: 'X2', fixed: 'Q1n' },
    { a: 'X1', b: 'X2', pts: [[9, 27], [10, 27], [10, 28]] },
    { a: 'X1', b: 'X3', pts: [[8, 28], [8, 30], [9, 30]] }] }
];

// The Шевеление pair of each variant: seams on room arches that both lie on loops (the room cell, the
// corridor cell). open — at the start.
const SEAMS = {
  A: [{ id: 'S1', room: 'C', at: [23, 34], open: true, rooms: ['C', 'C4'] }, { id: 'S2', room: 'HL', at: [38, 9], open: false, rooms: ['HL', 'H'] }],
  B: [{ id: 'S1', room: 'W', at: [55, 18], open: true, rooms: ['W', 'R1'] }, { id: 'S2', room: 'F', at: [54, 35], open: false, rooms: ['F', 'R2'] }]
};

// Walkers in the collectors (M17): a run of a tunnel's cells, back and forth.
const PATROLS = [
  { id: 'P1', kind: 'shnyr', pose: 'weight_right', tunnel: 'KW-D', from: 1, to: 7 },
  { id: 'P2', kind: 'shnyr', pose: 'overhead', tunnel: 'E-N2', from: 0, to: 5 },
  { id: 'P3', kind: 'shnyr', pose: 'weight_right', tunnel: 'B-N3', from: 5, to: 12 },
  { id: 'P4', kind: 'shnyr', pose: 'overhead', tunnel: 'C3-H', from: 1, to: 8 },
  { id: 'P5', kind: 'rotter', pose: 'hunch', tunnel: 'H-HL', from: 1, to: 14 },
  { id: 'P6', kind: 'shnyr', pose: 'weight_right', tunnel: 'D-W', from: 8, to: 14 }
];

// Lanterns left on nails in the collectors (art bible: the collectors are darker, rare lights).
const LANTERNS = [[60, 28], [45, 33], [39, 14], [29, 27], [21, 15], [13, 38], [27, 8], [60, 18], [30, 37]];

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
  for (const t of TUNNELS) runs.push({ id: t.id, cells: cellsOf(t.pts), door: t.door || '', ch: CH[t.w || 'col'] });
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
  // PT 2026-11-20 waypoints: a walker patrols a chain — the nearest room, its own collector, two more
  // rooms; never the entrance, the exits, the stairs (Explore.viaRoute lays the cells between)
  const walkable = ROOMS.filter(r => !['exit', 'stairs'].includes(r.kind) && !r.secret && !r.tap && r.id !== 'G');
  const center = (r) => [r.i + Math.floor((r.w - 1) / 2), r.j + Math.floor((r.h - 1) / 2)];
  const patrols = PATROLS.map(p => {
    const t = b.runs.find(x => x.id === p.tunnel);
    if (!t) throw new Error('нет хода ' + p.tunnel + ' для ' + p.id);
    const anchor = t.cells[Math.floor((p.from + p.to) / 2)];
    const near = walkable.map(r => ({ c: center(r), d: Math.hypot(center(r)[0] - anchor[0], center(r)[1] - anchor[1]) })).sort((x, y) => x.d - y.d).slice(0, 3);
    return { id: p.id, kind: p.kind, pose: p.pose, via: [anchor, near[0].c, near[1].c, near[2].c], route: [anchor] };
  });
  const gates = SEAMS[variant].map(s => {
    const r = ROOMS.find(x => x.id === s.room), a = archesOf(b, r).find(x => x.ci === s.at[0] && x.cj === s.at[1]);
    if (!a) throw new Error('шов ' + s.id + ' не на арке комнаты ' + s.room);
    return { id: s.id, i: a.i, j: a.j, ni: a.ci, nj: a.cj, open: s.open, rooms: s.rooms };
  });
  const a = ROOMS[0];
  return {
    name: 'tier1-' + variant.toLowerCase(), cell: CELL, ceiling: 600, fogDensity: 0.00035, torchRange: 1800, fillIntensity: 0.24,
    map, start: { i: a.i + 1, j: a.j + 1, facing: 3 }, rooms, doorsAt: b.doorsAt, secretAt: b.secretAt, gates,
    shift: { warnAt: 3, countdown: 3, pair: gates.map(g => g.id) }, dummies, patrols, loot, lights, sky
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
  const LONG = 8;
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
  if (tries > 400) { console.error('не нашлось вариантов без лишних проёмов'); process.exit(1); }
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
  break;
}
const errors = checkLevel(variants.A).concat(checkLevel(variants.B));
if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
// PT 2026-11-20: dead ends, grates with hidden buttons, bridges over pits with levers, props and the
// spots of loot containers (tools/level-kit.mjs); every cell still leads to the entrance
dressLevel(variants.A, { seed: seedA * 31 + 5, tier: 1, spurs: 9, bridges: 3, grates: 2, rich: 5 });
dressLevel(variants.B, { seed: seedB * 31 + 5, tier: 1, spurs: 9, bridges: 3, grates: 2, rich: 5 });
const dressed = checkDressed(variants.A).concat(checkDressed(variants.B));
if (dressed.length) { console.error(dressed.join('\n')); process.exit(1); }

const dump = (name, level) => {
  const { breaks, ...rec } = level;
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
