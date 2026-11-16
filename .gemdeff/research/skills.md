# Research — внешние скиллы для разработки (2026-11-16)

Источники: github.com/gamedev-skills/awesome-gamedev-agent-skills (9.1k★, Apache-2.0, плагины
`disciplines` + `genres`), github.com/anthropics/skills (`frontend-design`),
github.com/jwynia/agent-skills (`branching-diagnostics`, `dialogue-diagnostics` — переименованы).
Уже стояли: story-skills, creative-writing-skills (лор в ../Lore сделан ими).

## Что к чему в «Клинче» (скилл → задача → что меняет)
| скилл | где у нас | что берём |
|---|---|---|
| disciplines:dialogue-systems | Talk.js / TalkData.js, «Движок заданий» этапы 2–3 | Ink (решение #73; inkjs лежит локально в libs/, как babylon.js — инвариант «ноль зависимостей» не нарушен); проверка inklecate/компилятором + бот по всем выборам — тупики, битые переходы, недостижимые узлы, необъявленные переменные; одно хранилище переменных для диалогов, заданий и сохранений; ID строк; цена — на ответе, а не на узле |
| genres:visual-novel | окно разговора (#58) | печать текста без прыжков, журнал реплик (бэклог), «прочитано», портреты, сохранение посреди разговора |
| genres:rpg | QuestData.js, ItemsData.js | задания как данные со стадиями и флагами; стек модификаторов (снятие вещи возвращает статы) |
| genres:roguelike | M05/M06 вылазка, Луна, смерть | раздельные сохранения забега и мета; правило «смерть не дешёвая и не обидная»; сид Луны |
| disciplines:save-systems | M08, profileFrom | версия схемы + миграции, атомарная запись (temp → swap в Store), тест «записал-прочитал» и битый файл |
| disciplines:level-design | планировки A/B, Шевеление (M04), Кромка | граф критического пути: выход достижим при любом положении швов, ключ не за своей дверью — проверка скриптом |
| disciplines:game-ai | M17 ходоки (#68) | восприятие (видимость через двери), поводок, «застрял в углу»; FSM хватает |
| disciplines:game-ui-ux | окно героя, журнал, сундук, лавки, разговор, меню | стек экранов (вход только у верхнего), HUD по событиям, масштаб/безопасные зоны, доступность |
| frontend-design | меню, разговор, экран смерти | свой визуальный голос Arcane × Dishonored вместо шаблонного DOM |
| disciplines:game-feel | «Зоны» (M19), добыча, звенящий мешок | хит-стоп, тряска по травме, отдача на попадании/блоке |
| disciplines:audio-design | Sound3D | шины, приглушение музыки под разговор, вариации шагов |
| branching-diagnostics, dialogue-diagnostics, story-skills:interactive-fiction | Lore/quests (19 заметок), реплики | проверка развилок «выбор ничего не меняет», голоса Ждана/Радима/Кармы различимы |
| procedural-gen, camera-systems, physics, platformer, card, FPS, TD, survival, puzzle | — | не нужны: планировки рукотворные, камера на клетках, физики нет |

Правило проекта сохраняется: перед правкой кода — скиллы движка из claude/skills (ui, world3d…);
внешние скиллы дают приёмы, но не обходят инварианты ArcEngine (UI только через UILayout, Store, числа в Constants.js).
