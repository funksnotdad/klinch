# ArcEngine — набор для 3D-игр в браузере

Основа для 3D-игр в браузере, заточенная под работу с Claude Code: ванильный
JS + Babylon.js 9.26 (`libs/babylon.js`, локально), ноль npm-зависимостей, никакой
сборки — классические `<script>` и глобалы. Игра при запуске показывает локацию:
земля с холмами, небо, свет, тени, toon-шейдер, камера, объекты из `Objects.js` (модели FBX и
GLB из `assets/models/`; GLB — со скелетом и клипами анимации), HUD из `UILayout.js` и пример
игры `Game.js`. Рядом — веб-редактор (интерфейс EN/RU): тот же мир, камеры
«свободная/игровая» с ползунком скорости полёта, toon вкл/выкл, вкладка Global Settings (все глобальные настройки,
сохранение в `Constants.js`), вкладка Sound (константы звука и файлы `assets/sounds`), вкладка
Objects (импорт FBX/GLB, гизмо, свойства объектов, анимация — вращение части или клип, тег,
скрытие, звук; сохранение в `Objects.js`) и вкладка UI (раскладка игрового интерфейса: драг и
ресайз поверх вида, вложенность и растяжение, сохранение в `UILayout.js`).

## Скиллы — читать до правки кода

Скилл `имя` — файл `claude/skills/имя/SKILL.md`: до правки кода из таблицы прочитать его
целиком (Read). В инструменте Skill их нет — так задумано (инвариант 9).

| Задача | Скилл |
|---|---|
| `js/` (`World3D.js`, `Terrain3D.js`, `Location3D.js`, `CameraControl.js`, `Model3D.js`, `Gltf3D.js`, `Instances3D.js`, `Objects.js`, `Game.js`, `main.js`), объекты в сцене, теги и скрытые объекты, много копий одной модели, модели GLB и клипы анимации, свет/тени/toon/контур, константы `CAMERA_*`/`WORLD3D_*`/`TERRAIN_*`/`LOCATION_*` | `claude/skills/world3d/SKILL.md` |
| ЛЮБОЙ элемент интерфейса игры (текст, счётчик, шкала, кнопка, панель, меню, диалог, экран паузы): `js/UI.js`, `js/UILayout.js`, вложенность и растяжение, вкладка UI редактора (`ui-panel.js`), новый вид элемента | `claude/skills/ui/SKILL.md` |
| ЛЮБОЙ звук: эффект, музыка, звук объекта локации, `js/Sound3D.js`, поле `sound` в `Objects.js`, константы `AUDIO_*`, файлы в `assets/sounds` | `claude/skills/sound/SKILL.md` |
| `_utils/`, редактор, инспектор, вкладки Objects и Sound, новая константа или вкладка в редакторе, текст интерфейса | `claude/skills/editor/SKILL.md` |
| `tools/`, `tests/`, ассеты, новый скрипт, архив, проверка типов и ошибки tsc | `claude/skills/build/SKILL.md` |
| своя геометрия (сетка из вершин, порт генератора, импорт glTF), материал с картой нормалей, новый источник света, свой шейдер, thin instances и процедурная расстановка; «сетка вывернута», «свет не с той стороны», пропал свет или меш | `claude/skills/render-conventions/SKILL.md` |
| проверка правки глазами и числами: панель браузера, `Debug3D` (удержание вида, кадры без rAF, замер, линтер сцены, отладочные режимы), замер цены кадра, воспроизведение состояния пользователя | `claude/skills/verify/SKILL.md` |
| перенос прототипа в Unity: `tools/export-unity.mjs`, пакет `unity/com.arcengine.runtime` (C#), отчёт `MIGRATION.md`, тег `arc-base` — до переноса не нужен | `claude/skills/unity-port/SKILL.md` |

## Запуск и сборка

```
run.bat                  # игра: dev-сервер + браузер, порт 8080 (или следующий свободный)
editor.bat               # редактор: http://localhost:8090/_utils/editor/
build.bat                # dist/arcengine-<GAME_VERSION>.zip
check.bat                # типы (tsc по JSDoc) + тесты; агенту — node tools/check.mjs [--types|--tests]
```

Git: что не едет в репозиторий — `.gitignore` (`.claude/`, бэкапы редактора, `build/`, `dist/`);
`.gitattributes` — файлы едут байт в байт.

После правки кода — `node tools/check.mjs`: должно пройти. После правки геометрии, материалов,
света или шейдеров — ещё `await Debug3D.lint()` в игре (в редакторе — кнопка «Lint scene»): без ошибок.

Нужен только Node. Серверы отдают всё с `no-store` — правку `.js` видно по F5.
`python -m http.server` не использовать: браузер закэширует старый скрипт.
Панель браузера Claude Desktop читает `.claude/launch.json` (`game` — 9378, `editor` — 9377);
если его нет — скопировать `claude/launch.json`.

## Инварианты

1. **Ноль зависимостей.** Ни npm, ни CDN, ни сборки, ни внешних ресурсов. TypeScript для
   проверки берёт `npx` (кэш npm), в проект он не ставится.
2. **Порядок скриптов значим.** `Constants.js` — первый, `main.js` — последний. Новый скрипт —
   файл в `js/`, `<script src="js/…">` в `index.html` и строка в `CODE_FILES`
   (`tools/asset-scan.mjs`), иначе не попадёт в архив.
3. **Все числа — в `Constants.js`, литералами.** Редактор патчит только
   `const ИМЯ = <число>;`. Код читает константу через `typeof ИМЯ !== 'undefined'` с
   дефолтом: в игре это лексический `const`, в редакторе — свойство `window`.
4. **3D — представление.** Логика игры хранит своё состояние сама и не спрашивает у
   Babylon высоты или пересечения для решений, которые должны совпадать на всех
   устройствах (клетка террейна на мобильных крупнее).
5. **Объекты мира — через `World3D.addObject(view, mesh, 'actor' | 'prop')`**: группа
   материала, тень, контур и обводка. Больше пары сотен копий одной модели (лес, одинаковые
   пропсы, пули) — `World3D.addInstances(view, mesh, kind, items)`: один draw call вместо
   10–15 мкс CPU на каждый отдельный меш. Проекции экран↔мир — только через `View3D`.
6. **Отсутствующий ассет не роняет сцену** (`Location3D.loadGround`: `onerror` -> ровный цвет).
   Пути ассетов — литералами `'assets/…'`: иначе сканер сборщика их не увидит.
7. **Хранилище — только `Store`** (`Constants.js`): в sandbox-iframe прямой
   `localStorage` бросает `SecurityError`.
8. **Код проходит проверку типов.** JS проверяется по JSDoc (`strict` без `noImplicitAny`
   и `strictNullChecks`). Объект-неймспейс `const X = { … }` — со строкой
   `/** @satisfies {Record<string, any>} */` над ним: без неё tsc не видит опечаток в `X.метод`.
   Поле, заданное `null`, — `/** @type {Тип | null} */`; DOM — приведение
   `/** @type {HTMLInputElement} */ (el)`; поля на чужих объектах и общие записи — в `globals.d.ts`.
9. **Всё, что нужно пользователю набора, — в путях без точки.** Веб-загрузка на GitHub
   пропускает `.claude/`, `.github/`, `.gitignore` — любое имя с точкой в начале. Скиллы —
   `claude/skills/<имя>/SKILL.md` (новый — ещё строка в таблице скиллов), шаблон панели
   браузера — `claude/launch.json`. В `.claude/` — только локальное (`settings.local.json`,
   копия `launch.json`); папку `.claude/skills/` тесты не пропустят.
10. **Скиллы и комментарии в коде — на английском.** Кириллица в скилле — провал теста; в коде
   русский остаётся только в строках (словарь `ru` редактора, вывод инструментов, имена тестов).
11. **Любой элемент интерфейса — запись в `UILayout.js`, через вкладку UI редактора.** Код игры
   не создаёт, не позиционирует и не красит HUD сам: берёт элемент по id — `UI.get('score').setText(…)`,
   `setValue`, `show`, `onClick`. Элемент, созданный в коде, редактору не виден — его не подвинуть.

## Карта файлов

```
index.html        холст #world3d, экран загрузки, порядок скриптов (js/…)
js/               код игры — классические скрипты:
  Constants.js    Store, IS_MOBILE, LOCATION_*, TERRAIN_*, CAMERA_*, WORLD3D_* (грузится первым)
  Objects.js      LOCATION_OBJECTS — объекты локации (модель .fbx/.glb, вид, x/y/h, rot [x,y,z], scale [x,y,z],
                  anim — вращение части, clip — клип GLB, tag — имя группы, hidden — скрыт до показа,
                  sound — звук на месте объекта); пишет редактор
  UILayout.js     UI_LAYOUT — раскладка интерфейса игры (id, вид, якорь, x/y, размеры, цвета,
                  parent — внутри какого элемента, stretch — растянуть по оси); пишет редактор
  Sound3D.js      звук: эффекты, музыка, звук на карте (слышно оттуда, где камера; область слышимости —
                  шар falloffMin/falloffMax), каналы и громкости AUDIO_*
  World3D.js      движок: init/renderFrame, View3D (камера, свет, тени, проекции), cfg(),
                  toon-шейдер ArcToonPlugin, контур рёбер (у всех объектов, у скелетных — по костям,
                  InkSkin), обводка силуэта, addObject
  Terrain3D.js    земля: поле высот из шума, сетка + кольцо за краем, heightAt/tiltAt
  Model3D.js      модели: бинарный FBX -> меши Babylon (load с кэшем, build, dispose); 1 см = 1 px; .glb уходит в Gltf3D
  Gltf3D.js       модели glTF/GLB: скелет, текстуры, PBR -> StandardMaterial под toon; Clips3D — клипы анимации
                  (Model3D.clips(root).play('run') с плавным переходом)
  Instances3D.js  много копий одной модели одним draw call (thin instances): World3D.addInstances ->
                  set/setAll/flush/dispose; тени, toon, контур и обводка — как у addObject
  Location3D.js   локация: View3D + Terrain3D + текстура земли (LOCATION_GROUND) + объекты (addObject/placeObject,
                  findByTag/setHidden, update(dt) — вращение частей по anim, клип по clip, звук по sound)
  CameraControl.js CameraController: цель/азимут/наклон/зум, мышь, клавиши, тач; игровой и свободный режимы
  Debug3D.js      инструменты разработки (в кадре не работают, пока не позвали): lint() — сетки изнанкой, сотни одинаковых отдельных мешей,
                  конвенция карт нормалей, лимит света и солнце последним, лимиты шейдеров WebGL2, пустой кадр;
                  hold(pose)/release() — вид мимо контроллера камеры, frames(n), bench()/benchToggle(), setMode()
  UI.js           интерфейс игры: DOM поверх холста по UI_LAYOUT; UI.get(id).setText/setValue/show/onClick,
                  якоря 9 точек, масштаб по UI_REF_HEIGHT
  Game.js         пример игры: место игровой логики (кнопка Run — клипы idle/run персонажа, шкала
                  энергии, шаги; персонаж берётся по тегу, не по имени)
  main.js         вход: World3D.init -> Location3D(LOCATION_OBJECTS) -> камера -> UI -> Game -> цикл кадров; window.app
libs/             babylon.js (9.26 UMD), babylonjs.loaders.min.js (glTF-загрузчик той же версии), simplex-noise.js;
                  *.d.ts — их типы для tsc
assets/           ground_texture_{g,d,s}.jpg — трава, песок, снег; models/*.fbx, *.glb — модели объектов
                  (character.glb — персонаж с клипами idle/run, генерируется tools/make-character.mjs);
                  sounds/*.wav, *.mp3 — звуки (step.wav генерируется tools/make-sounds.mjs)
tools/            dev-server.mjs, build.mjs, asset-scan.mjs, zip.mjs, check.mjs (типы + тесты),
                  make-character.mjs, make-sounds.mjs, export-unity.mjs (перенос в Unity)
tsconfig.json     проверка типов игры; globals.d.ts — window.app, material.arcToon, записи объектов
tests/            *.test.mjs (node --test): Store, heightAt, сканер ассетов, запись редактора, звук,
                  экспорт в Unity, связка скиллов; browser-scripts.mjs — скрипты игры в node:vm + пустышка Babylon
unity/            com.arcengine.runtime — пакет Unity (C#-двойник API набора и импорт сцены; в билд игры
                  не едет); export-unity.mjs копирует его в Unity-проект, скилл unity-port
_utils/editor/    редактор (в билд не едет): server.mjs (HTTP), save.mjs (запись Constants.js,
                  Objects.js и UILayout.js), index.html, i18n.js (EN/RU), schema.js, inspector.js (Global Settings),
                  objects-panel.js (Objects: список, свойства, гизмо, импорт, тег, скрытие, звук),
                  sound-panel.js (Sound: константы звука и файлы assets/sounds),
                  ui-panel.js (UI: элементы интерфейса, драг и ресайз поверх вида, вложенность), history.js (EditHistory:
                  Ctrl+Z / Ctrl+Shift+Z), loader.js, lab.js (вид), debug-tools.js (режим вида и «Lint scene»
                  на панели вида — Debug3D), onboarding.js (тур из 6 слайдов по редактору: первый
                  запуск и кнопка «?»), main.js; tsconfig.json — его типы
claude/           для Claude Code, едет пользователям (в билд игры — нет): skills/<имя>/SKILL.md — скиллы,
                  launch.json — шаблон .claude/launch.json для панели браузера
```

## Как начать игру на наборе

1. Логика — в `js/Game.js` (пример в наборе: `constructor(app)` и `update(dt)`, зовётся из цикла
   `main.js` до рендера); большая игра — новые файлы: `<script>` до `main.js` + строка в `CODE_FILES`.
2. Статичные объекты локации — вкладка Objects редактора (`Objects.js`), в коде —
   `app.location.objects` (`{ def, mesh }`). Свои объекты: `BABYLON.MeshBuilder`/меши или
   `Model3D.load` + `Model3D.build` в `app.location.view.scene` -> `World3D.addObject` ->
   позиция на `app.location.terrain.heightAt(x, y)`.
3. Персонаж с анимацией — модель `.glb`: `Model3D.clips(mesh).play('run')`, переход между клипами —
   сам (скилл `world3d`). Камера за героем — `app.camera.follow(obj)` (объект с полями `x`, `y`).
4. Интерфейс — записи в `UILayout.js` (вкладка UI редактора) + `UI.get(id)` в коде (скилл `ui`,
   инвариант 11); меню и диалог — панель и элементы с `parent`, показываются одним `show()`.
   Новые числа — в `Constants.js` и `_utils/editor/schema.js`.
5. Что расставил пользователь, код берёт по тегу: `app.location.findByTag('coin')` (скилл
   `world3d`). Звук события — `Sound3D.play('assets/sounds/…')`, звук объекта — поле `sound`
   его записи (скилл `sound`).

## Чего в наборе нет

Физики и коллизий, готовых игрока и противника (`Game.js` — только образец места для
логики), текстур и скелета у FBX (`Model3D` — геометрия и цвета материалов бинарного FBX, центр
и оси частей; скелет, клипы и текстуры — только в GLB), картинок и привязки к точке мира в UI
(виды элементов — текст, панель, шкала, кнопка), нескольких сцен/уровней
(одна локация), сохранений прогресса, тестов рендера и ввода (тесты — только логика без 3D).
У звука (`Sound3D.js`) нет преград, эха и доплера: громкость — по расстоянию от камеры (область
слышимости — шар), панорама — по стороне экрана.


# Клинч Подземелья — project rules (gemdeff)

The game "Клинч Подземелья" is built with the gemdeff pipeline. The agent leads the user step by step
from idea to release; the user decides taste and direction and plays often. Run the
pipeline work through the gemdeff skill (`C:\Users\lawcr\.claude\skills\gemdeff/SKILL.md`, phase rules in
`C:\Users\lawcr\.claude\skills\gemdeff/references/`).

## Start of every session
1. `python3 C:\Users\lawcr\.claude\skills\gemdeff/scripts/studio.py status` — shows the phase, open gates, what's
   next, learned items for this phase (accepted improvements and user preferences) and
   warnings. Do what it says.
2. Read `.gemdeff/STATE.md`: "Now", open questions, session log.
3. What is recorded in `.gemdeff/` (especially DECISIONS.md) is already decided: do not
   ask again and do not rebuild it. Trust the disk more than context memory.
4. `status` says "AUTOPILOT ACTIVE" and you are not an autopilot tick — do not edit the
   project: independent development is running. To intervene — `C:\Users\lawcr\.claude\skills\gemdeff/scripts/autopilot.py stop`.

If you are a subagent with a task from the lead — do not run `status`: it ticks gates and
changes files. Work on the task and return the contract from your role.

## Game first
- Effort and tokens go into the game itself: gameplay, feel, assets, levels, sound, story.
- Tests — only where a bug silently breaks the game: economy and damage formulas, saves,
  determinism, a bug that came back a second time. No UI tests, no coverage for coverage's sake.
- Documents — short one-line decision records. No README essays and no code docs.
- The main check is a CAPTURE frame you looked at yourself, and the user's playtest.
- Several steps in a row went into tests, docs or tools — return to the game.
- This is a game, not a tech demo: a goal, menu, progression, sound, story, win and loss. At
  a playtest the first question is "is it fun?".

## Questions to the user
- Ask only for decisions (taste, scale, direction, money, accounts, publishing) and
  only via `AskUserQuestion`: 1–4 questions, 2–4 options, the recommended one first
  marked "(Recommended)", "you decide" is always available.
- Find out facts (files, installed software, APIs, documentation) yourself.
- Record the decision: `studio.py decide "…" --by user|agent --why "…"`. The user
  stepped away (`/loop`) — don't ask, decide yourself `--by agent`. Autopilot (independent
  development) — taste decisions `--by proxy`, user gates `tick "…" --proxy`, rules in
  `C:\Users\lawcr\.claude\skills\gemdeff/references/autopilot.md`.
- "Always do it this way" / "I don't like X" — right away
  `python3 C:\Users\lawcr\.claude\skills\gemdeff/scripts/learn.py prefer "…"`: it stays in this game
  (`.gemdeff/PREFERENCES.md`). `--global` only for a rule about how to work with the user
  in any game, never for this game's taste.

## Git
- Commit at every step (a decision, closed gates, a locked mechanic):
  `python3 C:\Users\lawcr\.claude\skills\gemdeff/scripts/studio.py commit "…"`.
- Never push or publish unless the user asked for it.
- Subagents that change files work in a git worktree (`isolation: "worktree"`).
  The lead reviews the diff, merges one at a time and checks the game after each merge.
  `.claude/worktrees/` must be in .gitignore. The procedure is in `C:\Users\lawcr\.claude\skills\gemdeff/references/team.md`.
- Live Blender (blender-mcp) and the engine editor via MCP — main session only.
  Subagents work headless.

## Commands and code
- Verified commands live in `.gemdeff/ENV.md`: RUN (the user sees the game), TEST,
  BUILD, CAPTURE (frames in `.gemdeff/captures/`), EDITOR. Take them from there, don't make them up.
  A command changed — update ENV.md and run `studio.py verify`.
- The code standard is `C:\Users\lawcr\.claude\skills\gemdeff/references/code.md`: tuning parameters in data files, simple
  architecture with nothing "for the future".
- Studio roles live in `.claude/agents/`: game-designer, art-director, tech-artist,
  gameplay-programmer, level-designer, sound-designer, narrative-designer, qa-tester.

## This machine (Windows 11) — read before running anything
- gemdeff scripts need Python UTF-8 mode, otherwise `status` crashes on cp1251:
  PowerShell `$env:PYTHONUTF8 = '1'; python3 <skill>/scripts/studio.py status`.
  `refs.py` and `autopilot.py` also need the fcntl stand-in: `$env:PYTHONPATH = 'C:\Users\lawcr\.gemdeff-winshim'`.
- A shell started before an install may miss Node/Git/Python/gh in PATH:
  `$env:Path = [Environment]::GetEnvironmentVariable('Path','Machine') + ';' + [Environment]::GetEnvironmentVariable('Path','User')`.
- `board.py serve` — without `--open` (it calls macOS `open`); open the printed URL yourself.
- The game: `run.bat` (hello level), `gym-duel.bat` or `?scene=duel` (M18 fight gym «Дистанция»: FightScene + Fight.js; the old DuelScene is no longer in the game), `gym-brawl.bat` or `?scene=brawl` (M19 exchange gym «Зоны», BB-01 from `../brows-battles.md` — a second fight compared with M18: BrawlScene + Brawl.js, HUD container `brawlHud`; the Browser pane entry `brawl` serves it on 9379), `gym-explore.bat` or `?scene=explore` (M03–M04 exploration, layout A), `gym-shaft.bat` or `?scene=shaft` (2026-11-25 floors over floors: Storeys.js rules, Storeys3D.js view, LevelsShaft.js), `game.bat` or `?scene=game` (the P0 loop: Кромка ↔ sorties, M05–M07; Кромка is places — TownScene rooms by LEVEL_TOWN, the map TownMap (the author's picture), people NpcFigure, places and roads TownData.js (TownRoads); the hero wakes in the crypt, #69; sortie fights are «Зоны» — BrawlScene embedded, #56), `gym-hero.bat` or `?scene=hero` (M20/M21: the hero window I — bag grid, belt, hands, combos — and the journal J; Inventory.js rules, HeroWindow.js view, Icons.js pictures, QuestData.js tasks); the Browser pane reads
  `.claude/launch.json` (game 9378, editor 9377). Eyes without a pane: `node tools/capture.mjs` (`.gemdeff/ENV.md`).
- Items, weapon groups, hand kits and their stances (the «Зоны» weapons) live in `js/ItemsData.js` — a kit names groups (any sword with any shield) or a very item, the game takes the most exact one; written by the items editor: `items.bat` -> `/_utils/items/` (the editor server with `--open=/_utils/items/`; Browser pane entry `items` on 9381). Balance by bot fights — its «Баланс» tab or `tools/brawl-sim.mjs`. The same page has the world bible tabs «Библия мира» and «Задания» (`_utils/wiki/`): they read and write the `../Lore` markdown (Obsidian vault) and show the `../Артбук` illustrations — skill `editor`, section «World bible and quests». Do not hand-edit ItemsData.js formatting: the editor rewrites it whole.
- Dressing and rebuilding the tiers by hand (props, lights, chests, levers, doors, guards, walls, ceilings): `levels.bat` -> `/_utils/levels/` (the editor server); it writes `js/LevelEditsData.js` (`LEVEL_EDITS`), laid over the generated levels by `js/LevelEdits.js`: never hand-edit LevelsTier1.js / LevelsDeep.js (generated) or LevelEditsData.js - skill `editor`, section "Level editor".
- The HUD is generated by `node art/ui/make-hud-layout.mjs` (writes `js/UILayout.js` through the editor's saveUI): containers `duelHud` and `exploreHud`, each scene shows its own.
- Where we are: `.gemdeff/STATE.md` and `studio.py status`. Remote: GitHub `klinch` (private); push with
  `git push origin main --tags` only when the user asks.

## The user's boards in Obsidian (vault `..`)
- `../Задачи — Клинч.md` — the Kanban board (obsidian-kanban) the user reads: whenever a task is
  added, started, playtested or done in `.gemdeff/BACKLOG.md`, move or add the same card there
  (lanes: В работе, Ждёт твоего плейтеста, stage lanes A/K/B/E/C/D/F, Потом, Готово). Keep the
  file's front matter and the `%% kanban:settings` block.
- `../Клинч — геймдизайн.canvas` — the game design board (JSON Canvas + Cult Canvas: stickies are
  text nodes with `styleAttributes.gbKind: "sticky"`, shapes `styleAttributes.shape`, frames are
  groups). Update its mechanics frame and decisions when a mechanic changes status or a big
  decision lands.

## External skills (user-level, installed 2026-11-16)
Load the matching one before designing that part; the engine skills in `claude/skills/` still
come first for the code, and ArcEngine invariants win. Map: `.gemdeff/research/skills.md`.
- any game text (talks, Echo, lines, cutscenes): write each character in the voice from
  `../Lore/worldbuilding/systems/golosa-personazhey.md` (literary prototype, how they speak, sample lines);
  never quote the prototype books, take the manner.
- talks and quests: `disciplines:dialogue-systems`, `genres:visual-novel`, `genres:rpg`;
  texts and branches: `branching-diagnostics`, `dialogue-diagnostics`, story-skills
- run and death: `genres:roguelike`; saves: `disciplines:save-systems`; layouts and seams:
  `disciplines:level-design`; walkers: `disciplines:game-ai`
- windows, menus, HUD: `disciplines:game-ui-ux`, `frontend-design`; hit juice:
  `disciplines:game-feel`; sound mix: `disciplines:audio-design`
- cutscenes as video, titles, the trailer (added 2026-11-17): `hyperframes`, `hyperframes-cli`,
  `hyperframes-registry`; music, sfx, voice, grades for them: `media-use` (HeyGen only with the user's sign-in)
- art generation: `../skills/arcane-dishonored-art-direction` (geography canon `../Артбук/Canon`); layers, VFX,
  UI mock-ups: ArtCraft MCP `photocraft`, `effectcraft`, `figcraft` (ENV.md)

## Do not touch
- Never edit the skill's files (`C:\Users\lawcr\.claude\skills\gemdeff/SKILL.md`, `references/`, `scripts/`).
  Found a better way — `learn.py propose`; `status` will show what was accepted.
- Change the `.gemdeff/` state through `studio.py` (decide, tick, note, commit) when
  there is a command for it.
