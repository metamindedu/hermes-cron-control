"""The only backend entrypoint. Require a native same-user grant on every request."""
from pathlib import Path
import json
import sys

from fastapi import APIRouter, Request
from fastapi.responses import JSONResponse
from starlette.concurrency import run_in_threadpool
from hermes_constants import get_default_hermes_root, get_hermes_home, hermes_home_key
from hermes_cli.plugin_isolation import import_user_code

router = APIRouter()
service_module = import_user_code(Path(__file__).resolve().parents[1] / 'service.py', 'cron_control_local_service')
MAX_REQUEST_BYTES = 1_500_000
WIRE = 3


def is_local_default(request: Request) -> bool:
    grant = getattr(request.state, 'native_http_principal', None)
    if (not isinstance(grant, dict) or grant.get('purpose') != 'native-http'
            or grant.get('scope') != 'profile' or grant.get('capabilities') != frozenset({'http:owner'})):
        return False
    peer = request.scope.get('hermes.gateway_socket_peer')
    if not peer or peer[0] not in {'127.0.0.1', '::1'} or 'origin' in request.headers:
        return False
    grant_home = grant.get('profile_id')
    if not isinstance(grant_home, str) or not Path(grant_home).is_absolute():
        return False
    root = hermes_home_key(get_default_hermes_root())
    return hermes_home_key(grant_home) == root == hermes_home_key(get_hermes_home())


@router.post('/dashboard')
async def dashboard(request: Request):
    if not is_local_default(request):
        return JSONResponse({'ok':False,'version':WIRE,'code':'native_local_required'}, status_code=403)
    if service_module is None:
        return JSONResponse({'ok':False,'version':WIRE,'code':'host_contract_unavailable'}, status_code=503)
    data = bytearray()
    async for chunk in request.stream():
        if len(data) + len(chunk) > MAX_REQUEST_BYTES:
            return JSONResponse({'ok':False,'version':WIRE,'code':'invalid_request'}, status_code=413)
        data.extend(chunk)
    try:
        params = json.loads(data)
    except (ValueError, UnicodeError):
        return JSONResponse({'ok':False,'version':WIRE,'code':'invalid_request'}, status_code=400)
    root = get_default_hermes_root().resolve()
    workflow = getattr(sys.modules.get('_cron_control_operator_workflow_v1'),'current',None)
    if not getattr(workflow,'alive',False) or workflow.source != Path(__file__).resolve().parents[1] or workflow.root != root:
        workflow = None
    return await run_in_threadpool(service_module.Service(root, workflow=workflow).dispatch, params)
