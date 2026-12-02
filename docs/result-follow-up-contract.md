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

There is no per-job stdout consent switch. The contract is:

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

## Wire features

| Feature | Meaning |
| --- | --- |
| `cron_result_triage_v1` | snapshot triage counts, verdicts, `triage_run` |
| `cron_result_handled_v1` | `handled` flag, `handled` filter, `handled` op |
| `cron_followup_v1` | result review session launch |
| `cron_script_stdout_triage_v1` | self-attested script stdout classification is available |

UI must gate each control on its feature flag; older Gateways return
`invalid_request` for unknown ops and run states.
