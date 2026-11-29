"""The diagnosis uses the operator's own model route; Cron Control only describes it."""
import sys
import tempfile
import types
from pathlib import Path
from unittest import TestCase
from unittest.mock import patch

import workflow as w


def _policy(config, chain=(), text='fixture: true\n'):
    with tempfile.TemporaryDirectory() as tmp:
        root = Path(tmp)
        (root / 'config.yaml').write_text(text, encoding='utf-8')
        config_mod = types.ModuleType('hermes_cli.config')
        config_mod.load_config = lambda: config
        fallback_mod = types.ModuleType('hermes_cli.fallback_config')
        fallback_mod.get_fallback_chain = lambda _cfg: list(chain)
        with patch.dict(sys.modules, {'hermes_cli.config': config_mod, 'hermes_cli.fallback_config': fallback_mod}):
            return w.route_policy(root)


class RoutePolicyTests(TestCase):
    def test_any_provider_is_used_as_configured(self):
        for provider, model in (('claude-subscription-directsdk-experimental', 'claude-opus-5-5[1m]'),
                                ('openrouter', 'some/vendor-model'), ('anthropic', 'claude-sonnet-5')):
            out = _policy({'model': {'provider': provider, 'default': model}})
            self.assertEqual(out['routes'], [{'provider': provider, 'model': model}])

    def test_fallback_chain_is_disclosed_in_order(self):
        out = _policy({'model': {'provider': 'claude-subscription-directsdk-experimental', 'default': 'claude-opus-5-5[1m]'}},
                      chain=[{'provider': 'openai-codex', 'model': 'gpt-6.2-sol'}])
        self.assertEqual([r['provider'] for r in out['routes']], ['claude-subscription-directsdk-experimental', 'openai-codex'])

    def test_custom_endpoint_shows_host_only(self):
        out = _policy({'model': {'provider': 'custom', 'default': 'local-model',
                                 'base_url': 'https://user:pw@llm.example.internal:8443/v1?key=secret'}})
        self.assertEqual(out['routes'], [{'provider': 'custom', 'model': 'local-model', 'endpoint': 'llm.example.internal'}])
        self.assertNotIn('secret', repr(out['routes']))
        self.assertNotIn('pw@', repr(out['routes']))

    def test_unset_model_is_shown_as_auto(self):
        self.assertEqual(_policy({})['routes'], [{'provider': 'auto', 'model': 'auto'}])

    def test_config_change_changes_stamp(self):
        cfg = {'model': {'provider': 'x', 'default': 'y'}}
        self.assertNotEqual(_policy(cfg, text='a: 1\n')['stamp'], _policy(cfg, text='a: 2\n')['stamp'])
