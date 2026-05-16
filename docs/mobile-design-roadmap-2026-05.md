# Дорожная карта мобильного дизайна проекта

Обновлено: 2026-05-16

## Цель

Сделать мобильную версию приложения цельной и удобной без регресса desktop-сценариев. Приоритет — расписание: на телефоне дни должны быть читаемыми сверху, исполнители/слоты не должны превращаться в сжатую desktop-таблицу, а действия администратора должны оставаться доступными одним пальцем.

## Границы

### Входит

- `public/schedule.html`, `public/schedule.js`, `public/schedule-utils.js` — главный приоритет.
- Мобильные состояния страниц `tasks`, `settings`, `nrp`, `salary`, `compensations`, `consumables`, `red-list`, `report-form`, `report-form-admin`.
- Общие mobile tokens/patterns: spacing, cards, sticky controls, touch targets, empty/error/loading states.
- Smoke/contract tests, которые фиксируют структуру mobile UI и отсутствие legacy inline-паттернов.

### Не входит

- Тепловая карта: не менять `public/heatmap.html`, `public/heatmap.js`, `routes/heatmap.js`, `services/heatmapService.js`, `tests/heatmap*.test.js`.
- Переписывание backend-логики без отдельной причины. Backend трогаем только для тестов/контрактов или если UI требует недостающий API.
- Большие визуальные эксперименты без smoke-test и rollback-плана.

## Принципы дизайна

1. **Mobile-first для изменяемых страниц**: на ширине `<=768px` пользователь видит карточки/rails, а не принудительную desktop-таблицу.
2. **Desktop не ломаем**: существующие desktop grids/tables остаются доступными на планшетах/desktop.
3. **Одна визуальная система**: радиусы, shadows, spacing, кнопки, статусы и error states должны быть одинаковыми на всех страницах.
4. **Sticky только полезный**: sticky header/rail не должен перекрывать контент; горизонтальный scroll должен иметь явные карточки/chips.
5. **Доступность**: `aria-live` для статусов, `Esc`/backdrop close для modal flows, focus restore после закрытия.
6. **Проверяемость**: каждое изменение mobile layout фиксируется smoke-test или coverage-test.

## Текущий baseline на 2026-05-16

- Старая дорожная карта `project-roadmap-2026-05-no-heatmap.md` закрыта.
- Для расписания уже добавлены sticky week rail, performer cards и compact slot/off-day cards.
- Finance pages имеют mobile-safe table/card labels и smoke coverage.
- Tasks/settings/report-form admin имеют `aria-live`/loading/error coverage.
- В контейнере сейчас нет browser renderer (`chromium`/`playwright`/`wkhtmltoimage`), поэтому визуальные скриншоты нужно делать в окружении с браузером или добавить browser dependency отдельным PR.

## Этап 1 — Расписание mobile redesign

Цель: довести расписание до красивого и устойчивого mobile UX.

1. [ ] Сделать week rail интерактивным: tap по дню скроллит все performer cards к соответствующему day-card.
2. [ ] Добавить визуальный индикатор текущего дня и выбранного дня в week rail.
3. [ ] Добавить компактный режим performer card: ФИО + ближайшая смена + раскрытие недели.
4. [ ] Добавить sticky actions bar на mobile: поиск, роль, дата, обновить.
5. [ ] Разделить empty states: нет исполнителей, нет слотов, ошибка источника CSV, нет зон.
6. [ ] Улучшить manual day-status actions на mobile: full-width buttons и понятные labels.
7. [ ] Добавить `aria-label`/`aria-describedby` для day-card и slot-card.
8. [ ] Добавить smoke-test на наличие mobile schedule rail/card/action структуры.
9. [ ] Добавить visual QA checklist для расписания: 360px, 390px, 430px, tablet.
10. [ ] Если доступен browser renderer, добавить screenshot artifact для schedule mobile.

## Этап 2 — Общая mobile design system

Цель: унифицировать внешний вид и поведение по всему проекту.

1. [ ] Вынести общие mobile tokens в `public/style.css`: spacing, card radius, sticky rail, status chip, bottom actions.
2. [ ] Описать CSS-классы для mobile cards: `.app-mobile-card`, `.app-mobile-rail`, `.app-mobile-actions`.
3. [ ] Привести buttons к единому min-height `44px` и focus-visible стилю.
4. [ ] Привести input/select в filters к единому mobile layout.
5. [ ] Добавить общий helper/class для horizontal chip rail.
6. [ ] Убрать page-specific дубли там, где можно заменить общими классами.
7. [ ] Обновить smoke-tests на запрет новых inline `style=` в изменяемых mobile sections.
8. [ ] Обновить `docs/mobile-ux-checklist.md` как living checklist.
9. [ ] Добавить таблицу соответствия: page → mobile pattern → test.
10. [ ] Зафиксировать DoD для mobile PR: states, accessibility, screenshots/tests.

## Этап 3 — Mobile pages polish

Цель: пройти основные страницы и привести их к единому уровню.

1. [ ] `tasks`: улучшить mobile filters/action panel и сделать import block менее тяжёлым.
2. [ ] `settings`: добавить mobile cards для users/zones вместо широкой таблицы.
3. [ ] `nrp`: проверить mobile action menu, pagination, upload modal и source badges.
4. [ ] `salary`: проверить upload/results cards и подсказки по CSV.
5. [ ] `compensations`: улучшить period picker и CSV action на mobile.
6. [ ] `consumables`: проверить modal form, status select и delete action на 360px.
7. [ ] `red-list`: улучшить filters rail и indicator select touch area.
8. [ ] `report-form`: проверить file input, validation messages и success state.
9. [ ] `report-form-admin`: улучшить filters/pagination/status controls на mobile.
10. [ ] Добавить smoke coverage для каждой страницы, где менялся mobile layout.

## Этап 4 — Backend/API checks для mobile flows

Цель: убедиться, что mobile UI не маскирует backend/API проблемы.

1. [ ] Прогнать `npm test` после каждого mobile PR.
2. [ ] Проверить schedule API contracts: source, range, workers, day-status.
3. [ ] Проверить permission denied flows на mobile actions.
4. [ ] Проверить CSV export/download actions на mobile controls.
5. [ ] Проверить upload limits и ошибки на публичной форме.
6. [ ] Проверить loading/retry states при 500/403/401/429.
7. [ ] Добавить недостающие contract tests только там, где UI выявил пробел API.
8. [ ] Проверить, что heatmap tests не менялись и проходят как baseline.
9. [ ] Проверить, что health/readiness не деградировали после UI changes.
10. [ ] Обновить runbook, если появился новый ручной mobile QA step.

## Этап 5 — Visual QA и релизная готовность

Цель: сделать mobile redesign проверяемым перед релизом.

1. [ ] Подготовить manual QA сценарий для schedule mobile: поиск, роль, дата, refresh, day-status edit.
2. [ ] Подготовить manual QA сценарий для CRUD pages: tasks/settings/finance/red-list.
3. [ ] Подготовить manual QA сценарий для uploads: NRP/report-form/salary.
4. [ ] Добавить список viewport targets: 360×800, 390×844, 430×932, 768×1024.
5. [ ] Добавить browser screenshot workflow, если окружение позволит.
6. [ ] Проверить контраст/читабельность статусов и chips.
7. [ ] Проверить scroll traps: modal, horizontal rails, page scroll.
8. [ ] Проверить focus restore после modal close.
9. [ ] Проверить отсутствие новых inline handlers/styles.
10. [ ] Выпустить mobile redesign release notes с known limitations.

## Ближайшие 10 задач

Статус на 2026-05-16: старт новой карты, приоритет — расписание.

1. [ ] Сделать интерактивный week rail в расписании.
2. [ ] Добавить active/today marker для дней расписания.
3. [ ] Улучшить performer mobile cards и compact/expanded режим.
4. [ ] Добавить sticky mobile actions bar для schedule controls.
5. [ ] Улучшить mobile empty/error states расписания.
6. [ ] Улучшить mobile day-status edit flow.
7. [ ] Добавить accessibility labels для day/slot cards.
8. [ ] Расширить `scheduleFrontend.smoke.test.js` под новые mobile interactions.
9. [ ] Обновить `docs/mobile-ux-checklist.md` после schedule polish.
10. [ ] Прогнать backend/API suite без изменений heatmap и записать результаты в PR.

## Definition of Done

- `npm test` проходит.
- Heatmap-файлы не изменены.
- Для mobile layout есть smoke/coverage test.
- Для perceptible web UI change есть screenshot или явное объяснение, почему в окружении нет renderer.
- На mobile нет новых inline `onclick`, browser `alert/confirm`, несанкционированных `style=`.
- Loading/error/empty states видны без desktop-only cues.
