# Cron Control 0.7.2

This is the final catalog-admission delta over 0.7.1. It adds page-language
instructions to the AI diagnosis call and documents the host-isolation boundary.
No Hermes core, Gateway, scheduler, CLI, Desktop, or bundled files are changed.

## Changes

- The AI diagnosis prompt now appends the same English/Korean page-language
  instruction as triage, failure review, and diagnosis-session briefs.
- Public job/config handler calls require `plugins.isolation: in_process` (the
  default). With `host` isolation, the plugin API runs in a separate host
  without the main dashboard router; mutations and cron-default writes fail
  closed with `host_contract_unavailable`.
- The 0.7.1 public-route and language changes remain unchanged.

## Verification

- 133 Python tests pass against Hermes 0.23.6 and a clean Hermes 1.0.0 source
  checkout.
- The Desktop UI fixture passes and the catalog entry validates with zero
  errors/warnings.
- The exact source commit and catalog `sha:` are updated together; source
  publication does not activate a resident Gateway.
