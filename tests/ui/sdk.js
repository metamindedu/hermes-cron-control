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
const failingJob={profile:'later',id:'oncejob',name:'일회성 정산 확인',schedule:'once at 00:35',state:'completed',enabled:false,notify:true,last_status:'error',next:null}
const failedRuns=[{profile:'later',job:'oncejob',id:'exact-failure',name:failingJob.name,state:'failed',at:1780000012,read:false,
  error:'HTTP 402 locally visible only',failure_category:'payment_required',triage:{verdict:'follow_up',reason:'실패했습니다.',source:'rule'}},
  {profile:'later',job:'oncejob',id:'older-failure',name:failingJob.name,state:'failed',at:1779999981,read:false}]
const failureCase={id:'f'.repeat(32),kind:'failure_review',state:'preparing',refs:[{profile:'later',job:'oncejob',run:'exact-failure'}],proposals:[],session:null,stored:null,admission:null}
const failureSid='exact-fixture-failure', failureAdmission='7'.repeat(32), failureBrief='synthetic failure facts only'
const olderCase={...failureCase,id:'0'.repeat(32),refs:[{...failureCase.refs[0],run:'older-failure'}]}
const olderSid='exact-fixture-older', olderAdmission='6'.repeat(32)
const failureSessions=[[failureCase,failureSid,failureAdmission],[olderCase,olderSid,olderAdmission]]
const reviewTitles=new Map()
const failureByCase=id=>failureSessions.find(([c])=>c.id===id)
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
  async openSession(id,{route,intent}){if(![sid,followupSid,failureSid,olderSid].includes(id)||route.connectionId!=='fixture-local'||intent!=='tab')throw Error('wrong open');receipt.opened=id},
  async requestProfile(route,method,p){
    if(route.connectionId!=='fixture-local')throw Error('bad route')
    rpc.push({method,p})
    if(method==='session.create'){
      if(p.request_id===`cron-control-followup-${followupCase}`){
        if(p.profile!=='default'||Object.hasOwn(p,'toolsets'))throw Error('wrong followup fence')
        return {session_id:followupSid,stored_session_id:followupSid,message_count:0,running:false,info:{source:'gui',profile_name:'default'}}
      }
      const requested=failureSessions.find(([c])=>p.request_id===`cron-control-review-${c.id}`)
      if(p.profile!=='default'||(!requested&&p.request_id!==`cron-control-review-${caseId}`)||p.toolsets.join('')!=='cron-control-review')throw Error('wrong fence')
      // Native create resolves an existing title before looking at the request ID.
      const id=reviewTitles.get(p.title)||requested?.[1]||sid
      reviewTitles.set(p.title,id)
      const sent=failureSessions.find(([,s])=>s===id)?.[0].sent===true
      return {session_id:id,stored_session_id:id,message_count:sent?1:0,running:false,info:{source:'gui',profile_name:'default',launch_request:{toolsets:p.toolsets},enabled_toolsets:p.toolsets,tools:{other:['tool_search','tool_describe','tool_call']}}}
    }
    if(p.session_id===followupSid){
      if(method==='session.title')return {title:p.title}
      if(method==='prompt.submit'){
        if(p.text!=='synthetic follow-up brief'||p.submission_id!==`cron-control-followup-${followupCase}-input`)throw Error('wrong followup submit')
        return {admission_id:followupAdmission,ref:{session_id:followupSid},status:'queued'}
      }
      throw Error('unexpected followup method')
    }
    const failure=failureSessions.find(([,s])=>s===p.session_id)
    if(p.session_id!==sid&&!failure)throw Error('wrong exact session')
    if(method==='tools.show')return receipt.extraReviewTool?{total:2,sections:[]}:{total:1,sections:[{name:'cron-control-review',tools:[{name:'cron_control_review'}]}]}
    if(method==='session.title'){
      for(const [title,id] of reviewTitles)if(id===p.session_id)reviewTitles.delete(title)
      reviewTitles.set(p.title,p.session_id)
      return {title:p.title}
    }
    if(method==='prompt.submit'){
      if(failure){
        const [c,session,id]=failure
        if(c.state!=='submitting'||p.text!==failureBrief||p.submission_id!==`cron-control-review-${c.id}-input`)throw Error('wrong failure brief submit')
        c.sent=true
        if(c===failureCase&&receipt.loseFailureAck){receipt.admittedFailure=true;throw Error('simulated lost ack')}
        return {admission_id:id,ref:{session_id:session},status:'queued'}
      }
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
      snapshot.jobs.push({profile:'default',id:'scriptjob',name:'이슈 변경 감시',schedule:'0 * * * *',state:'scheduled',enabled:true,next:1780002000,notify:true,script_only:true,triage:true,script_triage:true,script_triage_effective:true,script_definition_key:'k'.repeat(64),script_followup:true})
    }
    if(p.op==='snapshot') {
      const data=structuredClone(snapshot)
      data.triage.pending=receipt.triagePending||0
      if(receipt.modeAI){
        data.insight_version=1
        data.features.push('cron_insights_v1','cron_diagnosis_v1','cron_remediation_v1','cron_issue_ack_v1','cron_followup_resolve_v1')
        data.jobs[1].insight={status:'attention',signals}
        const issueKey='1'.repeat(64)
        const ack=receipt.issueAcked?.[issueKey]||null
        const ackNote=receipt.issueNote||null
        const issueSignals=signals.map((s,i)=>({...s,fingerprint:i===0?issueKey:'2'.repeat(64),ack:i===0?ack:null,ack_note:i===0?ackNote:null}))
        const open=issueSignals.filter(s=>s.ack==null).length
        data.jobs[1].issue={signals:issueSignals,open,acked:issueSignals.length-open,state:open?'open':'acked'}
      }
      const extra=receipt.extraJobs||0
      if(extra){
        data.profiles.find(x=>x.profile==='later').jobs=extra
        data.jobs.push(...Array.from({length:extra},(_,i)=>({profile:'later',id:`extra-${i+1}`,name:`추가 작업 ${i+1}`,schedule:'Every 12h',state:'scheduled',enabled:true,next:1780010000+i,notify:true})))
      }
      if(receipt.scriptJob)data.features.push('cron_script_stdout_triage_v1',...(receipt.noScriptAutoFeature?[]:['cron_script_auto_followup_v1']))
      if(receipt.scriptJob){const j=data.jobs.find(j=>j.id==='scriptjob');j.script_followup=data.triage.enabled&&j.triage;const r=structuredClone(scriptRun);if(!j.script_followup)r.triage=null;data.runs=[...data.runs,r]}
      if(receipt.failedOnce){
        data.jobs.push(structuredClone(failingJob));data.runs.unshift(...structuredClone(failedRuns))
        const owner=data.profiles.find(x=>x.profile==='later');owner.jobs+=1;owner.runs+=failedRuns.length
        if(!receipt.legacyFailure)data.features.push('cron_failure_review_v1','cron_oneshot_retry_v1')
        data.triage.follow_up+=Number(!failingJob.enabled&&!!failedRuns[0].triage)
      }
      const triageRun=r=>r.triage?.verdict==='follow_up'&&!r.handled&&!(r.triage.source==='rule'&&['failed','unknown'].includes(r.state)&&
        data.jobs.some(j=>j.profile===r.profile&&j.id===r.job&&j.enabled&&!['completed','paused','disabled'].includes(j.state)))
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
      const failure=failureByCase(p.case_id)
      if(failure){
        const [c,session]=failure
        if(p.session!==session||p.stored!==session||!['preparing','bound'].includes(c.state))throw Error('wrong failure bind')
        Object.assign(c,{session,stored:session,state:'bound'})
        return {...ok,case:structuredClone(c)}
      }
      if(p.case_id!==caseId||p.session!==sid||p.stored!==sid||review.state!=='preparing')throw Error('wrong review bind')
      Object.assign(review,{session:sid,stored:sid,state:'submitting'})
      return {...ok,case:structuredClone(review),brief:'synthetic review brief'}
    }
    if(p.op==='review_record'){
      const failure=failureByCase(p.case_id)
      if(failure){
        const [c,session,admission]=failure
        if(p.session!==session||![admission,null].includes(p.admission))throw Error('wrong failure receipt')
        Object.assign(c,{state:p.admission?'submitted':'unknown',admission:p.admission})
        return {...ok,case:structuredClone(c)}
      }
      if(p.case_id!==caseId||p.session!==sid||p.admission!==admission)throw Error('wrong receipt')
      Object.assign(review,{admission,state:'submitted',proposals:[{id:'p1',ref:1,profile:'worker',job:'samejob',before:'활성',after:'일시정지',action:'propose_pause',status:'pending'}]})
      return {...ok,case:structuredClone(review)}
    }
    if(p.op==='review_list')return {...ok,cases:[structuredClone(review)]}
    if(p.op==='failure_review_launch'){
      const c=failureSessions.find(([item])=>item.refs[0].run===p.run)?.[0]
      if(!c||p.owner_profile!=='later'||p.job!==failingJob.id)throw Error('wrong failure review target')
      if(c===failureCase&&c.state==='unknown'&&receipt.admittedFailure&&receipt.exposeFailureReceipt)Object.assign(c,{state:'submitted',admission:failureAdmission})
      return {...ok,case:structuredClone(c)}
    }
    if(p.op==='failure_review_brief'){
      const [c,session]=failureByCase(p.case_id)||[]
      if(!c||p.session!==session||c.state!=='bound'||!(/^[a-f0-9]{32}$/).test(p.attempt))throw Error('wrong failure brief')
      if(!rpc.some(x=>x.method==='session.title'&&x.p.session_id===session))throw Error('stale failure brief')
      c.state='submitting';receipt.failureAttempt=p.attempt
      if(c===failureCase&&receipt.holdFailureBrief)await new Promise(resolve=>{receipt.releaseFailureBrief=resolve})
      return {...ok,case:structuredClone(c),brief:failureBrief}
    }
    if(p.op==='failure_review_abandon'){
      if(p.case_id!==failureCase.id||p.session!==failureSid||p.attempt!==receipt.failureAttempt||failureCase.state!=='submitting')throw Error('wrong failure abandon')
      failureCase.state='bound';receipt.abandonedFailure=true
      return {...ok,case:structuredClone(failureCase)}
    }
    if(p.op==='retry_once'){
      if(p.owner_profile!=='later'||p.job!==failingJob.id||p.run!==failedRuns[0].id||p.revision!==(receipt.retryRevision||'1'.repeat(64))||failingJob.enabled)throw Error('wrong retry scope')
      Object.assign(failingJob,{enabled:true,state:'scheduled',next:1780000020,retry_pending:true})
      return {...ok,profile:p.owner_profile,job:p.job,queued:true}
    }
    if(p.op==='review_apply'){
      if(p.case_id!==caseId||p.proposal_id!=='p1'||review.proposals[0].status!=='pending')throw Error('wrong approve')
      review.proposals[0].status='applied'
      return {...ok,case:structuredClone(review)}
    }
    if(p.op==='triage'){snapshot.triage.enabled=p.enabled;return {...ok,enabled:p.enabled}}
    if(p.op==='triage_job'){if(p.owner_profile!=='default'&&p.owner_profile!=='worker')throw Error('bad triage job');const job=snapshot.jobs.find(j=>j.profile===p.owner_profile&&j.id===p.job);if(job)job.triage=p.enabled;return {...ok,enabled:p.enabled}}
    if(p.op==='triage_run'){const n=receipt.triagePending||0;receipt.triagePending=0;return {...ok,classified:n,pending:0,ai:n}}
    if(p.op==='handled'){
      if(p.owner_profile!=='worker'||p.run!=='worker-run')throw Error('bad handled target')
      const run=snapshot.runs.find(r=>r.profile===p.owner_profile&&r.id===p.run)
      run.handled=p.handled
      if(p.handled&&receipt.followupResolved){run.resolution='resolved';run.resolved_at=1780000030}
      snapshot.triage.handled=p.handled?1:0
      snapshot.triage.follow_up=p.handled?0:1
      snapshot.triage.changed=(snapshot.triage.changed||0)+1
      return {...ok,handled:p.handled}
    }
    if(p.op==='issue_ack'){
      const key='1'.repeat(64)
      if(p.owner_profile!=='worker'||p.job!=='samejob'||!Array.isArray(p.keys)||!p.keys.length||p.keys.some(k=>k!==key))throw Error('bad issue ack')
      receipt.issueAcked=receipt.issueAcked||{}
      for(const k of p.keys){if(p.acked)receipt.issueAcked[k]=1780000000;else delete receipt.issueAcked[k]}
      if(p.acked) receipt.issueNote=p.note||null
      else delete receipt.issueNote
      return {...ok,acked:p.acked?p.keys:[],job:p.job,at:1780000000}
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
      if(p.owner_profile==='later'&&p.job===failingJob.id){
        const runs=structuredClone(failedRuns), selected_run=runs.find(r=>r.id===p.run)||null
        if(receipt.legacyFailure&&selected_run)delete selected_run.failure_category
        return {...ok,runs,selected_run,job:structuredClone(failingJob),run_total:runs.length,reports:[],report_total:0,
          retry_once:!receipt.legacyFailure&&!failingJob.enabled&&p.run===failedRuns[0].id?{run:p.run,revision:receipt.retryRevision||'1'.repeat(64)}:null}
      }
      const runs=p.owner_profile==='worker'?structuredClone(receipt.omitOlderSelectedRun?workerHistory.filter(r=>r.id!=='worker-run'):workerHistory):p.owner_profile==='default'&&p.job==='scriptjob'?[structuredClone(scriptRun)]:[]
      if(p.job==='scriptjob'&&(!snapshot.triage.enabled||!snapshot.jobs.find(j=>j.id==='scriptjob').triage))runs.forEach(r=>r.triage=null)
      runs.forEach(r=>{const live=snapshot.runs.find(x=>x.profile===p.owner_profile&&x.id===r.id);if(live)r.handled=!!live.handled})
      const reports=p.owner_profile==='worker'?structuredClone(reportFiles):[]
      const beyond=p.owner_profile==='worker'&&receipt.omitOlderSelectedRun
      const selected_run=beyond&&p.run==='worker-run'?{...workerHistory.find(r=>r.id===p.run),profile:'worker',job:'samejob',report_file:oldFiles[0].file,handled:!!snapshot.runs.find(x=>x.profile==='worker'&&x.id==='worker-run')?.handled}:null
      const tail=reports[reports.length-1]
      const detail={...ok,run_total:beyond?101:runs.length,report_total:reports.length+(beyond?2:0),reports,reports_after:beyond?[tail.at,tail.file]:null,runs,selected_run,job:snapshot.jobs.find(j=>j.profile===p.owner_profile&&j.id===p.job),followup_case:p.run==='worker-run'?{id:followupCase,state:'submitted',profile:'worker',run:'worker-run',job:'samejob',verdict:'follow_up',session:followupSid,stored:followupSid,admission:followupAdmission,created:1780000020,resolution:receipt.followupResolved?'resolved':null,resolved_at:receipt.followupResolved?1780000030:null}:null,definition:{name:'주간 리포트 및 사이트 상태 점검',schedule:'0 9 * * *',prompt:p.owner_profile==='worker'?receipt.prompt:'',no_agent:p.owner_profile==='default',deliver:'origin',provider:'preserved'},revision:'abc',delete_revision:receipt.deleteRevision}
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
