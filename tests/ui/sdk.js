const snapshot = {
  ok:true, version:4, owner:'fixture', now:1780000000, unread:2,features:['mark_all_read','run_report_links','cron_result_triage_v1','cron_result_handled_v1','cron_followup_v1'],
  triage:{enabled:true,pending:0,follow_up:1,handled:0,since:1779000000,version:1,visibility:'fixture'},
  profiles:[{profile:'default',jobs:1,runs:1},{profile:'worker',jobs:1,runs:1},{profile:'later',jobs:0,runs:0}],
  jobs:[{profile:'default',id:'samejob',name:'아침 브리핑',schedule:'0 9 * * *',state:'scheduled',enabled:true,next:1780000500,notify:true},
    {profile:'worker',id:'samejob',name:'주간 리포트 및 사이트 상태 점검',schedule:'Every 2h',state:'scheduled',enabled:true,last_status:'error',next:1780003000,notify:true}],
  runs:[{profile:'worker',id:'worker-run',job:'samejob',name:'주간 리포트 및 사이트 상태 점검',state:'completed',at:1779999985,read:false,triage:{verdict:'follow_up',reason:'승인이 필요합니다.',next_step:'초안을 검토하세요.',source:'ai',model:'fixture/model',at:1779999985}},
    {profile:'default',id:'default-run',job:'samejob',name:'아침 브리핑',state:'completed',at:1779999980,read:false}], after:null
}
const scriptRun={profile:'default',id:'script-run',job:'scriptjob',name:'이슈 변경 감시',state:'completed',at:1780000100,read:false,triage:{verdict:'follow_up',reason:'확인 필요',next_step:'',source:'ai',model:'fixture/model',at:1780000100,basis:'script-stdout:v1:'+'f'.repeat(64)}}
const defaults={default:{profile:'default',available:true,model:'',provider:'',main_model:'google/gemini-4-hydrogen',main_provider:'nous'},
  worker:{profile:'worker',available:true,model:'old/model',provider:'oldprov',main_model:'old/main',main_provider:'nous'}}
export const ROUTES_AREA='routes', SIDEBAR_NAV_AREA='nav', PALETTE_AREA='palette'
export const receipt={events:[],notify:[],calls:[],toasts:[],disposed:0,connection:'fixture-local',profile:'default',deleteRevision:'whole-row-old',prompt:'첫 줄\n  원래 지시문\n마지막 줄',copied:null}
export const reportBody=['테스트 실행 기록',...Array.from({length:240},(_,i)=>`실행 결과 ${i+1}: ${'긴결과내용'.repeat(22)}`),'결과 본문의 마지막 줄'].join('\n')
const workerHistory=Array.from({length:8},(_,i)=>({id:i===5?'worker-run':`history-${i}`,at:1780000890-i*180,state:i===5?'completed':'completed',error:i===5?'':''}))
const reportFiles=Array.from({length:5},(_,i)=>({file:`2026-11-${21-i}_10-00-00.md`,at:1779999900-i*86400}))
workerHistory[4].report_file=reportFiles[4].file
workerHistory[5].triage={verdict:'follow_up',reason:'승인이 필요합니다.',next_step:'초안을 검토하세요.',source:'ai',model:'fixture/model',at:1779999990}
const oldFiles=[{file:'2026-09-25_10-00-00.md',at:1770000000},{file:'2026-09-24_10-00-00.md',at:1769900000}]
const signals=[{code:'execution_failed',level:'high',at:1779999990,run:'worker-run',count:3,category:'rate_limit'}]
const caseId='a'.repeat(32), diagId='b'.repeat(32), token='c'.repeat(32), digest='d'.repeat(64), sid='exact-fixture-review', admission='8'.repeat(32)
const followupCase='e'.repeat(32), followupSid='exact-fixture-followup', followupAdmission='9'.repeat(32)
const refs=[{ref:1,profile:'worker',job:'samejob',signals}], routes=[{provider:'fixture',model:'only-offline'}]
const review={id:caseId,state:'preparing',session:null,stored:null,admission:null,refs,created:1780000010,proposals:[]}
const rpc=[]; receipt.rpc=rpc
export const storage={
  values:{uiLanguage:'ko'},
  get(key,fallback){return Object.hasOwn(this.values,key)?this.values[key]:fallback},
  set(key,value){this.values[key]=value}
}
export const host={
  state:{profile:{get:()=>receipt.profile},connectionId:{get:()=>receipt.connection}},
  async profileRoutes() { return [{connectionId:'fixture-local',mode:'local',profile:'default',targetProfile:'default'}] },
  getGateway:()=>({sessionWire:'canonical'}),
  async openSession(id,{route,intent}){if(![sid,followupSid].includes(id)||route.connectionId!=='fixture-local'||intent!=='tab')throw Error('wrong open');receipt.opened=id},
  async requestProfile(route,method,p){
    if(route.connectionId!=='fixture-local')throw Error('bad route')
    rpc.push({method,p})
    if(method==='session.create'){
      if(p.request_id===`cron-control-followup-${followupCase}`){
        if(p.profile!=='default'||Object.hasOwn(p,'toolsets'))throw Error('wrong followup fence')
        return {session_id:followupSid,stored_session_id:followupSid,message_count:0,running:false,info:{source:'gui',profile_name:'default'}}
      }
      if(p.profile!=='default'||p.request_id!==`cron-control-review-${caseId}`||p.toolsets.join('')!=='cron-control-review')throw Error('wrong fence')
      return {session_id:sid,stored_session_id:sid,message_count:0,running:false,info:{source:'gui',profile_name:'default',launch_request:{toolsets:p.toolsets},enabled_toolsets:p.toolsets,tools:{other:['tool_search','tool_describe','tool_call']}}}
    }
    if(p.session_id===followupSid){
      if(method==='session.title')return {title:p.title}
      if(method==='prompt.submit'){
        if(p.text!=='synthetic follow-up brief'||p.submission_id!==`cron-control-followup-${followupCase}-input`)throw Error('wrong followup submit')
        return {admission_id:followupAdmission,ref:{session_id:followupSid},status:'queued'}
      }
      throw Error('unexpected followup method')
    }
    if(p.session_id!==sid)throw Error('wrong exact session')
    if(method==='tools.show')return receipt.extraReviewTool?{total:2,sections:[]}:{total:1,sections:[{name:'cron-control-review',tools:[{name:'cron_control_review'}]}]}
    if(method==='session.title')return {title:p.title}
    if(method==='prompt.submit'){
      if(review.state!=='submitting'||p.text!=='synthetic review brief'||p.submission_id!==`cron-control-review-${caseId}-input`)throw Error('unbound submit')
      return {admission_id:admission,ref:{session_id:sid},status:'queued'}
    }
    if(method==='prompt.receipt')return {admission_id:admission,ref:{session_id:sid},status:'terminal',outcome:'completed'}
    throw Error('unexpected canonical method')
  },
  navigate(){},notify(p){receipt.toasts.push(p)}
}
export async function rest(path, { method, body:p }) {
    if(path!=='/dashboard'||method!=='POST'||'profile' in p||p.wire!==4) throw new Error('routing contract')
    receipt.calls.push(structuredClone(p))
    const ok={ok:true,version:4,owner:'fixture'}
    if(receipt.scriptJob && !snapshot.jobs.some(j=>j.id==='scriptjob')){
      snapshot.profiles.find(x=>x.profile==='default').jobs+=1
      snapshot.jobs.push({profile:'default',id:'scriptjob',name:'이슈 변경 감시',schedule:'0 * * * *',state:'scheduled',enabled:true,next:1780002000,notify:true,script_only:true,triage:true,script_triage:true,script_triage_effective:true,script_definition_key:'k'.repeat(64),script_followup:false,script_followup_saved:false})
    }
    if(p.op==='snapshot') {
      const data=structuredClone(snapshot)
      data.triage.pending=receipt.triagePending||0
      if(receipt.modeAI){
        data.insight_version=1
        data.features.push('cron_insights_v1','cron_diagnosis_v1','cron_remediation_v1')
        data.jobs[1].insight={status:'attention',signals}
      }
      const extra=receipt.extraJobs||0
      if(extra){
        data.profiles.find(x=>x.profile==='later').jobs=extra
        data.jobs.push(...Array.from({length:extra},(_,i)=>({profile:'later',id:`extra-${i+1}`,name:`추가 작업 ${i+1}`,schedule:'Every 12h',state:'scheduled',enabled:true,next:1780010000+i,notify:true})))
      }
      if(receipt.scriptJob)data.features.push('cron_script_stdout_triage_v1','cron_script_followup_v1')
      if(receipt.scriptJob)data.runs=[...data.runs,structuredClone(scriptRun)]
      const triageRun=r=>r.triage?.verdict==='follow_up'&&!r.handled&&!(r.triage.source==='rule'&&['failed','unknown'].includes(r.state))
      data.runs=data.runs.filter(r=>(!p.run_profile||r.profile===p.run_profile)&&(!p.run_state||p.run_state==='all'||p.run_state===r.state||p.run_state==='unread'&&!r.read||p.run_state==='follow_up'&&triageRun(r)||p.run_state==='handled'&&r.triage?.verdict==='follow_up'&&r.handled||p.run_state==='none'&&r.triage?.verdict==='none'))
      return data
    }
    if(p.op==='diagnosis_preview'){
      if(p.selection.length!==1||p.selection[0].profile!=='worker'||p.selection[0].job!=='samejob')throw Error('wrong preview selection')
      return {...ok,token,refs,routes,digest,evidence:[{ref:1,profile_group:1,signals:[{code:'execution_failed',level:'high',count:3,at_minute:29666666}]}]}
    }
    if(p.op==='diagnose'){
      if(p.token!==token)throw Error('wrong preview token')
      return {...ok,digest,refs,routes,diagnosis_id:diagId,findings:[{hypothesis:'inspect_execution_evidence',evidence:[1]}]}
    }
    if(p.op==='review_launch'){
      if(p.diagnosis_id!==diagId||p.selection.length!==1||p.selection[0].profile!=='worker'||p.accept_profile_context!==true)throw Error('wrong review selection')
      return {...ok,case:structuredClone(review)}
    }
    if(p.op==='review_bind'){
      if(p.case_id!==caseId||p.session!==sid||p.stored!==sid||review.state!=='preparing')throw Error('wrong review bind')
      Object.assign(review,{session:sid,stored:sid,state:'submitting'})
      return {...ok,case:structuredClone(review),brief:'synthetic review brief'}
    }
    if(p.op==='review_record'){
      if(p.case_id!==caseId||p.session!==sid||p.admission!==admission)throw Error('wrong receipt')
      Object.assign(review,{admission,state:'submitted',proposals:[{id:'p1',ref:1,profile:'worker',job:'samejob',before:'활성',after:'일시정지',action:'propose_pause',status:'pending'}]})
      return {...ok,case:structuredClone(review)}
    }
    if(p.op==='review_list')return {...ok,cases:[structuredClone(review)]}
    if(p.op==='review_apply'){
      if(p.case_id!==caseId||p.proposal_id!=='p1'||review.proposals[0].status!=='pending')throw Error('wrong approve')
      review.proposals[0].status='applied'
      return {...ok,case:structuredClone(review)}
    }
    if(p.op==='triage'){snapshot.triage.enabled=p.enabled;return {...ok,enabled:p.enabled}}
    if(p.op==='triage_job'){if(p.owner_profile!=='default'&&p.owner_profile!=='worker')throw Error('bad triage job');const job=snapshot.jobs.find(j=>j.profile===p.owner_profile&&j.id===p.job);if(job)job.triage=p.enabled;return {...ok,enabled:p.enabled}}
    if(p.op==='script_followup_job'){
      if(p.owner_profile!=='default'||p.job!=='scriptjob'||p.definition_key!=='k'.repeat(64))throw Error('bad script followup job')
      const job=snapshot.jobs.find(j=>j.profile==='default'&&j.id==='scriptjob')
      job.script_followup_saved=p.enabled;job.script_followup=p.enabled
      return {...ok,saved:p.enabled,effective:p.enabled}
    }
    if(p.op==='triage_run'){const n=receipt.triagePending||0;receipt.triagePending=0;return {...ok,classified:n,pending:0,ai:n}}
    if(p.op==='handled'){
      if(p.owner_profile!=='worker'||p.run!=='worker-run')throw Error('bad handled target')
      const run=snapshot.runs.find(r=>r.profile===p.owner_profile&&r.id===p.run)
      run.handled=p.handled
      snapshot.triage.handled=p.handled?1:0
      snapshot.triage.follow_up=p.handled?0:1
      snapshot.triage.changed=(snapshot.triage.changed||0)+1
      return {...ok,handled:p.handled}
    }
    if(p.op==='followup_launch'){
      if(p.owner_profile!=='worker'||p.run!=='worker-run')throw Error('wrong followup target')
      return {...ok,case:{id:followupCase,state:'preparing',profile:'worker',run:'worker-run',job:'samejob',verdict:'follow_up',session:null,stored:null,admission:null,created:1780000020},brief:'synthetic follow-up brief'}
    }
    if(p.op==='followup_bind'){
      if(p.case_id!==followupCase||p.session!==followupSid||p.stored!==followupSid)throw Error('wrong followup bind')
      return {...ok,case:{id:followupCase,state:'submitting',profile:'worker',run:'worker-run',job:'samejob',verdict:'follow_up',session:followupSid,stored:followupSid,admission:null,created:1780000020}}
    }
    if(p.op==='followup_record'){
      if(p.case_id!==followupCase||p.session!==followupSid||p.admission!==followupAdmission)throw Error('wrong followup receipt')
      return {...ok,case:{id:followupCase,state:'submitted',profile:'worker',run:'worker-run',job:'samejob',verdict:'follow_up',session:followupSid,stored:followupSid,admission:p.admission,created:1780000020}}
    }
    if(p.op==='claim'){const events=receipt.events.splice(0);return {...ok,lease:events.length?'abc123':null,events}}
    if(p.op==='lease') return {...ok,active:[['worker','synthetic']]}
    if(p.op==='ack') {if(p.dispatched?.length!==1||p.dispatched[0]?.join('/')!=='worker/synthetic')throw new Error('bad ack');return {...ok,settled:1}}
    if(p.op==='notify'){snapshot.jobs.find(j=>j.profile===p.owner_profile&&j.id===p.job).notify=p.enabled;return {...ok,enabled:p.enabled}}
    if(p.op==='defaults')return {...ok,profiles:Object.values(defaults).map(x=>({...x}))}
    if(p.op==='set_defaults'){
      if(!defaults[p.owner_profile])throw new Error('wrong defaults profile')
      defaults[p.owner_profile]={...defaults[p.owner_profile],model:p.model,provider:p.provider}
      return {...ok,profile:p.owner_profile,model:p.model,provider:p.provider}
    }
    if(p.op==='mark'){snapshot.runs.find(j=>j.profile===p.owner_profile&&j.id===p.run).read=p.read;--snapshot.unread;return {...ok,read:p.read}}
    if(p.op==='mark_all_read'){
      if(p.scope!=='all_local_profiles'||p.owner!=='fixture'||Object.keys(p).length!==4)throw new Error('bulk scope')
      const marked=snapshot.unread
      snapshot.runs.forEach(r=>{r.read=true});snapshot.unread=0
      return {...ok,marked}
    }
    if(p.op==='details'){
      const runs=p.owner_profile==='worker'?structuredClone(receipt.omitOlderSelectedRun?workerHistory.filter(r=>r.id!=='worker-run'):workerHistory):p.owner_profile==='default'&&p.job==='scriptjob'?[structuredClone(scriptRun)]:[]
      runs.forEach(r=>{const live=snapshot.runs.find(x=>x.profile===p.owner_profile&&x.id===r.id);if(live)r.handled=!!live.handled})
      const reports=p.owner_profile==='worker'?structuredClone(reportFiles):[]
      const beyond=p.owner_profile==='worker'&&receipt.omitOlderSelectedRun
      const selected_run=beyond&&p.run==='worker-run'?{...workerHistory.find(r=>r.id===p.run),profile:'worker',job:'samejob',report_file:oldFiles[0].file,handled:!!snapshot.runs.find(x=>x.profile==='worker'&&x.id==='worker-run')?.handled}:null
      const tail=reports[reports.length-1]
      const detail={...ok,run_total:beyond?101:runs.length,report_total:reports.length+(beyond?2:0),reports,reports_after:beyond?[tail.at,tail.file]:null,runs,selected_run,job:snapshot.jobs.find(j=>j.profile===p.owner_profile&&j.id===p.job),definition:{name:'주간 리포트 및 사이트 상태 점검',schedule:'0 9 * * *',prompt:p.owner_profile==='worker'?receipt.prompt:'',no_agent:p.owner_profile==='default',deliver:'origin',provider:'preserved'},revision:'abc',delete_revision:receipt.deleteRevision}
      if(receipt.holdNextDetail){
        receipt.holdNextDetail=false
        await new Promise(resolve=>{receipt.releaseDetail=resolve})
        receipt.detailReleased=true
      }
      return detail
    }
    if(p.op==='report_list'){
      if(p.owner_profile!=='worker'||p.job!=='samejob'||p.cursor?.[1]!==reportFiles[4].file)throw Error('report cursor scope')
      return {...ok,reports:structuredClone(oldFiles),reports_after:null}
    }
    if(p.op==='report')return {...ok,text:p.file===reportFiles[0].file?reportBody:`이전 보고서: ${p.file}`,truncated:false}
    if(p.op==='edit'){
      if(receipt.holdNextEdit){
        receipt.holdNextEdit=false
        await new Promise(resolve=>{receipt.releaseEdit=resolve})
        receipt.releaseEdit=null
      }
      if(p.owner_profile==='worker'&&Object.hasOwn(p.fields,'prompt'))receipt.prompt=p.fields.prompt
      return {...ok,revision:'def'}
    }
    if(p.op==='delete')return {...ok,ok:false,code:'stale_definition'}
    throw new Error('unexpected '+p.op)
}
