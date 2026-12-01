# Result follow-up and operational-issue contract

This note records the boundary between the two Cron Control queues and the
handled state. It describes behavior, not package versions.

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
- A hidden verdict also hides its `handled` badge and is removed from the
  follow-up counts.

## Handled state

- `result_handled(profile, run, handled_at)` is additive and separate from the
  verdict and read state.
- `run_state=follow_up` returns untreated items; `run_state=handled` returns
  treated items. Both use the same visibility and operational-coverage rules.
- Marking handled never changes the verdict, read state, or session eligibility.
- The UI exposes the `Handled` filter and the `Mark handled` button only when the
  snapshot advertises `cron_result_handled_v1`, so an older Gateway cannot
  receive the op.

## Script jobs

Cron Control never sends a `.no_agent` script's stdout to a model and does not
create an AI verdict for a completed script run. Script failures and unknown
outcomes still receive rule verdicts and follow the active/inactive queue rules
above. A completed script result therefore has no result-follow-up badge and
cannot open a result review session. The Hermes core keeps the script output;
Cron Control only classifies agent job results.

## Wire features

| Feature | Meaning |
| --- | --- |
| `cron_result_triage_v1` | snapshot triage counts, verdicts, `triage_run` |
| `cron_result_handled_v1` | `handled` flag, `handled` filter, `handled` op |
| `cron_followup_v1` | result review session launch |

UI must gate each control on its feature flag; older Gateways return
`invalid_request` for unknown ops and run states.
