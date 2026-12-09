# Cron Control 0.8.0

Phase 1 of the post-0.7.3 remediation. Plugin-only; no Hermes core changes.

## Compatibility and boundary

- Minimum Hermes is now `>=0.23.6`, the oldest runtime exercised by the test
  matrix. Hermes 0.23.1 is no longer claimed.
- The dashboard route refuses a named-profile scope with
  `403 default_profile_required`. The check uses only public
  `hermes_constants`; the private native-principal/gateway-peer reads remain
  removed.
- Public job/config handler calls still require
  `plugins.isolation: in_process`. In `host` isolation writes fail closed with
  `host_contract_unavailable`; a hosted read-only mode and banner are deferred.

## Public surfaces

- Pydantic request models are obtained from each public route's own `body`
  parameter via `inspect.signature`; production no longer imports
  `hermes_cli.web_models`.
- Profile inventory and main model/provider metadata use public
  `GET /api/profiles`; `hermes_yaml` is no longer imported.
- Fallback-route disclosure uses a plugin-local parser of
  `fallback_providers`/`fallback_model`; `hermes_cli.fallback_config` is no
  longer imported.
- Review-tool policy uses public `tools.registry`; `toolsets.resolve_toolset`
  is no longer imported.
- Delegated/fork lineage uses `ctx.in_delegated_child()`/`ctx.fork_origin()`
  when the running host exposes them, and otherwise treats lineage as unknown
  (conversation-id fallback is refused; exact session binding still works).
- `profiles/default` cannot shadow the real default profile during fallback
  inventory scanning.

## Language

- Korean follow-up instructions end with a Korean answer-language sentence.
- Existing page-language fixes (diagnosis cache, follow-up brief, triage
  fallback, rule reasons, UI reverse translation) remain.

## Verification

- 135 Python tests pass against Hermes 0.23.6 and a clean Hermes 1.0.0 source
  checkout.
- `hermes plugins validate` has zero private-import warnings; its capability
  probe passes on the installed runtime.
- Catalog validator remains clean after re-pinning.

## Deferred by decision

- Hosted read-only UI/banner and `cron.manage` bridge.
- Durable manual-run receipts and reconciliation.
- Cross-profile duplicate-id guard and TOCTOU audit.
- Stored reason-code schema/migration.
- Any retry/duplicate job feature. `retry` remains absent; same-job run recovery
  needs an upstream public re-arm/queue route.
