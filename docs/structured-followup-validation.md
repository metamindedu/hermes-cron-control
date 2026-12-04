# Structured follow-up implementation — validation record

## Result

The feature implementation was accepted after independent semantic review.
This record describes isolated feature validation, **not** live Gateway adoption
or catalog admission. At that gate the executable candidate matched its frozen
source/test/document hashes and the core working tree was clean. No existing
cron job was edited or rerun. Publication is a separate release step; no Gateway
restart or plugin permission change is required by these tests.

## Implemented behavior

- Scan the whole bounded, writer-framed final response for one closed, versioned
  `cron-control-followup` block before the legacy 3,200-character excerpt.
- Capture and compare the outer Job ID using the same LF-framed header match.
- Validate bounded action/evidence/freshness/summary/next-step/artifact fields;
  reject duplicate, malformed and oversized contracts without silent repair.
- Treat producer claims as untrusted data, not authority. Never acquire, stat,
  resolve, fetch, render or execute a producer-supplied artifact reference.
- Keep references as metadata. Preserve action-bearing prose during locator
  projection; use the same registered-reference rules when testing evidence gaps.
- Retain AI master/per-job gates, script provenance checks, claim ownership,
  pre-send evidence revalidation, stored terminal verdicts and handled state.
- Add optional public cron-only producer guidance where this plugin is active;
  do not override SILENT/exact output or install it in other profiles.

See [producer contract](structured-followup-summary.md) for fields, limits,
script/other-profile coverage and metadata-only linkage.

## Executed checks

| Check | Observed result |
| --- | --- |
| Whole plugin unittest suite under the matching installed Hermes runtime, with credential-free OS/Hermes fixture homes | 115 tests, OK, no skips |
| Native public PluginManager/PluginContext registration/render | Cron-only section; rendering writes, model calls, network and subprocess attempts all zero |
| Main-owned real HTML fixture, summary after character 5,201 | Follow-up evidence retained; artifact I/O, network and process attempts zero |
| 4,521-character structured summary | Exact content and final action retained |
| Verified unchanged informational result | `none`; no invented new incident |
| Essential artifact reported unavailable | Conservative `follow_up`; no attempted acquisition |
| Legacy artifact reference without a usable summary | Evidence gap; conservative `follow_up` |
| Repeated terminal evidence / handled result | No new classifier call; handled state retained |
| Foreign Job ID, Unicode title separators, MEDIA punctuation, reference-only spaced basenames, stale detail basis and per-file read errors | Focused regression cases passed |
| Final independent affected acceptance | 6/6 counterexample/normal-control cases passed; frozen candidate 8/8 hashes matched |
| Git whitespace check | Passed |

Classifier transport in acceptance tests was a **synthetic completion seam**,
not a successful provider inference. The HTML is an actual file created for the
fixture, clearly labeled as test material, not production operational data.
Its script and instruction-like text were never acquired or executed by the
consumer. The producer's `verified`/availability fields remain self-reports.

## Remaining operational boundary

The running Gateway can still hold its previously mounted backend generation.
A separately authorized activation should preserve the reviewed source first,
use the supported lifecycle boundary, and verify the mounted generation with a
read-only live path. Do not test adoption by editing or rerunning existing jobs.
Local source edits and green isolated tests do not prove live adoption.
