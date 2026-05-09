# NRP maintenance quick notes

## Export
- `GET /api/nrp/download` without `tab` exports all records.
- `q` filters export by text query.

## Migration JSON -> MySQL
- Dry-run: `npm run migrate:nrp-json -- --dry-run`
- Real run: `npm run migrate:nrp-json`

## Tests
- Full: `npm test`
- NRP only: `npm run test:nrp`

- JSON dry-run: `npm run migrate:nrp-json:jsondry`
