# Cron Control v0.6.0

## Changes since v0.5.1

- Classify eligible, successful no-agent stdout when global AI triage is on and
  the job has not opted out. Keep launcher/target/workdir/manifest self-attestation
  and definition checks; no separate per-job stdout or review-session grant.
- Offer operator-clicked result review for eligible AI script follow-ups while
  preserving launch/bind evidence checks and the documented non-atomic
  session-create/first-submit residual. Classification never starts a chat.
- Add a reusable versioned `cron-control-followup` producer contract. Extract
  the bounded summary from the whole safely framed response, rather than only
  the legacy first 3,200 characters, with metadata-only artifact references.
- Preserve action-bearing text during locator projection. Treat unavailable,
  invalid and reference-only evidence conservatively; keep existing stored
  verdicts and handled/read state without implicit backfill.
- Bind framed agent documents to the selected job ID, recheck evidence before
  sending, match displayed verdict evidence, and isolate per-file read failures.
- Add cron-only producer guidance through the public prompt-section API where
  the plugin is active; respect exact-output/SILENT contracts. The dashboard
  remains default-only and does not install into other profiles.

## Validation

The feature-validation baseline passed 115 unittest cases under the matching
Hermes runtime with isolated, credential-free OS/Hermes homes. Real HTML,
5,201-character block placement, 4,521-character summaries, unchanged evidence,
unavailable references and preserved handled state were exercised. Classifier
transport was synthetic, not a provider inference. Independent semantic review
accepted the corrected implementation; see the [validation record](structured-followup-validation.md).

Release packaging is checked separately against the exact release commit.

## Known limitations and catalog status

This remains Windows/local-default only, with private Hermes cron/session/auth
interfaces and unverified compatibility at the declared floor for some helpers.
The English-first UI has a Korean toggle, but AI/status text is still Korean.
The existing catalog request remains pending the maintainer's public-route and
language-following requirements; this release does not resolve or bypass them.

AI classification can incur provider costs, including for no-agent scripts.
Artifact links are never automatically acquired or executed. Script markers are
self-report, and session creation plus first submission remains non-atomic.
Publication does not activate a resident backend. Restart/adoption is an
operator-controlled step, and no existing job needs editing or rerunning.
