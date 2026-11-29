# Security and data scope

Cron Control is a Windows-only Hermes Desktop plugin. It is designed for the
same-user local `default` Gateway and has no remote-Gateway mode.

## What it reads

- Scheduled-job definitions for every local Hermes profile visible to the
  local `default` profile.
- Retained execution history, result file metadata, and the local notification
  preference store.
- The configured provider/model route only when the operator explicitly opens
  and confirms AI diagnosis.

No task prompts, result bodies, credentials, cookies, or state databases are
sent to a telemetry service. The plugin does not include telemetry, a
self-updater, or a credential store. The only local preference it stores is
the UI language choice (`en` or `ko`) in plugin-scoped storage.

## What it writes

- A job definition, pause/resume state, manual-run request, stop request, or
  deletion only after an explicit user action and revision check.
- The plugin-owned completion-notification preference store.
- `cron.model` and `cron.model_provider` in the selected profile's
  `config.yaml` only through the explicit **Cron defaults** save.
- A bounded, read-only diagnosis prompt may be sent to the operator's configured
  model when AI diagnosis is explicitly confirmed. It contains anonymized
  references, profile-group numbers, error categories, minute-level times, and
  counts; not original prompts, result text, raw errors, job names, or job IDs.
  The configured provider may bill for that request.

## Trust boundary

The dashboard backend requires a same-user native HTTP grant for the local
`default` profile, a loopback peer, and no browser `Origin`. It does not grant
session RPC, remote tokens, browser login, or access to another profile's
credentials. Desktop settings and review sessions remain subject to Hermes's
normal approval policy.

## Private Hermes imports

The plugin currently imports Hermes core modules that are not part of the
public plugin SDK (for example `hermes_cli.plugin_isolation`,
`hermes_cli.web_server_cron`, and `cron.jobs`). These imports are required for
the native dashboard and are a compatibility risk across Hermes releases. A
Hermes upgrade can break the plugin; validate it after upgrading and report the
exact Hermes version when filing an issue.

## Reporting

Please open a private security report for vulnerabilities rather than putting
credentials or personal data in a public issue.
