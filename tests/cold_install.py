"""Native cold-admission harness; all OS/Hermes homes are disposable."""
import argparse
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile

parser=argparse.ArgumentParser()
parser.add_argument('--core',type=Path,required=True)
parser.add_argument('--python',type=Path,required=True,help='Verified bundled or compatible venv Python')
parser.add_argument('--scratch',type=Path,required=True)
parser.add_argument('--session-only',action='store_true',help='Probe freshly admitted package through the native socket only')
a=parser.parse_args()
base=Path(__file__).resolve().parents[1]
fixture=Path(tempfile.mkdtemp(prefix='crc-native-',dir=a.scratch)).resolve()
root=fixture/'hermes'
root.mkdir()
(root/'cron-control-native-fixture').touch()
allowed={'PATH','SYSTEMROOT','WINDIR','COMSPEC','SYSTEMDRIVE','PATHEXT','PROCESSOR_ARCHITECTURE','NUMBER_OF_PROCESSORS','PROGRAMFILES','PROGRAMFILES(X86)','GIT_CONFIG_NOSYSTEM'}
env={k:v for k,v in os.environ.items() if k.upper() in allowed}
env.update(HOME=str(fixture),USERPROFILE=str(fixture),LOCALAPPDATA=str(fixture/'Local'),APPDATA=str(fixture/'Roaming'),HERMES_HOME=str(root),TMP=str(fixture),TEMP=str(fixture),TMPDIR=str(fixture),GIT_CONFIG_NOSYSTEM='1',GIT_TERMINAL_PROMPT='0',PYTHONDONTWRITEBYTECODE='1',HERMES_DISABLE_LAZY_INSTALLS='1',PYTHONIOENCODING='utf-8')
bootstrap=f"import sys,runpy;sys.path.insert(0,{str(a.core.resolve())!r});import hermes_bootstrap;from hermes_constants import get_hermes_home,get_default_hermes_root;from pathlib import Path;assert get_hermes_home().resolve()==get_default_hermes_root().resolve()==Path({str(root)!r});"

def execute(args, cwd=fixture):
    cp=subprocess.run([str(x) for x in args],env=env,cwd=cwd,text=True,encoding='utf-8',errors='replace',capture_output=True,timeout=100)
    if cp.returncode:
        print((cp.stdout+cp.stderr)[-6500:],file=sys.stderr)
        raise RuntimeError(f'fixture command failed: {args[0]} exit {cp.returncode}')
    return cp.stdout

def hermes(*args):
    return execute([a.python,'-I','-c',bootstrap+"runpy.run_module('hermes_cli.main',run_name='__main__',alter_sys=True)",*args])

try:
    source=fixture/'source'
    source.mkdir()
    payload=('plugin.yaml','__init__.py','service.py','workflow.py','README.md','LICENSE','desktop/plugin.js','dashboard/plugin_api.py','dashboard/manifest.json')
    for name in payload:
        (source/name).parent.mkdir(parents=True,exist_ok=True)
        shutil.copyfile(base/name,source/name)
    execute(['git','init','-q'],source)
    execute(['git','add','.'],source)
    execute(['git','-c','user.name=Fixture','-c','user.email=fixture@example.invalid','commit','-qm','Synthetic immutable test fixture'],source)
    sha=execute(['git','rev-parse','HEAD'],source).strip()
    if not a.session_only: hermes('profile','create','before')
    response=hermes('plugins','install','file://'+source.as_posix() if os.name=='nt' else source.as_uri(),'--ref',sha,'--enable')
    installed=root/'plugins/cron-control'
    assert installed.is_dir(), response[-3000:]
    assert execute(['git','rev-parse','HEAD'],installed).strip()==sha
    for name in payload:
        assert (source/name).read_bytes()==(installed/name).read_bytes(), name
    if not a.session_only: hermes('profile','create','after')
    print('COLD_INSTALL_OK',json.dumps({'sha':sha,'dest':'default','fixture':True}))
    if not a.session_only:
        existing=execute([a.python,'-I',base/'tests/native_probe.py',a.core,root])
        assert 'NATIVE_AI_FACADE_AND_APPROVED_SCHEDULE_OK' in existing and 'NATIVE_OK ' in existing,repr(existing[-300:])
        print(existing,flush=True)
    execute([a.python,'-I',base/'tests/native_session_probe.py',a.core,root])
    session=json.loads((root/'native-cron-session-receipt.json').read_text(encoding='utf-8'))
    assert session=={'fresh':True,'tool_count':1,'catalog':[['cron-control-review',['cron_control_review']]],'idempotent':True,'model_calls':0},session
    print('ACTUAL_CANONICAL_CREATE_AND_EFFECTIVE_TOOL_INVENTORY_OK',json.dumps(session),flush=True)
finally:
    shutil.rmtree(fixture,ignore_errors=True)
