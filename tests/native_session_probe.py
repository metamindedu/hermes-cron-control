"""Check the exact fresh-session inventory via the isolated native socket; never prompt a model."""
import asyncio
import json
import os
from pathlib import Path
import socket
import sys
import traceback

core,root=map(lambda v:Path(v).resolve(),sys.argv[1:3])
assert (root/'cron-control-native-fixture').is_file()
sys.path.insert(0,str(core))
import hermes_bootstrap  # noqa
from hermes_constants import get_default_hermes_root,get_hermes_home
assert get_default_hermes_root().resolve()==get_hermes_home().resolve()==root

real_dns=socket.getaddrinfo
def only_loopback(host,*args,**kwargs):
    if host not in (None,'127.0.0.1','::1','localhost'): raise OSError('fixture blocks network DNS')
    return real_dns(host,*args,**kwargs)
socket.getaddrinfo=only_loopback

async def rpc(ws, method, **params):
    await ws.send(json.dumps({'jsonrpc':'2.0','id':method,'method':method,'params':params}))
    async with asyncio.timeout(30):
        while True:
            packet=json.loads(await ws.recv())
            if packet.get('id')==method: return packet

async def probe():
    from gateway.run import GatewayRunner
    from gateway.session_authority import initialize_session_authority
    from gateway.run_api import start_gateway_api,stop_gateway_api
    from hermes_cli.plugins import discover_plugins
    from hermes_cli import web_server
    from hermes_cli.dashboard_auth.ws_tickets import mint_ticket
    from hermes_cli.config import read_raw_config,save_config

    from websockets.asyncio.client import connect
    cfg=read_raw_config();cfg['gateway']={'multiplex_profiles':False,'managed_workers':False}
    cfg['model']={'provider':'openai-codex','default':'synthetic-harness'}
    save_config(cfg)
    (root/'models_dev_cache.json').write_text(json.dumps({'fixture-offline':{'id':'fixture-offline','env':[],'models':{}}}),encoding='utf-8')
    discover_plugins()
    assert sys.modules['_cron_control_operator_workflow_v1'].current.tool_ready
    runner=GatewayRunner()
    await initialize_session_authority(runner,profile_id=str(root),instance_id='cron-control-native-session-fixture')
    api=await start_gateway_api(runner)
    web_server.app.state.auth_required=True
    try:
        ticket=mint_ticket(user_id='fixture-owner',provider='fixture')
        async with connect(api.api_origin.replace('http:','ws:')+'/api/ws?ticket='+ticket) as ws:
            params={'request_id':'cron-control-review-fixture','source':'gui','profile':'default','title':'Isolated Cron review',
                    'toolsets':['cron-control-review']}
            raw=await rpc(ws,'session.create',**params)
            assert 'result' in raw,raw.get('error',{}).get('message')
            s=raw['result'];info=s['info'];sid=s['session_id']
            assert s['stored_session_id']==sid and s['message_count']==0 and s['running'] is False
            assert info['profile_name']=='default' and info['source']=='gui'
            assert info['launch_request']['toolsets']==['cron-control-review']
            observed=await rpc(ws,'tools.show',session_id=sid)
            inventory=observed.get('result') or {}
            pairs=[(g.get('name'),[t.get('name') for t in g.get('tools',[])]) for g in inventory.get('sections',[])]
            print('OBSERVED_CATALOG',json.dumps({'enabled':info.get('enabled_toolsets'),'groups':info.get('tools'),'catalog':pairs,'catalog_error':observed.get('error',{}).get('message')}),file=sys.__stdout__,flush=True)
            assert info['enabled_toolsets']==['cron-control-review']
            raw_groups=info['tools']
            assert raw_groups=={'cron-control-review':['cron_control_review']} or (set(raw_groups)=={'other'} and sorted(raw_groups['other'])==['tool_call','tool_describe','tool_search'])
            assert inventory['total']==1 and len(inventory['sections'])==1
            assert inventory['sections'][0]['name']=='cron-control-review' and [e['name'] for e in inventory['sections'][0]['tools']]==['cron_control_review']
            again=(await rpc(ws,'session.create',**params))['result']
            assert again['session_id']==sid and again['message_count']==0
        receipt={'fresh':True,'tool_count':inventory['total'],'catalog':pairs,'idempotent':again['session_id']==sid,'model_calls':0}
        (root/'native-cron-session-receipt.json').write_text(json.dumps(receipt),encoding='utf-8')
        print('ACTUAL_CANONICAL_CREATE_AND_EFFECTIVE_TOOL_INVENTORY_OK',json.dumps(receipt),file=sys.__stdout__,flush=True)
    finally:
        await stop_gateway_api(api)

if __name__=='__main__':
    status=0
    try:asyncio.run(probe())
    except BaseException:
        traceback.print_exc();status=1
    sys.stdout.flush();sys.stderr.flush();os._exit(status)
