# Mobile UX Checklist (Project-wide)

- [x] Header + sidebar controls are reachable with one hand (<=768px) on actively changed pages.
- [x] All updated filter panels collapse to one column on mobile.
- [x] Primary action buttons are full-width on mobile where forms are long.
- [x] Tables have card-view fallback or horizontal-safe rendering on changed modules.
- [x] Loading/empty/error states are visible without desktop-only cues for tasks, settings, schedule, finance pages and report-form admin.
- [x] No browser `alert/confirm` in critical changed flows; use `AppUI.confirmDanger`.
- [x] Modals close by backdrop + `Esc` and focus is restored where modal/drawer flows exist.
- [x] Touch targets are at least 44px high for updated action buttons.
- [x] Query state survives refresh/back navigation.
- [x] Retry action exists for network-backed lists.

## 2026-05-16 frontend hardening closure

- Tasks: delegated table actions, loading/error/empty rows, `aria-live` status messages, retry row, modal `Esc` close and focus return are covered by smoke tests.
- Schedule: mobile view now has a sticky week rail, performer cards, horizontally scrollable day chips and compact slot/off-day cards instead of forcing the desktop sticky table onto small screens.
- Settings: user/zone tables use delegated actions, mutating buttons use `withApiAction`, status messages have `aria-live`, and no inline handlers are allowed by smoke tests.
- Consumables/red-list: finance tables use mobile-safe card labels, delegated table actions, no inline handlers, loading/error states and rollback for optimistic status updates.
- Report-form admin: page status/toast areas expose `aria-live`, and upload/admin states are covered by smoke/coverage tests.
- Remaining frontend work should focus on broader legacy render extraction, not the closed roadmap hardening gates.

## 2026-05-15 iteration notes

- Tasks: table actions use delegated handlers, mutating buttons expose loading states, modal supports backdrop/`Esc` close and focus return.
- Settings: user and zone actions use delegated handlers; zone add/delete loading states are covered by smoke tests.
- Salary, schedule and tasks now have frontend smoke tests to prevent accidental inline handler regressions.
- Schedule: mobile summary/card list remains available, source diagnostics show local/remote/cache/fallback CSV status, and the retry button is exposed when the source falls back or errors.
- Next mobile follow-up: replace remaining horizontally-scrolled large tables with true card fallbacks where workflows require heavy mobile usage.
