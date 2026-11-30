export const views=[['monitor','요청 모니터'],['analytics','통계 분석'],['tools','응답·테스트'],['replay','Replay'],['security','보안·운영']] as const;
export type View=typeof views[number][0];
export type Theme='system'|'dark'|'light';
export function themePreference(value:unknown):Theme{return value==='dark'||value==='light'?value:'system';}
export function resolvedTheme(theme:Theme,prefersDark:boolean){return theme==='system'?(prefersDark?'dark':'light'):theme;}
export function nextTab(index:number,key:string,count:number){if(key==='Home')return 0;if(key==='End')return count-1;if(key==='ArrowRight')return (index+1)%count;if(key==='ArrowLeft')return (index+count-1)%count;return index;}
const messages:Record<string,string>={UNAUTHORIZED:'관리 키가 만료되었거나 폐기됐습니다. 다시 로그인하세요.',NOT_FOUND:'대상이 없거나 접근 권한이 없습니다.',ENDPOINT_NOT_FOUND:'수신 Endpoint가 없거나 만료·비활성 상태입니다.',ADMIN_REQUIRED:'관리자만 사용할 수 있는 기능입니다.',INVALID_INPUT:'입력값과 날짜 범위를 확인하세요.',STORAGE_UNAVAILABLE:'저장소에 연결할 수 없습니다. 잠시 후 다시 시도하세요.',ENDPOINT_STORAGE_LIMIT:'보관 한도에 도달했습니다. 기록을 정리하거나 한도를 조정하세요.',ENDPOINT_RATE_LIMIT:'Endpoint 수신 한도에 도달했습니다. 잠시 후 다시 시도하세요.',REPLAY_JOB_QUOTA:'Replay 작업이 1000개에 도달했습니다. 종료된 작업 이력을 정리하세요.',REPLAY_IN_PROGRESS:'진행 중 Replay를 취소하거나 종료된 후 삭제하세요.',REPLAY_NOT_CANCELLABLE:'실행 중이거나 종료된 Replay는 취소할 수 없습니다.',IDEMPOTENCY_KEY_CONFLICT:'같은 실행 키가 다른 요청에 사용됐습니다. 새 실행을 선택하세요.',BOOTSTRAP_ACCOUNT_PROTECTED:'기본 관리자 키는 환경 설정에서 변경해야 합니다.'};
export class ApiFailure extends Error {constructor(public code:string,public status:number,public retryAfter:number|null){super(messages[code]??(status===429?`요청 한도를 초과했습니다.${retryAfter?` ${retryAfter}초 후 다시 시도하세요.`:' 잠시 후 다시 시도하세요.'}`:status>=500?'서버가 응답하지 않습니다. 잠시 후 다시 시도하세요.':`요청을 처리할 수 없습니다. (HTTP ${status})`));}}
export async function readApiResponse(response:Response):Promise<unknown>{
 const text=await response.text();let data:unknown;
 try{data=text?JSON.parse(text):null;}catch{if(response.ok)throw new ApiFailure('INVALID_RESPONSE',502,null);}
 if(!response.ok){const error=data&&typeof data==='object'&&'error' in data?data.error:null;const code=error&&typeof error==='object'&&'code' in error&&typeof error.code==='string'?error.code:'HTTP_ERROR';const retry=Number(response.headers.get('retry-after'));throw new ApiFailure(code,response.status,Number.isFinite(retry)&&retry>0?Math.ceil(retry):null);}
 return data;
}
