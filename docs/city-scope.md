# City-scoped access

The application stores a per-user `cityScope` in `app_users.city_scope_json`.

- Admins with an empty city list can see all cities.
- Managers/viewers with an empty city list default to `Москва` so existing users do not automatically see future cities.
- Admins can edit the city list on the Settings page as a comma-separated list, for example `Москва, Санкт-Петербург`.
- Module permissions still control which sections a user can open; `cityScope` limits the data returned inside supported modules.

City filtering is currently applied to:

- report form submissions: list, CSV export, status changes, and delete checks;
- heatmap operation aggregation;
- salary CSV upload/calculation.

When adding a module that contains city/region data, use `cityScopeForQuery`, `canAccessCity`, or `filterRowsByUserCity` from `services/authService.js` instead of trusting only frontend filters.
Related planning: `docs/city-roadmap-2026-05.md`.
