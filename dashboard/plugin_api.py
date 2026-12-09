"""The only backend entrypoint. The host authenticates and scopes plugin routes."""
from pathlib import Path
import json
import sys

from fastapi import APIRouter, Request
from fastapi.responses import JSONResponse
from starlette.concurrency import run_in_threadpool
from hermes_constants import get_default_hermes_root, get_hermes_home, hermes_home_key

router = APIRouter()
import importlib.util
import sys


def _load_user_code(path, module_name):
    """Load the plugin service without depending on a newer core loader name."""
    spec = importlib.util.spec_from_file_location(module_name, path)
    if spec is None or spec.loader is None:
        return None
    module = importlib.util.module_from_spec(spec)
    previous = sys.modules.get(module_name)
    sys.modules[module_name] = module
    try:
        spec.loader.exec_module(module)
    except BaseException:
        if previous is None:
            sys.modules.pop(module_name, None)
        else:
            sys.modules[module_name] = previous
        raise
    return module

service_module = _load_user_code(Path(__file__).resolve().parents[1] / 'service.py', 'cron_control_local_service')
MAX_REQUEST_BYTES = 1_500_000
WIRE = 4


def _default_scope() -> bool:
    try:
        return hermes_home_key(get_hermes_home()) == hermes_home_key(get_default_hermes_root())
    except (OSError, TypeError, ValueError):
        return False


@router.post('/dashboard')
async def dashboard(request: Request):
    if not _default_scope():
        return JSONResponse({'ok':False,'version':WIRE,'code':'default_profile_required'}, status_code=403)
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
    return await run_in_threadpool(
        service_module.Service(root, workflow=workflow, route_app=request.app).dispatch, params
    )
