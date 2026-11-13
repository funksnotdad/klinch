# Design — Клинч Подземелья

A living document. Changes after playtests — with a line in "Changelog".
Нормативные правила и числа — GDD v0.4 (`../Клинч Подземелья — Game Design Document.md`); здесь — статус работы. При расхождении прав GDD, затем правка здесь.

## Mechanics
<!-- Statuses: idea → spec → gym → playtest → locked, or cut. tier: mvp — needed
for the vertical slice; full — later. Before a mechanic — research research/mech-<id>.md. -->
| id | mechanic | tier | pillar | status | scene | notes |
|---|---|---|---|---|---|---|
| M01 | Дуэль «Клинч»: поза → две атаки 50/50 → Удар или «Присмотреться» → ответ Блок сектора / Уклон / Толчок → «Клинч!» → сшибка по матрице; HP и Стойкость, заряды, ход возможности, добивание | mvp | Понятный риск | idea | — | 30-s loop, автоудар P0-A; GDD §5 |
| M02 | Предмет (бинт), окружение «Рвануть цепь», отступление из боя | mvp | Понятный риск | idea | — | GDD §5.2 |
| M03 | Исследование по сетке ЛКМ: шаг, поворот, двери, знамения над арками, карта тушью, автопуть | mvp | Одна мышь, спокойное решение | idea | — | GDD §3.1, §8.1–8.2 |
| M04 | Гнёт и Шевеление: предупреждение, переключение пары проходов, выход всегда достижим | mvp | Понятный риск | idea | — | GDD §8.4 |
| M05 | Вылазка: Привал, контракт, тайник и запас, выход у входа с расчётом и удержанием долга | mvp | Город оправдывает риск | idea | — | GDD §9.1–9.2, §9.4–9.5 |
| M06 | Смерть: Луна, новая планировка, долг +40, мешок у Мародёра и его возврат | mvp | Цена смерти не закрывает путь | idea | — | GDD §9.3 |
| M07 | Хаб Кромка: «Подготовка/Ждан», «Горн/Радим», проект «Первый огонь», реплики Печати | mvp | Город оправдывает риск | idea | — | GDD §9.5, §11, §12 |
| M08 | Сохранения: запись на каждой границе, восстановление фаз хода, экспорт и импорт | mvp | Одна мышь, спокойное решение | idea | — | GDD §10 |
| M09 | Кольцо удара: тайминг ×0,3…×1,4 по HP, A/B с автоударом | full | Понятный риск | idea | — | P0-B, GDD §6 |
| M10 | Настрой: два одинаковых ответа смещают веса атак 2:1, причина видна | full | Понятный риск | idea | — | P0-B, GDD §7 |

## Game designer ideas
<!-- references/gamedesigner.md. Statuses: proposed → approved → M## | rejected (why) | deferred.
Do not propose rejected ideas again. Do not implement unapproved ones. -->
| id | idea | why it's fun | cost S/M/L | point (phase) | status |
|---|---|---|---|---|---|

## Content
<!-- phase 8 (references/production.md): one line per unit. Statuses: sketch → blockout → art → final. -->
| id | new | signature moment | difficulty 1–10 | axes of difference from the neighbor | story beat | status |
|---|---|---|---|---|---|---|

## Progression and meta
- Без XP. Прорывы P0: (1) игрок начинает читать позы, а не угадывать; (2) первый живой выход с контрактом; (3) горн Радима загорается — город изменился от твоего риска.
- После P0: доступ к глубине (лестница H), экипировка, узлы Печати, проекты Кромки — GDD §12.

## Economy
<!-- resource: sources → sinks, rate (a guess is fine) -->
- Серебро: тайник E 20, запас G 40, контракт 80 (только за живой выход) → проект «Первый огонь» 60, ручное погашение долга после горна. Награды P0 конечны и не возрождаются.
- Долг: +40 за смерть, максимум 120 → автоудержание min(долг, 25% нового дохода) при выходе.
- Железо: 1 пакет из контракта → проект «Первый огонь».
- Бинты: 2 бесплатно на вылазку, не копятся, не продаются.

## Difficulty
- philosophy: сложность — в чтении и цене информации, а не в скрытых числах; поражение объяснимо; нет усиления врагов за долг или низкий HP.
- axes: число врагов на маршруте, наличие Привала, Гнёт, глубина (P1), набор поз врага.

## Mechanic specs
<!-- ### M01 — Name
what · why (pillar) · controls · rules · parameters (in data files) ·
acceptance criteria · "feel" (targets) · research: research/mech-M01.md -->

## Changelog
| date | what | why |
|---|---|---|
| 2026-11-13 | Механики M01–M10 перенесены из GDD v0.4 | старт studioigor по готовому диздоку |
