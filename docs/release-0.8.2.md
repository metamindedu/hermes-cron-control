# Cron Control 0.8.2

This release routes **automatic result follow-up classification** through the
default profile's cron model instead of the chat/main model. Plugin-only; Hermes
core code is unchanged.

## What changed

- Automatic triage reads `cron.model` and `cron.model_provider` from the default
  profile and uses that route for classification.
- A blank cron model falls back to `model.default`; setting only
  `cron.model_provider` uses the main model with that provider, matching Hermes's
  cron model resolution.
- The route is exposed through a plugin-owned auxiliary task
  (`cron_control_triage`), so no `plugins.entries.cron-control.llm` override grant
  or credential access is required. The plugin re-registers the task defaults
  when the cron route changes.
- An existing `auxiliary.cron_control_triage` block is treated as an explicit
  operator override, because plugin auxiliary-task configuration still wins over
  registration defaults.
- AI diagnosis and diagnosis sessions continue to use the main/fallback route.
- The diagnostic card now shows the cron route actually used for triage, and
  the settings text explains the separation.

## Verification

- 145 Python tests pass against Hermes 0.23.6 (`PYTHONPATH=..`,
  `HERMES_AGENT_ROOT=…/hermes-agent`).
- Runtime discovery/registration passed on the installed Hermes 1.0.0 Gateway;
  the reloaded plugin is listed as 0.8.2.
- Desktop UI fixture and `node --check desktop/plugin.js` are run after the
  asset change.

## Not changed

- Hermes core, gateway, scheduler, CLI, Desktop, and bundled files.
- The default-profile scope gate, safety checks, per-job AI opt-out, and global
  AI opt-out.
- Retry behavior remains absent until Hermes exposes a public one-shot re-arm
  route.
