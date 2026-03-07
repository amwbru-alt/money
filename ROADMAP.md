# Roadmap: переход к полноценному Telegram Mini App проекту

## Цель
Сфокусировать продукт только на Telegram Mini App: убрать legacy-бот-флоу, структурировать backend/frontend и перейти на серверный рендеринг через EJS-шаблоны.

## Этап 1 — Базовая стабилизация (сделано)
- [x] Убрана инициализация «обычного» Telegram-бота из entrypoint.
- [x] API оставлено только с Telegram Mini App авторизацией по `initData`.
- [x] Удалён fallback `x-telegram-user-id`, чтобы не обходить Mini App авторизацию.
- [x] Главная страница переведена с статического HTML на EJS view.
- [x] Вынесены web routes в отдельный модуль (`src/routes/web.js`).

## Этап 2 — Архитектурное разделение
- [ ] Разделить API по слоям: `routes -> services -> repositories`.
- [x] Ввести модульный каркас страниц (registry) для масштабирования UI и новых страниц.
- [ ] Вынести SQL из route handlers в отдельные repository-модули.
- [ ] Ввести единый формат ошибок и middleware логирования/трейсинга.
- [x] Ввести единую систему уведомлений на фронтенде (NotificationCenter/AppCore).
- [ ] Добавить `.env.example` и централизованную валидацию конфигурации.

## Этап 3 — Mini App UX и безопасность
- [ ] Добавить страницу ошибки авторизации в EJS (если Mini App открыт вне Telegram).
- [ ] Реализовать graceful refresh `initData` и мягкую деградацию UI.
- [ ] Добавить rate limiting на чувствительные эндпоинты (`/api/*`).
- [ ] Добавить аудит-лог по действиям пользователя в отдельную таблицу.

## Этап 4 — Качество и поддержка
- [ ] Добавить автоматические тесты API (auth, user isolation, critical flows).
- [ ] Добавить smoke-тест рендера EJS + health-check.
- [ ] Настроить CI: lint + tests + node check.
- [ ] Обновить документацию деплоя Mini App (без polling/webhook бота).

## Критерии завершения
- Проект запускается как Mini App backend + web client без Telegraf/polling сценариев.
- Все пользовательские данные изолированы по Telegram user id.
- UI отдается через EJS-шаблоны, API закрыто Mini App авторизацией.
