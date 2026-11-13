# Research — environment (2026-11-13)

Источники: `ArcEngine-main/CLAUDE.md` и `claude/skills/{build,verify,render-conventions,world3d}`; `winget search` (Blender, FFmpeg); `npm view playwright` (1.65.0), `npm view @playwright/mcp` (0.0.85); `envcheck.py --engine web`; реальные прогоны `tools/check.mjs`, `tools/build.mjs`, `tools/capture.mjs` на этой машине (Windows 11, AMD Radeon 780M).

## Лучший набор для ArcEngine (по его документации)
- Только Node: dev-сервер без кэша, редактор, `tools/check.mjs` (tsc по JSDoc через npx + `node --test`), `tools/build.mjs` (zip). Ни npm-зависимостей, ни сборщика — инвариант 1 движка.
- Проверка глазами — панель браузера Claude Desktop + `Debug3D` (hold, frames, bench, lint). В CLI-сессии на Windows панели нет.

## Что выбрано и почему
- Глаза агента: свой `tools/capture.mjs` — Chrome без окна по DevTools через встроенный WebSocket Node 26. Без Playwright (пользователь не выбрал) и без npm в проекте. Рисует на настоящем GPU (ANGLE D3D11), `Debug3D.bench()` работает.
- Blender 4.5.10 LTS — модели скриптами → GLB; шаблоны скилла ждут Blender 5 (узлы материала), в 4.5 включать `use_nodes`.
- ImageMagick 7.1.2 — палитры и контактные листы.
- Не ставим (решение пользователя): Playwright, Playwright MCP, FFmpeg. Если понадобятся звук/видео — вернуться к FFmpeg.

## Расхождения скилла и Windows
- envcheck требует brew и Vite/vitest/eslint — не применимо: winget; проверки ArcEngine свои.
- `refs.py`/`autopilot.py` импортируют `fcntl` — заглушка на msvcrt в `C:\Users\lawcr\.studioigor-winshim` через PYTHONPATH.
- `board.py serve --open` вызывает macOS `open` — открывать браузер вручную (`Start-Process`).
- `python3` — копия `python.exe`; Unix `test`/`grep` — из `Git\usr\bin` в PATH пользователя.

## Замеры hello
- Сцена «коридор + комната, 2 свечи, свет Печати, заглушка гоблина»: 0,2 мс/кадр в 1280×720 (`Debug3D.bench`), бюджет GDD 20 мс — огромный запас.
- Сборка: zip 3,1 МБ (babylon.js 7,9 МБ без сжатия).

## Что это меняет
- CAPTURE и TEST — без внешних пакетов; FPS меряем тем же скриптом (`--bench`).
- Look-dev (фаза 5) — Blender-модули и текстуры; проверка света — кадрами capture.
