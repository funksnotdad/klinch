# Environment — Клинч Подземелья

<!-- Phase 4 (references/environment.md). Commands verified by a real run.
VERIFIED is switched only by `studio.py verify`. CAPTURE writes images to
.gemdeff/captures/. -->
VERIFIED: yes

## Installed
| tool | version | why |
|---|---|---|
| ArcEngine (копия main) | Babylon.js 9.26 UMD, локально | движок игры, ноль npm-зависимостей |
| Node.js | 26.13.1 (winget OpenJS.NodeJS.LTS) | dev-сервер, редактор, проверки, сборка, захват кадров |
| Git (+ git-lfs, Unix-утилиты в PATH) | 2.56.0 | репозиторий; `test`/`grep` для проверок скилла |
| Python | 3.12.10 (+ копия `python3.exe`) | скрипты gemdeff |
| ImageMagick | 7.1.2 | палитры, контактные листы |
| Blender | 4.5.10 LTS (`C:\Program Files\Blender Foundation\Blender 4.5\blender.exe`) | модели скриптами → GLB |
| Google Chrome | установлен в системе | захват кадров через DevTools (`tools/capture.mjs`) |
| Spine Professional | редактор 4.3.26, лаунчер 4.3.08 (`C:\Program Files\Spine\Spine.com` — CLI) | жители Кромки (#74, M26); веб-рантайм spine-ts 4.3.x — та же ветка 4.3 |
| PhotoCraft (ArtCraft) | 0.23.1 (`C:\Program Files\PhotoCraft\photocraft-cli.exe`) | растровый редактор с PSD: слои персонажей для Spine, фоны мест по слоям глубины; MCP `photocraft` |
| EffectCraft (ArtCraft) | 0.24.1 (`C:\Program Files\EffectCraft\effectcraft-cli.exe`), 308 эффектов | композитинг и VFX в духе After Effects: огонь, дым, искры → PNG-секвенции/WebM, монтаж катсцен; MCP `effectcraft` |
| FigCraft (ArtCraft) | 0.18.1 (`C:\Program Files\ArtCraft\FigCraft\figcraft-cli.exe`) | дизайн интерфейса в духе Figma: меню, окно разговора, HUD, экспорт SVG/PNG; MCP `figcraft` |
| Arcadia Effector | `../Arcadia-Effects-main/Arcada Effects` (вне репозитория) | VFX → спрайт-атласы |

## Agent integrations
- MCP редактора нет: у ArcEngine его не существует; Playwright MCP пользователь не выбрал.
- Глаза агента — `tools/capture.mjs`: Chrome без окна по протоколу DevTools через встроенный WebSocket Node, рисует на Radeon 780M (D3D11); проверено кадрами `captures/hello-*` и `Debug3D.bench()`.
- Скиллы движка: `claude/skills/*/SKILL.md` (читать через Read перед правкой), правила — `CLAUDE.md`.
- MCP ArtCraft (2026-11-16, scope user, `claude mcp list` — Connected): `photocraft` (headless, чтение и запись только в `C:\DDV\GemDeff\DC`), `figcraft` (headless, запись в `C:\DDV\GemDeff\DC`), `effectcraft` (headless, без ограничения папок — у CLI нет таких флагов). К открытому окну программы — режим моста: запустить приложение с `--control <порт>` и MCP с `--bridge`/`--attach`. Инструменты MCP видны в новой сессии Claude Code. Также установлены AniCraft (2D-анимация, альфа) и Craft Anything — не подключены.
- Скилл gemdeff на Windows: `PYTHONPATH=C:\Users\lawcr\.gemdeff-winshim` для `refs.py` и `autopilot.py` (заглушка `fcntl`).

## Commands
RUN: node tools/dev-server.mjs --port=8080
TEST: node tools/check.mjs
BUILD: node tools/build.mjs
CAPTURE: node tools/capture.mjs --serve --url http://localhost:9378/ --wait "window.__GAME__ && window.__GAME__.ready" --out .gemdeff/captures/hello --frames 3 --every 1 --bench
EDITOR: node _utils/editor/server.mjs --port=8090
LOGS: logs/game.log — what the game writes while it runs (js/GameLog.js -> POST /api/log of tools/dev-server.mjs): errors, warnings, events, «where» lines; any browser, while the game is served by dev-server (game.bat, run.bat, gym-*.bat); over 4 MB it moves to logs/game.1.log
DEV: in the game «~» (the key left of 1) — the developer's window (js/DevPanel.js): tiers and the town, jumps on a tier, any enemy to fight, the win now, immortality, HP, silver, items, the map, the world, the story; the game has no cheat keys of its own

## Pitfalls
- Пользователь запускает двойным кликом `run.bat` (игра) и `editor.bat` (редактор); агент — командой RUN в фоне и открывает браузер сам.
- Редактор ArcEngine пока показывает исходную уличную сцену набора (Location3D, Objects.js), а не подземелье: игра больше её не строит.
- `CAPTURE` без `--headed` уже идёт через настоящий GPU (ANGLE D3D11); `--headed` — только если понадобится видимое окно.
- Шаблоны Blender в скилле рассчитаны на Blender 5: в 4.5 у нового материала нет узлов — в своих скриптах ставить `mat.use_nodes = True`.
- envcheck скилла ждёт brew и Vite; на Windows с ArcEngine это не применимо (winget; tsc через npx и node --test).
- Spine CLI всегда с `-u 4.3.26`. Проверено 2026-11-16: импорт JSON → `.spine` (`-i x.json -o p.spine -r`), экспорт `-e json+pack` (JSON + atlas + png, pma), сведения `-i p.spine`. Путь `-o` при экспорте считается от папки проекта, а не от текущей — давать абсолютный. Рантайм в игре — ветка 4.3 (spine-ts 4.3.13 на 2026-11-16), положить локально в libs/.
- Скрипты скилла на Windows запускать с `PYTHONUTF8=1` и `PYTHONIOENCODING=utf-8`: иначе `status` падает на выводе проверок (cp1251), а кириллица ломается.
