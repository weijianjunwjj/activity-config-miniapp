# Decision Log

## [0.2.0-alpha.1] - 2026-05-28

### Decided

- Registry disposed-reuse is fixed with a two-layer defense: `definePageScope`
  rebuilds when a cached scope is already disposed, and `$destroy` self-evicts
  only when `registry.get(id) === scope`. Commit: `44c2bf2`.
- The disposed-reuse change is classified as a bugfix, not a breaking change:
  active cached scopes are still reused as before, while dead scopes are no
  longer returned. Commit: `44c2bf2`.
- The uni-app adapter path is locked to manual lifecycle plus context getter:
  `lifecycle: 'manual'` lets the adapter drive `$init/$enter/$leave/$destroy`,
  and `options.context` / `$getContext()` carries route query lazily. Commits:
  `4b11330`, `9544e31`.

### Deferred

- D-4 keyed instance / concurrent same-id scopes remains deferred. The
  disposed-reuse fix does not implement routeSignature-based rebuild for active
  same-id scopes. Commit context: `44c2bf2`.
