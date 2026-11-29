import json
from pathlib import Path
from types import SimpleNamespace
from unittest import TestCase
from unittest.mock import Mock

import test_service as fixture
from service import Refusal, Service
from workflow import Workflow


class WorkflowTests(TestCase):
    def setUp(self):
        self.f=fixture.DashboardTest()
        self.f.setUp()
        self.addCleanup(self.f.doCleanups)
        self.service=self.f.service
        self.complete=Mock(return_value=SimpleNamespace(parsed={'findings':[{'hypothesis':'inspect_execution_evidence','evidence':[1]}]}))
        self.policy={'routes':[{'provider':'fixture','model':'never-called'}],'stamp':'fixture','local_review':True}
        self.runtime=Workflow(Path('.'),self.f.root,'generation-test',self.complete,lambda:self.service,policy=lambda _:self.policy,tool_policy=lambda:True)
        self.runtime.tool_ready=True
        self.service.workflow=self.runtime
        self.f.set_job('default',next_run_at=fixture.ts(1200),last_status='error',last_run_at=fixture.ts(-40),failure_streak=2,last_error='never-leave 429')
        self.f.runrow('default','failure',-40,'failed')
        self.selection=[{'profile':'default','job':'samejob'}]

    def preview(self):
        return self.f.check('diagnosis_preview',selection=self.selection)

    def diagnose(self):
        return self.f.check('diagnose',token=self.preview()['token'])

    def case(self):
        d=self.diagnose()
        return self.f.check('review_launch',diagnosis_id=d['diagnosis_id'],selection=self.selection,accept_profile_context=True)['case']

    def bind(self,c):
        return self.f.check('review_bind',case_id=c['id'],session='new-exact-local',stored='new-stored-local')

    def test_metadata_only_and_cache_preview_never_calls_model(self):
        x=self.preview()
        self.complete.assert_not_called()
        self.assertEqual(x['refs'][0]['profile'],'default')
        self.assertEqual(x['evidence'][0]['profile_group'],1)
        first=self.f.check('diagnose',token=x['token'])
        self.assertEqual(self.f.call('diagnose',token=x['token'])['code'],'diagnosis_expired')
        packet=json.dumps(self.complete.call_args.kwargs)
        for forbidden in ('never-leave','samejob','default','private-test-prompt','failure"','worker'):
            self.assertNotIn(forbidden,json.dumps(self.complete.call_args.kwargs['input']))
        self.assertNotIn('provider',self.complete.call_args.kwargs)
        self.assertIn('json_schema',self.complete.call_args.kwargs)
        second=self.diagnose()
        self.assertTrue(second['cached'])
        self.assertEqual(second['diagnosis_id'],first['diagnosis_id'])
        self.assertEqual(self.complete.call_count,1)

    def test_route_or_evidence_drift_never_calls_model(self):
        x=self.preview()
        self.policy={**self.policy,'stamp':'changed'}
        self.assertEqual(self.f.call('diagnose',token=x['token'])['code'],'diagnosis_stale')
        x=self.preview()
        self.f.set_job('default',name='changed name')
        self.assertEqual(self.f.call('diagnose',token=x['token'])['code'],'diagnosis_stale')
        self.assertFalse(self.f.call('diagnosis_preview',selection=self.selection*2)['ok'])
        self.complete.assert_not_called()

    def test_wrong_model_reference_and_no_launch_on_stale_diagnosis(self):
        self.complete.return_value=SimpleNamespace(parsed={'findings':[{'hypothesis':'delivery_path_problem','evidence':[1]}]})
        self.assertEqual(self.f.call('diagnose',token=self.preview()['token'])['code'],'diagnosis_invalid_result')
        self.complete.return_value=SimpleNamespace(parsed={'findings':[]})
        diagnosis=self.diagnose()
        self.f.set_job('default',name='changed name')
        deny=self.f.call('review_launch',diagnosis_id=diagnosis['diagnosis_id'],selection=self.selection,accept_profile_context=True)
        self.assertEqual(deny['code'],'diagnosis_stale')

    def test_exact_session_proposes_only_then_operator_applies_once(self):
        c=self.case()
        again=self.case()
        self.assertEqual(c['id'],again['id'])
        before=(self.f.root/'cron/jobs.json').read_bytes()
        bound=self.bind(c)
        self.assertNotIn('private-test-prompt',bound['brief'])
        self.assertEqual(self.f.call('review_bind',case_id=c['id'],session='foreign',stored='foreign')['code'],'diagnosis_stale')
        tool=self.runtime.tool
        self.assertFalse(json.loads(tool({'action':'inspect'},session_id='foreign'))['ok'])
        self.assertFalse(json.loads(tool({'action':'inspect'},session_id='foreign',conversation_id='new-exact-local'))['ok'])
        self.assertEqual(self.runtime.guard_tool(tool_name='terminal',session_id='new-exact-local')['action'],'block')
        self.assertIsNone(self.runtime.guard_tool(tool_name='terminal',session_id='foreign'))
        self.assertIsNone(self.runtime.guard_tool(tool_name='tool_call',session_id='new-exact-local',args={'calls':[{'name':'cron_control_review','arguments':{'action':'inspect'}}]}))
        self.assertEqual(self.runtime.guard_tool(tool_name='tool_call',session_id='new-exact-local',args={'calls':[{'name':'terminal','arguments':{}}]})['action'],'block')
        self.assertFalse(json.loads(tool({'action':'apply','ref':1},session_id='new-exact-local'))['ok'])
        self.assertEqual(json.loads(tool({'action':'inspect'},session_id='new-exact-local'))['evidence'][0]['job'],'samejob')
        pause=json.loads(tool({'action':'propose_pause','ref':1},session_id='new-exact-local'))
        self.assertEqual(pause['status'],'proposal_only')
        self.assertEqual((self.f.root/'cron/jobs.json').read_bytes(),before)
        self.assertFalse(self.f.call('review_apply',case_id=c['id'],proposal_id=pause['proposal_id'])['ok'])
        self.f.check('review_record',case_id=c['id'],session='new-exact-local',admission='test-admission')
        self.service.mutate=Mock(return_value={'revision':'verified-by-native-in-real-api'})
        out=self.f.check('review_apply',case_id=c['id'],proposal_id=pause['proposal_id'])
        self.assertEqual(out['case']['proposals'][0]['status'],'applied')
        self.assertEqual(self.service.mutate.call_args.args[0]['owner_profile'],'default')
        self.assertIn('approval_revision',self.service.mutate.call_args.args[0])
        self.assertFalse(self.f.call('review_apply',case_id=c['id'],proposal_id=pause['proposal_id'])['ok'])
        self.service.mutate.assert_called_once()

    def test_unknown_effect_is_not_retried(self):
        c=self.case(); self.bind(c)
        self.f.check('review_record',case_id=c['id'],session='new-exact-local',admission='test-admission')
        p=json.loads(self.runtime.tool({'action':'propose_pause','ref':1},session_id='new-exact-local'))
        self.service.mutate=Mock(side_effect=Refusal('write_unverified'))
        out=self.f.check('review_apply',case_id=c['id'],proposal_id=p['proposal_id'])
        self.assertEqual(out['case']['proposals'][0]['status'],'unknown')
        self.assertFalse(self.f.call('review_apply',case_id=c['id'],proposal_id=p['proposal_id'])['ok'])
        self.service.mutate.assert_called_once()

    def test_old_generation_and_unknown_submit_refuse_tool_or_write(self):
        c=self.case(); self.bind(c)
        p=json.loads(self.runtime.tool({'action':'propose_pause','ref':1},session_id='new-exact-local'))
        self.f.check('review_record',case_id=c['id'],session='new-exact-local',admission=None)
        self.assertFalse(json.loads(self.runtime.tool({'action':'inspect'},session_id='new-exact-local'))['ok'])
        self.assertEqual(self.f.call('review_apply',case_id=c['id'],proposal_id=p['proposal_id'])['code'],'review_stale')
        self.assertEqual(self.service.bound_review_sessions(),{'new-exact-local'})
        self.runtime.generation='another-boot'
        self.assertEqual(self.f.check('review_list')['cases'][0]['proposals'][0]['status'],'expired')

    def test_existing_case_and_proposal_do_not_bypass_changed_real_job(self):
        c=self.case(); self.bind(c)
        self.f.check('review_record',case_id=c['id'],session='new-exact-local',admission='test-admission')
        p=json.loads(self.runtime.tool({'action':'propose_pause','ref':1},session_id='new-exact-local'))
        self.f.runrow('default','recovers',-1)
        self.service.mutate=Mock()
        self.assertEqual(self.f.call('review_apply',case_id=c['id'],proposal_id=p['proposal_id'])['code'],'review_stale')
        self.service.mutate.assert_not_called()
