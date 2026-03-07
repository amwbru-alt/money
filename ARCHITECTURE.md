# Архитектура проекта (масштабируемый каркас)

## Backend
- `src/api/*` — доменные API-модули (budget/expenses/goals/limits/payments/stats).
- `src/routes/pages.config.js` — реестр web-страниц (путь, шаблон, title, pageId).
- `src/routes/web.js` — универсальный рендерер страниц через реестр.
- `src/app.js` — сборка приложения и подключение middleware/роутов.

> Как добавить новую страницу:
1. Создать EJS-шаблон в `views/pages`.
2. Добавить описание страницы в `src/routes/pages.config.js`.
3. При необходимости подключить отдельный frontend-модуль через `AppCore.registerPageModule(pageId, initFn)`.

## Frontend
- `public/js/core/notifications.js` — единый `NotificationCenter`.
- `public/js/core/app-core.js` — `AppCore` (реестр модулей страниц + общие сервисы).
- `public/script.js` — модуль страницы Dashboard (зарегистрирован в `AppCore`).

## Принципы расширения
- Новая функциональность добавляется модульно: отдельный API + отдельный UI-модуль.
- Уведомления только через `showNotification` (внутри использует `AppCore.notifications`).
- Страницы маршрутизируются декларативно через `pages.config.js`, а не через разрозненные `app.get(...)`.
