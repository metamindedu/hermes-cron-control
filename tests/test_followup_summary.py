"""Contract fixtures only: no scheduler, model, live profile or referenced artifact I/O."""
from contextlib import ExitStack, contextmanager
import json
import os
from pathlib import Path
import runpy
import sys
from types import SimpleNamespace
import unittest
from unittest.mock import Mock, patch

from test_triage import TriageFixture, STAMP
import service
from workflow import Workflow


def summary(**fields):
    return dict({'version': 1, 'action': 'none', 'evidence': 'verified', 'freshness': 'new',
                 'summary': 'Checked the totals; they match.', 'next_step': '', 'artifacts': []}, **fields)


def artifact(ref, **fields):
    return dict({'kind': 'html', 'reference': ref, 'label': 'Inventory report', 'availability': 'reported'}, **fields)


@contextmanager
def deny_artifact_io(path):
    # Other paths (writer archive / fixture ledger / plugin state) remain usable.
    with ExitStack() as stack:
        def guard(original):
            def checked(first, *args, **kwargs):
                if isinstance(first, (str, os.PathLike)) and os.path.normcase(os.fspath(first)) == os.path.normcase(str(path)):
                    raise AssertionError('consumer touched referenced HTML via ' + str(original))
                return original(first, *args, **kwargs)
            return checked
        for owner, name in ((Path, 'open'), (Path, 'resolve'), (Path, 'stat'), (os, 'stat'), (os, 'open')):
            stack.enter_context(patch.object(owner, name, guard(getattr(owner, name))))
        for name in ('builtins.open', 'io.open'):
            mod, func = name.split('.')
            stack.enter_context(patch(name, guard(getattr(__import__(mod), func))))
        for name in ('socket.getaddrinfo', 'socket.socket.connect', 'subprocess.Popen', 'os.system'):
            stack.enter_context(patch(name, side_effect=AssertionError(name)))
        yield


class SummaryTests(TriageFixture):
    def setUp(self):
        super().setUp()
        self.complete = Mock()
        self.answer('none')
        self.runtime = Workflow(Path('.'), self.root, 'test-summary', self.complete, lambda: self.service,
                                policy=lambda _: {'routes': [{'provider': 'synthetic', 'model': 'fixture'}]})
        self.service.workflow = self.runtime

    def answer(self, verdict):
        self.complete.return_value = SimpleNamespace(parsed={'results': [
            {'ref': 1, 'verdict': verdict, 'reason': '합성 판정', 'next_step': ''}]})

    def create(self, body, rid='run1', delta=-10, **kwargs):
        self.run_row('default', rid, delta)
        return self.report('default', 'job1', delta, body, **kwargs)

    def sent(self):
        return json.loads(self.complete.call_args.kwargs['input'][0]['text'])['results'][0]

    def verdict(self, rid='run1'):
        return self.service.triage_rows()[('default', rid)]['verdict']

    def test_late_long_summary_and_html_are_data_only_end_to_end(self):
        path = self.root / 'private report.html'
        path.write_text('<html>private inventory 912</html>', encoding='utf-8')
        url = 'https://private.invalid/data?key=fixture'
        block = service.serialize_followup_summary(summary(action='required', summary='x' * 4800 + ' approval remaining',
            next_step='Check ' + str(path), artifacts=[artifact(str(path)), artifact(url, kind='url', label=url)]))
        self.create('PRIVATE PREFIX' * 400 + '\n' + block, prompt='Not input: ' + service.serialize_followup_summary(summary()))
        with deny_artifact_io(path):
            self.assertEqual(self.check('triage_run')['ai'], 1)
            sent = self.sent()
            self.assertIn('approval remaining', sent['followup_summary']['summary'])
            self.assertNotIn('excerpt', sent)
            self.assertEqual(set(sent['followup_summary']['artifacts'][0]), {'label', 'kind', 'availability'})
            encoded = json.dumps(sent)
            for secret in ('private report.html', 'private.invalid', 'PRIVATE PREFIX', 'private inventory', 'Not input:'):
                self.assertNotIn(secret, encoded)
            self.assertEqual(self.verdict(), 'follow_up')
            detail = self.check('details', owner_profile='default', job='job1', run='run1')['selected_run']
            self.assertEqual(detail['followup_summary'], sent['followup_summary'])
            brief = self.check('followup_launch', owner_profile='default', run='run1', language='ko')['brief']
            self.assertIn('미검증 참조', brief)
            self.assertIn('private report.html', brief)
            self.assertIn(url, brief)
            self.assertNotIn('private inventory', brief)
            self.assertNotIn('PRIVATE PREFIX', brief)

    def test_closed_contract_never_repairs_input(self):
        base = service.serialize_followup_summary(summary())
        records = [dict(version=True), dict(version=2), dict(action='later'), dict(extra=42), dict(next_step=None),
                   dict(summary='z'*6001), dict(next_step='z'*2001), dict(artifacts=[artifact('/x')]*9),
                   dict(artifacts=[artifact('x'*1025)]), dict(artifacts=[artifact('x', verified=True)]),
                   dict(artifacts=[artifact('x', label='x'*161)]), dict(artifacts=[artifact('x', kind='run')])]
        bad = [base + '\n' + base, base[:-2], base.replace('"version":1', '"version":2,"version":1'),
               base.replace('{', '{'+' '*24000, 1), base.replace('\n```', '\n ```'),
               base.replace('"summary":', '"extra":[1],"summary":'), base.replace('"version":1,',''),
               base.replace('"artifacts":[]', '"artifacts":[{"kind":"url","kind":"html","label":"x","reference":"a","availability":"reported"}]')]
        for changes in records:
            bad.append('```cron-control-followup\n'+json.dumps(summary(**changes))+'\n```')
            with self.assertRaises(ValueError):
                service.serialize_followup_summary(summary(**changes))
        for text in bad:
            with self.subTest(prefix=text[:80]):
                item = service._evidence('default', 'run1', 'job1', 'fixture.md', text)
                self.assertEqual(item['summary_projection'], {'format':'invalid','artifacts':[],'evidence_gap':True})
                self.assertEqual(item['excerpt'], '')
        self.create(bad[3]); self.check('triage_run')
        self.assertEqual(self.verdict(), 'follow_up')

    def test_long_prose_with_citations_does_not_force_followup_but_reference_only_does(self):
        for ref in ('MEDIA:</secret/a b.html>', '[label](https://private.invalid/report)', 'https://private.invalid/report'):
            with self.subTest(ref=ref):
                prose = '이번 주 연구 브리핑을 정상 작성했습니다. ' * 160
                body = prose + '\n' + ref
                item = service._evidence('p','r','j','f', body)
                self.assertTrue(item['summary_projection']['truncated'])
                self.assertFalse(item['summary_projection']['evidence_gap'])
                self.assertEqual(item['summary_projection']['summary'], prose[:3200])
                self.assertEqual(len(item['summary_data']['artifacts']), 1)
        self.create(body, 'run2', -20); self.check('triage_run')
        self.assertEqual(self.verdict('run2'), 'none')
        self.create('MEDIA:/secret/a b.html'); self.check('triage_run')
        self.assertNotIn('/secret', str(self.sent()))
        self.assertEqual(self.verdict(), 'follow_up')
        self.create('Everything completed normally.', 'run3', -5); self.check('triage_run')
        self.assertEqual(self.sent()['excerpt'], 'Everything completed normally.')
        self.assertEqual(self.verdict('run3'), 'none')

    def test_clipped_reference_fragment_is_not_factual_evidence(self):
        wrapper = '보고서 링크 '
        for ref, fragment in (('https://fixture.invalid/report', 'htt'),
                              ('[download](https://fixture.invalid/report)', '[down'),
                              ('MEDIA:/fixture/document.pdf', 'MED')):
            with self.subTest(ref=ref):
                start = service.TRIAGE_EXCERPT - len(fragment) - len(wrapper)
                references = (wrapper + ref + '\n') * 130
                prefix = (wrapper + ref + '\n') * (start // (len(wrapper) + len(ref) + 1))
                body = prefix + ' ' * (start - len(prefix)) + wrapper + ref + '\n' + references
                self.assertTrue(body[:service.TRIAGE_EXCERPT].endswith(fragment))
                item = service._evidence('p', 'r', 'j', 'f', body)
                self.assertTrue(item['summary_projection']['truncated'])
                self.assertTrue(item['summary_projection']['evidence_gap'])

    def test_reference_only_markdown_lists_do_not_count_as_factual_evidence(self):
        model_result = {'results': [{'ref': 1, 'verdict': 'none', 'reason': 'No action', 'next_step': ''}]}
        for bullet in ('{}.', '{})', '-'):
            body = '\n'.join(f'{bullet.format(i)} [보고서 링크](https://fixture.invalid/report/{i})' for i in range(1, 101))
            with self.subTest(bullet=bullet):
                item = service._evidence('p', 'r', 'j', 'f', body)
                self.assertTrue(item['summary_projection']['truncated'])
                self.assertTrue(item['summary_projection']['evidence_gap'])
                self.assertEqual(service.validate_triage(model_result, [item])[0]['verdict'], 'follow_up')
                item = service._evidence('p', 'r', 'j', 'f', '1. 모든 작업이 정상 완료됐습니다.\n' + body)
                self.assertFalse(item['summary_projection']['evidence_gap'])
                self.assertEqual(service.validate_triage(model_result, [item])[0]['verdict'], 'none')
        prefix = '보고서 링크\n' + ' ' * (service.TRIAGE_EXCERPT - len('보고서 링크\n88.'))
        body = prefix + '88. [보고서 링크](https://fixture.invalid/report)'
        self.assertTrue(body[:service.TRIAGE_EXCERPT].endswith('88.'))
        item = service._evidence('p', 'r', 'j', 'f', body)
        self.assertTrue(item['summary_projection']['evidence_gap'])

    def test_unchanged_and_uncertain_verdicts(self):
        for i, (fields, answer, expected) in enumerate([
                ({'action':'required','freshness':'unchanged'}, 'none','follow_up'),
                ({'freshness':'unchanged'}, 'follow_up','none'),
                ({'freshness':'unchanged','action':'unknown'}, 'none','follow_up'),
                ({'evidence':'unavailable'}, 'none','follow_up'),
                ({'artifacts':[artifact('/gone.html',availability='unavailable')]}, 'none','follow_up'),
                ({'summary':'[link](https://private.invalid/report)'}, 'none','follow_up')]):
            with self.subTest(fields=fields):
                rid = 'r' + str(i)
                self.answer(answer); self.create(service.serialize_followup_summary(summary(**fields)), rid, -100 + i*5)
                self.assertEqual(self.check('triage_run')['ai'], 1)
                self.assertEqual(self.verdict(rid), expected)

    def test_off_never_creates_a_rule_verdict(self):
        self.create(service.serialize_followup_summary(summary(action='required')))
        self.check('triage', enabled=False); self.check('triage_job', owner_profile='default', job='job1', enabled=True)
        self.assertEqual(self.check('triage_run')['classified'], 0)
        self.check('triage', enabled=True); self.check('triage_job', owner_profile='default', job='job1', enabled=False)
        self.assertEqual(self.check('triage_run')['classified'], 0)
        self.complete.assert_not_called(); self.assertEqual(self.service.triage_rows(), {})

    def test_script_checks_attestation_before_extracting_any_contract(self):
        self.script_job(); self.run_row('default', 'unattested', -20)
        block = 'q'*4000 + '\n' + service.serialize_followup_summary(summary(action='required'))
        self.script_report('default', 'job1', -20, block, marker=False)
        with patch.object(service, '_summary_record', side_effect=AssertionError('unattested stdout parsed')):
            self.assertEqual(self.check('triage_run')['ai'], 0)
        self.complete.assert_not_called()
        self.run_row('default', 'attested', -10); self.script_report('default', 'job1', -10, block)
        self.assertEqual(self.check('triage_run')['ai'], 1)
        self.assertEqual(self.sent()['followup_summary']['action'], 'required')
        self.assertIn('외부 스크립트', self.check('followup_launch',owner_profile='default',run='attested',language='ko')['brief'])
        row = self.check('details', owner_profile='default',job='job1',run='attested')['selected_run']
        self.assertEqual(row['followup_summary'], self.sent()['followup_summary'])

    def test_terminal_handled_rows_stay_terminal(self):
        self.answer('follow_up'); self.create('prefix'*600); self.check('triage_run')
        self.check('handled', owner_profile='default',job='job1',run='run1',handled=True)
        old = self.service.triage_rows()
        self.report('default','job1',-10,'prefix'*600+'\n'+service.serialize_followup_summary(summary()))
        self.assertEqual(self.check('triage_run')['classified'], 0)
        self.assertEqual(self.service.triage_rows(), old)
        self.assertEqual(self.check('snapshot')['triage']['handled'], 1)
        self.assertIsNone(self.service.followup_basis('default','run1')['summary_data'])
        self.assertEqual(self.complete.call_count, 1)

    def test_archive_reference_change_at_final_send_releases_claim(self):
        self.check_last_gate(link_change=False)

    def test_link_change_at_final_send_releases_claim(self):
        self.check_last_gate(link_change=True)

    def check_last_gate(self, link_change):
        prefix = 'p'*4000 + '\n'
        block = lambda ref: service.serialize_followup_summary(summary(artifacts=[artifact(ref)]))
        path = self.create(prefix + block('/a.html'))
        real = self.service.triage_allowed
        calls = 0
        def check(items):
            nonlocal calls
            calls += 1
            if calls == 4:  # Under the final OFF/send lock; after durable claim.
                if link_change:
                    os.utime(path, (STAMP+300, STAMP+300))
                else:
                    self.report('default','job1',-10, prefix + block('/b.html'))
            return real(items)
        with patch.object(self.service,'triage_allowed', side_effect=check):
            self.assertEqual(self.check('triage_run')['ai'], 0)
        self.assertEqual(calls, 4); self.complete.assert_not_called()
        self.assertEqual(self.service.triage_rows(), {})

    def test_launch_bind_rechecks_reference_even_if_projection_identical(self):
        obj = summary(action='required', artifacts=[artifact('/first.html')])
        self.create(service.serialize_followup_summary(obj)); self.check('triage_run')
        case = self.check('followup_launch', owner_profile='default',run='run1')['case']
        obj['artifacts'][0]['reference'] = '/second.html'
        self.report('default','job1',-10,service.serialize_followup_summary(obj))
        self.assertEqual(self.call('followup_bind',case_id=case['id'],session='s',stored='stored')['code'], 'followup_evidence_changed')

    def test_agent_job_identity_cannot_borrow_another_jobs_ai_gate(self):
        path = self.create(service.serialize_followup_summary(summary(action='required', summary='PRIVATE_OTHER_JOB')))
        jobs_path = self.root / 'cron/jobs.json'
        jobs = json.loads(jobs_path.read_text(encoding='utf-8'))
        jobs['jobs'].append({**jobs['jobs'][0], 'id': 'other_job'})
        jobs_path.write_text(json.dumps(jobs), encoding='utf-8')
        self.check('triage_job', owner_profile='default', job='other_job', enabled=False)
        text = path.read_text(encoding='utf-8').replace('**Job ID:** job1', '**Job ID:** other_job')
        path.write_text(text, encoding='utf-8'); os.utime(path, (STAMP-10, STAMP-10))
        with self.assertRaises(service.Refusal):
            service._agent_body(self.root, 'job1', path.name)
        self.assertEqual(self.check('triage_run')['ai'], 0)
        self.assertEqual(self.verdict(), 'error')
        self.complete.assert_not_called()

    def test_locator_projection_preserves_actual_actions_and_link_labels(self):
        prose = 'Checked totals. ' * 280 + 'Multimedia: approval required; contact the operator.'
        item = service._evidence('p', 'r', 'j', 'f', service.serialize_followup_summary(summary(summary=prose)))
        self.assertEqual(item['summary_projection']['summary'], prose)
        text = 'MEDIA:/private/a b.html approval required after report.'
        self.assertIn('approval required after report.', service._redact_locators(text))
        self.assertEqual(service._redact_locators('[Approval required](https://private.invalid/r)'), 'Approval required(◇)')
        self.assertEqual(service._redact_locators('Approval required.', ['a']), 'Approval required.')

    def test_outer_job_capture_uses_the_headers_lf_grammar(self):
        for separator in ('\u2028', '\u2029', '\x85', '\v', '\f'):
            with self.subTest(separator=repr(separator)):
                path = self.report('default', 'job1', -10, service.serialize_followup_summary(summary()))
                raw = path.read_text(encoding='utf-8').replace('# Cron Job: x', '# Cron Job: Weekly' + separator + 'report')
                path.write_text(raw, encoding='utf-8')
                self.assertIn('cron-control-followup', service._agent_body(self.root, 'job1', path.name)[0])
                raw = raw.replace('**Job ID:** job1', '**Job ID:** other_job')
                path.write_text(raw, encoding='utf-8')
                with self.assertRaises(service.Refusal):
                    service._agent_body(self.root, 'job1', path.name)

    def test_media_token_never_searches_later_prose_for_a_filename(self):
        text = 'Checks done. MEDIA:report.html. Approval required before sending invoice.pdf'
        self.assertEqual(service._redact_locators(text), 'Checks done. ◇. Approval required before sending ◇')
        record = service._summary_record(text, text)
        self.assertIsNotNone(record)
        assert record is not None
        self.assertEqual(record['artifacts'][0]['reference'], 'report.html')
        for token in ('report', 'report.html', '<report with spaces.html>', '"report with spaces.html"'):
            for punctuation in ('.', ',', ';', '!', '?', ''):
                with self.subTest(token=token, punctuation=punctuation):
                    text = f'MEDIA:{token}{punctuation} Approval required before sending invoice.pdf'
                    self.assertEqual(service._redact_locators(text), f'◇{punctuation} Approval required before sending ◇')
        path = 'C:/exports/weekly status summary.html'
        self.assertEqual(service._redact_locators(f'MEDIA:{path}. Approval required.', [path]), '◇. Approval required.')
        # An unquoted, unregistered spaced path is ambiguous. Never join later
        # words into its destination; keep the old bare-input safety case too.
        text = 'MEDIA:/secret/a b.html Approval required.'
        self.assertEqual(service._redact_locators(text), '◇ ◇ Approval required.')

    def test_reference_only_gap_matches_exact_projection_with_spaced_locators(self):
        paths = ('C:/exports/weekly status summary.html', 'weekly status summary.html', '주간 점검 결과.html')
        cases = [(path, path) for path in paths]
        cases.append((paths[0], 'See the attached report: [report](reports/weekly.html)'))
        self.answer('follow_up')
        for i, (path, text) in enumerate(cases):
            with self.subTest(text=text):
                obj = summary(summary=text, freshness='unchanged', artifacts=[artifact(path)])
                block = service.serialize_followup_summary(obj)
                projected = service._evidence('p', 'r', 'j', 'f', block)['summary_projection']
                self.assertTrue(projected['evidence_gap'])
                if text == path:
                    self.assertEqual(projected['summary'], '◇')
                rid = 'empty-evidence' + str(i)
                self.create(block, rid, -100 + i*5)
                self.check('triage_run')
                self.assertEqual(self.verdict(rid), 'follow_up')

    def test_reference_presence_is_not_itself_an_evidence_gap(self):
        cases = [
            ('reports/weekly.html', 'none', 'follow_up'),
            ('점검 완료, 남은 조치 없음. 출처: https://private.invalid/report', 'none', 'none'),
            (service.serialize_followup_summary(summary(summary='See report: [report](https://private.invalid/r)', freshness='unchanged')), 'follow_up', 'follow_up'),
            (service.serialize_followup_summary(summary(summary='점검 완료, 남은 조치 없음.', freshness='unchanged', artifacts=[artifact('reports/weekly.html')])), 'follow_up', 'none'),
        ]
        for i, (body, answer, expected) in enumerate(cases):
            with self.subTest(index=i):
                rid = 'reference' + str(i)
                self.answer(answer); self.create(body, rid, -100+i*5)
                self.assertEqual(self.check('triage_run')['ai'], 1)
                self.assertEqual(self.verdict(rid), expected)

    def test_agent_detail_does_not_present_unclassified_summary_as_verdict_basis(self):
        self.create(service.serialize_followup_summary(summary()))
        self.check('triage_run')
        old = self.service.triage_rows()
        self.report('default', 'job1', -10, service.serialize_followup_summary(summary(action='required')))
        selected = self.check('details', owner_profile='default', job='job1', run='run1')['selected_run']
        self.assertEqual(selected['triage']['verdict'], 'none')
        self.assertNotIn('followup_summary', selected)
        self.assertEqual(self.service.triage_rows(), old)

    def test_unreadable_archive_is_isolated_and_never_no_action(self):
        for i, error in enumerate((FileNotFoundError('fixture'), PermissionError('fixture'))):
            good = 'good' + str(i); bad = 'bad' + str(i)
            self.create('Everything completed normally.', good, -100+i*20)
            path = self.create('Do not send unavailable content.', bad, -95+i*20)
            real = service._agent_body
            def read(home, job, file):
                if file == path.name:
                    raise error
                return real(home, job, file)
            with patch.object(service, '_agent_body', side_effect=read):
                result = self.check('triage_run')
            self.assertEqual(result['ai'], 1)
            self.assertEqual(self.verdict(good), 'none')
            self.assertEqual(self.verdict(bad), 'error')
            self.assertNotIn('unavailable content', str(self.sent()))

    def test_mixed_generations_skip_summary_keep_legacy(self):
        feature = 'cron_followup_summary_v1'
        self.assertIn(feature, self.check('snapshot')['features'])
        self.create(service.serialize_followup_summary(summary())); self.create('OK','ok',-5)
        self.runtime.summary_contract = 0
        self.assertNotIn(feature, self.check('snapshot')['features'])
        self.assertEqual([i['run'] for i in self.service.triage_plan()['ai']], ['ok'])
        self.runtime.summary_contract = 1; self.service.summary_contract = 0
        self.assertEqual(self.call('triage_run')['code'], 'diagnosis_unavailable')
        self.runtime.service_factory = lambda: service.Service(self.root, inventory=lambda:self.sources, clock=lambda:self.now)
        self.assertEqual(self.check('triage_run')['ai'], 1)
        self.assertEqual(self.sent()['excerpt'], 'OK')
        self.assertEqual(self.check('triage_run')['ai'], 0)


class ProducerRegistrationTests(unittest.TestCase):
    def test_named_profile_cron_only_optional_section(self):
        # Test the registration callback without importing the host or reading a live home.
        sdk = SimpleNamespace(get_default_hermes_root=Mock(side_effect=AssertionError), get_hermes_home=Mock(side_effect=AssertionError), hermes_home_key=Mock())
        imports = SimpleNamespace(import_user_code=Mock(side_effect=AssertionError))
        with patch.dict(sys.modules, {'hermes_constants': sdk, 'hermes_cli.plugin_isolation': imports}):
            register = runpy.run_path(str(Path(__file__).resolve().parents[1]/'__init__.py'))['register']
        ctx = SimpleNamespace(plugin_id='cron-control', profile_name='fixture',register_system_prompt_section=Mock())
        register(ctx)
        args, kwargs = ctx.register_system_prompt_section.call_args
        self.assertEqual(kwargs, {'position':'after_memory', 'max_chars':4000})
        for platform in ('subagent','cli','gui',None):
            self.assertEqual(args[1]({'platform':platform}), '')
        text = args[1]({'platform':'cron'})
        for term in ('SILENT','exact-output','JSON-only','scope','approval','already inspected','```cron-control-followup'):
            self.assertIn(term,text)
        self.assertLessEqual(len(text),4000)
        for exc in (ValueError(), AttributeError()):
            ctx.register_system_prompt_section.side_effect = exc; register(ctx)
        imports.import_user_code.assert_not_called()
