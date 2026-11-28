# Клинч Подземелья (Hungerdeep): правила для агента

Игра на наборе ArcEngine: ванильный JS и Babylon.js 9.26 (`libs/`), без npm и без сборки, классические `<script>` и глобалы. Ведётся по пайплайну gemdeff.

## Скиллы движка: прочитать целиком до правки кода

В инструменте Skill их нет, читать через Read.

| Задача | Скилл |
|---|---|
| сцена, World3D, Terrain3D, Location3D, камера, модели FBX/GLB, клипы, свет, тени, toon, контур, копии моделей, константы `CAMERA_*` `WORLD3D_*` `TERRAIN_*` `LOCATION_*` | `claude/skills/world3d/SKILL.md` |
| любой элемент интерфейса: `UI.js`, `UILayout.js`, вкладка UI редактора | `claude/skills/ui/SKILL.md` |
| любой звук: `Sound3D.js`, `AUDIO_*`, `assets/sounds` | `claude/skills/sound/SKILL.md` |
| `_utils/`, редакторы (объекты, предметы, уровни, библия мира), новая константа | `claude/skills/editor/SKILL.md` |
| `tools/`, `tests/`, ассеты, новый скрипт, ошибки tsc | `claude/skills/build/SKILL.md` |
| своя геометрия, карты нормалей, новый свет, шейдер, thin instances, вывернутая сетка, пропавший меш | `claude/skills/render-conventions/SKILL.md` |
| проверка глазами и числами: `Debug3D`, замер кадра, воспроизведение состояния | `claude/skills/verify/SKILL.md` |
| перенос в Unity (`tools/export-unity.mjs`, `unity/`), сейчас не нужен | `claude/skills/unity-port/SKILL.md` |

## Команды

- Проверка после правки кода: `node tools/check.mjs` (типы и тесты, `--types` или `--tests`). После правки геометрии, света, шейдеров ещё `await Debug3D.lint()` в игре.
- Проверенные команды RUN, TEST, BUILD, CAPTURE, EDITOR: `.gemdeff/ENV.md`. Сменил команду: обнови ENV.md и `studio.py verify`.
- Нужен только Node. Серверы отдают `no-store`, правку видно по F5. `python -m http.server` не использовать.
- Панель браузера читает `.claude/launch.json` (game 9378, editor 9377, brawl 9379, items 9381). Нет файла: скопировать `claude/launch.json`.
- Кадр без панели: `node tools/capture.mjs` (пишет в `.gemdeff/captures/`).
- Лог игры: `logs/game.log`.

## Сцены

`?scene=` или bat-файл. Без параметра открывается `game`, пробный уровень идти по `?scene=hello`:
- `game` (`game.bat`): основной круг P0. Кромка (TownScene по LEVEL_TOWN, карта TownMap, жители NpcFigure, места и дороги TownData.js), вылазки, бой Зоны (BrawlScene внутри), пробуждение в склепе.
- `brawl` (`gym-brawl.bat`): бой Зоны, BrawlScene и Brawl.js, HUD `brawlHud`. Исходное исследование боя: `../Trash/brows-battles.md`.
- `duel` (`gym-duel.bat`): бой Дистанция, FightScene и Fight.js. Старой DuelScene в игре нет.
- `explore` (`gym-explore.bat`): исследование, планировка A.
- `shaft` (`gym-shaft.bat`): этажи над этажами, Storeys.js, Storeys3D.js, LevelsShaft.js.
- `hero` (`gym-hero.bat`): окно героя I (Inventory.js, HeroWindow.js, Icons.js) и журнал J (QuestData.js).

## Редакторы и данные, которые нельзя править руками

- Предметы, группы оружия, наборы рук и стойки: `js/ItemsData.js`, пишет редактор `items.bat` (`/_utils/items/`). Там же вкладки баланса (или `tools/brawl-sim.mjs`), "Библия мира" и "Задания" (`_utils/wiki/`, читают и пишут `../Lore`, картинки из `../Артбук`).
- Уровни: `levels.bat` (`/_utils/levels/`) пишет `js/LevelEditsData.js`, его накладывает `js/LevelEdits.js`. Не править руками LevelsTier1.js, LevelsDeep.js (генерируются) и LevelEditsData.js.
- HUD генерирует `node art/ui/make-hud-layout.mjs` (пишет `js/UILayout.js`).
- Картинки разговоров: `node tools/make-art.mjs` из `../Артбук/Lore-2026-11-15` и `../Артбук/Canon`.
- Звук из библиотеки `../Assets/AUDIO`: `tools/audio-picks.json` и `node tools/audio.mjs import`.
- VFX: `art/vfx/*.mjs`, библиотека `../Arcadia-Effects-main/Arcada Effects/library`, паки `../Assets/VFX`.

## Инварианты движка

1. Ноль зависимостей: ни npm, ни CDN, ни внешних ресурсов. TypeScript только через `npx` для проверки.
2. Порядок скриптов значим: `Constants.js` первый, `main.js` последний. Новый скрипт: файл в `js/`, `<script>` в `index.html` и строка в `CODE_FILES` (`tools/asset-scan.mjs`).
3. Все числа в `Constants.js` литералами (`const ИМЯ = <число>;`). Код читает их через `typeof ИМЯ !== 'undefined'` с дефолтом.
4. 3D только представление. Логика хранит своё состояние и не спрашивает у Babylon высоты и пересечения.
5. Объекты мира через `World3D.addObject(view, mesh, 'actor' | 'prop')`, сотни копий через `World3D.addInstances`. Проекции экран-мир только через `View3D`.
6. Отсутствующий ассет не роняет сцену. Пути ассетов литералами `'assets/...'`, иначе сканер их не увидит.
7. Хранилище только через `Store`, прямой `localStorage` в iframe бросает ошибку.
8. Код проходит tsc по JSDoc. Неймспейс `const X = {...}` со строкой `/** @satisfies {Record<string, any>} */`. Поле с `null`: `/** @type {Тип | null} */`. Чужие поля и общие записи в `globals.d.ts`.
9. Нужное пользователю набора лежит в путях без точки: скиллы в `claude/skills/<имя>/SKILL.md` (новый скилл и строка в таблице выше), шаблон панели `claude/launch.json`. В `.claude/` только локальное, скиллов там быть не должно (это проверяет тест).
10. Скиллы и комментарии в коде на английском. Русский только в строках.
11. Любой элемент интерфейса это запись в `UILayout.js`. Код берёт его по id (`UI.get('score').setText(...)`) и не создаёт HUD сам.

## Пайплайн gemdeff

Скилл: `C:\Users\lawcr\.claude\skills\gemdeff\SKILL.md`, правила фаз в `references\`. Файлы скилла не править, улучшения через `learn.py propose`.

Начало сессии:
1. `$env:PYTHONUTF8 = '1'; python3 C:\Users\lawcr\.claude\skills\gemdeff\scripts\studio.py status` и сделать, что он скажет. Для `refs.py` и `autopilot.py` ещё `$env:PYTHONPATH = 'C:\Users\lawcr\.gemdeff-winshim'`.
2. Прочитать `.gemdeff/STATE.md`.
3. Записанное в `.gemdeff/` (особенно DECISIONS.md) уже решено: не спрашивать снова.
4. `status` пишет "AUTOPILOT ACTIVE", а ты не тик автопилота: проект не править. Остановить: `autopilot.py stop`.

Субагент с задачей от ведущего `status` не запускает (он меняет файлы).

Правила работы:
- Силы в саму игру. Тесты только там, где баг тихо ломает игру (формулы, сохранения, детерминизм, вернувшийся баг). Документы короткие.
- Главная проверка: кадр CAPTURE, который ты сам посмотрел, и плейтест автора.
- Автора спрашивать только о решениях (вкус, масштаб, направление, деньги, аккаунты, публикация) через `AskUserQuestion`. Факты искать самому.
- Решение записать: `studio.py decide "..." --by user|agent --why "..."`. Автор ушёл (`/loop`): решать самому `--by agent`. Автопилот: `--by proxy`.
- "Всегда делай так" от автора: сразу `learn.py prefer "..."` (уходит в `.gemdeff/PREFERENCES.md`).
- Состояние `.gemdeff/` менять через `studio.py` (decide, tick, note, commit), где есть команда.
- Роли студии в `.claude/agents/`.

Git:
- Коммит на каждом шаге: `studio.py commit "..."`. Он добавляет всё подряд, сначала смотри `git status`.
- Push только по просьбе: `git push origin main --tags` (GitHub `klinch`, приватный).
- Субагенты, меняющие файлы, работают в worktree. Ведущий сливает по одному и проверяет игру.
- Живой Blender и редактор движка через MCP только в главной сессии.

Windows: оболочка, запущенная до установки, может не видеть Node/Git/Python в PATH: `$env:Path = [Environment]::GetEnvironmentVariable('Path','Machine') + ';' + [Environment]::GetEnvironmentVariable('Path','User')`. `board.py serve` запускать без `--open`.

## Доски автора в Obsidian (хранилище `..`)

- `../Задачи — Клинч.md`: Kanban. Любое изменение задачи в `.gemdeff/BACKLOG.md` повторять там (колонки: В работе, Ждёт твоего плейтеста, этапы A/K/B/E/C/D/F, Потом, Готово). Не трогать front matter и блок `%% kanban:settings`.
- `../Клинч — геймдизайн.canvas`: доска геймдизайна (JSON Canvas, стикеры это text-узлы с `styleAttributes.gbKind: "sticky"`). Обновлять рамку механик при смене статуса и крупные решения.

## Внешние скиллы

Карта: `.gemdeff/research/skills.md`. Скиллы движка и инварианты важнее.
- Любой игровой текст: голоса из `../Lore/worldbuilding/systems/golosa-personazhey.md`, манеру брать, прототипы не цитировать.
- Разговоры и задания: `disciplines:dialogue-systems`, `genres:visual-novel`, `genres:rpg`, `branching-diagnostics`, `dialogue-diagnostics`.
- Забег и смерть `genres:roguelike`, сохранения `disciplines:save-systems`, уровни `disciplines:level-design`, ходоки `disciplines:game-ai`.
- Окна и HUD `disciplines:game-ui-ux`, `frontend-design`; сок удара `disciplines:game-feel`; звук `disciplines:audio-design`.
- Катсцены и трейлер: `hyperframes`, `hyperframes-cli`, `hyperframes-registry`, `media-use`.
- Арт: `../skills/arcane-dishonored-art-direction`, канон географии `../Артбук/Canon`. Слои, VFX, макеты: MCP `photocraft`, `effectcraft`, `figcraft`.
