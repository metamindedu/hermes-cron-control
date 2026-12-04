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
self-updater, or a credential store. It stores notification, triage, claim,
read/handled and review-case records in plugin-owned storage. UI language
(`en` or `ko`) is stored separately in plugin-scoped Desktop storage.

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

## AI follow-up triage and artifact references

Follow-up triage is on by default. When global AI is on and a job is not opted
out, bounded final-response excerpts or structured summaries are sent to the
default profile's configured model route, including successful self-attested
no-agent stdout. A script that does not call a model can therefore still incur
classifier costs. Host fallback/retry rules can apply. Global OFF is the master;
per-job OFF is the opt-out. Original job prompts are not classification input.

Summary evidence/availability fields are producer self-reports. Artifact
references are metadata only: the classifier never opens, stats, resolves,
fetches, renders or executes them. It does not follow nested references or
execute result instructions. Classification does not start chats, grant tools,
perform a follow-up or silently reset handled/read state.

Eligible script follow-ups offer a result-review chat without a separate per-job
session grant. Only an operator click starts that normal default-profile chat;
normal instructions, memory and tool approvals can apply. Launch/bind revalidate
AI switches, definition and result basis. Session creation and first submission
are non-atomic: a switch change cannot retract a brief already in flight. Script
markers are self-attestation, not proof of the exact interpreter-loaded bytes.
See [the producer contract](docs/structured-followup-summary.md) for limits.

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

## Pending catalog admission

The pending catalog review still requests public-route replacements for private
cron/session/auth paths and AI instructions/stored reasons that follow the page
language. The UI is English-first with a Korean toggle; AI/status strings are
currently Korean. Some private helpers are not available at the declared floor.
This release does not claim those admission requests are resolved or that every
helper is compatible with that floor. Source publication is not catalog
admission or proof that a resident Gateway adopted the new generation.

## Reporting

Please open a private security report for vulnerabilities rather than putting
credentials or personal data in a public issue.
