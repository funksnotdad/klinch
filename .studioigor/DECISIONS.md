# Decisions

One line = one decision. `by`: user — the user decided; agent — the agent decided on its own
(the user chose "you decide" or the question wasn't worth their time). A cancelled
decision is not deleted: a new line says "replaces #N".

| # | date | phase | decision | options | by | why |
|---|---|---|---|---|---|---|
| 1 | 2026-11-13 | 0 | папка игры: C:\DDV\GemDeff\DC\Klinch — копия ArcEngine-main; оригинал движка оставлен эталоном, диздок остаётся в Obsidian-хранилище уровнем выше | — | agent | игра = корень движка (ArcEngine ждёт run.bat/tools/ в корне); git не тянет 66 референсов и архив хранилища |
| 2 | 2026-11-13 | 3 | движок: ArcEngine (Babylon.js 9.26, ванильный JS, ноль зависимостей) вместо гипотезы GDD Three.js+TS+Vite; VFX — Arcadia Effector (атласы) | ArcEngine / Three.js+TS+Vite (GDD) / Godot web | user | пользователь: «используй приложенный движок», положил ArcEngine-main и Arcadia Effector |
| 3 | 2026-11-13 | 3 | платформы: сначала браузер (локальная web-сборка), затем Windows/Steam | — | user | GDD v0.4 §0 и §16 — порядок проверки, заданный автором |
| 4 | 2026-11-13 | 1 | концепт утверждён: FP-краулер «Клинч Подземелья» по GDD v0.4, объём P0-A; гим дуэли вместо бумажного пилота; автоудар, кольцо и Настрой — отдельные эксперименты; хаб — панорама с 2 карточками | Утвердить / Смелее (Настрой в базе) / Изменить одно | user | пользователь утвердил карточку (Утвердить) |
| 5 | 2026-11-13 | 1 | крючки: Две тени удара, Звенящий мешок, Шов Хранилища, Мародёр с вашим мешком — все в P0 (mvp, M11–M14) | — | user | пользователь выбрал все четыре |
