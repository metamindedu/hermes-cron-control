# Cron Control 0.9.1

Cron Control focuses on cross-profile results, operational issues, and recovery.
Create jobs, change their basic settings, or delete them in Hermes **Scheduled
jobs**. The link opens the list only: it neither changes profile scope nor
preselects a job. Switch to the owning profile. If the list does not distinguish
the intended job, do not edit or delete it there. Use **Copy profile + ID** and
the CLI instead, first confirming the exact ID with `hermes -p PROFILE cron
list --all`.

Cron Control still edits repeat count, skills, script, working directory,
script-only mode, timezone, reasoning effort, and completion notifications on
existing jobs. It retains the job-revision check, run controls, result handling,
and review and diagnosis flows. No stored job, result, or plugin data migrates;
existing dashboard operations and wire versions remain supported.

- The **Cron results & issues** sidebar entry opens Cron Control. Use a local
  `default` connection with a focused default chat. A missing or ambiguous
  owner on an owner-aware host blocks requests.
- **View body** separates the final response or script result from the saved
  archive. The original may contain prompts and skills; it is never opened
  automatically. A backend without `report_view` needs updating before use.
- For legacy reports, clipping prose with citations no longer forces follow-up.
  Reference-only lists and unavailable evidence still need review. This does
  not reclassify stored results or change AI settings.
- **Cron defaults** supports explicit profile drafts and, on compatible hosts,
  a model picker and a common draft. Review the changed profiles and model IDs
  before saving. The picker is not proof of credentials or billing eligibility.
  A changed route can affect future model usage and cost. Batch writes (up to
  100 profiles) check each revision and read back each result. They are not
  atomic across profiles or against external edits. Reload and reconcile any
  conflict or uncertain result; do not replay the batch blindly.
- The restricted failure and diagnosis review tools and approval steps are
  unchanged from 0.8.2. Successful result follow-up remains a normal chat.
  See [security and data scope](../SECURITY.md).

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