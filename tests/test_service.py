import concurrent.futures
from contextlib import closing
from datetime import datetime, timedelta, timezone
import json
import os
from pathlib import Path
import sqlite3
import sys
import tempfile
import threading
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from service import Service, definition, definition_hash, row_hash, EDIT, WIRE

SCRATCH = Path(os.environ.get('HERMES_TEST_SCRATCH') or tempfile.gettempdir())
STAMP = datetime(2026, 1, 1, tzinfo=timezone.utc).timestamp()
HERMES_AGENT = Path(os.environ['HERMES_AGENT_ROOT']) if os.environ.get('HERMES_AGENT_ROOT') else None
CORE_CONFIG = False
if HERMES_AGENT is not None and HERMES_AGENT.is_dir():
    try:
        sys.path.append(str(HERMES_AGENT))
        import hermes_cli.config_backend as _config_backend
        SCRATCH.mkdir(parents=True, exist_ok=True)
        _probe = SCRATCH / 'crc-config-probe.yaml'
        _probe.write_text('probe: true\n', encoding='utf-8')
        try:
            _config_backend.read_config_doc(_probe)
        finally:
            _probe.unlink(missing_ok=True)
        CORE_CONFIG = True
    except Exception:
        CORE_CONFIG = False


def ts(delta):
    return datetime.fromtimestamp(STAMP + delta, timezone.utc).isoformat()


class DashboardTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory(dir=SCRATCH if SCRATCH.is_dir() else None)
        self.addCleanup(self.tmp.cleanup)
        self.root = Path(self.tmp.name).resolve()
        self.now = STAMP
        self.sources = [('default', self.root), ('worker', self.root / 'profiles/worker')]
        old_home = os.environ.get('HERMES_HOME')
        os.environ['HERMES_HOME'] = str(self.root)
        self.addCleanup(lambda: os.environ.__setitem__('HERMES_HOME', old_home) if old_home is not None else os.environ.pop('HERMES_HOME', None))
        import types
        import hermes_yaml
        from hermes_cli.web_models import ConfigUpdate

        def config_path(profile):
            return (self.root if profile == 'default' else self.root / 'profiles' / profile) / 'config.yaml'

        async def get_config(profile=None, include_defaults=False):
            path = config_path(profile or 'default')
            return hermes_yaml.safe_load(path.read_text(encoding='utf-8-sig')) if path.is_file() else {}

        async def update_config(body: ConfigUpdate, profile=None, preserve_language=False):
            path = config_path(profile or 'default')
            current = hermes_yaml.safe_load(path.read_text(encoding='utf-8-sig')) if path.is_file() else {}
            for key, value in (body.config or {}).items():
                if isinstance(value, dict) and isinstance(current.get(key), dict):
                    current[key].update(value)
                else:
                    current[key] = value
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_text(hermes_yaml.safe_dump(current, sort_keys=False), encoding='utf-8')
            return {'ok': True}

        async def get_profiles():
            rows = []
            for name, home in self.sources:
                path = config_path(name)
                doc = hermes_yaml.safe_load(path.read_text(encoding='utf-8-sig')) if path.is_file() else {}
                model = doc.get('model') if isinstance(doc, dict) else None
                rows.append({'name': name, 'path': str(home),
                             'model': model.get('default') or model.get('model') if isinstance(model, dict) else model,
                             'provider': model.get('provider') if isinstance(model, dict) else ''})
            return {'profiles': rows}

        route_app = types.SimpleNamespace(routes=[
            types.SimpleNamespace(path='/api/profiles', methods={'GET'}, endpoint=get_profiles),
            types.SimpleNamespace(path='/api/config', methods={'GET'}, endpoint=get_config),
            types.SimpleNamespace(path='/api/config', methods={'PUT'}, endpoint=update_config),
        ])
        self.service = Service(self.root, inventory=lambda: self.sources[:], clock=lambda: self.now, route_app=route_app)
        for p, home in self.sources:
            self.create_home(home, p)

    def create_home(self, home, name):
        (home / 'cron').mkdir(parents=True, exist_ok=True)
        (home / 'cron/jobs.json').write_text(json.dumps({'jobs': [dict(id='samejob', name=name, enabled=True,
            state='scheduled', schedule={'expr':'0 9 * * *'}, deliver='telegram', prompt='private-test-prompt')]}), encoding='utf-8')
        with closing(sqlite3.connect(home / 'cron/executions.db')) as c, c:
            c.execute('CREATE TABLE executions (id TEXT PRIMARY KEY, job_id TEXT, source TEXT, status TEXT, claimed_at TEXT, started_at TEXT, finished_at TEXT, error TEXT)')

    def runrow(self, profile, rid, delta, state='completed', job='samejob'):
        with closing(sqlite3.connect(dict(self.sources)[profile] / 'cron/executions.db')) as c, c:
            c.execute('INSERT INTO executions VALUES(?,?,?,?,?,?,?,?)', (rid, job, 'scheduler', state, ts(delta-2), ts(delta-2), ts(delta) if state != 'running' else None, 'test' if state=='failed' else None))

    def call(self, op, **kwargs):
        return self.service.dispatch({'wire':WIRE,'op':op,'owner':self.service.owner,**kwargs})

    def check(self, op, **kwargs):
        result = self.call(op, **kwargs)
        self.assertTrue(result['ok'], result.get('code'))
        return result

    def test_all_profiles_and_same_id_are_isolated(self):
        self.runrow('worker','a',-2,'running')
        r=self.check('snapshot')
        self.assertEqual(len(r['jobs']),2)
        self.assertTrue(all(j['notify'] for j in r['jobs']))
        self.assertEqual([j['profile'] for j in r['jobs'] if j['live']],['worker'])
        self.assertNotIn('private-test-prompt',json.dumps(r))
        before = (self.sources[1][1]/'cron/jobs.json').read_bytes()
        self.check('notify', owner_profile='worker', profile='default', job='samejob', enabled=False)
        self.assertEqual({j['profile']:j['notify'] for j in self.check('snapshot')['jobs']},{'default':True,'worker':False})
        self.assertEqual((self.sources[1][1]/'cron/jobs.json').read_bytes(),before)
        self.assertEqual(self.call('notify', owner_profile='worker', owner='other', job='samejob', enabled=True)['code'],'owner_mismatch')
        self.assertEqual(self.call('notify', profile='default', job='samejob', enabled=False)['code'],'invalid_request')

    def test_defaults_old_rows_new_run_muted_and_persisted(self):
        self.runrow('worker','old',-1)
        self.assertEqual(self.check('claim')['events'],[])
        self.check('notify', owner_profile='worker', job='samejob', enabled=False)
        self.runrow('worker','muted',2)
        self.runrow('default','good',3)
        self.now+=4
        only=self.check('claim')
        self.assertEqual([r['id'] for r in only['events']],['good'])
        self.assertEqual(self.check('claim')['events'],[])
        self.assertEqual(self.check('lease',lease=only['lease'])['active'],[['default','good']])
        self.assertEqual(self.check('ack',lease=only['lease'],dispatched=[['default','good']])['settled'],1)
        self.check('notify', owner_profile='worker', job='samejob', enabled=True)
        self.assertEqual(self.check('claim')['events'],[])
        self.service=Service(self.root,inventory=lambda:self.sources,clock=lambda:self.now)
        self.assertEqual(self.check('claim')['events'],[])
        self.assertEqual(self.check('snapshot')['unread'],3)

    def test_two_pollers_and_lost_lease(self):
        self.check('claim')
        self.runrow('default','failed-1',1,'failed')
        self.now+=3
        with concurrent.futures.ThreadPoolExecutor(2) as ex:
            claimed=list(ex.map(lambda _:self.check('claim'),range(2)))
        self.assertEqual(sum(len(x['events']) for x in claimed),1)
        first=next(x for x in claimed if x['events'])
        self.assertEqual(self.check('ack',lease=first['lease'],dispatched=[])['settled'],0)
        self.now+=46
        self.assertEqual(self.check('lease',lease=first['lease'])['active'],[])
        self.assertEqual(self.check('ack',lease=first['lease'],dispatched=[['default','failed-1']])['settled'],0)
        recovered=self.check('claim')
        self.assertEqual(recovered['events'][0]['id'],'failed-1')
        self.check('notify',owner_profile='default',job='samejob',enabled=False)
        self.assertEqual(self.check('lease',lease=recovered['lease'])['active'],[])
        self.now+=46
        self.assertEqual(self.check('claim')['events'],[])

    def test_retire_hidden_completions_on_unmute(self):
        self.check('claim')
        self.check('notify',owner_profile='default',job='samejob',enabled=False)
        self.runrow('default','hidden',1)
        self.now+=2
        self.check('notify',owner_profile='default',job='samejob',enabled=True)
        self.runrow('default','visible',3,'cancelled')
        self.now+=2
        self.assertEqual([x['id'] for x in self.check('claim')['events']],['visible'])

    def test_global_sort_before_truncation_and_filter(self):
        for i in range(105):self.runrow('default',f'older-{i}',i)
        self.runrow('worker','newest',200,'failed')
        first=self.check('snapshot')
        self.assertEqual(len(first['runs']),100)
        self.assertEqual(first['runs'][0]['id'],'newest')
        second=self.check('snapshot',cursor=first['after'])
        self.assertEqual(len(second['runs']),6)
        self.assertEqual(len({(x['profile'],x['id']) for x in first['runs']+second['runs']}),106)
        self.assertEqual([x['id'] for x in self.check('snapshot',run_profile='worker',run_state='failed')['runs']],['newest'])
        self.check('mark',owner_profile='worker',job='samejob',run='newest',read=True)
        self.assertEqual(self.check('snapshot',run_profile='worker',run_state='unread')['runs'],[])
        self.assertEqual(self.check('snapshot')['unread'],105)

    def set_job(self, profile, **fields):
        file=dict(self.sources)[profile]/'cron/jobs.json'
        payload=json.loads(file.read_text(encoding='utf-8'))
        payload['jobs'][0].update(fields)
        file.write_text(json.dumps(payload),encoding='utf-8')

    def findings(self, profile='default', **query):
        r=self.check('snapshot',**query)
        self.assertEqual(r['insight_version'],1)
        return next(j['insight'] for j in r['jobs'] if j['profile']==profile)

    def test_insights_before_result_page_and_non_effect_of_reading(self):
        self.set_job('default',next_run_at=ts(1200),last_status='error',last_run_at=ts(-240),failure_streak=2,last_error='secret-test 429')
        self.runrow('default','fail-prev',-480,'failed')
        self.runrow('default','fail-latest',-240,'failed')
        self.runrow('default','user-stopped',-180,'cancelled')
        for i in range(101):self.runrow('worker',f'worker-{i}',-150+i)
        result=self.check('snapshot')
        self.assertEqual(len(result['runs']),100)
        self.assertNotIn('fail-latest',[r['id'] for r in result['runs']])
        self.assertNotIn('secret-test', json.dumps(result))
        self.assertNotIn('_cause',json.dumps(result))
        before=self.findings()
        self.assertEqual(before['signals'],[{'at':STAMP-240,'run':'fail-latest','code':'execution_failed','count':2,'level':'high','category':'unknown'}])
        self.check('mark',owner_profile='default',job='samejob',run='fail-latest',read=True)
        self.assertEqual(self.findings(run_profile='worker'),before)
        self.runrow('default','recovered',-3)
        self.assertEqual(self.findings()['signals'],[])

    def test_issue_ack_is_scoped_to_current_signal_and_reopens(self):
        self.set_job('default', next_run_at=ts(-1000), last_status='delivery_failed',
                     last_run_at=ts(-100), last_delivery_error='telegram not configured')
        self.runrow('default','last',-100)
        snap=self.check('snapshot')
        job=next(j for j in snap['jobs'] if j['profile']=='default' and j['id']=='samejob')
        self.assertEqual(job['issue']['open'],2)
        self.assertEqual(job['issue']['state'],'open')
        keys=[s['fingerprint'] for s in job['issue']['signals']]
        before=(self.sources[0][1]/'cron/jobs.json').read_bytes()
        self.check('issue_ack', owner_profile='default', job='samejob', keys=[keys[0]], acked=True, note='확인 메모')
        job=next(j for j in self.check('snapshot')['jobs'] if j['profile']=='default' and j['id']=='samejob')
        self.assertEqual((job['issue']['open'],job['issue']['acked'],job['issue']['state']),(1,1,'partial'))
        with self.service.store() as db:
            self.assertEqual(db.execute('SELECT note FROM issue_acks WHERE profile=? AND job=? AND fingerprint=?',
                                        ('default','samejob',keys[0])).fetchone()[0], '확인 메모')
        self.assertEqual((self.sources[0][1]/'cron/jobs.json').read_bytes(),before)
        self.check('issue_ack', owner_profile='default', job='samejob', keys=[keys[1]], acked=True)
        job=next(j for j in self.check('snapshot')['jobs'] if j['profile']=='default' and j['id']=='samejob')
        self.assertEqual((job['issue']['open'],job['issue']['acked'],job['issue']['state']),(0,2,'acked'))
        self.assertEqual(self.call('issue_ack', owner_profile='default', job='samejob',
                                   keys=['0'*64], acked=True)['code'],'issue_stale')
        self.assertEqual(self.call('issue_ack', owner_profile='default', job='samejob',
                                   keys=['bad'], acked=True)['code'],'invalid_request')
        self.check('issue_ack', owner_profile='default', job='samejob', keys=[keys[0]], acked=False)
        job=next(j for j in self.check('snapshot')['jobs'] if j['profile']=='default' and j['id']=='samejob')
        self.assertEqual(job['issue']['state'],'partial')

    def test_issue_ack_new_failure_reopens_and_other_profile_is_stale(self):
        self.set_job('default', next_run_at=ts(1200), last_status='error',
                     last_run_at=ts(-240), failure_streak=2, last_error='secret-test 429')
        self.runrow('default','fail-prev',-480,'failed')
        self.runrow('default','fail-latest',-240,'failed')
        job=next(j for j in self.check('snapshot')['jobs'] if j['profile']=='default' and j['id']=='samejob')
        key=job['issue']['signals'][0]['fingerprint']
        self.check('issue_ack', owner_profile='default', job='samejob', keys=[key], acked=True)
        self.assertEqual(self.call('issue_ack', owner_profile='worker', job='samejob',
                                   keys=[key], acked=True)['code'],'issue_stale')
        self.runrow('default','fail-new',-60,'failed')
        job=next(j for j in self.check('snapshot')['jobs'] if j['profile']=='default' and j['id']=='samejob')
        self.assertEqual(job['issue']['state'],'open')
        self.assertNotEqual(job['issue']['signals'][0]['fingerprint'],key)

    def test_issue_ack_overdue_reopens_when_next_run_changes(self):
        self.set_job('default', next_run_at=ts(-1000))
        job=next(j for j in self.check('snapshot')['jobs'] if j['profile']=='default' and j['id']=='samejob')
        key=job['issue']['signals'][0]['fingerprint']
        self.check('issue_ack', owner_profile='default', job='samejob', keys=[key], acked=True)
        job=next(j for j in self.check('snapshot')['jobs'] if j['profile']=='default' and j['id']=='samejob')
        self.assertEqual(job['issue']['state'],'acked')
        self.set_job('default', next_run_at=ts(-2000))
        job=next(j for j in self.check('snapshot')['jobs'] if j['profile']=='default' and j['id']=='samejob')
        self.assertEqual(job['issue']['state'],'open')
        self.assertNotEqual(job['issue']['signals'][0]['fingerprint'],key)

    def test_overdue_grace_paused_active_and_partial(self):
        self.set_job('default',next_run_at=ts(-900))
        self.assertEqual(self.findings()['signals'],[])
        self.now+=1
        self.assertEqual([s['code'] for s in self.findings()['signals']],['overdue'])
        self.set_job('worker',next_run_at=ts(-3000),state='paused',enabled=False)
        self.assertEqual(self.findings('worker'),{'status':'not_scheduled','signals':[]})
        self.runrow('default','still-running',-120,'running')
        self.assertEqual(self.findings(),{'status':'running','signals':[]})
        store=self.root/'cron/executions.db'
        store.write_bytes(b'Not a SQLite DB')
        self.assertEqual(self.findings(),{'status':'unknown','signals':[]})

    def test_delivery_status_and_missed_one_shot_separate_from_execution(self):
        self.set_job('default',next_run_at=ts(1500),last_status='delivery_failed',last_run_at=ts(-60),last_delivery_error='NOT-SENT network')
        self.runrow('default','computed',-60,'completed')
        f=self.findings()['signals']
        self.assertEqual([(x['code'],x['run'],x['category']) for x in f],[('delivery_failed','computed','network')])
        self.assertNotIn('NOT-SENT',json.dumps(self.check('snapshot')))
        with closing(sqlite3.connect(self.root/'cron/executions.db')) as c,c:
            c.execute('ALTER TABLE executions ADD COLUMN delivery_outcome TEXT')
            c.execute("UPDATE executions SET delivery_outcome='delivered' WHERE id='computed'")
        self.assertEqual(self.findings()['signals'],[])
        self.set_job('worker',state='completed',enabled=False)
        self.runrow('worker','missed-slot',-220,'missed')
        self.assertEqual([(x['code'],x['run']) for x in self.findings('worker')['signals']],[('missed','missed-slot')])

    def test_safe_exact_report_and_no_alias_or_fallback(self):
        report = self.root/'profiles/worker/cron/output/samejob/2026-01-01_01-02-03.md'
        report.parent.mkdir(parents=True)
        report.write_text('# fixture result', encoding='utf-8')
        d=self.check('details',owner_profile='worker',job='samejob')
        self.assertEqual(d['report_total'],1)
        self.assertEqual(self.check('report',owner_profile='worker',job='samejob',file=report.name)['text'],'# fixture result')
        self.assertEqual(self.call('report',owner_profile='worker',job='samejob',file='../../private')['code'],'invalid_request')
        self.assertEqual(self.call('report',owner_profile='default',job='samejob',file=report.name)['code'],'report_not_found')
        self.assertEqual(self.call('details',owner_profile='../',job='samejob')['code'],'invalid_request')
        self.assertEqual(definition_hash({'repeat': {'times':4,'completed':2},'last_run_at':3}),definition_hash({'repeat': {'times':4,'completed':1},'last_run_at':2}))

    def test_report_result_and_archive_are_separate_and_bound_to_run(self):
        self.runrow('worker', 'only', 10)
        report = self.root/'profiles/worker/cron/output/samejob/2026-01-01_01-02-03.md'
        report.parent.mkdir(parents=True)
        args = dict(owner_profile='worker', job='samejob', file=report.name)
        head = '# Cron Job: Fixture\n\n**Job ID:** samejob\n**Run Time:** 2026-01-01 01:02:03\n'
        prompt = '비공개 스킬과 프롬프트\n\n**Response Characters:** 5\n## Response\n\nDECOY'
        body = '최종 응답\n## Response\n😀'
        raw = (f'{head}**Schedule:** weekly\n\n**Prompt Characters:** {len(prompt)}\n## Prompt\n\n{prompt}'
               f'\n\n**Response Characters:** {len(body)}\n## Response\n\n{body}\n').replace('\n', '\r\n')
        report.write_bytes(raw.encode('utf-8-sig'))
        self.assertEqual(self.check('report_view', **args, view='result')['text'], body)
        self.assertEqual(self.check('report_view', **args, view='archive')['text'], raw)
        for view in ('result', 'archive'):
            self.assertEqual(self.call('report_view', **args, run='only', view=view)['code'], 'report_link_changed')
        self.assertEqual(self.call('report_view', **args, view='other')['code'], 'invalid_request')
        self.assertEqual(self.call('report_view', **{**args, 'file':'../private'}, view='result')['code'], 'invalid_request')
        for malformed in (raw.replace('samejob','otherjob'), raw.replace('**Prompt Characters:**','**Unknown:**'),
                          raw[:-4], 'Untrusted outer text\r\n'+raw):
            report.write_bytes(malformed.encode('utf-8'))
            denied = self.call('report_view', **args, view='result')
            self.assertIn(denied['code'], ('report_result_unavailable', 'report_identity_mismatch'))
            self.assertNotIn('text', denied)

    def test_agent_shaped_title_never_exposes_inner_prompt(self):
        from service import report_excerpt, _parse_agent_body
        home = self.root / 'profiles/worker'
        file = '2026-01-01_01-02-03.md'
        report = home / 'cron/output/samejob' / file
        report.parent.mkdir(parents=True)
        head = '\n\n**Job ID:** samejob\n**Run Time:** 2026-01-01 01:02:03\n**Schedule:** weekly\n\n'
        def framed(prompt, body):
            return (f'**Prompt Characters:** {len(prompt)}\n## Prompt\n\n{prompt}\n\n'
                    f'**Response Characters:** {len(body)}\n## Response\n\n{body}\n')
        inner = head + framed('PRIVATE PROMPT SENTINEL', 'OK')
        raw = '# Cron Job: Fixture' + head + framed('x', inner[:-1])
        report.write_bytes(raw.encode('utf-8'))
        denied = self.call('report_view', owner_profile='worker', job='samejob', file=file, view='result')
        self.assertEqual(denied['code'], 'report_result_unavailable')
        self.assertNotIn('text', denied)
        self.assertEqual(report_excerpt(home, 'samejob', file), ('', False))
        self.assertEqual(_parse_agent_body(raw, 'samejob'), (None, False))
        body = '## Prompt\n\nquoted heading\n## Response\n\nOK'
        self.assertEqual(_parse_agent_body('# Cron Job: Fixture' + head + framed('x', body), 'samejob'), (body, False))

    def test_report_result_refuses_agent_archive_with_script_shaped_title(self):
        report = self.root/'profiles/worker/cron/output/samejob/2026-01-01_01-02-03.md'
        report.parent.mkdir(parents=True)
        args = dict(owner_profile='worker', job='samejob', file=report.name)
        fake_title = 'Fixture\n\n**Job ID:** samejob\n**Run Time:** 2026-01-01 01:02:03\n**Mode:** no_agent (script)\n\n---\n\n'
        prompt = 'PRIVATE ROLES AND SKILLS'
        tail = (f'\n\n**Job ID:** samejob\n**Run Time:** 2026-01-01 01:02:03\n**Schedule:** weekly\n\n'
                f'**Prompt Characters:** {len(prompt)}\n## Prompt\n\n{prompt}\n\n'
                '**Response Characters:** 2\n## Response\n\nOK\n')
        raw = '# Cron Job: ' + fake_title + tail
        report.write_bytes(raw.encode('utf-8'))
        denied = self.call('report_view', **args, view='result')
        self.assertEqual(denied['code'], 'report_result_unavailable')
        self.assertNotIn('text', denied)
        self.assertEqual(self.check('report_view', **args, view='archive')['text'], raw)

    def test_report_result_displays_script_without_definition_marker(self):
        report = self.root/'profiles/worker/cron/output/samejob/2026-01-01_01-02-03.md'
        report.parent.mkdir(parents=True)
        args = dict(owner_profile='worker', job='samejob', file=report.name, view='result')
        head = '# Cron Job: Fixture\n\n**Job ID:** samejob\n**Run Time:** 2026-01-01 01:02:03\n**Mode:** no_agent (script)\n'
        marker = f"<!-- hermes-script-def:sha256:{'a'*64} pathsha256:{'b'*64} workdirsha256:{'c'*64} -->\n"
        for payload, expected in (('\n---\n\n' + marker + 'stdout\n', 'stdout'),
                                  ('\n---\n\nstdout\n', 'stdout'),
                                  ('\n---\n\n## Response\n\nstdout\n', '## Response\n\nstdout'),
                                  ('**Status:** script failed\n\nerror details\n', 'error details'),
                                  ('**Status:** silent (empty output)\n', '')):
            report.write_bytes((head+payload).encode('utf-8'))
            self.assertEqual(self.check('report_view', **args)['text'], expected)

    def test_link_unique_report_but_not_ambiguous_or_unrelated(self):
        self.runrow('worker','unique',10)
        self.runrow('worker','overlap-a',20)
        self.runrow('worker','overlap-b',21)
        self.runrow('worker','two-files',30)
        self.runrow('worker','no-file',40)
        self.runrow('worker','other-day',-86390,'failed')
        self.runrow('worker','unfinished',51,'running')
        self.runrow('worker','with-active',52)
        self.runrow('default','unique',10)
        folder=self.root/'profiles/worker/cron/output/samejob'
        folder.mkdir(parents=True)
        for index, delta in enumerate([9,19.5,28.25,29,50.5,100]):
            file=folder/datetime.fromtimestamp(STAMP+delta,timezone.utc).strftime('%Y-%m-%d_%H-%M-%S.md')
            file.write_text(f'# fixture {index}', encoding='utf-8')
            os.utime(file,(STAMP+delta,STAMP+delta))
        info=self.check('details',owner_profile='worker',job='samejob')
        self.assertEqual({r['id']:r['report_file'] for r in info['runs'] if 'report_file' in r},{'unique':'2026-01-01_00-00-09.md'})
        binding={'owner_profile':'worker','job':'samejob','run':'unique','file':'2026-01-01_00-00-09.md'}
        self.assertEqual(self.check('report',**binding)['text'],'# fixture 0')
        self.assertEqual(self.call('report',**{**binding,'run':'no-file'})['code'],'report_link_changed')
        os.utime(folder/binding['file'],(STAMP-86391,STAMP-86391))
        moved=self.check('details',owner_profile='worker',job='samejob',run='other-day')
        self.assertNotIn('report_file',moved['selected_run'])
        self.assertEqual(self.call('report',**{**binding,'run':'other-day'})['code'],'report_link_changed')
        self.assertEqual(self.check('report',owner_profile='worker',job='samejob',file=binding['file'])['text'],'# fixture 0')
        os.utime(folder/binding['file'],(STAMP+9,STAMP+9))
        self.runrow('worker','late-overlap',9.5)
        self.assertEqual(self.call('report',**binding)['code'],'report_link_changed')
        self.assertEqual(len(info['reports']),6)
        self.assertNotIn('report_file',self.check('details',owner_profile='default',job='samejob')['runs'][0])

    def test_bulk_read_all_profiles_not_just_page_and_only_existing_terminal(self):
        for i in range(105):self.runrow('default',f'page-{i}',-1)
        self.runrow('worker','page-101',-2,job='deleted-job')
        self.runrow('worker','still-running',-1,'running')
        self.runrow('worker','not-before-cutoff',1)
        self.check('mark',owner_profile='default',job='samejob',run='page-0',read=True)
        scope={'scope':'all_local_profiles'}
        self.assertEqual(self.call('mark_all_read',scope='default')['code'],'invalid_request')
        self.assertEqual(self.call('mark_all_read',owner='other',**scope)['code'],'owner_mismatch')
        self.assertEqual(self.call('mark_all_read',**scope,owner_profile='worker')['code'],'invalid_request')
        self.assertEqual(self.check('mark_all_read',**scope)['marked'],105)
        self.assertEqual(self.check('mark_all_read',**scope)['marked'],0)
        self.assertEqual([r['id'] for r in self.check('snapshot',run_state='unread')['runs']],['not-before-cutoff'])
        self.assertEqual(self.check('snapshot')['unread'],1)
        self.assertEqual(self.check('claim')['events'][0]['id'],'not-before-cutoff')

    def test_report_timestamp_bucket_must_identify_only_the_same_run(self):
        worker=dict(self.sources)['worker']
        folder=worker/'cron/output/samejob';folder.mkdir(parents=True)
        with closing(sqlite3.connect(worker/'cron/executions.db')) as db, db:
            for rid, start, end in [('a',8.10,8.90),('b',9.15,9.85),('c',20.10,20.30),('d',20.45,20.85)]:
                db.execute('INSERT INTO executions VALUES(?,?,?,?,?,?,?,?)', (rid,'samejob','scheduler','completed',ts(start),ts(start),ts(end),None))
        moved=folder/'2026-01-01_00-00-08.md'
        moved.write_text('Only execution A wrote this.')
        os.utime(moved,(STAMP+8.50,STAMP+8.50))
        target={'owner_profile':'worker','job':'samejob'}
        self.assertEqual(self.check('report',**target,run='a',file=moved.name)['text'],'Only execution A wrote this.')
        os.utime(moved,(STAMP+9.50,STAMP+9.50))
        shared=folder/'2026-01-01_00-00-20.md'
        shared.write_text('Same-second ambiguous.')
        os.utime(shared,(STAMP+20.50,STAMP+20.50))
        for rid,file in [('b',moved),('d',shared)]:
            with self.subTest(run=rid):
                detail=self.check('details',**target,run=rid)
                self.assertNotIn('report_file',detail['selected_run'])
                self.assertEqual(self.call('report',**target,run=rid,file=file.name)['code'],'report_link_changed')
                self.assertTrue(self.check('report',**target,file=file.name)['text'])

    def test_repeated_wall_clock_second_never_selects_between_offsets(self):
        worker=dict(self.sources)['worker']
        folder=worker/'cron/output/samejob';folder.mkdir(parents=True)
        with closing(sqlite3.connect(worker/'cron/executions.db')) as db, db:
            for rid, offset in [('first','-04:00'),('second','-05:00')]:
                start='2026-11-01T01:00:08.100'+offset
                end='2026-11-01T01:00:08.900'+offset
                db.execute('INSERT INTO executions VALUES(?,?,?,?,?,?,?,?)', (rid,'samejob','scheduler','completed',start,start,end,None))
        file=folder/'2026-11-01_01-00-08.md'
        file.write_text('first run only')
        target={'owner_profile':'worker','job':'samejob'}
        for offset in ('-04:00','-05:00'):
            with self.subTest(mtime_offset=offset):
                when=datetime.fromisoformat('2026-11-01T01:00:08.500'+offset).timestamp()
                os.utime(file,(when,when))
                info=self.check('details',**target)
                self.assertEqual([r['file'] for r in info['reports']],[file.name])
                self.assertFalse({r['id']:r['report_file'] for r in info['runs'] if 'report_file' in r})
                for rid in ('first','second'):
                    self.assertEqual(self.call('report',**target,run=rid,file=file.name)['code'],'report_link_changed')
                self.assertEqual(self.check('report',**target,file=file.name)['text'],'first run only')

    def test_offset_change_within_run_does_not_produce_a_direct_link(self):
        worker=dict(self.sources)['worker']
        folder=worker/'cron/output/samejob';folder.mkdir(parents=True)
        start='2026-11-01T01:59:59.100-04:00'
        end='2026-11-01T01:00:00.900-05:00'
        with closing(sqlite3.connect(worker/'cron/executions.db')) as db, db:
            db.execute('INSERT INTO executions VALUES(?,?,?,?,?,?,?,?)', ('changing','samejob','scheduler','completed',start,start,end,None))
        file=folder/'2026-11-01_01-00-00.md'
        file.write_text('fall back during execution')
        when=datetime.fromisoformat('2026-11-01T01:00:00.500-05:00').timestamp()
        os.utime(file,(when,when))
        target={'owner_profile':'worker','job':'samejob'}
        self.assertNotIn('report_file',self.check('details',**target,run='changing')['selected_run'])
        self.assertEqual(self.call('report',**target,run='changing',file=file.name)['code'],'report_link_changed')
        self.assertEqual(self.check('report',**target,file=file.name)['text'],'fall back during execution')

    def test_bulk_read_fails_closed_if_a_profile_ledger_cannot_be_read(self):
        self.runrow('default','pending',-1)
        bad=self.root/'profiles/worker/cron/executions.db'
        bad.write_bytes(b'invalid SQLite database')
        self.assertEqual(self.call('mark_all_read',scope='all_local_profiles')['code'],'store_unavailable')
        self.assertEqual(self.check('snapshot')['unread'],1)
        bad.unlink();bad.mkdir()
        self.assertEqual(self.call('mark_all_read',scope='all_local_profiles')['code'],'store_unavailable')
        self.assertEqual(self.check('snapshot')['unread'],1)
        bad.rmdir()
        self.assertEqual(self.check('mark_all_read',scope='all_local_profiles')['marked'],1)

    def test_exact_older_run_and_independent_report_cursor(self):
        worker=dict(self.sources)['worker']
        folder=worker/'cron/output/samejob';folder.mkdir(parents=True)
        offset=timezone(timedelta(hours=9))
        self.runrow('worker','old',10)
        with closing(sqlite3.connect(worker/'cron/executions.db')) as db, db:
            stamps=[datetime.fromtimestamp(STAMP+d,offset).isoformat() for d in (8,8,10)]
            db.execute('UPDATE executions SET claimed_at=?,started_at=?,finished_at=? WHERE id=\'old\'',stamps)
        for i in range(100):self.runrow('worker',f'recent-{i}',20+i*10)
        for d in [9,*range(2000,2101)]:
            file=folder/datetime.fromtimestamp(STAMP+d,offset).strftime('%Y-%m-%d_%H-%M-%S.md')
            file.write_text(str(d));os.utime(file,(STAMP+d,STAMP+d))
        target={'owner_profile':'worker','job':'samejob'}
        detail=self.check('details',**target,run='old')
        self.assertEqual((detail['run_total'],len(detail['runs']),detail['report_total'],len(detail['reports'])),(101,100,102,100))
        expected='2026-01-01_09-00-09.md'
        self.assertEqual(detail['selected_run']['report_file'],expected)
        self.assertNotIn('_report_offsets',detail['selected_run'])
        self.assertEqual(self.check('report',**target,run='old',file=expected)['text'],'9')
        page=self.check('report_list',**target,cursor=detail['reports_after'])
        self.assertEqual(len(page['reports']),2)
        self.assertIsNone(page['reports_after'])
        self.assertEqual(len({f['file'] for f in detail['reports']+page['reports']}),102)
        self.assertIsNone(self.check('details',owner_profile='default',job='samejob',run='old')['selected_run'])

    def test_newly_created_and_degraded_profiles(self):
        self.check('claim')
        later=self.root/'profiles/later'
        self.create_home(later,'later')
        self.sources.append(('later',later))
        self.runrow('later','first',4)
        self.now+=5
        self.assertEqual([x['profile'] for x in self.check('claim')['events']],['later'])
        (later/'cron/jobs.json').write_text('bad')
        r=self.check('snapshot')
        self.assertIsNone(next(x for x in r['profiles'] if x['profile']=='later')['jobs'])

    def test_hidden_definition_fields_affect_both_revisions(self):
        original={'id':'samejob','repeat':{'times':4,'completed':1}}
        for field,value in [('interpreter','bash'),('reasoning_effort','high'),('attach_to_session',True),('future_option',False)]:
            edited={**original,field:value}
            self.assertNotEqual(definition_hash(original),definition_hash(edited))
            self.assertNotEqual(row_hash(original),row_hash(edited))
        self.assertNotEqual(row_hash(original),row_hash({**original,'last_run_at':10}))


    def test_definition_exposes_model_provider_and_reasoning(self):
        d = definition({'id': 'samejob', 'model': 'deepseek/deepseek-v4.1-flash-1017',
                        'provider': 'nous', 'reasoning_effort': 'max'})
        self.assertEqual((d['model'], d['provider'], d['reasoning_effort']),
                         ('deepseek/deepseek-v4.1-flash-1017', 'nous', 'max'))
        for key in ('model', 'provider', 'reasoning_effort'):
            self.assertIn(key, EDIT)
        self.assertNotIn('notify', EDIT)

    @unittest.skipUnless(CORE_CONFIG, 'Hermes config backend unavailable in this interpreter')
    def test_set_defaults_preserves_host_contract_error(self):
        svc = Service(self.root, inventory=lambda: self.sources[:], clock=lambda: self.now)
        result = svc.dispatch({'wire': 4, 'op': 'set_defaults', 'owner': svc.owner,
                               'owner_profile': 'default', 'model': 'm', 'provider': 'p'})
        self.assertEqual(result['code'], 'host_contract_unavailable')

    def test_set_defaults_reports_changed_body_contract(self):
        import types
        async def update_without_body(body, profile=None):
            return {'ok': True}
        app = types.SimpleNamespace(routes=[
            types.SimpleNamespace(path='/api/config', methods={'PUT'}, endpoint=update_without_body),
        ])
        svc = Service(self.root, inventory=lambda: self.sources[:], clock=lambda: self.now, route_app=app)
        result = svc.dispatch({'wire': 4, 'op': 'set_defaults', 'owner': svc.owner,
                               'owner_profile': 'default', 'model': 'm', 'provider': 'p'})
        self.assertEqual(result['code'], 'host_contract_changed')

    def test_profile_defaults_read_write_and_clear(self):
        worker = self.sources[1][1]
        (worker / 'config.yaml').write_text(
            'agent:\n  reasoning_effort: high\nmodel:\n  default: main/model\n'
            'cron:\n  wrap_response: true\n  model: old/model\n  model_provider: oldprov\n',
            encoding='utf-8',
        )
        (self.root / 'config.yaml').write_text(
            'agent:\n  reasoning_effort: high\nmodel:\n  default: main/model\n'
            'cron:\n  wrap_response: true\n  model: old/model\n  model_provider: oldprov\n',
            encoding='utf-8',
        )
        rows = {r['profile']: r for r in self.check('defaults')['profiles']}
        self.assertEqual((rows['worker']['model'], rows['worker']['provider'],
                          rows['worker']['main_model'], rows['worker']['main_provider']),
                         ('old/model', 'oldprov', 'main/model', ''))
        self.assertTrue(rows['worker']['available'])
        saved = self.check('set_defaults', owner_profile='default',
                           model='deepseek/deepseek-v4.1-flash-1017', provider='nous')
        self.assertEqual(saved['model'], 'deepseek/deepseek-v4.1-flash-1017')
        text = (self.root / 'config.yaml').read_text(encoding='utf-8')
        self.assertIn('model: deepseek/deepseek-v4.1-flash-1017', text)
        self.assertIn('model_provider: nous', text)
        self.assertIn('wrap_response: true', text)
        self.assertIn('reasoning_effort: high', text)
        self.check('set_defaults', owner_profile='default', model='', provider='')
        rows = {r['profile']: r for r in self.check('defaults')['profiles']}
        self.assertEqual((rows['default']['model'], rows['default']['provider']), ('', ''))
        self.assertEqual(self.call('set_defaults', owner_profile='missing', model='x', provider='y')['code'],
                         'profile_unavailable')

    def defaults_changes(self, *changes):
        rows = {item['profile']: item for item in self.check('defaults')['profiles']}
        return [dict(owner_profile=profile, model=model, provider=provider,
                     expected_revision=rows[profile]['revision']) for profile, model, provider in changes]

    def defaults_endpoint(self, path, method):
        app = self.service.route_app
        assert app is not None
        return next(route for route in app.routes if route.path == path and method in route.methods)

    def test_defaults_batch_writes_independent_routes_and_verifies_noop(self):
        from hermes_cli.web_models import ConfigUpdate
        endpoint = self.defaults_endpoint('/api/config', 'PUT')
        original = endpoint.endpoint
        seen = []

        async def capture(body: ConfigUpdate, profile=None, preserve_language=False):
            seen.append((profile, body.profile, body.config, preserve_language))
            return await original(body, profile, preserve_language)

        endpoint.endpoint = capture
        jobs = [(home / 'cron/jobs.json').read_bytes() for _, home in self.sources]
        for _, home in self.sources:
            (home / 'config.yaml').write_text('display: {language: en}\ncron: {wrap_response: true}\n', encoding='utf-8')
        changes = self.defaults_changes(('default', 'one/model', 'one'), ('worker', 'two/model', 'two'))
        result = self.check('set_defaults_batch', changes=changes)
        self.assertIs(result['complete'], True)
        self.assertEqual([r['status'] for r in result['results']], ['saved', 'saved'])
        self.assertEqual(seen, [(c['owner_profile'], None, {'cron': {'model': c['model'], 'model_provider': c['provider']}}, True)
                                for c in changes])
        self.assertEqual([r['status'] for r in self.check('set_defaults_batch', changes=changes)['results']], ['unchanged', 'unchanged'])
        self.assertEqual(len(seen), 2)
        for (_, home), previous in zip(self.sources, jobs):
            text = (home / 'config.yaml').read_text(encoding='utf-8')
            self.assertIn('language: en', text)
            self.assertIn('wrap_response: true', text)
            self.assertEqual((home / 'cron/jobs.json').read_bytes(), previous)

    def test_defaults_invalid_payload_owner_wire_inventory_and_alias_never_write(self):
        changes = self.defaults_changes(('default', 'one', 'provider'), ('worker', 'two', 'provider'))
        self.assertIn('cron_defaults_batch_v1', self.check('snapshot')['features'])
        self.assertNotIn('cron_defaults_batch_v1', self.check('snapshot', wire=3)['features'])
        for invalid in ([], [changes[0]] * 2, [changes[0]] * 101,
                        [changes[0], {**changes[1], 'extra': True}],
                        [changes[0], {**changes[1], 'model': '\tnew'}],
                        [changes[0], {**changes[1], 'expected_revision': 'short'}]):
            self.assertEqual(self.call('set_defaults_batch', changes=invalid)['code'], 'invalid_request')
        self.assertEqual(self.call('set_defaults_batch', wire=3, changes=changes)['code'], 'version_mismatch')
        self.assertEqual(self.call('set_defaults_batch', owner='invalid', changes=changes)['code'], 'owner_mismatch')
        current = self.root / 'profiles/current'
        self.create_home(current, 'current')
        self.sources.append(('current', current))
        reads = []
        get = self.defaults_endpoint('/api/config', 'GET')
        old_get = get.endpoint

        async def read(profile=None, include_defaults=False):
            reads.append(profile)
            return await old_get(profile, include_defaults)

        get.endpoint = read
        self.assertFalse(next(r for r in self.check('defaults')['profiles'] if r['profile'] == 'current')['available'])
        for name in ('missing', 'all', 'current'):
            self.assertEqual(self.call('set_defaults_batch', changes=[changes[0], {**changes[1], 'owner_profile': name}])['code'],
                             'profile_unavailable')
        self.assertEqual(self.call('set_defaults', **{**changes[1], 'owner_profile': 'current'})['code'], 'profile_unavailable')
        self.assertNotIn('current', reads)
        roster = self.defaults_endpoint('/api/profiles', 'GET')

        async def unavailable():
            raise RuntimeError('not displayed')

        roster.endpoint = unavailable
        self.assertEqual(self.call('set_defaults_batch', changes=changes)['code'], 'config_unavailable')
        self.assertFalse(any((home / 'config.yaml').exists() for _, home in self.sources))

    def test_defaults_partial_conflict_managed_and_unknown_are_not_success(self):
        from fastapi import HTTPException
        from hermes_cli.web_models import ConfigUpdate
        mixed = self.root / 'profiles/mixed'
        another = self.root / 'profiles/another'
        for name, home in (('mixed', mixed), ('another', another)):
            self.create_home(home, name)
            self.sources.append((name, home))
        changes = self.defaults_changes(*[(p, f'{p}/model', 'provider') for p, _ in self.sources])
        (self.root / 'config.yaml').write_text('cron: {model: external}\n', encoding='utf-8')
        endpoint = self.defaults_endpoint('/api/config', 'PUT')
        write = endpoint.endpoint
        reads = self.defaults_endpoint('/api/config', 'GET')
        read = reads.endpoint
        attempted = []

        async def save(body: ConfigUpdate, profile=None, preserve_language=False):
            attempted.append(profile)
            if profile == 'worker':
                raise HTTPException(409, 'secret not surfaced')
            return await write(body, profile, preserve_language)

        async def readback(profile=None, include_defaults=False):
            if profile == 'mixed' and profile in attempted:
                # A 409 from *readback* says nothing about the already issued PUT.
                raise HTTPException(409, 'secret not surfaced')
            return await read(profile, include_defaults)

        endpoint.endpoint, reads.endpoint = save, readback
        reply = self.check('set_defaults_batch', changes=changes)
        self.assertIs(reply['complete'], False)
        results = reply['results']
        self.assertEqual([(r['profile'], r['status']) for r in results],
                         [('default', 'conflict'), ('worker', 'failed'), ('mixed', 'unverified'), ('another', 'saved')])
        self.assertEqual(attempted, ['worker', 'mixed', 'another'])
        self.assertEqual(results[0]['model'], 'external')
        self.assertEqual(self.call('set_defaults', **changes[0])['code'], 'stale_defaults')
        self.assertNotIn('secret', json.dumps(reply))
        self.assertIn('mixed/model', (mixed / 'config.yaml').read_text(encoding='utf-8'))

    def test_defaults_replaced_home_conflicts_and_mid_batch_boundary_stops(self):
        from hermes_cli.web_models import ConfigUpdate
        worker = self.sources[1][1]
        changes = self.defaults_changes(('default', 'one', 'provider'), ('worker', 'two', 'provider'))
        worker.rename(worker.with_name('original-worker'))
        self.create_home(worker, 'worker')
        self.assertEqual(self.call('set_defaults', **changes[1])['code'], 'stale_defaults')
        fresh = self.defaults_changes(('default', 'one', 'provider'), ('worker', 'two', 'provider'))
        endpoint = self.defaults_endpoint('/api/config', 'PUT')
        update = endpoint.endpoint

        async def replace(body: ConfigUpdate, profile=None, preserve_language=False):
            assert profile == 'default'
            worker.rename(worker.with_name('intermediate-worker'))
            self.create_home(worker, 'worker')
            return await update(body, profile, preserve_language)

        endpoint.endpoint = replace
        result = self.check('set_defaults_batch', changes=fresh)
        self.assertIs(result['complete'], False)
        self.assertEqual([r['status'] for r in result['results']], ['saved', 'not_attempted'])
        self.assertFalse((worker / 'config.yaml').exists())

    def test_defaults_guard_spans_multiple_service_instances_and_readback(self):
        from hermes_cli.web_models import ConfigUpdate
        changes = self.defaults_changes(('default', 'one', 'provider'), ('worker', 'two', 'provider'))
        endpoint = self.defaults_endpoint('/api/config', 'PUT')
        entered, release = threading.Event(), threading.Event()
        original = endpoint.endpoint

        async def blocked(body: ConfigUpdate, profile=None, preserve_language=False):
            entered.set()
            if not release.wait(5):
                raise RuntimeError('test barrier expired')
            return await original(body, profile, preserve_language)

        endpoint.endpoint = blocked
        other = Service(self.root, route_app=self.service.route_app)
        with concurrent.futures.ThreadPoolExecutor(1) as pool:
            future = pool.submit(self.call, 'set_defaults_batch', changes=changes)
            try:
                self.assertTrue(entered.wait(5))
                for op, args in [('set_defaults', changes[0]), ('defaults', {}), ('set_defaults_batch', {'changes': changes})]:
                    reply = other.dispatch(dict(wire=WIRE, op=op, owner=other.owner, **args))
                    self.assertEqual(reply['code'], 'defaults_busy')
            finally:
                release.set()
            self.assertTrue(future.result(5)['complete'])

    def test_defaults_readback_never_truncates_or_coerces_bad_routes(self):
        from hermes_cli.web_models import ConfigUpdate
        endpoint = self.defaults_endpoint('/api/config', 'PUT')
        model = 'm' * 200
        change = self.defaults_changes(('worker', model, 'provider'))
        config = self.sources[1][1] / 'config.yaml'

        async def save(body: ConfigUpdate, profile=None, preserve_language=False):
            config.write_text('cron:\n  model: ' + model + 'extra\n  model_provider: provider\n', encoding='utf-8')
            return {'ok': True}

        endpoint.endpoint = save
        reply = self.check('set_defaults_batch', changes=change)
        self.assertEqual(reply['results'], [{'profile': 'worker', 'status': 'unverified', 'code': 'write_unverified'}])
        config.write_text('cron: {model: 10, model_provider: provider}\n', encoding='utf-8')
        self.assertFalse(next(r for r in self.check('defaults')['profiles'] if r['profile'] == 'worker')['available'])
        self.assertEqual(self.call('set_defaults', owner_profile='worker', model='', provider='')['code'], 'config_unavailable')

    @unittest.skipUnless(CORE_CONFIG, 'Hermes core config routes unavailable in this interpreter')
    def test_defaults_batch_through_native_config_routes(self):
        from types import SimpleNamespace

        from hermes_constants import get_default_hermes_root, get_hermes_home
        from hermes_cli.web_routers import config_env, profiles
        import hermes_yaml

        for _, home in self.sources:
            (home / 'SOUL.md').write_text('# Synthetic profile\n', encoding='utf-8')
            (home / 'config.yaml').write_text(
                'display: {language: en}\nmodel: {default: main-id, provider: main-service}\n'
                'cron: {model: before, model_provider: old-service, wrap_response: true}\n', encoding='utf-8')
        self.assertEqual(get_hermes_home().resolve(), self.root)
        self.assertEqual(get_default_hermes_root().resolve(), self.root)
        self.service.route_app = SimpleNamespace(routes=[*config_env.config_router.routes, *config_env.router.routes,
                                                        *profiles.router.routes])
        changes = self.defaults_changes(('default', 'batch/default', 'custom-first'), ('worker', '', ''))
        reply = self.check('set_defaults_batch', changes=changes)
        self.assertTrue(reply['complete'], reply)
        self.assertEqual([r['status'] for r in reply['results']], ['saved', 'saved'])
        for (_, home), expected in zip(self.sources, changes):
            doc = hermes_yaml.safe_load((home / 'config.yaml').read_text(encoding='utf-8'))
            self.assertEqual(doc['display']['language'], 'en')
            self.assertEqual(doc['model'], {'default': 'main-id', 'provider': 'main-service'})
            self.assertIs(doc['cron']['wrap_response'], True)
            self.assertEqual(doc['cron'].get('model', ''), expected['model'])
            self.assertEqual(doc['cron'].get('model_provider', ''), expected['provider'])


if __name__=='__main__': unittest.main()
