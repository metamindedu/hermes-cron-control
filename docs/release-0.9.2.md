# Cron Control 0.9.2

Cron Control focuses on cross-profile results, operational issues, and recovery.
Create jobs, change their basic settings, or delete them in Hermes **Scheduled
jobs**. This release changes only how the result follow-up queue closes items;
no stored job or result data is lost, and the existing dashboard API and wire
versions are unchanged.

- The **Result follow-up** tab (untreated and handled filters) no longer shows a
  separate **Read** button when the backend advertises
  `cron_result_handled_read_v1`. Rows close with **Mark handled** (or **Undo
  handled** in the Handled filter), and the read toggle stays in the **Results
  inbox** tab with its unread filter and **Mark all read**. A still-running
  older Gateway keeps the read toggle until it is updated and restarted.
- **Mark handled** and a session-confirmed `followup_resolve` also record that
  exact run as read, so handling a result clears its unread state.
- **Undo handled** reopens only the queue; it does not clear the read state.
- A one-time store migration records existing handled runs as read
  (`meta.handled_read_backfill`). Runs that were never handled keep their read
  state.

## CLI alternatives

Use these as templates from a terminal. Replace the example profile, job ID,
and values with the verified target. The commands are not run by Cron Control.
For a job that must not run immediately, create it with `--paused`; creating an
enabled job and pausing it afterward is not equivalent.

```text
hermes -p PROFILE cron create "0 9 * * *" "Describe the task" --paused
hermes -p PROFILE cron create "every 2h" --script job.py --no-agent --paused
hermes -p PROFILE cron edit JOB_ID --model MODEL --provider PROVIDER
hermes -p PROFILE cron edit JOB_ID --deliver local
```

Use `hermes -p PROFILE cron create --help` or `hermes -p PROFILE cron edit
--help` for version-specific options. Existing model and delivery settings
remain unchanged when saving advanced fields from Cron Control.
