"""Guards for the public core contract used by the plugin.

The plugin may call public HTTP route handlers and public Hermes modules.  It
must not import private cron/config/gateway internals; those are not part of
the supported contract for a catalog plugin.
"""

from pathlib import Path
import unittest

ROOT = Path(__file__).resolve().parents[1]
PRODUCTION = ('service.py', 'workflow.py', '__init__.py', 'dashboard/plugin_api.py')
FORBIDDEN = (
    'hermes_cli.web_server_cron',
    'hermes_cli.web_routers.cron',
    'gateway.session_policy._resolve_toolsets',
    'gateway_socket_peer',
    'native_http_principal',
    'config_backend',
    'write_config_keys',
    'hermes_yaml',
    'hermes_cli.web_models',
    'hermes_cli.fallback_config',
    'from toolsets import',
    'agent.subagents.registry',
    'hermes_cli.profiles',
)


class PublicContractTests(unittest.TestCase):
    def test_production_sources_do_not_import_private_core_helpers(self):
        for name in PRODUCTION:
            text = (ROOT / name).read_text(encoding='utf-8')
            for marker in FORBIDDEN:
                self.assertNotIn(marker, text, f'{name} still references {marker}')

    def test_plugin_does_not_import_cron_jobs_module(self):
        for name in PRODUCTION:
            text = (ROOT / name).read_text(encoding='utf-8')
            self.assertNotIn('from cron import jobs', text, name)
            self.assertNotIn('import cron.jobs', text, name)


if __name__ == '__main__':
    unittest.main()
