# Cron Control 0.7.3

This is a review-fix delta over 0.7.2. It changes the plugin only.

## Fixes

- Added a plugin-local module loader so the backend remains loadable on Hermes
  builds whose `plugin_isolation` module does not export `import_user_code`.
- Allowed clearing a job's `reasoning_effort` back to the default (`null` or
  empty), matching the editor's clear action.
- Made the manual Run action return immediately and perform the public
  `/trigger` call in the background, so a long-running or self-removing
  one-shot cannot turn a completed run into a false `write_unverified` error.
- Made diagnosis cache entries language-specific, localized the diagnosis
  instruction and follow-up brief, and restored the line break before the
  follow-up case instruction.
- Read the main model provider from the profile config for the defaults screen
  because the public config route flattens `model` to a string.
- Removed the unused private `strict_jobs_lock` path and added a clear-edit
  regression test.

## Verification

- 133 Python tests pass against Hermes 0.23.6 and a clean Hermes 1.0.0 source
  checkout.
- Desktop UI fixture passes; catalog validator remains clean.
- Public-route writes require `plugins.isolation: in_process`; `host` isolation
  fails closed because the plugin host does not expose the main dashboard
  router.
