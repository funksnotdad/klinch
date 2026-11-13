// art/ui/make-duel-layout.mjs — writes js/UILayout.js with the duel HUD (M01–M02 gym) through the
// editor's own saveUI, so the file is exactly what the UI tab writes. Run once:
//   node art/ui/make-duel-layout.mjs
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
const bar = (id, parent, x, y, w, style) =>
  Object.assign({ id, kind: 'bar', anchor: 'top-left', parent, x, y, w, h: 12 }, style);

const elements = [
  // Enemy (top-left)
  p('enemyPanel', '', 'top-left', 16, 16, 300, 86),
  t('enemyName', 'enemyPanel', 'top-left', 12, 8, 'Гоблин-налётчик', 18),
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

const r = await saveUI(ROOT, elements);
if (!r.ok) {
  console.error('UILayout not written:', r.code, r.error, 'index', r.index, 'field', r.field);
  process.exit(1);
}
console.log(`UILayout.js: ${r.count} elements` + (r.backup ? `, backup ${r.backup}` : ''));
