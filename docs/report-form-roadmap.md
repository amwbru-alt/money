# Roadmap: Report Form Module

> Текущий статус: **Итерация 6 / Шаг 3**

## Формат
- [x] выполнено
- [~] в работе (текущий шаг)
- [ ] запланировано

## Этап 1 — База и API
- [x] Миграции `004/005/006` (submissions, config, guardrails)
- [x] DB service (`insert/list/getConfig/saveConfig/deleteSubmission`)
- [x] Публичные endpoint'ы формы без авторизации
- [x] Static-раздача `/uploads`
- [x] Soft-delete и `updated_at` в submissions

## Этап 2 — Админка и UX
- [x] Вынесение JS в `public/report-form-admin.js`
- [x] Вынесение стилей в `public/style.css`
- [x] Модалка просмотра фото
- [x] Удаление заявок из UI
- [x] Статистика по категориям
- [x] Фильтр периода статистики (7/30/всё)
- [x] Сортировка статистики + click-to-filter
- [x] Замена `alert/confirm` на toast + confirm modal

## Этап 3 — Производительность списка
- [x] Server-side сортировка в `/report-form/submissions`
- [x] Server-side пагинация (`limit/offset`)
- [x] UI контролы сортировки и пагинации
- [x] Статус страницы (`N / M`)
- [x] Блокировка next на последней странице
- [~] Loading/empty/error states таблицы и статистики  ← **ТЕКУЩИЙ ПУНКТ**
- [ ] Debounce поиска
- [ ] URL-sync фильтров/страницы
- [ ] Восстановление state из URL

## Этап 4 — Надёжность и тесты
- [ ] MIME/size валидация upload на backend
- [ ] Единый формат ошибок upload
- [ ] Integration tests для report-form API
- [ ] Unit tests для `services/reportFormDb.js`
- [ ] Smoke-сценарии mobile/desktop

---

## Журнал выполнения

### 2026-05-12
- Добавлены пагинация и сортировка на backend (`routes/reportForm.js`, `services/reportFormDb.js`).
- Добавлены UI-контролы пагинации/сортировки на `/report-form-admin`.
- Добавлены toast/confirm-компоненты вместо системных popup.
- Добавлен фильтр периода статистики и сортировка статистики.
- Добавлен click-to-filter по категории из статистики.

## Следующие 10 задач
1. Loading placeholder таблицы при `loadRows()`.
2. Loading placeholder статистики при `loadRows()`.
3. Unified empty-state для таблицы.
4. Unified empty-state для статистики.
5. Error-state с retry-кнопкой.
6. Debounce для поля `q`.
7. URL sync: `q, category, from, to, page, sortBy, sortOrder`.
8. Инициализация фильтров из URL.
9. Escape-клавиша закрывает confirm/photo modal.
10. Мини smoke-test пагинации/сортировки.
