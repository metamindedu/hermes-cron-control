import json
import os
import sqlite3
import sys
import tempfile
import unittest
from contextlib import closing
from datetime import datetime, timezone
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import Mock

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from service import Service, WIRE, TRIAGE_SCHEMA, response_excerpt, validate_triage
from workflow import Workflow

STAMP = datetime(2026, 1, 1, tzinfo=timezone.utc).timestamp()


def ts(delta):
    return datetime.fromtimestamp(STAMP + delta, timezone.utc).isoformat()


class TriageFixture(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.root = Path(self.tmp.name).resolve()
        self.now = STAMP
        self.sources = [('default', self.root), ('worker', self.root / 'profiles/worker')]
        for profile, home in self.sources:
            (home / 'cron').mkdir(parents=True)
            (home / 'cron/jobs.json').write_text(json.dumps({'jobs': [
                dict(id='job1', name='Job One', enabled=True, state='scheduled',
                     schedule={'expr': '0 9 * * *'}, prompt='secret prompt text')]}), encoding='utf-8')
            with closing(sqlite3.connect(home / 'cron/executions.db')) as c, c:
                c.execute('CREATE TABLE executions (id TEXT PRIMARY KEY, job_id TEXT, source TEXT, status TEXT, '
                          'claimed_at TEXT, started_at TEXT, finished_at TEXT, error TEXT)')
        self.service = Service(self.root, inventory=lambda: self.sources[:], clock=lambda: self.now)

    def run_row(self, profile, rid, delta, state='completed', job='job1'):
        with closing(sqlite3.connect(dict(self.sources)[profile] / 'cron/executions.db')) as c, c:
            c.execute('INSERT INTO executions VALUES(?,?,?,?,?,?,?,?)',
                      (rid, job, 'scheduler', state, ts(delta - 2), ts(delta - 2),
                       ts(delta) if state != 'running' else None, 'boom 429' if state == 'failed' else None))

    def report(self, profile, job, delta, body, prompt='secret prompt text', mode=None):
        folder = dict(self.sources)[profile] / 'cron/output' / job
        folder.mkdir(parents=True, exist_ok=True)
        when = datetime.fromtimestamp(STAMP + delta, timezone.utc)
        path = folder / (when.strftime('%Y-%m-%d_%H-%M-%S') + '.md')
        head = '# Cron Job: x\n\n**Job ID:** job1\n**Run Time:** x\n**Schedule:** 0 9 * * *\n\n'
        if mode:
            head += f'**Mode:** {mode}\n'
        archive = (head + f'**Prompt Characters:** {len(prompt)}\n## Prompt\n\n{prompt}\n\n'
                   f'**Response Characters:** {len(body)}\n## Response\n\n{body}\n')
        path.write_text(archive, encoding='utf-8')
        os.utime(path, (STAMP + delta, STAMP + delta))
        return path

    def call(self, op, **kwargs):
        return self.service.dispatch({'wire': WIRE, 'op': op, 'owner': self.service.owner, **kwargs})

    def check(self, op, **kwargs):
        result = self.call(op, **kwargs)
        self.assertTrue(result['ok'], result.get('code'))
        return result


class TriageServiceTests(TriageFixture):
    def test_wire3_is_accepted_and_echoed(self):
        result = self.service.dispatch({'wire': 3, 'op': 'snapshot'})
        self.assertTrue(result['ok'])
        self.assertEqual(result['version'], 3)

    def test_failed_run_is_rule_follow_up_and_pending(self):
        self.run_row('default', 'fail-1', -10, 'failed')
        snapshot = self.check('snapshot')
        self.assertEqual(snapshot['triage'], {'enabled': True, 'pending': 1, 'follow_up': 0,
                                              'since': STAMP - 86400, 'version': 1, 'changed': 0, 'handled': 0})
        plan = self.service.triage_plan()
        self.assertEqual(plan['pending'], 1)
        self.assertEqual(plan['ai'], [])
        self.assertEqual(plan['rule'][0]['verdict'], 'follow_up')
        self.assertEqual(plan['rule'][0]['source'], 'rule')
        self.service.triage_store(plan['rule'])
        after = self.check('snapshot')
        self.assertEqual(after['triage']['pending'], 0)
        # A rule-classified failure is an operational issue, not a result follow-up.
        self.assertEqual(after['triage']['follow_up'], 0)
        self.assertEqual(after['runs'][0]['triage']['verdict'], 'follow_up')
        self.assertEqual(self.check('snapshot', run_state='follow_up')['runs'], [])

    def test_rule_failure_cannot_open_result_review(self):
        self.run_row('default', 'fail-1', -10, 'failed')
        self.service.triage_store(self.service.triage_plan()['rule'])
        with self.assertRaises(Exception) as caught:
            self.service.followup_basis('default', 'fail-1')
        self.assertIn('run_not_follow_up', str(caught.exception))

    def test_per_job_and_global_switches_gate_pending(self):
        self.run_row('default', 'fail-1', -10, 'failed')
        self.run_row('default', 'ok-1', -9)
        self.report('default', 'job1', -9, '정보성 결과입니다.')
        # AI off for the job: the completed result is not classified, but the
        # failed run still gets a free rule verdict and stays pending.
        self.check('triage_job', owner_profile='default', job='job1', enabled=False)
        snapshot = self.check('snapshot')
        self.assertFalse(snapshot['jobs'][0]['triage'])
        self.assertEqual(snapshot['triage']['pending'], 1)
        plan = self.service.triage_plan()
        self.assertEqual(plan['ai'], [])
        self.assertEqual([r['state'] for r in plan['rule']], ['failed'])
        # Global off is the same for AI, never for rule classification.
        self.check('triage_job', owner_profile='default', job='job1', enabled=None)
        self.check('triage', enabled=False)
        self.assertFalse(self.check('snapshot')['jobs'][0]['triage'])
        self.assertEqual(self.service.triage_plan()['ai'], [])
        self.check('triage', enabled=True)
        snapshot = self.check('snapshot')
        self.assertTrue(snapshot['jobs'][0]['triage'])
        self.assertEqual(snapshot['triage']['pending'], 2)
        self.assertEqual(len(self.service.triage_plan()['ai']), 1)
        self.assertEqual(self.call('triage_job', owner_profile='default', job='nope', enabled=False)['code'], 'job_not_found')
        self.assertEqual(self.call('triage', enabled='yes')['code'], 'invalid_request')

    def test_completed_run_uses_response_excerpt_only(self):
        self.run_row('default', 'ok-1', -10)
        self.report('default', 'job1', -10, '브리핑 초안입니다. 승인 후 발행하세요.')
        plan = self.service.triage_plan()
        self.assertEqual(plan['pending'], 1)
        self.assertEqual(len(plan['ai']), 1)
        self.assertIn('승인 후 발행하세요', plan['ai'][0]['excerpt'])
        self.assertNotIn('secret prompt', plan['ai'][0]['excerpt'])
        self.assertEqual([r['id'] for r in self.check('snapshot')['runs']], ['ok-1'])

    def test_completed_without_report_is_none_rule(self):
        self.run_row('default', 'ok-2', -10)
        plan = self.service.triage_plan()
        self.assertEqual(plan['ai'], [])
        self.assertEqual(plan['rule'][0]['verdict'], 'none')

    def test_prompt_heading_is_not_mistaken_for_response(self):
        self.run_row('default', 'ok-1', -10)
        prompt = '프롬프트 예시' + chr(10) * 2 + '## Response' + chr(10) * 2 + '가짜 응답'
        self.report('default', 'job1', -10, '진짜 응답', prompt=prompt)
        excerpt = self.service.triage_plan()['ai'][0]['excerpt']
        self.assertEqual(excerpt, '진짜 응답')
        self.assertNotIn('가짜', excerpt)

    def test_script_report_is_rule_only_even_with_heading(self):
        self.run_row('default', 'ok-1', -10)
        self.report('default', 'job1', -10, '스크립트 출력 ## Response 가짜', mode='no_agent (script)')
        plan = self.service.triage_plan()
        self.assertEqual(plan['ai'], [])
        self.assertEqual(plan['rule'][0]['verdict'], 'none')

    def test_unframed_archive_is_not_mined(self):
        self.run_row('default', 'ok-1', -10)
        folder = self.root / 'cron/output/job1'
        folder.mkdir(parents=True, exist_ok=True)
        when = datetime.fromtimestamp(STAMP - 10, timezone.utc)
        path = folder / (when.strftime('%Y-%m-%d_%H-%M-%S') + '.md')
        archive = ('# Cron Job: x' + chr(10) * 2 + '## Prompt' + chr(10) + 'secret prompt text' +
                   chr(10) * 2 + '## Response' + chr(10) + '본문' + chr(10))
        path.write_text(archive, encoding='utf-8')
        os.utime(path, (STAMP - 10, STAMP - 10))
        plan = self.service.triage_plan()
        self.assertEqual(plan['ai'], [])
        self.assertEqual(plan['rule'][0]['verdict'], 'none')

    def test_script_header_long_title_and_prompt_mention(self):
        self.run_row('default', 'ok-1', -10)
        long_title = '긴 제목 ' * 5000
        self.report('default', 'job1', -10, '스크립트 출력', mode='no_agent (script)')
        # Rewrite the header with a long title and script mode.
        folder = self.root / 'cron/output/job1'
        path = next(folder.glob('*.md'))
        text = path.read_text(encoding='utf-8')
        path.write_text(text.replace('# Cron Job: x', '# Cron Job: ' + long_title), encoding='utf-8')
        self.assertEqual(self.service.triage_plan()['ai'], [])
        # An ordinary prompt that mentions "(script)" is not a script archive.
        self.run_row('default', 'ok-2', -9)
        self.report('default', 'job1', -9, '응답 본문', prompt='프롬프트에서 (script) 모드를 언급합니다')
        plan = self.service.triage_plan()
        self.assertEqual(len(plan['ai']), 1)
        self.assertEqual(plan['ai'][0]['excerpt'], '응답 본문')

    def test_embedded_frame_in_unframed_archive_is_ignored(self):
        self.run_row('default', 'ok-1', -10)
        folder = self.root / 'cron/output/job1'
        folder.mkdir(parents=True, exist_ok=True)
        when = datetime.fromtimestamp(STAMP - 10, timezone.utc)
        path = folder / (when.strftime('%Y-%m-%d_%H-%M-%S') + '.md')
        embedded = ('# outer' + chr(10) * 2 + '**Prompt Characters:** 4' + chr(10) + '## Prompt' + chr(10) * 2 +
                    'fake' + chr(10) * 2 + '**Response Characters:** 8' + chr(10) + '## Response' + chr(10) * 2 +
                    'embedded' + chr(10))
        outer = '# Cron Job: x' + chr(10) * 2 + '## Prompt' + chr(10) * 2 + 'outer prompt' + chr(10) * 2 + '## Response' + chr(10) * 2 + 'outer response' + chr(10) * 2
        path.write_text(outer + embedded, encoding='utf-8')
        os.utime(path, (STAMP - 10, STAMP - 10))
        self.assertEqual(self.service.triage_plan()['ai'], [])

    def test_claim_is_single_flight(self):
        self.run_row('default', 'ok-1', -10)
        self.report('default', 'job1', -10, '응답')
        plan = self.service.triage_plan()
        first = self.service.triage_claim(plan['ai'])
        second = self.service.triage_claim(plan['ai'])
        self.assertEqual(len(first), 1)
        self.assertEqual(second, [])
        self.assertEqual(self.check('snapshot')['triage']['pending'], 0)

    def test_global_off_blocks_a_planned_batch(self):
        self.run_row('default', 'ok-1', -10)
        self.report('default', 'job1', -10, '응답')
        plan = self.service.triage_plan()
        self.check('triage', enabled=False)
        self.assertEqual(self.service.triage_allowed(plan['ai']), [])
        self.assertEqual(self.service.triage_claim(plan['ai']), [])

    def test_stored_verdicts_stay_visible_when_triage_is_disabled(self):
        self.run_row('default', 'fail-1', -10, 'failed')
        self.run_row('default', 'ok-1', -9)
        self.report('default', 'job1', -9, '정보성 결과입니다.')
        plan = self.service.triage_plan()
        self.service.triage_store(plan['rule'])
        ai = plan['ai'][0]
        self.service.triage_store([{**ai, 'verdict': 'follow_up', 'reason': 'AI', 'next_step': ''}], source='ai')
        self.check('triage', enabled=False)
        # Stored AI verdicts stay visible; the failed rule verdict stays in operational issues.
        page = self.check('snapshot', run_state='follow_up')
        self.assertEqual({r['id'] for r in page['runs']}, {'ok-1'})
        self.assertEqual(page['triage']['follow_up'], 1)
        self.assertEqual(self.service.triage_allowed(plan['ai']), [])

    def test_details_carry_stored_verdict_for_cross_link(self):
        self.run_row('default', 'ok-1', -9)
        self.report('default', 'job1', -9, '승인이 필요합니다.')
        plan = self.service.triage_plan()
        self.service.triage_store(plan['rule'])
        ai = plan['ai'][0]
        self.service.triage_store([{**ai, 'verdict': 'follow_up', 'reason': '승인 필요', 'next_step': ''}], source='ai')
        detail = self.check('details', owner_profile='default', job='job1')
        run = next(r for r in detail['runs'] if r['id'] == 'ok-1')
        self.assertEqual(run['triage']['verdict'], 'follow_up')
        self.assertEqual(run['triage']['source'], 'ai')
        self.assertNotIn('_cause', run)
        self.assertNotIn('_delivery_outcome', run)

    def test_details_signal_follow_up_survives_the_run_page_limit(self):
        jobs_path = self.root / 'cron/jobs.json'
        data = json.loads(jobs_path.read_text(encoding='utf-8'))
        data['jobs'][0].update({'last_run_at': ts(-300), 'last_status': 'delivery_failed',
                                'last_delivery_error': 'smtp 421'})
        jobs_path.write_text(json.dumps(data), encoding='utf-8')
        self.run_row('default', 'ok-keep', -300)
        self.report('default', 'job1', -300, '승인이 필요합니다.')
        item = self.service.triage_plan()['ai'][0]
        self.service.triage_store([{**item, 'verdict': 'follow_up', 'reason': '승인', 'next_step': ''}], source='ai')
        for i in range(105):
            self.run_row('default', f'ok-{i}', -200 + i, 'cancelled')
        detail = self.check('details', owner_profile='default', job='job1')
        self.assertNotIn('ok-keep', [r['id'] for r in detail['runs']])
        self.assertEqual(detail['signal_follow_up'], ['ok-keep'])

    def test_handled_result_leaves_the_open_queue_and_can_be_undone(self):
        self.run_row('default', 'ok-1', -9)
        self.report('default', 'job1', -9, '승인이 필요합니다.')
        item = self.service.triage_plan()['ai'][0]
        self.service.triage_store([{**item, 'verdict': 'follow_up', 'reason': '승인', 'next_step': ''}], source='ai')
        self.assertEqual(self.check('snapshot')['triage']['follow_up'], 1)
        self.assertTrue(self.check('handled', owner_profile='default', job='job1', run='ok-1', handled=True)['handled'])
        snapshot = self.check('snapshot')
        self.assertIn('cron_result_handled_v1', snapshot['features'])
        self.assertEqual(snapshot['triage']['follow_up'], 0)
        self.assertEqual(snapshot['triage']['handled'], 1)
        self.assertEqual(self.check('snapshot', run_state='follow_up')['runs'], [])
        handled = self.check('snapshot', run_state='handled')['runs']
        self.assertEqual([r['id'] for r in handled], ['ok-1'])
        detail = self.check('details', owner_profile='default', job='job1')
        run = detail['runs'][0]
        self.assertTrue(run['handled'])
        self.assertEqual(run['triage']['verdict'], 'follow_up')
        self.assertFalse(handled[0]['read'])
        self.check('handled', owner_profile='default', job='job1', run='ok-1', handled=False)
        self.assertEqual(self.check('snapshot')['triage']['follow_up'], 1)
        self.assertEqual(self.check('snapshot')['triage']['handled'], 0)

    def test_completed_one_shot_failure_stays_in_result_queue(self):
        path = dict(self.sources)['default'] / 'cron/jobs.json'
        data = json.loads(path.read_text(encoding='utf-8'))
        row = next(r for r in data['jobs'] if r['id'] == 'job1')
        row.update({'enabled': False, 'state': 'completed', 'last_status': 'error', 'last_run_at': STAMP - 10})
        path.write_text(json.dumps(data), encoding='utf-8')
        self.run_row('default', 'fail-1', -10, 'failed')
        self.service.triage_store(self.service.triage_plan()['rule'])
        snapshot = self.check('snapshot')
        self.assertEqual(snapshot['triage']['follow_up'], 1)
        self.assertEqual(snapshot['jobs'][0]['insight']['signals'], [])
        self.assertEqual([r['id'] for r in self.check('snapshot', run_state='follow_up')['runs']], ['fail-1'])
        detail = self.check('details', owner_profile='default', job='job1')
        self.assertEqual(detail['signal_follow_up'], [])
        self.assertTrue(self.check('handled', owner_profile='default', job='job1', run='fail-1', handled=True)['handled'])

    def test_handled_requires_a_result_follow_up(self):
        self.run_row('default', 'fail-1', -10, 'failed')
        self.service.triage_store(self.service.triage_plan()['rule'])
        result = self.call('handled', owner_profile='default', job='job1', run='fail-1', handled=True)
        self.assertEqual(result['code'], 'run_not_follow_up')

    def test_quoted_record_in_a_valid_prompt_keeps_the_outer_answer(self):
        self.run_row('default', 'ok-1', -10)
        quoted = ('**Prompt Characters:** 4' + chr(10) + '## Prompt' + chr(10) * 2 + 'fake' +
                  chr(10) * 2 + '**Response Characters:** 8' + chr(10) + '## Response' + chr(10) * 2 +
                  'inner' + chr(10))
        self.report('default', 'job1', -10, 'OUTER', prompt='see this record:' + chr(10) * 2 + quoted)
        excerpt = self.service.triage_plan()['ai'][0]['excerpt']
        self.assertEqual(excerpt, 'OUTER')
        self.assertNotIn('inner', excerpt)

    def test_per_job_off_filters_a_mixed_batch(self):
        jobs_path = self.root / 'cron/jobs.json'
        data = json.loads(jobs_path.read_text(encoding='utf-8'))
        data['jobs'].append(dict(id='job2', name='Job Two', enabled=True, state='scheduled',
                                 schedule={'expr': '0 9 * * *'}, prompt='second'))
        jobs_path.write_text(json.dumps(data), encoding='utf-8')
        self.run_row('default', 'ok-1', -10)
        self.report('default', 'job1', -10, 'one')
        self.run_row('default', 'ok-2', -9, job='job2')
        self.report('default', 'job2', -9, 'two')
        plan = self.service.triage_plan()
        self.assertEqual(len(plan['ai']), 2)
        self.check('triage_job', owner_profile='default', job='job2', enabled=False)
        allowed = self.service.triage_allowed(plan['ai'])
        self.assertEqual({i['job'] for i in allowed}, {'job1'})

    def test_validate_triage_strictness(self):
        items = [{}, {}]
        good = {'results': [{'ref': 1, 'verdict': 'follow_up', 'reason': '필요', 'next_step': '승인'},
                            {'ref': 2, 'verdict': 'none', 'reason': '정보', 'next_step': ''}]}
        self.assertEqual([r['ref'] for r in validate_triage(good, items)], [1, 2])
        for bad in ({'results': [{'ref': 1, 'verdict': 'follow_up', 'reason': 'x', 'next_step': ''}]},
                    {'results': [{'ref': 1, 'verdict': 'maybe', 'reason': 'x', 'next_step': ''},
                                 {'ref': 2, 'verdict': 'none', 'reason': 'y', 'next_step': ''}]},
                    {'results': [{'ref': 1, 'verdict': 'none', 'reason': 'x', 'next_step': '', 'extra': 1},
                                 {'ref': 2, 'verdict': 'none', 'reason': 'y', 'next_step': ''}]},
                    {'findings': []}):
            with self.assertRaises(Exception):
                validate_triage(bad, items)
        with self.assertRaises(Exception):
            response_excerpt(self.root, 'job1', '../../etc/passwd')


class TriageWorkflowTests(TriageFixture):
    def setUp(self):
        super().setUp()
        self.complete = Mock(return_value=SimpleNamespace(parsed={'results': [
            {'ref': 1, 'verdict': 'follow_up', 'reason': '승인이 필요합니다.', 'next_step': '초안을 검토하고 발행을 승인하세요.'}]}))
        self.policy = {'routes': [{'provider': 'nous', 'model': 'deepseek/test'}], 'stamp': 'fixture', 'local_review': True}
        self.runtime = Workflow(Path('.'), self.root, 'generation-test', self.complete,
                                lambda: self.service, policy=lambda _: self.policy, tool_policy=lambda: True)
        self.runtime.alive = True
        self.runtime.tool_ready = True
        self.service.workflow = self.runtime

    def test_triage_run_stores_ai_verdict_without_prompt(self):
        self.run_row('default', 'ok-1', -10)
        self.report('default', 'job1', -10, '브리핑 초안입니다. 승인 후 발행하세요.')
        result = self.check('triage_run')
        self.assertEqual(result['ai'], 1)
        sent = json.dumps(self.complete.call_args.kwargs['input'], ensure_ascii=False)
        self.assertIn('승인 후 발행하세요', sent)
        self.assertNotIn('secret prompt', sent)
        self.assertNotIn('Job One', sent)
        self.assertEqual(self.complete.call_args.kwargs['schema_name'], 'cron_result_triage')
        row = self.check('snapshot')['runs'][0]['triage']
        self.assertEqual(row['verdict'], 'follow_up')
        self.assertEqual(row['source'], 'ai')
        self.assertEqual(row['model'], 'nous/deepseek/test')
        self.assertEqual(self.check('snapshot')['triage']['pending'], 0)

    def test_second_triage_run_does_not_resend(self):
        self.run_row('default', 'ok-1', -10)
        self.report('default', 'job1', -10, '정보성 결과입니다.')
        self.assertEqual(self.check('triage_run')['ai'], 1)
        self.assertEqual(self.check('triage_run')['ai'], 0)
        self.assertEqual(self.complete.call_count, 1)

    def test_triage_failure_is_retried_later_not_hammered(self):
        self.run_row('default', 'ok-1', -10)
        self.report('default', 'job1', -10, '정보성 결과입니다.')
        self.complete.side_effect = RuntimeError('provider down')
        self.assertEqual(self.call('triage_run')['code'], 'triage_failed')
        row = self.check('snapshot')['runs'][0]['triage']
        self.assertEqual(row['verdict'], 'error')
        self.now += 60
        self.assertEqual(self.check('snapshot')['triage']['pending'], 0)
        self.complete.side_effect = None
        self.complete.return_value = SimpleNamespace(parsed={'results': [
            {'ref': 1, 'verdict': 'none', 'reason': '정보성', 'next_step': ''}]})
        self.now += 7 * 3600
        self.assertEqual(self.check('snapshot')['triage']['pending'], 1)
        self.assertEqual(self.check('triage_run')['ai'], 1)

    def test_followup_launch_bind_and_list(self):
        self.run_row('default', 'ok-1', -10)
        self.report('default', 'job1', -10, '브리핑 초안입니다. 승인 후 발행하세요.')
        self.check('triage_run')
        launched = self.check('followup_launch', owner_profile='default', run='ok-1')
        self.assertEqual(launched['case']['state'], 'preparing')
        self.assertIn('Job One', launched['brief'])
        self.assertIn('브리핑 초안입니다', launched['brief'])
        self.assertNotIn('secret prompt', launched['brief'])
        bound = self.check('followup_bind', case_id=launched['case']['id'],
                           session='new-session-1', stored='new-stored-1')
        self.assertEqual(bound['case']['state'], 'submitting')
        recorded = self.check('followup_record', case_id=launched['case']['id'],
                              session='new-session-1', admission='admission-1')
        self.assertEqual(recorded['case']['state'], 'submitted')
        self.assertEqual(recorded['case']['admission'], 'admission-1')
        self.assertEqual(self.check('followup_list')['cases'][0]['session'], 'new-session-1')

    def test_followup_requires_follow_up_verdict(self):
        self.run_row('default', 'ok-1', -10)
        self.report('default', 'job1', -10, '정보성 결과입니다.')
        self.complete.return_value = SimpleNamespace(parsed={'results': [
            {'ref': 1, 'verdict': 'none', 'reason': '정보성', 'next_step': ''}]})
        self.check('triage_run')
        self.assertEqual(self.call('followup_launch', owner_profile='default', run='ok-1')['code'], 'run_not_follow_up')

    def test_followup_requires_terminal_run(self):
        self.run_row('default', 'live-1', 0, 'running')
        self.assertEqual(self.call('followup_launch', owner_profile='default', run='live-1')['code'], 'run_not_found')


if __name__ == '__main__':
    unittest.main()
