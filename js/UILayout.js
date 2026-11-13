// UILayout.js — the game's UI layout: every HUD element, placed and styled in the editor (UI tab).
// The editor rewrites the whole file (POST /api/save-ui) — keep the format. Drawn by js/UI.js;
// game code takes an element by id: UI.get('score').setText('10') — and never positions HUD itself.
//   kind — 'text' | 'panel' | 'bar' | 'button'; anchor — one of 9 screen points ('top-left' …
//   'bottom-right'): x, y go from it to the same point of the element (inward from an edge,
//   signed from the center); w, h — px; numbers are px of a screen UI_REF_HEIGHT tall;
//   parent (optional) — id of the element this one sits in: anchor, x, y then count from the
//   parent's box, the parent clips it and hides it together with itself;
//   stretch (optional) — 'h' | 'v' | 'both': fills the container on that axis, x (y) — the inset
//   from both edges, w (h) is ignored;
//   colors — '#rrggbb', '' — none; visible: 0 — hidden until the game calls show().
//   Records go in drawing order: later — on top.
const UI_LAYOUT = [
    { id: 'enemyPanel', kind: 'panel', anchor: 'top-left', x: 16, y: 16, w: 300, h: 86, fill: '#241f1c', border: '#a8803f', radius: 6, alpha: 0.88, visible: 1 },
    { id: 'enemyName', kind: 'text', anchor: 'top-left', parent: 'enemyPanel', x: 12, y: 8, text: "Гоблин-налётчик", fontSize: 18, color: '#e6d5b8', shadow: '#0c0a0b', alpha: 1, visible: 1 },
    { id: 'enemyHp', kind: 'bar', anchor: 'top-left', parent: 'enemyPanel', x: 12, y: 38, w: 190, h: 12, value: 1, color: '#c9ae84', fill: '#3a2f28', border: '', radius: 3, alpha: 1, visible: 1 },
    { id: 'enemyHpText', kind: 'text', anchor: 'top-left', parent: 'enemyPanel', x: 210, y: 35, text: "HP 60 / 60", fontSize: 12, color: '#c9b89a', shadow: '#0c0a0b', alpha: 1, visible: 1 },
    { id: 'enemyPosture', kind: 'bar', anchor: 'top-left', parent: 'enemyPanel', x: 12, y: 60, w: 190, h: 12, value: 1, color: '#8a9aa6', fill: '#2b3038', border: '', radius: 3, alpha: 1, visible: 1 },
    { id: 'enemyPostureText', kind: 'text', anchor: 'top-left', parent: 'enemyPanel', x: 210, y: 57, text: "Ст. 40 / 40", fontSize: 12, color: '#aab6c0', shadow: '#0c0a0b', alpha: 1, visible: 1 },
    { id: 'posePanel', kind: 'panel', anchor: 'top-center', x: 0, y: 16, w: 460, h: 72, fill: '#241f1c', border: '#a8803f', radius: 6, alpha: 0.88, visible: 1 },
    { id: 'poseName', kind: 'text', anchor: 'top-center', parent: 'posePanel', x: 0, y: 8, text: "«Оружие над головой»", fontSize: 22, color: '#f0dcb4', shadow: '#0c0a0b', alpha: 1, visible: 1 },
    { id: 'poseHint', kind: 'text', anchor: 'top-center', parent: 'posePanel', x: 0, y: 44, text: "Две атаки — 50 / 50", fontSize: 14, color: '#bfae90', shadow: '#0c0a0b', alpha: 1, visible: 1 },
    { id: 'gymHint', kind: 'text', anchor: 'top-center', x: 0, y: 96, text: "ГИМ M01 · W/A/D блок · S уклон · F толчок · I присмотреться · Пробел — Клинч! · R заново · 1 гоблин · 2 Гнилец · G серия · H тени · Tab настройки · O оверлей", fontSize: 11, color: '#8a7c6a', shadow: '#0c0a0b', alpha: 1, visible: 1 },
    { id: 'logPanel', kind: 'panel', anchor: 'top-right', x: 16, y: 16, w: 380, h: 86, fill: '#241f1c', border: '#a8803f', radius: 6, alpha: 0.75, visible: 1 },
    { id: 'log1', kind: 'text', anchor: 'top-left', parent: 'logPanel', x: 10, y: 8, text: "", fontSize: 12, color: '#bfae90', shadow: '#0c0a0b', alpha: 1, visible: 1 },
    { id: 'log2', kind: 'text', anchor: 'top-left', parent: 'logPanel', x: 10, y: 34, text: "", fontSize: 12, color: '#bfae90', shadow: '#0c0a0b', alpha: 1, visible: 1 },
    { id: 'log3', kind: 'text', anchor: 'top-left', parent: 'logPanel', x: 10, y: 60, text: "", fontSize: 12, color: '#e6d5b8', shadow: '#0c0a0b', alpha: 1, visible: 1 },
    { id: 'choicePanel', kind: 'panel', anchor: 'top-left', x: 0, y: 0, w: 0, h: 0, stretch: 'both', fill: '', border: '', radius: 0, alpha: 1, visible: 1 },
    { id: 'cardA', kind: 'panel', anchor: 'middle-left', parent: 'choicePanel', x: 24, y: -30, w: 300, h: 100, fill: '#241f1c', border: '#e0c9a0', radius: 6, alpha: 0.92, visible: 1 },
    { id: 'cardAName', kind: 'text', anchor: 'top-left', parent: 'cardA', x: 12, y: 8, text: "Рубящий Верх", fontSize: 18, color: '#f0dcb4', shadow: '#0c0a0b', alpha: 1, visible: 1 },
    { id: 'cardAChance', kind: 'text', anchor: 'top-right', parent: 'cardA', x: 12, y: 8, text: "50%", fontSize: 18, color: '#e0a35a', shadow: '#0c0a0b', alpha: 1, visible: 1 },
    { id: 'cardAOutcome', kind: 'text', anchor: 'top-left', parent: 'cardA', x: 12, y: 42, text: "Выберите ответ", fontSize: 14, color: '#d8c8a8', shadow: '#0c0a0b', alpha: 1, visible: 1 },
    { id: 'cardALine', kind: 'text', anchor: 'bottom-left', parent: 'cardA', x: 12, y: 8, text: "—— сплошная тень", fontSize: 11, color: '#a2897c', shadow: '#0c0a0b', alpha: 1, visible: 1 },
    { id: 'cardB', kind: 'panel', anchor: 'middle-right', parent: 'choicePanel', x: 24, y: -30, w: 300, h: 100, fill: '#241f1c', border: '#7d6e58', radius: 6, alpha: 0.92, visible: 1 },
    { id: 'cardBName', kind: 'text', anchor: 'top-left', parent: 'cardB', x: 12, y: 8, text: "Обманка", fontSize: 18, color: '#f0dcb4', shadow: '#0c0a0b', alpha: 1, visible: 1 },
    { id: 'cardBChance', kind: 'text', anchor: 'top-right', parent: 'cardB', x: 12, y: 8, text: "50%", fontSize: 18, color: '#e0a35a', shadow: '#0c0a0b', alpha: 1, visible: 1 },
    { id: 'cardBOutcome', kind: 'text', anchor: 'top-left', parent: 'cardB', x: 12, y: 42, text: "Выберите ответ", fontSize: 14, color: '#d8c8a8', shadow: '#0c0a0b', alpha: 1, visible: 1 },
    { id: 'cardBLine', kind: 'text', anchor: 'bottom-left', parent: 'cardB', x: 12, y: 8, text: "- - - пунктирная тень", fontSize: 11, color: '#a2897c', shadow: '#0c0a0b', alpha: 1, visible: 1 },
    { id: 'actStrike', kind: 'button', anchor: 'bottom-center', parent: 'choicePanel', x: -120, y: 110, w: 220, h: 40, text: "● Удар", fontSize: 15, color: '#f0dcb4', fill: '#2c2420', border: '#a8803f', radius: 6, alpha: 0.95, visible: 1 },
    { id: 'actInspect', kind: 'button', anchor: 'bottom-center', parent: 'choicePanel', x: 120, y: 110, w: 220, h: 40, text: "Присмотреться: без удара", fontSize: 15, color: '#f0dcb4', fill: '#2c2420', border: '#a8803f', radius: 6, alpha: 0.95, visible: 1 },
    { id: 'resBlockLeft', kind: 'button', anchor: 'bottom-center', parent: 'choicePanel', x: -280, y: 52, w: 130, h: 48, text: "Блок ←", fontSize: 15, color: '#f0dcb4', fill: '#2c2420', border: '#a8803f', radius: 6, alpha: 0.95, visible: 1 },
    { id: 'resBlockTop', kind: 'button', anchor: 'bottom-center', parent: 'choicePanel', x: -140, y: 52, w: 130, h: 48, text: "Блок ↑", fontSize: 15, color: '#f0dcb4', fill: '#2c2420', border: '#a8803f', radius: 6, alpha: 0.95, visible: 1 },
    { id: 'resBlockRight', kind: 'button', anchor: 'bottom-center', parent: 'choicePanel', x: 0, y: 52, w: 130, h: 48, text: "Блок →", fontSize: 15, color: '#f0dcb4', fill: '#2c2420', border: '#a8803f', radius: 6, alpha: 0.95, visible: 1 },
    { id: 'resDodge', kind: 'button', anchor: 'bottom-center', parent: 'choicePanel', x: 140, y: 52, w: 130, h: 48, text: "Уклон · 3", fontSize: 15, color: '#f0dcb4', fill: '#2c2420', border: '#a8803f', radius: 6, alpha: 0.95, visible: 1 },
    { id: 'resShove', kind: 'button', anchor: 'bottom-center', parent: 'choicePanel', x: 280, y: 52, w: 130, h: 48, text: "Толчок · −10", fontSize: 15, color: '#f0dcb4', fill: '#2c2420', border: '#a8803f', radius: 6, alpha: 0.95, visible: 1 },
    { id: 'clinch', kind: 'button', anchor: 'bottom-right', parent: 'choicePanel', x: 24, y: 40, w: 200, h: 72, text: "Клинч!", fontSize: 28, color: '#1a1310', fill: '#e0a35a', border: '#f0dcb4', radius: 8, alpha: 0.95, visible: 1 },
    { id: 'oppPanel', kind: 'panel', anchor: 'bottom-center', x: 0, y: 0, w: 0, h: 160, stretch: 'h', fill: '', border: '', radius: 6, alpha: 1, visible: 0 },
    { id: 'oppHint', kind: 'text', anchor: 'bottom-center', parent: 'oppPanel', x: 0, y: 120, text: "Враг сбит с равновесия — атаки не будет", fontSize: 16, color: '#f0dcb4', shadow: '#0c0a0b', alpha: 1, visible: 1 },
    { id: 'finisher', kind: 'button', anchor: 'bottom-center', parent: 'oppPanel', x: 0, y: 52, w: 320, h: 56, text: "Добивание · 30 HP", fontSize: 20, color: '#1a1310', fill: '#e0a35a', border: '#f0dcb4', radius: 8, alpha: 0.95, visible: 1 },
    { id: 'heroPanel', kind: 'panel', anchor: 'bottom-left', x: 16, y: 16, w: 260, h: 100, fill: '#241f1c', border: '#a8803f', radius: 6, alpha: 0.88, visible: 1 },
    { id: 'heroTitle', kind: 'text', anchor: 'top-left', parent: 'heroPanel', x: 12, y: 8, text: "Ключник", fontSize: 16, color: '#e6d5b8', shadow: '#0c0a0b', alpha: 1, visible: 1 },
    { id: 'heroHp', kind: 'bar', anchor: 'top-left', parent: 'heroPanel', x: 12, y: 36, w: 150, h: 12, value: 1, color: '#c9ae84', fill: '#3a2f28', border: '', radius: 3, alpha: 1, visible: 1 },
    { id: 'heroHpText', kind: 'text', anchor: 'top-left', parent: 'heroPanel', x: 170, y: 33, text: "HP 100 / 100", fontSize: 12, color: '#c9b89a', shadow: '#0c0a0b', alpha: 1, visible: 1 },
    { id: 'heroPosture', kind: 'bar', anchor: 'top-left', parent: 'heroPanel', x: 12, y: 58, w: 150, h: 12, value: 1, color: '#8a9aa6', fill: '#2b3038', border: '', radius: 3, alpha: 1, visible: 1 },
    { id: 'heroPostureText', kind: 'text', anchor: 'top-left', parent: 'heroPanel', x: 170, y: 55, text: "Ст. 50 / 50", fontSize: 12, color: '#aab6c0', shadow: '#0c0a0b', alpha: 1, visible: 1 },
    { id: 'heroCharges', kind: 'text', anchor: 'top-left', parent: 'heroPanel', x: 12, y: 77, text: "Заряды уклона: 3", fontSize: 12, color: '#d8c8a8', shadow: '#0c0a0b', alpha: 1, visible: 1 },
    { id: 'sealLine', kind: 'text', anchor: 'bottom-left', x: 16, y: 128, text: "", fontSize: 14, color: '#c9a07a', shadow: '#0c0a0b', alpha: 1, visible: 1 },
    { id: 'resultDim', kind: 'panel', anchor: 'top-left', x: 0, y: 0, w: 0, h: 0, stretch: 'both', fill: '#0c0a0b', border: '', radius: 0, alpha: 0.72, visible: 0 },
    { id: 'resultPanel', kind: 'panel', anchor: 'middle-center', parent: 'resultDim', x: 0, y: 0, w: 480, h: 230, fill: '#241f1c', border: '#a8803f', radius: 6, alpha: 1, visible: 1 },
    { id: 'resultTitle', kind: 'text', anchor: 'top-center', parent: 'resultPanel', x: 0, y: 20, text: "Победа", fontSize: 28, color: '#f0dcb4', shadow: '#0c0a0b', alpha: 1, visible: 1 },
    { id: 'resultText', kind: 'text', anchor: 'top-center', parent: 'resultPanel', x: 0, y: 74, text: "", fontSize: 15, color: '#d8c8a8', shadow: '#0c0a0b', alpha: 1, visible: 1 },
    { id: 'resultSeal', kind: 'text', anchor: 'top-center', parent: 'resultPanel', x: 0, y: 106, text: "", fontSize: 14, color: '#c9a07a', shadow: '#0c0a0b', alpha: 1, visible: 1 },
    { id: 'resultRestart', kind: 'button', anchor: 'bottom-center', parent: 'resultPanel', x: -115, y: 24, w: 210, h: 48, text: "Ещё дуэль", fontSize: 15, color: '#f0dcb4', fill: '#2c2420', border: '#a8803f', radius: 6, alpha: 0.95, visible: 1 },
    { id: 'resultSwitch', kind: 'button', anchor: 'bottom-center', parent: 'resultPanel', x: 115, y: 24, w: 210, h: 48, text: "Сменить врага", fontSize: 15, color: '#f0dcb4', fill: '#2c2420', border: '#a8803f', radius: 6, alpha: 0.95, visible: 1 },
];
