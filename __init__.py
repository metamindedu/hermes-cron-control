"""Register the native-context half of Cron Control's local operator workflow."""
from pathlib import Path
import sys
from types import SimpleNamespace
import uuid

from hermes_constants import get_default_hermes_root, get_hermes_home, hermes_home_key
from hermes_cli.plugin_isolation import import_user_code


def register(ctx):
    source = Path(__file__).resolve().parent
    root = get_default_hermes_root().resolve()
    if (ctx.plugin_id != 'cron-control' or ctx.profile_name != 'default'
            or hermes_home_key(get_hermes_home()) != hermes_home_key(root)):
        return
    workflow_mod = import_user_code(source/'workflow.py','cron_control_workflow_registration')
    service_mod = import_user_code(source/'service.py','cron_control_service_registration')
    if workflow_mod is None or service_mod is None:
        return
    slot = sys.modules.setdefault(workflow_mod.SLOT,SimpleNamespace(current=None))
    state = workflow_mod.Workflow(source,root,uuid.uuid4().hex,ctx.llm.complete_structured,lambda:service_mod.Service(root))

    def unload():
        state.close()
        if slot.current is state:
            slot.current = None

    handle = ctx.on_unload(unload)
    if handle is None:
        state.close()
        return
    try:
        state.fenced_sessions = service_mod.Service(root).bound_review_sessions()
        fence = ctx.register_hook('pre_tool_call', state.guard_tool)
        tool = ctx.register_tool(workflow_mod.TOOL,workflow_mod.TOOLSET,workflow_mod.TOOL_SCHEMA,state.tool,
                                 description='Read and propose bounded Cron Control repairs; never applies a write.')
        state.tool_ready = tool is not None and fence is not None
        slot.current = state
    except Exception:
        handle.dispose()
        raise
