"""Focused mutation-path tests for the profile-safe wire service.

These tests use the installed Hermes core with a throwaway HERMES_HOME and a
patched profile resolver. They are skipped when no compatible core checkout is
available, so the normal monitor-only suite remains portable.
"""
from __future__ import annotations

import json
import os
import sqlite3
from contextlib import closing
from pathlib import Path
import sys
import tempfile
import unittest
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from service import Service, WIRE

HERMES_AGENT = Path(os.environ["HERMES_AGENT_ROOT"]) if os.environ.get("HERMES_AGENT_ROOT") else None
if HERMES_AGENT is not None and HERMES_AGENT.is_dir() and str(HERMES_AGENT) not in sys.path:
    sys.path.append(str(HERMES_AGENT))

try:
    import hermes_cli.web_server_cron as bridge
except Exception:  # pragma: no cover - environment-dependent
    bridge = None


@unittest.skipUnless(bridge is not None, "Hermes core is not available")
class MutatePathTest(unittest.TestCase):
    def setUp(self):
        base = Path(os.environ.get("HERMES_TEST_SCRATCH") or tempfile.gettempdir())
        self.tmp = tempfile.TemporaryDirectory(dir=base if base.is_dir() else None)
        self.addCleanup(self.tmp.cleanup)
        self.home = Path(self.tmp.name).resolve()
        self.old_home = os.environ.get("HERMES_HOME")
        os.environ["HERMES_HOME"] = str(self.home)
        self.addCleanup(self._restore_home)
        self.resolver = patch.object(bridge, "_cron_profile_home", lambda p: (p or "default", self.home))
        self.resolver.start()
        self.addCleanup(self.resolver.stop)
        try:
            from hermes_cli import web_server as _web_server
            route_app = _web_server.app
        except Exception:
            route_app = None
        self.svc = Service(self.home, inventory=lambda: [("default", self.home)], route_app=route_app)
        self.original_notify = self.svc.notify_setting

    def _restore_home(self):
        if self.old_home is None:
            os.environ.pop("HERMES_HOME", None)
        else:
            os.environ["HERMES_HOME"] = self.old_home

    def call(self, op, **kwargs):
        return self.svc.dispatch({"wire": WIRE, "op": op, "owner": self.svc.owner, "owner_profile": "default", **kwargs})

    def jobs(self):
        path = self.home / "cron/jobs.json"
        return json.loads(path.read_text(encoding="utf-8")).get("jobs", []) if path.exists() else []

    def create(self, **fields):
        base = {"name": "mutate-test", "schedule": "0 9 * * *", "prompt": "hello"}
        base.update(fields)
        return self.call("create", fields=base)

    def test_create_validates_reasoning_before_writing(self):
        result = self.create(reasoning_effort="bogus")
        self.assertFalse(result["ok"])
        self.assertEqual(result["code"], "native_rejected")
        self.assertEqual(self.jobs(), [])

    def test_create_reasoning_alias_notify_and_edit(self):
        result = self.create(reasoning_effort="false", model="model-a", provider="provider-a")
        self.assertTrue(result["ok"], result)
        self.assertEqual(len(self.jobs()), 1)
        self.assertEqual(self.jobs()[0].get("reasoning_effort"), "none")
        jid = result["job"]
        detail = self.call("details", job=jid)
        self.assertTrue(detail["ok"], detail)
        revision = detail["revision"]

        def fail_notify(_payload):
            raise OSError("notification store unavailable")

        self.svc.notify_setting = fail_notify
        try:
            edited = self.call("edit", job=jid, revision=revision, fields={"prompt": "changed", "notify": False})
        finally:
            self.svc.notify_setting = self.original_notify
        self.assertTrue(edited["ok"], edited)
        self.assertTrue(edited.get("notify_unverified"))
        self.assertEqual(self.jobs()[0]["prompt"], "changed")

    def test_edit_can_clear_reasoning_effort_to_default(self):
        created = self.create(reasoning_effort="false")
        self.assertTrue(created["ok"], created)
        jid = created["job"]
        revision = self.call("details", job=jid)["revision"]
        edited = self.call("edit", job=jid, revision=revision,
                           fields={"reasoning_effort": None})
        self.assertTrue(edited["ok"], edited)
        self.assertIsNone(self.jobs()[0].get("reasoning_effort"))

    def test_create_notify_failure_keeps_one_job(self):
        def fail_notify(_payload):
            raise OSError("notification store unavailable")

        self.svc.notify_setting = fail_notify
        try:
            result = self.create(notify=False)
        finally:
            self.svc.notify_setting = self.original_notify
        self.assertTrue(result["ok"], result)
        self.assertTrue(result.get("notify_unverified"))
        self.assertEqual(len(self.jobs()), 1)

    def test_mutation_rejects_wrong_field_shapes_and_long_values(self):
        bad = self.call("create", fields=[])
        self.assertEqual(bad["code"], "invalid_request")
        long_model = self.create(model="m" * 201)
        self.assertFalse(long_model["ok"])
        self.assertEqual(long_model["code"], "native_rejected")
        self.assertEqual(self.jobs(), [])


    def test_one_shot_retry_is_not_advertised(self):
        # The core has no public one-shot re-arm route; the plugin must not
        # retain a private helper path merely to keep this feature alive.
        result = self.call("snapshot")
        self.assertNotIn("cron_oneshot_retry_v1", result.get("features", []))
        self.assertEqual(self.call("retry_once", job="x", run="y", revision="z")["code"], "invalid_request")

if __name__ == "__main__":
    unittest.main()
