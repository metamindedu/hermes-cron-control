"""Exercise the real mounted API/auth middleware in an isolated Hermes home."""
import json
import os
from pathlib import Path
import subprocess
import sys
from threading import Event
from concurrent.futures import ThreadPoolExecutor
from types import SimpleNamespace

core, root = map(lambda s: Path(s).resolve(), sys.argv[1:3])
root_marker = root / 'cron-control-native-fixture'
assert root_marker.is_file(), 'requires an isolated fixture'
assert 'OPENAI_API_KEY' not in os.environ
sys.path.insert(0, str(core))
import hermes_bootstrap  # noqa
from hermes_constants import get_default_hermes_root, get_hermes_home
assert get_default_hermes_root().resolve() == get_hermes_home().resolve() == root

from hermes_cli.plugin_rpc import plugin_rpc_handler
from gateway.runtime_bootstrap import TicketStore
from gateway.session_authorities import SessionAuthorities
from hermes_cli import web_server
from starlette.testclient import TestClient
from hermes_cli.profiles import profiles_to_serve
from hermes_cli.web_server_cron import _cron_store_scope
from hermes_cli.desktop_plugin_halves import reconcile_desktop_halves_report
from hermes_cli.desktop_plugin_install import desktop_plugins_root
from cron.scheduler import tick
from cron import jobs as native_jobs
from hermes_cli.plugins import discover_plugins
from gateway.session_policy import _resolve_toolsets
from hermes_cli.config import load_config
from toolsets import resolve_toolset

discover_plugins()
workflow = sys.modules['_cron_control_operator_workflow_v1'].current
assert workflow.alive and workflow.tool_ready
assert workflow.source == root/'plugins/cron-control'
resolved = _resolve_toolsets({'toolsets':['cron-control-review']},load_config(),'gui',False)
assert resolved=={'cron-control-review'} and {name for group in resolved for name in resolve_toolset(group)} == {'cron_control_review'}, resolved
print('NATIVE_REVIEW_TOOL_FENCE_OK',flush=True)

homes = dict(profiles_to_serve(True, include_standalone=True, include_parked=True))
assert {'default', 'before', 'after'} <= set(homes), list(homes)
assert plugin_rpc_handler('plugin.cron-control.dashboard') is None, 'unscoped fallback must not exist'
authorities = SessionAuthorities(root, multiplexed=True)
for h in homes.values():
    authorities.add(h, SimpleNamespace(profile_id=str(h), instance_id='cron-control-fixture'))
store = TicketStore('cron-control-fixture', authorities.profile_ids())
web_server.app.state.gateway_runner = SimpleNamespace(
    session_authorities=authorities, session_ticket_store=store, _draining=False,
    session_runtime_descriptor={'state':'ready','instance_id':store.instance_id,'served_profiles':authorities.served_profiles()})

def client(peer):
    async def call(scope, receive, send):
        # Only the socket carrier and runner are substituted. The installed host mounts the
        # actual plugin, redeems its real single-use ticket and enters the home scope.
        scope['hermes.gateway_socket_peer']=(peer,50001)
        await web_server.app(scope,receive,send)
    return TestClient(call)

local=client('127.0.0.1')
remote=client('192.0.2.1')
path='/api/plugins/cron-control/dashboard'
def native_ticket(home=root, purpose='native-http'):
    return {'X-Hermes-Gateway-Ticket':store.mint(profile_id=str(home),subject='isolated-desktop',purpose=purpose)}

snapshot={'wire':3,'op':'snapshot'}
legacy={web_server._SESSION_HEADER_NAME:web_server._SESSION_TOKEN}
assert local.post(path,json=snapshot).status_code == 401
no_native=local.post(path,json=snapshot,headers=legacy)
assert no_native.status_code==403 and no_native.json()['code']=='native_local_required'
assert remote.post(path,json=snapshot,headers=native_ticket()).status_code==401
assert local.post(path,json=snapshot,headers={**native_ticket(),'Origin':'http://localhost'}).status_code==401
assert local.post(path,json=snapshot,headers=native_ticket(purpose='interactive')).status_code==401
assert local.post(path,json=snapshot,headers=native_ticket(homes['before'])).status_code in (403,404)
assert not (root/'plugin-data/cron-control').exists()
one=native_ticket()
assert local.post(path,json=snapshot,headers=one).status_code==200
assert local.post(path,json=snapshot,headers=one).status_code==401
desktop = desktop_plugins_root()
assert desktop == root/'desktop-plugins'
reconcile_desktop_halves_report(root, desktop)
assert (desktop/'cron-control/plugin.js').read_bytes() == (root/'plugins/cron-control/desktop/plugin.js').read_bytes()

def cmd(op, want='ok', **kwargs):
    response=local.post(path,json={'wire':3,'op':op,'owner':owner,**kwargs},headers=native_ticket())
    assert response.status_code==200, (op,response.status_code,response.text[:300])
    out=response.json()
    assert (out['ok'] if want=='ok' else out.get('code')==want), {k:v for k,v in out.items() if k in ('ok','code')}
    return out

owner=None
initial=cmd('snapshot')
owner=initial['owner']
assert not initial['jobs'] and len(initial['profiles'])>=3
assert initial['insight_version']==1 and {'cron_insights_v1','cron_diagnosis_v1','cron_remediation_v1'} <= set(initial['features'])
assert not (homes['before']/'plugins/cron-control').exists()
assert not (homes['after']/'plugins/cron-control').exists()
assert cmd('claim')['events']==[]
worker=homes['before']
# Exercise prompt editing through the real owner-bound REST path on a paused fixture.
original_prompt='주간 요약을 작성합니다.\n  들여쓰기\n마지막 줄'
updated_prompt='수정된 지시문\n  줄의 공백 유지\n마지막 줄'
prompt_job=cmd('create',owner_profile='before',fields={'name':'QA Prompt only','schedule':'every 12h','prompt':original_prompt,'deliver':'local','paused':True})['job']
prompt_target={'owner_profile':'before','job':prompt_job}
read_prompt=cmd('details',**prompt_target)
assert read_prompt['definition']['prompt']==original_prompt
cmd('edit',want='job_not_found',owner_profile='default',job=prompt_job,revision=read_prompt['revision'],fields={'prompt':updated_prompt})
cmd('edit',revision=read_prompt['revision'],fields={'prompt':updated_prompt},**prompt_target)
changed_prompt=cmd('details',**prompt_target)
assert changed_prompt['definition']=={**read_prompt['definition'],'prompt':updated_prompt}
assert not changed_prompt['job']['enabled']
cmd('edit',want='stale_definition',revision=read_prompt['revision'],fields={'prompt':'Stale prompt'},**prompt_target)
assert cmd('details',**prompt_target)['definition']['prompt']==updated_prompt
cmd('delete',revision=changed_prompt['delete_revision'],**prompt_target)
print('NATIVE_PROMPT_ROUND_TRIP_OK',flush=True)

# Product REST, authorization, original registered ctx.llm, structured gate,
# and real cron approval writer stay in the loop. Only auxiliary transport and
# the synthetic session's invocation identity are substituted.
from agent import auxiliary_client
from agent.runtime_scope import bind_profile_scope
from hermes_cli.config import read_raw_config, save_config
cfg=read_raw_config()
cfg['model']={'provider':'openai-codex','default':'synthetic-harness'}
save_config(cfg)
seen=[]
def offline_llm(**kw):
    assert kw.get('provider') is None and kw.get('model') is None and kw.get('task') is None
    serial=json.dumps(kw)
    assert all(x not in serial for x in ('QA insight schedule','private-synthetic-context','firstprivate','cron_control_review'))
    assert 'response_format' in kw['extra_body'] and 'profile_group' in serial
    seen.append(kw)
    return SimpleNamespace(model='synthetic-harness',choices=[SimpleNamespace(message=SimpleNamespace(content='{"findings":[{"hypothesis":"inspect_execution_evidence","evidence":[1]}]}'))])
auxiliary_client.call_llm=offline_llm
x=cmd('create',owner_profile='after',fields={'name':'QA insight schedule','schedule':'0 9 * * *','prompt':'private-synthetic-context','deliver':'local'})['job']
with _cron_store_scope(homes['after']):
    assert native_jobs.update_job(x,{'last_status':'error','last_error':'firstprivate 429','failure_streak':2})
selection=[{'profile':'after','job':x}]
pre=cmd('diagnosis_preview',selection=selection)
assert not seen and pre['routes'][0]=={'provider':'openai-codex','model':'synthetic-harness'}
# Any provider the operator configures is used as-is; a change after the
# confirmation makes it stale instead of silently sending to the new route.
cfg=read_raw_config()
cfg['model']={'provider':'custom','default':'operator-choice','base_url':'https://llm.operator.invalid/v1'}
save_config(cfg)
cmd('diagnose',want='diagnosis_stale',token=pre['token'])
assert not seen
pre=cmd('diagnosis_preview',selection=selection)
assert pre['routes'][0]=={'provider':'custom','model':'operator-choice','endpoint':'llm.operator.invalid'}
assert 'https://' not in json.dumps(pre['routes'])
analysis=cmd('diagnose',token=pre['token'])
assert len(seen)==1 and analysis['findings'][0]['evidence']==[1]
cmd('diagnose',want='diagnosis_expired',token=pre['token'])
c=cmd('review_launch',diagnosis_id=analysis['diagnosis_id'],selection=selection,accept_profile_context=True)['case']
b=cmd('review_bind',case_id=c['id'],session='isolated-synthetic-review',stored='isolated-synthetic-review')
assert 'private-synthetic-context' not in b['brief']
with bind_profile_scope(root,hydrate_secrets=True):
    p=json.loads(workflow.tool({'action':'propose_daily_time','ref':1,'time':'11:20'},session_id='isolated-synthetic-review'))
assert p.get('status')=='proposal_only',p
assert cmd('details',owner_profile='after',job=x)['definition']['schedule']=='0 9 * * *'
cmd('review_record',case_id=c['id'],session='isolated-synthetic-review',admission='fresh-fixture-admission')
assert cmd('review_apply',case_id=c['id'],proposal_id=p['proposal_id'])['case']['proposals'][0]['status']=='applied'
assert cmd('details',owner_profile='after',job=x)['definition']['schedule']=='20 11 * * *'
cmd('review_apply',want='review_stale',case_id=c['id'],proposal_id=p['proposal_id'])
print('NATIVE_AI_FACADE_AND_APPROVED_SCHEDULE_OK',flush=True)
changed=cmd('details',owner_profile='after',job=x)
cmd('delete',owner_profile='after',job=x,revision=changed['delete_revision'])

(worker/'scripts').mkdir(exist_ok=True)
(worker/'scripts/canary.py').write_text('print("CRON_CONTROL_CANARY_OK")\n', encoding='utf-8')
create=cmd('create',owner_profile='before',fields={'name':'QA canary','schedule':'every 2h','script':'canary.py','no_agent':True,'deliver':'local','paused':True})
job=create['job']
target={'owner_profile':'before','job':job}
assert cmd('snapshot')['jobs'][0]['notify']
cmd('run',want='resume_first',**target)
cmd('details',want='job_not_found',owner_profile='default',job=job)
detail=cmd('details',**target)
cmd('edit',want='stale_definition',revision='old',fields={'name':'Stale edit'},**target)
cmd('edit',revision=detail['revision'],fields={'name':'QA renamed'},**target)
assert cmd('details',**target)['definition']['name']=='QA renamed'
assert cmd('details',**target)['definition']['script']=='canary.py'
detail=cmd('details',**target)
def contending(op, want, changes, **args):
    entered=Event()
    def worker_request():
        entered.set()
        return cmd(op,want=want,**args)
    with ThreadPoolExecutor(1) as attempts:
        with _cron_store_scope(worker), native_jobs._jobs_lock():
            pending=attempts.submit(worker_request)
            assert entered.wait(5)
            changes()
        return pending.result(timeout=15)

contending('edit','stale_definition',lambda:native_jobs.update_job(job,{'name':'Concurrent native edit'}),
           revision=detail['revision'], fields={'name':'Lost update'}, **target)
assert cmd('details',**target)['definition']['name']=='Concurrent native edit'
delete_at=cmd('details',**target)['delete_revision']
with _cron_store_scope(worker):
    assert native_jobs.update_job(job,{'reasoning_effort':'high'})
cmd('delete',want='stale_definition',revision=delete_at,**target)
assert cmd('details',**target)['delete_revision']!=delete_at

# An actual other process holds the byte the installed Hermes writer uses.
lock_path=worker/'cron/.jobs.lock'
source='''import os,sys
with open(sys.argv[1], 'a+b') as lock:
    lock.seek(0)
    if os.name == 'nt':
        import msvcrt
        msvcrt.locking(lock.fileno(), msvcrt.LK_NBLCK, 1)
    else:
        import fcntl
        fcntl.flock(lock.fileno(), fcntl.LOCK_EX|fcntl.LOCK_NB)
    print('LOCKED', flush=True)
    sys.stdin.read(1)
'''
writer=subprocess.Popen([sys.executable,'-I','-c',source,str(lock_path)],stdout=subprocess.PIPE,stdin=subprocess.PIPE,stderr=subprocess.PIPE)
try:
    assert writer.stdout.readline().strip()==b'LOCKED'
    frozen=(worker/'cron/jobs.json').read_bytes()
    detail=cmd('details',**target)
    cmd('edit',want='job_store_busy',fields={'name':'Must not be written'},revision=detail['revision'],**target)
    cmd('delete',want='job_store_busy',revision=detail['delete_revision'],**target)
    cmd('create',want='job_store_busy',owner_profile='before',fields={'name':'Must not be created','schedule':'2h','prompt':'No-op'})
    assert (worker/'cron/jobs.json').read_bytes()==frozen
finally:
    writer.communicate(b'x',timeout=8)
assert writer.returncode==0
assert cmd('details',**target)['delete_revision']==detail['delete_revision']
if os.name=='nt':
    # Exercise real NTFS junctions rather than replacing os.path checks.
    outsider=root/'outside-profile'
    outsider.mkdir()
    preserved=outsider/'keep.md'
    preserved.write_text('must remain', encoding='utf-8')
    link=worker/'cron/output'
    assert not link.exists() or not list(link.iterdir())
    if link.exists():link.rmdir()
    assert subprocess.run([os.environ['COMSPEC'],'/c','mklink','/J',str(link),str(outsider)],capture_output=True).returncode==0
    try:
        cmd('create',want='unsafe_path',owner_profile='before',fields={'name':'Refused','schedule':'2h','prompt':'Never created'})
        cmd('delete',want='unsafe_path',revision=detail['delete_revision'],**target)
        assert preserved.is_file() and len(cmd('snapshot')['jobs'])==1
    finally:
        link.rmdir()
    assert preserved.is_file()
assert not cmd('notify',enabled=False,**target)['enabled']
assert cmd('notify',enabled=True,**target)['enabled']
cmd('resume',**target)
contending('run','resume_first',lambda:native_jobs.pause_job(job),**target)
assert cmd('snapshot')['jobs'][0]['enabled'] is False
cmd('resume',**target)
previous=cmd('snapshot')['jobs'][0]['next']
assert cmd('run',**target)['queued']
cmd('run',want='native_conflict',**target)
with _cron_store_scope(worker):
    tick(verbose=False, sync=True)
snap=cmd('snapshot')
assert snap['runs'] and snap['runs'][0]['state']=='completed',[(r['state'],r['source']) for r in snap['runs']]
assert snap['jobs'][0]['next']==previous, 'manual execution disturbed the recurring slot'
batch=cmd('claim')
assert [row['job'] for row in batch['events']]==[job]
assert cmd('lease',lease=batch['lease'])['active']==[['before',snap['runs'][0]['id']]]
assert cmd('ack',lease=batch['lease'],dispatched=[['before',snap['runs'][0]['id']]])['settled']==1 and cmd('claim')['events']==[]
detail=cmd('details',**target)
assert detail['runs'][0]['id']==snap['runs'][0]['id']
assert detail['runs'][0].get('report_file')==detail['reports'][0]['file']
assert 'CRON_CONTROL_CANARY_OK' in cmd('report',file=detail['runs'][0]['report_file'],run=snap['runs'][0]['id'],**target)['text']
assert 'mark_all_read' in snap['features']
assert cmd('mark_all_read',scope='all_local_profiles')['marked']==1
assert cmd('mark_all_read',scope='all_local_profiles')['marked']==0
assert cmd('snapshot')['unread']==0
print('NATIVE_RUN_LINK_AND_BULK_OK',flush=True)
assert not cmd('stop',**target)['requested']
cmd('pause',**target)
detail=cmd('details',**target)
cmd('delete',revision=detail['delete_revision'],**target)
assert not cmd('snapshot')['jobs']
print('NATIVE_OK',json.dumps({'profiles':len(initial['profiles']), 'agent_calls':0, 'steps':['native-http auth','reject remote/legacy/secondary/replay','discovery','new-profile','create','junction refusal','owner-fence','concurrent edit/pause','cross-process lock refusal','stale hidden fields delete refusal','mute','resume','queue','real-tick','report','dedupe','unread','stop-idle','pause','delete']}))
