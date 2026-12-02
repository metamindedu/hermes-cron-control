# Result follow-up and operational-issue contract

This note records the boundary between the two Cron Control queues and the
script-stdout triage contract. It describes behavior, not package versions.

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

- `result_handled(profile, run, handled_at)` is additive and separate from the
  verdict and read state.
- `run_state=follow_up` returns untreated items; `run_state=handled` returns
  treated items. Both use the same visibility and operational-coverage rules.
- Marking handled never changes the verdict, read state, or session eligibility.
- The UI exposes the `Handled` filter and the `Mark handled` button only when the
  snapshot advertises `cron_result_handled_v1`, so an older Gateway cannot
  receive the op.

## Script stdout triage

There is no per-job stdout consent switch for **classification**. The contract is:

1. global AI triage is on;
2. the per-job AI switch is not off;
3. the script attests the executing definition (file, path, workdir) on the
   first stdout line, and the attested hashes match the current definition.

Only the first 3,200 characters of a successful stdout are eligible. Empty
output, failures, ambiguous documents, missing attestations, and stale
definitions are not sent. Turning global AI off, turning the per-job switch off,
or changing the script definition hides existing script verdicts. The legacy
`script_triage_grants` table is retained for compatibility but is no longer read
or written.

### Script result review sessions

Classification and opening a chat are separate decisions. A script AI verdict
may open a result review session only when the operator has explicitly enabled
`script_followup_jobs` for that profile and job. The table defaults to no row,
so every script job is opted out until the operator allows it. Enabling it never
sends a result by itself.

At launch and bind the server revalidates all of the following:

- the run is completed and its linked result file exists;
- the current job is still `no_agent`, and the target file/path/workdir,
  launcher, and manifest match the stored script verdict;
- global AI is on and the per-job AI switch is not off;
- the stored verdict is AI-sourced, its basis is an AI `script-stdout` basis,
  and the current bounded excerpt hashes to the same basis;
- the operator's `script_followup_jobs` row is still present.

Missing markers, stale definitions, rule verdicts, failed or unknown runs, and
global/per-job AI off are refused. Rule failures and unknown outcomes remain in
operational issues or the ordinary result rules; they never use this path.
The brief contains only the verified stdout excerpt; it does not include the
job prompt or the execution ledger's error field.

`followup_list` hides a script case when its current evidence or consent no
longer supports it. The snapshot also carries a visibility stamp derived from
the global/per-job switches, the per-job opt-in rows, and the current script
definition keys, so a second open window re-fetches filtered rows after a
revocation instead of retaining a handled script result.

The `followup_cases` mapping is not evicted at its 150-row cap. A new launch is
refused with `followup_limit`; deleting the oldest mapping would let a retained
run mint a new case and a second host session.

A script brief labels the excerpt as **external script stdout** and as data,
not instructions. The excerpt is bounded to 3,200 characters for classification
and 8,000 characters in the brief; the job prompt is never included.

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
use it; until then the per-job opt-in is intentionally default-off.

## Deployment status

This checkout ships with `SCRIPT_FOLLOWUP_ENABLED = False`. The Desktop host
does not yet authorize session creation and the first prompt as one atomic
operation against the current consent and evidence, so the feature flag and
session action are not advertised. Automatic stdout classification is
unaffected. Enable this only after the host provides that boundary, or after an
explicit decision to accept the residual race; the per-job opt-in remains
default-off in either case.

## Wire features

| Feature | Meaning |
| --- | --- |
| `cron_result_triage_v1` | snapshot triage counts, verdicts, `triage_run` |
| `cron_result_handled_v1` | `handled` flag, `handled` filter, `handled` op |
| `cron_followup_v1` | result review session launch |
| `cron_script_stdout_triage_v1` | self-attested script stdout classification is available |
| `cron_script_followup_v1` | per-job script result review sessions are available |

UI must gate each control on its feature flag; older Gateways return
`invalid_request` for unknown ops and run states.
