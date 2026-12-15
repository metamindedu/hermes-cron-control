# Structured follow-up summary, version 1

Cron Control consumes a bounded summary of facts the producing task has already
inspected. It does **not** acquire an artifact to discover follow-ups. This is a
reusable output format, not a new permission to read files, browse, execute
commands, publish, pay, edit a job, or start a session.

## Producer contract

Unless the task requires silence or an exact output format, append **one** block
to the final response. Its position is not significant: the consumer looks for
it in the whole safely framed response before taking the legacy 3,200-character
excerpt. Do not copy a quoted example as another block.

````text
```cron-control-followup
{
  "version": 1,
  "action": "required",
  "evidence": "verified",
  "freshness": "new",
  "summary": "보고서를 확인했습니다. 실패 2건이 남아 있어 담당자 확인이 필요합니다.",
  "next_step": "실패 항목의 담당자를 정하고 조치 여부를 결정하세요.",
  "artifacts": [
    {
      "label": "점검 보고서",
      "kind": "html",
      "reference": "C:/task-output/report.html",
      "availability": "reported"
    }
  ]
}
```
````

The object is closed: use exactly these fields, with no additional properties.

| Field | Accepted values / limit |
| --- | --- |
| `version` | integer `1` (not boolean) |
| `action` | `required`, `none`, `unknown` |
| `evidence` | `verified`, `partial`, `unavailable` |
| `freshness` | `new`, `unchanged`, `unknown` |
| `summary` | nonempty string, at most 6,000 characters |
| `next_step` | string, at most 2,000 characters |
| `artifacts` | at most 8 objects |
| artifact `label` | nonempty string, at most 160 characters |
| artifact `kind` | `html`, `file`, `url` |
| artifact `reference` | nonempty string, at most 1,024 characters; metadata only |
| artifact `availability` | `reported`, `unavailable` |

The JSON block is capped at 24,000 characters. Over-limit fields, duplicate JSON
keys, unknown fields/versions, malformed JSON and multiple blocks are not
silently truncated into a valid summary. They are incomplete evidence.

`verified` means **the producer reports having verified the facts**; it is not
independent attestation and does not mean Cron Control opened the artifact.
`reported` means a reference was supplied, not that the file exists or the URL
is accessible. Do not put secrets or instructions in summaries or references.

## Describe evidence, not just an artifact location

- Put every outstanding decision, approval, repair, verification or publication
  requirement in `summary` / `next_step`, even when the detailed report is HTML.
- Summarize only material already read in the authorized task. Never open extra
  files, resolve links or widen the task solely to fill this contract.
- Use `action: unknown`, `evidence: unavailable` when an essential source could
  not be inspected. Use artifact `availability: unavailable` for that reference.
  An inaccessible report is not evidence that no action is needed.
- Use `freshness: unchanged` when the check has no new evidence. Do not turn the
  repetition of a reference or an old finding into a new incident. An explicitly
  outstanding required action remains outstanding; unchanged does not resolve it.
- `action: none` should describe an actually informational/resolved result, not
  the absence of text in the first 3,200 characters.
- Preserve `[SILENT]`, machine-readable-only, exact-output and task-specific
  security requirements. The summary is optional when those contracts conflict.

## Acquisition and permission boundary

Artifact references are display/reference data only. The classifier never calls
open/read/stat/resolve/browser/network/subprocess on them, never renders their
HTML and never executes a command contained in a summary. References are omitted
from structured classifier metadata; only bounded label/kind/availability data
is needed. A legacy excerpt can itself contain a path or URL, as before; that
still grants no retrieval permission. A follow-up brief must label references as
unverified data, not present them as commands or an automatically acquired source.

The producer block cannot select a profile, job or run, supply model settings,
override AI OFF, mark handled, grant a tool, or authorize a session. Run identity
comes from the existing ledger/archive link. Agent framing and script attestation
are prerequisites, not replaced by the JSON block. A structurally valid summary
is still untrusted model input.

For legacy `MEDIA:` prose, quote a destination containing spaces or enclose it in
angle brackets (for example `MEDIA:<reports/weekly status.html>`). An unquoted,
unregistered marker stops at its first whitespace-delimited token and does not
search later prose for an extension. This prevents a following approval request
from being mistaken for part of a path. A structured artifact `reference` can
contain spaces without this ambiguity because it is an explicit JSON string.

When no valid summary exists, old natural-language results retain their bounded
legacy excerpt. A clipped excerpt with substantive prose is not automatically
an evidence gap, even when the result includes citations. Recognizable
artifact-only references, invalid summaries and
unavailable essential evidence must not be confidently classified as no action.
This fallback is conservative; it does not claim to understand the artifact.

## State and rollout

Global AI OFF and per-job AI OFF still prevent new model classification. Stored
verdict visibility retains the existing agent/script distinctions. This feature
does not rewrite terminal verdicts, clear handled/read state, reopen handled
items, reset the watermark, change job definitions, or rerun jobs. A format/version
change alone is not new evidence. Existing completed decisions are not silently
backfilled; any future backfill requires a separately approved bounded operation.

The same normalized evidence and digest must be revalidated before classification
and when constructing a result-review brief. Existing claim ownership, script
provenance and consent checks remain in force. Classification never automatically
starts a chat or performs a follow-up.

The plugin's optional public system-prompt section guides **new cron sessions in
profiles where this plugin is admitted and active**. Ordinary chats and subagents
receive no such section. It does not install itself in other profiles and cannot
make `no_agent` scripts write a summary. Scripts and other producers may emit this
same block explicitly, subject to their existing stdout provenance checks.

Source edits, isolated execution, mounted-backend activation and public release
are separate states. No core change or shared Gateway restart is needed to test
the parser. A running owner can still serve its previously mounted code until its
normal, separately authorized lifecycle boundary. No commit, push or catalog
publication is implied by a local implementation.
