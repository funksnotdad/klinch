# Environment — Клинч Подземелья

<!-- Phase 4 (references/environment.md). Commands verified by a real run.
VERIFIED is switched only by `studio.py verify`. CAPTURE writes images to
.studioigor/captures/. -->
VERIFIED: yes

## Installed
| tool | version | why |
|---|---|---|
| ArcEngine (копия main) | Babylon.js 9.26 UMD, локально | движок игры, ноль npm-зависимостей |
| Node.js | 26.13.1 (winget OpenJS.NodeJS.LTS) | dev-сервер, редактор, проверки, сборка, захват кадров |
| Git (+ git-lfs, Unix-утилиты в PATH) | 2.56.0 | репозиторий; `test`/`grep` для проверок скилла |
| Python | 3.12.10 (+ копия `python3.exe`) | скрипты studioigor |
| ImageMagick | 7.1.2 | палитры, контактные листы |
| Blender | 4.5.10 LTS (`C:\Program Files\Blender Foundation\Blender 4.5\blender.exe`) | модели скриптами → GLB |
| Google Chrome | установлен в системе | захват кадров через DevTools (`tools/capture.mjs`) |
| Arcadia Effector | `../Arcadia-Effects-main/Arcada Effects` (вне репозитория) | VFX → спрайт-атласы |

## Agent integrations
- MCP редактора нет: у ArcEngine его не существует; Playwright MCP пользователь не выбрал.
- Глаза агента — `tools/capture.mjs`: Chrome без окна по протоколу DevTools через встроенный WebSocket Node, рисует на Radeon 780M (D3D11); проверено кадрами `captures/hello-*` и `Debug3D.bench()`.
- Скиллы движка: `claude/skills/*/SKILL.md` (читать через Read перед правкой), правила — `CLAUDE.md`.
- Скилл studioigor на Windows: `PYTHONPATH=C:\Users\lawcr\.studioigor-winshim` для `refs.py` и `autopilot.py` (заглушка `fcntl`).

## Commands
RUN: node tools/dev-server.mjs --port=8080
TEST: node tools/check.mjs
BUILD: node tools/build.mjs
CAPTURE: node tools/capture.mjs --serve --url http://localhost:9378/ --wait "window.__GAME__ && window.__GAME__.ready" --out .studioigor/captures/hello --frames 3 --every 1 --bench
EDITOR: node _utils/editor/server.mjs --port=8090

## Pitfalls
- Пользователь запускает двойным кликом `run.bat` (игра) и `editor.bat` (редактор); агент — командой RUN в фоне и открывает браузер сам.
- Редактор ArcEngine пока показывает исходную уличную сцену набора (Location3D, Objects.js), а не подземелье: игра больше её не строит.
- `CAPTURE` без `--headed` уже идёт через настоящий GPU (ANGLE D3D11); `--headed` — только если понадобится видимое окно.
- Шаблоны Blender в скилле рассчитаны на Blender 5: в 4.5 у нового материала нет узлов — в своих скриптах ставить `mat.use_nodes = True`.
- envcheck скилла ждёт brew и Vite; на Windows с ArcEngine это не применимо (winget; tsc через npx и node --test).
- Скрипты скилла на Windows запускать с `PYTHONUTF8=1` и `PYTHONIOENCODING=utf-8`: иначе `status` падает на выводе проверок (cp1251), а кириллица ломается.
