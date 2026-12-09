# Cron Control 0.7.0

This release adds explicit closure for result review sessions, acknowledgement
for operational signals, and the failure-review/one-shot retry work that was
already on `main` before this change. It is a plugin-only change; no Hermes
core, Gateway, scheduler, CLI, Desktop, or bundled file is modified.

## Result review resolution

- A result review session can call the existing `cron_control_review` tool with
  `action: "followup_resolve"`, `case_id`, and `resolution: "resolved"`.
- The server verifies the caller's session/conversation binding, the case
  state, the current `follow_up` verdict, and the stored evidence digest before
  writing anything. The write is one transaction: `result_handled`,
  `followup_resolutions`, and the case payload.
- Session end, session reap, or a final assistant message is not a resolution
  signal. An explicit operator confirmation is required.
- Legacy cases without a stored evidence digest are refused and must use the
  manual handled button.
- The result detail shows the session state and provenance, and keeps a
  one-click **Mark handled** fallback on the result row and in the session
  banner. **Undo handled** reopens only the queue. `result_handled.source`
  distinguishes `session` from `manual`, so an undone or manually re-handled
  result never shows stale session-confirmed provenance.
- The tool rejects delegated subagent tasks and plugin-fork turns, including a
  child that inherited the parent conversation id. The service rechecks the
  case state inside its write transaction and preserves the first audit row on
  an idempotent repeat.
- `cron_followup_resolve_v1` is advertised only when the review tool is ready;
  otherwise the brief points to the manual button.

## Operational issue acknowledgement

- Each operational signal gets a deterministic fingerprint from stored
  evidence (`code`, `level`, `run`, `at`, `count`, `category`).
- `issue_ack` records or clears acknowledgement for 1–8 exact fingerprints of
  one job. A stale fingerprint returns `issue_stale`; acks for signals that no
  longer exist are pruned.
- Acknowledgement writes only `issue_acks`. It never changes `jobs.json`,
  delivery settings, result handled state, or `project_insights` signals.
- The **Operational issues** tab gets **Needs review**/**Handled** filters,
  per-signal and row-level acknowledgement, an optional 200-character review
  note in the confirmation dialog, a high-priority warning, and a count of
  unacknowledged signals. Older Gateways without `cron_issue_ack_v1` keep only
  the priority filters and the `all` default.
- A new failure occurrence, changed count/category, or changed overdue time
  creates a new fingerprint and reopens the item.

## Compatibility and verification

- Plugin version: `0.7.0`; `requires_hermes` remains `>=0.23.1`.
- Python tests: 132 tests pass against the installed Hermes 0.23.6 runtime and
  against a clean Hermes 1.0.0 source checkout using the same test harness.
- UI tests (`tests/ui/run.mjs`) pass against the Desktop SDK fixture, including
  the new `ISSUE_ACK_UI_OK` path and the result-review banner/row fallback.
- Hermes 1.0.0 `plugin_validate` on this directory returns OK. It reports the
  known private-core-import warning and a capability-probe warning because the
  probe runs as its own recorder plugin id, while `register()` intentionally
  returns unless `ctx.plugin_id == "cron-control"`; the real default-profile
  registration path is unchanged.
- The new wire features are `cron_followup_resolve_v1` and
  `cron_issue_ack_v1`. The UI gates the new controls on those flags; older
  Gateways keep the old result/issue controls and do not receive the new ops.

## Known limitations

- The Desktop host still creates the review session and submits the first
  message in separate calls. The plugin revalidates at launch/bind and at
  resolution, but there is no single atomic host authorization.
- Automatic session-end resolution is intentionally not implemented. Parseable
  final-message heuristics were rejected as self-report.
- Acknowledgement is a local review record, not a health or delivery fix.
- The plugin uses private Hermes core imports; a future core release may
  require a compatibility update even though 1.0.0 currently works.
