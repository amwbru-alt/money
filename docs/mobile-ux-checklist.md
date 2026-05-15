# Mobile UX Checklist (Project-wide)

- [ ] Header + sidebar controls are reachable with one hand (<=768px).
- [ ] All filter panels collapse to one column on mobile.
- [ ] Primary action buttons are full-width on mobile where forms are long.
- [ ] Tables have card-view fallback or horizontal-safe rendering.
- [~] Loading/empty/error states are visible without desktop-only cues. Tasks, settings and schedule now have retry/loading/source diagnostics; remaining legacy tables still need card/empty review.
- [ ] No browser `alert/confirm` in critical flows.
- [~] Modals close by backdrop + `Esc` and focus is restored. Tasks modal is covered; settings has no modal/drawer flow yet.
- [ ] Touch targets are at least 44px high.
- [x] Query state survives refresh/back navigation.
- [x] Retry action exists for network-backed lists.


## 2026-05-15 iteration notes

- Tasks: table actions use delegated handlers, mutating buttons expose loading states, modal supports backdrop/`Esc` close and focus return.
- Settings: user and zone actions use delegated handlers; zone add/delete loading states are covered by smoke tests.
- Salary, schedule and tasks now have frontend smoke tests to prevent accidental inline handler regressions.
- Schedule: mobile summary/card list remains available, source diagnostics show local/remote/cache/fallback CSV status, and the retry button is exposed when the source falls back or errors.
- Next mobile follow-up: replace remaining horizontally-scrolled large tables with true card fallbacks where workflows require heavy mobile usage.
