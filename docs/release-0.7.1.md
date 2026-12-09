# Cron Control 0.7.1

This is a compatibility and catalog-admission delta over 0.7.0. It changes the
plugin only; Hermes core, Gateway, scheduler, CLI, Desktop, and bundled files
are untouched.

## Public Hermes routes

- Job create, edit, pause, resume, trigger, cancel, and delete now call the
  public dashboard handlers `/api/cron/jobs` and `/api/cron/jobs/{job_id}`
  (with the documented action suffix). The public handlers remain responsible
  for profile resolution, field validation, security checks, and scheduler
  provider handling.
- Cron model defaults are written through public `PUT /api/config` and read
  back through `GET /api/config`; the plugin no longer imports
  `hermes_cli.web_server_cron`, `hermes_cli.web_routers.cron`,
  `cron.jobs` write helpers, `config_backend` writers, or the private session
  policy/auth bridge from production code.
- The plugin route still requires the host's normal plugin authentication. The
  removed `native_http_principal` and `gateway_socket_peer` checks are now the
  host's route-auth responsibility, as requested by the catalog reviewer.
- The one-shot retry button is withdrawn from the advertised feature set because
  Hermes currently has no public one-shot re-arm route. Use the native scheduled
  jobs screen when that operation is needed.

## Language

- The default UI and generated text is English. The plugin's existing in-app
  Korean toggle persists per installation.
- Triage instructions, follow-up briefs, diagnosis/review prompts, rule reasons,
  stored next-step text, and failure-review proposals follow the page language
  selected in the plugin. User data, job names, result bodies, and program
  identifiers are not rewritten by the UI translator.
- English and Korean prompt tests cover the default and the optional Korean
  path.

## Verification

- 133 Python tests pass against the installed Hermes 0.23.6 runtime and against
  a clean Hermes 1.0.0 source checkout.
- The Desktop UI fixture passes on the installed SDK, including the result
  review, operational-issue acknowledgement, language switch, and narrow
  tablet/mobile layouts.
- The catalog entry must be re-pinned to the commit containing this release.

## Known limitations

- The in-process call to a public route reuses the handler after the plugin
  route has passed host authentication; it does not open a second HTTP round
  trip.
- The host still creates a review session and submits its first message in
  separate calls; the plugin revalidates binding and evidence before writing.
- There is no public one-shot re-arm route, so retry is not offered.
