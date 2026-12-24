# Security and data scope

Cron Control is a Windows-only Hermes Desktop plugin. It is designed for the
same-user local `default` Gateway and has no remote-Gateway mode.

## What it reads

- Scheduled-job definitions for every local Hermes profile visible to the
  local `default` profile.
- Retained execution history, result file metadata, and the local notification
  preference store.
- The cron model route (`cron.model`/`cron.model_provider`) used for automatic
  result triage, and the configured provider/model route when the operator
  explicitly opens and confirms AI diagnosis. Only provider/model labels are
  read; credentials remain host-owned.

No task prompts, result bodies, credentials, cookies, or state databases are
sent to a telemetry service. The plugin does not include telemetry, a
self-updater, or a credential store. It stores notification, triage, claim,
read/handled and review-case records in plugin-owned storage. UI language
(`en` or `ko`) is stored separately in plugin-scoped Desktop storage.

## What it writes

- A job definition, pause/resume state, manual-run request, stop request, or
  deletion only after an explicit user action and revision check.
- The plugin-owned completion-notification preference store.
- `cron.model` and `cron.model_provider` in explicitly confirmed local profiles'
  `config.yaml` only through **Cron defaults** save. Opening or selecting from
  the model menu does not save a setting. Batch save accepts named targets only,
  compares each revision before its public config write, and verifies each
  result by reading it back. This is not a multi-profile transaction or an atomic
  compare-and-set against competing core writes; results can be partial.
- A bounded, read-only diagnosis prompt may be sent to the operator's configured
  model when AI diagnosis is explicitly confirmed. It contains anonymized
  references, profile-group numbers, error categories, minute-level times, and
  counts; not original prompts, result text, raw errors, job names, or job IDs.
  The configured provider may bill for that request.

## Review sessions and local results

Failure and diagnosis sessions require the exact restricted review toolset.
Failure review permits only bounded inspection. Diagnosis can propose a limited
change; applying it requires separate approval in Cron Control. This is distinct
from a successful result's **Result review session**, an ordinary chat described below.

**View body** requests only the framed final response or recognized script
result. It does not redact sensitive data already inside that result. The
explicit archive view and the legacy `report` API can include prompts and skill
text. Both views check the same owner, job and file and, when supplied, run link.
The viewer does not change the evidence, AI switches or handled state.

## AI follow-up triage and artifact references

Follow-up triage is on by default. When global AI is on and a job is not opted
out, bounded final-response excerpts or structured summaries are sent to the
default profile's cron model route (`cron.model`/`cron.model_provider`, falling
back to the main route when blank), including successful self-attested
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

The dashboard route relies on the host's normal plugin-route authentication.
The plugin adds a public-surface scope check: the effective `HERMES_HOME` must
equal the default profile root, otherwise it returns
`403 default_profile_required`; named-profile requests cannot read or mutate
all local profiles through this backend. Job and config handler calls still
require `plugins.isolation: in_process` (the default); under `host` isolation
the plugin API runs in a separate host without the main dashboard router, so
writes fail closed. The host does not grant this plugin additional session RPC,
remote tokens, or access to another profile's credentials. Desktop settings and
review sessions remain subject to Hermes's normal approval policy.

The 0.9.2 Desktop UI delegates creation, basic editing, and deletion to
Hermes Scheduled jobs. The link opens the list without changing profile scope
or selecting a job. If the list cannot distinguish the intended job after
switching profiles, use the CLI with its exact owner and ID instead. In the
Result follow-up tab, Mark handled also records that exact run as read; the
read/unread toggle and Mark all read remain in the Results inbox tab. Existing
dashboard API mutation and approval contracts
are unchanged; hiding a control is not an authorization boundary.

## Hermes imports

Production code uses only public surfaces: `hermes_constants`, the public
dashboard route handlers, `hermes_cli.config` for the disclosure route, and
`tools.registry` for the review-tool policy. It no longer imports the private
cron mutation/config-writer/session-policy/gateway-peer helpers, the private
Pydantic request models, `hermes_yaml`, `fallback_config`, or the subagent
registry. Public route handlers remain a compatibility surface; validate after
a Hermes upgrade and report the exact Hermes version when filing an issue.

## Release scope

See [0.9.2 notes](docs/release-0.9.2.md). A source release is separate from a
catalog pin and from adoption by a running Gateway.

## Reporting

Please open a private security report for vulnerabilities rather than putting
credentials or personal data in a public issue.
