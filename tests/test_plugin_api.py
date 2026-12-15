"""Host-entry checks that do not need a live dashboard."""

import asyncio
import importlib.util
from pathlib import Path
from unittest import TestCase
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]


def _api():
    spec = importlib.util.spec_from_file_location(
        "cron_control_plugin_api_test", ROOT / "dashboard" / "plugin_api.py")
    if spec is None or spec.loader is None:
        raise RuntimeError("plugin API module could not be loaded")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def _init():
    spec = importlib.util.spec_from_file_location(
        "cron_control_plugin_init_test", ROOT / "__init__.py")
    if spec is None or spec.loader is None:
        raise RuntimeError("plugin init module could not be loaded")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


class LineageTests(TestCase):
    def test_missing_signals_are_unknown(self):
        init = _init()
        self.assertIsNone(init._ctx_lineage(object()))

    def test_one_missing_signal_is_unknown(self):
        init = _init()
        ctx = type('Ctx', (), {'in_delegated_child': lambda self: False})()
        self.assertIsNone(init._ctx_lineage(ctx))

    def test_true_signal_wins(self):
        init = _init()
        ctx = type('Ctx', (), {'in_delegated_child': lambda self: True,
                               'fork_origin': lambda self: ''})()
        self.assertTrue(init._ctx_lineage(ctx))

    def test_both_false_is_not_delegated(self):
        init = _init()
        ctx = type('Ctx', (), {'in_delegated_child': lambda self: False,
                               'fork_origin': lambda self: ''})()
        self.assertFalse(init._ctx_lineage(ctx))


class ScopeGateTests(TestCase):
    def setUp(self):
        self.api = _api()

    def test_default_home_is_accepted(self):
        with patch.object(self.api, "get_hermes_home", return_value=ROOT), \
                patch.object(self.api, "get_default_hermes_root", return_value=ROOT):
            self.assertTrue(self.api._default_scope())

    def test_named_profile_home_is_refused(self):
        with patch.object(self.api, "get_hermes_home", return_value=ROOT / "profiles" / "worker"), \
                patch.object(self.api, "get_default_hermes_root", return_value=ROOT):
            self.assertFalse(self.api._default_scope())

    def test_named_profile_cannot_submit_a_batch_through_the_entrypoint(self):
        from starlette.requests import Request

        async def receive():
            raise AssertionError('the body must not be read outside the default scope')

        with patch.object(self.api, "get_hermes_home", return_value=ROOT / "profiles" / "worker"), \
                patch.object(self.api, "get_default_hermes_root", return_value=ROOT):
            response = asyncio.run(self.api.dashboard(Request({'type': 'http'}, receive=receive)))
        self.assertEqual(response.status_code, 403)
        self.assertIn(b'default_profile_required', response.body)
