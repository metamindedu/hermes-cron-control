"""Isolated real PluginContext/manager prompt-contract probe; no model or jobs.

Run from a sanitized launcher with all OS/Hermes homes under a marked fixture.
This is registration/render evidence, not installer admission or live adoption.
"""
import hashlib
import json
import os
from pathlib import Path
import socket
import subprocess
import sys

core, package, root = (Path(v).resolve() for v in sys.argv[1:4])
assert (root / 'cron-summary-prompt-fixture').is_file()
assert Path(os.environ['HOME']).resolve() == root.parent
assert Path(os.environ['USERPROFILE']).resolve() == root.parent
assert Path(os.environ['LOCALAPPDATA']).resolve().is_relative_to(root.parent)
assert Path(os.environ['APPDATA']).resolve().is_relative_to(root.parent)
sys.path.insert(0, str(core))
from hermes_constants import get_default_hermes_root, get_hermes_home
assert get_default_hermes_root().resolve() == get_hermes_home().resolve() == root
from hermes_cli.plugins import PluginContext, PluginManager, PluginManifest
from hermes_cli.plugin_isolation import import_user_code

attempts = {'network': 0, 'process': 0}
def deny_network(*args, **kwargs):
    attempts['network'] += 1
    raise AssertionError('network forbidden')
def deny_process(*args, **kwargs):
    attempts['process'] += 1
    raise AssertionError('subprocess forbidden')
socket.create_connection = deny_network
socket.socket.connect = deny_network
subprocess.Popen = deny_process

manager = PluginManager(owner_home=root)
manager._discovered = True
ctx = PluginContext(PluginManifest(name='cron-control', key='cron-control',
    source='user', path=str(package), provides_tools=['cron_control_review'],
    provides_hooks=['pre_tool_call']), manager)
assert ctx.profile_name == 'default'
module = import_user_code(package / '__init__.py', 'cron_summary_native_registration_probe')
assert module is not None
module.register(ctx)

def fingerprint():
    return {str(p.relative_to(root)): hashlib.sha256(p.read_bytes()).hexdigest()
            for p in root.rglob('*') if p.is_file()}

before = fingerprint()
cron = manager.render_system_prompt_sections({'platform': 'cron', 'profile_name': 'default'})
assert len(cron) == 1, [s.id for s in cron]
assert 'cron-control-followup' in cron[0].content
assert len(cron[0].content) <= 4000
for platform in ('gui', 'cli', 'telegram', 'subagent', ''):
    assert manager.render_system_prompt_sections({'platform': platform, 'profile_name': 'default'}) == []
assert fingerprint() == before, 'prompt render must not write files'
assert attempts == {'network': 0, 'process': 0}, attempts
print(json.dumps({'probe': 'native_prompt_registration', 'host': str(core),
    'sections': [s.id for s in cron], 'cron_only': True, 'render_writes': 0,
    'model_calls': 0, **attempts}, ensure_ascii=False))
