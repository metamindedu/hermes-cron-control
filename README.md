# Cron Control

Cron Control is a Windows-only Hermes Desktop dashboard for the local `default` connection. It manages scheduled jobs, retained results, and completion notifications across every local Hermes profile on this PC. The backend is enabled only in the default profile; other profiles and profiles created later are read from that single local backend. Remote-Gateway integration is not supported.

![Cron Control dashboard](docs/cron-control.png)

The UI is **English by default**. Use the `한국어` control in the header to switch to Korean; the choice is persisted per plugin. Hermes Desktop bundles nine UI languages, but Korean is not one of them, so Cron Control ships its own English/Korean copy rather than relying on the app's `display.language` setting. A Korean README is available at [README.ko.md](README.ko.md).

## Features

- Browse and search jobs by owning profile; create and edit jobs; pause/resume; run on the next scheduler tick; request a stop for a live run; delete after confirmation.
- Advanced job editing pins **model, provider, and reasoning effort** per job, or leaves them blank to inherit the profile defaults. Each job can also mute its Cron Control completion notification. The **Cron defaults** screen writes only `cron.model` and `cron.model_provider` in each local profile's `config.yaml`; blank follows the main model (`model.default`). Setting only the provider uses it with the main model.
- Refuses a write while another process holds the job store. Delete confirmation is bound to the stored job; if history or settings changed, refresh the detail and confirm again. For a profile that uses a custom scheduler, create the job from the native Hermes scheduled-jobs screen.
- Shows recent and next runs, running/delayed/failed states, delivery errors, and jobs starting within 24 hours.
- **Operational issues** aggregates recent failures, delivery errors or unverified delivery, delays over 15 minutes, and missed schedules recorded in the run ledger, at the job level. It opens this tab when jobs with issues exist on first load. Read state, run success, delivery success, and unchecked profiles are reported separately. Its count is **jobs needing review** and is never added to the open-result count. **Needs review**/**Handled** filters and per-signal **Mark reviewed** record acknowledgement in the plugin store only; acknowledgement never changes job health or `jobs.json`, and a new run, failure count, category, or schedule time reopens the signal.
- **AI diagnosis** lets the operator select up to 24 jobs, review the configured model and payload, and explicitly start the request. It sends anonymized reference numbers, profile-group numbers, error categories, minute-level times, and counts. It does not send original prompts, result text, raw errors, job names, or job IDs. Host fallback routes and provider retries may apply, and model usage may be billed.
- **Job diagnosis session** opens a new default-profile chat and supplies the selected job IDs and evidence. Like any new default chat, it can use profile instructions, memory, and project context; the UI discloses this before launch. Only a new session with an exact toolset match is accepted. Session tools can read the evidence and propose pausing a job or changing its daily run time. The actual change happens only in **Diagnosis session history → Review proposal → Approve and apply this change**. External delivery, re-running, deletion, and arbitrary commands are not available on this path. A settings change is not reported as proof of recovery.
- A results inbox combines Hermes's retained run history with profile/status search, unread/read state, and per-job local Markdown preview/copy. History for deleted jobs is shown only where Hermes retained it.
- **Failed runs** show **Schedule ended** separately from **Execution failed**. **Review failure** opens a restricted, read-only default-profile review after confirmation. It supplies only the selected run identifiers, time and a predefined error category, never the job prompt, raw error, or script output. It is independent of automatic triage and does not rerun or mark the job handled. **Retry once** schedules one new run only for the latest, verified failure of an exhausted one-shot under the native scheduler. It uses current settings and may repeat earlier changes or deliveries; review those before confirming. **Retry scheduled** does not mean the new run succeeded.
- **Follow-up triage** classifies each new result as **Follow-up needed** or **No action**, on by default and switchable per job. A **Result follow-up** tab lists only results that still need the operator, and eligible successful runs offer a **Result review session** button that opens a normal default-profile chat with the job, the verdict, and a bounded excerpt of the saved result. A no-agent job does not call a model itself, but its successful stdout excerpt is sent to the classifier when global AI triage is on. When **global AI triage is on**, future successful outputs are classified automatically using a valid bounded structured summary, or a legacy excerpt of up to the first 3,200 characters without any extra per-job consent; turn off **AI triage** for that job to exclude it. Empty output, failures, and ambiguous bodies are never sent. A stable launcher reads the manifest-selected versioned target and attests the target's file, path, and workdir SHA-256; the plugin checks those hashes plus the launcher and manifest digests. The marker is a self-report that narrows accidental revision mismatch; it is not independent proof of the bytes the interpreter loaded or of the safety of stdout, and when no manifest exists the job script itself is the launcher digest. Missing or mismatched values are never sent. A job-level switch turns the model usage off, and global AI off sends nothing. Failures and unknown outcomes of active jobs use rules and stay in operational issues; failures of finished or paused jobs have no operational surface and remain in result follow-up; it shows untreated items by default, **Mark handled** removes one from the queue, and the **Handled** filter reopens it. Reading a result or opening a session does not change the handled state. Verified successful script results with AI **Follow-up needed** verdicts automatically appear in **Result follow-up** and offer **Result review session**, without setup or a per-job permission switch. A chat starts only when the operator clicks that button. Bounded stdout is external data; global/per-job AI OFF and launch/bind evidence checks remain effective. The operator explicitly accepted the non-atomic create+submit residual. The first activation classifies only the previous 24 hours. Turning AI auto-triage off stops new AI classification; rule-based checks, already classified AI verdicts, and the open-result count stay visible. Script verdicts are hidden while global AI is off, when the per-job AI switch is off, or when the script definition changes. Neither classification nor result review requires extra per-job consent. Result excerpts are sent to the profile's configured model route, and a job-level switch turns that model usage off. When the operator confirms completion in a result review session, `followup_resolve` marks only that run handled and records the session provenance in `followup_resolutions`; a session ending is never treated as resolution. If the tool is not called, the result row's **Mark handled** action or the session banner's fallback button closes it. **Undo handled** reopens only the queue and never changes the job definition.
- In a job's **evidence** panel, a run that is also queued for result follow-up offers **Open result follow-up item**, and a result offers **Open operational issues** back to its job. The **Has operational issues** note in the results list means that job currently has active operational signals.
- **Structured follow-up summaries** collect action, evidence status, freshness and next steps from anywhere in the safely framed final response, including after character 3,200. Artifact links remain unverified metadata: the classifier never opens files or URLs or executes artifact instructions. Invalid, inaccessible or reference-only evidence is not treated as proof of no action. Existing verdicts and handled state are not backfilled. See the [producer contract](docs/structured-followup-summary.md) and [validation record](docs/structured-followup-validation.md).
- **Mark all read** changes only the read state of completed results retained for local profiles, up to the start of that action, regardless of the current filter or page. It does not delete files or disable notifications.
- A **View body** link is shown on a run only when run time, filename local time, and file modification time identify exactly one run. This is a time-based heuristic because Hermes's existing ledger does not store a body-file ID. Ambiguous files remain available in a separate list.
- **Copy ID** and **Copy profile + ID** are available in job details. Include the profile when handing a job to an agent across profiles.
- New-result notifications are on by default for every job. Turning a job's Cron Control notification off leaves its history and results visible. Only Cron Control's notification is changed; existing Telegram, email, and other delivery settings are unaffected. No prompt insertion or extra model call is performed.
- Persistent deduplication across windows and restarts, grouped alerts for results detected together, and a status-bar unread count.

## Notification scope

- Enable **Settings → Notifications → Plugin notifications** in Hermes Desktop and allow Windows notifications. After installation, use **Test notification** in the dashboard and switch to another app within five seconds to check the actual OS presentation.
- When Hermes is focused, the plugin requests an in-app notification; when it is running in the background, it requests a Windows notification. Hermes's plugin API enforces these conditions and does not bypass Do Not Disturb or user preferences. The API does not confirm that the OS actually displayed a toast.
- No live toast is sent after the app is fully closed or while connected to another profile or Gateway. New retained results first observed after monitoring begins are announced in a batch when the local `default` connection returns. A first install does not replay the entire existing history as toasts. Past runs that were pruned or never recorded are not guaranteed to be announced retroactively.

## Install

- Catalog (once the pending listing is admitted): `hermes plugins install cron-control --enable`
- Git/SHA: `hermes plugins install metamindedu/hermes-cron-control --ref <40-character commit SHA> --enable`
- Install once in the default profile. The dashboard and review workflow register only in default; other local profiles are read from that dashboard automatically. Optional producer guidance is cron-only in any profile where the plugin is separately admitted and active; it does not install or enable itself elsewhere.
- Open **Cron Control** in Desktop and verify the local profile count. A Desktop plugin rescan or restart may be needed for the app to show it.

## Before installing

- This is a Windows local-Gateway plugin. The server requires a same-user, one-time native HTTP grant for the default profile. It does not grant ordinary session RPC, remote tokens, or browser-login access. The plugin adds no new port, startup program, or outbound telemetry.
- It requires the Hermes Desktop SDK's `host.profileRoutes`, `ctx.rest`, `ctx.os.notify`, and the default (`in_process`) plugin API. Page entry and polling alone do not call the diagnosis AI. When **follow-up triage** is on, a new result's excerpt is sent to the configured model for classification; turn it off per job. AI and diagnosis sessions require valid model settings in local default and a Gateway with the original plugin context loaded; new sessions start only on a canonical Desktop connection. The plugin runs on a Windows local default Gateway and supports catalog and Git installation. Re-validate the private cron interfaces after a Hermes upgrade.
- AI diagnosis uses the default profile's configured provider/model and fallback route as-is. Cron Control does not choose or restrict the model, and the pre-send review shows the configured route (custom endpoints show the hostname). If model settings change after review, another confirmation is required. The plugin cannot determine the billed account or the actual retry count.
- After a catalog or Git/SHA install, enable the plugin in the default profile and open **Cron Control** in Desktop. Check the local profile count and state before changing anything.

## Catalog review status

The listing is still pending. Maintainers requested replacing private cron,
session and authentication interfaces with public routes and making AI prompts
and stored reasons follow the selected UI language. Those requests are not
resolved by this release. The UI is English-first, but AI/status strings remain
Korean; some private helpers do not exist at the declared minimum Hermes version.
This release was additionally verified with 132 Python tests against Hermes
0.23.6 and a clean 1.0.0 source checkout, plus the Desktop UI fixture on the
installed SDK. See [SECURITY.md](SECURITY.md) and
[v0.7.0 notes](docs/release-0.7.0.md).

## Development

```text
python -m unittest discover -s tests -v
node --check desktop/plugin.js
hermes plugins validate <plugin directory>
```

Core-integration tests use `HERMES_AGENT_ROOT` for a Hermes source checkout and `HERMES_TEST_SCRATCH` for a temporary working directory. Run UI tests with `node tests/ui/run.mjs <hermes-agent> <scratch>`. Without those environment variables, core-dependent tests are skipped.

`tests/cold_install.py` runs the lifecycle against the real Hermes CLI/plugin manager in an isolated profile. `tests/ui` is an Electron layout/behavior suite that does not use live services or user data. Do not run production operations while validating.
