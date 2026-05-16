# Operations runbook

Обновлено: 2026-05-16

## Health и readiness

- `GET /health` проверяет приложение, доступность БД, состояние миграций, доступность путей `data/` и `uploads/`, а также in-memory counters наблюдаемости; endpoint не создаёт отсутствующие директории и не раскрывает абсолютные пути.
- `GET /ready` использует те же read-only проверки и возвращает `ready: true`, только если все обязательные проверки зелёные.
- Каждый HTTP-ответ содержит `X-Request-Id`; входящий `X-Request-Id` переиспользуется, иначе генерируется новый.
- Завершение каждого запроса логируется одной JSON-строкой с `requestId`, методом, путём, статусом и длительностью.

## Structured logs

Ищите события по полям:

- `message=http_request` — итог запроса.
- `message=operation_duration` — длительность CSV parsing/upload операций.
- `operation=csv.parse_buffer` / `csv.parse_file` — парсинг CSV.
- `operation=salary.upload`, `nrp.upload`, `nrp.upload_preview`, `report_form.upload_submit` — upload flow.

## Мониторинг security/audit сигналов

Минимальный набор алертов:

1. `checks.observability.counters.failedLogins` растёт быстрее обычного baseline.
2. `checks.observability.counters.loginRateLimited` больше 0 за короткое окно.
3. `checks.observability.counters.auditWriteFailures` больше 0.
4. `/ready` возвращает HTTP 503.
5. `/health` показывает `checks.migrations.pending` не пустым после деплоя или сообщает `schema_migrations table is missing`.

## Восстановление БД и uploads

1. Зафиксировать `requestId` проблемных запросов, время инцидента и релизный commit.
2. Остановить mutating-трафик, если есть риск дальнейшей порчи данных.
3. Снять копию текущей БД и `uploads/` перед восстановлением для последующего разбора.
4. Восстановить БД из последнего проверенного backup.
5. Восстановить `uploads/` из backup той же временной точки; если backup uploads старше БД, пометить заявки с отсутствующими файлами для ручной проверки.
6. Запустить миграции/приложение на восстановленной копии.
7. Проверить `GET /health`, `GET /ready`, логин, NRP, расписание, публичную форму и выгрузки CSV.
8. Вернуть mutating-трафик и продолжить мониторинг 5xx/audit failures минимум 30 минут.

## Checklist миграций

1. Миграция должна быть идемпотентной или иметь безопасные guards (`IF NOT EXISTS`, проверки колонок/индексов).
2. Для destructive changes нужен отдельный backup и reverse-план.
3. Перед деплоем проверить порядок файлов в `migrations/` и отсутствие конфликтующих номеров.
4. После деплоя проверить `/health` → `checks.migrations.pending` должен быть пустым.
5. Если миграция упала, не повторять вручную без фиксации фактического состояния схемы.
