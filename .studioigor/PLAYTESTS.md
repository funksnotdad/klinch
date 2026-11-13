# Playtests

One session — one section. The user's feedback — verbatim. The first question is always "is it fun?".

<!--
## PT-01 — 2026-09-28 — M01 Drift (gym)
- build: <commit> · run: `<command>`
- what we tried: …
- is it fun? … · feedback (verbatim): …
- conclusions → actions: …
-->

## PT-01 — 2026-11-13 — M01 Дуэль «Клинч» (гим)
- build: 840f697 · launch: `gym-duel.bat` (`?scene=duel`)
- what we tried: чтение позы и ответ по карточкам; «Присмотреться»; Толчок/Уклон против блока; Гнилец (2), серия (G), тени вкл/выкл (H)
- is it fun? «Скучно или непонятно» · уточнение (что именно) — пользователь не ответил
- self-check before: полная дуэль проходит (5 ходов, ход возможности, добивание, победа); captures/duel-pick, duel-clash, duel-full
- findings → actions: дизайн — не фиксировать M01 («скучно» лечится правилами, не числами); ждём слов пользователя, какая из гипотез ближе: (а) нет выбора — исходы на карточках превращают чтение в сверку с таблицей; (б) заглушка не читается; (в) правила непонятны без обучения; (г) нет напряжения — гоблин не опасен для 100 HP
