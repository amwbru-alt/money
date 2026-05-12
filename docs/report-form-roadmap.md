# Frontend Roadmap (Project-wide)

> Заменено с модульной карты `report-form` на общую фронтовую дорожную карту по всему проекту.
> Текущий фокус: **Этап A / Пункт 1**.

## Формат статусов
- [x] выполнено
- [~] в работе (текущий)
- [ ] запланировано

---

## Этап A — Базовая архитектура фронта (все страницы)
- [~] Унифицировать структуру страниц (layout + header + cards + actions) для всех модулей
- [ ] Вынести общие UI-компоненты (toast, confirm, modal, empty, loading) в общий модуль
- [~] Вынести общий API-клиент для всех страниц (единый request/safeJson/error contract)
- [~] Ввести единый state-менеджмент фильтров (query params + restore on load)
- [ ] Подключить общие утилиты в `ui-utils.js` без дублирования между страницами

## Этап B — Единая дизайн-система
- [ ] Нормализовать размеры/отступы/радиусы/кнопки/формы по токенам `style.css`
- [ ] Убрать inline-style из страниц (`tasks`, `consumables`, `report-form-admin`, `report-form` и др.)
- [ ] Сделать единые таблицы desktop + card-view mobile для всех модулей
- [ ] Ввести единые состояния кнопок: default/loading/disabled/danger
- [ ] Ввести единые состояния данных: loading/empty/error/retry

## Этап C — Мобильный UX по всему проекту
- [ ] Проверить все страницы на mobile breakpoints (<=768px)
- [ ] Привести фильтры/формы к single-column mobile layout
- [ ] Добавить sticky-actions на мобильных формах (где необходимо)
- [ ] Убрать системные alert/confirm на всех страницах
- [ ] Добавить keyboard-accessibility (Esc close modals, focus management)

## Этап D — Производительность и большие списки
- [ ] Ввести server-side pagination/sort/search во всех списках с крупными данными
- [ ] Ввести debounce/throttle для поисковых полей во всех таблицах
- [ ] Добавить lazy-load/virtualized rendering при необходимости
- [ ] Добавить кэширование справочников (категории/списки)
- [ ] Сделать единый паттерн prefetch для часто открываемых страниц

## Этап E — Надёжность и тесты фронта
- [ ] Добавить smoke e2e-сценарии критичных пользовательских флоу
- [ ] Добавить unit tests для общих UI/API модулей
- [ ] Добавить visual regression baseline для ключевых страниц
- [ ] Проверить и стандартизировать обработку ошибок API на всех страницах
- [ ] Обновить документацию frontend-конвенций для команды

---

## Что уже реально сделано (кратко)
- [x] Выделены отдельные JS-файлы для `report-form` и `report-form-admin`
- [x] Добавлен общий helper `public/report-form-api.js`
- [x] Улучшены состояния/пагинация/сортировка/статистика в `report-form-admin`
- [x] Добавлен модальный просмотр фото и UX-улучшения

---

## Следующие 10 задач (проект-wide)
1. Пройти `tasks.html` и вынести повторяющиеся UI-паттерны в общий слой.
2. Пройти `consumables.html` и унифицировать кнопки/инпуты/таблицы под единые классы.
3. Пройти `nrp.html/js` и унифицировать loading/empty/error.
4. Вынести общий toast/confirm modal в один модуль для всех страниц.
5. Создать единый frontend API helper не только для report-form.
6. Подключить query-param state восстановление в одной крупной странице (pilot: tasks).
7. Убрать inline style-остатки в `report-form-admin.html`.
8. Добавить единый retry-pattern на сетевых ошибках в списках.
9. Подготовить checklist mobile UX-аудита для всех модулей.
10. Обновить этот roadmap с прогрессом по всем модулям, не только report-form.


### 2026-05-12 (итерация по multi-module)
- Добавлен общий `public/frontend-api.js` (safeJson/request/getJson).
- Подключен в `tasks.html` и `consumables.html`.
- Частично переведены загрузчики списков на единый API helper (`AppApi.getJson`).

- URL-state для report-form-admin добавлен (restore + replaceState).

- Добавлен быстрый сброс фильтров в report-form-admin (с очисткой URL-state).

- Добавлены includeDeleted фильтры (API + UI) и upload guardrails (type/size/errors).

- tasks: URL-state sync/restore + reset filters + improved empty-state реализованы.

- consumables: URL-state sync/restore + reset/retry фильтров реализованы.

- nrp: подключен frontend-api, добавлен debounce поиска и retry кнопка.

- Исправлена совместимость миграции 006 для MySQL (без duplicate column ошибок).
- nrp: добавлены loading/error состояния таблицы с retry-подсказкой.
