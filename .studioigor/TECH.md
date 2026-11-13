# Technology — Клинч Подземелья

<!-- Phase 3 (references/stack.md). ENGINE — one of: godot, godot-mono, unity,
unreal, web, defold, bevy (read by studio.py and envcheck.py). DIMENSION — 2D or 3D
(2.5D with 3D models is 3D); envcheck.py recommends Blender for 3D. -->
ENGINE: web
ENGINE VERSION: ArcEngine (копия main от 2026-11-13) на Babylon.js 9.26 UMD (libs/babylon.js, локально)
DIMENSION: 3D
LANGUAGE: JavaScript (классические скрипты, типы по JSDoc через tsc/npx), инструменты — Node .mjs
PLATFORMS: браузер (локальная web-сборка, десктопные Chrome/Edge); затем Windows/Steam — обёртка решается позже

## Decision
- context: 3D-краулер от первого лица по сетке, пошаговый, только ЛКМ, web первым (GDD §0, §16). Гипотеза GDD была Three.js + TypeScript + Vite.
- options: ArcEngine (Babylon 9.26) — ноль зависимостей, редактор объектов/UI/констант, toon-контур, GLB со скелетом и клипами, звук, скиллы под LLM, путь переноса в Unity / нет FP-камеры, одна локация, нет точечного света факелов из коробки, сейв только через Store · Three.js + TS + Vite — полный контроль / всё своё: редактор, UI, загрузка · Godot web — сильный редактор / тяжёлый web-экспорт, отказ от готового набора.
- choice and why: ArcEngine — выбор пользователя; данные (числа, UI, расстановка) правятся в редакторе без кода, а движок уже закрывает рендер, модели, анимацию, звук и HUD.
- consequences: дописать FP-камеру по сетке поверх View3D; подземелье из модулей (пол/стена/арка/дверь) через addInstances; свет факелов (точечный) по скиллу render-conventions; хаб и подземелье — смена содержимого одной сцены; правила (sim) — чистый JS без Babylon, проверяемый в node --test; эффекты — атласы Arcadia Effector на billboard-плоскостях; сейв — версионированная запись через Store (+ экспорт/импорт), IndexedDB — если Store не хватит.

## Budgets
- 60 FPS, p95 кадра ≤ 20 мс при 1080p на AMD Radeon 780M (эта машина — встроенная графика, как требует GDD §16); 30 FPS — запасной режим.
- Draw calls в комнате ≤ 150 (модули — инстансами); точечных источников в кадре ≤ 4.
- Стартовый пакет ≤ 20 МБ (babylon.js — 8,3 МБ без сжатия); время до управления измерять.

## Project structure
- `js/` — классические скрипты движка + игры; правила игры отдельными файлами без Babylon (дуэль, вылазка, экономика, сейв), данные врагов/матрицы/комнат — в отдельном файле контента; все числа — `Constants.js`.
- `assets/models|sounds|vfx` — GLB, звуки, атласы эффектов.
- `tests/*.test.mjs` — только формулы боя, экономика, сейв, достижимость графа.
- `.studioigor/` — состояние пайплайна; `../Arcadia-Effects-main` — редактор эффектов вне репозитория.
