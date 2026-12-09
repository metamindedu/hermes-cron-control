# Cron Control 0.8.1

This is the verification-blocker fix for 0.8.0. Plugin-only.

## Fixes

- `Workflow._delegated` now always consults the host lineage signal before
  refusing a conversation-id fallback. Unknown lineage (`None`) and an
  explicit delegated/fork signal (`True`) both refuse the fallback; exact
  session binding remains available when lineage is unknown.
- `register()` captures lineage as `True` when either host signal is positive,
  `None` when either signal is unavailable, and `False` only when both signals
  are present and negative.
- `set_defaults` preserves `host_contract_unavailable` and
  `host_contract_changed` instead of collapsing them into
  `config_unavailable`.
- The defaults screen falls back to the raw config's model provider when
  `/api/profiles` omits it.
- Korean and English UI error catalogs include `default_profile_required` and
  `host_contract_changed`.
- Added regression tests for unknown/delegated lineage without a task id,
  host-contract config failures, and the lineage signal matrix.

## Verification

- 143 Python tests pass against Hermes 0.23.6 and a clean 1.0.0 source
  checkout.
- Desktop UI suite passes; `hermes plugins validate` has zero private-import
  warnings; catalog validator remains clean.
- Floor and default-profile scope from 0.8.0 remain unchanged.
