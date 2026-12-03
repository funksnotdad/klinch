// art/ui/make-hud-layout.mjs — writes js/UILayout.js with the game HUD through the editor's own
// saveUI, so the file is exactly what the UI tab writes: the duel (M01–M02) in the container
// duelHud, exploration (M03) in exploreHud — each scene shows its own one. Run:
//   node art/ui/make-hud-layout.mjs
// After that the layout belongs to the editor (editor.bat -> UI tab): move and restyle there.
// Palette — ART_BIBLE.md: umber panels, brass edges, parchment text; crimson only for the Seal.
import path from 'node:path';
import url from 'node:url';
import { saveUI } from '../../_utils/editor/save.mjs';

const ROOT = path.resolve(path.dirname(url.fileURLToPath(import.meta.url)), '../..');

const PANEL = { fill: '#241f1c', border: '#a8803f', radius: 6, alpha: 0.88, visible: 1 };
const TEXT = { color: '#e6d5b8', shadow: '#0c0a0b', alpha: 1, visible: 1 };
const BTN = { fontSize: 15, color: '#f0dcb4', fill: '#2c2420', border: '#a8803f', radius: 6, alpha: 0.95, visible: 1 };
const HP = { value: 1, color: '#c9ae84', fill: '#3a2f28', border: '', radius: 3, alpha: 1, visible: 1 };
const POSTURE = { value: 1, color: '#8a9aa6', fill: '#2b3038', border: '', radius: 3, alpha: 1, visible: 1 };

const t = (id, parent, anchor, x, y, text, fontSize, extra) =>
  Object.assign({ id, kind: 'text', anchor, parent, x, y, text, fontSize }, TEXT, extra || {});
const p = (id, parent, anchor, x, y, w, h, extra) =>
  Object.assign({ id, kind: 'panel', anchor, parent, x, y, w, h }, PANEL, extra || {});
const b = (id, parent, anchor, x, y, w, h, text, extra) =>
  Object.assign({ id, kind: 'button', anchor, parent, x, y, w, h, text }, BTN, extra || {});
const img = (id, parent, anchor, x, y, w, h, extra) =>
  Object.assign({ id, kind: 'image', anchor, parent, x, y, w, h, src: '', fill: '', border: '', radius: 0, alpha: 1, visible: 1 }, extra || {});
const bar = (id, parent, x, y, w, style) =>
  Object.assign({ id, kind: 'bar', anchor: 'top-left', parent, x, y, w, h: 12 }, style);

const duel = [
  // Enemy (top-left)
  p('enemyPanel', '', 'top-left', 16, 16, 300, 86),
  t('enemyName', 'enemyPanel', 'top-left', 12, 8, 'Шнырь', 18),
  bar('enemyHp', 'enemyPanel', 12, 38, 190, HP),
  t('enemyHpText', 'enemyPanel', 'top-left', 210, 35, 'HP 60 / 60', 12, { color: '#c9b89a' }),
  bar('enemyPosture', 'enemyPanel', 12, 60, 190, POSTURE),
  t('enemyPostureText', 'enemyPanel', 'top-left', 210, 57, 'Ст. 40 / 40', 12, { color: '#aab6c0' }),
  // Pose (top-center)
  p('posePanel', '', 'top-center', 0, 16, 460, 80),
  t('poseName', 'posePanel', 'top-center', 0, 8, '«Оружие над головой»', 22, { color: '#f0dcb4' }),
  t('poseHint', 'posePanel', 'top-center', 0, 42, 'Две тени — одна из них настоящая', 14, { color: '#bfae90' }),
  Object.assign(bar('timerBar', 'posePanel', 20, 66, 420, { value: 1, color: '#e0a35a', fill: '#3a2f28', border: '', radius: 2, alpha: 1, visible: 1 }), { h: 6 }),
  t('gymHint', '', 'top-center', 0, 104, 'ГИМ M02 · W/A/D блок · S уклон · F толчок · I присмотреться · Пробел сумка и пауза · Q зелье · C или клик по цепи · X отступить · Enter добивание · R заново · 1/2 враг · G серия · Tab настройки', 11, { color: '#8a7c6a' }),
  // «Присмотреться» plate: which attack the shadow is and where to defend (PT-02)
  p('inspectPlate', '', 'top-center', 0, 128, 380, 70, { border: '#e0a35a', alpha: 0.94, visible: 0 }),
  t('inspectName', 'inspectPlate', 'top-center', 0, 8, 'Рубящий Верх', 22, { color: '#f0dcb4' }),
  t('inspectHint', 'inspectPlate', 'top-center', 0, 40, 'Закрывайтесь: блок ↑', 15, { color: '#e0a35a' }),
  // Log (top-right)
  p('logPanel', '', 'top-right', 16, 16, 380, 86, { alpha: 0.75 }),
  t('log1', 'logPanel', 'top-left', 10, 8, '', 12, { color: '#bfae90' }),
  t('log2', 'logPanel', 'top-left', 10, 34, '', 12, { color: '#bfae90' }),
  t('log3', 'logPanel', 'top-left', 10, 60, '', 12, { color: '#e6d5b8' }),
  // Choice: cards, action, responses, «Клинч!» — one full-screen container, hidden during the
  // clash. The cards stand at the sides: the centre column belongs to the enemy's silhouette (GDD §5.1).
  p('choicePanel', '', 'top-left', 0, 0, 0, 0, { stretch: 'both', fill: '', border: '', radius: 0, alpha: 1 }),
  t('resHint', 'choicePanel', 'bottom-center', 0, 160, 'Блок — рубящие, в их сторону · Уклон — тычок и обманка (заряд) · Толчок — захват и обманка (−10 Ст.)', 12, { color: '#bfae90' }),
  b('actStrike', 'choicePanel', 'bottom-center', -130, 110, 240, 40, '● Удар'),
  b('actInspect', 'choicePanel', 'bottom-center', 130, 110, 240, 40, 'Присмотреться · заряд'),
  // Highlights behind the responses: «Присмотреться» lights the right answer (PT-03)
  ...[['hlBlockLeft', -280], ['hlBlockTop', -140], ['hlBlockRight', 0], ['hlDodge', 140], ['hlShove', 280]].map(([id, x]) =>
    p(id, 'choicePanel', 'bottom-center', x, 46, 142, 60, { fill: '#6a4a1c', border: '#f0c070', radius: 9, alpha: 0.95, visible: 0 })),
  b('resBlockLeft', 'choicePanel', 'bottom-center', -280, 52, 130, 48, 'Блок ←'),
  b('resBlockTop', 'choicePanel', 'bottom-center', -140, 52, 130, 48, 'Блок ↑'),
  b('resBlockRight', 'choicePanel', 'bottom-center', 0, 52, 130, 48, 'Блок →'),
  b('resDodge', 'choicePanel', 'bottom-center', 140, 52, 130, 48, 'Уклон · 3'),
  b('resShove', 'choicePanel', 'bottom-center', 280, 52, 130, 48, 'Толчок · −10'),
  // Opportunity turn
  p('oppPanel', '', 'bottom-center', 0, 0, 0, 160, { stretch: 'h', fill: '', border: '', alpha: 1, visible: 0 }),
  t('oppHint', 'oppPanel', 'bottom-center', 0, 120, 'Враг сбит с равновесия — атаки не будет', 16, { color: '#f0dcb4' }),
  b('finisher', 'oppPanel', 'bottom-center', 0, 52, 320, 56, 'Добивание · 30 HP', { fontSize: 20, color: '#1a1310', fill: '#e0a35a', border: '#f0dcb4', radius: 8 }),
  // «Быстрое действие» (PT-03, M02): an active pause that opens the bag — the healing potion and
  // the retreat. On the root, not in choicePanel: the opportunity turn needs it too.
  b('quick', '', 'bottom-right', 24, 40, 220, 72, 'Быстрое действие', { fontSize: 18, color: '#1a1310', fill: '#e0a35a', border: '#f0dcb4', radius: 8 }),
  p('bagPanel', '', 'bottom-right', 24, 124, 300, 184, { border: '#e0a35a', alpha: 0.95, visible: 0 }),
  t('bagTitle', 'bagPanel', 'top-center', 0, 10, 'Быстрое действие · время стоит', 15, { color: '#f0dcb4' }),
  b('bagPotion', 'bagPanel', 'top-center', 0, 42, 272, 56, 'Зелье · +5 HP × 3 хода · 2'),
  b('bagRetreat', 'bagPanel', 'top-center', 0, 108, 272, 56, 'Отступить · без удара'),
  // «Рвануть цепь»: what the chain in the room does, shown while the cursor is on it (M02).
  p('envLabel', '', 'top-right', 40, 392, 320, 66, { border: '#e0a35a', alpha: 0.92, visible: 0 }),
  t('envTitle', 'envLabel', 'top-center', 0, 8, 'Рвануть цепь', 17, { color: '#f0dcb4' }),
  t('envText', 'envLabel', 'top-center', 0, 38, '−16 Ст. врагу · вместо удара · раз за бой', 12, { color: '#e0a35a' }),
  // Hero (bottom-left)
  p('heroPanel', '', 'bottom-left', 16, 16, 260, 118),
  t('heroTitle', 'heroPanel', 'top-left', 12, 8, 'Ключник', 16),
  bar('heroHp', 'heroPanel', 12, 36, 150, HP),
  t('heroHpText', 'heroPanel', 'top-left', 170, 33, 'HP 100 / 100', 12, { color: '#c9b89a' }),
  bar('heroPosture', 'heroPanel', 12, 58, 150, POSTURE),
  t('heroPostureText', 'heroPanel', 'top-left', 170, 55, 'Ст. 50 / 50', 12, { color: '#aab6c0' }),
  t('heroCharges', 'heroPanel', 'top-left', 12, 77, 'Заряды уклона: 3', 12, { color: '#d8c8a8' }),
  t('heroPotions', 'heroPanel', 'top-left', 12, 96, 'Зелья: 2', 12, { color: '#d8c8a8' }),
  // The Seal's line: above the hero panel and the answer hints, where it collides with no button.
  t('sealLine', '', 'bottom-left', 16, 180, '', 14, { color: '#c9a07a' }),
  // Result
  p('resultDim', '', 'top-left', 0, 0, 0, 0, { stretch: 'both', fill: '#0c0a0b', border: '', radius: 0, alpha: 0.72, visible: 0 }),
  p('resultPanel', 'resultDim', 'middle-center', 0, 0, 480, 230, { alpha: 1 }),
  t('resultTitle', 'resultPanel', 'top-center', 0, 20, 'Победа', 28, { color: '#f0dcb4' }),
  t('resultText', 'resultPanel', 'top-center', 0, 74, '', 15, { color: '#d8c8a8' }),
  t('resultSeal', 'resultPanel', 'top-center', 0, 106, '', 14, { color: '#c9a07a' }),
  b('resultRestart', 'resultPanel', 'bottom-center', -115, 24, 210, 48, 'Ещё дуэль'),
  b('resultSwitch', 'resultPanel', 'bottom-center', 115, 24, 210, 48, 'Сменить врага'),
];

// Exploration (M03): turn arrows and «Назад» always visible (GDD §3.1), the room plate, the ink
// mini-map (9×9 cells around the hero) and the full parchment with autopath, the encounter panel.
// Map cells, doors, omens and route dots are TEMPLATES (visible 0): InkMap copies them by cell.
const INK = '#2a211b', CORR = '#55473b', PARCH = '#cdbb98', BRASS = '#a8803f', CRIMSON = '#8e1a1f', SEAL = '#e2483f';
const cellBtn = (id, parent, x, y, size, fill) =>
  b(id, parent, 'top-left', x, y, size, size, '', { fill, border: '', radius: 0, alpha: 1, visible: 0 });
// 2026-12-02 the room's name and the landmark, the Seal's line: in the Chronicle now (Chronicle.js).
const explore = [
  t('exHint', '', 'top-center', 0, 92, 'ГИМ M03–M04 · клик в середину — шаг · по краям — поворот · внизу — назад · по сундуку — открыть · W/S шаг · A/D поворот · M карта · Пробел стоп · G +1 Чутьё · K сдвиг · R заново', 11, { color: '#8a7c6a' }),
  // M04: Чутьё and the Шевеление warning: which pair, in how many actions, where the exit is.
  p('pressurePanel', '', 'top-left', 16, 16, 250, 66),
  t('pressureTitle', 'pressurePanel', 'top-left', 12, 8, 'Чутьё 0 / 6', 17, { color: '#f0dcb4' }),
  bar('pressureBar', 'pressurePanel', 12, 36, 226, { value: 0, color: '#a0452a', fill: '#3a2f28', border: '', radius: 3, alpha: 1, visible: 1 }),
  t('pressureNote', 'pressurePanel', 'top-left', 12, 50, 'бой +1 · Привал +1 · шаги бесплатны', 11, { color: '#8a7c6a' }),
  p('shiftPanel', '', 'top-center', 0, 112, 600, 92, { border: '#e0a35a', alpha: 0.94, visible: 0 }),
  t('shiftTitle', 'shiftPanel', 'top-center', 0, 8, 'Шевеление через 3 действия', 19, { color: '#f0dcb4' }),
  t('shiftText', 'shiftPanel', 'top-center', 0, 38, '', 14, { color: '#e0a35a' }),
  t('shiftExit', 'shiftPanel', 'top-center', 0, 64, '', 13, { color: '#bfae90' }),
  // left of the Chronicle (bottom right, 520 wide)
  b('restBtn', '', 'bottom-right', 548, 16, 170, 50, 'Привал · +1 Чутьё', { fontSize: 15, visible: 0 }),
  t('doorHint', '', 'bottom-center', 0, 164, '', 15, { color: '#e0a35a' }),
  // Movement (PT 2026-11-19, as in the prologue): the screen's sides turn, its bottom steps back,
  // the rest steps forward — no buttons; a faint arrow shows the zone under the cursor.
  t('tapLeft', '', 'middle-left', 28, 0, '◄', 40, { color: '#e0a35a', alpha: 0.45, visible: 0 }),
  t('tapRight', '', 'middle-right', 28, 0, '►', 40, { color: '#e0a35a', alpha: 0.45, visible: 0 }),
  t('tapBack', '', 'bottom-center', 0, 30, '▼', 34, { color: '#e0a35a', alpha: 0.45, visible: 0 }),
  b('stopBtn', '', 'bottom-center', 0, 96, 200, 50, 'Стоп', { fontSize: 18, color: '#1a1310', fill: '#e0a35a', border: '#f0dcb4', radius: 8, visible: 0 }),
  // Mini-map: a 9×9 window around the hero, north up; cell 20 px.
  p('miniPanel', '', 'top-right', 16, 16, 190, 190, { fill: PARCH, border: BRASS, alpha: 0.92 }),
  p('miniRoom', 'miniPanel', 'top-left', 5, 5, 20, 20, { fill: INK, border: '', radius: 0, alpha: 1, visible: 0 }),
  p('miniCorr', 'miniPanel', 'top-left', 5, 5, 20, 20, { fill: CORR, border: '', radius: 0, alpha: 1, visible: 0 }),
  t('miniHero', 'miniPanel', 'top-left', 88, 84, '▲', 16, { color: SEAL, shadow: '' }),
  // a click on the minimap opens the map (#62: no button of its own; M too)
  b('miniClick', 'miniPanel', 'top-left', 0, 0, 0, 0, '', { stretch: 'both', fill: '', border: '', radius: 0 }),
  // The parchment: a window of the level (mapArea, 40 x 30 cells of 14 px before the wheel changes their size; it
  // opens on the hero, a drag and WASD move it); a click on an inked cell plans a route.
  // The dim and the parchment are siblings: an element's alpha is its opacity, children included.
  p('mapDim', '', 'top-left', 0, 0, 0, 0, { stretch: 'both', fill: '#0c0a0b', border: '', radius: 0, alpha: 0.6, visible: 0 }),
  p('mapPanel', '', 'middle-center', 0, 0, 640, 600, { fill: PARCH, border: BRASS, alpha: 1, visible: 0 }),
  t('mapTitle', 'mapPanel', 'top-center', 0, 14, 'Карта яруса · тушью — где вы были', 17, { color: INK, shadow: '' }),
  p('mapArea', 'mapPanel', 'top-left', 40, 46, 560, 420, { fill: '#d8ccb2', border: '', radius: 0, alpha: 1 }),
  // the inked sheet under the window (mapArea cuts it): it slides as the map is dragged, its cells grow with the wheel
  p('mapSheet', 'mapArea', 'top-left', 0, 0, 560, 420, { fill: '', border: '', radius: 0, alpha: 1 }),
  cellBtn('mapRoom', 'mapSheet', 0, 0, 14, INK),
  cellBtn('mapCorr', 'mapSheet', 0, 0, 14, CORR),
  // over the cells, sliding with them: the doors, the notes, the route, the hero
  p('mapMarks', 'mapArea', 'top-left', 0, 0, 560, 420, { fill: '', border: '', radius: 0, alpha: 1 }),
  p('mapDoor', 'mapMarks', 'top-left', 0, 0, 9, 4, { fill: BRASS, border: '', radius: 1, alpha: 1, visible: 0 }),
  p('mapDoorOpen', 'mapMarks', 'top-left', 0, 0, 9, 4, { fill: PARCH, border: BRASS, radius: 1, alpha: 1, visible: 0 }),
  t('mapOmen', 'mapMarks', 'top-left', 0, 0, '⚔', 11, { color: '#8a4a1c', shadow: '', visible: 0 }),
  t('mapDot', 'mapMarks', 'top-left', 0, 0, '•', 14, { color: CRIMSON, shadow: '', visible: 0 }),
  t('mapSeam', 'mapMarks', 'top-left', 0, 0, '∞', 11, { color: '#8a5a12', shadow: '', visible: 0 }),
  t('mapHatch', 'mapMarks', 'top-left', 0, 0, '░', 13, { color: INK, shadow: '', visible: 0 }),
  t('mapMark', 'mapMarks', 'top-left', 0, 0, '◉ мешок', 11, { color: CRIMSON, shadow: '', visible: 0 }),
  // 2026-11-28 (list 50) the player's own mark: the right button on a cell
  p('mapPin', 'mapMarks', 'top-left', 0, 0, 10, 10, { fill: '#2f6f62', border: INK, radius: 5, alpha: 0.95, visible: 0 }),
  // 2026-12-02 the relief of tier 1: a cell a step up lighter, a step down darker, steps hatched, the channel a
  // line by its wall, a footbridge across it, the water falling a pale spot
  p('mapUp', 'mapMarks', 'top-left', 0, 0, 14, 14, { fill: PARCH, border: '', radius: 0, alpha: 0.22, visible: 0 }),
  p('mapDown', 'mapMarks', 'top-left', 0, 0, 14, 14, { fill: '#000000', border: '', radius: 0, alpha: 0.38, visible: 0 }),
  p('mapStep', 'mapMarks', 'top-left', 0, 0, 8, 1, { fill: PARCH, border: '', radius: 0, alpha: 0.9, visible: 0 }),
  p('mapWater', 'mapMarks', 'top-left', 0, 0, 14, 2, { fill: '#5f97a6', border: '', radius: 1, alpha: 0.95, visible: 0 }),
  p('mapBridge', 'mapMarks', 'top-left', 0, 0, 4, 5, { fill: '#b07a3e', border: '', radius: 0, alpha: 1, visible: 0 }),
  p('mapFall', 'mapMarks', 'top-left', 0, 0, 4, 4, { fill: '#e6f0ee', border: '', radius: 2, alpha: 1, visible: 0 }),
  t('mapHero', 'mapMarks', 'top-left', 0, 0, '▲', 13, { color: SEAL, shadow: '' }),
  t('mapPan', 'mapPanel', 'bottom-center', 0, 106, 'Колесо: крупнее или мельче. Тяните мышью или W A S D. Правая кнопка: своя метка', 12, { color: '#6e5f4a', shadow: '' }),
  t('mapHint', 'mapPanel', 'bottom-center', 0, 74, 'Нажмите на клетку с тушью — проложу путь', 14, { color: INK, shadow: '' }),
  b('mapGo', 'mapPanel', 'bottom-center', -215, 16, 170, 46, 'Идти', { fontSize: 17, color: '#1a1310', fill: '#e0a35a', border: INK, radius: 8, visible: 0 }),
  // PT 2026-11-20: the way out simulated — the steps and the risk of meeting a living enemy on it
  b('mapExit', 'mapPanel', 'bottom-center', 0, 16, 240, 46, 'Идти к выходу · F', { fontSize: 13, visible: 0 }),
  b('mapClose', 'mapPanel', 'bottom-center', 215, 16, 170, 46, 'Закрыть · M', { fontSize: 16 }),
  // PT 2026-11-20: before the way out — the warning with its chance: the steps, the risk, who may stop you
  // (over the map, not in it: the map's cells are made at run time inside mapPanel and would cover it)
  p('escAsk', '', 'middle-center', 0, -10, 500, 190, { fill: '#2a211b', border: BRASS, radius: 8, alpha: 0.97, visible: 0 }),
  t('escAskTitle', 'escAsk', 'top-center', 0, 14, 'Идти к выходу?', 19, { color: '#f0dcb4' }),
  t('escAskSteps', 'escAsk', 'top-center', 0, 46, '', 14, { color: '#d8c8a8' }),
  t('escAskRisk', 'escAsk', 'top-center', 0, 56, '', 17, { color: '#e0a35a' }),
  t('escAskList', 'escAsk', 'top-center', 0, 88, '', 13, { color: '#bfae90' }),
  b('escAskGo', 'escAsk', 'bottom-center', -110, 16, 190, 44, 'Идти · F', { fontSize: 15, color: '#1a1310', fill: '#e0a35a', border: INK, radius: 8 }),
  b('escAskNo', 'escAsk', 'bottom-center', 110, 16, 190, 44, 'Отмена · Esc', { fontSize: 15 }),
  // A room with a living enemy stops the hero (GDD §5.2); the duel joins the sortie in M05.
  p('encPanel', '', 'bottom-center', 0, 100, 460, 150, { border: '#e0a35a', alpha: 0.95, visible: 0 }),
  t('encTitle', 'encPanel', 'top-center', 0, 14, 'Бой: Гнилец', 22, { color: '#f0dcb4' }),
  t('encText', 'encPanel', 'top-center', 0, 50, 'Здесь начнётся дуэль. В гиме исследования её можно пропустить.', 13, { color: '#bfae90' }),
  b('encSkip', 'encPanel', 'bottom-center', -110, 14, 200, 48, 'Победить (гим)'),
  b('encBack', 'encPanel', 'bottom-center', 110, 14, 200, 48, '↩ Отступить'),
];

// The sortie (M05–M06) on top of exploration: the hero, the bag that rings (M12), the room action.
const sortie = [
  p('sHurt', '', 'top-left', 0, 0, 0, 0, { stretch: 'both', fill: '#8e1a1f', border: '', radius: 0, alpha: 0.3, visible: 0 }),
  p('sHero', '', 'bottom-left', 16, 16, 270, 76),
  bar('sHpBar', 'sHero', 12, 12, 150, HP),
  t('sHpText', 'sHero', 'top-left', 170, 9, 'HP 100 / 100', 12, { color: '#c9b89a' }),
  ...[0, 1, 2].map(k => b('sBelt' + k, 'sHero', 'top-left', 12 + k * 84, 34, 78, 32, (k + 1) + ' · —', { fontSize: 12 })),
  p('sBag', '', 'top-right', 16, 214, 190, 58, { border: '#e0a35a' }),
  t('sBagText', 'sBag', 'top-left', 10, 8, 'Мешок: пусто', 14, { color: '#f0dcb4' }),
  t('sBagText2', 'sBag', 'top-left', 10, 32, '', 11, { color: '#e0a35a' }),
  // M21: the tracked quest; M20: the hero window and the journal
  p('sQuest', '', 'top-right', 16, 280, 190, 56, { border: '#6b5434', alpha: 0.85 }),
  t('sQuestT', 'sQuest', 'top-left', 10, 6, '', 12, { color: '#e0a35a' }),
  t('sQuestS', 'sQuest', 'top-left', 10, 26, '', 11, { color: '#d8c8a8' }),
  b('sHeroBtn', '', 'top-right', 16, 344, 190, 32, 'Снаряжение · I', { fontSize: 13 }),
  b('sQuestBtn', '', 'top-right', 16, 382, 190, 32, 'Журнал · J', { fontSize: 13 }),
  b('sDiaryBtn', '', 'top-right', 16, 420, 190, 32, 'Дневник (N)', { fontSize: 13 }),
  b('sAct', '', 'bottom-right', 548, 16, 300, 50, 'Взять', { fontSize: 15, color: '#1a1310', fill: '#e0a35a', border: '#f0dcb4', radius: 8, visible: 0 }),
];

// Кромка (#69): a place's room — its name on top, the status, the windows' buttons; «Выйти в Кромку»
// opens the plan (tmDim): the drawn plan (TownMap), a label per place (copies of tmNode / tmNodeHere /
// tmNodeShut over the picture), the hero's mark (a copy of tmHero, walking). hubAct — the room's own
// way: out to the cemetery, into the crypt, down the stairs.
// 2026-12-02 the place's name, its line (the Moon, HP, wounds) and the Seal's line: in the Chronicle now.
const hub = [
  p('hubStatus', '', 'top-left', 16, 16, 300, 86),
  t('hubSilver', 'hubStatus', 'top-left', 12, 8, 'Серебро: 0', 15, { color: '#f0dcb4' }),
  t('hubDebt', 'hubStatus', 'top-left', 12, 34, 'Долг Печати: 0 / 120', 13, { color: '#c9a07a' }),
  t('hubIron', 'hubStatus', 'top-left', 12, 58, 'Железо: 0', 12, { color: '#bfae90' }),
  b('hubHeroBtn', '', 'top-right', 16, 16, 200, 38, 'Снаряжение · I', { fontSize: 14 }),
  b('hubQuestBtn', '', 'top-right', 16, 60, 200, 38, 'Журнал · J', { fontSize: 14 }),
  b('hubStashBtn', '', 'top-right', 16, 104, 200, 38, 'Кладовая · K', { fontSize: 14 }),
  b('hubDiaryBtn', '', 'top-right', 16, 148, 200, 38, 'Дневник (N)', { fontSize: 14 }),
  b('hubMapBtn', '', 'bottom-center', 0, 24, 320, 52, 'Выйти в Кромку · M', { fontSize: 18, color: '#1a1310', fill: '#e0a35a', border: '#f0dcb4', radius: 8 }),
  b('hubAct', '', 'bottom-center', 0, 86, 320, 44, '', { fontSize: 15, visible: 0 }),
  // #82 the Order's lift by the Пролом: one button per tier reached (shown at the descent)
  ...[2, 3, 4, 5].map((n, k) => b('hubLift' + n, '', 'bottom-left', 24, 24 + (3 - k) * 50, 380, 42, 'Подъёмник Ордена · ярус ' + n, { fontSize: 14, visible: 0 })),
  t('hubHint', '', 'bottom-center', 0, 142, '', 13, { color: '#bfae90' }),
  // the plan of the town
  p('tmDim', '', 'top-left', 0, 0, 0, 0, { stretch: 'both', fill: '', border: '', radius: 0, alpha: 1, visible: 0 }),
  p('tmShade', 'tmDim', 'top-left', 0, 0, 0, 0, { stretch: 'both', fill: '#0c0a0b', border: '', radius: 0, alpha: 0.82 }),
  b('tmBlock', 'tmDim', 'top-left', 0, 0, 0, 0, '', { stretch: 'both', fill: '', border: '', radius: 0 }),
  p('tmPanel', 'tmDim', 'middle-center', 0, 0, 990, 716, { alpha: 1 }),
  t('tmTitle', 'tmPanel', 'top-left', 16, 10, 'Кромка', 22, { color: '#e0a35a' }),
  t('tmSub', 'tmPanel', 'top-left', 130, 17, '', 13, { color: '#bfae90' }),
  b('tmClose', 'tmPanel', 'top-right', 15, 7, 170, 32, 'Остаться (Esc)', { fontSize: 14 }),
  img('tmImg', 'tmPanel', 'top-left', 15, 46, 960, 640, { border: '#8f7a55', radius: 2 }),
  b('tmNode', 'tmImg', 'top-left', 0, 0, 132, 21, '', { fontSize: 12, color: '#f0dcb4', fill: '#2c2420', border: '#a8803f', radius: 6, alpha: 0.95, visible: 0 }),
  b('tmNodeHere', 'tmImg', 'top-left', 0, 0, 132, 21, '', { fontSize: 12, color: '#1a1310', fill: '#e0a35a', border: '#f0dcb4', radius: 6, visible: 0 }),
  b('tmNodeShut', 'tmImg', 'top-left', 0, 0, 132, 21, '', { fontSize: 12, color: '#8a7c6a', fill: '#3a3530', border: '#5a5045', radius: 6, alpha: 0.85, visible: 0 }),
  p('tmStep', 'tmImg', 'top-left', 0, 0, 6, 6, { fill: '#ff6a48', border: '', radius: 3, alpha: 1, visible: 0 }),
  p('tmHero', 'tmImg', 'top-left', 0, 0, 16, 16, { fill: '#e2483f', border: '#f0dcb4', radius: 8, alpha: 1, visible: 0 }),
  t('tmHint', 'tmPanel', 'bottom-left', 16, 7, '', 13, { color: '#bfae90' }),
];

// A talk with one of the town's people (#58), the visual-novel way (Talk.js): the world dims, the
// speaker stands at the left — a silhouette with his mark until there are portraits — the line types
// out in the box, the answers come up as buttons. talkSkip is a clear button over the box: a click
// shows the whole line.
// M24 the prologue: a full black (or white) screen over the world with a line in its middle — the
// Seal's words after the staged death, the fog of the road, the night; prolHint — the controls in
// the cellars. Under the talk box: the night's voice speaks over the black.
const prol = [
  p('prolDim', '', 'top-left', 0, 0, 0, 0, { stretch: 'both', fill: '#000000', border: '', radius: 0, alpha: 1, visible: 0 }),
  p('prolWhite', '', 'top-left', 0, 0, 0, 0, { stretch: 'both', fill: '#e8ecee', border: '', radius: 0, alpha: 1, visible: 0 }),
  // PT 2026-11-20 «Идти к выходу»: the world darkens while the way out is walked fast
  p('escDim', '', 'top-left', 0, 0, 0, 0, { stretch: 'both', fill: '#050404', border: '', radius: 0, alpha: 0.8, visible: 0 }),
  t('prolText', '', 'middle-center', 0, -12, '', 22, { color: '#e6d5b8', visible: 0 }),
  t('prolSub', '', 'middle-center', 0, 26, '', 15, { color: '#a8977a', visible: 0 }),
  t('prolHint', '', 'bottom-center', 0, 64, '', 14, { color: '#bfae90', visible: 0 }),
  t('prolSeal', '', 'bottom-left', 20, 30, '', 14, { color: '#c9a07a', visible: 0 }),
  // #82 a tier's card on the first arrival: its picture from the artbook, its name over a band
  img('tierCard', '', 'top-left', 0, 0, 0, 0, { stretch: 'both', fill: '#0c0a0b', visible: 0 }),
  p('tierBand', 'tierCard', 'middle-center', 0, 0, 0, 104, { stretch: 'h', fill: '#0c0a0b', border: '', radius: 0, alpha: 0.72 }),
  t('tierTitle', 'tierBand', 'middle-center', 0, -16, '', 34, { color: '#f0dcb4' }),
  t('tierSub', 'tierBand', 'middle-center', 0, 26, '', 16, { color: '#c9b89a' }),
];

const talk = [
  p('talkDim', '', 'top-left', 0, 0, 0, 0, { stretch: 'both', fill: '', border: '', radius: 0, alpha: 1, visible: 0 }),
  // #82 the artbook: a scene behind the talk (a memory, a master, the forge, the Door), dimmed
  img('talkScene', 'talkDim', 'top-left', 0, 0, 0, 0, { stretch: 'both', fill: '#0c0a0b', visible: 0 }),
  p('talkShade', 'talkDim', 'top-left', 0, 0, 0, 0, { stretch: 'both', fill: '#0c0a0b', border: '', radius: 0, alpha: 0.5 }),
  p('talkBody', 'talkDim', 'bottom-center', -330, 150, 260, 260, { fill: '#2c2420', border: '#a8803f', radius: 130, alpha: 1 }),
  p('talkHead', 'talkDim', 'bottom-center', -330, 392, 140, 150, { fill: '#2c2420', border: '#a8803f', radius: 70, alpha: 1 }),
  t('talkMark', 'talkHead', 'middle-center', 0, 0, 'Ж', 64, { color: '#e0a35a' }),
  // #82 the speaker's portrait (the artbook's tall sheets) instead of the silhouette, behind the box
  img('talkFace', 'talkDim', 'bottom-center', -330, 200, 320, 480, { border: '#a8803f', visible: 0 }),
  p('talkBox', 'talkDim', 'bottom-center', 0, 20, 940, 336, { alpha: 0.97 }),
  b('talkSkip', 'talkBox', 'top-left', 0, 0, 0, 0, '', { stretch: 'both', fill: '', border: '', radius: 0 }),
  t('talkWho', 'talkBox', 'top-left', 24, 12, 'Ждан', 22, { color: '#f0dcb4' }),
  t('talkRole', 'talkBox', 'top-left', 24, 40, '', 12, { color: '#8a7c6a' }),
  t('talkLine', 'talkBox', 'top-left', 24, 62, '', 19, { color: '#e6d5b8' }),
  t('talkGot', 'talkBox', 'top-left', 24, 134, '', 14, { color: '#e0a35a' }),
  ...[0, 1, 2, 3, 4].map(k => b('talkOpt' + k, 'talkBox', 'top-center', 0, 158 + k * 33, 600, 29, '', { fontSize: 15, visible: 0 })),
  t('talkHint', 'talkBox', 'bottom-right', 16, 8, '', 11, { color: '#8a7c6a' }),
];

// The start menu (M08, #64): over the town at launch — continue the save or begin anew.
// The developer's window (PT 2026-11-20, «~»): every cheat in one place, nothing of it on the
// game's own keys — the tiers, an enemy to fight, immortality, the win now, silver, an item, the
// map, the world, the story. Rows of buttons, a section name at the left of each; the last action's
// result at the bottom. DevPanel.js gives the buttons their work.
const DEV_ROWS = [
  ['Переход', [['devTown', 'Кромка', 110], ['devT1', 'Ярус I', 96], ['devT2', 'Ярус II', 96], ['devT3', 'Ярус III', 96], ['devT4', 'Ярус IV', 96], ['devT5', 'Ярус V', 96]]],
  ['На ярусе', [['devToBoss', 'К хозяину яруса', 170], ['devToDown', 'К лестнице вниз', 170], ['devToExit', 'К выходу', 120], ['devMap', 'Открыть карту', 150]]],
  ['Бой', [['devFoePrev', '◀', 40], ['devFoe', 'Шнырь', 170], ['devFoeNext', '▶', 40], ['devSpawn', 'Вызвать', 110], ['devWin', 'Победа сейчас', 150], ['devGod', 'Бессмертие: выкл', 190], ['devBreak', 'Сломить врага', 130]]],
  ['Герой', [['devHeal', 'HP полностью', 140], ['devSilver', 'Серебро +100', 140], ['devSilverSet', 'Серебро = …', 130], ['devDebt', 'Долг = 0', 100], ['devBelt', 'Пояс: бинты', 130]]],
  ['Вещи', [['devItemPrev', '◀', 40], ['devItem', 'Железный меч', 210], ['devItemNext', '▶', 40], ['devGive', 'В мешок', 110]]],
  ['Мир', [['devKill', 'Убить всех на ярусе', 190], ['devCalm', 'Чутьё = 0', 110], ['devShift', 'Шевеление сейчас', 170], ['devMoon', 'Новая Луна (A↔B)', 180]]],
  ['Сюжет', [['devKeys', 'Все три Ключа', 150], ['devEcho', 'Эхо +5', 90], ['devPrologue', 'Пролог пройден', 160], ['devDoor', 'К Двери Голода', 160]]]
];
const devRow = ([name, btns], k) => {
  const y = 64 + k * 54, out = [t('devSec' + k, 'devPanel', 'top-left', 24, y + 8, name, 13, { color: '#8a7c6a' })];
  let x = 130;
  for (const [id, text, w] of btns) { out.push(b(id, 'devPanel', 'top-left', x, y, w, 36, text, { fontSize: 13 })); x += w + 8; }
  return out;
};
const dev = [
  p('devDim', '', 'top-left', 0, 0, 0, 0, { stretch: 'both', fill: '', border: '', radius: 0, alpha: 1, visible: 0 }),
  p('devShade', 'devDim', 'top-left', 0, 0, 0, 0, { stretch: 'both', fill: '#050404', border: '', radius: 0, alpha: 0.55 }),
  p('devPanel', 'devDim', 'middle-center', 0, 0, 1040, 520, { fill: '#1a1512', border: '#7d93a6', alpha: 0.97 }),
  t('devTitle', 'devPanel', 'top-left', 24, 16, 'Окно разработчика · ~ или Esc — закрыть', 18, { color: '#b9c4cc' }),
  ...DEV_ROWS.flatMap(devRow),
  t('devLog', 'devPanel', 'bottom-left', 24, 18, '', 14, { color: '#e0a35a' })
];

const menu = [
  p('menuDim', '', 'top-left', 0, 0, 0, 0, { stretch: 'both', fill: '', border: '', radius: 0, alpha: 1, visible: 0 }),
  p('menuShade', 'menuDim', 'top-left', 0, 0, 0, 0, { stretch: 'both', fill: '#0c0a0b', border: '', radius: 0, alpha: 0.08 }),
  b('menuBlock', 'menuDim', 'top-left', 0, 0, 0, 0, '', { stretch: 'both', fill: '', border: '', radius: 0, visible: 0 }),
  p('menuPanel', 'menuDim', 'middle-left', 65, 16, 329, 344, { fill: '', border: '', radius: 0, alpha: 1 }),
  // The drawing extends to the left of the H. Align the letter with the menu text.
  img('menuTitle', 'menuDim', 'middle-left', 38, -132, 476, 108, { src: 'assets/ui/hungerdeep-wordmark.svg' }),
  t('menuSub', 'menuPanel', 'top-left', 1, 84, 'Кромка. Сорок один житель и спуск в Хранилище.', 14, { color: '#b5a28a', visible: 0 }),
  t('menuInfo', 'menuPanel', 'top-left', 1, 84, '', 13, { color: '#f0dcb4', alpha: 0.82 }),
  // 2026-12-02 (#142): the buttons are drawn by the Babylon GUI layer (Theme.js, UIGui.js), a list
  // on the left under the logo so the room behind stays open.
  p('menuNav', 'menuDim', 'middle-left', 65, 54, 297, 160, { fill: '', border: '', radius: 0, alpha: 1 }),
  ...[['menuContinue', 'Продолжить'], ['menuNew', 'Новая игра'], ['menuSettings', 'Настройки'], ['menuExit', 'Выход']].map(([id, text], k) =>
    b(id, 'menuNav', 'bottom-left', 0, 120 - k * 40, 297, 34, text, { fontSize: 18, fill: '', border: '', radius: 0, alpha: 1 })),
];

// Reports over everything: a live exit's settlement or a death's consequences (GDD §9.3).
const report = [
  p('reportDim', '', 'top-left', 0, 0, 0, 0, { stretch: 'both', fill: '#0c0a0b', border: '', radius: 0, alpha: 0.72, visible: 0 }),
  p('reportPanel', '', 'middle-center', 0, 0, 640, 330, { alpha: 1, visible: 0 }),
  t('reportTitle', 'reportPanel', 'top-center', 0, 18, 'Гибель', 28, { color: '#f0dcb4' }),
  ...[1, 2, 3, 4, 5].map(k => t('reportLine' + k, 'reportPanel', 'top-left', 28, 52 + k * 30, '', 15, { color: '#d8c8a8' })),
  t('reportSeal', 'reportPanel', 'bottom-center', 0, 78, '', 14, { color: '#c9a07a' }),
  b('reportBtn', 'reportPanel', 'bottom-center', 0, 18, 260, 48, 'В Кромку', { fontSize: 17, color: '#1a1310', fill: '#e0a35a', border: '#f0dcb4', radius: 8 }),
  // 2026-11-28 (list 48) the sortie's summary after the report: brought and lost side by side, the kills and the depth under them
  p('rsPanel', '', 'middle-center', 0, 0, 720, 420, { alpha: 1, visible: 0 }),
  t('rsTitle', 'rsPanel', 'top-center', 0, 18, 'Итог вылазки', 28, { color: '#f0dcb4' }),
  t('rsGotHead', 'rsPanel', 'top-left', 32, 66, 'Добыто', 16, { color: '#e0a35a' }),
  ...[1, 2, 3, 4, 5, 6].map(k => t('rsGot' + k, 'rsPanel', 'top-left', 32, 70 + k * 24, '', 14, { color: '#d8c8a8' })),
  t('rsLostHead', 'rsPanel', 'top-left', 376, 66, 'Потеряно', 16, { color: '#c9a07a' }),
  ...[1, 2, 3, 4, 5, 6].map(k => t('rsLost' + k, 'rsPanel', 'top-left', 376, 70 + k * 24, '', 14, { color: '#d8c8a8' })),
  t('rsKills', 'rsPanel', 'top-left', 32, 252, '', 15, { color: '#d8c8a8' }),
  t('rsDeep', 'rsPanel', 'top-left', 32, 280, '', 15, { color: '#d8c8a8' }),
  t('rsSilver', 'rsPanel', 'top-left', 32, 308, '', 15, { color: '#d8c8a8' }),
  b('rsBtn', 'rsPanel', 'bottom-center', 0, 18, 260, 48, 'Дальше', { fontSize: 17, color: '#1a1310', fill: '#e0a35a', border: '#f0dcb4', radius: 8 }),
];

// The «Дистанция» fight (M18): the enemy and its intent on top, the line of three distances with
// red cells above the hero's actions, the turn's end and the bag on the right. The centre column
// belongs to the enemy figure. Cells, their red/gold covers and markers are fixed records.
const RED = '#b8321f', GOLD = '#e0a35a', DARK = '#1a1310';
const cell = (d, x) => {
  const id = 'fCell' + d;
  return [
    p(id, 'fStrip', 'middle-left', x, 0, 156, 60, { fill: '#241f1c', border: '#6b5a42', radius: 6, alpha: 0.92 }),
    p(id + 'Red', id, 'top-left', 0, 0, 0, 0, { stretch: 'both', fill: RED, border: '', radius: 4, alpha: 0.62, visible: 0 }),
    p(id + 'Gold', id, 'top-left', 0, 0, 0, 0, { stretch: 'both', fill: GOLD, border: '', radius: 4, alpha: 0.42, visible: 0 }),
    t(id + 'Name', id, 'top-left', 10, 6, ['', 'Клинч', 'Рядом', 'Далеко'][d], 15, { color: '#f0dcb4' }),
    t(id + 'Dmg', id, 'bottom-left', 10, 6, '', 14, { color: '#ffe2cc' }),
    t(id + 'Foe', id, 'middle-right', 12, 0, '', 26, { color: '#f0dcb4' }),
  ];
};
const act = (id, k, text) => b(id, '', 'bottom-center', (k - 3) * 112, 16, 104, 62, text, { fontSize: 14 });
const fight = [
  p('fHurt', '', 'top-left', 0, 0, 0, 0, { stretch: 'both', fill: '#8e1a1f', border: '', radius: 0, alpha: 0.3, visible: 0 }),
  // Enemy (top-left)
  p('fEnemyPanel', '', 'top-left', 16, 16, 330, 104),
  t('fEnemyName', 'fEnemyPanel', 'top-left', 12, 8, 'Шнырь', 18),
  bar('fEnemyHp', 'fEnemyPanel', 12, 38, 200, HP),
  t('fEnemyHpText', 'fEnemyPanel', 'top-left', 222, 35, 'HP 8 / 8', 13, { color: '#c9b89a' }),
  t('fEnemyTraits', 'fEnemyPanel', 'top-left', 12, 58, 'быстрый · нож вплотную', 12, { color: '#bfae90' }),
  t('fEnemyState', 'fEnemyPanel', 'top-left', 12, 78, '', 13, { color: GOLD }),
  t('fFoeHit', '', 'top-left', 300, 124, '−2', 30, { color: '#f0dcb4', visible: 0 }),
  // Intent (top-center): what, how much, where it reaches
  p('fIntentPanel', '', 'top-center', 0, 16, 540, 108, { border: '#8e3a24' }),
  t('fIntentTitle', 'fIntentPanel', 'top-center', 0, 6, 'НАМЕРЕНИЕ ВРАГА', 11, { color: '#8a7c6a' }),
  t('fIntentName', 'fIntentPanel', 'top-center', 0, 22, '⇥ Рывок · 3', 26, { color: '#f0dcb4' }),
  t('fIntentDesc', 'fIntentPanel', 'top-center', 0, 58, 'бросается вплотную и бьёт ножом', 14, { color: '#bfae90' }),
  t('fIntentReach', 'fIntentPanel', 'top-center', 0, 82, 'достанет: Клинч · Рядом · Далеко', 13, { color: '#e2483f' }),
  // Log and the gym's keys (top-right)
  p('fLogPanel', '', 'top-right', 16, 16, 360, 86, { alpha: 0.75 }),
  t('fLog1', 'fLogPanel', 'top-left', 10, 8, '', 12, { color: '#bfae90' }),
  t('fLog2', 'fLogPanel', 'top-left', 10, 34, '', 12, { color: '#bfae90' }),
  t('fLog3', 'fLogPanel', 'top-left', 10, 60, '', 12, { color: '#e6d5b8' }),
  t('fGymHint', '', 'top-right', 16, 108, 'ГИМ M18 · 1 Шнырь · 2 Гнилец · 3 Тень · 4 серия · R заново · Tab числа · O отладка', 11, { color: '#8a7c6a' }),
  // Hero (bottom-left, above the action row)
  p('fHeroPanel', '', 'bottom-left', 16, 96, 230, 92),
  t('fHeroTitle', 'fHeroPanel', 'top-left', 12, 8, 'Ключник', 16),
  bar('fHeroHp', 'fHeroPanel', 12, 36, 130, HP),
  t('fHeroHpText', 'fHeroPanel', 'top-left', 150, 33, 'HP 20 / 20', 13, { color: '#c9b89a' }),
  t('fHeroPotions', 'fHeroPanel', 'top-left', 12, 62, 'Зелья: 2', 12, { color: '#d8c8a8' }),
  t('fHeroHit', '', 'bottom-left', 258, 140, '−3', 30, { color: '#e2483f', visible: 0 }),
  t('fSeal', '', 'bottom-left', 16, 198, '', 14, { color: '#c9a07a' }),
  // The line of distances: you on the left, then Клинч, Рядом, Далеко; ◆ — where the enemy is
  p('fStrip', '', 'bottom-center', 0, 84, 570, 66, { fill: '', border: '', radius: 0, alpha: 1 }),
  t('fStripYou', 'fStrip', 'middle-left', 0, 0, 'ВЫ ▸', 17, { color: '#f0dcb4' }),
  ...cell(1, 74), ...cell(2, 240), ...cell(3, 406),
  t('fCell3Lamp', 'fCell3', 'top-right', 10, 6, '☼ лампа', 12, { color: GOLD, visible: 0 }),
  t('fOutcome', '', 'bottom-center', 0, 160, '', 15, { color: '#f0dcb4' }),
  // The hero's actions: 5 constant + the lamp by place
  act('fForward', 0, 'Вперёд'), act('fBack', 1, 'Назад'), act('fStrike', 2, 'Удар'), act('fPush', 3, 'Толчок'),
  act('fCounter', 4, 'Встречный'), act('fGrab', 5, 'Захват'), act('fLamp', 6, 'Лампа'),
  // The turn (bottom-right): end, undo, the potion, Дыхание
  b('fEnd', '', 'bottom-right', 24, 16, 210, 66, 'Конец хода', { fontSize: 17, color: DARK, fill: GOLD, border: '#f0dcb4', radius: 8 }),
  b('fUndo', '', 'bottom-right', 24, 92, 210, 40, 'Отменить · Z', { fontSize: 14 }),
  b('fPotion', '', 'bottom-right', 24, 140, 210, 48, 'Зелье ×2', { fontSize: 14 }),
  t('fBreath', '', 'bottom-right', 24, 196, 'Дыхание ●●', 18, { color: '#f0dcb4' }),
  // Result
  p('fResultDim', '', 'top-left', 0, 0, 0, 0, { stretch: 'both', fill: '#0c0a0b', border: '', radius: 0, alpha: 0.72, visible: 0 }),
  p('fResultPanel', 'fResultDim', 'middle-center', 0, 0, 500, 236, { alpha: 1 }),
  t('fResultTitle', 'fResultPanel', 'top-center', 0, 20, 'Победа', 28, { color: '#f0dcb4' }),
  t('fResultText', 'fResultPanel', 'top-center', 0, 74, '', 15, { color: '#d8c8a8' }),
  t('fResultSeal', 'fResultPanel', 'top-center', 0, 106, '', 14, { color: '#c9a07a' }),
  b('fResultA', 'fResultPanel', 'bottom-center', -120, 24, 220, 48, 'Ещё бой', { fontSize: 17, color: DARK, fill: GOLD, border: '#f0dcb4', radius: 8 }),
  b('fResultB', 'fResultPanel', 'bottom-center', 120, 24, 220, 48, 'Следующий враг'),
];

// The «Зоны» exchange (M19, BB-01 — a second fight to compare with M18; after PT-11 — the four
// zones only): the enemy figure stands in the centre between two columns of zones, top to bottom
// like a body — «Бить» on its left, «Закрыть» on its right. Behind each zone — your choice (gold /
// steel) and, during the reveal, his (brass guard / red blow). The log of exchanges says in words
// where each side struck and covered and what came of it. The window's bar shows only with the
// timer on (BRAWL_WINDOW_SEC > 0). PT-12: the inventory (I) — hands, items and what the kit can do
// over the whole screen; #54 — no stance buttons (the marked zones pick the stance), only a small
// «в руках» panel with the inventory button.
const STEEL = '#7d93a6', BRASS2 = '#c79a4a';
const ZROWS = [['H', 'Голова'], ['A', 'Руки'], ['B', 'Корпус'], ['L', 'Ноги']];
const ZY = (k) => -110 + k * 54;
const zoneRow = (side, k) => {
  const [Z, name] = ZROWS[k], atk = side === 'A', x = atk ? 250 : -250;   // PT 2026-11-19: guard left, blow right (the sword hand)
  return [
    // His choice (revealed) is the outer frame, yours — the inner one: both show on one row.
    p('b' + side + Z + 'Foe', 'bChoose', 'middle-center', x, ZY(k), 178, 52, { fill: atk ? BRASS2 : RED, border: '', radius: 8, alpha: 0.9, visible: 0 }),
    p('b' + side + Z + 'Sel', 'bChoose', 'middle-center', x, ZY(k), 168, 48, { fill: atk ? GOLD : STEEL, border: '#f0dcb4', radius: 7, alpha: 0.95, visible: 0 }),
    b('b' + side + Z, 'bChoose', 'middle-center', x, ZY(k), 160, 42, name, { fontSize: 15 }),
    // 2026-11-25 the armor class of the zone, where armour is worn (the hero's, the Shade's)
    t('b' + side + Z + 'Ac', 'bChoose', 'middle-center', x + 60, ZY(k), '', 11, { color: '#b9c4cc' }),
  ];
};
// The inventory's item tiles: twelve places in three columns, filled at run time from ItemsData.js
// (the items that go into a hand); the frame behind — the item is in a hand.
const INV_TILES = 36;          // PT 2026-11-20: every melee weapon of D&D 5, four columns
const itemTile = (k) => {
  const x = 24 + (k % 4) * 114, y = 186 + Math.floor(k / 4) * 42;
  return [
    p('bInvItem' + k + 'Use', 'bInvPanel', 'top-left', x - 3, y - 3, 114, 42, { fill: GOLD, border: '#f0dcb4', radius: 7, alpha: 0.95, visible: 0 }),
    b('bInvItem' + k, 'bInvPanel', 'top-left', x, y, 108, 36, '', { fontSize: 10 }),
  ];
};
const handSlot = (H, x, label) => [
  p('bInvHand' + H + 'Sel', 'bInvPanel', 'top-left', x - 4, 88, 222, 68, { fill: STEEL, border: '#f0dcb4', radius: 8, alpha: 0.95, visible: 0 }),
  b('bInvHand' + H, 'bInvPanel', 'top-left', x, 92, 214, 60, label, { fontSize: 14 }),
];
const brawl = [
  p('bHurt', '', 'top-left', 0, 0, 0, 0, { stretch: 'both', fill: '#8e1a1f', border: '', radius: 0, alpha: 0.3, visible: 0 }),
  // 2026-12-02 Enemy (top-right): name, armor, HP and Стойкость with the numbers on the bars, his state under them
  p('bEnemyPanel', '', 'top-right', 16, 16, 300, 100),
  t('bEnemyName', 'bEnemyPanel', 'top-left', 12, 8, 'Шнырь', 18),
  t('bEnemyAc', 'bEnemyPanel', 'top-right', 12, 11, '', 13, { color: '#b9c4cc' }),
  Object.assign(bar('bEnemyHp', 'bEnemyPanel', 12, 36, 276, Object.assign({}, HP, { color: '#8a6a3a' })), { h: 16 }),
  t('bEnemyHpText', 'bEnemyPanel', 'top-center', 0, 37, 'HP 40 / 40', 11, { color: '#ffffff' }),
  // PT 2026-11-20 Стойкость: a bar of steel under the HP
  Object.assign(bar('bEnemyPost', 'bEnemyPanel', 12, 56, 276, Object.assign({}, POSTURE, { color: '#52606c' })), { h: 14 }),
  t('bEnemyPostText', 'bEnemyPanel', 'top-center', 0, 56, 'Стойкость 20 / 20', 11, { color: '#ffffff' }),
  t('bEnemyState', 'bEnemyPanel', 'top-left', 12, 76, '', 13, { color: GOLD }),
  t('bFoeHit', '', 'middle-center', 0, -96, '−12', 34, { color: '#f0dcb4', visible: 0 }),
  // 2026-12-02 what his body shows and whose blow is first: lines of the Chronicle now (BrawlScene.openWindow)
  // 2026-12-02 the log of exchanges (bottom right) and the Seal's line: in the Chronicle now (gameHud)
  // The choice: one container — the zones and «Размен» (inert during the reveal)
  p('bChoose', '', 'top-left', 0, 0, 0, 0, { stretch: 'both', fill: '', border: '', radius: 0, alpha: 1 }),
  t('bAHead', 'bChoose', 'middle-center', 250, ZY(0) - 40, 'БИТЬ — куда', 15, { color: '#f0dcb4' }),
  t('bDHead', 'bChoose', 'middle-center', -250, ZY(0) - 40, 'ЗАКРЫТЬ — что', 15, { color: '#f0dcb4' }),
  ...[0, 1, 2, 3].flatMap(k => zoneRow('A', k)),
  ...[0, 1, 2, 3].flatMap(k => zoneRow('D', k)),
  b('bCommit', 'bChoose', 'bottom-center', 0, 16, 280, 64, 'РАЗМЕН', { fontSize: 19, color: DARK, fill: GOLD, border: '#f0dcb4', radius: 8 }),
  // PT 2026-11-20: the enemy's Стойкость broke: the zones go, «Добить» stands in their place
  b('bFinish', '', 'bottom-center', 0, 16, 320, 72, 'ДОБИТЬ', { fontSize: 22, color: '#f0dcb4', fill: '#8e1a1f', border: '#f0dcb4', radius: 8, visible: 0 }),
  // The sortie (#56): step back out of the fight — this exchange without a blow, the enemy waits
  b('bRetreat', 'bChoose', 'middle-left', 16, 100, 270, 44, 'Отступить · Backspace', { fontSize: 14, visible: 0 }),
  Object.assign(bar('bTimer', 'bChoose', 0, 0, 280, { value: 1, color: GOLD, fill: '#3a2f28', border: '', radius: 3, alpha: 1, visible: 0 }), { anchor: 'bottom-center', x: 0, y: 84, h: 6 }),
  Object.assign(bar('bTimerRed', 'bChoose', 0, 0, 280, { value: 1, color: '#e2483f', fill: '#3a2f28', border: '', radius: 3, alpha: 1, visible: 0 }), { anchor: 'bottom-center', x: 0, y: 84, h: 6 }),
  // 2026-12-02 Hero (top-left): the numbers on the bars
  p('bHeroPanel', '', 'top-left', 16, 16, 300, 78),
  t('bHeroTitle', 'bHeroPanel', 'top-left', 12, 8, 'Ключник', 16),
  t('bHeroAc', 'bHeroPanel', 'top-right', 12, 10, '', 13, { color: '#b9c4cc' }),
  Object.assign(bar('bHeroHp', 'bHeroPanel', 12, 34, 276, Object.assign({}, HP, { color: '#8a6a3a' })), { h: 16 }),
  t('bHeroHpText', 'bHeroPanel', 'top-center', 0, 35, 'HP 100 / 100', 11, { color: '#ffffff' }),
  Object.assign(bar('bHeroPost', 'bHeroPanel', 12, 54, 276, Object.assign({}, POSTURE, { color: '#52606c' })), { h: 14 }),
  t('bHeroPostText', 'bHeroPanel', 'top-center', 0, 54, 'Стойкость 40 / 40', 11, { color: '#ffffff' }),
  t('bHeroHit', '', 'top-left', 330, 20, '−7', 30, { color: '#e2483f', visible: 0 }),
  t('bHeroHeal', '', 'top-left', 330, 54, '+15', 26, { color: '#8fbf6a', visible: 0 }),
  // The belt (#52): bandages and draughts, keys Q W E; gold — this exchange. 2026-12-02: centred right over the «Размен» button, above its timer bar
  ...[0, 1, 2].flatMap(k => [
    p('bBelt' + k + 'Sel', '', 'bottom-center', (k - 1) * 88, 94, 86, 44, { fill: GOLD, border: '#f0dcb4', radius: 7, alpha: 0.95, visible: 0 }),
    b('bBelt' + k, '', 'bottom-center', (k - 1) * 88, 96, 82, 40, '', { fontSize: 12, visible: 0 }),
  ]),
  t('bGymHint', '', 'top-left', 16, 110, 'ГИМ M19 · 1 Шнырь · 2 Гнилец · 3 Тень · 4 серия · R заново · I снаряжение · G следующий набор · Q W E пояс · Tab числа · O отладка', 11, { color: '#8a7c6a' }),
  // Result
  p('bResultDim', '', 'top-left', 0, 0, 0, 0, { stretch: 'both', fill: '#0c0a0b', border: '', radius: 0, alpha: 0.72, visible: 0 }),
  p('bResultPanel', 'bResultDim', 'middle-center', 0, 0, 560, 262, { alpha: 1 }),
  t('bResultTitle', 'bResultPanel', 'top-center', 0, 20, 'Победа', 28, { color: '#f0dcb4' }),
  t('bResultText', 'bResultPanel', 'top-center', 0, 72, '', 15, { color: '#d8c8a8' }),
  t('bResultText2', 'bResultPanel', 'top-center', 0, 98, '', 14, { color: '#bfae90' }),
  t('bResultSeal', 'bResultPanel', 'top-center', 0, 128, '', 14, { color: '#c9a07a' }),
  b('bResultA', 'bResultPanel', 'bottom-center', -130, 24, 240, 48, 'Ещё бой', { fontSize: 17, color: DARK, fill: GOLD, border: '#f0dcb4', radius: 8 }),
  b('bResultB', 'bResultPanel', 'bottom-center', 130, 24, 240, 48, 'Следующий враг'),
  // The inventory (I): the hands, the items, what the kit can do; a new kit starts the fight again
  // bInvDim is a clear container: the shade is its own child, so the panel stays opaque.
  p('bInvDim', '', 'top-left', 0, 0, 0, 0, { stretch: 'both', fill: '', border: '', radius: 0, alpha: 1, visible: 0 }),
  p('bInvShade', 'bInvDim', 'top-left', 0, 0, 0, 0, { stretch: 'both', fill: '#0c0a0b', border: '', radius: 0, alpha: 0.82 }),
  p('bInvPanel', 'bInvDim', 'middle-center', 0, 0, 980, 640, { alpha: 1 }),
  t('bInvTitle', 'bInvPanel', 'top-center', 0, 14, 'СНАРЯЖЕНИЕ', 22, { color: '#f0dcb4' }),
  t('bInvHint', 'bInvPanel', 'top-center', 0, 46, 'Выберите руку, потом вещь. Двуручное занимает обе руки. Новое снаряжение — бой заново. Числа — в редакторе предметов (items.bat).', 12, { color: '#8a7c6a' }),
  t('bInvHandsHead', 'bInvPanel', 'top-left', 24, 72, 'РУКИ', 11, { color: '#8a7c6a' }),
  ...handSlot('R', 24, 'ПРАВАЯ РУКА'),
  ...handSlot('L', 252, 'ЛЕВАЯ РУКА'),
  t('bInvItemsHead', 'bInvPanel', 'top-left', 24, 166, 'ВЕЩИ', 11, { color: '#8a7c6a' }),
  ...Array.from({ length: INV_TILES }, (_, k) => k).flatMap(itemTile),
  t('bInvDesc', 'bInvPanel', 'top-left', 500, 430, '', 12, { color: '#bfae90' }),
  t('bInvKitHead', 'bInvPanel', 'top-left', 500, 72, 'ЧТО МОЖНО С ЭТИМ В РУКАХ · стойку выбирают отмеченные зоны', 11, { color: '#8a7c6a' }),
  t('bInvKitName', 'bInvPanel', 'top-left', 500, 90, 'Меч', 22, { color: '#f0dcb4' }),
  t('bInvKitTrait', 'bInvPanel', 'top-left', 500, 122, '', 13, { color: '#bfae90' }),
  ...[0, 1, 2, 3].map(k => t('bInvSt' + k, 'bInvPanel', 'top-left', 500, 170 + k * 60, '', 14, { color: '#e6d5b8' })),
  b('bInvDone', 'bInvPanel', 'bottom-center', 0, 22, 280, 52, 'Готово · I', { fontSize: 17, color: DARK, fill: GOLD, border: '#f0dcb4', radius: 8 }),
];


// The hero window (M20, #60) and the quest journal (M21): one window, two tabs. Hero — the hands
// (two tall slots), the armour by place (2026-11-25: four slots), the belt (3 slots, Q/W/E in a fight), the kit's combos (a name, under it a chip
// per action: blows — the striking weapon, warm frame; guards — the shield or the weapon, cold
// frame; hover — what it does), the bag 8×5 (cells 54 px; items are copies of heroItem on their
// footprint, the place under a held item — heroFitOk / heroFitBad). The tooltip and the held item are
// copies of their templates moved with the cursor. heroBlock catches clicks behind the window.
const SLOT = { fill: '#1a1512', border: '#6b5434', radius: 6, fontSize: 12 };
const handSlot2 = (id, x, cap) => [
  b(id, 'hwPageHero', 'top-left', x, 84, 146, 164, '', SLOT),
  img(id + 'Img', id, 'top-left', 14, 24, 0, 0, { stretch: 'both' }),
  t(id + 'Cap', id, 'top-left', 8, 6, cap, 11, { color: '#8a7c6a' }),
  t(id + 'Name', id, 'bottom-center', 0, 6, '', 12, { color: '#e6d5b8' }),
];
// the armour's places (2026-11-25): what each adds to its armor class in the corner
const armorSlot = ([id, cap], k) => [
  b('hwArm' + id, 'hwPageHero', 'top-left', 24 + k * 76, 278, 72, 88, '', SLOT),
  img('hwArm' + id + 'Img', 'hwArm' + id, 'top-left', 8, 20, 0, 0, { stretch: 'both' }),
  t('hwArm' + id + 'Cap', 'hwArm' + id, 'top-left', 6, 4, cap, 11, { color: '#8a7c6a' }),
  t('hwArm' + id + 'Ac', 'hwArm' + id, 'bottom-right', 5, 3, '', 13, { color: GOLD }),
];
const beltSlot = (k) => [
  b('hwBelt' + k, 'hwPageHero', 'top-left', 24 + k * 102, 396, 96, 74, '', SLOT),
  img('hwBelt' + k + 'Img', 'hwBelt' + k, 'top-left', 12, 8, 0, 0, { stretch: 'both' }),
  t('hwBelt' + k + 'Key', 'hwBelt' + k, 'top-left', 6, 4, 'QWE'[k], 12, { color: GOLD }),
];
const comboRow = (k) => [
  b('hwCombo' + k, 'hwPageHero', 'top-left', 348, 112 + k * 112, 364, 102, '', { fill: '#1a1512', border: '#4e3e2a', radius: 6, visible: 0 }),
  t('hwCombo' + k + 'Name', 'hwCombo' + k, 'top-left', 12, 8, '', 15, { color: '#f0dcb4' }),
  t('hwCombo' + k + 'Zones', 'hwCombo' + k, 'top-right', 12, 10, '', 11, { color: '#8a7c6a' }),
];
const questRow = (k) => [
  p('hwQ' + k + 'On', 'hwPageQuests', 'top-left', 22, 64 + k * 58, 364, 54, { fill: '', border: GOLD, radius: 8, visible: 0 }),
  b('hwQ' + k, 'hwPageQuests', 'top-left', 24, 66 + k * 58, 360, 50, '', { fill: '#1a1512', border: '#4e3e2a', radius: 6, fontSize: 14, visible: 0 }),
];
// The diary (PT 2026-11-20): sub-tabs, enemies, thoughts and finds; a list of 14 rows on the left
// (thoughts and finds page by 14), the chosen entry on the right.
const diaryRow = (k) => [
  p('hwD' + k + 'On', 'hwPageDiary', 'top-left', 22, 104 + k * 30, 364, 30, { fill: '', border: GOLD, radius: 6, visible: 0 }),
  b('hwD' + k, 'hwPageDiary', 'top-left', 24, 106 + k * 30, 360, 26, '', { fill: '#1a1512', border: '#4e3e2a', radius: 5, fontSize: 13, visible: 0 }),
];
// 2026-11-25 the name of what is under the cursor in the world, next to it
const worldTip = [
  p('wTip', '', 'top-left', 0, 0, 160, 30, { fill: '#1a1512', border: '#6b5434', radius: 5, alpha: 0.9, visible: 0 }),
  t('wTipName', 'wTip', 'top-left', 10, 6, '', 13, { color: '#e6d5b8' }),
  t('wTipSub', 'wTip', 'top-left', 10, 24, '', 11, { color: '#8a7c6a' }),
  // 2026-11-28 (list 45) a long action's ring under the cursor: a lock, a blow at a crack, a body searched
  { id: 'actRing', kind: 'ring', anchor: 'top-left', parent: '', x: 0, y: 0, w: 60, h: 60, value: 0, color: '#f0c35e', fill: '#5a4a38', border: '', radius: 8, alpha: 0.95, visible: 0 },
];
const heroWin = [
  p('hwDim', '', 'top-left', 0, 0, 0, 0, { stretch: 'both', fill: '', border: '', radius: 0, alpha: 1, visible: 0 }),
  p('hwShade', 'hwDim', 'top-left', 0, 0, 0, 0, { stretch: 'both', fill: '#0c0a0b', border: '', radius: 0, alpha: 0.78 }),
  b('hwBlock', 'hwDim', 'top-left', 0, 0, 0, 0, '', { stretch: 'both', fill: '', border: '', radius: 0 }),
  p('hwPanel', 'hwDim', 'middle-center', 0, 0, 1200, 600, { alpha: 1 }),
  p('hwTabHeroOn', 'hwPanel', 'top-left', 18, 12, 184, 42, { fill: '#3a2c1c', border: GOLD, radius: 8 }),
  p('hwTabQuestsOn', 'hwPanel', 'top-left', 208, 12, 184, 42, { fill: '#3a2c1c', border: GOLD, radius: 8, visible: 0 }),
  b('hwTabHero', 'hwPanel', 'top-left', 20, 14, 180, 38, 'ГЕРОЙ · I', { fontSize: 15, fill: '', border: '' }),
  b('hwTabQuests', 'hwPanel', 'top-left', 210, 14, 180, 38, 'ЖУРНАЛ · J', { fontSize: 15, fill: '', border: '' }),
  p('hwTabDiaryOn', 'hwPanel', 'top-left', 398, 12, 184, 42, { fill: '#3a2c1c', border: GOLD, radius: 8, visible: 0 }),
  b('hwTabDiary', 'hwPanel', 'top-left', 400, 14, 180, 38, 'ДНЕВНИК (N)', { fontSize: 15, fill: '', border: '' }),
  b('hwClose', 'hwPanel', 'top-right', 16, 14, 150, 38, 'Закрыть · Esc', { fontSize: 14 }),
  t('hwSeal', 'hwPanel', 'bottom-right', 24, 16, '', 13, { color: '#c9a07a' }),
  // Hero page
  p('hwPageHero', 'hwPanel', 'top-left', 0, 0, 0, 0, { stretch: 'both', fill: '', border: '', radius: 0, alpha: 1 }),
  t('hwHandsHead', 'hwPageHero', 'top-left', 24, 64, 'РУКИ', 11, { color: '#8a7c6a' }),
  ...handSlot2('hwHandR', 24, 'Правая'),
  ...handSlot2('hwHandL', 178, 'Левая'),
  t('hwArmHead0', 'hwPageHero', 'top-left', 24, 258, 'БРОНЯ: КД растёт только на своём месте', 11, { color: '#8a7c6a' }),
  ...[['Head', 'Голова'], ['Body', 'Корпус'], ['Arms', 'Руки'], ['Legs', 'Ноги']].flatMap(armorSlot),
  t('hwBeltHead', 'hwPageHero', 'top-left', 24, 376, 'ПОЯС · в бою Q W E', 11, { color: '#8a7c6a' }),
  ...[0, 1, 2].flatMap(beltSlot),
  t('hwStats', 'hwPageHero', 'top-left', 24, 482, '', 13, { color: '#bfae90' }),
  t('hwCombosHead', 'hwPageHero', 'top-left', 348, 64, 'СОЧЕТАНИЯ · наведите — что делает', 11, { color: '#8a7c6a' }),
  t('hwKitName', 'hwPageHero', 'top-left', 348, 80, '', 18, { color: GOLD }),
  ...[0, 1, 2, 3].flatMap(comboRow),
  img('hwChipAtk', 'hwPageHero', 'top-left', 12, 38, 54, 54, { fill: '#2a1d14', border: '#c98a45', radius: 6, visible: 0 }),
  img('hwChipBlk', 'hwPageHero', 'top-left', 12, 38, 54, 54, { fill: '#141a20', border: '#6f8fa6', radius: 6, visible: 0 }),
  // A container open (#61): its grid takes the combos' column — a copy of hwBoxGrid sized to it
  t('hwBoxHead', 'hwPageHero', 'top-left', 348, 64, 'ОТКРЫТО', 11, { color: '#8a7c6a', visible: 0 }),
  t('hwBoxName', 'hwPageHero', 'top-left', 348, 80, '', 18, { color: GOLD, visible: 0 }),
  // the stash's tabs: three, the fourth once Ждан has cleared his niche (2026-11-26, list 42)
  ...[0, 1, 2, 3].flatMap(k => [
    p('hwStashTab' + k + 'On', 'hwPageHero', 'top-left', 514 + k * 48, 68, 46, 36, { fill: '#3a2c1c', border: GOLD, radius: 7, visible: 0 }),
    b('hwStashTab' + k, 'hwPageHero', 'top-left', 516 + k * 48, 70, 42, 32, ['I', 'II', 'III', 'IV'][k], { fontSize: 14, visible: 0 }),
  ]),
  b('hwTakeAll', 'hwPageHero', 'top-left', 552, 70, 160, 32, 'Взять всё · F', { fontSize: 14, color: DARK, fill: GOLD, border: '#f0dcb4', radius: 6, visible: 0 }),
  b('hwSortBox', 'hwPageHero', 'top-left', 552, 488, 120, 24, 'Упорядочить', { fontSize: 12, visible: 0 }),
  p('hwBoxGrid', 'hwPageHero', 'top-left', 348, 108, 324, 216, { fill: '#15110e', border: '#8a6a3a', radius: 2, visible: 0 }),
  t('hwBoxNote', 'hwPageHero', 'top-left', 348, 512, 'Двойной клик или Shift+ЛКМ: на другую сторону. Ctrl+Shift: все такие\nПКМ по вещи здесь: забрать. F: взять всё. Esc: закрыть', 11, { color: '#8a7c6a', visible: 0 }),
  t('hwBagHead', 'hwPageHero', 'top-left', 736, 64, 'МЕШОК', 11, { color: '#8a7c6a' }),
  b('hwSortBag', 'hwPageHero', 'top-left', 1048, 70, 120, 30, 'Упорядочить', { fontSize: 13 }),
  t('hwBagInfo', 'hwPageHero', 'top-left', 736, 80, '', 15, { color: '#e6d5b8' }),
  p('hwGrid', 'hwPageHero', 'top-left', 736, 108, 432, 270, { fill: '#15110e', border: '#6b5434', radius: 2 }),
  b('hwCell', 'hwGrid', 'top-left', 0, 0, 54, 54, '', { fill: '', border: '#2c241c', radius: 0, visible: 0 }),
  p('hwFitOk', 'hwGrid', 'top-left', 0, 0, 54, 54, { fill: '#3a5a2a', border: '#8fd06a', radius: 4, alpha: 0.5, visible: 0 }),
  p('hwFitBad', 'hwGrid', 'top-left', 0, 0, 54, 54, { fill: '#5a2a22', border: '#e0604a', radius: 4, alpha: 0.5, visible: 0 }),
  b('hwItem', 'hwGrid', 'top-left', 2, 2, 50, 50, '', { fill: '#2a2119', border: '#8a6a3a', radius: 5, visible: 0 }),
  img('hwItemImg', 'hwItem', 'top-left', 3, 3, 0, 0, { stretch: 'both' }),
  t('hwItemCount', 'hwItem', 'bottom-right', 4, 2, '', 12, { color: '#f0dcb4' }),
  p('hwSlotOk', 'hwPageHero', 'top-left', 0, 0, 10, 10, { fill: '', border: '#8fd06a', radius: 6, visible: 0 }),
  p('hwSlotBad', 'hwPageHero', 'top-left', 0, 0, 10, 10, { fill: '', border: '#e0604a', radius: 6, visible: 0 }),
  t('hwBagNote', 'hwPageHero', 'top-left', 736, 386, 'ЛКМ: взять и положить, или перетащить. R: повернуть. Esc: вернуть\nПКМ: надеть или применить. T: разложить по видам\nДвойной клик или Shift+ЛКМ: надеть, на пояс, в мешок', 11, { color: '#8a7c6a' }),
  // Quests page
  p('hwPageQuests', 'hwPanel', 'top-left', 0, 0, 0, 0, { stretch: 'both', fill: '', border: '', radius: 0, alpha: 1, visible: 0 }),
  // eight rows a page, the rest by pages (2026-11-26: the chains and the Seal's order made the list longer)
  ...[0, 1, 2, 3, 4, 5, 6, 7].flatMap(questRow),
  b('hwQPrev', 'hwPageQuests', 'top-left', 24, 532, 176, 30, 'Назад', { fontSize: 13, visible: 0 }),
  b('hwQNext', 'hwPageQuests', 'top-left', 208, 532, 176, 30, 'Дальше', { fontSize: 13, visible: 0 }),
  t('hwQTitle', 'hwPageQuests', 'top-left', 412, 66, '', 24, { color: GOLD }),
  t('hwQGiver', 'hwPageQuests', 'top-left', 412, 102, '', 12, { color: '#8a7c6a' }),
  t('hwQText', 'hwPageQuests', 'top-left', 412, 130, '', 14, { color: '#d8c8a8' }),
  t('hwQStepsHead', 'hwPageQuests', 'top-left', 412, 220, 'ШАГИ', 11, { color: '#8a7c6a' }),
  t('hwQSteps', 'hwPageQuests', 'top-left', 412, 240, '', 15, { color: '#e6d5b8' }),
  t('hwQReward', 'hwPageQuests', 'top-left', 412, 372, '', 14, { color: GOLD }),
  b('hwQTrack', 'hwPageQuests', 'top-left', 412, 410, 260, 40, 'Следить на вылазке', { fontSize: 14 }),
  // Diary page
  p('hwPageDiary', 'hwPanel', 'top-left', 0, 0, 0, 0, { stretch: 'both', fill: '', border: '', radius: 0, alpha: 1, visible: 0 }),
  // three parts: the enemies, the thoughts, the finds (2026-11-26, list 44)
  p('hwDiaryFoesOn', 'hwPageDiary', 'top-left', 22, 62, 118, 36, { fill: '#3a2c1c', border: GOLD, radius: 7 }),
  b('hwDiaryFoes', 'hwPageDiary', 'top-left', 24, 64, 114, 32, 'ВРАГИ', { fontSize: 13, fill: '', border: '' }),
  p('hwDiaryThoughtsOn', 'hwPageDiary', 'top-left', 145, 62, 118, 36, { fill: '#3a2c1c', border: GOLD, radius: 7, visible: 0 }),
  b('hwDiaryThoughts', 'hwPageDiary', 'top-left', 147, 64, 114, 32, 'МЫСЛИ', { fontSize: 13, fill: '', border: '' }),
  p('hwDiaryFindsOn', 'hwPageDiary', 'top-left', 268, 62, 118, 36, { fill: '#3a2c1c', border: GOLD, radius: 7, visible: 0 }),
  b('hwDiaryFinds', 'hwPageDiary', 'top-left', 270, 64, 114, 32, 'НАХОДКИ', { fontSize: 13, fill: '', border: '' }),
  ...Array.from({ length: 14 }, (_, k) => k).flatMap(diaryRow),
  b('hwDPrev', 'hwPageDiary', 'top-left', 24, 532, 176, 30, 'Позже', { fontSize: 13, visible: 0 }),
  b('hwDNext', 'hwPageDiary', 'top-left', 208, 532, 176, 30, 'Раньше', { fontSize: 13, visible: 0 }),
  t('hwDEmpty', 'hwPageDiary', 'top-left', 24, 110, '', 13, { color: '#8a7c6a', visible: 0 }),
  t('hwDTitle', 'hwPageDiary', 'top-left', 412, 66, '', 24, { color: GOLD }),
  t('hwDSub', 'hwPageDiary', 'top-left', 412, 102, '', 12, { color: '#8a7c6a' }),
  t('hwDText', 'hwPageDiary', 'top-left', 412, 130, '', 14, { color: '#d8c8a8' }),
  // Over everything in the window: the held item and the tooltip (templates; copies follow the cursor)
  p('hwHeld', 'hwDim', 'top-left', 0, 0, 54, 54, { fill: '#2a2119', border: GOLD, radius: 5, alpha: 0.92, visible: 0 }),
  img('hwHeldImg', 'hwHeld', 'top-left', 3, 3, 0, 0, { stretch: 'both' }),
  p('hwTip', 'hwDim', 'top-left', 0, 0, 340, 120, { fill: '#1a1512', border: '#a8803f', radius: 6, alpha: 0.97, visible: 0 }),
  t('hwTipName', 'hwTip', 'top-left', 12, 8, '', 16, { color: GOLD }),
  t('hwTipBody', 'hwTip', 'top-left', 12, 34, '', 12, { color: '#d8c8a8' }),
  // 2026-11-28 a thing's menu on a right click (templates: the panel and one row; copies at the cursor)
  p('hwMenu', 'hwDim', 'top-left', 0, 0, 200, 40, { fill: '#1a1512', border: GOLD, radius: 6, alpha: 0.98, visible: 0 }),
  b('hwMenuBtn', 'hwMenu', 'top-left', 4, 4, 192, 28, '', { fontSize: 14, color: '#f0dcb4', fill: '#2a2119', border: '#5a4430', radius: 4, visible: 0 }),
];

// Every scene shows its own container: the fight — fightHud, the old duel (still in the sortie
// until M18 is embedded) — duelHud, walking — exploreHud (+ sortieHud in the game), the town —
// hubHud; gameHud holds the reports over all of them.
// 2026-12-02 the Chronicle (Chronicle.js): one log of every message, bottom right in Кромка, a sortie and a
// fight, first in gameHud (a talk, the hero window, the reports lie over it). Two frames alike: chrS, the
// usual one, and chrB, tall (C); each with its tabs, its list (the lines are run-time copies of the
// chrRow_* templates: a dim and a bright colour per type, the bright one for the last batch), the
// wheel's catcher and «Новое: N». chrSet: the switches of the sources (copies of chrSetOpt / chrSetOptOn).
const CHR_TABS = ['Всё', 'Место', 'Дела', 'Броски', 'Бой', 'Мир'];
const CHR_COLORS = { place: ['#a8916a', '#e8c987'], deed: ['#a89a84', '#f0dcb4'], roll: ['#7d93a6', '#b3cde0'], fight: ['#a8695a', '#ec8f72'], world: ['#83927a', '#bdd0a8'] };
// 2026-12-02 no title, no border, a see-through fill (in the colour: alpha would fade the text too); the tabs where the
// title was, the handle at the corner. The settings and the size are two icons OUTSIDE it, above its top right corner
// (chrGear, chrSize: a frame clips its children): Chronicle.js sets their y by the frame's height.
const chronFrame = (P, h, w) => [
  p(P, '', 'bottom-right', 16, 16, w, h, { fill: '#241f1c99', border: '', alpha: 1, visible: 0 }),
  // the handle: drag it to widen or narrow, heighten or lower the frame (Chronicle.js; not less than CHRONICLE_MIN_W wide)
  b(P + 'Grip', P, 'top-left', 4, 6, 18, 18, '', { fill: '#4e3e2a', border: '#a8803f', radius: 4 }),
  ...CHR_TABS.flatMap((name, k) => [
    p(P + 'TabOn' + k, P, 'top-left', 30 + k * Math.floor((w - 36) / 6), 4, Math.floor((w - 36) / 6) - 2, 24, { fill: '#3a2c1c', border: '#e0a35a', radius: 6, visible: 0 }),
    b(P + 'Tab' + k, P, 'top-left', 32 + k * Math.floor((w - 36) / 6), 6, Math.floor((w - 36) / 6) - 6, 20, name, { fontSize: 12, fill: '', border: '' }),
  ]),
  p(P + 'List', P, 'top-left', 6, 34, w - 12, h - 40, { fill: '', border: '', radius: 0, alpha: 1 }),
  b(P + 'Wheel', P + 'List', 'top-left', 0, 0, 0, 0, '', { stretch: 'both', fill: '', border: '', radius: 0 }),
  b(P + 'New', P + 'List', 'bottom-right', 8, 4, 110, 22, 'Новое: 0', { fontSize: 12, color: '#1a1310', fill: '#e0a35a', border: '#f0dcb4', radius: 6, visible: 0 }),
];
const chronIcon = (id, x, src) => [
  b(id, '', 'bottom-right', x, 256, 26, 26, '', { fill: '#241f1c99', border: '', radius: 6, visible: 0 }),
  img(id + 'Img', '', 'bottom-right', x + 3, 259, 20, 20, { src, visible: 0 }),
];
const chron = [
  ...chronFrame('chrS', 236, 460),
  ...Object.entries(CHR_COLORS).flatMap(([type, [dim, bright]]) => [
    t('chrRow_' + type, 'chrSList', 'top-left', 8, 2, '', 11, { color: dim, visible: 0 }),
    t('chrRowB_' + type, 'chrSList', 'top-left', 8, 2, '', 11, { color: bright, visible: 0 }),
  ]),
  t('chrRow_sep', 'chrSList', 'top-center', 0, 2, '', 11, { color: '#8a7c6a', visible: 0 }),
  // the big one stops under the minimap of a 1280x720 screen (its 16 + 190 + a gap)
  ...chronFrame('chrB', 488, 520),
  ...chronIcon('chrGear', 48, 'assets/ui/chron-gear.svg'),
  ...chronIcon('chrSize', 16, 'assets/ui/chron-expand.svg'),
  img('chrSizeImg2', '', 'bottom-right', 19, 259, 20, 20, { src: 'assets/ui/chron-collapse.svg', visible: 0 }),
  p('chrSet', '', 'bottom-right', 16, 16, 520, 440, { alpha: 1, visible: 0 }),
  t('chrSetTitle', 'chrSet', 'top-left', 16, 12, 'НАСТРОЙКИ ХРОНИКИ', 14, { color: '#c9a07a' }),
  t('chrSetHint', 'chrSet', 'top-left', 16, 36, 'Что писать в Хронику. Выключенное не пишется совсем.', 12, { color: '#8a7c6a' }),
  p('chrSetOptOn', 'chrSet', 'top-left', 14, 62, 244, 30, { fill: '#3a2c1c', border: '#e0a35a', radius: 6, visible: 0 }),
  b('chrSetOpt', 'chrSet', 'top-left', 16, 64, 240, 26, '', { fontSize: 12, fill: '#1a1512', border: '#4e3e2a', radius: 5, visible: 0 }),
  b('chrSetDone', 'chrSet', 'bottom-center', 0, 14, 220, 38, 'Готово (C)', { fontSize: 14 }),
];
const scene = (id, visible) => p(id, '', 'top-left', 0, 0, 0, 0, { stretch: 'both', fill: '', border: '', radius: 0, alpha: 1, visible });
const inScene = (list, id) => list.map(e => (e.parent ? e : Object.assign({}, e, { parent: id })));
const elements = [scene('fightHud', 0), ...inScene(fight, 'fightHud'), scene('brawlHud', 0), ...inScene(brawl, 'brawlHud'),scene('duelHud', 0), ...inScene(duel, 'duelHud'), scene('exploreHud', 0), ...inScene(explore, 'exploreHud'),
  scene('sortieHud', 0), ...inScene(sortie, 'sortieHud'), scene('hubHud', 0), ...inScene(hub, 'hubHud'),
  scene('gameHud', 1), ...inScene(chron, 'gameHud'), ...inScene(prol, 'gameHud'), ...inScene(talk, 'gameHud'), ...inScene(worldTip, 'gameHud'), ...inScene(heroWin, 'gameHud'), ...inScene(report, 'gameHud'), ...inScene(menu, 'gameHud'), ...inScene(dev, 'gameHud')];

const r = await saveUI(ROOT, elements);
if (!r.ok) {
  console.error('UILayout not written:', r.code, r.error, 'index', r.index, 'field', r.field, JSON.stringify(elements[r.index]));
  process.exit(1);
}
console.log(`UILayout.js: ${r.count} elements` + (r.backup ? `, backup ${r.backup}` : ''));
