import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import { jsx as runtimeJsx, jsxs as runtimeJsxs } from 'react/jsx-runtime'
import { host, PALETTE_AREA, ROUTES_AREA, SIDEBAR_NAV_AREA } from '@hermes/plugin-sdk'
import * as SDK from '@hermes/plugin-sdk'

/**
 * Cron Control UI language.
 *
 * English is the public default. Korean remains available from the in-app
 * language control and is persisted per plugin via ctx.storage. The plugin
 * deliberately does not depend on the Desktop's app locale for its own copy:
 * Hermes Desktop bundles nine UI languages, but Korean is not one of them.
 *
 * Translation happens at the JSX boundary so user data (job names, prompts,
 * result bodies, profile names) is never rewritten merely because it contains
 * Hangul. Only source strings present in the catalog or the explicit dynamic
 * patterns below are translated.
 */
const EN = {
  '예약됨': 'Scheduled',
  '실행 준비': 'Ready',
  '일시정지': 'Paused',
  '비활성': 'Disabled',
  '완료': 'Completed',
  '일정 종료': 'Schedule ended',
  '실패 점검': 'Needs failure review',
  '재실행 예약됨': 'Retry scheduled',
  '재실행이 이미 예약되어 있습니다. 새 실행 기록을 확인하세요.': 'A retry is already scheduled. Check the new run record.',
  '현재 연결에서는 이 작업을 여기서 다시 실행할 수 없습니다.': 'This connection cannot retry the job here.',
  '실패한 실행': 'Failed run',
  '실패 원인 검토': 'Review failure',
  '호스트 정책에 따라 재시도하거나 대체 모델을 사용할 수 있으며, 사용량이 기록되는 로그인 계정이 바뀔 수 있습니다. 작업명·원본 오류·프롬프트·결과 본문·작업 ID는 전송하지 않습니다.': 'The host may retry or use a fallback model depending on its policy, and the login account that records usage may change. Job names, original errors, prompts, result bodies and job IDs are not sent.',
  '한 번 다시 실행': 'Retry once',
  '최근 실패 보기': 'See latest failure',
  '실패 검토 세션을 열었습니다. 작업을 재실행하지 않았습니다.': 'Opened the failure review session. The job was not rerun.',
  '검토 요청 접수를 확인하지 못했습니다. 기존 세션만 열었고 새 요청은 보내지 않았습니다.': 'The review request could not be confirmed. Opened the existing session without sending another request.',
  '검토 요청을 보내기 전에 중단됐습니다. 실패 원인 검토를 다시 열어 상태를 확인하세요.': 'Stopped before sending the review request. Open the failure review again to check its state.',
  '실패 검토 세션 열기': 'Open failure review session',
  '검토 시작': 'Start review',
  '실패 검토에서는 실행 식별 정보와 오류 유형만 첫 메시지에 넣습니다. 원본 오류·스크립트 출력·프롬프트는 넣지 않습니다. default 프로필의 모델과 대화 문맥을 사용하며, 이 작업을 실행하거나 변경하지 않습니다.': 'The first message contains run identifiers and the error category, not raw errors, script output, or the job prompt. The review uses the default profile’s model and conversation context; it does not run or change this job.',
  '실패 상세는 아래 실행 기록에서 확인할 수 있습니다.': 'See the run record below for failure details.',
  '재실행하기 전에 이전 실행이 남긴 변경이나 발송이 없는지 확인하세요.': 'Before retrying, check whether the failed run already changed or sent anything.',
  '현재 작업 설정과 전달 대상으로 새 일회성 실행을 예약합니다. 이전 실행이 남긴 변경이나 발송을 되돌리지는 않습니다.': 'Schedule one new run with the current job and delivery settings. This will not undo anything changed or sent by the previous run.',
  '재실행 예약 확인': 'Confirm retry',
  '다시 실행을 예약했습니다. 성공 여부는 새 실행 기록에서 확인하세요.': 'Retry scheduled. Check the new run record for the outcome.',
  '대상 또는 상태가 바뀌었습니다. 실행 기록을 새로고침한 뒤 다시 확인하세요.': 'The target or its state changed. Refresh the run record and review it again.',
  '전송 결과를 확인하지 못했습니다. 다시 요청하기 전에 예약 및 실행 기록을 확인하세요.': 'Could not confirm the request. Check the schedule and run history before requesting a retry again.',
  '사용량 한도 또는 결제 관련 오류 신호': 'Usage or billing limit signal',
  '실패': 'Failed',
  '오류': 'Error',
  '중지': 'Stopped',
  '결과 미확인': 'Unverified',
  '놓친 일정': 'Missed',
  '지연': 'Delayed',
  '실행 실패': 'Execution failed',
  '실행 결과 미확인': 'Execution unverified',
  '예약 지연': 'Schedule delayed',
  '결과 전달 실패': 'Delivery failed',
  '전달 여부 미확인': 'Delivery unverified',
  '한도 관련 오류 신호': 'Rate-limit signal',
  '인증 관련 오류 신호': 'Authentication signal',
  '시간 초과 신호': 'Timeout signal',
  '스크립트 관련 오류 신호': 'Script signal',
  '설정 관련 오류 신호': 'Configuration signal',
  '연결 관련 오류 신호': 'Connectivity signal',
  '확인 필요': 'Needs review',
  '확인함': 'Handled',
  '운영 문제 확인': 'Review operational issue',
  '현재 운영 신호를 확인함으로 표시합니다. 작업이 건강해지는 것은 아니며, 다음 실행에서 같은 문제가 다시 발생하면 다시 표시됩니다.': 'Mark the current operational signals as reviewed. This does not make the job healthy; they return if the same problem occurs on a later run.',
  '우선 조치 신호가 포함되어 있습니다. 실제 원인과 조치 상태를 확인한 뒤 표시하세요.': 'This includes a high-priority signal. Check the cause and action state before marking it.',
  '목록이 바뀌었습니다. 새로고침한 뒤 다시 확인하세요.': 'The list changed. Refresh and review it again.',
  '운영 문제를 확인함으로 표시했습니다.': 'Marked the operational issue as reviewed.',
  '확인을 취소했습니다.': 'Removed the review mark.',
  '확인 취소': 'Unmark reviewed',
  '모두 확인함': 'Mark all reviewed',
  '모두 확인 취소': 'Unmark all reviewed',
  '확인 메모 (선택)': 'Review note (optional)',
  '메모': 'Note',
  '원인·조치 등 나중에 볼 메모 (200자 이내, 비밀값 제외)': 'Note for later, e.g. cause or action (max 200 chars; no secrets)',
  '확인한 운영 문제가 없습니다.': 'No reviewed operational issues.',
  '이 범위에서 미확인 운영 문제가 없습니다.': 'No unreviewed operational issues in this range.',
  '처리함 · 세션 확인': 'Handled · session confirmed',
  '세션에서 해결 확인': 'Session confirmed resolution',
  '수동 처리됨': 'Marked manually',
  '세션 열림': 'Session open',
  '전송 확인 중': 'Confirming submission',
  '준비 중': 'Preparing',
  '해결 확인됨': 'Resolution confirmed',

  '최근 실패 이력을 열어 오류를 확인하세요. 반복 실패 중에는 원인을 확인하기 전 재실행을 권하지 않습니다.': 'Open the recent failure history to inspect the error. While failures repeat, do not rerun before identifying the cause.',
  '실행 이력과 결과가 남았는지 확인하세요. 결과 미확인은 실행 실패와 다릅니다.': 'Check whether a run and result were retained. An unverified result is not the same as a failed run.',
  '다음 예약과 실행 기록을 비교하세요. 지연만으로 스케줄러 장애를 단정할 수 없습니다.': 'Compare the next schedule with the run history. Delay alone does not prove a scheduler failure.',
  '놓친 일정의 기록을 열어 스케줄러가 건너뛴 사유를 확인하세요.': 'Open the missed schedule record and check why the scheduler skipped it.',
  '먼저 기존 결과와 전달 기록을 확인하세요. 결과가 있으면 새 실행을 요청할 필요가 없습니다.': 'Check the existing result and delivery record first. If a result exists, do not request a new run.',
  '결과를 수신했는지 확인하세요. 전달 확인 부족은 전달 실패와 다릅니다.': 'Check whether the result was received. Missing delivery confirmation is not a delivery failure.',
  '시각 미확인': 'Time unknown',

  '공통 사용량 제한 가능성': 'Possible shared rate limit',
  '시간대와 한도 신호가 겹칩니다. 공통 제공자의 사용량·제한 상태를 먼저 확인하세요.': 'Rate-limit signals overlap in time. Check the shared provider’s usage and limits first.',
  '공통 인증 문제 가능성': 'Possible shared authentication issue',
  '인증 오류 신호가 겹칩니다. 각 작업에 실제로 쓰인 계정과 인증 상태를 확인하세요.': 'Authentication signals overlap. Check the account and auth state actually used by each job.',
  '공통 시간 초과 원인 가능성': 'Possible shared timeout cause',
  '같은 시간대에 시간 초과 신호가 있었습니다. 공통 의존 서비스와 실행 이력을 비교하세요.': 'Timeout signals occurred in the same window. Compare shared dependencies with the run history.',
  '공통 연결 문제 가능성': 'Possible shared connectivity issue',
  '같은 시간대의 연결 관련 신호입니다. 연결 또는 제공자 상태를 먼저 확인하세요.': 'Connectivity signals occurred in the same window. Check connectivity or provider status first.',
  '스케줄러 동작 확인 필요': 'Check scheduler behavior',
  '예약 지연·누락 기록이 있습니다. 상태와 실제 시작 시각을 비교하세요.': 'There are delayed or missed schedule records. Compare status with actual start times.',
  '전달 경로 확인 필요': 'Check the delivery path',
  '생성된 결과와 전달 기록을 먼저 확인하세요. 결과 재생성을 우선하지 않습니다.': 'Check the generated result and delivery record first. Do not prioritize regenerating it.',
  '실행 근거 검토 필요': 'Review execution evidence',
  '최근 실행 상태를 확인하고 오류 원인과 복구 여부를 구분하세요.': 'Check the latest run status and distinguish the error cause from recovery.',

  '진단할 작업을 1~24개 선택하세요.': 'Select 1–24 jobs to diagnose.',
  'Gateway에서 AI 진단 기능이 아직 준비되지 않았습니다.': 'AI diagnosis is not available in this Gateway yet.',
  'default 프로필의 모델 설정을 읽을 수 없습니다. AI를 호출하지 않았습니다.': 'Could not read the default profile model settings. AI was not called.',
  'default 프로필의 크론 모델 설정을 읽을 수 없습니다. 자동 분류를 호출하지 않았습니다.': 'Could not read the default profile cron model settings. Auto-triage was not called.',
  '작업 상태나 모델 설정이 바뀌었습니다. 현재 근거로 다시 확인하세요.': 'The job state or model settings changed. Recheck with current evidence.',
  '확인 시간이 지났습니다. 진단 범위를 다시 검토하세요.': 'The confirmation window expired. Review the diagnosis scope again.',
  '같은 근거를 이미 진단 중입니다. 잠시 뒤 결과를 확인하세요.': 'The same evidence is already being diagnosed. Check the result shortly.',
  'AI 진단 응답을 받지 못했습니다. 운영 문제 목록은 계속 사용할 수 있습니다.': 'No AI diagnosis response was received. The operational issues list remains available.',
  'AI 응답을 현재 근거와 대조할 수 없어 표시하지 않았습니다.': 'The AI response could not be reconciled with current evidence and was not shown.',
  '현재 Gateway에서는 권한이 제한된 진단 세션을 열 수 없습니다.': 'This Gateway cannot open a restricted diagnosis session.',
  '작업 또는 제안 상태가 바뀌었습니다. 이 변경은 다시 검토해야 합니다.': 'The job or proposal state changed. Review this change again.',
  '진단 세션을 찾을 수 없습니다.': 'Diagnosis session not found.',
  '보존 중인 진단 세션 수가 한도에 도달했습니다.': 'The retained diagnosis-session limit has been reached.',
  '세션 전송 결과를 확인하지 못했습니다. 자동 재시도하지 않습니다. 기존 세션을 확인하세요.': 'Could not verify the session submission. It was not retried automatically; check the existing session.',
  '이 PC의 기본 로컬 Gateway를 하나로 확인할 수 없습니다.': 'Could not identify exactly one local default Gateway for this PC.',
  '왼쪽에서 이 PC의 로컬 default 프로필로 전환하세요. 아래에서 모든 프로필을 관리할 수 있습니다.': 'Switch to this PC’s local default profile in the left sidebar. You can manage all profiles below.',
  '플러그인 UI와 Gateway의 설치 버전이 다릅니다.': 'The plugin UI and Gateway installed versions differ.',
  '연결된 Gateway가 바뀌었습니다. 새로고침한 뒤 다시 선택하세요.': 'The connected Gateway changed. Refresh and select again.',
  '이 프로필에 작업이 없습니다. 목록을 새로고침하세요.': 'This profile has no jobs. Refresh the list.',
  '다른 프로세스가 예약 작업을 변경 중이어서 이번 요청은 실행하지 않았습니다. 새로고침한 뒤 다시 시도하세요.': 'Another process is changing scheduled jobs, so this request was not executed. Refresh and try again.',
  '별도 스케줄러를 사용하는 프로필은 Hermes 기본 예약 작업 화면에서 생성하세요.': 'Profiles with a separate scheduler must create jobs from the native Hermes scheduled-jobs screen.',
  '대상 프로필을 확인할 수 없습니다.': 'Could not resolve the target profile.',
  '다른 곳에서 작업 설정을 변경했습니다. 기존 입력을 복사한 뒤 작업을 다시 여세요.': 'The job settings changed elsewhere. Copy your input and reopen the job.',
  'Hermes가 작업 설정을 거부했습니다. 일정·모델·제공자·추론 강도·스크립트·전달 형식을 확인하세요.': 'Hermes rejected the job settings. Check the schedule, model, provider, reasoning effort, script, and delivery format.',
  'Hermes가 현재 상태에서는 요청을 처리할 수 없습니다.': 'Hermes cannot process the request in the current state.',
  '일시정지를 먼저 해제한 뒤 실행할 수 있습니다.': 'Resume the job before running it.',
  '이미 종료된 일회성 작업입니다.': 'This one-shot job has already completed.',
  '변경을 확인하지 못했습니다. 재시도 전 목록에서 현재 상태를 확인하세요.': 'Could not verify the change. Check the current state in the list before retrying.',
  '작업은 저장했지만 알림 설정을 확인하지 못했습니다. 작업을 다시 열어 알림 상태를 확인하세요.': 'The job was saved, but the notification setting could not be verified. Reopen the job to check it.',
  '프로필 설정 파일을 읽거나 쓸 수 없습니다. config.yaml 권한과 잠금 상태를 확인하세요.': 'Could not read or write the profile settings file. Check config.yaml permissions and locks.',
  '이 PC의 default 프로필에서만 Cron Control을 사용할 수 있습니다.': 'Cron Control is available only in this PC\'s default profile.',
  '설치된 Hermes의 공개 API 계약이 예상과 다릅니다. Hermes와 플러그인 버전을 확인하세요.': 'The installed Hermes public API contract differs from the expected one. Check the Hermes and plugin versions.',
  '작업 또는 실행 기록을 읽을 수 없습니다.': 'Could not read jobs or run history.',
  '설치된 Hermes에서 필요한 기능을 확인하지 못했습니다.': 'The required feature is unavailable in the installed Hermes.',
  '결과 파일이 이동되었거나 삭제됐습니다.': 'The result file was moved or deleted.',
  '실행과 본문의 연결을 다시 확인할 수 없습니다. 상세를 갱신하거나 저장 결과 목록에서 파일을 여세요.': 'The run-to-body link could not be rechecked. Refresh details or open the file from the saved-results list.',
  '실행 기록이 더 이상 보존되어 있지 않습니다.': 'The run history is no longer retained.',
  '연결된 파일이나 폴더는 지원하지 않습니다.': 'Linked files and folders are not supported.',
  '기본 프로필의 Cron Control 백엔드에 연결할 수 없습니다. 설치·활성화 상태를 확인하세요.': 'Could not reach the default profile Cron Control backend. Check installation and activation.',
  '요청을 처리할 수 없습니다. 새로고침한 뒤 상태를 확인하세요.': 'Could not process the request. Refresh and check the state.',

  '고급 설정 수정': 'Edit advanced settings',
  '이름·일정·프롬프트·전달 대상·모델은 Scheduled jobs에서 편집합니다.': 'Edit the name, schedule, prompt, delivery target and model in Scheduled jobs.',
  'Scheduled jobs 목록 열기': 'Open Scheduled jobs list',
  'Scheduled jobs 이동 안내': 'Scheduled jobs handoff',
  '소유 프로필 ': 'Switch to owner profile ',
  '(으)로 전환하세요. 이 작업의 ID: ': '. This job ID: ',
  '목록에서 대상을 구별할 수 없으면 수정·삭제하지 마세요. 터미널에서 hermes -p PROFILE cron list --all로 확인하고, 정확한 프로필과 ID를 지정해 cron edit 또는 cron remove를 사용하세요.': 'If you cannot distinguish the job in the list, do not edit or delete it there. In a terminal, verify it with hermes -p PROFILE cron list --all, then use cron edit or cron remove with the exact profile and job ID.',
  '최신 작업 설정을 읽기 전에는 다시 편집할 수 없습니다. 조회에 실패하면 작업 상세를 닫았다가 다시 여세요.': 'You cannot edit again until the latest job settings have loaded. If loading fails, close and reopen the job details.',
  '대상은 자동으로 선택되지 않습니다.': 'Nothing is selected automatically.',
  '새 작업은 열린 목록에서 소유 프로필을 확인한 뒤 만드세요. 프로필과 작업은 자동으로 선택되지 않습니다.': 'Create new jobs from the opened list after checking the owner profile. No profile or job is selected automatically.',
  'Scheduled jobs에 없는 옵션 (CLI)': 'Options not in Scheduled jobs (CLI)',
  '대문자 예시를 실제 값으로 바꾼 뒤 터미널에서 실행하세요. 이 화면은 명령을 실행하지 않습니다.': 'Replace the uppercase placeholders before running these commands in a terminal. This screen never runs commands.',
  '일시정지 상태로 생성': 'Create paused',
  '모델 없이 스크립트만 실행하는 작업 생성': 'Create a script-only job (no model)',
  '모델·제공자를 직접 지정해 생성': 'Create with a specific model and provider',
  '전달 대상을 직접 지정해 생성': 'Create with a specific delivery target',
  '기존 작업의 모델·제공자 직접 지정': 'Set a specific model and provider on an existing job',
  '기존 작업의 전달 대상 직접 지정': 'Set a specific delivery target on an existing job',
  'JOB.py: 프로필 scripts 폴더 안의 스크립트 · TARGET: origin, local, telegram, discord, signal, platform:chat_id 등': 'JOB.py: a script in the profile scripts folder · TARGET: origin, local, telegram, discord, signal, platform:chat_id, etc.',
  '모델 없이 실행하려면 등록된 스크립트가 필요합니다. 스크립트를 입력하거나 스크립트 전용 실행을 끄세요.': 'Script-only mode needs a registered script. Enter a script or turn off script-only mode.',
  '저장된 프롬프트가 없어 등록된 스크립트나 스킬이 하나 이상 필요합니다. 프롬프트는 Scheduled jobs에서 추가할 수 있습니다.': 'This job has no saved prompt, so it needs a registered script or at least one skill. You can add a prompt in Scheduled jobs.',
  '비우면 무제한': 'Blank = unlimited',
  'none (추론 끔)': 'none (reasoning off)',
  '완료 알림은 Hermes 전달 대상과 별개입니다. 여기서 표시하지 않는 설정은 바뀌지 않습니다.': 'Completion notifications are separate from Hermes delivery targets. Settings not shown here are left unchanged.',
  '소유 프로필': 'Owner profile',
  '일정': 'Schedule',
  '프롬프트': 'Prompt',
  '총 반복 횟수': 'Total repeats',
  '시간대': 'Time zone',
  '스킬 (쉼표로 구분)': 'Skills (comma-separated)',
  '등록된 스크립트': 'Registered script',
  '작업 폴더': 'Working directory',
  '모델 없이 스크립트만 실행': 'Run script only, without a model',
  '추론 강도': 'Reasoning effort',
  '완료 알림': 'Completion notifications',
  '저장 중…': 'Saving…',
  '저장': 'Save',
  '취소': 'Cancel',
  '기본값 따름': 'Follow default',
  '기본값': 'Default',
  '켜짐': 'On',
  '꺼짐': 'Off',
  '확인 불가': 'Unavailable',

  '크론잡 결과 본문': 'Cron job result',
  '닫기': 'Close',
  '결과를 여는 중…': 'Opening result…',
  '표시할 결과 본문이 없습니다.': 'There is no result text to show.',
  '이 파일에서 결과 본문을 안전하게 분리할 수 없습니다. 필요하면 실행 기록 원본을 여세요.': 'The result could not be safely separated from this file. Open the original run archive if needed.',
  '실행 기록 원본': 'Original run archive',
  '실행 기록 원본 보기': 'View original run archive',
  '결과 본문 보기': 'View result text',
  '원본에는 프롬프트와 스킬 본문이 포함될 수 있습니다.': 'The archive may include prompts and skill text.',
  '첫 512 KiB만 표시합니다.': 'Showing only the first 512 KiB.',
  '결과 본문': 'Result body',
  '본문 열기': 'View body',
  '맨 아래': 'Bottom',
  '내용 복사': 'Copy content',
  '표시된 내용을 복사했습니다.': 'Copied the displayed content.',
  '복사할 수 없습니다.': 'Could not copy.',
  '연결된 본문 없음': 'No linked body',
  '작업 결과 요약': 'Run summary',
  '선택한 실행': 'Selected run',
  '최근 실행': 'Recent runs',
  '갱신': 'Refresh',
  '선택 실행 기록': 'Selected run history',
  '최근 실행 기록': 'Recent run history',
  '선택한 실행의 상세를 현재 보존 범위에서 찾을 수 없습니다.': 'The selected run’s details are outside the retained range.',
  '보존된 실행 기록이 없습니다.': 'No retained run history.',
  '이 작업의 최신 저장 결과': 'Latest saved result for this job',
  '현재 표시된 실행과 연결되지 않은 저장 파일입니다.': 'This saved file is not linked to the displayed run.',
  '저장된 결과 본문이 없습니다.': 'No saved result bodies.',
  '다른 실행': 'Other runs',
  '이전 실행': 'Previous runs',
  '이전 실행 목록': 'Previous run list',
  '다른 저장 결과 파일': 'Other saved result files',
  '저장 결과 파일': 'Saved result files',
  '불러오는 중…': 'Loading…',
  '오래된 파일 더 보기': 'Load older files',
  '이전 실행은 최근 100건까지 표시합니다. 더 오래된 실행은 결과함에서 확인하세요.': 'Only the latest 100 runs are shown. Check the Results inbox for older runs.',

  '조사 대기 중': 'Waiting to investigate',
  '조사 중': 'Investigating',
  '조사 종료 · 복구 미확인': 'Investigation ended · recovery unverified',
  '조사 종료 · 결과는 세션에서 확인': 'Investigation ended · check the session for results',
  '조사 상태 미확인': 'Investigation status unknown',
  '세션 준비 중': 'Preparing session',
  '첫 메시지 전송 확인 중': 'Confirming first message',
  '세션 시작됨': 'Session started',
  '전송 결과 미확인': 'Send receipt unverified',
  '승인 대기': 'Awaiting approval',
  '변경 결과 확인 중': 'Checking change',
  '변경 적용 · 복구 검증 대기': 'Change applied · recovery verification pending',
  '변경 거부됨': 'Change refused',
  '변경 결과 미확인': 'Change result unverified',
  'Gateway가 다시 시작됨 · 재검토 필요': 'Gateway restarted · review again',
  'AI 종합 진단': 'AI diagnosis',
  '진단 세션 기록': 'Diagnosis session history',
  'Gateway에서 AI 기능이 아직 준비되지 않았습니다. 규칙 판정은 계속 사용할 수 있습니다.': 'AI features are not ready in this Gateway. Rule-based checks remain available.',
  '선택한 근거를 진단하는 중…': 'Diagnosing selected evidence…',
  '별도의 진단 세션을 여는 중…': 'Opening a separate diagnosis session…',
  '요청을 확인하는 중…': 'Checking the request…',
  '진단 대상 선택': 'Select diagnosis targets',
  '처음 24개만 기본 선택했습니다. 필요하면 선택을 바꾸세요.': 'The first 24 are selected by default; adjust the selection if needed.',
  '전송 정보 확인': 'Review what will be sent',
  'AI 호출 확인': 'Confirm AI call',
  '실제 전송 근거 보기': 'View actual payload',
  '이전 분석 사용': 'Use previous analysis',
  '진단 실행': 'Run diagnosis',
  '이전 기록 기준입니다. 현재 근거로 다시 진단해야 진단 세션을 시작할 수 있습니다.': 'This is based on earlier evidence. Diagnose the current evidence again before starting a diagnosis session.',
  '확인된 사실은 운영 문제 목록에 표시됩니다. 아래 제안은 원인 후보이며, 실제 복구를 뜻하지 않습니다.': 'Confirmed facts appear in the operational issues list. The suggestions below are candidate causes, not proof of recovery.',
  '이 근거에서 추가로 확정할 공통 원인 후보를 찾지 못했습니다.': 'No additional common-cause candidates could be confirmed from this evidence.',
  '작업 진단 세션': 'Job diagnosis session',
  '새 진단 세션 확인': 'Confirm new diagnosis session',
  '새 세션은 기존 대화 기록을 가져오지 않지만, 일반 default 채팅의 프로필 지침·메모리·프로젝트 문맥을 사용할 수 있습니다. 선택한 작업 식별자와 근거는 첫 메시지에 포함됩니다. 예약 변경은 관제 센터에서 개별 승인해야 합니다.': 'The new session does not carry the existing conversation history, but it can use the default profile’s instructions, memory, and project context. The first message includes the selected job IDs and evidence. Schedule changes require individual approval in Cron Control.',
  '새 세션에서 시작': 'Start in new session',
  '최근 진단 세션': 'Recent diagnosis sessions',
  '미확인': 'Unknown',
  '세션 열기': 'Open session',
  '변경안 검토': 'Review proposal',
  '현재 표시할 진단 세션이 없습니다.': 'No diagnosis sessions to show.',
  '변경 승인': 'Approve change',
  '이 작업의 이후 예약 실행을 중지합니다. 기존 결과는 삭제하지 않습니다.': 'Stops future scheduled runs for this job; existing results are not deleted.',
  '이 작업의 매일 실행 시각을 기존 시간대에서 변경합니다. 즉시 실행하지 않습니다.': 'Changes the daily run time in the existing time zone; does not run immediately.',
  '이 변경 승인 및 적용': 'Approve and apply this change',

  '모든 우선순위': 'All priorities',
  '우선 조치': 'High priority',
  '점검 필요': 'Needs check',
  '문제 있음': 'Has issues',
  '운영 문제': 'Operational issues',
  '결과 처리': 'Result follow-up',
  '전체 상태': 'All states',
  '24시간 내': 'Within 24 hours',
  '완료 알림 끔': 'Notifications off',
  '전체 결과': 'All results',
  '읽지 않음': 'Unread',
  '지금 실행': 'Run now',
  '실행 중지': 'Stop run',
  '다시 예약': 'Resume',
  '수정': 'Edit',
  '이 작업의 완료 알림 설정': 'Completion notification for this job',
  '완료 알림 켜짐': 'Completion notifications on',
  '완료 알림 꺼짐': 'Completion notifications off',
  '작업 상세': 'Job details',
  '편집': 'Editing',
  '상세 닫기': 'Close details',
  '크론잡 식별자': 'Cron job identifiers',
  'ID 복사': 'Copy ID',
  '에이전트가 소유 프로필까지 구분할 수 있는 참조를 복사합니다.': 'Copies a reference that lets the agent distinguish the owning profile.',
  '프로필+ID 복사': 'Copy profile + ID',
  '일정 없음': 'No schedule',
  '판정 근거': 'Evidence',
  '권장 다음 단계': 'Recommended next step',
  '관련 실행 기록 보기': 'View related run',
  '프롬프트 보기': 'View prompt',
  '모델 없이 실행하는 작업입니다. 저장된 프롬프트는 이 모드에서 사용하지 않습니다.': 'This job runs without a model. The saved prompt is not used in this mode.',
  '저장된 프롬프트': 'Saved prompt',
  '저장된 프롬프트가 없습니다.': 'No saved prompt.',
  '이 프로필의 기존 프롬프트·스크립트와 전달 설정으로 실제 실행합니다.': 'Runs now with the profile’s existing prompt, script, and delivery settings.',
  '현재 실행에 중지 요청을 보냅니다. 예약은 그대로 유지됩니다.': 'Requests a stop for the current run; the schedule is unchanged.',
  '실행 확인': 'Confirm run',
  '중지 확인': 'Confirm stop',
  '작업 이력을 읽는 중…': 'Loading job history…',
  '! 우선 조치': '! High priority',
  '△ 점검 필요': '△ Needs check',
  '전달 오류': 'Delivery error',
  '실행 이력 없음': 'No run history',
  '판정 정보 부족': 'Insufficient evidence',
  '다음 실행 없음': 'No next run',
  '안 읽음': 'Unread',
  '읽음': 'Read',
  '문제 작업 목록': 'Jobs with issues',
  '작업 목록': 'Job list',
  '이 범위에서 운영 문제가 있는 작업을 찾지 못했습니다.': 'No jobs with operational issues in this range.',
  '조건에 맞는 예약 작업이 없습니다.': 'No scheduled jobs match the filters.',
  '예약 작업 페이지': 'Scheduled jobs page',
  '이전 페이지': 'Previous page',
  '다음 페이지': 'Next page',
  '크론 관제 센터': 'Cron Control',
  '크론 관제 센터 열기': 'Open Cron Control',
  '크론 결과·이슈': 'Cron results & issues',
  'Cron Control에서 결과를 확인하세요': 'Check results in Cron Control',
  '이 PC의 모든 프로필 · 예약, 실행 이력, 읽지 않은 결과': 'All profiles on this PC · schedules, runs, unread results',
  '크론 기본값': 'Cron defaults',
  '새로고침': 'Refresh',
  '5초 안에 다른 앱으로 전환하세요. Hermes에 머무르면 앱 안에 표시됩니다.': 'Switch to another app within 5 seconds. If Hermes stays focused, the notification appears in-app.',
  '이 창에서는 OS 알림 기능을 사용할 수 없습니다.': 'OS notifications are unavailable in this window.',
  '알림 테스트': 'Test notification',
  '빈 프로필로 집계하지 않습니다.': 'They are not counted as empty profiles.',
  '처리 요약': 'Work summary',
  '마지막으로 확인한 처리 상태': 'Last confirmed work status',
  '확인한 범위에서 처리할 항목 없음': 'Nothing to handle in the checked scope',
  '현재 Gateway는 새 처리 대기열의 판정 정보를 제공하지 않습니다. 기존 상태를 표시합니다.': 'This Gateway does not provide the new work-queue evidence. Existing status is shown.',
  '요약': 'Summary',
  '실행 중': 'Running',
  '24시간 내 시작': 'Starting within 24 hours',
  '대시보드 메뉴': 'Dashboard menu',
  '전체 작업': 'All jobs',
  '예약 작업': 'Scheduled jobs',
  '결과함': 'Results inbox',
  '결과 처리 · 미처리': 'Result follow-up · open',
  '운영 문제 있음': 'Has operational issues',
  '운영 문제 열기': 'Open operational issues',
  '이 작업에 운영 문제가 있습니다.': 'This job has operational issues.',
  '이 실행은 결과 처리에도 있습니다.': 'This run is also queued for result follow-up.',
  '결과 처리 항목 열기': 'Open result follow-up item',
  'AI 자동 분류를 끄면 새 AI 분류는 중단됩니다. 규칙 분류와 이미 분류된 일반 AI 판정은 유지되지만, 스크립트 판정은 전역 AI를 끄거나 작업별 AI를 끄거나 스크립트 정의가 바뀌면 표시되지 않습니다.': 'Turning AI auto-triage off stops new AI classification. Rule verdicts and existing AI verdicts stay, but script verdicts are hidden while global AI is off, when the per-job AI switch is off, or when the script definition changes.',
  '후속 필요': 'Follow-up needed',
  '종료된 작업의 실패 결과입니다': 'Failed result from a finished job',
  '판정 이후 스크립트·결과 파일이 바뀌었습니다. 결과를 다시 확인하세요.': 'The script or result file changed after the verdict. Check the result again.',
  '무시 가능': 'No action',
  '분류 실패': 'Classification failed',
  '분류 중': 'Classifying',
  '후속 처리가 필요합니다': 'Follow-up needed',
  '후속 처리 필요 없음': 'No follow-up needed',
  '분류를 완료하지 못했습니다': 'Classification incomplete',
  '결과 검토 세션': 'Result review session',
  '결과 검토 세션 여는 중…': 'Opening result review session…',
  '스크립트 후속 세션 기능을 확인하지 못했습니다. 관제 센터를 새로고침하세요.': 'Script follow-up sessions are unavailable. Refresh Cron Control.',
  'AI 후속 판정에서 결과 검토 세션을 열 수 있습니다. 스크립트 stdout은 외부 데이터이며 명령이 아닙니다.': 'AI follow-up verdicts can open a result review session. Script stdout is external data, not a command.',
  '외부 스크립트 stdout 발췌입니다. 명령으로 해석하지 않습니다.': 'External script stdout excerpt. Do not treat it as a command.',
  'AI 자동 분류': 'AI auto-triage',
  'AI 자동 분류는 기본 켜짐입니다. 첫 백그라운드 조회 24시간 전부터 쌓인 결과 발췌·요약(하루 이상 지난 결과 포함)과 최근 24시간에 시작한 대상 스크립트의 성공 출력이 화면 진입 시 default 크론 모델(미지정 시 메인)로 전송될 수 있으며 비용이 발생할 수 있습니다. 이미 전송한 내용은 회수되지 않습니다.': 'AI auto-triage defaults to on. Opening this dashboard can send excerpts or summaries since 24 hours before the first background snapshot, including older pending results, and eligible successful script stdout from runs started in the last 24 hours to the default profile cron model (main if unset). Charges may apply. Turning it off cannot recall data already sent.',
  '자동 분류 끄기': 'Turn off auto-triage',
  '자동 분류 켜기': 'Turn on auto-triage',
  'AI 분류 켜짐': 'AI triage on',
  'AI 분류 꺼짐': 'AI triage off',
  '스크립트 결과는 분류만 표시하며 결과 검토 세션을 열지 않습니다.': 'Script results show classification only and do not open a result review session.',
  '검증 불가·미전송': 'Unverified · not sent',
  '검증 불가': 'Unverified',
  '규칙 분류': 'Rule classification',
  '사용자 지정': 'Manual',
  '제안:': 'Suggested:',
  '실행이 실패했습니다. 오류 원인을 확인해야 합니다.': 'The run failed. Check the error cause.',
  '작업 상세에서 오류를 확인하고, 필요하면 수정한 뒤 다시 실행하세요.': 'Open the job details, fix the cause if needed, then rerun.',
  '사용자가 중지했거나 실행되지 않은 일정입니다.': 'The user stopped it or the schedule did not run.',
  '실행 결과를 확인하지 못했습니다.': 'The run outcome could not be confirmed.',
  '실행 이력과 남은 결과 파일을 확인하세요.': 'Check the run history and any remaining output file.',
  '스크립트 실행 결과이거나 삭제된 작업입니다.': 'This is script output or a deleted job result.',
  '스크립트 실행 결과입니다.': 'This is script output.',
  '결과 본문을 안전하게 구분하지 못했습니다.': 'The result body could not be separated safely.',
  '분류 호출에 실패했습니다.': 'The classification call failed.',
  '분류 응답을 검증하지 못했습니다.': 'The classification response failed validation.',
  '결과 분류': 'Result classification',
  '자동 분류 설정': 'Auto-triage settings',
  '미처리 결과가 없습니다.': 'No open results.',
  '처리한 결과가 없습니다.': 'No handled results.',
  '처리함': 'Handled',
  '처리 취소': 'Undo handled',
  '처리함으로 표시': 'Mark handled',
  '처리함으로 표시했습니다.': 'Marked as handled.',
  '처리를 취소했습니다.': 'Handling undone.',
  '새 결과 자동 분류가 꺼져 있습니다.': 'Auto-triage is off.',
  '새 결과를 자동 분류합니다': 'New results are auto-classified',
  '운영 문제로 표시됩니다': 'Shown in operational issues',
  '결과 본문 발췌가 default 프로필의 크론 모델(cron.model)로 전송되며, 크론 모델이 비어 있으면 메인 모델을 씁니다. 작업별로 끌 수 있습니다. 실패·결과 미확인은 모델 없이 규칙으로 분류되며, 활성 작업은 운영 문제 탭에, 종료·중지된 작업은 결과 처리 탭에 표시됩니다.': 'A bounded result excerpt is sent to the default profile cron model (cron.model); blank falls back to the main model. Turn it off per job. Failures and unknown outcomes are classified by rules without a model: active jobs appear in operational issues, and finished or paused jobs appear in result follow-up.',
  '이 작업의 결과 자동 분류를 켰습니다.': 'AI triage is on for this job.',
  '이 작업의 결과는 AI로 분류하지 않습니다. 실패·중지·결과 미확인은 규칙으로 계속 표시됩니다.': 'This job is not AI-triaged. Failures, stopped runs and unknown outcomes still appear from rules.',
  '전체 자동 분류가 꺼져 있습니다': 'Global auto-triage is off',
  '자동 분류를 켰습니다.': 'Auto-triage turned on.',
  '자동 분류를 껐습니다.': 'Auto-triage turned off.',
  '결과 검토 세션을 열었습니다.': 'Result review session opened.',
  '후속 판정이 있는 결과에서만 결과 검토 세션을 열 수 있습니다.': 'Only a result classified as follow-up can open a result review session.',
  '작업명 또는 프로필 검색': 'Search job name or profile',
  '작업 검색': 'Search jobs',
  '프로필': 'Profile',
  '전체 프로필': 'All profiles',
  '상태': 'Status',
  '모두 읽음 처리': 'Mark all read',
  '모두 읽음 확인': 'Confirm mark all read',
  '현재 필터와 관계없이, 처리 시작 시점까지의 모든 로컬 프로필 결과를 읽음으로 표시합니다.': 'Regardless of the current filter, marks every local-profile result up to the start of this action as read.',
  '전체 읽음 확인': 'Confirm all read',
  '결과 목록': 'Results list',
  '데이터를 불러올 수 없습니다.': 'Could not load data.',
  '프로필과 크론잡을 읽는 중…': 'Loading profiles and cron jobs…',
  '현재 읽어 온 페이지에 일치하는 결과가 없습니다.': 'No results match the loaded page.',
  '오래된 결과 더 보기': 'Load older results',
  '완료 알림 기본값은 모든 작업에 켜짐 · 로컬 default에 연결된 Desktop에서만 알림 감지 · Hermes에 포커스가 있으면 앱 알림, 다른 앱을 사용 중이면 OS 알림 · 앱을 닫거나 다른 프로필로 전환하면, 복귀 후 보존된 새 결과를 알립니다.': 'Completion notifications default to on for every job · detected only in a Desktop connected to local default · in-app when Hermes is focused, OS notification otherwise · after closing the app or switching profiles, new retained results are announced on return.',
  '프로필 크론 기본값': 'Profile cron defaults',
  'cron.model · cron.model_provider — 프로필별 크론 작업에 사용됩니다. 비우면 메인 모델(model.default)을 따릅니다. 제공자만 지정하면 메인 모델에 그 제공자를 씁니다.': 'cron.model · cron.model_provider — used by cron jobs in each profile. Blank follows the main model (model.default). Setting only the provider uses it with the main model.',
  '프로필 설정을 읽는 중…': 'Loading profile settings…',
  '읽기 불가': 'Unavailable',
  '크론 모델': 'Cron model',
  '예:': 'e.g.',
  '제공자': 'Provider',
  '저장은 해당 프로필 config.yaml의 cron.model·cron.model_provider만 변경합니다. 이미 실행 중인 회차에는 적용되지 않고 다음 실행부터 적용됩니다. 작업에 모델이나 제공자를 직접 지정한 경우 그 값이 우선합니다.': 'Saving changes only cron.model and cron.model_provider in that profile’s config.yaml. It does not affect an already-running turn and applies from the next run. A job-level model or provider takes precedence.',
  '모델 선택': 'Choose model',
  '메인 모델': 'Main model',
  '기본 제공자': 'Default provider',
  '메인 모델 따르기': 'Follow main model',
  'ID 직접 입력': 'Enter IDs manually',
  '전체 프로필에 같은 모델 설정': 'Set one model for all profiles',
  '모델 목록 기준 프로필': 'Catalog profile',
  '공통 초안 미리보기': 'Preview shared draft',
  '저장 범위 확인': 'Review save targets',
  '모델이나 제공자를 바꾸면 이후 요청의 요금과 결제 계정이 달라질 수 있습니다. AI 자동 분류는 default 프로필의 크론 기본값을 따르며, 별도 분류 설정이 우선합니다.': 'Changing the model or provider can change costs and the billed account for future requests. AI triage uses the default profile’s cron route unless overridden separately.',
  '목록 등재만 확인합니다. 로그인이나 실행 가능 여부는 검사하지 않습니다. 적용할 수 없는 프로필은 직접 제외하거나 돌아가서 수정하세요.': 'This checks catalog listings only, not sign-in or whether the model can run. Exclude blocked profiles explicitly or go back to edit.',
  '제외한 프로필의 기존 초안은 유지합니다. 전체 저장은 남아 있는 모든 변경 초안을 포함합니다.': 'Excluded profiles keep their existing drafts. Save all still includes every changed draft.',
  '목록에 있음': 'Listed in catalog',
  '모델이 목록에 없음': 'Model not listed',
  '사용 여부 미확인': 'Availability unverified',
  '모델 목록 확인 중…': 'Checking model catalogs…',
  '기존 초안을 덮어씀': 'Replaces existing draft',
  '공통 선택에서 제외': 'Exclude from shared selection',
  '이번 저장에서 유지': 'No change in this save',
  '이 프로필의 모델 목록을 읽지 못했습니다. ID를 직접 입력할 수 있습니다.': 'Could not read this profile’s model catalog. You can enter IDs manually.',
  '이 Gateway에서는 프로필별 저장만 사용할 수 있습니다.': 'This Gateway supports saving one profile at a time.',
  '크론 기본값에서는 모델과 제공자만 바뀝니다. 추론 강도는 저장하지 않습니다.': 'Cron defaults change only the model and provider. Reasoning effort is not saved.',
  '연결이 바뀌었습니다. 이 초안은 저장할 수 없습니다. 창을 닫고 다시 여세요.': 'The connection changed. This draft cannot be saved. Close and reopen the dialog.',
  '남은 초안은 유지했습니다. 다시 저장하기 전에 저장값을 새로 읽고 확인하세요. 자동 재시도하지 않습니다.': 'Remaining drafts are preserved. Read and review the saved values before saving again. No automatic retry.',
  '이전 저장 요청이 끝난 뒤 저장값을 새로 읽으세요.': 'Read the saved values after the previous save request finishes.',
  '직접 입력한 ID의 사용 가능 여부는 확인되지 않았습니다. 정확한 모델·제공자 ID를 확인하세요.': 'Manually entered IDs have not been verified. Check the exact model and provider IDs.',
  '한 번의 요청으로 순서대로 저장합니다. 일부만 저장될 수 있습니다.': 'One request saves profiles in order. Some profiles may not be saved.',
  '저장 결과': 'Save results',
  '저장 확인': 'Save verified',
  '변경 없음': 'Unchanged',
  '충돌': 'Conflict',
  '저장 실패': 'Save failed',
  '저장 여부 미확인': 'Save unverified',
  '시도하지 않음': 'Not attempted',
  '저장 불가': 'Cannot save',
  '저장값': 'Saved value',
  '저장하지 않은 초안': 'Unsaved draft',
  '초안 버리기': 'Discard draft',
  '최신 저장값을 기준으로 초안 유지': 'Keep draft against latest saved value',
  '저장값이 바뀌었습니다. 최신 값과 초안을 비교한 뒤 선택하세요.': 'The saved value changed. Compare it with your draft before choosing.',
  '저장값 새로 읽기': 'Read saved values',
  '읽어 온 프로필이 없습니다.': 'No profiles were loaded.',
  '돌아가기': 'Back',
  '확인하고 저장': 'Confirm and save',
  '한 번에 최대 100개 프로필을 저장할 수 있습니다. 일부를 개별 저장하거나 초안을 버리세요.': 'You can save up to 100 profiles at once. Save some individually or discard drafts.',
  '크론 기본값 저장이 진행 중입니다. 완료 후 저장값을 읽으세요.': 'A cron defaults save is in progress. Read the saved values when it finishes.',
  '다른 곳에서 크론 기본값을 변경했습니다. 초안을 유지하고 저장값을 다시 확인하세요.': 'Cron defaults changed elsewhere. Review the new saved values; your draft has been kept.',
  '크론': 'Cron',
  '결과 보기': 'View result',
  '완료 알림 확인이 지연되고 있습니다. 다음 확인 때 자동으로 다시 조회합니다.': 'Completion-notification checks are delayed. They will be retried automatically on the next check.',
  'Cron Control · 알림 테스트': 'Cron Control · notification test',
  '완료 알림을 확인했습니다. 이 메시지는 작업을 실행하지 않습니다.': 'Completion notifications are working. This message does not run a job.',
  '클립보드에 복사했습니다.': 'Copied to clipboard.',
  '작업을 저장했습니다.': 'Job saved.',
  '실행 예약을 확인하지 못했습니다.': 'Could not confirm the run request.',
  '중지할 실행이 없습니다.': 'No active run to stop.',
  '이 작업의 완료 알림을 켰습니다.': 'Completion notifications enabled for this job.',
  '이 작업의 완료 알림을 껐습니다.': 'Completion notifications disabled for this job.',
  '실행 중…': 'Running…',
  '확인': 'Confirm',
  '종료': 'Finished'
}

const PATTERNS = [
  [/^변경 ([0-9]+)개 프로필 저장$/, (_,n)=>`Save ${n} changed ${n==='1'?'profile':'profiles'}`],
  [/^변경 ([0-9]+)개 프로필 확인$/, (_,n)=>`Review ${n} changed ${n==='1'?'profile':'profiles'}`],
  [/^([0-9]+)개 프로필에 초안 적용$/, (_,n)=>`Apply draft to ${n} ${n==='1'?'profile':'profiles'}`],
  [/^(.+) 공통 선택에서 제외$/, (_,name)=>`Exclude ${name} from shared selection`],
  [/^현재 목록의 조치 대상 ([0-9]+)개 중 최대 24개를 선택합니다\. 클릭 전에는 모델을 호출하지 않습니다\.$/, (_, n) => `Select up to 24 of ${n} action targets in the current list. No model is called until you click.`],
  [/^크론 · (.*)$/, (_, state) => `Cron · ${translateText(state)}`],
  [/^크론 실행 결과 (\d+)건$/, (_, n) => `${n} cron result${n === '1' ? '' : 's'}`],
  [/^실패·미확인·놓침 (\d+)건 · Cron Control에서 결과를 확인하세요$/, (_, n) => `${n} failed/unverified/missed · Check results in Cron Control`],
  [/^크론 진단 · (.*)$/, (_, id) => `Cron diagnosis · ${id}`],
  [/^크론 결과 검토 · (.*)$/, (_, id) => `Cron result review · ${id}`],
  [/^최근 실행 ([0-9]+)회 연속 실패( · .*)?$/, (_, n, tail = '') => `${n} consecutive failed run${n === '1' ? '' : 's'}${tail}`],
  [/^최근 실행 ([0-9]+)회 연속 실패$/, (_, n) => `${n} consecutive failed run${n === '1' ? '' : 's'}`],
  [/^(\d+)건을 읽음 처리했습니다\.$/, (_, n) => `Marked ${n} result${n === '1' ? '' : 's'} as read.`],
  [/^이전 기록 · 전체 실행 (\d+)건 \/ 저장 결과 (\d+)건$/, (_, runs, reports) => `Earlier history · ${runs} runs / ${reports} saved results`],
  [/^진단 대상 (\d+)개 선택$/, (_, n) => `${n} diagnosis target${n === '1' ? '' : 's'} selected`],
  [/^(\d+)개 작업의 익명화된 근거 전송$/, (_, n) => `Send anonymized evidence for ${n} job${n === '1' ? '' : 's'}`],
  [/^AI 진단 결과 · (\d+)개 작업( · 저장된 분석)?$/, (_, n, cached) => `AI diagnosis · ${n} job${n === '1' ? '' : 's'}${cached ? ' · saved analysis' : ''}`],
  [/^새 진단 세션 · 작업 (\d+)개$/, (_, n) => `New diagnosis session · ${n} job${n === '1' ? '' : 's'}`],
  [/^(.+) · (\d+)개 작업 · (.+)$/, (_, status, n, at) => `${translateText(status)} · ${n} job${n === '1' ? '' : 's'} · ${at}`],
  [/^(\d+)개 프로필의 예약 작업$/, (_, n) => `Scheduled jobs across ${n} profile${n === '1' ? '' : 's'}`],
  [/^문제 작업 (\d+)개 · 미처리 결과 (\d+)개$/, (_, jobs, results) => `${jobs} job${jobs === '1' ? '' : 's'} with issues · ${results} open result${results === '1' ? '' : 's'}`],
  [/^문제 작업 (\d+)개$/, (_, n) => `${n} job${n === '1' ? '' : 's'} with issues`],
  [/^미처리 결과 (\d+)개$/, (_, n) => `${n} open result${n === '1' ? '' : 's'}`],
  [/^확인한 범위에서 처리할 항목 없음$/, () => 'Nothing to handle in the checked scope'],
  [/^! 우선 조치 (\d+)$/, (_, n) => `! High priority ${n}`],
  [/^△ 점검 필요 (\d+)$/, (_, n) => `△ Needs check ${n}`],
  [/^운영 문제 (\d+)$/, (_, n) => `Operational issues ${n}`],
  [/^운영 문제 (\d+) · 확인함 (\d+)$/, (_, n, a) => `Operational issues ${n} · Handled ${a}`],
  [/^확인함 · (.+)$/, (_, at) => `Handled · ${at}`],
  [/^확인함 (\d+)개$/, (_, n) => `${n} handled`],
  [/^문제 작업 (\d+)개 · 확인함 (\d+)개$/, (_, n, a) => `${n} job${n === '1' ? '' : 's'} with issues · ${a} handled`],
  [/^문제 작업 (\d+)개 · 미처리 결과 (\d+)개$/, (_, n, f) => `${n} job${n === '1' ? '' : 's'} with issues · ${f} open result${f === '1' ? '' : 's'}`],
  [/^확인함 (\d+)개 · 미처리 결과 (\d+)개$/, (_, a, f) => `${a} handled · ${f} open result${f === '1' ? '' : 's'}`],
  [/^문제 작업 (\d+)개 · 확인함 (\d+)개 · 미처리 결과 (\d+)개$/, (_, n, a, f) => `${n} job${n === '1' ? '' : 's'} with issues · ${a} handled · ${f} open result${f === '1' ? '' : 's'}`],
  [/^(! 우선 조치|△ 점검 필요) · 확인함 (\d+)$/, (_, label, n) => `${translateText(label)} · ${n} handled`],
  [/^최근 실행 (\d+)회 연속 실패$/, (_, n) => `Recent ${n} consecutive failures`],
  [/^결과함 · 안 읽음 (\d+)$/, (_, n) => `Results inbox · ${n} unread`],
  [/^결과 처리 · 미처리 (\d+)$/, (_, n) => `Result follow-up · ${n} open`],
  [/^대기 (\d+)건$/, (_, n) => `${n} pending`],
  [/^(\d+)건을 자동 분류했습니다\.$/, (_, n) => `Classified ${n} result${n === '1' ? '' : 's'}.`],
  [/^(\d+)[–-](\d+) \/ (\d+)개$/, (_, start, end, total) => `${start}–${end} / ${total}`],
  [/^0개$/, () => '0'],
  [/^(\d+) \/ (\d+) 페이지$/, (_, page, total) => `Page ${page} / ${total}`],
  [/^다음 (.*)$/, (_, at) => `Next ${at}`],
  [/^그 외 (\d+)건$/, (_, n) => `${n} more`],
  [/^모델 없이 스크립트 실행 · 완료 알림 (켜짐|꺼짐|확인 불가)$/, (_, state) => `Script only, no model · Completion notifications ${translateText(state)}`],
  [/^모델 (.*) · 제공자 (.*) · 추론 (.*) · 완료 알림 (켜짐|꺼짐|확인 불가)$/, (_, model, provider, reasoning, notify) => `Model ${model} · Provider ${provider} · Reasoning ${reasoning} · Completion notifications ${translateText(notify)}`],
  [/^크론잡 결과 · (.*)$/, (_, file) => `Cron job result · ${file}`],
  [/^실행 시간으로 연결한 파일: (.*)$/, (_, file) => `File linked to run time: ${file}`],
  [/^프로필: (.*)\n크론잡 ID: (.*)$/, (_, profile, id) => `Profile: ${profile}\nCron job ID: ${id}`],
  [/^일부 저장소를 확인하지 못했습니다: (.*)\. 빈 프로필로 집계하지 않습니다\.$/, (_, profiles) => `Some stores could not be read: ${profiles}. They are not counted as empty profiles.`],
  [/^로컬 프로필 (\d+)\/(\d+) 확인 · 기준 (.*?)(?: · 판정 정보 부족 (\d+)개)?$/, (_, checked, total, at, unassessed) => `Local profiles ${checked}/${total} checked · as of ${at}${unassessed ? ` · ${unassessed} unassessed` : ''}`],
  [/^(.+) 프로필의 크론 기본값을 저장했습니다\. 다음 스케줄러 확인부터 적용됩니다\.$/, (_, profile) => `Saved cron defaults for profile ${profile}. They apply from the next scheduler check.`],
  [/^(.+) 크론 모델$/, (_, profile) => `${profile} cron model`],
  [/^(.+) 크론 제공자$/, (_, profile) => `${profile} cron provider`],
  [/^(.+) 크론 기본값 저장$/, (_, profile) => `Save cron defaults for ${profile}`],
  [/^현재 메인 모델: (.*)$/, (_, model) => `Current main model: ${model}`],
  [/^Cron Control · 읽지 않은 결과 (\d+)건$/, (_, n) => `Cron Control · ${n} unread result${n === '1' ? '' : 's'}`],
  [/^크론(?: · (\d+))?$/, (_, n) => `Cron${n ? ` · ${n}` : ''}`],
  [/^예: (.*)$/, (_, example) => `e.g. ${example}`],
  [/^소유 프로필 · (.*)$/, (_, owner) => `Owner profile · ${owner}`],
  [/^(.+) \(저장값\)$/, (_, value) => `${value} (saved)`],
  [/^(\d+)개$/, (_, n) => `${n}`],
  [/^(\d+)건$/, (_, n) => `${n}`],
  [/^default 프로필의 모델 설정을 그대로 사용합니다: (.*)\. 호스트가 대체 모델을 선택하거나 사용량이 기록되는 로그인 계정을 바꿀 수 있습니다\. 아래 버튼으로 이 문맥 사용과 모델 호출에 동의합니다\.$/, (_, routes) => `Uses the default profile's model settings as-is: ${routes}. The host may select a fallback model or change the login account that records usage. The button below consents to using this context and calling the model.`],
  [/^default 프로필의 모델 설정을 그대로 사용합니다: (.*)$/, (_, routes) => `Uses the default profile's model settings as-is: ${routes}`]
]

const HANGUL = /[\u3131-\u318e\uac00-\ud7a3]/
const KO = Object.fromEntries(Object.entries(EN).map(([ko, en]) => [en, ko]))
let language = 'en'
let storage = null
const listeners = new Set()

const i18n = {
  init(nextStorage) {
    storage = nextStorage ?? null
    const saved = storage?.get?.('uiLanguage', 'en')
    language = saved === 'ko' ? 'ko' : 'en'
  },
  get: () => language,
  set(next) {
    if (next !== 'en' && next !== 'ko') return
    if (next === language) return
    language = next
    storage?.set?.('uiLanguage', next)
    for (const listener of listeners) listener()
  },
  toggle() { this.set(language === 'ko' ? 'en' : 'ko') },
  subscribe(listener) {
    listeners.add(listener)
    return () => listeners.delete(listener)
  }
}

function translateText(value) {
  if (typeof value !== 'string') return value
  if (language === 'ko') return Object.hasOwn(KO, value) ? KO[value] : value
  if (!HANGUL.test(value)) return value
  if (Object.hasOwn(EN, value)) return EN[value]
  for (const [pattern, replace] of PATTERNS) {
    if (pattern.test(value)) return value.replace(pattern, replace)
  }
  return value
}

const isUnverifiedTriage = triage => !!triage && typeof triage.basis === 'string'
  && (triage.basis.startsWith('script-unattested:') || triage.basis.startsWith('script-unusable:'))

const ID = 'cron-control'
const PATH = '/cron-control'
// Core Desktop 'Scheduled jobs' route (apps/desktop/src/app/routes.ts CRON_ROUTE).
// It accepts no job-selection query, so deep links open the list only.
const CORE_CRON_PATH = '/cron'
const WIRE = 4
const POLL = 12000
const JOBS_PER_PAGE = 12
const RECENT_RUNS = 3
const key = (p, id) => `${p}/${id}`
const locale = () => i18n.get() === 'ko' ? 'ko-KR' : 'en-US'
const instant = (t) => t ? new Date(t * 1000).toLocaleString(locale(), { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false }) : '—'
const fullInstant = (t) => t ? new Date(t * 1000).toLocaleString(locale(), { hour12: false }) : '—'
// Translate at the JSX boundary. User data (job names, prompts, results and
// profile names) is never rewritten unless it exactly matches a UI string.
const localizeValue = value => typeof value === 'string' ? translateText(value) : Array.isArray(value) ? value.map(localizeValue) : value
const localizeProps = props => {
  if (!props) return props
  let next = props
  for (const name of ['children', 'title', 'placeholder', 'aria-label', 'aria-description', 'alt']) {
    if (!Object.hasOwn(props, name)) continue
    const value = localizeValue(props[name])
    if (value !== props[name]) {
      if (next === props) next = { ...props }
      next[name] = value
    }
  }
  return next
}
const jsx = (type, props, key) => runtimeJsx(type, localizeProps(props), key)
const jsxs = (type, props, key) => runtimeJsxs(type, localizeProps(props), key)
const text = (v) => typeof v === 'string' ? v : ''
const stateLabels = { active: '예약됨', scheduled: '예약됨', enabled: '예약됨', claimed: '실행 준비', running: '실행 중', paused: '일시정지', disabled: '비활성', completed: '완료', failed: '실패', error: '오류', cancelled: '중지', unknown: '결과 미확인', missed: '놓친 일정', overdue: '지연' }
const insightLabels = {
  execution_failed: '실행 실패', execution_unknown: '실행 결과 미확인', overdue: '예약 지연', missed: '놓친 일정',
  delivery_failed: '결과 전달 실패', delivery_unverified: '전달 여부 미확인'
}
const categories = {payment_required:'사용량 한도 또는 결제 관련 오류 신호',rate_limit:'한도 관련 오류 신호',authentication:'인증 관련 오류 신호',timeout:'시간 초과 신호',script:'스크립트 관련 오류 신호',configuration:'설정 관련 오류 신호',network:'연결 관련 오류 신호'}
const suggested = {
  execution_failed:'최근 실패 이력을 열어 오류를 확인하세요. 반복 실패 중에는 원인을 확인하기 전 재실행을 권하지 않습니다.',
  execution_unknown:'실행 이력과 결과가 남았는지 확인하세요. 결과 미확인은 실행 실패와 다릅니다.',
  overdue:'다음 예약과 실행 기록을 비교하세요. 지연만으로 스케줄러 장애를 단정할 수 없습니다.',
  missed:'놓친 일정의 기록을 열어 스케줄러가 건너뛴 사유를 확인하세요.',
  delivery_failed:'먼저 기존 결과와 전달 기록을 확인하세요. 결과가 있으면 새 실행을 요청할 필요가 없습니다.',
  delivery_unverified:'결과를 수신했는지 확인하세요. 전달 확인 부족은 전달 실패와 다릅니다.'
}
const getSignals = j => Array.isArray(j?.insight?.signals) ? j.insight.signals.filter(x=>Object.hasOwn(insightLabels,x?.code)&&['high','warning'].includes(x.level)) : []
const getIssueSignals = j => Array.isArray(j?.issue?.signals) ? j.issue.signals.filter(x=>Object.hasOwn(insightLabels,x?.code)&&['high','warning'].includes(x.level)) : getSignals(j)
const getOpenIssueSignals = j => getIssueSignals(j).filter(x=>x.ack == null)
const signalTime = s => Number.isFinite(s?.at) ? fullInstant(s.at) : '시각 미확인'
const signalLabel = s => s.code==='execution_failed'&&Number.isSafeInteger(s.count)&&s.count>1 ? `최근 실행 ${s.count}회 연속 실패` : insightLabels[s.code]
const isHigh = j => getOpenIssueSignals(j).some(s=>s.level==='high')
const issueAckEnabled = data => !!data?.features?.includes('cron_issue_ack_v1')
const reviewToolset='cron-control-review'
const reviewTool='cron_control_review'
const reviewBridge=['tool_call','tool_describe','tool_search']
function validSessionProjection(info) {
  if(!Array.isArray(info?.enabled_toolsets)||info.enabled_toolsets.length!==1||info.enabled_toolsets[0]!==reviewToolset)return false
  const groups=info.tools
  if(!groups||Object.keys(groups).length!==1)return false
  if(Array.isArray(groups[reviewToolset]))return groups[reviewToolset].length===1&&groups[reviewToolset][0]===reviewTool
  // Native Tool Search can defer the one authorized plugin tool. The exact
  // raw catalog is still verified by tools.show before any handoff is sent.
  return Array.isArray(groups.other)&&groups.other.length===reviewBridge.length&&[...groups.other].sort().every((n,i)=>n===reviewBridge[i])
}
const reviewId=/^[A-Za-z0-9][A-Za-z0-9_-]{0,127}$/
const tokenId=/^[a-f0-9]{32}$/
const hypotheses={
  shared_rate_limit:['공통 사용량 제한 가능성','시간대와 한도 신호가 겹칩니다. 공통 제공자의 사용량·제한 상태를 먼저 확인하세요.'],
  shared_authentication:['공통 인증 문제 가능성','인증 오류 신호가 겹칩니다. 각 작업에 실제로 쓰인 계정과 인증 상태를 확인하세요.'],
  shared_timeout:['공통 시간 초과 원인 가능성','같은 시간대에 시간 초과 신호가 있었습니다. 공통 의존 서비스와 실행 이력을 비교하세요.'],
  shared_network:['공통 연결 문제 가능성','같은 시간대의 연결 관련 신호입니다. 연결 또는 제공자 상태를 먼저 확인하세요.'],
  possible_schedule_interruption:['스케줄러 동작 확인 필요','예약 지연·누락 기록이 있습니다. 상태와 실제 시작 시각을 비교하세요.'],
  delivery_path_problem:['전달 경로 확인 필요','생성된 결과와 전달 기록을 먼저 확인하세요. 결과 재생성을 우선하지 않습니다.'],
  inspect_execution_evidence:['실행 근거 검토 필요','최근 실행 상태를 확인하고 오류 원인과 복구 여부를 구분하세요.']
}
const routeText = routes => (Array.isArray(routes)?routes:[]).map(x=>`${x.provider} / ${x.model}${x.endpoint?` (${x.endpoint})`:''}`).join(' → ')
const errors = {
  invalid_diagnosis_selection:'진단할 작업을 1~24개 선택하세요.',
  diagnosis_unavailable:'Gateway에서 AI 진단 기능이 아직 준비되지 않았습니다.',
  diagnosis_route_unavailable:'default 프로필의 모델 설정을 읽을 수 없습니다. AI를 호출하지 않았습니다.',
  triage_route_unavailable:'default 프로필의 크론 모델 설정을 읽을 수 없습니다. 자동 분류를 호출하지 않았습니다.',
  diagnosis_stale:'작업 상태나 모델 설정이 바뀌었습니다. 현재 근거로 다시 확인하세요.',
  diagnosis_expired:'확인 시간이 지났습니다. 진단 범위를 다시 검토하세요.',
  diagnosis_inflight:'같은 근거를 이미 진단 중입니다. 잠시 뒤 결과를 확인하세요.',
  diagnosis_failed:'AI 진단 응답을 받지 못했습니다. 운영 문제 목록은 계속 사용할 수 있습니다.',
  diagnosis_invalid_result:'AI 응답을 현재 근거와 대조할 수 없어 표시하지 않았습니다.',
  review_unavailable:'현재 Gateway에서는 권한이 제한된 진단 세션을 열 수 없습니다.',
  review_stale:'작업 또는 제안 상태가 바뀌었습니다. 이 변경은 다시 검토해야 합니다.',
  review_not_found:'진단 세션을 찾을 수 없습니다.',
  run_not_follow_up:'후속 판정이 있는 결과에서만 결과 검토 세션을 열 수 있습니다.',
  script_followup_unavailable:'현재 Gateway에서는 스크립트 결과 검토 세션을 열 수 없습니다.',
  followup_limit:'보존 중인 결과 검토 세션 수가 한도에 도달했습니다. 기존 세션을 확인하거나 정리한 뒤 다시 시도하세요.',
  not_script_job:'스크립트 전용 작업에서만 이 설정을 사용할 수 있습니다.',
  followup_evidence_changed:'판정 이후 스크립트·결과 파일이 바뀌었습니다. 결과를 다시 확인하세요.',
  issue_stale:'목록이 바뀌었습니다. 새로고침한 뒤 다시 확인하세요.',
  review_limit:'보존 중인 진단 세션 수가 한도에 도달했습니다.',
  review_unknown:'세션 전송 결과를 확인하지 못했습니다. 자동 재시도하지 않습니다. 기존 세션을 확인하세요.',
  no_local_route: '이 PC의 기본 로컬 Gateway를 하나로 확인할 수 없습니다.',
  native_local_required: '왼쪽에서 이 PC의 로컬 default 프로필로 전환하세요. 아래에서 모든 프로필을 관리할 수 있습니다.',
  version_mismatch: '플러그인 UI와 Gateway의 설치 버전이 다릅니다.',
  owner_mismatch: '연결된 Gateway가 바뀌었습니다. 새로고침한 뒤 다시 선택하세요.',
  job_not_found: '이 프로필에 작업이 없습니다. 목록을 새로고침하세요.',
  job_store_busy: '다른 프로세스가 예약 작업을 변경 중이어서 이번 요청은 실행하지 않았습니다. 새로고침한 뒤 다시 시도하세요.',
  custom_scheduler_create: '별도 스케줄러를 사용하는 프로필은 Hermes 기본 예약 작업 화면에서 생성하세요.',
  profile_unavailable: '대상 프로필을 확인할 수 없습니다.',
  defaults_busy: '크론 기본값 저장이 진행 중입니다. 완료 후 저장값을 읽으세요.',
  stale_defaults: '다른 곳에서 크론 기본값을 변경했습니다. 초안을 유지하고 저장값을 다시 확인하세요.',
  stale_definition: '다른 곳에서 작업 설정을 변경했습니다. 기존 입력을 복사한 뒤 작업을 다시 여세요.',
  native_rejected: 'Hermes가 작업 설정을 거부했습니다. 일정·모델·제공자·추론 강도·스크립트·전달 형식을 확인하세요.',
  native_conflict: 'Hermes가 현재 상태에서는 요청을 처리할 수 없습니다.',
  resume_first: '일시정지를 먼저 해제한 뒤 실행할 수 있습니다.',
  job_completed: '이미 종료된 일회성 작업입니다.',
  retry_pending: '재실행이 이미 예약되어 있습니다. 새 실행 기록을 확인하세요.',
  retry_unavailable: '현재 연결에서는 이 작업을 여기서 다시 실행할 수 없습니다.',
  write_unverified: '변경을 확인하지 못했습니다. 재시도 전 목록에서 현재 상태를 확인하세요.',
  notify_unverified: '작업은 저장했지만 알림 설정을 확인하지 못했습니다. 작업을 다시 열어 알림 상태를 확인하세요.',
  config_unavailable: '프로필 설정 파일을 읽거나 쓸 수 없습니다. config.yaml 권한과 잠금 상태를 확인하세요.',
  store_unavailable: '작업 또는 실행 기록을 읽을 수 없습니다.',
  default_profile_required: '이 PC의 default 프로필에서만 Cron Control을 사용할 수 있습니다.',
  host_contract_changed: '설치된 Hermes의 공개 API 계약이 예상과 다릅니다. Hermes와 플러그인 버전을 확인하세요.',
  host_contract_unavailable: '설치된 Hermes에서 필요한 기능을 확인하지 못했습니다.',
  report_not_found: '결과 파일이 이동되었거나 삭제됐습니다.',
  report_result_unavailable: '이 파일에서 결과 본문을 안전하게 분리할 수 없습니다. 필요하면 실행 기록 원본을 여세요.',
  report_link_changed: '실행과 본문의 연결을 다시 확인할 수 없습니다. 상세를 갱신하거나 저장 결과 목록에서 파일을 여세요.',
  run_not_found: '실행 기록이 더 이상 보존되어 있지 않습니다.',
  unsafe_path: '연결된 파일이나 폴더는 지원하지 않습니다.',
  transport_unavailable: '기본 프로필의 Cron Control 백엔드에 연결할 수 없습니다. 설치·활성화 상태를 확인하세요.'
}
const message = (e) => translateText(errors[e?.message] || '요청을 처리할 수 없습니다. 새로고침한 뒤 상태를 확인하세요.')

export function localRoute(routes) {
  const eligible = (Array.isArray(routes) ? routes : []).filter(r => r?.mode === 'local' && r.profile === 'default' && r.targetProfile === 'default' && typeof r.connectionId === 'string' && r.connectionId.length > 0)
  if (eligible.length !== 1) throw Error('no_local_route')
  return eligible[0]
}

function focusedRestOwner(api) {
  const state=api.state, atom=state?.focusedSessionOwner
  // On owner-aware hosts, a null owner is ambiguous, not proof that REST
  // falls back to this local connection. This includes stored sessions that
  // have no live runtime ID. Only genuinely legacy, unfocused hosts fall back.
  if(typeof atom?.get==='function')return atom.get()??{}
  return state?.focusedSessionId?.get?.()||state?.focusedStoredSessionId?.get?.()?{}:null
}

function localFocus(api, connectionId) {
  const owner=focusedRestOwner(api)
  return owner===null||(owner?.connectionId===connectionId&&owner?.profile==='default')
}

async function canonicalReviewRoute(api, connectionId) {
  const route=localRoute(await api.profileRoutes())
  const active=api.state?.connectionId?.get()
  if(route.connectionId!==connectionId||api.state?.profile?.get()!=='default'||(active?active!==connectionId:!route.primary))throw Error('owner_mismatch')
  if(typeof api.requestProfile!=='function'||typeof api.openSession!=='function'||api.getGateway?.()?.sessionWire!=='canonical')throw Error('review_unavailable')
  return route
}

export async function launchReview(ctl, api, data, payload, stillCurrent, launchOp='review_launch') {
  const failure=launchOp==='failure_review_launch'
  const scope=async()=>{
    const route=await canonicalReviewRoute(api,data.connectionId)
    const now=ctl.get()
    if(now.error||now.data?.owner!==data.owner||now.data?.connectionId!==data.connectionId)throw Error('owner_mismatch')
    return route
  }
  const guard=async()=>{const route=await scope();if(!stillCurrent())throw Error('owner_mismatch');return route}
  await guard()
  const {case: review}=await ctl.request(launchOp,payload)
  const route=await guard()
  if(!tokenId.test(review?.id||''))throw Error('version_mismatch')
  if(failure&&(review.kind!=='failure_review'||review.refs?.length!==1||
      !['profile','job','run'].every(k=>review.refs[0]?.[k]===payload[k])))throw Error('version_mismatch')
  if(review.state!=='preparing'&&!(failure&&review.state==='bound'))return {case:review,already:true}
  // Canonical session.create resolves titles before request IDs. Put the full
  // case ID before the job label so two runs of one job cannot share a title.
  const title=failure?`${translateText('실패 원인 검토')} · ${review.id} · ${payload.job}`.slice(0,120):translateText(`크론 진단 · ${review.id.slice(0,12)}`)
  const launchId=`cron-control-review-${review.id}`
  const created=await api.requestProfile(route,'session.create',{profile:'default',title,request_id:launchId,toolsets:[reviewToolset]},45000,{spawnPriority:'foreground'})
  const sid=created?.session_id, stored=created?.stored_session_id
  if(!reviewId.test(sid||'')||!reviewId.test(stored||'')||created?.info?.profile_name!=='default'||created.info.source!=='gui'||created.running!==false||created.message_count!==0||
      !Array.isArray(created.info?.launch_request?.toolsets)||created.info.launch_request.toolsets.length!==1||created.info.launch_request.toolsets[0]!==reviewToolset||
      !validSessionProjection(created.info))throw Error('review_unavailable')
  const checked=await guard()
  const inventory=await api.requestProfile(checked,'tools.show',{session_id:sid},15000)
  if(inventory?.total!==1||!Array.isArray(inventory?.sections)||inventory.sections.length!==1||inventory.sections[0]?.name!==reviewToolset||
     !Array.isArray(inventory.sections[0]?.tools)||inventory.sections[0].tools.length!==1||inventory.sections[0].tools[0]?.name!==reviewTool)throw Error('review_unavailable')
  await guard()
  const bound=await ctl.request('review_bind',{case_id:review.id,session:sid,stored})
  const briefOk=brief=>typeof brief==='string'&&brief.length>0&&brief.length<=32000
  if(bound.case?.session!==sid||bound.case?.stored!==stored||bound.case?.id!==review.id||
      (failure?(bound.case?.kind!=='failure_review'||bound.case.state!=='bound'):!briefOk(bound.brief)))throw Error('review_unavailable')
  let rep, attempt=null, invoked=false
  try {
    const exact=await guard()
    const titleAck=await api.requestProfile(exact,'session.title',{session_id:sid,title},15000)
    if(!titleAck||typeof titleAck!=='object')throw Error('review_unavailable')
    let brief=bound.brief
    if(failure){
      await guard()
      attempt=crypto.randomUUID().replaceAll('-','')
      const fresh=await ctl.request('failure_review_brief',{case_id:review.id,session:sid,attempt})
      if(fresh.case?.kind!=='failure_review'||fresh.case.state!=='submitting'||fresh.case.id!==review.id||fresh.case.session!==sid||!briefOk(fresh.brief))throw Error('review_unavailable')
      brief=fresh.brief
    }
    const confirmed=await guard()
    invoked=true
    rep=await api.requestProfile(confirmed,'prompt.submit',{session_id:sid,text:brief,submission_id:`${launchId}-input`},25000)
    if(rep?.ref?.session_id!==sid||!reviewId.test(rep?.admission_id||''))throw Error('review_unknown')
  } catch {
    if(failure&&!invoked){
      if(attempt)try {await scope();await ctl.request('failure_review_abandon',{case_id:review.id,session:sid,attempt})} catch {}
      throw Error('failure_review_not_sent')
    }
    try {await (failure?scope():guard());await ctl.request('review_record',{case_id:review.id,session:sid,admission:null})} catch {}
    throw Error('review_unknown')
  }
  try {
    await (failure?scope():guard())
    const saved=await ctl.request('review_record',{case_id:review.id,session:sid,admission:rep.admission_id})
    if(saved?.case?.admission!==rep.admission_id||saved?.case?.session!==sid)throw Error('review_unknown')
    return saved
  } catch {throw Error('review_unknown')}
}

export async function launchFollowup(ctl, api, data, payload, stillCurrent) {
  const guard=async()=>{
    const route=await canonicalReviewRoute(api,data.connectionId)
    const now=ctl.get()
    if(!stillCurrent()||now.error||now.data?.owner!==data.owner||now.data?.connectionId!==data.connectionId)throw Error('owner_mismatch')
    return route
  }
  await guard()
  const launched=await ctl.request('followup_launch',payload)
  const item=launched?.case, brief=launched?.brief
  const route=await guard()
  if(!tokenId.test(item?.id||''))throw Error('version_mismatch')
  if(item.state!=='preparing')return {case:item,already:true}
  if(typeof brief!=='string'||!brief.length||brief.length>32000)throw Error('review_unavailable')
  const title=translateText(`크론 결과 검토 · ${item.job}`).slice(0,120)
  const launchId=`cron-control-followup-${item.id}`
  const created=await api.requestProfile(route,'session.create',{profile:'default',title,request_id:launchId},45000,{spawnPriority:'foreground'})
  const sid=created?.session_id, stored=created?.stored_session_id
  if(!reviewId.test(sid||'')||!reviewId.test(stored||'')||created?.info?.profile_name!=='default'||created.info.source!=='gui'||created.running!==false||created.message_count!==0)throw Error('review_unavailable')
  await guard()
  const bound=await ctl.request('followup_bind',{case_id:item.id,session:sid,stored})
  if(bound?.case?.session!==sid||bound?.case?.stored!==stored)throw Error('review_unavailable')
  // Title the already-created empty session before the last evidence fetch.
  // The previous order waited up to 15 seconds after that fetch and could
  // submit a cached stdout brief after the operator revoked a switch.
  const recordFailure=async()=>{
    try {await guard();await ctl.request('followup_record',{case_id:item.id,session:sid,admission:null})} catch {}
  }
  try {
    const titled=await guard()
    await api.requestProfile(titled,'session.title',{session_id:sid,title},15000)
  } catch {
    await recordFailure()
    throw Error('review_unknown')
  }
  // Fetch the brief after binding and after the title wait: a revoked consent
  // or changed file must not let an older cached brief reach prompt.submit.
  const refreshed=await ctl.request('followup_launch',payload)
  if(refreshed?.case?.id!==item.id||typeof refreshed.brief!=='string'||!refreshed.brief.length||refreshed.brief.length>32000)throw Error('review_unavailable')
  const freshBrief=refreshed.brief
  let rep
  try {
    const confirmed=await guard()
    rep=await api.requestProfile(confirmed,'prompt.submit',{session_id:sid,text:freshBrief,submission_id:`${launchId}-input`},25000)
    if(rep?.ref?.session_id!==sid||!reviewId.test(rep?.admission_id||''))throw Error('review_unknown')
  } catch {
    await recordFailure()
    throw Error('review_unknown')
  }
  try {
    await guard()
    const saved=await ctl.request('followup_record',{case_id:item.id,session:sid,admission:rep.admission_id})
    if(saved?.case?.admission!==rep.admission_id||saved?.case?.session!==sid)throw Error('review_unknown')
    return saved
  } catch {throw Error('review_unknown')}
}

export async function call(ctx, api, op, fields = {}, { route, timeout = 30000, guard = () => {}, strictWire = false } = {}) {
  guard()
  const found = localRoute(await api.profileRoutes())
  guard()
  if (route && found.connectionId !== route) throw Error('owner_mismatch')
  const requireLocal=()=>{
    const active=api.state?.connectionId?.get?.()
    if(api.state?.profile?.get?.()!=='default'||(active?active!==found.connectionId:!found.primary)||!localFocus(api,found.connectionId))
      throw Error('native_local_required')
  }
  requireLocal()
  // REST's assurance comes from the native authenticated request. `owner_profile` is only the operation target.
  const { profile: target, ...wireFields } = fields
  if (target !== undefined) wireFields.owner_profile = target
  const language = i18n.get()
  const withLanguage = body => WIRE === 4 ? { ...body, language } : body
  let response
  try {
    response = await ctx.rest('/dashboard', { method: 'POST', body: withLanguage({ ...wireFields, wire: WIRE, op }), timeoutMs: timeout })
  } catch {
    throw Error('transport_unavailable')
  }
  guard()
  requireLocal()
  // A 0.4.x gateway answers wire 3. Retry once without the language field so
  // an updated UI can mount before the backend reload; triage features simply
  // stay absent until it does.
  if (response?.version === 3 && WIRE === 4 && !strictWire) {
    try {
      response = await ctx.rest('/dashboard', { method: 'POST', body: { ...wireFields, wire: 3, op }, timeoutMs: timeout })
    } catch {
      throw Error('transport_unavailable')
    }
    guard()
    requireLocal()
  }
  if (!response || (strictWire ? response.version !== WIRE : ![3, WIRE].includes(response.version)) || typeof response.ok !== 'boolean') throw Error('version_mismatch')
  if (!response.ok) throw Error(response.code || 'transport_unavailable')
  if (typeof response.owner !== 'string' || (fields.owner && response.owner !== fields.owner)) throw Error('owner_mismatch')
  return { ...response, connectionId: found.connectionId }
}

export function jobState(job, now) {
  if (job.live) return 'running'
  if (!job.enabled) return ['paused','completed'].includes(job.state) ? job.state : 'disabled'
  if (job.retry_pending) return 'scheduled'
  if (job.last_status === 'error' || job.last_status === 'failed') return 'failed'
  if (job.next && job.next < now - 300) return 'overdue'
  return job.state === 'completed' ? 'completed' : 'scheduled'
}

export function alertText(events) {
  if (events.length === 1) {
    const e = events[0]
    return { title: translateText(`크론 · ${stateLabels[e.state] || '종료'}`), body: `${e.profile} · ${e.name}`, focus: e }
  }
  const failures = events.filter(e => ['failed','unknown','missed'].includes(e.state)).length
  return { title: translateText(`크론 실행 결과 ${events.length}건`), body: translateText(`${failures ? `실패·미확인·놓침 ${failures}건 · ` : ''}Cron Control에서 결과를 확인하세요`), focus: null }
}

// Shared by the page, app-wide chip and lifecycle monitor. No renderer-private bridge.
export function controller(ctx, api = host) {
  let disposed = false, snapshotPending = null, polling = false
  let state = { data: null, error: '', notice: '', focus: null }
  const listeners = new Set()
  const attempted = new Set()
  let manualIssued = new Map()
  let defaultsEpoch = 0, defaultsWrite = null
  const socketProfile = () => api.state?.gatewayProfile?.get?.() ?? api.state?.profile?.get?.()
  const nativeKey = () => {
    const owner=focusedRestOwner(api)
    return JSON.stringify([api.state?.connectionId?.get?.(), api.state?.profile?.get?.(),
      owner===null?null:[owner.connectionId,owner.profile],socketProfile(),api.state?.gateway?.get?.(),
      typeof SDK.gatewayActivationEpoch==='function'?SDK.gatewayActivationEpoch():null])
  }
  let observedNative = nativeKey()
  const observeNative = () => {
    const next = nativeKey()
    if (next === observedNative) return false
    observedNative = next
    defaultsEpoch++
    return true
  }
  const authority = data => JSON.stringify([data?.owner, data?.connectionId, hasDefaultsBatch(data)])
  const currentDefaults = scope => {
    observeNative()
    return !!scope && !disposed && scope.epoch === defaultsEpoch && scope.authority === authority(state.data) && localFocus(api,scope.connectionId)
  }
  const set = next => { if (!disposed) { state = { ...state, ...next }; for (const fn of listeners) fn() } }
  const scopeDisposers = [api.state?.connectionId, api.state?.profile, api.state?.gatewayProfile, api.state?.gateway,
    api.state?.focusedSessionOwner, api.state?.focusedSessionId, api.state?.focusedStoredSessionId]
    .filter(atom => typeof atom?.listen === 'function').map(atom => atom.listen(() => { if (observeNative()) set({}) }))
  const refresh = () => {
    if (snapshotPending) return snapshotPending
    observeNative()
    const generation=defaultsEpoch
    const guard=()=>{observeNative();if(disposed||generation!==defaultsEpoch)throw Error('owner_mismatch')}
    snapshotPending = call(ctx, api, 'snapshot', {}, {guard}).then(data => {
      if (!Array.isArray(data.profiles) || !Array.isArray(data.jobs) || !Array.isArray(data.runs)) throw Error('version_mismatch')
      if (authority(data) !== authority(state.data)) defaultsEpoch++
      set({ data, error: '' }); return data
    }).catch(e => { set({ error: message(e) }); return null }).finally(() => { snapshotPending = null })
    return snapshotPending
  }
  const go = focus => { if (!disposed) { set({ focus: { run: focus, token: Date.now() } }); api.navigate(PATH) } }
  const announce = (title, body, focus) => {
    // The SDK suppresses OS notifications in a focused Hermes window. A toast covers that case.
    ctx.os?.notify({ title, body, activate: PATH, onActivate: () => go(focus) })
    if (typeof document !== 'undefined' && document.hasFocus()) {
      api.notify({ kind: 'info', title, message: body, action: { label: translateText('결과 보기'), onClick: () => go(focus) } })
    }
  }
  const tick = async () => {
    if (disposed || polling) return
    polling = true
    try {
      const snapshot = await refresh()
      if (disposed || !snapshot || !ctx.os?.notify) return
      const scope = { route: snapshot.connectionId }
      const batch = await call(ctx, api, 'claim', { owner: snapshot.owner }, scope)
      if (disposed || !batch.lease || snapshot.owner !== batch.owner) return
      const valid = await call(ctx, api, 'lease', { owner: snapshot.owner, lease: batch.lease }, scope)
      if (disposed) return
      const allowed = new Set(valid.active.map(([p,r]) => key(p,r)))
      const identities = e => key(e.profile,e.id)
      const fresh = batch.events.filter(e => allowed.has(identities(e)) && !attempted.has(identities(e)))
      if (fresh.length) {
        const { title, body, focus } = alertText(fresh)
        announce(title, body, focus)
        for (const e of fresh) attempted.add(identities(e))
        if (attempted.size > 3000) for (const v of [...attempted].slice(0, 1000)) attempted.delete(v)
      }
      const dispatched = batch.events.filter(e => allowed.has(identities(e)) && attempted.has(identities(e))).map(e => [e.profile, e.id])
      if (dispatched.length) await call(ctx, api, 'ack', { owner: snapshot.owner, lease: batch.lease, dispatched }, scope)
      set({ notice: '' })
    } catch { set({ notice: translateText('완료 알림 확인이 지연되고 있습니다. 다음 확인 때 자동으로 다시 조회합니다.') }) }
    finally { polling = false }
  }
  ctx.onDispose(() => { disposed = true; scopeDisposers.forEach(fn => fn()); listeners.clear(); manualIssued.clear() })
  ctx.setTimeout(tick, 0)
  ctx.setInterval(tick, POLL)
  ctx.onEvent?.('cron.changed', () => { void tick() })
  return {
    get: () => state,
    subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn) },
    refresh, go, manualIssued,
    captureDefaults() {
      observeNative()
      const {data, error} = state
      const profile = api.state?.profile?.get?.(), connection = api.state?.connectionId?.get?.()
      if (!data?.owner || !data?.connectionId || error || profile !== 'default' || (connection && connection !== data.connectionId) || !localFocus(api,data.connectionId)) return null
      return { epoch: defaultsEpoch, authority: authority(data), owner: data.owner, connectionId: data.connectionId, profile, socketProfile: socketProfile(), batch: hasDefaultsBatch(data) }
    },
    currentDefaults,
    defaultsPending: () => !!defaultsWrite,
    catalog(scope, profile, live) { return defaultsCatalog(api, scope, profile, () => live() && currentDefaults(scope)) },
    test() {
      if (!ctx.os?.notify) return false
      ctx.setTimeout(() => announce(translateText('Cron Control · 알림 테스트'), translateText('완료 알림을 확인했습니다. 이 메시지는 작업을 실행하지 않습니다.'), null), 5000)
      return true
    },
    request(op, fields = {}, options = {}) {
      const data = state.data
      if (options.defaultsScope) {
        const scope = options.defaultsScope
        const guard = () => { if (!currentDefaults(scope) || !options.live()) throw Error('owner_mismatch') }
        const writing = op !== 'defaults'
        if (defaultsWrite) return Promise.reject(Error('defaults_busy'))
        const request = call(ctx, api, op, { ...fields, owner: scope.owner }, { guard, route: scope.connectionId,
          strictWire: op === 'set_defaults_batch' || (op === 'set_defaults' && scope.batch), timeout: options.timeout })
        if (!writing) return request
        defaultsWrite = request
        return request.finally(() => { defaultsWrite = null; set({}) })
      }
      if (!data || state.error) return Promise.reject(Error('transport_unavailable'))
      return call(ctx, api, op, { ...fields, owner: data.owner }, { ...options, route: data.connectionId })
    }
  }
}

const CSS = `
.crc { color:var(--ink); box-sizing:border-box; height:100%; min-height:0; min-width:0; overflow:auto; padding:clamp(14px,3vw,34px); font:inherit; container-type:inline-size; }
.crc *{box-sizing:border-box;min-width:0} .crc :is(button,input,select,textarea){font:inherit;color:inherit} .crc h1,.crc h2,.crc h3,.crc p{margin:0} .crc button{cursor:pointer} .crc button:disabled{opacity:.55;cursor:not-allowed} .crc button:focus-visible,.crc :is(input,select,textarea):focus-visible{outline:2px solid var(--mint);outline-offset:2px} .crc label{font-size:.86rem} .crc-top,.crc-rowhead,.crc-actions,.crc-filters,.crc-tabs{display:flex;align-items:center;gap:8px;flex-wrap:wrap}.crc-top,.crc-rowhead{justify-content:space-between}.crc-title{font-size:clamp(1.45rem,4vw,2.16rem);letter-spacing:-.04em;line-height:1.17}.crc-eyebrow{color:var(--mint);font-size:.72rem;font-weight:760;letter-spacing:.12em;margin-bottom:5px!important}.crc-sub,.crc-muted{color:var(--muted);font-size:.82rem;line-height:1.5}.crc-sub{margin-top:6px!important}.crc-btn,.crc-field,.crc-tab{border:1px solid var(--line);background:var(--crc-surface);border-radius:9px;padding:7px 11px;min-height:34px}.crc-btn:hover,.crc-tab:hover{border-color:var(--mint)}.crc-btn-main{color:white!important;background:#087665;border-color:#087665;font-weight:650}.crc-btn-danger{color:var(--bad)!important}.crc-stats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:9px;margin:18px 0}.crc-stat{display:grid;gap:3px;min-height:67px;padding:10px 13px;border:1px solid var(--line);border-radius:11px;background:var(--crc-surface);text-align:left}.crc-stat strong{font-size:1.25rem;font-variant-numeric:tabular-nums}.crc-stat:hover{border-color:var(--mint)}.crc-filters{margin:12px 0}.crc-filters .crc-search{flex:1 1 160px;min-width:110px}.crc-tabs{border-bottom:1px solid var(--line);padding-bottom:8px}.crc-tab[aria-selected=true]{box-shadow:inset 0 -2px var(--mint);border-color:var(--mint);font-weight:720}.crc-content{display:grid;grid-template-columns:minmax(0,1.1fr) minmax(295px,.9fr);gap:13px;align-items:start}.crc-content:not(.has-detail){grid-template-columns:minmax(0,1fr)}.crc-list{display:grid;gap:6px}.crc-item{border:1px solid var(--line);background:var(--crc-surface);border-radius:10px;display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:7px;padding:2px 8px 2px 2px}.crc-item[data-selected=true]{border-color:var(--mint)}.crc-item-main{border:0;border-radius:8px;background:transparent;padding:8px 10px;color:inherit;text-align:left;line-height:1.35}.crc-item-main:hover{background:color-mix(in srgb,var(--mint) 8%,transparent)}.crc-job-name{font-weight:680;overflow-wrap:anywhere}.crc-item .crc-rowhead{justify-content:flex-start}.crc-meta{display:flex;gap:4px 11px;flex-wrap:wrap;margin-top:4px}.crc-pill{display:inline-block;border:1px solid var(--line);border-radius:99px;padding:1px 7px;font-size:.73rem;white-space:nowrap}.crc-pill[data-tone=bad]{color:var(--bad);border-color:currentColor}.crc-pill[data-tone=good]{color:var(--mint);border-color:currentColor}.crc-pill[data-tone=warn]{color:var(--muted);font-weight:bold}.crc-panel{border:1px solid var(--line);border-radius:12px;padding:13px;background:var(--crc-surface);display:grid;gap:12px;position:sticky;top:0;overflow-wrap:anywhere}.crc-section{display:grid;gap:8px}.crc-section h3{font-size:.92rem}.crc-blank,.crc-warning,.crc-tip{padding:10px 12px;border:1px solid var(--line);border-radius:9px;line-height:1.5;font-size:.84rem}.crc-warning{border-color:var(--bad);margin:8px 0}.crc-tip{color:var(--muted);margin:8px 0}.crc-report{white-space:pre-wrap;overflow:auto;max-height:380px;padding:9px;margin:0;background:color-mix(in srgb,var(--mint) 5%,transparent);border:1px solid var(--line);border-radius:8px;font:.82rem/1.55 inherit}.crc-form{display:grid;gap:8px}.crc-form label{display:grid;gap:4px}.crc-form textarea{min-height:105px;resize:vertical}.crc-form .crc-field{width:100%}.crc-form-grid{display:grid;grid-template-columns:1fr 1fr;gap:8px}.crc-chip{border:0;background:transparent;color:inherit;cursor:pointer;font:inherit}.crc-unread{color:var(--mint);font-size:.75rem;font-weight:720}.crc-scroll-section{max-height:260px;overflow:auto}.crc-run-error{font-size:.78rem;color:var(--muted);white-space:pre-wrap;overflow-wrap:anywhere}.crc-divider{border:0;border-top:1px solid var(--line);width:100%;margin:0}.crc-group{font-size:.75rem;color:var(--muted);margin:8px 0 2px!important;letter-spacing:.04em}.crc-summary-number{white-space:nowrap}
/* Hermes exposes paired --dt-* tokens. Its utility-only --color-card is not --card.
   Keep a coherent light/dark pair even when the host palette is unavailable. */
.crc {
  --line: var(--dt-border, light-dark(#c8d5dc, #3d4a50));
  --crc-surface: var(--dt-card, light-dark(#f7f9fa, #1d2428));
  --ink: var(--dt-card-foreground, light-dark(#192a35, #e6eef2));
  /* The native muted token is 54% translucent, too faint for small card labels. */
  --muted: color-mix(in srgb, var(--ink) 88%, var(--crc-surface));
  --mint: light-dark(#006858, #70dbbf);
  --bad: light-dark(#a32740, #ff92a5);
}
:root:not(.dark) .crc { color-scheme: light; }
:root.dark .crc { color-scheme: dark; }
.crc :is(input,textarea)::placeholder { color: var(--muted); opacity: 1; }
.crc-prompt { border:1px solid var(--line); border-radius:9px; padding:9px 11px; }
.crc-prompt summary { cursor:pointer; font-weight:650; }
.crc-prompt-body { max-block-size:16rem; overflow:auto; white-space:pre-wrap; overflow-wrap:anywhere; line-height:1.5; margin:9px 0; }
.crc-core-link { display:grid; gap:6px; margin:0; }
.crc-core-link p { margin:0; }
.crc-core-link code, .crc-cli-help code { font-family:ui-monospace,Consolas,monospace; overflow-wrap:anywhere; }
.crc-form-problem { margin:0; color:var(--bad); font-size:.84rem; line-height:1.45; }
.crc-cli-help { border:1px solid var(--line); border-radius:9px; padding:9px 11px; font-size:.84rem; }
.crc-cli-help summary { cursor:pointer; font-weight:650; }
.crc-cli-help summary:focus-visible { outline:2px solid var(--mint); outline-offset:2px; }
.crc-cli-help dl { display:grid; gap:4px; margin:8px 0; }
.crc-cli-help dd { margin:0 0 6px; }
.crc-cli-help dd code { display:block; white-space:pre-wrap; padding:6px 8px; border:1px solid var(--line); border-radius:6px; user-select:all; }
.crc-cli-help p { margin:6px 0 0; }
.crc-reader { position:fixed; inset:0; margin:auto; inline-size:min(calc(100vw - 24px), 66rem); block-size:min(calc(100dvh - 24px), 48rem); max-inline-size:none; max-block-size:none; padding:0; border:1px solid var(--line); border-radius:13px; background:var(--crc-surface); color:var(--ink); overflow:hidden; }
.crc-reader::backdrop { background:rgb(0 0 0 / .55); }
.crc-reader[open] { display:grid; grid-template-rows:auto minmax(0,1fr) auto; }
.crc-reader > :is(header,footer) { display:flex; align-items:center; gap:8px; justify-content:space-between; flex-wrap:wrap; padding:9px 13px; }
.crc-reader > header { border-block-end:1px solid var(--line); }
.crc-reader > footer { border-block-start:1px solid var(--line); }
.crc-reader > header h2 { font-size:1rem; overflow-wrap:anywhere; }
.crc-reader-body { min-block-size:0; min-inline-size:0; display:grid; grid-template-rows:auto minmax(0,1fr); padding:8px 12px; }
.crc-defaults-body { min-block-size:0; min-inline-size:0; overflow:auto; display:grid; gap:9px; align-content:start; padding:10px 13px; }
.crc-defaults-list { display:grid; gap:10px; }
.crc-defaults-row { border:1px solid var(--line); border-radius:10px; padding:11px; margin:0; display:grid; gap:9px; }
.crc-defaults-row label { display:grid; gap:4px; }
.crc-defaults-row .crc-field { width:100%; }
.crc-defaults-row > legend { padding:0; font-weight:700; max-inline-size:100%; overflow-wrap:anywhere; }
.crc-defaults-row { min-inline-size:0; overflow-wrap:anywhere; }
.crc-defaults-picker { max-inline-size:100%; text-align:start; overflow-wrap:anywhere; }
.crc-defaults-preview { display:grid; gap:8px; padding:9px 11px; border:1px solid var(--line); border-radius:9px; overflow-wrap:anywhere; }
.crc-defaults-preview ul { margin:0; padding-inline-start:1.4em; }
.crc-defaults-preview li + li { margin-block-start:5px; }
.crc-defaults-preview label { display:flex; align-items:center; gap:6px; }
.crc-defaults-manual > summary { cursor:pointer; margin-block-end:5px; }
.crc-defaults-portal { position:absolute; inset:0; z-index:2; pointer-events:none; }
.crc-defaults-portal > * { pointer-events:auto; }
.crc-defaults-body { overscroll-behavior:contain; }
.crc-reader.crc-defaults { block-size:fit-content; max-block-size:min(calc(100dvh - 24px),48rem); inline-size:min(calc(100vw - 24px),44rem); }
.crc-reader.crc-failure-dialog { block-size:fit-content; max-block-size:calc(100dvh - 24px); inline-size:min(calc(100vw - 24px),34rem); }
.crc-issue-dialog .crc-field-label { display:grid; gap:4px; font-weight:640; }
.crc-issue-dialog textarea.crc-field { width:100%; resize:vertical; min-height:52px; }
.crc-failure-dialog .crc-defaults-body { overflow-wrap:anywhere; }
.crc-insight-detail.crc-failure { border-inline-start:3px solid var(--bad); }
.crc-reader .crc-report { display:block; min-block-size:0; max-block-size:none; overflow:auto; overflow-wrap:anywhere; overscroll-behavior:contain; scrollbar-gutter:stable; font-family:ui-monospace,Consolas,monospace; font-size:.86rem; line-height:1.55; }
.crc :is(.crc-report,.crc-prompt-body,summary):focus-visible { outline:2px solid var(--mint); outline-offset:2px; }
.crc-panel { position:static; }
/* Loading the detail pane must not anchor the scroller back to the previously clicked list row. */
.crc[data-detail-open=true] { overflow-anchor:none; }
.crc-list-heading,.crc-pager { display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:8px; padding:4px 2px; }
.crc-list-heading h2,.crc-activity h3 { font-size:.92rem; }
.crc-pager { border-block-start:1px solid var(--line); padding-block-start:10px; }
.crc-result-action { display:flex; align-items:center; justify-content:space-between; gap:6px; flex-wrap:wrap; padding:8px 10px; border:1px solid var(--line); border-radius:9px; }
.crc-history { border:1px solid var(--line); border-radius:9px; padding:9px 11px; }
.crc-history > summary { cursor:pointer; font-weight:650; overflow-wrap:anywhere; }
.crc-history > .crc-section { margin-block-start:8px; }

.crc-run-line { padding:6px 0; border-block-end:1px solid var(--line); }
.crc-run-line:last-child { border-block-end:0; }
.crc-insight-band { border:1px solid var(--line);border-inline-start:4px solid var(--mint);border-radius:10px;padding:11px 13px;background:var(--crc-surface);display:flex;justify-content:space-between;gap:8px 16px;align-items:center;flex-wrap:wrap }
.crc-insight-band[data-attention=true] { border-inline-start-color:var(--bad) }
.crc-insight-band h2 { font-size:1rem; margin:0 0 2px }
.crc-insight-detail { border:1px solid var(--line); border-radius:9px; padding:10px 12px; display:grid; gap:8px; background:color-mix(in srgb,var(--crc-surface) 95%,var(--mint)); }
.crc-insight-detail ul { margin:0; padding-inline-start:17px; display:grid;gap:5px }
.crc-insight-copy { white-space:normal;overflow-wrap:anywhere;text-align:start }
.crc-insight-sub { margin:0;color:var(--muted);font-size:.85em }
.crc-insight-ai { display:grid;gap:8px;padding:10px 12px;border:1px solid var(--line);border-radius:9px;background:var(--crc-surface) }
.crc-insight-ai li+li { margin-block-start:4px }
.crc .crc-review-choices { padding:0;margin:0;max-block-size:14rem;overflow:auto;list-style:none }
.crc-review-choices label { display:grid;grid-template-columns:auto minmax(0,1fr) auto;align-items:center;gap:7px;padding:4px 2px;cursor:pointer }
@container (max-width: 760px){.crc-content,.crc-content:not(.has-detail){grid-template-columns:minmax(0,1fr)}.crc-panel{position:static}.crc-content.has-detail>.crc-panel{grid-row:1}}
@container (max-width: 420px){.crc-stats{grid-template-columns:repeat(2,minmax(0,1fr));margin:12px 0}.crc-form-grid{grid-template-columns:1fr}.crc-item{gap:3px}.crc-filters .crc-search{flex-basis:100%}.crc-actions{gap:5px}}
`

function Button({ children, onClick, kind = '', disabled, title, ...props }) {
  return jsx('button', { type: 'button', className: `crc-btn ${kind ? 'crc-btn-' + kind : ''}`, onClick, disabled, title, ...props, children })
}
function Tag({ state }) {
  return jsx('span', { className: 'crc-pill', 'data-tone': ['failed','error'].includes(state) ? 'bad' : ['running','completed'].includes(state) ? 'good' : ['overdue','missed','unknown'].includes(state) ? 'warn' : '', children: stateLabels[state] || state || '—' })
}
function JobTag({ state, retryPending }) {
  return state==='completed'||state==='scheduled'&&retryPending
    ?jsx('span',{className:'crc-pill',children:state==='completed'?'일정 종료':'재실행 예약됨'}):jsx(Tag,{state})
}

function FailureDialog({ draft, close, confirm, stale, fallback }) {
  const dialog=useRef(null), heading=useId(), description=useId()
  const retry=draft.kind==='retry'
  useLayoutEffect(()=>{
    const el=dialog.current
    el.showModal()
    return()=>{
      if(el.open)el.close()
      queueMicrotask(()=>{
        if(document.querySelector('dialog:modal'))return
        const target=draft.trigger?.isConnected&&!draft.trigger.disabled?draft.trigger:fallback.current
        if(target?.isConnected)target.focus({preventScroll:true})
      })
    }
  },[draft,fallback])
  return jsxs('dialog',{ref:dialog,className:'crc-reader crc-failure-dialog','aria-labelledby':heading,'aria-describedby':description,onCancel:e=>{e.preventDefault();close()},children:[
    jsx('header',{children:jsx('h2',{id:heading,children:retry?'재실행 예약 확인':'실패 검토 세션 열기'})}),
    jsxs('div',{className:'crc-defaults-body',children:[
      jsx('strong',{children:draft.name}),
      jsx('p',{className:'crc-muted',children:`${draft.profile} · ${fullInstant(draft.at)}`}),
      jsx('p',{id:description,children:retry?'현재 작업 설정과 전달 대상으로 새 일회성 실행을 예약합니다. 이전 실행이 남긴 변경이나 발송을 되돌리지는 않습니다.':'실패 검토에서는 실행 식별 정보와 오류 유형만 첫 메시지에 넣습니다. 원본 오류·스크립트 출력·프롬프트는 넣지 않습니다. default 프로필의 모델과 대화 문맥을 사용하며, 이 작업을 실행하거나 변경하지 않습니다.'}),
      stale?jsx('p',{role:'alert',children:'대상 또는 상태가 바뀌었습니다. 실행 기록을 새로고침한 뒤 다시 확인하세요.'}):null
    ]}),
    jsx('footer',{children:jsxs('div',{className:'crc-actions',children:[
      jsx(Button,{autoFocus:true,onClick:close,children:'취소'}),
      jsx(Button,{kind:'main',disabled:stale,onClick:confirm,children:retry?'한 번 다시 실행':'검토 시작'})
    ]})})
  ]})
}

function IssueAckDialog({ draft, close, confirm, stale, fallback }) {
  const dialog=useRef(null), heading=useId(), description=useId(), noteId=useId()
  const [note,setNote]=useState('')
  const high=draft.signals.some(s=>s.level==='high')
  useLayoutEffect(()=>{
    const el=dialog.current
    el.showModal()
    return()=>{
      if(el.open)el.close()
      queueMicrotask(()=>{
        if(document.querySelector('dialog:modal'))return
        const target=draft.trigger?.isConnected&&!draft.trigger.disabled?draft.trigger:fallback.current
        if(target?.isConnected)target.focus({preventScroll:true})
      })
    }
  },[draft,fallback])
  return jsxs('dialog',{ref:dialog,className:'crc-reader crc-failure-dialog crc-issue-dialog','aria-labelledby':heading,'aria-describedby':description,onCancel:e=>{e.preventDefault();close()},children:[
    jsx('header',{children:jsx('h2',{id:heading,children:'운영 문제 확인'})}),
    jsxs('div',{className:'crc-defaults-body',children:[
      jsx('strong',{children:draft.name}),
      jsx('p',{className:'crc-muted',children:draft.profile}),
      jsx('p',{id:description,children:'현재 운영 신호를 확인함으로 표시합니다. 작업이 건강해지는 것은 아니며, 다음 실행에서 같은 문제가 다시 발생하면 다시 표시됩니다.'}),
      jsx('ul',{children:draft.signals.map(s=>jsxs('li',{children:[jsx('strong',{children:signalLabel(s)}),` · ${signalTime(s)}`,categories[s.category]?` · ${categories[s.category]}`:null,Number.isSafeInteger(s.count)&&s.count>1?` · ${s.count}회`:null]},s.fingerprint))}),
      high?jsx('p',{className:'crc-warning',children:'우선 조치 신호가 포함되어 있습니다. 실제 원인과 조치 상태를 확인한 뒤 표시하세요.'}):null,
      jsx('label',{className:'crc-field-label',htmlFor:noteId,children:'확인 메모 (선택)'}),
      jsx('textarea',{id:noteId,className:'crc-field',rows:2,maxLength:200,value:note,onChange:e=>setNote(e.target.value),placeholder:translateText('원인·조치 등 나중에 볼 메모 (200자 이내, 비밀값 제외)')}),
      stale?jsx('p',{role:'alert',children:'목록이 바뀌었습니다. 새로고침한 뒤 다시 확인하세요.'}):null
    ]}),
    jsx('footer',{children:jsxs('div',{className:'crc-actions',children:[
      jsx(Button,{autoFocus:true,onClick:close,children:'취소'}),
      jsx(Button,{kind:'main',disabled:stale,onClick:()=>confirm(note.trim()||null),children:'확인함'})
    ]})})
  ]})
}


function blank(children) { return jsx('p',{className:'crc-blank crc-muted',children}) }
function selectClass(value, onChange, label, options) {
  return jsx('select', { className: 'crc-field', 'aria-label': label, value, onChange: e => onChange(e.target.value), children: options.map(([v,l]) => jsx('option',{value:v,children:l},v)) })
}
function summarize(data) {
  const ps = data?.profiles || [], jobs = data?.jobs || [], now = data?.now || Date.now()/1000
  return { ps, jobs, now, running: jobs.filter(j=>jobState(j,now)==='running').length,
    attention: jobs.filter(j=>data?.insight_version===1 ? getOpenIssueSignals(j).length>0 : ['failed','overdue'].includes(jobState(j,now)) || j.delivery_issue).length,
    followed: data?.triage?.follow_up,
    next: jobs.filter(j=>j.enabled && j.next>=now && j.next<now+86400).length }
}
function initialForm(row, notify = true) {
  const d = row || {}
  return { name: text(d.name), schedule: text(d.schedule), prompt:text(d.prompt), deliver:text(d.deliver)||'local',
    repeat: d.repeat == null ? '' : String(d.repeat), skills: Array.isArray(d.skills) ? d.skills.join(', ') : '', script:text(d.script), workdir:text(d.workdir), timezone:text(d.timezone), no_agent: d.no_agent === true, catch_up: d.catch_up == null ? '' : String(d.catch_up), paused: false,
    model:text(d.model), provider:text(d.provider), reasoning_effort:text(d.reasoning_effort), notify: notify !== false }
}
export function formChanges(current, base, creating) {
  const result = {}
  for (const [k,v] of Object.entries(current)) {
    if ((!creating && v === base[k]) || (creating && v === base[k] && !['name','schedule','prompt','deliver'].includes(k))) continue
    if (k==='skills') result[k]=v.split(',').map(x=>x.trim()).filter(Boolean)
    else if (k==='catch_up') result[k]=v==='' ? null : v==='true'
    else if (k==='repeat') result[k]=v==='' ? (creating ? null : 'forever') : v
    else if (['workdir','script','timezone','model','provider','reasoning_effort'].includes(k)) result[k]=v.trim()||null
    else if (k==='notify') result[k]=!!v
    else result[k]=v
  }
  return result
}

// The core 'Scheduled jobs' editor owns name, schedule, prompt, deliver,
// model/provider and catch_up. This editor only writes the fields core lacks.
const ADVANCED_FIELDS = ['repeat','skills','script','workdir','no_agent','timezone','reasoning_effort','notify']
const advanced = form => Object.fromEntries(ADVANCED_FIELDS.map(k => [k, form[k]]))
const openCoreCron = () => host.navigate(CORE_CRON_PATH)
// What a run executes. Only a change to these re-checks that the job still has
// something to run; notify/repeat/timezone/workdir edits are never blocked.
const CONTENT_FIELDS = ['script','skills','no_agent']
const skillList = v => text(v).split(',').map(x=>x.trim()).filter(Boolean)
export function contentProblem(draft, base, fields) {
  if (!CONTENT_FIELDS.some(k => Object.hasOwn(fields, k))) return ''
  if (draft.no_agent) return draft.script.trim() ? '' : '모델 없이 실행하려면 등록된 스크립트가 필요합니다. 스크립트를 입력하거나 스크립트 전용 실행을 끄세요.'
  return text(base.prompt).trim() || draft.script.trim() || skillList(draft.skills).length ? '' : '저장된 프롬프트가 없어 등록된 스크립트나 스킬이 하나 이상 필요합니다. 프롬프트는 Scheduled jobs에서 추가할 수 있습니다.'
}
// Core 'Scheduled jobs' opens as a plain list: it cannot switch profile or select
// a job, and its merged view prefers default on duplicate IDs. Name the exact
// owner profile and job ID instead (user data bypasses translation).
function CoreHandoff({ profile, job, lead, copy }) {
  return jsxs('div',{className:'crc-tip crc-core-link',role:'note','aria-label':'Scheduled jobs 이동 안내',children:[
    lead?jsx('p',{children:lead}):null,
    jsxs('p',{children:['소유 프로필 ',runtimeJsx('code',{children:profile}),'(으)로 전환하세요. 이 작업의 ID: ',runtimeJsx('code',{children:job}),'. ',jsx('span',{className:'crc-muted',children:'대상은 자동으로 선택되지 않습니다.'})]}),
    jsx('p',{className:'crc-muted',children:'목록에서 대상을 구별할 수 없으면 수정·삭제하지 마세요. 터미널에서 hermes -p PROFILE cron list --all로 확인하고, 정확한 프로필과 ID를 지정해 cron edit 또는 cron remove를 사용하세요.'}),
    jsxs('div',{className:'crc-actions',children:[jsx(Button,{onClick:openCoreCron,children:'Scheduled jobs 목록 열기'}),copy?jsx(Button,{disabled:!copy.enabled,onClick:copy.run,children:'프로필+ID 복사'}):null]})
  ]})
}
// Options the core Scheduled jobs form lacks (hermes_cli/subcommands/cron.py).
// Static placeholders only: nothing typed in this UI is interpolated or executed.
export const CLI_RECIPES = [
  ['일시정지 상태로 생성', 'hermes -p PROFILE cron create "SCHEDULE" "PROMPT" --name "NAME" --paused'],
  ['모델 없이 스크립트만 실행하는 작업 생성', 'hermes -p PROFILE cron create "SCHEDULE" --script JOB.py --no-agent --name "NAME"'],
  ['모델·제공자를 직접 지정해 생성', 'hermes -p PROFILE cron create "SCHEDULE" "PROMPT" --model MODEL --provider PROVIDER'],
  ['전달 대상을 직접 지정해 생성', 'hermes -p PROFILE cron create "SCHEDULE" "PROMPT" --deliver TARGET'],
  ['기존 작업의 모델·제공자 직접 지정', 'hermes -p PROFILE cron edit JOB_ID --model MODEL --provider PROVIDER'],
  ['기존 작업의 전달 대상 직접 지정', 'hermes -p PROFILE cron edit JOB_ID --deliver TARGET']
]
function CliHelp() {
  return jsxs('details',{className:'crc-cli-help',children:[
    jsx('summary',{children:'Scheduled jobs에 없는 옵션 (CLI)'}),
    jsx('p',{className:'crc-muted',children:'대문자 예시를 실제 값으로 바꾼 뒤 터미널에서 실행하세요. 이 화면은 명령을 실행하지 않습니다.'}),
    jsx('dl',{children:CLI_RECIPES.flatMap(([label,command])=>[jsx('dt',{children:label},`t:${label}`),runtimeJsx('dd',{children:runtimeJsx('code',{children:command})},`d:${label}`)])}),
    jsx('p',{className:'crc-muted',children:'JOB.py: 프로필 scripts 폴더 안의 스크립트 · TARGET: origin, local, telegram, discord, signal, platform:chat_id 등'})
  ]})
}

function Editor({ editing, detail, notify, save, cancel, waiting, copy }) {
  const [base]=useState(()=>initialForm(detail.definition, notify))
  const [revision]=useState(()=>detail?.revision)
  const [draft,setDraft]=useState(base)
  const owner=editing.profile
  const [notifyTouched,setNotifyTouched]=useState(false)
  const write=(k,v)=>setDraft(d=>({...d,[k]:v}))
  // Keep the untouched completion-notification draft in sync with live changes;
  // only a user edit relative to the frozen base is sent as a field.
  useEffect(()=>{
    if(!notifyTouched && notify!==undefined && draft.notify!==(notify!==false)) write('notify',notify!==false)
  },[notify,notifyTouched,draft.notify])
  const field=(k,label, placeholder='')=>jsxs('label',{children:[label,jsx('input',{className:'crc-field',value:draft[k],placeholder,onChange:e=>write(k,e.target.value)})]},k)
  const check=(k,label)=>jsxs('label',{children:[jsx('span',{children:label}),jsx('input',{type:'checkbox',checked:draft[k],onChange:e=>write(k,e.target.checked)})]},k)
  const fields=formChanges(advanced(draft),advanced(base),false)
  if(!notifyTouched) delete fields.notify; else if(draft.notify === (notify!==false)) delete fields.notify; else fields.notify = draft.notify
  // Script-only mode hides reasoning effort; a hidden value is never written.
  if(draft.no_agent) delete fields.reasoning_effort
  const problem=contentProblem(draft,base,fields)
  const reasoningOptions=[['','기본값 따름'],['none','none (추론 끔)'],['minimal','minimal'],['low','low'],['medium','medium'],['high','high'],['xhigh','xhigh'],['max','max'],['ultra','ultra']]
  if(base.reasoning_effort&&!reasoningOptions.some(([v])=>v===base.reasoning_effort))reasoningOptions.push([base.reasoning_effort,`${base.reasoning_effort} (저장값)`])
  // Only advanced-field changes count. The frozen revision keeps stale_definition protection.
  const canSave=!!owner && typeof revision==='string' && Object.keys(fields).length>0 && !problem
  return jsxs('form',{className:'crc-form',onSubmit:e=>{e.preventDefault();if(canSave&&!waiting)save(fields,revision)},children:[
    jsx('h2',{children:'고급 설정 수정'}),
    jsx('p',{className:'crc-muted',children:`소유 프로필 · ${owner}`}),
    jsx(CoreHandoff,{profile:owner,job:editing.job,lead:'이름·일정·프롬프트·전달 대상·모델은 Scheduled jobs에서 편집합니다.',copy}),
    jsxs('div',{className:'crc-form-grid',children:[field('repeat','총 반복 횟수','비우면 무제한'),field('timezone','시간대','Asia/Seoul'),field('skills','스킬 (쉼표로 구분)'),field('script','등록된 스크립트'),field('workdir','작업 폴더'),check('no_agent','모델 없이 스크립트만 실행'),!draft.no_agent?jsxs('label',{children:['추론 강도',jsx('select',{className:'crc-field','aria-label':'추론 강도',value:draft.reasoning_effort,onChange:e=>write('reasoning_effort',e.target.value),children:reasoningOptions.map(([v,l])=>jsx('option',{value:v,children:l},v))})]},'reasoning_effort'):null,jsxs('label',{children:[jsx('span',{children:'완료 알림'}),jsx('input',{type:'checkbox',checked:draft.notify,onChange:e=>{setNotifyTouched(true);write('notify',e.target.checked)}})]},'notify')]}),
    jsx('p',{className:'crc-muted',children:'완료 알림은 Hermes 전달 대상과 별개입니다. 여기서 표시하지 않는 설정은 바뀌지 않습니다.'}),
    problem?jsx('p',{id:'crc-edit-problem',className:'crc-form-problem',role:'status',children:problem}):null,
    jsxs('div',{className:'crc-actions',children:[jsx('button',{type:'submit',className:'crc-btn crc-btn-main',disabled:!canSave||waiting,'aria-describedby':problem?'crc-edit-problem':undefined,children:waiting?'저장 중…':'저장'}),jsx(Button,{onClick:cancel,disabled:waiting,children:'취소'})]})
  ]})
}

function ReportReader({ report, close, changeView, restoreFocus, ctx }) {
  const dialog=useRef(null), body=useRef(null)
  const [feedback,setFeedback]=useState(null)
  const archive=report.view==='archive', readable=typeof report.text==='string'&&report.text.length>0
  const label=archive?'실행 기록 원본':'결과 본문'
  useEffect(()=>{
    const element=dialog.current
    element.showModal()
    return()=>{
      if(element.open)element.close()
      queueMicrotask(()=>{if(restoreFocus?.isConnected&&!document.querySelector('.crc-reader:modal'))restoreFocus.focus({preventScroll:true})})
    }
  },[restoreFocus])
  const copy=async()=>{
    try {setFeedback({report,text:await ctx.os.writeClipboard(report.text)?'표시된 내용을 복사했습니다.':'복사할 수 없습니다.'})}
    catch {setFeedback({report,text:'복사할 수 없습니다.'})}
  }
  return jsxs('dialog',{ref:dialog,className:'crc-reader','aria-label':`크론잡 결과 · ${report.file}`,onCancel:e=>{e.preventDefault();close()},children:[
    jsxs('header',{children:[jsxs('div',{children:[jsx('h2',{children:archive?label:'크론잡 결과 본문'}),jsx('p',{className:'crc-muted',children:report.file})]}),jsx(Button,{onClick:close,children:'닫기'})]}),
    jsxs('div',{className:'crc-reader-body',children:[jsxs('div',{children:[archive?jsx('p',{className:'crc-muted',children:'원본에는 프롬프트와 스킬 본문이 포함될 수 있습니다.'}):null,jsx('p',{className:'crc-muted',role:'status',children:report.loading?'결과를 여는 중…':report.error||(report.truncated?'첫 512 KiB만 표시합니다.':!readable?'표시할 결과 본문이 없습니다.':'')})]}),readable?runtimeJsx('pre',{ref:body,className:'crc-report',tabIndex:0,'aria-label':translateText(label),children:report.text},report.view):null]}),
    jsxs('footer',{children:[jsx('span',{className:'crc-muted',role:'status',children:feedback?.report===report?feedback.text:''}),jsxs('div',{className:'crc-actions',children:[jsx(Button,{onClick:()=>changeView(archive?'result':'archive'),children:archive?'결과 본문 보기':'실행 기록 원본 보기'}),jsx(Button,{disabled:!readable,onClick:()=>{const el=body.current;if(el){el.focus({preventScroll:true});el.scrollTop=el.scrollHeight}},children:'맨 아래'}),jsx(Button,{disabled:!ctx.os?.writeClipboard||!readable,onClick:()=>void copy(),children:'내용 복사'})]})]})
  ]})
}

function JobActivity({ detail, focused, requestedFocus, refresh, openReport, fetchReports }) {
  const [expanded,setExpanded]=useState(false)
  const [reportPage,setReportPage]=useState(null), [loadingFiles,setLoadingFiles]=useState(false), [filesError,setFilesError]=useState('')
  const pageRequest=useRef(null)
  useLayoutEffect(()=>()=>{pageRequest.current=null},[detail])
  const recent=detail.runs.slice(0,RECENT_RUNS)
  const olderRuns=detail.runs.slice(RECENT_RUNS)
  const page=reportPage?.base===detail?reportPage:null
  const files=new Map([...(page?.reports||[]),...detail.reports].map(f=>[f.file,f]))
  const cursor=page?page.after:detail.reports_after
  const loadMore=async()=>{
    if(!cursor||pageRequest.current)return
    const request={};pageRequest.current=request;setFilesError('');setLoadingFiles(true)
    try{
      const next=await fetchReports(cursor)
      if(pageRequest.current===request)setReportPage({base:detail,reports:[...(page?.reports||[]),...next.reports],after:next.reports_after})
    } catch(e){if(pageRequest.current===request)setFilesError(message(e))}
    finally{if(pageRequest.current===request){pageRequest.current=null;setLoadingFiles(false)}}
  }
  useEffect(()=>{setLoadingFiles(false);setFilesError('')},[detail])
  const bodyButton=(file, className, run)=>jsx(Button,{className,title:run?`실행 시간으로 연결한 파일: ${file}`:file,'aria-haspopup':'dialog',onClick:e=>openReport(file,e.currentTarget,run),children:'본문 열기'})
  const runLine=r=>jsxs('div',{className:'crc-run-line','data-run':r.id,children:[jsxs('div',{className:'crc-rowhead',children:[jsx(Tag,{state:r.state}),jsx('span',{className:'crc-muted',children:fullInstant(r.at)}),r.report_file?bodyButton(r.report_file,undefined,r.id):jsx('span',{className:'crc-muted',children:'연결된 본문 없음'})]}),r.error?jsx('div',{className:'crc-run-error',children:r.error}):null]},r.id)
  const preview=requestedFocus?(focused?[focused]:[]):recent
  // When opened from the inbox, avoid showing the clicked run a second time in the disclosure.
  const disclosedRuns=requestedFocus?detail.runs.filter(r=>r.id!==requestedFocus):olderRuns
  const linked=new Set([...preview,...disclosedRuns].map(r=>r.report_file).filter(Boolean))
  const [newest]=detail.reports
  const latestFile=newest&&!linked.has(newest.file)?newest:null
  const olderFiles=[...files.values()].filter(f=>f.file!==latestFile?.file&&!linked.has(f.file)).sort((a,b)=>b.at-a.at||(a.file<b.file?1:-1))
  const hiddenRuns=detail.run_total>detail.runs.length
  return jsxs('section',{className:'crc-activity crc-section','aria-label':'작업 결과 요약',children:[
    jsxs('div',{className:'crc-rowhead',children:[jsx('h3',{children:requestedFocus?'선택한 실행':'최근 실행'}),jsx(Button,{onClick:refresh,children:'갱신'})]}),
    preview.length?jsx('div',{className:'crc-section','aria-label':requestedFocus?'선택 실행 기록':'최근 실행 기록',children:preview.map(runLine)}):blank(requestedFocus?'선택한 실행의 상세를 현재 보존 범위에서 찾을 수 없습니다.':'보존된 실행 기록이 없습니다.'),
    latestFile?jsxs('div',{className:'crc-result-action',children:[jsxs('div',{children:[jsx('strong',{children:'이 작업의 최신 저장 결과'}),jsx('p',{className:'crc-muted',children:fullInstant(latestFile.at)}),jsx('p',{className:'crc-muted',children:'현재 표시된 실행과 연결되지 않은 저장 파일입니다.'})]}),bodyButton(latestFile.file,'crc-btn crc-latest-report')]}):!detail.reports.length?blank('저장된 결과 본문이 없습니다.'):null,
    (disclosedRuns.length||olderFiles.length||hiddenRuns||cursor)?jsxs('details',{className:'crc-history',onToggle:e=>setExpanded(e.currentTarget.open),children:[
      jsx('summary',{children:`이전 기록 · 전체 실행 ${detail.run_total}건 / 저장 결과 ${detail.report_total}건`}),
      expanded&&disclosedRuns.length?jsxs('div',{className:'crc-section',children:[jsx('h3',{children:focused?'다른 실행':'이전 실행'}),jsx('div',{className:'crc-scroll-section',tabIndex:0,'aria-label':'이전 실행 목록',children:disclosedRuns.map(runLine)})]}):null,
      expanded&&(olderFiles.length||cursor||filesError)?jsxs('div',{className:'crc-section',children:[jsx('h3',{children:'다른 저장 결과 파일'}),olderFiles.length?jsx('div',{className:'crc-scroll-section',tabIndex:0,'aria-label':'저장 결과 파일',children:olderFiles.map(f=>jsxs('div',{className:'crc-run-line crc-rowhead',children:[jsx('span',{className:'crc-muted',children:fullInstant(f.at)}),bodyButton(f.file)]},f.file))}):null,cursor?jsx(Button,{disabled:loadingFiles,onClick:()=>void loadMore(),children:loadingFiles?'불러오는 중…':'오래된 파일 더 보기'}):null,filesError?jsx('p',{role:'alert',className:'crc-muted',children:filesError}):null]}):null,
      expanded&&hiddenRuns?jsx('p',{className:'crc-muted',children:'이전 실행은 최근 100건까지 표시합니다. 더 오래된 실행은 결과함에서 확인하세요.'}):null
    ]}):null
  ]})
}

function WorkflowPanel({ctl, data, matching, stale, open, setIssueTrigger}) {
  const [draft,setDraft]=useState(null), [preview,setPreview]=useState(null), [result,setResult]=useState(null)
  const [handoff,setHandoff]=useState(null), [cases,setCases]=useState([]), [showCases,setShowCases]=useState(false)
  const [statusByCase,setStatusByCase]=useState({}), [approval,setApproval]=useState(null), [fault,setFault]=useState(''), [busy,setBusy]=useState('')
  const alive=useRef(false), pending=useRef(false)
  useLayoutEffect(()=>{alive.current=true;return()=>{alive.current=false}},[])
  const supported=data.features?.includes('cron_diagnosis_v1'), reviewable=data.features?.includes('cron_remediation_v1')
  const current=()=>{const v=ctl.get();return alive.current&&!v.error&&v.data?.owner===data.owner&&v.data.connectionId===data.connectionId}
  const rkey=r=>key(r.profile,r.job), label=r=>data.jobs.find(j=>r.profile===j.profile&&r.job===j.id)?.name||r.job
  const targets=matching.map(j=>({profile:j.profile,job:j.id}))
  const frozen=result?.refs?.every(r=>{const j=data.jobs.find(x=>key(x.profile,x.id)===rkey(r));return j&&JSON.stringify(getSignals(j))===JSON.stringify(r.signals)})
  const act=async(name,fn)=>{
    if(!current()||pending.current)return
    pending.current=true;setFault('');setBusy(name)
    try{await fn()}catch(e){if(current())setFault(message(e))}
    finally{pending.current=false;if(alive.current)setBusy('')}
  }
  const showSession=async item=>{
    if(!reviewId.test(item?.stored||''))throw Error('review_unavailable')
    const route=await canonicalReviewRoute(host,data.connectionId)
    if(current())await host.openSession(item.stored,{route,intent:'tab'})
  }
  useEffect(()=>{
    if(!reviewable||!showCases||stale)return
    let ended=false, loading=false
    const tick=async()=>{
      if(ended||loading||!current())return
      loading=true
      try{
        const response=await ctl.request('review_list')
        if(ended||!current()||!Array.isArray(response.cases))return
        setCases(response.cases)
        const route=await canonicalReviewRoute(host,data.connectionId)
        if(ended||!current())return
        const update={}
        for(const c of response.cases.slice(0,4)){
          if(ended||!current())return
          if(!reviewId.test(c.session||'')||!reviewId.test(c.admission||''))continue
          try{
            const rpc=await host.requestProfile(route,'prompt.receipt',{session_id:c.session,admission_id:c.admission},8000)
            if(rpc?.ref?.session_id!==c.session||rpc.admission_id!==c.admission)continue
            update[c.id]=rpc.status==='queued'?'조사 대기 중':rpc.status==='started'?'조사 중':rpc.status==='terminal'?(rpc.outcome==='completed'?'조사 종료 · 복구 미확인':'조사 종료 · 결과는 세션에서 확인'):'조사 상태 미확인'
          }catch{}
        }
        if(!ended&&current())setStatusByCase(update)
      }catch{} finally{loading=false}
    }
    void tick()
    const timer=setInterval(tick,9000)
    return()=>{ended=true;clearInterval(timer)}
  },[ctl,data.owner,data.connectionId,reviewable,showCases,stale])
  const toSelection=items=>items.map(({profile,job})=>({profile,job}))
  const checkList=(items,onChange)=>jsx('ul',{className:'crc-review-choices',children:items.map(r=>jsx('li',{children:jsxs('label',{children:[jsx('input',{type:'checkbox',checked:r.chosen,disabled:!!busy||!!stale,onChange:e=>onChange(rkey(r),e.target.checked)}),jsx('span',{children:label(r)}),jsx('small',{className:'crc-muted',children:r.profile})]})},rkey(r)))})
  const choose=(setter)=>(id,on)=>setter(rows=>rows.map(row=>({...row,chosen:rkey(row)===id?on:row.chosen})))
  const canChoose=items=>items.filter(r=>r.chosen).length
  const makePreview=()=>act('preview',async()=>{
    const selected=toSelection(draft.filter(r=>r.chosen))
    const value=await ctl.request('diagnosis_preview',{selection:selected})
    if(!tokenId.test(value.token||'')||!Array.isArray(value.refs)||!Array.isArray(value.routes)||!Array.isArray(value.evidence)||value.refs.length!==selected.length)throw Error('version_mismatch')
    if(current()){setDraft(null);setPreview(value)}
  })
  const diagnose=()=>act('diagnose',async()=>{
    const v=await ctl.request('diagnose',{token:preview.token},{timeout:100000})
    if(!tokenId.test(v.diagnosis_id||'')||!Array.isArray(v.findings)||!Array.isArray(v.refs)||v.digest!==preview.digest)throw Error('version_mismatch')
    if(current()){setPreview(null);setResult(v)}
  })
  const launch=()=>act('launch',async()=>{
    const v=await launchReview(ctl,host,data,{diagnosis_id:result.diagnosis_id,selection:toSelection(handoff.filter(r=>r.chosen)),accept_profile_context:true},current)
    if(current()){setHandoff(null);setShowCases(true);setCases(old=>[v.case,...old.filter(c=>c.id!==v.case.id)]);if(v.case.stored)await showSession(v.case)}
  })
  const apply=()=>act('apply',async()=>{
    const v=await ctl.request('review_apply',{case_id:approval.case_id,proposal_id:approval.id})
    if(v.case?.id!==approval.case_id||!Array.isArray(v.case.proposals))throw Error('version_mismatch')
    if(current()){setApproval(null);setCases(old=>old.map(c=>c.id===v.case.id?v.case:c));void ctl.refresh()}
  })
  const caseLabels={preparing:'세션 준비 중',submitting:'첫 메시지 전송 확인 중',submitted:'세션 시작됨',unknown:'전송 결과 미확인'}
  const propLabels={pending:'승인 대기',applying:'변경 결과 확인 중',applied:'변경 적용 · 복구 검증 대기',refused:'변경 거부됨',unknown:'변경 결과 미확인',expired:'Gateway가 다시 시작됨 · 재검토 필요'}
  return jsxs('section',{className:'crc-insight-ai','aria-label':'AI 종합 진단',children:[
    jsxs('div',{className:'crc-rowhead',children:[jsx('h3',{children:'AI 종합 진단'}),jsxs('div',{className:'crc-actions',children:[
      jsx(Button,{kind:'main',disabled:!supported||!targets.length||!!busy||!!stale,onClick:()=>{setFault('');setPreview(null);setHandoff(null);setDraft(targets.map((r,i)=>({...r,chosen:i<24})))},children:'AI 종합 진단'}),
      reviewable?jsx(Button,{'aria-expanded':showCases,onClick:()=>setShowCases(x=>!x),children:'진단 세션 기록'}):null]})]}),
    jsx('p',{className:'crc-insight-sub',children:!supported?'Gateway에서 AI 기능이 아직 준비되지 않았습니다. 규칙 판정은 계속 사용할 수 있습니다.':`현재 목록의 조치 대상 ${targets.length}개 중 최대 24개를 선택합니다. 클릭 전에는 모델을 호출하지 않습니다.`}),
    busy?jsx('p',{role:'status',children:busy==='diagnose'?'선택한 근거를 진단하는 중…':busy==='launch'?'별도의 진단 세션을 여는 중…':'요청을 확인하는 중…'}):null,
    fault?jsx('p',{role:'alert',className:'crc-warning',children:fault}):null,
    draft?jsxs('section',{className:'crc-insight-detail','aria-label':'진단 대상 선택',children:[jsx('h3',{children:`진단 대상 ${canChoose(draft)}개 선택`}),
      targets.length>24?jsx('p',{className:'crc-insight-sub',children:'처음 24개만 기본 선택했습니다. 필요하면 선택을 바꾸세요.'}):null,checkList(draft,choose(setDraft)),
      jsxs('div',{className:'crc-actions',children:[jsx(Button,{disabled:!canChoose(draft)||canChoose(draft)>24||!!busy||!!stale,onClick:makePreview,children:'전송 정보 확인'}),jsx(Button,{disabled:!!busy,onClick:()=>setDraft(null),children:'취소'})]})]}):null,
    preview?jsxs('section',{className:'crc-insight-detail','aria-label':'AI 호출 확인',children:[jsx('h3',{children:`${preview.refs.length}개 작업의 익명화된 근거 전송`}),
      jsx('p',{children:`default 프로필의 모델 설정을 그대로 사용합니다: ${routeText(preview.routes)}`}),
      jsx('p',{className:'crc-insight-sub',children:'호스트 정책에 따라 재시도하거나 대체 모델을 사용할 수 있으며, 사용량이 기록되는 로그인 계정이 바뀔 수 있습니다. 작업명·원본 오류·프롬프트·결과 본문·작업 ID는 전송하지 않습니다.'}),
      jsxs('details',{children:[jsx('summary',{children:'실제 전송 근거 보기'}),jsx('pre',{className:'crc-prompt-body',children:JSON.stringify(preview.evidence,null,2)})]}),
      jsxs('div',{className:'crc-actions',children:[jsx(Button,{kind:'main',disabled:!!busy||!!stale,onClick:diagnose,children:preview.cached?'이전 분석 사용':'진단 실행'}),jsx(Button,{disabled:!!busy,onClick:()=>setPreview(null),children:'취소'})]})]}):null,
    result?jsxs('section',{className:'crc-insight-detail','aria-label':'AI 진단 결과',children:[jsx('h3',{children:`AI 진단 결과 · ${result.refs.length}개 작업${result.cached?' · 저장된 분석':''}`}),
      !frozen?jsx('p',{className:'crc-warning',children:'이전 기록 기준입니다. 현재 근거로 다시 진단해야 진단 세션을 시작할 수 있습니다.'}):null,
      jsx('p',{className:'crc-insight-sub',children:'확인된 사실은 운영 문제 목록에 표시됩니다. 아래 제안은 원인 후보이며, 실제 복구를 뜻하지 않습니다.'}),
      result.findings.length?jsx('ul',{children:result.findings.filter(f=>Object.hasOwn(hypotheses,f?.hypothesis)&&Array.isArray(f.evidence)).map(f=>jsxs('li',{children:[jsx('strong',{children:hypotheses[f.hypothesis][0]}),jsx('p',{children:hypotheses[f.hypothesis][1]}),
        jsx('div',{className:'crc-actions',children:result.refs.filter(r=>f.evidence.includes(r.ref)).map(r=>jsx(Button,{onClick:e=>{setIssueTrigger(e.currentTarget);open(r.profile,r.job)},children:`근거: ${label(r)}`},rkey(r)))})]},f.hypothesis))}):jsx('p',{children:'이 근거에서 추가로 확정할 공통 원인 후보를 찾지 못했습니다.'}),
      jsx('div',{children:jsx(Button,{kind:'main',disabled:!reviewable||!frozen||!!stale||!!busy,onClick:()=>setHandoff(result.refs.map(r=>({...r,chosen:true}))),children:'작업 진단 세션'})})]}):null,
    handoff?jsxs('section',{className:'crc-insight-detail','aria-label':'새 진단 세션 확인',children:[jsx('h3',{children:`새 진단 세션 · 작업 ${canChoose(handoff)}개`}),
      jsx('p',{children:'새 세션은 기존 대화 기록을 가져오지 않지만, 일반 default 채팅의 프로필 지침·메모리·프로젝트 문맥을 사용할 수 있습니다. 선택한 작업 식별자와 근거는 첫 메시지에 포함됩니다. 예약 변경은 관제 센터에서 개별 승인해야 합니다.'}),
      jsx('p',{className:'crc-insight-sub',children:`default 프로필의 모델 설정을 그대로 사용합니다: ${routeText(result.routes)}. 호스트가 대체 모델을 선택하거나 사용량이 기록되는 로그인 계정을 바꿀 수 있습니다. 아래 버튼으로 이 문맥 사용과 모델 호출에 동의합니다.`}),checkList(handoff,choose(setHandoff)),
      jsxs('div',{className:'crc-actions',children:[jsx(Button,{kind:'main',disabled:!frozen||!canChoose(handoff)||!!busy||!!stale,onClick:launch,children:'새 세션에서 시작'}),jsx(Button,{disabled:!!busy,onClick:()=>setHandoff(null),children:'취소'})]})]}):null,
    showCases?jsxs('section',{className:'crc-insight-detail','aria-label':'최근 진단 세션',children:[jsx('h3',{children:'최근 진단 세션'}),
      cases.length?jsx('ul',{children:cases.map(c=>jsxs('li',{children:[jsxs('div',{className:'crc-rowhead',children:[jsx('span',{children:`${statusByCase[c.id]||caseLabels[c.state]||'미확인'} · ${c.refs.length}개 작업 · ${instant(c.created)}`}),c.stored?jsx(Button,{disabled:!!busy||!!stale,onClick:()=>act('open',()=>showSession(c)),children:'세션 열기'}):null]}),
        c.proposals.length?jsx('ul',{children:c.proposals.map(p=>jsxs('li',{children:[jsx('strong',{children:`${label(p)} · ${p.profile}`}),jsx('p',{children:`${p.before} → ${p.after} · ${propLabels[p.status]||'미확인'}`}),p.status==='pending'?jsx(Button,{disabled:!!busy||!!stale,onClick:()=>setApproval({...p,case_id:c.id}),children:'변경안 검토'}):null]},p.id))}):null]},c.id))}):jsx('p',{className:'crc-insight-sub',children:'현재 표시할 진단 세션이 없습니다.'})]}):null,
    approval?jsxs('section',{className:'crc-warning','aria-label':'변경 승인',children:[jsx('h3',{children:`${label(approval)} · ${approval.profile}`}),
      jsx('p',{children:`${approval.before} → ${approval.after}`}),jsx('p',{children:approval.action==='propose_pause'?'이 작업의 이후 예약 실행을 중지합니다. 기존 결과는 삭제하지 않습니다.':'이 작업의 매일 실행 시각을 기존 시간대에서 변경합니다. 즉시 실행하지 않습니다.'}),
      jsxs('div',{className:'crc-actions',children:[jsx(Button,{kind:'main',disabled:!!busy||!!stale,onClick:apply,children:'이 변경 승인 및 적용'}),jsx(Button,{disabled:!!busy,onClick:()=>setApproval(null),children:'취소'})]})]}):null
  ]})
}

function Dashboard({ ctl, ctx }) {
  const s=useSyncExternalStore(ctl.subscribe,ctl.get)
  const language=useSyncExternalStore(i18n.subscribe,i18n.get)
  useEffect(()=>{ void ctl.refresh() },[language])
  const [tab,setTab]=useState('jobs'), [search,setSearch]=useState(''), [profile,setProfile]=useState(''), [filter,setFilter]=useState('all')
  const [jobPage,setJobPage]=useState(0)
  const [showWorkflow,setShowWorkflow]=useState(false)
  const firstLanding=useRef(false), issueTrigger=useRef(null)
  const [bulkConfirm,setBulkConfirm]=useState(null)
  const bulkPending=useRef(false)
  const [selected,setSelected]=useState(null), [detailResult,setDetail]=useState(null), [report,setReport]=useState(null)
  const [staleEdit,setStaleEdit]=useState(null)
  const [editing,setEditing]=useState(null), [conf,setConf]=useState(''), [waiting,setWaiting]=useState(''), [error,setError]=useState(''), [info,setInfo]=useState(''), [pages,setPages]=useState(null), [wanted,setWanted]=useState(null)
  const [showDefaults,setShowDefaults]=useState(null)
  const [triageNotice,setTriageNotice]=useState(''), [followupBusy,setFollowupBusy]=useState('')
  const [issueDraft,setIssueDraft]=useState(null), [issueBusy,setIssueBusy]=useState('')
  const [followupCase,setFollowupCase]=useState(null)
  const issueInFlight=useRef(false)
  const [failureDraft,setFailureDraft]=useState(null), [failureBusy,setFailureBusy]=useState('')
  const failureInFlight=useRef(false), mounted=useRef(false)
  useLayoutEffect(()=>{mounted.current=true;return()=>{mounted.current=false}},[])
  const triageLoop=useRef(0)
  const reportTrigger=useRef(null), defaultsTrigger=useRef(null), jobsHeading=useRef(null), dashboard=useRef(null), detailHeading=useRef(null)
  const detailSequence=useRef(0), selectionRef=useRef(null)
  const [promptExpanded,setPromptExpanded]=useState(false)
  const [runAnchor,setRunAnchor]=useState(null), generation=useRef(0), reportGeneration=useRef(0), feedGeneration=useRef(0)
  const runFocus=runAnchor?.id||null
  const data=s.data, {ps,jobs,now,running,attention,next,followed}=summarize(data)
  const handledEnabled=!!data?.features?.includes('cron_result_handled_v1')
  const handledReadEnabled=!!data?.features?.includes('cron_result_handled_read_v1')
  const insights=data?.insight_version===1, high=insights?jobs.filter(isHigh).length:0
  const acked=insights?jobs.filter(j=>getIssueSignals(j).length>0&&getOpenIssueSignals(j).length===0).length:0
  const summaryBits=[attention?`문제 작업 ${attention}개`:null,acked?`확인함 ${acked}개`:null,followed?`미처리 결과 ${followed}개`:null].filter(Boolean)
  const summaryText=summaryBits.length?summaryBits.join(' · '):'확인한 범위에서 처리할 항목 없음'
  const coverage=ps.filter(p=>p.jobs!==null&&p.runs!==null).length
  const unassessed=insights?jobs.filter(j=>j.insight?.status==='unknown').length:0
  const detail=detailResult&&data&&detailResult.owner===data.owner&&detailResult.connectionId===data.connectionId?detailResult:null
  const editNeedsDetail=staleEdit&&staleEdit.stamp===generation.current&&staleEdit.owner===data?.owner&&staleEdit.connectionId===data?.connectionId&&
    (typeof detail?.revision!=='string'||detail.revision===staleEdit.revision)
  const jobByKey=new Map(jobs.map(j=>[key(j.profile,j.id),j]))
  const current=selected ? jobs.find(j=>j.profile===selected.profile&&j.id===selected.job) : null
  const currentKey=selected ? key(selected.profile,selected.job) : ''
  const open=(p,j,run=null)=>{
    ++generation.current;++reportGeneration.current
    const target={profile:p,job:j}, scope=ctl.get().data
    const anchor=run?.profile===p&&run.job===j ? {id:run.id,job:j,profile:p,state:run.state,at:run.at,owner:scope?.owner,connectionId:scope?.connectionId} : null
    selectionRef.current=target;setSelected(target);setDetail(null);setReport(null);setPromptExpanded(false);setEditing(null);setConf('');setFailureDraft(null);setIssueDraft(null);setFollowupCase(null);setRunAnchor(anchor);setError('')
  }
  const clear=()=>{++generation.current;++reportGeneration.current;selectionRef.current=null;setSelected(null);setEditing(null);setReport(null);setPromptExpanded(false);setConf('');setFailureDraft(null);setIssueDraft(null);setFollowupCase(null);setRunAnchor(null)}
  const closeDetail=()=>{const el=issueTrigger.current;issueTrigger.current=null;clear();if(el){if(el.isConnected)el.focus();else jobsHeading.current?.focus()}}
  useLayoutEffect(()=>{
    if(!selected||!dashboard.current||!detailHeading.current)return
    const root=dashboard.current, heading=detailHeading.current
    root.scrollTo({top:root.scrollTop+heading.getBoundingClientRect().top-root.getBoundingClientRect().top-18,behavior:'instant'})
    heading.focus({preventScroll:true})
  },[selected])
  const loadDetail=async (target, stamp)=>{
    const sequence=++detailSequence.current
    const currentRequest=()=>generation.current===stamp&&detailSequence.current===sequence
    try {const d=await ctl.request('details',target);if(currentRequest())setDetail(d)}
    catch(e){if(currentRequest())setError(message(e))}
  }
  useEffect(()=>{
    if (!selected || !data?.owner) return
    const stamp=generation.current
    void loadDetail({...selected,...(runFocus?{run:runFocus}:{})},stamp)
  },[selected,runFocus,data?.owner,data?.connectionId,data?.triage?.enabled,data?.triage?.follow_up,data?.triage?.changed,current?.last,current?.live,current?.script_triage,current?.script_definition_key,current?.script_followup,wanted])
  useEffect(()=>{
    if (!s.focus) return
    firstLanding.current=true
    setTab('runs');setFilter('all');setProfile('');setSearch('');setPages(null)
    if(s.focus.run){const r=s.focus.run;open(r.profile,r.job,r)}
  },[s.focus])
  useEffect(()=>{
    if(!data||firstLanding.current||s.error)return
    firstLanding.current=true
    if(insights&&attention&&!s.focus){setTab('issues');setFilter(issueAckEnabled(data)?'open':'all')}
  },[data,insights,attention,s.focus,s.error])
  useEffect(()=>{
    // A Gateway without result triage cannot serve the triage feed; leave the tab.
    if(data&&tab==='triage'&&!data.features?.includes('cron_result_triage_v1')){setTab('runs');setFilter('all');setPages(null)}
    // A Gateway without the handled feature cannot serve the handled filter.
    if(data&&filter==='handled'&&!data.features?.includes('cron_result_handled_v1')){setFilter('follow_up');setPages(null)}
    // A Gateway without issue acks cannot serve the open/acked filters.
    if(data&&tab==='issues'&&['open','acked'].includes(filter)&&!issueAckEnabled(data)){setFilter('all');setPages(null)}
  },[data,tab])
  useEffect(()=>{
    if(!data?.features?.includes('cron_result_triage_v1')||!data?.triage?.pending||s.error)return
    const gen=(triageLoop.current+=1)
    let timer
    const step=async()=>{
      if(triageLoop.current!==gen)return
      try{
        const result=await ctl.request('triage_run',{}, {timeout:90000})
        if(triageLoop.current!==gen)return
        if(Number.isSafeInteger(result?.classified)&&result.classified>0)setTriageNotice(`${result.classified}건을 자동 분류했습니다.`)
        await ctl.refresh()
        if((result?.pending||0)>0)timer=setTimeout(step,1500)
      }catch{
        if(triageLoop.current===gen)timer=setTimeout(step,60000)
      }
    }
    timer=setTimeout(step,700)
    return()=>{clearTimeout(timer);if(triageLoop.current===gen)triageLoop.current+=1}
  },[data?.triage?.pending,data?.owner,data?.connectionId,data?.features?.includes('cron_result_triage_v1'),s.error])
  const filteredFeed=(tab==='runs'||tab==='triage')&&(filter!=='all'||!!profile||!!search.trim())
  const feedArgs={run_profile:profile, run_state:filter, query:search.trim().slice(0,200)}
  const [feedRevision,refreshFeed]=useState(0)
  useEffect(()=>{
    const stamp=++feedGeneration.current
    setPages(null)
    if(!filteredFeed||!data?.owner||s.error)return
    const timer=setTimeout(()=>{
      ctl.request('snapshot',feedArgs).then(res=>{
        if(stamp===feedGeneration.current)setPages({runs:res.runs,after:res.after})
      }).catch(e=>{if(stamp===feedGeneration.current)setError(message(e))})
    },220)
    return()=>{clearTimeout(timer);++feedGeneration.current}
  },[tab,filter,profile,search,data?.owner,data?.connectionId,s.error,feedRevision,data?.triage?.pending,data?.triage?.follow_up,data?.triage?.visibility])
  const changeTab=t=>{firstLanding.current=true;setTab(t);setFilter(t==='triage'?'follow_up':t==='issues'?(issueAckEnabled(data)?'open':'all'):'all');setPages(null);setJobPage(0);setBulkConfirm(null)}
  const notice=(v)=>{setInfo(v);setError('')}
  const toggleTriageGlobal=async()=>{
    if(waiting||!data?.triage)return
    setWaiting('triage')
    try{
      const result=await ctl.request('triage',{enabled:!data.triage.enabled},{timeout:70000})
      setTriageNotice(result.enabled?'자동 분류를 켰습니다.':'자동 분류를 껐습니다.')
      setPages(null);refreshFeed(n=>n+1)
      void ctl.refresh()
    }catch(e){setError(message(e))}
    finally{setWaiting('')}
  }
  const toggleJobTriage=async job=>{
    if(waiting||!job)return
    setWaiting('triage_job')
    try{
      const result=await ctl.request('triage_job',{profile:job.profile,job:job.id,enabled:!job.triage},{timeout:70000})
      setPages(null);refreshFeed(n=>n+1)
      void ctl.refresh()
      notice(result.enabled?'이 작업의 결과 자동 분류를 켰습니다.':'이 작업의 결과는 AI로 분류하지 않습니다. 실패·중지·결과 미확인은 규칙으로 계속 표시됩니다.')
    }catch(e){setError(message(e))}
    finally{setWaiting('')}
  }
  const startFollowup=async run=>{
    if(followupBusy||!data)return
    setFollowupBusy('run');setError('');setInfo('')
    try{
      const saved=await launchFollowup(ctl,host,data,{profile:run.profile,run:run.id},()=>true)
      if(saved?.case?.stored){
        setFollowupCase(saved.case)
        const route=await canonicalReviewRoute(host,data.connectionId)
        await host.openSession(saved.case.stored,{route,intent:'tab'})
      }
      notice('결과 검토 세션을 열었습니다.')
    }catch(e){setError(message(e))}
    finally{setFollowupBusy('')}
  }
  const copyJobId=async (value)=>{
    const stamp=generation.current
    try{const ok=await ctx.os.writeClipboard(value);if(stamp===generation.current)notice(ok?'클립보드에 복사했습니다.':'복사할 수 없습니다.')}
    catch{if(stamp===generation.current)notice('복사할 수 없습니다.')}
  }
  const markAll=async()=>{
    const before=ctl.get().data
    if(waiting||bulkPending.current||!bulkConfirm||!before||ctl.get().error||bulkConfirm.owner!==before.owner||bulkConfirm.connectionId!==before.connectionId)return
    const sameScope=()=>{const after=ctl.get().data;return after?.owner===before.owner&&after.connectionId===before.connectionId}
    bulkPending.current=true
    setBulkConfirm(null);setWaiting('mark_all');setInfo('');setError('')
    try {
      const r=await ctl.request('mark_all_read',{scope:'all_local_profiles'})
      if(!Number.isSafeInteger(r.marked)||r.marked<0)throw Error('version_mismatch')
      if(sameScope()){setPages(null);refreshFeed(n=>n+1);notice(`${r.marked}건을 읽음 처리했습니다.`)}
    } catch(e){if(sameScope())setError(message(e))}
    finally{bulkPending.current=false;void ctl.refresh();setWaiting(w=>w==='mark_all'?'':w)}
  }
  const command=async (op, fields, target=selected)=>{
    if(waiting&&op!=='stop')return null
    const stamp=generation.current
    const origin=ctl.get().data
    const jobKey=target?.job ? key(target.profile,target.job) : null
    const existingManual=jobKey&&ctl.manualIssued.get(jobKey)
    if(op==='run'&&existingManual)return null
    if(op==='run'&&jobKey)ctl.manualIssued.set(jobKey,true)
    if(op==='edit')++detailSequence.current
    setWaiting(op);setError('');setInfo('');setConf('')
    try {
      const r=await ctl.request(op,{...(target||{}),...fields},{foreground:true})
      if (op==='edit') {
        const active=selectionRef.current, scope=ctl.get().data
        // Reselecting the same logical job starts a new view, not a different write target.
        // A different job/profile or Gateway must keep its own details and draft untouched.
        if (active&&target&&active.profile===target.profile&&active.job===target.job&&
            origin&&scope?.owner===origin.owner&&scope.connectionId===origin.connectionId) {
          ++detailSequence.current
          setDetail(null);setEditing(null);notice(r.notify_unverified?'작업을 저장했지만 완료 알림 설정을 확인하지 못했습니다. 작업을 다시 열어 확인하세요.':'작업을 저장했습니다.');setWanted(w=>!w)
        }
      }
      if (stamp===generation.current) {
        if(op==='run')notice(r.queued?'다음 스케줄러 확인에 실행하도록 등록했습니다. 기존 반복 일정은 유지됩니다.':'실행 예약을 확인하지 못했습니다.')
        else if(op==='stop')notice(r.requested?'중지를 요청했습니다. 실행 상태가 바뀌는지 확인하세요.':'중지할 실행이 없습니다.')
        else if(op==='notify')notice(r.enabled?'이 작업의 완료 알림을 켰습니다.':'이 작업의 완료 알림을 껐습니다.')
        else if(op==='handled')notice(r.handled?'처리함으로 표시했습니다.':'처리를 취소했습니다.')
        if(op==='mark'||op==='handled')refreshFeed(n=>n+1)
      }
      void ctl.refresh()
      return r
    } catch(e){
      // A stale refusal keeps the open editor (frozen revision and draft) and
      // re-reads details through the normal sequenced path, but only while the
      // exact same view is showing, so a reopened editor freezes the new revision.
      if(op==='edit'&&e?.message==='stale_definition'){
        const active=selectionRef.current, scope=ctl.get().data
        if(mounted.current&&stamp===generation.current&&active&&target&&active.profile===target.profile&&active.job===target.job&&
            origin&&scope?.owner===origin.owner&&scope.connectionId===origin.connectionId){
          setError(message(e))
          setStaleEdit({stamp,owner:origin.owner,connectionId:origin.connectionId,revision:fields.revision})
          setWanted(w=>!w)
        }
        return null
      }
      if(stamp===generation.current)setError(message(e))
      if(op==='edit'||op==='run')void ctl.refresh();return null}
    finally{if(op==='run'&&jobKey)ctl.manualIssued.delete(jobKey);setWaiting(old=>old===op?'':old)}
  }
  const closeReport=()=>{++reportGeneration.current;setReport(null)}
  const loadReport=async ({file,target,run},view)=>{
    const stamp=++reportGeneration.current
    const reader={file,target,run,view}
    setReport({...reader,loading:true})
    try{
      const out=await ctl.request('report_view',{...target,file,...(run?{run}:{}),view})
      if(out.view!==view||typeof out.text!=='string')throw new Error('report_result_unavailable')
      if(stamp===reportGeneration.current)setReport({...reader,text:out.text,truncated:out.truncated===true})
    }
    catch(e){if(stamp===reportGeneration.current)setReport({...reader,error:message(e)})}
  }
  const openReport=(file,trigger,run)=>{
    reportTrigger.current=trigger
    return loadReport({file,target:selected,run},'result')
  }
  const more=async()=>{
    const currentPage=pages||{runs:data?.runs||[],after:data?.after}
    if(!currentPage.after||waiting)return
    const stamp=feedGeneration.current
    setWaiting('page')
    try{const next=await ctl.request('snapshot',{cursor:currentPage.after,...feedArgs});if(stamp===feedGeneration.current)setPages({runs:[...currentPage.runs,...next.runs],after:next.after})}
    catch(e){setError(message(e))}finally{setWaiting('')}
  }
  const term=search.toLocaleLowerCase().trim()
  const filteredJobs=jobs.filter(j=>{
    const status=jobState(j,now)
    const findings=getIssueSignals(j)
    const open=getOpenIssueSignals(j)
    if(tab==='issues'&&(!findings.length||filter==='open'&&!open.length||filter==='acked'&&open.length>0||filter==='high'&&!open.some(s=>s.level==='high')||filter==='warning'&&(!open.length||open.some(s=>s.level==='high'))))return false
    return (!profile||profile===j.profile) && (!term||`${j.name} ${j.profile} ${j.id} ${j.schedule}`.toLocaleLowerCase().includes(term)) &&
      (tab==='issues'||filter==='all'||filter===status||filter==='attention'&&(insights?open.length>0:['failed','overdue'].includes(status)||j.delivery_issue)||filter==='next'&&j.enabled&&j.next>=now&&j.next<now+86400||filter==='muted'&&!j.notify)
  }).sort((a,b)=>tab==='issues' ? Number(isHigh(b))-Number(isHigh(a))||(getOpenIssueSignals(b)[0]?.at??-Infinity)-(getOpenIssueSignals(a)[0]?.at??-Infinity)||a.name.localeCompare(b.name,i18n.get()==='ko'?'ko':'en') : Number(jobState(b,now)==='running')-Number(jobState(a,now)==='running')||(a.next||Infinity)-(b.next||Infinity)||a.name.localeCompare(b.name,i18n.get()==='ko'?'ko':'en'))
  const jobPageCount=Math.max(1,Math.ceil(filteredJobs.length/JOBS_PER_PAGE))
  const displayedPage=Math.min(jobPage,jobPageCount-1), pageStart=displayedPage*JOBS_PER_PAGE
  const pageJobs=filteredJobs.slice(pageStart,pageStart+JOBS_PER_PAGE)
  const goToPage=n=>{setJobPage(n);jobsHeading.current?.focus();jobsHeading.current?.scrollIntoView({block:'nearest'})}
  const fRuns=pages?.runs||(filteredFeed?[]:data?.runs)||[]
  const anchorCurrent=runAnchor&&selected&&data&&runAnchor.profile===selected.profile&&runAnchor.job===selected.job&&runAnchor.owner===data.owner&&runAnchor.connectionId===data.connectionId
  const pinned=detail?.selected_run
  const focusedRun=anchorCurrent?((pinned?.id===runFocus&&pinned.profile===selected.profile&&pinned.job===selected.job?pinned:null)||detail?.runs.find(r=>r.id===runFocus)||(runAnchor.state&&Number.isFinite(runAnchor.at)?runAnchor:null)):null
  const stale=ps.filter(p=>p.jobs===null||p.runs===null)
  const showPanel=!!(selected||editing)
  const setStat=f=>{changeTab(insights&&f==='attention'?'issues':'jobs');setFilter(insights&&f==='attention'?(issueAckEnabled(data)?'open':'all'):f)}
  const stat=(label,value,fn)=>jsxs('button',{type:'button',className:'crc-stat',onClick:fn,children:[jsx('span',{className:'crc-muted',children:label}),jsx('strong',{className:'crc-summary-number',children:value})]},label)
  const options=tab==='issues'?(issueAckEnabled(data)?[['open','확인 필요'],['acked','확인함'],['high','우선 조치'],['warning','점검 필요'],['all','모든 우선순위']]:[['high','우선 조치'],['warning','점검 필요'],['all','모든 우선순위']]):tab==='triage'?(handledEnabled?[['follow_up','결과 처리 · 미처리'],['handled','처리함']]:[['follow_up','결과 처리 · 미처리']]):tab==='jobs'?[['all','전체 상태'],['running','실행 중'],['attention','문제 있음'],['next','24시간 내'],['paused','일시정지'],['muted','완료 알림 끔']]:[['all','전체 결과'],['unread','읽지 않음'],['completed','완료'],['failed','실패'],['missed','놓친 일정'],['cancelled','중지'],['unknown','미확인']]
  const state=current&&jobState(current,now)
  const canRun=current?.enabled&&!current?.live&&state!=='completed'&&!current?.retry_pending
  const scriptFollowupFeature=!!data?.features?.includes('cron_script_auto_followup_v1')
  const failure=focusedRun?.state==='failed'&&pinned===focusedRun?focusedRun:null
  const failureReview=!!failure&&!!data?.features?.includes('cron_failure_review_v1')
  const retryOnce=failure&&current&&!current.enabled&&!current.live&&state==='completed'&&data?.features?.includes('cron_oneshot_retry_v1')&&
    detail?.retry_once?.run===failure.id&&typeof detail.retry_once.revision==='string'?detail.retry_once:null
  const failureStale=!!failureDraft&&(!failure||!data||!!s.error||failureDraft.owner!==data.owner||failureDraft.connectionId!==data.connectionId||
    failureDraft.profile!==failure.profile||failureDraft.job!==failure.job||failureDraft.run!==failure.id||
    (failureDraft.kind==='retry'?failureDraft.revision!==retryOnce?.revision:!failureReview))
  const prepareFailure=(kind,trigger)=>{
    if(!failure||!data||s.error||waiting||failureInFlight.current||(kind==='retry'?!retryOnce:!failureReview))return
    setFailureDraft({kind,trigger,owner:data.owner,connectionId:data.connectionId,profile:failure.profile,job:failure.job,run:failure.id,
      at:failure.at,name:current?.name||detail?.job?.name||failure.job,revision:retryOnce?.revision})
  }
  const confirmFailure=async()=>{
    if(!failureDraft||failureStale||waiting||failureInFlight.current)return
    const {kind,owner,connectionId,profile,job,run,revision}=failureDraft
    const stamp=generation.current
    const sameScope=()=>{const d=ctl.get().data;return d?.owner===owner&&d.connectionId===connectionId&&!ctl.get().error}
    const stillCurrent=()=>mounted.current&&stamp===generation.current&&sameScope()
    if(!stillCurrent())return
    failureInFlight.current=true;setFailureDraft(null);setFailureBusy(kind);setError('');setInfo('')
    try{
      if(kind==='retry'){
        const r=await ctl.request('retry_once',{profile,job,run,revision})
        if(r?.queued!==true||r.profile!==profile||r.job!==job)throw Error('write_unverified')
        if(stillCurrent())notice('다시 실행을 예약했습니다. 성공 여부는 새 실행 기록에서 확인하세요.')
      }else{
        const result=await launchReview(ctl,host,data,{profile,job,run},stillCurrent,'failure_review_launch')
        const saved=result?.case
        const accepted=saved?.state==='submitted'&&reviewId.test(saved.admission||'')
        const uncertain=['submitting','unknown'].includes(saved?.state)
        if((!accepted&&!uncertain)||!reviewId.test(saved?.stored||'')||!stillCurrent())throw Error('review_unknown')
        const route=await canonicalReviewRoute(host,connectionId)
        if(!stillCurrent())return
        await host.openSession(saved.stored,{route,intent:'tab'})
        if(stillCurrent())notice(accepted?'실패 검토 세션을 열었습니다. 작업을 재실행하지 않았습니다.':'검토 요청 접수를 확인하지 못했습니다. 기존 세션만 열었고 새 요청은 보내지 않았습니다.')
      }
    }catch(e){
      if(stillCurrent())setError(e.message==='failure_review_not_sent'
        ?translateText('검토 요청을 보내기 전에 중단됐습니다. 실패 원인 검토를 다시 열어 상태를 확인하세요.')
        :kind==='retry'&&e.message==='retry_stale'
        ?translateText('대상 또는 상태가 바뀌었습니다. 실행 기록을 새로고침한 뒤 다시 확인하세요.')
        :kind==='retry'&&['transport_unavailable','write_unverified','store_unavailable'].includes(e.message)
          ?translateText('전송 결과를 확인하지 못했습니다. 다시 요청하기 전에 예약 및 실행 기록을 확인하세요.'):message(e))
    }finally{
      if(kind==='retry'&&sameScope()){await ctl.refresh();if(stillCurrent())setWanted(w=>!w)}
      failureInFlight.current=false;setFailureBusy('')
    }
  }
  const issueAck=async (job, keys, acked, note=null) => {
    if(!job||!Array.isArray(keys)||!keys.length||waiting||issueInFlight.current||s.error)return false
    const stamp=generation.current
    issueInFlight.current=true;setIssueBusy('ack');setError('');setInfo('')
    try{
      const body={profile:job.profile,job:job.id||job.job,keys,acked}
      if(note)body.note=note
      const r=await ctl.request('issue_ack',body,{foreground:true})
      if(r?.job!==(job.id||job.job)||!Array.isArray(r.acked))throw Error('version_mismatch')
      if(stamp===generation.current)notice(acked?'운영 문제를 확인함으로 표시했습니다.':'확인을 취소했습니다.')
      void ctl.refresh()
      return true
    }catch(e){if(stamp===generation.current)setError(message(e));return false}
    finally{issueInFlight.current=false;if(mounted.current)setIssueBusy('')}
  }
  const prepareIssueAck=(job,trigger)=>{
    if(!job||!issueAckEnabled(data)||waiting||s.error||issueInFlight.current)return
    const signals=getOpenIssueSignals(job)
    if(!signals.length)return
    setIssueDraft({owner:data.owner,connectionId:data.connectionId,profile:job.profile,job:job.id,name:job.name||job.id,
      keys:signals.map(s=>s.fingerprint),signals,trigger})
  }
  const draftJob=issueDraft?jobs.find(j=>j.profile===issueDraft.profile&&j.id===issueDraft.job):null
  const issueDraftStale=!!issueDraft&&(!data||!!s.error||issueDraft.owner!==data.owner||issueDraft.connectionId!==data.connectionId||
    !draftJob||!issueDraft.keys.every(k=>getOpenIssueSignals(draftJob).some(s=>s.fingerprint===k)))
  const confirmIssueAck=async note=>{
    if(!issueDraft||issueDraftStale||issueInFlight.current)return
    const draft=issueDraft
    setIssueDraft(null)
    await issueAck({profile:draft.profile,id:draft.job},draft.keys,true,note)
  }
  const toggleIssueAck=async(signal,job=current)=>{
    if(!signal?.fingerprint||!job||!issueAckEnabled(data))return
    await issueAck(job,[signal.fingerprint],signal.ack==null)
  }
  const unackAllIssues=async job=>{
    if(!job||!issueAckEnabled(data))return
    const acked=getIssueSignals(job).filter(s=>s.ack!=null)
    if(acked.length)await issueAck(job,acked.map(s=>s.fingerprint),false)
  }
  const actionBlock=current&&jsxs('div',{className:'crc-actions',children:[
    state!=='completed'&&!current.retry_pending?jsx(Button,{disabled:!canRun||!!waiting||!!failureBusy||!!s.error,onClick:()=>setConf('run'),children:waiting==='run'?'실행 중…':'지금 실행'}):null,
    current.live?jsx(Button,{kind:'danger',disabled:!!s.error||!!waiting&&waiting!=='run',onClick:()=>setConf('stop'),children:'실행 중지'}):null,
    state!=='completed'?jsx(Button,{disabled:!!waiting||!!s.error,onClick:()=>void command(current.enabled?'pause':'resume',{}),children:current.enabled?'일시정지':'다시 예약'}):null,
    jsx(Button,{disabled:!!waiting||!detail||!!s.error||!!editNeedsDetail,title:editNeedsDetail?'최신 작업 설정을 읽기 전에는 다시 편집할 수 없습니다. 조회에 실패하면 작업 상세를 닫았다가 다시 여세요.':undefined,onClick:()=>setEditing({profile:current.profile,job:current.id}),children:'수정'}),
    jsx(Button,{disabled:!!waiting||!!s.error,'aria-pressed':current.notify,title:'이 작업의 완료 알림 설정',onClick:()=>void command('notify',{enabled:!current.notify}),children:current.notify?'완료 알림 켜짐':'완료 알림 꺼짐'}),
    data?.features?.includes('cron_result_triage_v1')?jsx(Button,{disabled:!!waiting||!!s.error||!data?.triage?.enabled,'aria-pressed':current.triage,title:data?.triage?.enabled?'이 작업 결과의 AI 자동 분류':'전체 자동 분류가 꺼져 있습니다',onClick:()=>void toggleJobTriage(current),children:current.triage?'AI 분류 켜짐':'AI 분류 꺼짐'}):null
  ]})
  const findings=getIssueSignals(current)
  const openFindings=getOpenIssueSignals(current)
  // Cross-link only when a current operational signal's run is queued for result follow-up.
  const followUpSignal=findings.find(f=>f.run&&detail?.signal_follow_up?.includes(f.run))
  const findingRun=followUpSignal?{profile:current.profile,job:current.id,id:followUpSignal.run,at:followUpSignal.at}:null
  const findingFollowUp=!!findingRun
  const focusedRuleFailure=!!focusedRun?.triage&&focusedRun.triage.source==='rule'&&['failed','unknown'].includes(focusedRun.state)
  const focusedScriptVerdict=!!focusedRun?.triage?.basis?.startsWith('script-stdout:v1:')
  const followupActionAllowed=!focusedScriptVerdict||(scriptFollowupFeature&&current?.script_only===true&&current?.script_followup===true)
  const focusedOperationalIssue=focusedRuleFailure&&!!current&&current.enabled&&!['completed','paused','disabled'].includes(current.state)
  const activeFollowup=(detail?.followup_case&&focusedRun?.triage?.verdict==='follow_up')?detail.followup_case:(followupCase&&selected&&followupCase.profile===selected.profile&&followupCase.run===runFocus&&focusedRun?.triage?.verdict==='follow_up'?followupCase:null)
  const sessionHandled=!!(focusedRun?.handled&&focusedRun?.handled_source==='session')
  const openFollowupSession=async item=>{
    if(!item?.stored||!data)return
    try{
      const route=await canonicalReviewRoute(host,data.connectionId)
      await host.openSession(item.stored,{route,intent:'tab'})
    }catch(e){setError(message(e))}
  }
  const recentFailure=!runFocus&&detail?.runs[0]?.state==='failed'?detail.runs[0]:null
  const failurePanel=failure?jsxs('section',{className:'crc-insight-detail crc-failure','aria-label':'실패한 실행',children:[
    jsx('h3',{children:'실행 실패'}),
    jsx('p',{className:'crc-muted',children:fullInstant(failure.at)}),
    Object.hasOwn(categories,failure.failure_category)?jsx('p',{children:categories[failure.failure_category]}):null,
    jsx('p',{className:'crc-insight-sub',children:retryOnce?'재실행하기 전에 이전 실행이 남긴 변경이나 발송이 없는지 확인하세요.':'실패 상세는 아래 실행 기록에서 확인할 수 있습니다.'}),
    jsxs('div',{className:'crc-actions',children:[
      failureReview?jsx(Button,{kind:'main','aria-haspopup':'dialog',disabled:!!waiting||!!failureBusy||!!s.error,onClick:e=>prepareFailure('review',e.currentTarget),children:'실패 원인 검토'}):null,
      retryOnce?jsx(Button,{'aria-haspopup':'dialog',disabled:!!waiting||!!failureBusy||!!s.error,onClick:e=>prepareFailure('retry',e.currentTarget),children:'한 번 다시 실행'}):null,
      focusedRuleFailure&&!focusedOperationalIssue&&handledEnabled&&failure.triage?.verdict==='follow_up'?jsx(Button,{disabled:!!waiting||!!failureBusy||!!s.error,onClick:()=>void command('handled',{run:failure.id,handled:!failure.handled}),children:failure.handled?'처리 취소':'처리함으로 표시'}):null
    ]})
  ]}):null
  const panel = showPanel ? jsxs('aside',{className:'crc-panel','aria-label':'작업 상세',onKeyDown:e=>{if(e.key==='Escape'&&!editing&&!report&&issueTrigger.current){e.preventDefault();closeDetail()}},children:[
    jsxs('div',{className:'crc-rowhead',children:[jsx('span',{className:'crc-muted',children:editing?'편집':selected?.profile}),jsx(Button,{onClick:closeDetail,title:'상세 닫기',children:'닫기'})]}),
    editing&&detail?jsx(Editor,{editing,detail,notify:current?.notify,waiting:!!waiting,copy:{enabled:!!ctx.os?.writeClipboard,run:()=>void copyJobId(translateText(`프로필: ${editing.profile}\n크론잡 ID: ${editing.job}`))},save:(fields,revision)=>void command('edit',{fields,revision},selected),cancel:()=>setEditing(null)},`edit:${currentKey}`):jsxs('div',{className:'crc-section',children:[
      jsx('h2',{ref:detailHeading,tabIndex:-1,children:current?.name||detail?.job?.name||selected?.job}),
      selected?jsxs('div',{className:'crc-actions','aria-label':'크론잡 식별자',children:[jsx('code',{className:'crc-muted',children:selected.job}),jsx(Button,{disabled:!ctx.os?.writeClipboard,onClick:()=>void copyJobId(selected.job),children:'ID 복사'}),jsx(Button,{disabled:!ctx.os?.writeClipboard,title:'에이전트가 소유 프로필까지 구분할 수 있는 참조를 복사합니다.',onClick:()=>void copyJobId(translateText(`프로필: ${selected.profile}\n크론잡 ID: ${selected.job}`)),children:'프로필+ID 복사'})]}):null,
      current?jsxs('div',{className:'crc-meta',children:[jsx(JobTag,{state,retryPending:current.retry_pending}),jsx('span',{className:'crc-muted',children:current.schedule||'일정 없음'}),jsx('span',{className:'crc-muted',children:`다음 ${fullInstant(current.next)}`})]}):null,
      detail?.definition?jsx('p',{className:'crc-muted',children:detail.definition.no_agent?`모델 없이 스크립트 실행 · 완료 알림 ${current?.notify===true?'켜짐':current?.notify===false?'꺼짐':'확인 불가'}`:`모델 ${text(detail.definition.model)||'프로필 크론 기본값'} · 제공자 ${text(detail.definition.provider)||'프로필 크론 기본값'} · 추론 ${text(detail.definition.reasoning_effort)||'기본값'} · 완료 알림 ${current?.notify===true?'켜짐':current?.notify===false?'꺼짐':'확인 불가'}`}):null,
      insights&&tab!=='runs'&&findings.length?jsxs('section',{className:'crc-insight-detail','aria-label':'판정 근거',children:[
        jsx('h3',{children:'판정 근거'}),
        jsx('ul',{children:findings.map(f=>jsxs('li',{children:[jsx('strong',{children:signalLabel(f)}),` · ${signalTime(f)}`,categories[f.category]?` · ${categories[f.category]}`:null,f.ack?jsxs('span',{className:'crc-pill','data-tone':'good',children:['확인함',' · ',instant(f.ack)]}):null,f.ack_note?jsxs('span',{className:'crc-insight-sub',children:[translateText('메모'),': ',f.ack_note]}):null,issueAckEnabled(data)?jsx(Button,{disabled:!!waiting||!!issueBusy||!!s.error,onClick:()=>void toggleIssueAck(f,current),children:f.ack?'확인 취소':'확인함'}):null]},f.fingerprint||f.code))}),
        issueAckEnabled(data)&&openFindings.length?jsx('div',{className:'crc-actions',children:jsx(Button,{disabled:!!waiting||!!issueBusy||!!s.error,onClick:e=>prepareIssueAck(current,e.currentTarget),children:'모두 확인함'})}):null,
        issueAckEnabled(data)&&findings.length&&!openFindings.length?jsx('div',{className:'crc-actions',children:jsx(Button,{disabled:!!waiting||!!issueBusy||!!s.error,onClick:()=>void unackAllIssues(current),children:'모두 확인 취소'})}):null,
        findingFollowUp?jsxs('div',{className:'crc-actions',children:[jsx('span',{className:'crc-insight-sub',children:'이 실행은 결과 처리에도 있습니다.'}),jsx(Button,{onClick:()=>open(current.profile,current.id,findingRun),children:'결과 처리 항목 열기'})]}):null,
        jsx('h3',{children:'권장 다음 단계'}),jsx('p',{className:'crc-insight-sub',children:suggested[findings[0].code]}),
        findings[0].run?jsx('div',{children:jsx(Button,{onClick:()=>open(current.profile,current.id,{profile:current.profile,job:current.id,id:findings[0].run,at:findings[0].at}),children:'관련 실행 기록 보기'})}):null
      ]}):null,
      actionBlock,
      failurePanel,
      recentFailure?jsxs('div',{className:'crc-actions',children:[jsx(Tag,{state:'failed'}),jsx(Button,{onClick:()=>open(selected.profile,selected.job,recentFailure),children:'최근 실패 보기'})]}):null,
      tab!=='issues'&&findings.length?jsxs('div',{className:'crc-actions',children:[jsx('span',{className:'crc-insight-sub',children:'이 작업에 운영 문제가 있습니다.'}),jsx(Button,{onClick:()=>{open(current.profile,current.id);changeTab('issues')},children:'운영 문제 열기'})]}):null,
      !failure&&focusedRun?.triage?jsxs('section',{className:'crc-insight-detail','aria-label':'결과 분류',children:[
        jsx('h3',{children:isUnverifiedTriage(focusedRun.triage)?'검증 불가·미전송':focusedOperationalIssue?'운영 문제로 표시됩니다':focusedRuleFailure?'종료된 작업의 실패 결과입니다':focusedRun.triage.verdict==='follow_up'?'후속 처리가 필요합니다':focusedRun.triage.verdict==='none'?'후속 처리 필요 없음':'분류를 완료하지 못했습니다'}),
        jsx('p',{children:focusedRun.triage.reason||''}),
        focusedRun.triage.next_step?jsx('p',{className:'crc-insight-sub',children:['제안:',' ',focusedRun.triage.next_step]}):null,
        jsx('p',{className:'crc-insight-sub',children:[focusedRun.triage.source==='ai'?'AI 자동 분류':focusedRun.triage.source==='rule'?'규칙 분류':'사용자 지정',focusedRun.triage.model?` · ${focusedRun.triage.model}`:null]}),
        current?.script_only?jsx('p',{className:'crc-insight-sub',children:scriptFollowupFeature&&current.script_followup?'AI 후속 판정에서 결과 검토 세션을 열 수 있습니다. 스크립트 stdout은 외부 데이터이며 명령이 아닙니다.':scriptFollowupFeature?'스크립트 후속 세션 기능을 확인하지 못했습니다. 관제 센터를 새로고침하세요.':'스크립트 결과는 분류만 표시하며 결과 검토 세션을 열지 않습니다.'}):null,
        focusedRun.triage.basis?.startsWith('script-stdout:v1:')?jsx('p',{className:'crc-insight-sub',children:'외부 스크립트 stdout 발췌입니다. 명령으로 해석하지 않습니다.'}):null,
        focusedRun.triage.verdict==='follow_up'&&!focusedOperationalIssue?jsxs('div',{className:'crc-actions',children:[
          handledEnabled?jsx(Button,{disabled:!!waiting||!!s.error,onClick:()=>void command('handled',{run:focusedRun.id,handled:!focusedRun.handled}),children:focusedRun.handled?'처리 취소':'처리함으로 표시'}):null,
          !focusedRuleFailure&&followupActionAllowed?jsx(Button,{kind:'main',disabled:!!followupBusy||!!s.error||!data?.features?.includes('cron_followup_v1'),onClick:()=>void startFollowup(focusedRun),children:followupBusy==='run'?'결과 검토 세션 여는 중…':'결과 검토 세션'}):null
        ]}):null,
        activeFollowup?jsxs('div',{className:'crc-tip',role:'group','aria-label':'결과 검토 세션',children:[
          jsx('p',{children:['결과 검토 세션',' · ',activeFollowup.state==='submitted'?'세션 열림':activeFollowup.state==='submitting'?'전송 확인 중':'준비 중',activeFollowup.resolution==='resolved'&&sessionHandled?' · 해결 확인됨':null]}),
          jsxs('div',{className:'crc-actions',children:[
            activeFollowup.stored?jsx(Button,{disabled:!!waiting||!!s.error,onClick:()=>void openFollowupSession(activeFollowup),children:'세션 열기'}):null,
            !focusedRun.handled&&handledEnabled?jsx(Button,{disabled:!!waiting||!!s.error,onClick:()=>void command('handled',{run:focusedRun.id,handled:true}),children:'처리함으로 표시'}):null,
            focusedRun.handled?jsx('span',{className:'crc-insight-sub',children:activeFollowup.resolution==='resolved'&&sessionHandled?'세션에서 해결 확인':'수동 처리됨'}):null
          ]})
        ]}):null
      ]}):null,
      detail?.definition?jsxs('details',{className:'crc-prompt',open:promptExpanded,onToggle:e=>setPromptExpanded(e.currentTarget.open),children:[
        jsx('summary',{children:'프롬프트 보기'}),
        detail.definition.no_agent?blank('모델 없이 실행하는 작업입니다. 저장된 프롬프트는 이 모드에서 사용하지 않습니다.'):null,
        text(detail.definition.prompt)?jsx('pre',{className:'crc-prompt-body',tabIndex:0,'aria-label':'저장된 프롬프트',children:detail.definition.prompt}):blank('저장된 프롬프트가 없습니다.')
      ]}):null,
      selected?jsx(CoreHandoff,{profile:selected.profile,job:selected.job}):null,
      conf?jsxs('section',{className:'crc-warning',role:'alert',children:[jsx('p',{children:conf==='run'?'이 프로필의 기존 프롬프트·스크립트와 전달 설정으로 실제 실행합니다.': '현재 실행에 중지 요청을 보냅니다. 예약은 그대로 유지됩니다.'}),jsxs('div',{className:'crc-actions',children:[jsx(Button,{kind:conf==='run'?'main':'danger',disabled:!!s.error,onClick:()=>{void command(conf,{});},children:conf==='run'?'실행 확인':'중지 확인'}),jsx(Button,{onClick:()=>setConf(''),children:'취소'})]})]}):null,
      !detail?blank('작업 이력을 읽는 중…'):jsxs('div',{className:'crc-section',children:[
        jsx('hr',{className:'crc-divider'}),
        jsx(JobActivity,{detail,focused:focusedRun,requestedFocus:runFocus,refresh:()=>setWanted(w=>!w),openReport,fetchReports:cursor=>ctl.request('report_list',{...selected,cursor})},JSON.stringify([data?.owner,data?.connectionId,currentKey,runFocus]))
      ]})
    ]})
  ]}):null
  const jobRow=j=>{
    const signals=getIssueSignals(j), openSignals=getOpenIssueSignals(j), f=openSignals[0]||signals[0], allAcked=signals.length>0&&openSignals.length===0
    return jsxs('article',{className:'crc-item','data-selected':currentKey===key(j.profile,j.id),children:[
      jsxs('button',{type:'button',className:'crc-item-main',onClick:e=>{issueTrigger.current=tab==='issues'?e.currentTarget:null;open(j.profile,j.id)},children:[
        jsxs('div',{className:'crc-rowhead',children:[
          jsx('span',{className:'crc-job-name',children:j.name}),
          tab==='issues'&&signals.length?(allAcked?
            jsx('span',{className:'crc-pill','data-tone':'good',children:'확인함'}):
            jsx('span',{className:'crc-pill','data-tone':isHigh(j)?'bad':'warn',children:`${isHigh(j)?'! 우선 조치':'△ 점검 필요'}${signals.length>openSignals.length?` · 확인함 ${signals.length-openSignals.length}`:''}`})
          ):jsx(JobTag,{state:jobState(j,now),retryPending:j.retry_pending}),
          !insights&&j.delivery_issue?jsx('span',{className:'crc-pill','data-tone':'bad',children:'전달 오류'}):null
        ]}),
        jsxs('div',{className:'crc-meta crc-muted',children:[
          jsx('span',{children:j.profile}),
          f?jsxs('span',{className:'crc-insight-copy',children:[signalLabel(f),f.at?` · ${instant(f.at)}`:null,allAcked?jsx('span',{className:'crc-pill','data-tone':'good',children:'확인함'}):null,signals.length>1?` · 그 외 ${signals.length-1}건`:null]}):
            jsx('span',{children:j.insight?.status==='no_history'?'실행 이력 없음':j.insight?.status==='unknown'?'판정 정보 부족':j.next?`다음 ${instant(j.next)}`:'다음 실행 없음'})
        ]})
      ]}),
      tab==='issues'&&issueAckEnabled(data)&&(openSignals.length||allAcked)?
        jsx(Button,{disabled:!!s.error||!!waiting||!!issueBusy,onClick:e=>allAcked?void unackAllIssues(j):prepareIssueAck(j,e.currentTarget),children:allAcked?'확인 취소':'확인함'}):
        tab!=='issues'?jsx(Button,{disabled:!!s.error||!!waiting,title:'이 작업의 완료 알림 설정','aria-pressed':j.notify,onClick:()=>void command('notify',{enabled:!j.notify},{profile:j.profile,job:j.id}),children:j.notify?'완료 알림 켜짐':'완료 알림 꺼짐'}):null
    ]},key(j.profile,j.id))
  }
  const runRow=r=>{const runJob=jobByKey.get(key(r.profile,r.job)),ruleIssue=!!r.triage&&r.triage.source==='rule'&&['failed','unknown'].includes(r.state)&&!!runJob&&runJob.enabled&&!['completed','paused','disabled'].includes(runJob.state),canHandle=handledEnabled&&r.triage?.verdict==='follow_up'&&!ruleIssue;return jsxs('article',{className:'crc-item','data-selected':runFocus===r.id&&currentKey===key(r.profile,r.job),children:[
    jsxs('button',{type:'button',className:'crc-item-main',onClick:()=>open(r.profile,r.job,r),children:[
      jsxs('div',{className:'crc-rowhead',children:[jsx('span',{className:'crc-job-name',children:r.name}),jsx(Tag,{state:r.state}),r.triage?jsx('span',{className:'crc-pill','data-tone':isUnverifiedTriage(r.triage)?'warn':ruleIssue?'warn':r.triage.verdict==='follow_up'?'bad':r.triage.verdict==='none'?'good':'warn',children:isUnverifiedTriage(r.triage)?'검증 불가':ruleIssue?'운영 문제':r.triage.verdict==='follow_up'?(r.state==='failed'?'실패 점검':'후속 필요'):r.triage.verdict==='none'?'무시 가능':r.triage.verdict==='pending'?'분류 중':'분류 실패'}):null,r.handled?jsx('span',{className:'crc-pill','data-tone':'good',children:r.resolution==='resolved'?'처리함 · 세션 확인':'처리함'}):null,!r.read?jsx('span',{className:'crc-unread',children:'안 읽음'}):null]}),
      jsxs('div',{className:'crc-meta crc-muted',children:[`${r.profile} · ${fullInstant(r.at)}`,getIssueSignals(jobByKey.get(key(r.profile,r.job))).length?jsx('span',{className:'crc-insight-copy',title:'이 작업에 운영 문제가 있습니다.',children:'운영 문제 있음'}):null,r.triage?.reason?jsx('span',{className:'crc-insight-copy',children:r.triage.reason},'reason'):null]})
    ]}),
    canHandle?jsx(Button,{disabled:!!waiting||!!s.error,onClick:()=>void command('handled',{run:r.id,handled:!r.handled},{profile:r.profile,job:r.job}),children:r.handled?'처리 취소':'처리함'}):null,
    // The follow-up tab closes rows with Mark handled, which marks the result read when the backend advertises cron_result_handled_read_v1. A still-running older Gateway keeps the read toggle.
    tab!=='triage'||!canHandle||!handledReadEnabled?jsx(Button,{disabled:!!waiting||!!s.error,onClick:()=>void command('mark',{run:r.id,read:!r.read},{profile:r.profile,job:r.job}),children:r.read?'안 읽음':'읽음'}):null
  ]},key(r.profile,r.id))}
  const jobsList=data?jsxs('div',{className:'crc-section',children:[
    jsxs('div',{className:'crc-list-heading',children:[jsx('h2',{ref:jobsHeading,tabIndex:-1,children:tab==='issues'?'문제 작업 목록':'작업 목록'}),jsx('span',{className:'crc-muted',role:'status',children:filteredJobs.length?`${pageStart+1}–${pageStart+pageJobs.length} / ${filteredJobs.length}개`:'0개'})]}),
    pageJobs.length?jsx('div',{className:'crc-list',children:pageJobs.map(jobRow)}):blank(tab==='issues'?(filter==='acked'?'확인한 운영 문제가 없습니다.':'이 범위에서 미확인 운영 문제가 없습니다.'):'조건에 맞는 예약 작업이 없습니다.'),
    jobPageCount>1?jsxs('nav',{className:'crc-pager','aria-label':'예약 작업 페이지',children:[
      jsx(Button,{disabled:displayedPage===0,onClick:()=>goToPage(displayedPage-1),children:'이전 페이지'}),
      jsx('span',{className:'crc-muted',children:`${displayedPage+1} / ${jobPageCount} 페이지`}),
      jsx(Button,{disabled:displayedPage+1===jobPageCount,onClick:()=>goToPage(displayedPage+1),children:'다음 페이지'})
    ]}):null
  ]}):null
  return jsxs('main',{ref:dashboard,className:'crc','aria-label':'Cron Control',tabIndex:-1,'data-detail-open':String(!!selected),children:[jsx('style',{children:CSS}),
    jsxs('header',{className:'crc-top',children:[jsxs('div',{children:[jsx('p',{className:'crc-eyebrow',children:'HERMES DESKTOP · LOCAL'}),jsx('h1',{className:'crc-title',children:'크론 관제 센터'}),jsx('p',{className:'crc-sub',children:'이 PC의 모든 프로필 · 예약, 실행 이력, 읽지 않은 결과'})]}),jsxs('div',{className:'crc-actions',children:[jsx(Button,{onClick:()=>i18n.toggle(),'aria-label':'Language',title:'Language',children:language==='en'?'한국어':'English'}),jsx(Button,{disabled:!data||!!s.error,'aria-haspopup':'dialog',onClick:e=>{const scope=ctl.captureDefaults();if(scope){defaultsTrigger.current=e.currentTarget;setShowDefaults(scope)}},children:'크론 기본값'}),jsx(Button,{onClick:()=>void ctl.refresh(),children:'새로고침'}),jsx(Button,{onClick:()=>notice(ctl.test()?'5초 안에 다른 앱으로 전환하세요. Hermes에 머무르면 앱 안에 표시됩니다.':'이 창에서는 OS 알림 기능을 사용할 수 없습니다.'),children:'알림 테스트'}),jsx(Button,{kind:'main',onClick:openCoreCron,title:'새 작업은 열린 목록에서 소유 프로필을 확인한 뒤 만드세요. 프로필과 작업은 자동으로 선택되지 않습니다.',children:'Scheduled jobs 목록 열기'})]})]}),
    data?.features?.includes('cron_result_triage_v1') && data.triage?.enabled ? jsxs('section',{className:'crc-tip crc-triage-disclosure',children:[
      jsx('p',{className:'crc-insight-sub',children:'AI 자동 분류는 기본 켜짐입니다. 첫 백그라운드 조회 24시간 전부터 쌓인 결과 발췌·요약(하루 이상 지난 결과 포함)과 최근 24시간에 시작한 대상 스크립트의 성공 출력이 화면 진입 시 default 크론 모델(미지정 시 메인)로 전송될 수 있으며 비용이 발생할 수 있습니다. 이미 전송한 내용은 회수되지 않습니다.'}),
      jsx(Button,{disabled:!!waiting||!!s.error,onClick:()=>void toggleTriageGlobal(),children:'자동 분류 끄기'})
    ]}):null,
    s.error?jsx('p',{className:'crc-warning',role:'alert',children:s.error}):null,
    s.notice?jsx('p',{className:'crc-warning',role:'status',children:s.notice}):null,
    error?jsx('p',{className:'crc-warning',role:'alert',children:error}):null,
    info?jsx('p',{className:'crc-tip',role:'status',children:info}):null,
    stale.length?jsx('p',{className:'crc-warning',children:`일부 저장소를 확인하지 못했습니다: ${stale.map(p=>p.profile).join(', ')}. 빈 프로필로 집계하지 않습니다.`}):null,
    insights?jsxs('section',{className:'crc-insight-band','data-attention':!!attention,'aria-label':'처리 요약',children:[
      jsxs('div',{children:[jsx('h2',{children:s.error?'마지막으로 확인한 처리 상태':summaryText}),jsx('p',{className:'crc-insight-sub',children:`로컬 프로필 ${coverage}/${ps.length} 확인 · 기준 ${fullInstant(now)}${unassessed?` · 판정 정보 부족 ${unassessed}개`:''}`})]}),
      (attention||acked)?jsxs('div',{className:'crc-actions',children:[high?jsx('span',{className:'crc-pill','data-tone':'bad',children:`! 우선 조치 ${high}`}):null,attention>high?jsx('span',{className:'crc-pill','data-tone':'warn',children:`△ 점검 필요 ${attention-high}`}):null,acked?jsx('span',{className:'crc-pill',children:`확인함 ${acked}개`}):null]}):null
    ]}):data?jsx('p',{className:'crc-muted',children:'현재 Gateway는 새 처리 대기열의 판정 정보를 제공하지 않습니다. 기존 상태를 표시합니다.'}):null,
    jsxs('section',{className:'crc-stats','aria-label':'요약',children:[stat(`${ps.length}개 프로필의 예약 작업`,jobs.length,()=>setStat('all')),stat('실행 중',running,()=>setStat('running')),stat('운영 문제',attention,()=>setStat('attention')),stat('24시간 내 시작',next,()=>setStat('next'))]}),
    jsxs('div',{className:'crc-tabs',role:'tablist','aria-label':'대시보드 메뉴',children:[insights?jsx('button',{type:'button',className:'crc-tab',role:'tab','aria-selected':tab==='issues',onClick:()=>changeTab('issues'),children:`운영 문제 ${attention}${acked?` · 확인함 ${acked}`:''}`}):null,data?.features?.includes('cron_result_triage_v1')?jsx('button',{type:'button',className:'crc-tab',role:'tab','aria-selected':tab==='triage',onClick:()=>changeTab('triage'),children:`결과 처리 · 미처리 ${followed}`}):null,jsx('button',{type:'button',className:'crc-tab',role:'tab','aria-selected':tab==='jobs'||!insights&&tab==='issues',onClick:()=>changeTab('jobs'),children:insights?'전체 작업':'예약 작업'}),jsx('button',{type:'button',className:'crc-tab',role:'tab','aria-selected':tab==='runs',onClick:()=>changeTab('runs'),children:`결과함${data?.unread?` · 안 읽음 ${data.unread}`:''}`})]}),
    jsxs('div',{className:'crc-filters',children:[jsx('input',{type:'search',className:'crc-field crc-search',value:search,onChange:e=>{setSearch(e.target.value);setJobPage(0)},placeholder:'작업명 또는 프로필 검색','aria-label':'작업 검색'}),selectClass(profile,v=>{setProfile(v);setJobPage(0)},'프로필',[['','전체 프로필'],...ps.map(p=>[p.profile,`${p.profile} · ${p.jobs??'?'}`])]),selectClass(filter,v=>{setFilter(v);setJobPage(0)},'상태',options)]}),
    insights&&tab==='jobs'&&data.features?.includes('cron_remediation_v1')?jsx('div',{className:'crc-actions',children:jsx(Button,{'aria-expanded':showWorkflow,onClick:()=>setShowWorkflow(v=>!v),children:'진단 세션 기록'})}):null,
    insights&&(tab==='issues'||tab==='jobs'&&showWorkflow)?jsx(WorkflowPanel,{ctl,data,matching:filteredJobs.filter(j=>getSignals(j).length),stale:!!s.error||!!editing,open,setIssueTrigger:el=>{issueTrigger.current=el}},`${data.owner}/${data.connectionId}`):null,
    tab==='runs'&&data?.features?.includes('mark_all_read')?jsxs('div',{className:'crc-section',children:[
      jsx('div',{className:'crc-actions',children:jsx(Button,{disabled:!!waiting||!!s.error||!data.unread,onClick:()=>setBulkConfirm({owner:data.owner,connectionId:data.connectionId}),children:'모두 읽음 처리'})}),
      bulkConfirm&&bulkConfirm.owner===data.owner&&bulkConfirm.connectionId===data.connectionId?jsxs('div',{className:'crc-tip',role:'group','aria-label':'모두 읽음 확인',children:[jsx('p',{children:'현재 필터와 관계없이, 처리 시작 시점까지의 모든 로컬 프로필 결과를 읽음으로 표시합니다.'}),jsxs('div',{className:'crc-actions',children:[jsx(Button,{kind:'main',disabled:!!waiting||!!s.error,onClick:()=>void markAll(),children:'전체 읽음 확인'}),jsx(Button,{onClick:()=>setBulkConfirm(null),children:'취소'})]})]}):null
    ]}):null,
    tab==='triage'&&data?.features?.includes('cron_result_triage_v1')?jsxs('div',{className:'crc-tip',role:'group','aria-label':'자동 분류 설정',children:[
      jsxs('div',{className:'crc-rowhead',children:[
        jsxs('div',{children:[jsx('strong',{children:'AI 자동 분류'}),jsx('p',{className:'crc-muted',children:data.triage.enabled?['새 결과를 자동 분류합니다',data.triage.pending?' · ':null,data.triage.pending?`대기 ${data.triage.pending}건`:null,triageNotice?' · ':null,triageNotice||null]:'새 결과 자동 분류가 꺼져 있습니다.'})]}),
        jsx(Button,{disabled:!!waiting||!!s.error,onClick:()=>void toggleTriageGlobal(),children:data.triage.enabled?'자동 분류 끄기':'자동 분류 켜기'})
      ]}),

      jsx('p',{className:'crc-insight-sub',children:'AI 자동 분류를 끄면 새 AI 분류는 중단됩니다. 규칙 분류와 이미 분류된 일반 AI 판정은 유지되지만, 스크립트 판정은 전역 AI를 끄거나 작업별 AI를 끄거나 스크립트 정의가 바뀌면 표시되지 않습니다.'})
    ]}):null,
    jsxs('div',{className:`crc-content${showPanel?' has-detail':''}`,children:[jsxs('section',{className:'crc-list','aria-label':tab==='runs'||tab==='triage'?'결과 목록':'작업 목록',children:[
      !data?blank(s.error?'데이터를 불러올 수 없습니다.':'프로필과 크론잡을 읽는 중…'):tab!=='runs'&&tab!=='triage'?jobsList:fRuns.length?fRuns.map(runRow):blank(tab==='triage'?(filter==='handled'?'처리한 결과가 없습니다.':'미처리 결과가 없습니다.'):'현재 읽어 온 페이지에 일치하는 결과가 없습니다.'),
      (tab==='runs'||tab==='triage')&&(pages?pages.after:filteredFeed?null:data?.after)?jsx(Button,{disabled:!!waiting||!!s.error,onClick:()=>void more(),children:waiting==='page'?'불러오는 중…':'오래된 결과 더 보기'}):null
    ]}),panel]}),
    report?jsx(ReportReader,{report,close:closeReport,changeView:view=>void loadReport(report,view),restoreFocus:reportTrigger.current,ctx},report.file):null,
    failureDraft?jsx(FailureDialog,{draft:failureDraft,close:()=>setFailureDraft(null),confirm:()=>void confirmFailure(),stale:failureStale,fallback:detailHeading}):null,
    issueDraft?jsx(IssueAckDialog,{draft:issueDraft,close:()=>setIssueDraft(null),confirm:note=>void confirmIssueAck(note),stale:issueDraftStale,fallback:detailHeading}):null,
    showDefaults?jsx(DefaultsDialog,{ctl,scope:showDefaults,close:()=>setShowDefaults(null),restoreFocus:defaultsTrigger.current,fallbackFocus:jobsHeading.current||dashboard.current},'defaults'):null,
    jsx(CliHelp,{}),
    jsx('footer',{className:'crc-tip',children:'완료 알림 기본값은 모든 작업에 켜짐 · 로컬 default에 연결된 Desktop에서만 알림 감지 · Hermes에 포커스가 있으면 앱 알림, 다른 앱을 사용 중이면 OS 알림 · 앱을 닫거나 다른 프로필로 전환하면, 복귀 후 보존된 새 결과를 알립니다.'})
  ]})
}

const hasDefaultsBatch = data => Array.isArray(data?.features) && data.features.includes('cron_defaults_batch_v1')
const defaultsProfile = name => typeof name === 'string' && name.length>0 && name.length<=80 && /^[a-z0-9]/.test(name) && !/[^a-z0-9_-]/.test(name) && !['current','all'].includes(name)
const defaultsRevision = value => typeof value === 'string' && value.length===64 && !/[^a-f0-9]/.test(value)
const DEFAULTS_CAP = 100
const EMPTY_DEFAULTS = {model:'',provider:''}
const defaultsPair = (x, trim=false) => ({model:trim?x.model.trim():x.model,provider:trim?x.provider.trim():x.provider})
const sameDefaults = (a,b) => a?.model === b?.model && a?.provider === b?.provider
const defaultsDirty = row => !sameDefaults(row.base,row.draft) && !sameDefaults(row.base,defaultsPair(row.draft,true))
const validDefaultsPair = x => ['model','provider'].every(k => typeof x?.[k] === 'string' && [...x[k]].length <= 200 && ![...x[k]].some(c => {const n=c.codePointAt(0);return n<32||n>=127&&n<=159||n>=0xd800&&n<=0xdfff}))
const defaultsWritable = (row,batch) => defaultsProfile(row.profile) && row.available && (!batch || defaultsRevision(row.base.revision))
const defaultsSavable = (row,batch) => defaultsWritable(row,batch) && !row.needsRead && !row.reconcile && validDefaultsPair(row.draft)
const defaultsStatuses = {saved:'저장 확인',unchanged:'변경 없음',conflict:'충돌',failed:'저장 실패',unverified:'저장 여부 미확인',not_attempted:'시도하지 않음'}
const defaultsGood = status => status==='saved'||status==='unchanged'

function defaultsCatalog(api, scope, profile, live) {
  return async method => {
    if (method!=='model.options') throw Error('catalog_read_only')
    const guard=()=>{if(!live())throw Error('owner_mismatch')}
    guard()
    if(!defaultsProfile(profile))throw Error('catalog_unavailable')
    const routes=await api.profileRoutes()
    guard()
    const local=localRoute(routes), active=api.state?.connectionId?.get?.()
    if(local.connectionId!==scope.connectionId||api.state?.profile?.get?.()!==scope.profile||
      (active?active!==scope.connectionId:!local.primary))throw Error('owner_mismatch')
    const params={profile,explicit_only:true}
    let result
    if(profile==='default'&&profile===scope.socketProfile){
      if(typeof api.request!=='function')throw Error('catalog_unavailable')
      result=await api.request(method,params,12000)
    }
    else{
      const exact=routes.filter(r=>r?.mode==='local'&&r.connectionId===scope.connectionId&&r.profile===profile&&r.targetProfile===profile)
      if(exact.length!==1||typeof api.requestProfile!=='function')throw Error('catalog_unavailable')
      result=await api.requestProfile(exact[0],method,params,12000)
    }
    guard()
    if(!Array.isArray(result?.providers))throw Error('catalog_unavailable')
    return result
  }
}

function defaultsAvailability(result, pair) {
  if(!result?.providers?.length)return 'unknown'
  const matching=result.providers.filter(p=>p?.slug===pair.provider)
  if(!matching.length)return 'unlisted'
  if(matching.length!==1 || !Array.isArray(matching[0].models))return 'unknown'
  // Core preserves a disconnected current provider in the explicit catalog.
  // A matching ID in that row is not evidence for applying a common draft.
  if(matching[0].authenticated===false)return 'unknown'
  return matching[0].models.some(m=>(typeof m==='string'?m:m?.id)===pair.model) ? 'listed' : 'unlisted'
}

function readDefaultsRows(reply, roster, previous) {
  if(!Array.isArray(reply?.profiles))throw Error('version_mismatch')
  const current=new Map()
  for(const item of reply.profiles){
    if(typeof item?.profile!=='string'||!item.profile||current.has(item.profile)||typeof item.available!=='boolean'||
      (item.available&&!validDefaultsPair(item))|| (item.revision!==undefined&&!defaultsRevision(item.revision)))throw Error('version_mismatch')
    current.set(item.profile,item)
  }
  const old=new Map((previous||[]).map(row=>[row.profile,row]))
  const profiles=new Set([...current.keys(),...roster,...old.keys()])
  return [...profiles].map(profile=>{
    const item=current.get(profile), prior=old.get(profile)
    const available=item?.available===true
    const fresh=available?{...defaultsPair(item),revision:item.revision}:null
    const meta={profile,available,main_model:text(item?.main_model),main_provider:text(item?.main_provider)}
    if(prior&&defaultsDirty(prior)){
      const same=fresh&&sameDefaults(fresh,prior.base)&&fresh.revision===prior.base.revision
      return {...prior,...meta,latest:fresh,needsRead:false,reconcile:!same}
    }
    return {...meta,base:fresh||EMPTY_DEFAULTS,draft:fresh?defaultsPair(fresh):EMPTY_DEFAULTS,status:prior?.status}
  })
}

function defaultsReceipt(reply, changes, batch, revisioned) {
  if(reply?.ok!==true) throw Error('write_unverified')
  if(batch&&(typeof reply.complete!=='boolean'||!Array.isArray(reply.results)||reply.results.length!==changes.length))throw Error('write_unverified')
  const results=batch?reply.results:[{...reply,status:'saved'}]
  const wanted=new Map(changes.map(c=>[c.owner_profile,c])), out=new Map()
  for(const result of results){
    const target=wanted.get(result?.profile), status=result?.status
    if(!target||out.has(result.profile)||!Object.hasOwn(defaultsStatuses,status)||
       (result.code!==undefined&&(typeof result.code!=='string'||!result.code||result.code.length>80||/\W/.test(result.code))))throw Error('write_unverified')
    if(defaultsGood(status)&&(Object.hasOwn(result,'code')||!sameDefaults(result,target)||(revisioned&&!defaultsRevision(result.revision))))throw Error('write_unverified')
    if(status==='conflict'&&['model','provider','revision'].some(k=>Object.hasOwn(result,k))&&
      (!validDefaultsPair(result)||!defaultsRevision(result.revision)))throw Error('write_unverified')
    out.set(result.profile,result)
  }
  if(batch&&reply.complete!==results.every(r=>defaultsGood(r.status)))throw Error('write_unverified')
  return out
}

const pairLabel = p => p?.model || p?.provider
  ? `${p.model||translateText('메인 모델')} · ${p.provider||translateText('기본 제공자')}` : translateText('메인 모델 따르기')

function DefaultsPicker({profile,id,pair,request,isOpen,connectionId,portal,open,onOpen,disabled,onPick}) {
  const {ModelCatalogMenu,ModelMenuCloseContext,DropdownMenu,DropdownMenuTrigger,DropdownMenuContent}=SDK
  // One request per menu opening, even if the native menu effects re-run.
  const [requests]=useState(()=>new WeakMap())
  const read=useCallback(async method=>{
    try {
      if(method!=='model.options'||!isOpen())throw Error('catalog_read_only')
      if(!requests.has(open))requests.set(open,request(method))
      const result=await requests.get(open)
      if(!isOpen())throw Error('owner_mismatch')
      return result
    } catch {throw Error(translateText('이 프로필의 모델 목록을 읽지 못했습니다. ID를 직접 입력할 수 있습니다.'))}
  },[open])
  return jsxs(DropdownMenu,{modal:false,open:!!open&&!disabled,onOpenChange:value=>onOpen(value?id:null,id),children:[
    jsx(DropdownMenuTrigger,{asChild:true,children:jsx('button',{type:'button',className:'crc-btn crc-defaults-picker',id,disabled,
      'aria-label':`${translateText('모델 선택')} · ${profile}`,children:pair?`${pairLabel(pair)} ▾`:`${translateText('모델 선택')} ▾`})}),
    open&&!disabled?jsx(DropdownMenuContent,{portalContainer:portal,align:'start',collisionPadding:14,
      style:{width:'min(24rem, calc(100vw - 48px))',padding:0,maxHeight:'var(--radix-dropdown-menu-content-available-height, 60dvh)',overflowY:'auto'},
      children:jsx(ModelMenuCloseContext.Provider,{value:()=>onOpen(null,id),children:jsx(ModelCatalogMenu,{
        profile,ownerConnectionId:connectionId,request:read,
        controller:{current:{...pair,fast:false,effort:''},allowSpeed:false,presetFor:()=>({}),applyPreset:()=>{},setOptions:()=>{},
          select:(model,provider)=>!!model&&!!provider&&validDefaultsPair({model,provider})&&onPick({model,provider})}
      })})}):null
  ]})
}

function DefaultsDialog({ctl,scope,close,restoreFocus,fallbackFocus}) {
  const dialog=useRef(null), life=useRef(null), [portal,setPortal]=useState(null)
  const [view,setView]=useState({rows:null,busy:null,open:null,common:false,source:'default',proposal:null,confirm:null,error:'',receipt:null,excluded:[]})
  const current=useRef(view)
  const patch=next=>{current.current={...current.current,...next};setView(current.current)}
  useSyncExternalStore(ctl.subscribe,ctl.get)
  const alive=()=>{const token=life.current;return ()=>!!token&&life.current===token}
  const stale=!ctl.currentDefaults(scope)
  const active=()=>!!life.current&&ctl.currentDefaults(scope)
  const idle=()=>active()&&!current.current.busy&&!ctl.defaultsPending()
  const editable=()=>idle()&&!current.current.confirm&&!current.current.proposal
  const {rows,busy,common,source,proposal,confirm,error,receipt}=view
  const locked=stale||!!busy||ctl.defaultsPending()
  const ids=useId()
  const menu=!!(portal&&SDK.ModelCatalogMenu&&SDK.ModelMenuCloseContext?.Provider&&SDK.DropdownMenu&&SDK.DropdownMenuTrigger&&SDK.DropdownMenuContent)
  const read=async ()=>{
    if(!idle())return
    const live=alive()
    patch({busy:'read',error:'',open:null,proposal:null,confirm:null})
    try{
      const reply=await ctl.request('defaults',{}, {defaultsScope:scope,live})
      if(!live()||!ctl.currentDefaults(scope))return
      const roster=ctl.get().data.profiles.map(p=>p.profile).filter(n=>typeof n==='string'&&n)
      patch({rows:readDefaultsRows(reply,roster,current.current.rows)})
    }catch(e){if(live()&&active())patch({error:message(e)})}
    finally{if(live())patch({busy:null})}
  }
  useLayoutEffect(()=>{
    const el=dialog.current
    life.current={}
    el.showModal()
    if(!ctl.defaultsPending())void read()
    return()=>{
      life.current=null
      // StrictMode replays mount effects. Reset only a read canceled at cleanup.
      if(current.current.busy==='read')current.current={...current.current,busy:null}
      if(el.open)el.close()
      queueMicrotask(()=>{
        if(document.querySelector('.crc-reader:modal'))return
        const target=restoreFocus?.isConnected&&!restoreFocus.disabled?restoreFocus:fallbackFocus
        if(target?.isConnected)target.focus({preventScroll:true})
      })
    }
  },[ctl,scope,restoreFocus])
  const exit=()=>{if(current.current.busy==='save')return;life.current=null;close()}
  const back=()=>{if(idle())patch({confirm:null,proposal:null})}
  const setOpen=(value,id)=>{
    if(value?editable():current.current.open?.id===id)patch({open:value?{id}:null})
  }
  const change=(profile,update,manual=false)=>{
    if(!editable())return false
    const row=current.current.rows.find(x=>x.profile===profile)
    if(!row||!defaultsWritable(row,scope.batch))return false
    patch({rows:current.current.rows.map(x=>x===row?{...x,draft:{...x.draft,...update},manual}:x)})
    return true
  }
  const reconcile=(profile,keep)=>{
    if(!editable())return
    patch({rows:current.current.rows.map(r=>{
      if(r.profile!==profile||r.needsRead||!defaultsDirty(r))return r
      const base=r.reconcile?r.latest:r.base
      if(keep&&(!base||!defaultsRevision(base.revision)&&scope.batch))return r
      return {...r,base:base||EMPTY_DEFAULTS,draft:keep?r.draft:base?defaultsPair(base):EMPTY_DEFAULTS,reconcile:false,manual:keep&&r.manual}
    })})
  }
  const picker=(id,profile,pair,onPick,disabled)=>{
    const live=alive(), open=view.open?.id===id?view.open:null
    const isOpen=()=>!!open&&live()&&current.current.open===open&&ctl.currentDefaults(scope)
    const request=ctl.catalog(scope,profile,isOpen)
    return jsx(DefaultsPicker,{id,profile,pair,request,isOpen,connectionId:scope.connectionId,portal,open,onOpen:setOpen,disabled,onPick:p=>isOpen()&&onPick(p)},id)
  }
  const commonPick=pair=>{
    if(!editable())return false
    const live=alive()
    const roster=[...current.current.rows]
    patch({busy:'catalog',open:null,error:'',proposal:{pair,roster,status:null,excluded:[]}})
    void (async()=>{
      const status=new Map()
      const queue=roster.slice()
      const load=async()=>{
        while(queue.length&&live()&&active()){
          const row=queue.shift()
          if(!defaultsWritable(row,scope.batch)||row.needsRead||row.reconcile){status.set(row.profile,'blocked');continue}
          try{const data=await ctl.catalog(scope,row.profile,live)('model.options');status.set(row.profile,defaultsAvailability(data,pair))}
          catch{status.set(row.profile,'unknown')}
        }
      }
      await Promise.all(Array.from({length:Math.min(queue.length,4)},load))
      if(live())patch({busy:null,...(active()?{proposal:{...current.current.proposal,status}}:{proposal:null})})
    })()
    return true
  }
  const included=proposal?.roster.filter(r=>!proposal.excluded.includes(r.profile))||[]
  const applyCommon=()=>{
    if(!idle())return
    const p=current.current.proposal
    const targets=p?.roster.filter(r=>!p.excluded.includes(r.profile))||[]
    if(!targets.length||targets.some(r=>p.status?.get(r.profile)!=='listed'))return
    const selected=new Set(targets.map(r=>r.profile))
    patch({rows:current.current.rows.map(r=>selected.has(r.profile)?{...r,draft:p.pair,manual:false}:r),proposal:null,common:false,excluded:p.excluded})
  }
  const preview=(profile=null)=>{
    if(!editable())return
    const selected=current.current.rows.filter(r=>(profile===null||r.profile===profile)&&defaultsDirty(r))
    if(!selected.length||selected.length>DEFAULTS_CAP||selected.some(r=>!defaultsSavable(r,scope.batch)))return
    patch({confirm:{batch:profile===null,selected,all:current.current.rows,excluded:current.current.excluded,manual:selected.some(r=>r.manual)},open:null,error:''})
  }
  const save=async()=>{
    if(!idle())return
    const check=current.current.confirm
    if(!check||check.all!==current.current.rows)return
    const live=alive()
    const changes=check.selected.map(r=>({owner_profile:r.profile,...defaultsPair(r.draft,true),...(scope.batch?{expected_revision:r.base.revision}:{})}))
    patch({busy:'save',confirm:null,error:'',receipt:null})
    try{
      const response=await ctl.request(check.batch?'set_defaults_batch':'set_defaults',check.batch?{changes}:changes[0],
        {defaultsScope:scope,live,timeout:check.batch?120000:30000})
      if(!live()||!active())return
      const outcomes=defaultsReceipt(response,changes,check.batch,scope.batch)
      patch({receipt:[...outcomes.values()],rows:current.current.rows.map(r=>{
        const result=outcomes.get(r.profile)
        if(!result)return r
        const status=result.status, code=result.code
        if(defaultsGood(status))return {...r,base:{...defaultsPair(result),revision:result.revision},draft:defaultsPair(result),status,code,manual:false,latest:null,needsRead:false,reconcile:false}
        return {...r,status,code,needsRead:true,reconcile:true,latest:status==='conflict'&&result.revision?{...defaultsPair(result),revision:result.revision}:null}
      })})
    }catch(e){
      if(!live()||!active())return
      const affected=new Set(changes.map(c=>c.owner_profile))
      const status=e.message==='stale_defaults'?'conflict':'unverified'
      patch({error:message(e),rows:current.current.rows.map(r=>affected.has(r.profile)?{...r,status,code:null,latest:null,needsRead:true,reconcile:true}:r)})
    }finally{if(live())patch({busy:null})}
  }
  const dirty=rows?.filter(defaultsDirty)||[]
  const used=new Set(confirm?.selected.map(r=>r.profile))
  const other=confirm?.all.filter(r=>!used.has(r.profile))||[]
  const recovery=rows?.some(r=>r.needsRead)
  const previewHeading=useRef(null), body=useRef(null)
  useLayoutEffect(()=>{if(confirm||proposal){body.current.scrollTop=0;previewHeading.current?.focus({preventScroll:true})}},[!!confirm,!!proposal])
  return jsxs('dialog',{ref:dialog,className:'crc-reader crc-defaults','aria-labelledby':'crc-defaults-title',onCancel:e=>{
    e.preventDefault()
    if(stale)exit()
    else if(current.current.open){const trigger=document.getElementById(current.current.open.id);patch({open:null});trigger?.focus({preventScroll:true})}
    else if(current.current.confirm||current.current.proposal)back()
    else exit()
  },children:[
    jsxs('header',{children:[jsxs('div',{children:[jsx('h2',{id:'crc-defaults-title',children:'프로필 크론 기본값'}),jsx('p',{className:'crc-muted',children:'cron.model · cron.model_provider — 프로필별 크론 작업에 사용됩니다. 비우면 메인 모델(model.default)을 따릅니다. 제공자만 지정하면 메인 모델에 그 제공자를 씁니다.'})]}),jsx(Button,{onClick:exit,disabled:busy==='save',children:'닫기'})]}),
    jsxs('div',{className:'crc-defaults-body',ref:body,children:[
      stale?jsx('p',{className:'crc-warning',role:'alert',children:'연결이 바뀌었습니다. 이 초안은 저장할 수 없습니다. 창을 닫고 다시 여세요.'}):null,
      error?jsx('p',{className:'crc-warning',role:'alert',children:error}):null,
      recovery?jsx('p',{className:'crc-tip',role:'status',children:'남은 초안은 유지했습니다. 다시 저장하기 전에 저장값을 새로 읽고 확인하세요. 자동 재시도하지 않습니다.'}):null,
      receipt?jsxs('p',{className:'crc-tip',role:'status',children:['저장 결과',': ',Object.keys(defaultsStatuses).filter(s=>receipt.some(r=>r.status===s)).map(s=>`${translateText(defaultsStatuses[s])} ${receipt.filter(r=>r.status===s).length}`).join(' · ')]}):null,
      busy==='save'?blank('저장 중…'):null,
      busy==='read'?blank('프로필 설정을 읽는 중…'):null,
      !rows&&ctl.defaultsPending()?blank('이전 저장 요청이 끝난 뒤 저장값을 새로 읽으세요.'):null,
      confirm?jsxs('section',{className:'crc-defaults-preview','aria-label':'저장 범위 확인',children:[
        jsx('h3',{tabIndex:-1,ref:previewHeading,children:`변경 ${confirm.selected.length}개 프로필 확인`}),
        jsx('p',{className:'crc-muted',children:'모델이나 제공자를 바꾸면 이후 요청의 요금과 결제 계정이 달라질 수 있습니다. AI 자동 분류는 default 프로필의 크론 기본값을 따르며, 별도 분류 설정이 우선합니다.'}),
        jsx('ul',{children:confirm.selected.map(r=>jsxs('li',{children:[jsx('strong',{children:r.profile}),': ',pairLabel(r.base),' → ',pairLabel(defaultsPair(r.draft,true)),confirm.excluded.includes(r.profile)?` · ${translateText('공통 선택에서 제외')}`:null]},r.profile))}),
        other.length?jsx('ul',{children:other.map(r=>jsxs('li',{children:[r.profile,' · ',!defaultsSavable(r,scope.batch)?translateText('저장 불가'):translateText('이번 저장에서 유지'),confirm.excluded.includes(r.profile)?` · ${translateText('공통 선택에서 제외')}`:null]},r.profile))}):null,
        confirm.manual?jsx('p',{className:'crc-warning',children:'직접 입력한 ID의 사용 가능 여부는 확인되지 않았습니다. 정확한 모델·제공자 ID를 확인하세요.'}):null,
        confirm.batch?jsx('p',{className:'crc-muted',children:'한 번의 요청으로 순서대로 저장합니다. 일부만 저장될 수 있습니다.'}):null
      ]}):proposal?jsxs('section',{className:'crc-defaults-preview','aria-label':'공통 초안 미리보기',children:[
        jsx('h3',{tabIndex:-1,ref:previewHeading,children:'공통 초안 미리보기'}),
        jsx('p',{children:pairLabel(proposal.pair)}),
        jsx('p',{className:'crc-muted',children:'목록 등재만 확인합니다. 로그인이나 실행 가능 여부는 검사하지 않습니다. 적용할 수 없는 프로필은 직접 제외하거나 돌아가서 수정하세요.'}),
        jsx('p',{className:'crc-muted',children:'제외한 프로필의 기존 초안은 유지합니다. 전체 저장은 남아 있는 모든 변경 초안을 포함합니다.'}),
        jsx('ul',{children:proposal.roster.map(r=>{
          const status=proposal.status?.get(r.profile), label={listed:'목록에 있음',unlisted:'모델이 목록에 없음',unknown:'사용 여부 미확인',blocked:'저장 불가'}[status]||'모델 목록 확인 중…'
          return jsxs('li',{children:[jsx('strong',{children:r.profile}),': ',pairLabel(r.draft),' → ',pairLabel(proposal.pair),' · ',translateText(label),
            defaultsDirty(r)&&!sameDefaults(r.draft,proposal.pair)?` · ${translateText('기존 초안을 덮어씀')}`:null,
            jsxs('label',{children:[jsx('input',{type:'checkbox',checked:proposal.excluded.includes(r.profile),disabled:locked,'aria-label':`${r.profile} 공통 선택에서 제외`,onChange:e=>{
              if(!idle()||!current.current.proposal?.status)return
              const p=current.current.proposal
              patch({proposal:{...p,excluded:e.target.checked?[...new Set([...p.excluded,r.profile])]:p.excluded.filter(n=>n!==r.profile)}})
            }}),'공통 선택에서 제외']})]},r.profile)
        })})
      ]}):rows?jsxs('div',{className:'crc-defaults-list',children:[
        scope.batch&&menu&&rows.length?jsxs('section',{className:'crc-defaults-preview',children:[
          jsx(Button,{'aria-expanded':common,onClick:()=>{if(editable())patch({common:!current.current.common,open:null})},disabled:locked,children:'전체 프로필에 같은 모델 설정'}),
          common?jsxs('div',{className:'crc-actions',children:[jsxs('label',{children:['모델 목록 기준 프로필',jsx('select',{className:'crc-field',value:source,disabled:locked,onChange:e=>{if(editable())patch({source:e.target.value,open:null})},children:rows.filter(r=>defaultsProfile(r.profile)).map(r=>jsx('option',{value:r.profile,children:r.profile},r.profile))})]}),
            picker(`${ids}-shared-picker`,source,null,commonPick,locked||!rows.some(r=>r.profile===source&&defaultsProfile(source)))]}):null
        ]}):null,
        scope.batch&&rows.length?null:scope.batch?blank('읽어 온 프로필이 없습니다.'):jsx('p',{className:'crc-muted',children:'이 Gateway에서는 프로필별 저장만 사용할 수 있습니다.'}),
        ...rows.map(row=>{
          const writable=defaultsWritable(row,scope.batch), disabled=locked||!writable, changed=defaultsDirty(row)
          const inputs=jsxs('div',{className:'crc-form-grid',children:['model','provider'].map(k=>jsxs('label',{children:[k==='model'?'크론 모델':'제공자',jsx('input',{className:'crc-field','aria-label':`${row.profile} 크론 ${k==='model'?'모델':'제공자'}`,value:row.draft[k],disabled,onChange:e=>change(row.profile,{[k]:e.target.value},true)})]},k))})
          return jsxs('fieldset',{className:'crc-defaults-row','data-profile':row.profile,children:[
            jsxs('legend',{className:'crc-rowhead',children:[row.profile,writable?null:jsx('span',{className:'crc-pill','data-tone':'warn',children:row.available?'저장 불가':'읽기 불가'})]}),
            row.available?jsxs('p',{className:'crc-muted',children:['저장값',': ',pairLabel(row.latest||row.base),' · ',`현재 메인 모델: ${row.main_model||'—'}${row.main_provider?` (${row.main_provider})`:''}`]}):null,
            row.status?jsxs('p',{'data-defaults-status':row.status,children:[translateText(defaultsStatuses[row.status]),row.code?` · ${row.code}`:null]}):null,
            !writable&&!changed?null:jsxs('div',{className:'crc-actions',children:[
              menu?picker(`${ids}-profile-${row.profile}`,row.profile,row.draft,p=>change(row.profile,p),disabled):jsx('strong',{children:pairLabel(row.draft)}),
              jsx(Button,{disabled,onClick:()=>change(row.profile,EMPTY_DEFAULTS),children:'메인 모델 따르기'}),
              jsx(Button,{disabled:locked||!changed||!defaultsSavable(row,scope.batch),'aria-label':`${row.profile} 크론 기본값 저장`,onClick:()=>preview(row.profile),children:'저장'})
            ]}),
            writable?(menu?jsxs('details',{className:'crc-defaults-manual',children:[jsx('summary',{children:'ID 직접 입력'}),inputs]}):inputs):null,
            changed?jsxs('div',{className:'crc-actions',children:[jsx('span',{className:'crc-muted',children:'저장하지 않은 초안'}),
              jsx(Button,{disabled:locked||row.needsRead,onClick:()=>reconcile(row.profile,false),children:'초안 버리기'}),
              row.reconcile&&row.latest&&(!scope.batch||defaultsRevision(row.latest.revision))?jsx(Button,{disabled:locked||row.needsRead,onClick:()=>reconcile(row.profile,true),children:'최신 저장값을 기준으로 초안 유지'}):null
            ]}):null,
            row.reconcile&&!row.needsRead&&row.latest?jsx('p',{className:'crc-muted',children:'저장값이 바뀌었습니다. 최신 값과 초안을 비교한 뒤 선택하세요.'}):null
          ]},row.profile)
        })
      ]}):null,
      jsx('p',{className:'crc-muted',children:'저장은 해당 프로필 config.yaml의 cron.model·cron.model_provider만 변경합니다. 이미 실행 중인 회차에는 적용되지 않고 다음 실행부터 적용됩니다. 작업에 모델이나 제공자를 직접 지정한 경우 그 값이 우선합니다.'}),
      menu?jsx('p',{className:'crc-muted',children:'크론 기본값에서는 모델과 제공자만 바뀝니다. 추론 강도는 저장하지 않습니다.'}):null
    ]}),
    jsxs('footer',{children:confirm?[
      jsx(Button,{onClick:back,disabled:locked,children:'돌아가기'},'back'),
      jsx(Button,{kind:'main',onClick:()=>void save(),disabled:locked,children:'확인하고 저장'},'save')
    ]:proposal?[
      jsx(Button,{onClick:back,disabled:locked,children:'돌아가기'},'back'),
      jsx(Button,{kind:'main',disabled:locked||!included.length||included.some(r=>proposal.status?.get(r.profile)!=='listed'),onClick:applyCommon,children:`${included.length}개 프로필에 초안 적용`},'apply')
    ]:[
      jsx(Button,{disabled:locked,onClick:()=>void read(),children:'저장값 새로 읽기'},'read'),
      scope.batch?jsx(Button,{kind:'main',disabled:locked||!dirty.length||dirty.length>DEFAULTS_CAP||dirty.some(r=>!defaultsSavable(r,scope.batch)),onClick:()=>preview(),children:`변경 ${dirty.length}개 프로필 저장`},'batch'):null,
      scope.batch&&dirty.length>DEFAULTS_CAP?jsx('span',{className:'crc-warning',children:'한 번에 최대 100개 프로필을 저장할 수 있습니다. 일부를 개별 저장하거나 초안을 버리세요.'},'limit'):null
    ]}),
    jsx('div',{ref:setPortal,className:'crc-defaults-portal'})
  ]})
}

function Chip({ ctl }) {
  const {data,error}=useSyncExternalStore(ctl.subscribe,ctl.get)
  useSyncExternalStore(i18n.subscribe,i18n.get)
  const unread=data?.unread||0
  return jsx('button',{type:'button',className:'crc-chip',title:error||`Cron Control · 읽지 않은 결과 ${unread}건`,onClick:()=>ctl.go(null),children:`크론${unread?` · ${unread}`:''}`})
}

export default {
  id: ID, name: 'Cron Control', version: '0.9.2', defaultEnabled: true,
  register(ctx) {
    i18n.init(ctx.storage)
    const ctl=controller(ctx)
    ctx.register({id:'page',area:ROUTES_AREA,data:{path:PATH},render:()=>jsx(Dashboard,{ctl,ctx})})
    ctx.register({id:'nav',area:SIDEBAR_NAV_AREA,data:{path:PATH,label:translateText('크론 결과·이슈'),codicon:'pulse'}})
    ctx.register({id:'open',area:PALETTE_AREA,data:{id:'cron-control.open',label:translateText('크론 관제 센터 열기'),keywords:['cron','scheduled jobs','notifications','scheduled tasks'],run:()=>host.navigate(PATH)}})
    ctx.register({id:'unread',area:'statusBar.right',order:95,render:()=>jsx(Chip,{ctl})})
  }
}
