"""Host-entry checks that do not need a live dashboard."""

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
