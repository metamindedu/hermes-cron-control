# Result follow-up and operational-issue contract

This note records the boundary between the two Cron Control queues and the
script-stdout triage contract. It describes behavior, not package versions.

For the bounded, reusable producer format and metadata-only artifact references,
see [Structured follow-up summary v1](structured-followup-summary.md). Structured
summaries are inspected before legacy excerpt truncation; they never authorize
artifact acquisition or follow-up execution.

## Two surfaces

| Surface | Unit | Source | Answers |
| --- | --- | --- | --- |
| Operational issues | job | `project_insights` signals | Is this job currently unhealthy? |
| Result follow-up | run | stored verdict | Does this completed result need a human follow-up? |

A run must never disappear from both surfaces. Rule verdicts for `failed` and
`unknown` runs are excluded from result follow-up only while the job is active
(`enabled` and not `completed`, `paused`, or `disabled`), because the job-level
operational view owns active-job failures. Failures of finished one-shot jobs, paused
jobs, and jobs removed from `jobs.json` stay in result follow-up so the operator
can still close them.

AI verdicts on completed results always belong to result follow-up. Active-job
failure diagnostics do not open a result review session; inactive-job failures
may be marked handled but never open a session.

## Verdict visibility

- Stored verdicts stay visible when global or per-job AI triage is turned off.
- Script verdicts are visible only while the current script definition is
  self-attested, global AI is on, and the per-job AI switch is not off.
- A hidden verdict also hides its `handled` badge and is removed from the
  follow-up counts.
- `mark_handled` rejects a script verdict that is not currently visible.

## Handled state

- `result_handled(profile, run, handled_at, source)` is additive and separate
  from the verdict. `source` is `manual` for the button and `session` only when
  `followup_resolve` performed the write. Marking handled also records the run
  as read in `reviewed` in the same transaction; `followup_resolve` does the
  same. Undoing handled deletes only `result_handled` and preserves the current
  read state; an explicit Mark unread made after handling stays in effect.
  Opening the store backfills existing `result_handled` rows into `reviewed`
  once (`meta.handled_read_backfill`).
- `run_state=follow_up` returns untreated items; `run_state=handled` returns
  treated items. Both use the same visibility and operational-coverage rules.
- Marking handled never changes the verdict or session eligibility.
- Session-confirmed provenance is projected only while the current handled row
  has `source='session'`. Undoing handled deletes that row; a later manual
  re-handle records `manual`, so an old resolution audit is not shown as the
  current handling source.
- The UI exposes the `Handled` filter and the `Mark handled` button only when the
  snapshot advertises `cron_result_handled_v1`, so an older Gateway cannot
  receive the op. The Result follow-up tab (both filters) closes rows only with
  `Mark handled`/`Undo handled`; its read toggle is omitted while the snapshot
  advertises `cron_result_handled_read_v1`, because handled then implies read.
  Against an older Gateway without that feature the row keeps its read toggle.
  The read/unread toggle and Mark all read stay in the Results inbox tab.

## Script stdout triage

There is no per-job stdout consent switch for **classification**. The contract is:

1. global AI triage is on;
2. the per-job AI switch is not off;
3. the script attests the executing definition (file, path, workdir) on the
   first stdout line, and the attested hashes match the current definition.

For legacy output, only the first 3,200 characters of a successful stdout are
eligible. A valid structured follow-up block is collected from the bounded full
stdout **after** the same attestation checks. Artifact references remain metadata
and are never opened. Empty output, failures, ambiguous documents, missing attestations, and stale
definitions are not sent. Turning global AI off, turning the per-job switch off,
or changing the script definition hides existing script verdicts. The legacy
`script_triage_grants` table is retained for compatibility but is no longer read
or written.

### Script result review sessions

A completed, self-attested script result with an AI `follow_up` verdict is
shown in Result follow-up automatically and offers a result review session.
There is no setup, per-job session opt-in, or permission dialog. The operator
still chooses **Result review session** to start a chat; classification never
starts a chat automatically. Global AI on and per-job AI not off are the only
operator switches, in addition to the evidence checks below.

The legacy `script_followup_jobs` table is retained untouched, but is neither
read nor written. Presence or absence of an old row has no effect. The retired
`script_followup_job` operation is unavailable. Existing AI OFF settings in
`triage_jobs` remain effective and are not migrated or overwritten.

At launch and bind the server revalidates all of the following:

- the run is completed and its linked result file exists;
- the current job is still `no_agent`, and the target file/path/workdir,
  launcher, and manifest match the stored script verdict;
- global AI is on and the per-job AI switch is not off;
- the stored verdict is AI-sourced, its basis is an AI `script-stdout` basis,
  and the current bounded excerpt hashes to the same basis;
- the running workflow supports automatic script follow-up contract 2.

Missing markers, stale definitions, rule verdicts, failed or unknown runs, and
global/per-job AI off are refused. Rule failures and unknown outcomes remain in
operational issues or the ordinary result rules; they never use this path.
The brief contains only the verified stdout excerpt; it does not include the
job prompt or the execution ledger's error field.

`followup_list` hides a script case when its current evidence or consent no
longer supports it. The snapshot also carries a visibility stamp derived from
the global/per-job switches and the current script
definition keys, so a second open window re-fetches filtered rows after a
revocation instead of retaining a handled script result.

The `followup_cases` mapping is not evicted at its 150-row cap. A new launch is
refused with `followup_limit`; deleting the oldest mapping would let a retained
run mint a new case and a second host session.

A script brief labels its content as **external script stdout** and as data,
not instructions. Legacy excerpts are bounded to 3,200 characters. Structured
briefs use the validated bounded summary and label artifact references as
unverified; neither includes the job prompt or artifact contents.

The first stdout marker is a self-report, not independent proof that the bytes
the interpreter loaded produced that stdout. The manifest is optional; when it
is absent the launcher digest is the job script itself. The marker closes
accidental revision mismatch only. Do not treat it as a statement that external
stdout is safe.

The Desktop host creates the review session and submits the first message in
separate calls. The plugin revalidates at launch and bind, titles the empty
session before fetching the final brief, and re-fetches the brief after that
wait before submission. The host still does not provide a single atomic
create+submit authorization against changing evidence. Treat the action as a
bounded, operator-enabled convenience with that residual race, not as a
cryptographic guarantee. If the host later provides an atomic authorization,
use it. The operator has explicitly accepted this residual race for automatic
script-result review eligibility; an acknowledged OFF cannot retract a brief
already in flight between the final check and host submission.

## Resolution by a result review session

A result review chat is a normal default-profile session. When the operator
explicitly confirms that the follow-up work is complete, the session calls the
existing `cron_control_review` tool with:

```json
{"action": "followup_resolve", "case_id": "<32 hex>", "resolution": "resolved"}
```

An optional `note` is operator-visible and capped at 200 characters. The tool
never changes the job definition, schedule, delivery, prompts, or other runs.
Its only write is to the plugin store: `result_handled` gets the exact
`(profile, run)`, `reviewed` records that run as read, `followup_resolutions`
gets the case/session/resolution audit row, and the matching `followup_cases`
payload records the resolution and timestamp in one transaction. Undoing
handled later deletes only `result_handled` and preserves the current read
state.

The server revalidates, in order:

1. the tool policy and local-review capability;
2. the case exists and is still `submitted`;
3. the calling session or conversation id is bound to that case; a delegated
   child task, plugin-fork turn, or inherited conversation id from a subagent is
   rejected with `review_unbound`;
4. the run is terminal and the current verdict is still `follow_up`;
5. the stored basis and the current `followup_basis` digest still match
   (including script gates when applicable);
6. `followup_resolve_contract == 1` and the review tool is ready in the running
   workflow.

The service rechecks the case state inside its `BEGIN IMMEDIATE` write and keeps
the first `followup_resolutions` audit row on an idempotent repeat, so a second
call cannot overwrite the session, note, or timestamp that proved resolution.

Failures return `review_unbound`, `review_stale`, `review_not_found`,
`run_not_follow_up`, `followup_evidence_changed`, or `store_unavailable`.
Legacy cases without a stored basis are refused with
`followup_evidence_changed`; they must use the manual handled button. A session
ending, being reaped, or producing a final assistant message is **not** a
resolution signal. Automatic session-end resolution is not implemented.

The UI shows the case state in the result detail (`세션 열림`, `세션에서 해결
확인`, `처리함 · 세션 확인`) and always keeps a one-click manual **처리함**
fallback on the result row and in the session banner. The tool is advertised
as `cron_followup_resolve_v1` only when the review tool is ready (older Gateways
do not expose the action).

## Operational issue acknowledgement

`issue_acks(profile, job, fingerprint, code, level, acked_at, note)` records a
review, not a fix. A signal fingerprint is a digest of stored evidence only:
`code`, `level`, `run`, `at` (rounded to milliseconds), `count`, and
`category`. A new run/failure occurrence, changed failure count, changed
category, or changed stored signal time therefore creates a new fingerprint; an
`overdue` signal reopens when `next_run_at` changes. Live condition or current
job state alone does not reopen an acked signal.

`issue_ack` accepts 1–8 exact fingerprints for one job and `acked: true|false`;
it refuses `issue_stale` if a fingerprint is not in the current signal set and
prunes acknowledgements for signals that no longer exist. The confirmation
dialog also accepts an optional 200-character note; the note is stored on the
ack row and is never sent to a model or used as a job input. It writes only
`issue_acks`; it does not write `jobs.json`, alter delivery, mark a result
handled, or change `project_insights`/`insight.signals`. The UI gates the
filter, buttons, and dialog on `cron_issue_ack_v1`; high-priority signals get a
stronger warning in the confirmation dialog. A session resolution never
auto-acknowledges operational issues: the result detail only links to the
job's operational view.

## Deployment status

This checkout ships with `SCRIPT_FOLLOWUP_ENABLED = True` and workflow
contract 2 after the operator explicitly requested automatic eligibility and
accepted the host's non-atomic create+submit residual. No script job requires
manual permission setup. Classification and launch/bind revalidation still
use the normal global/per-job AI switches; the external-stdout label remains
mandatory. UI requires `cron_script_auto_followup_v1` to distinguish this
contract from an older mounted service with per-job permission gates.

## Wire features

| Feature | Meaning |
| --- | --- |
| `cron_result_triage_v1` | snapshot triage counts, verdicts, `triage_run` |
| `cron_result_handled_v1` | `handled` flag, `handled` filter, `handled` op |
| `cron_result_handled_read_v1` | `handled` (and `followup_resolve`) also record the result as read; the follow-up tab omits its read toggle |
| `cron_followup_v1` | result review session launch |
| `cron_script_stdout_triage_v1` | self-attested script stdout classification is available |
| `cron_script_followup_v1` | retired per-job permission contract; not advertised by contract 2 |
| `cron_script_auto_followup_v1` | automatic script review eligibility, with no per-job opt-in |
| `cron_followup_resolve_v1` | `followup_resolve` tool action and session-resolution UI |
| `cron_issue_ack_v1` | per-signal operational acknowledgement, filters, and confirmation dialog |

UI must gate each control on its feature flag; older Gateways return
`invalid_request` for unknown ops and run states.
