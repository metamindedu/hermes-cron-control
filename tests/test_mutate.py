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
        self.svc = Service(self.home, inventory=lambda: [("default", self.home)])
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


    def failed_once(self):
        from cron import jobs as native, executions
        assert bridge is not None
        with bridge._cron_store_scope(self.home):
            job = native.create_job(name='retry-fixture', schedule='in 10m', prompt='test-only', deliver='local')
            jid = job['id']
            rid = executions.create_execution(jid, source='test')['id']
            self.assertTrue(native.mark_job_run(jid, success=False, error='HTTP 402', execution_id=rid))
            executions.finish_execution(rid, success=False, error='HTTP 402', delivery_outcome='delivered')
        self.assertEqual(self.jobs()[0]['state'], 'completed')
        detail = self.call('details', job=jid, run=rid)
        self.assertTrue(detail['ok'], detail)
        self.assertEqual(detail['selected_run']['failure_category'], 'payment_required')
        self.assertEqual(detail['retry_once']['run'], rid)
        return {'job': jid, **detail['retry_once']}

    def test_retry_queues_exactly_one_occurrence_and_leaves_history(self):
        target = self.failed_once()
        previous = self.jobs()[0]
        result = self.call('retry_once', **target)
        self.assertTrue(result['ok'], result)
        self.assertTrue(result['queued'])
        after = self.jobs()[0]
        self.assertEqual(after['id'], previous['id'])
        self.assertEqual(after['state'], 'scheduled')
        self.assertEqual(after['repeat'], {'times': 1, 'completed': 0})
        self.assertEqual(after['canonical_completions'], [target['run']])
        self.assertEqual((after['prompt'], after['deliver']), (previous['prompt'], previous['deliver']))
        old = self.call('details', job=target['job'], run=target['run'])
        self.assertEqual(old['selected_run']['state'], 'failed')
        self.assertTrue(old['job']['retry_pending'])
        self.assertIsNone(old['retry_once'])
        self.assertEqual(self.call('retry_once', **target)['code'], 'retry_stale')
        self.assertEqual(self.call('run', job=target['job'])['code'], 'retry_pending')
        self.assertEqual(self.jobs(), [after])

    def test_retry_refuses_competing_ledger_writer_and_newer_attempt(self):
        from cron import executions
        assert bridge is not None
        target = self.failed_once()
        previous = self.jobs()
        with closing(sqlite3.connect(self.home/'cron/executions.db')) as db:
            db.execute('BEGIN IMMEDIATE')
            self.assertEqual(self.call('retry_once', **target)['code'], 'job_store_busy')
        self.assertEqual(self.jobs(), previous)
        with bridge._cron_store_scope(self.home):
            rid = executions.create_execution(target['job'], source='test')['id']
            executions.finish_execution(rid, success=True)
        self.assertEqual(self.call('retry_once', **target)['code'], 'retry_stale')
        self.assertIsNone(self.call('details', job=target['job'], run=target['run'])['retry_once'])
        self.assertEqual(self.jobs(), previous)

    def test_failed_off_schedule_run_is_not_a_pending_retry(self):
        from cron import jobs as native, executions
        assert bridge is not None
        with bridge._cron_store_scope(self.home):
            job = native.create_job(name='manual-fixture', schedule='in 10m', prompt='test-only', deliver='local')
            jid = job['id']
            native.trigger_job(jid)
            rid = executions.create_execution(jid, source='test')['id']
            self.assertTrue(native.claim_job_for_fire(jid, manual=True))
            self.assertTrue(native.mark_job_run(jid, success=False, error='HTTP 402', execution_id=rid))
            executions.finish_execution(rid, success=False, error='HTTP 402')
        row = self.jobs()[0]
        self.assertEqual(row['next_run_at'], job['next_run_at'])
        self.assertEqual(row['repeat']['completed'], 0)
        detail = self.call('details', job=jid, run=rid)
        self.assertTrue(detail['ok'], detail)
        self.assertFalse(detail['job']['retry_pending'])
        self.assertIsNone(detail['retry_once'])
        self.assertTrue(self.call('run', job=jid)['ok'])

    def test_retry_requires_current_definition_and_canonical_computation_failure(self):
        from cron import jobs as native
        from service import row_hash
        assert bridge is not None
        target = self.failed_once()
        for fields in ({'prompt':'new definition'}, {'last_status':'delivery_failed'},
                       {'last_status':'error', 'canonical_completions':[]}):
            with bridge._cron_store_scope(self.home):
                native.update_job(target['job'], fields)
            self.assertEqual(self.call('retry_once', **target)['code'], 'retry_stale')
            if 'prompt' not in fields:
                fresh = {**target, 'revision': row_hash(self.jobs()[0])}
                self.assertEqual(self.call('retry_once', **fresh)['code'], 'retry_stale')


if __name__ == "__main__":
    unittest.main()
