import React,{useState,useEffect,useCallback,useRef,lazy,memo,Suspense,useMemo} from 'react';
import {createRoot} from 'react-dom/client';
import {Radio,Plus,Copy,RefreshCw,ArrowDownLeft,Shield,Inbox,LogOut,Menu} from 'lucide-react';
import './style.css';
import {useRealtime,connectionLabels} from './useRealtime';
import {RequestInspector} from './RequestInspector';
const EndpointTools=lazy(()=>import('./EndpointTools').then(module=>({default:memo(module.EndpointTools)})));
const ReplayCenter=lazy(()=>import('./ReplayCenter').then(module=>({default:memo(module.ReplayCenter)})));
const SecurityCenter=lazy(()=>import('./SecurityCenter').then(module=>({default:memo(module.SecurityCenter)})));
const AnalyticsPanel=lazy(()=>import('./AnalyticsPanel').then(module=>({default:memo(module.AnalyticsPanel)})));
import {RequestFilters} from './RequestFilters';
import {emptyFilters,filterParams,type Filters,type Endpoint,type Capture} from './types';
import {views,nextTab,readApiResponse,type View} from './consolePolicy';
import {useTheme,initializeTheme} from './useTheme';
const Inspector=memo(RequestInspector);
type CapturePage={items:Capture[];total:number;pageSize:number};
function App(){
 const [theme,setTheme]=useTheme();
 const [view,setView]=useState<View>('monitor'),[visited,setVisited]=useState<Partial<Record<View,boolean>>>({monitor:true}),[endpointSearch,setEndpointSearch]=useState(''),[endpointLimit,setEndpointLimit]=useState(40),[navOpen,setNavOpen]=useState(false);
 const keyRef=useRef(''),monitorDirty=useRef(false),metadataDirty=useRef(false);
 function navigate(next:View){setVisited(previous=>({...previous,[next]:true}));setView(next);}
 function tabKey(event:React.KeyboardEvent){if(!['ArrowRight','ArrowLeft','Home','End'].includes(event.key))return;event.preventDefault();const allowed=views.filter(([id])=>active||!['tools','replay'].includes(id));const next=allowed[nextTab(allowed.findIndex(([id])=>id===view),event.key,allowed.length)][0];navigate(next);document.getElementById('tab-'+next)?.focus();}
 const [key,setKey]=useState(''),[draft,setDraft]=useState(''),[endpoints,setEndpoints]=useState<Endpoint[]>([]),[active,setActive]=useState(''),[items,setItems]=useState<Capture[]>([]),[total,setTotal]=useState(0),[page,setPage]=useState(1),[detail,setDetail]=useState<Capture|null>(null),[error,setError]=useState(''),[busy,setBusy]=useState(false),[name,setName]=useState(''),[notice,setNotice]=useState('');
 keyRef.current=key;
 const api=useCallback(async <T,>(path:string,options:RequestInit={}):Promise<T>=>{const r=await fetch('/api/v1'+path,{...options,headers:{'Content-Type':'application/json',Authorization:`Bearer ${key}`}});if(r.status===401&&keyRef.current===key){setFilters({...emptyFilters});setPage(1);setAnalyticsCapture(null);setNotice('');setKey('');setEndpoints([]);setItems([]);setDetail(null);setActive('');setView('monitor');setVisited({monitor:true});setEndpointSearch('');}return await readApiResponse(r) as T;},[key]);
 const [filters,setFilters]=useState<Filters>({...emptyFilters});
 const [analyticsCapture,setAnalyticsCapture]=useState<{id:string;endpointId:string}|null>(null);
 const generation=useRef(0);
 const selection=useRef(0);
 const load=useCallback(async(refreshEndpoints=false)=>{
  if(!key)return;
  const version=++generation.current;setBusy(true);
  try{
   if(refreshEndpoints||!active||metadataDirty.current){metadataDirty.current=false;const data=await api<{items:Endpoint[]}>('/endpoints');if(version!==generation.current)return;setEndpoints(data.items);if(!active||!data.items.some(item=>item.id===active)){setActive(data.items[0]?.id??'');setItems([]);setTotal(0);setError('');return;}}
   const list=await api<CapturePage>(`/endpoints/${active}/requests?${filterParams(filters,page)}`);
   if(version!==generation.current)return;
   const last=Math.max(1,Math.ceil(list.total/list.pageSize));if(page>last){setPage(last);return;}
   setItems(list.items);setTotal(list.total);setError('');
  }catch(e){if(version===generation.current)setError((e as Error).message);}
  finally{if(version===generation.current)setBusy(false);}
 },[api,key,active,page,filters]);
 useEffect(()=>{void load();return()=>{generation.current++;};},[load]);
 useEffect(()=>{selection.current++;setDetail(null);setItems([]);setTotal(0);},[active,key,filters,page]);
 useEffect(()=>{if(analyticsCapture&&analyticsCapture.endpointId===active){void inspect(analyticsCapture.id);setAnalyticsCapture(null);}},[analyticsCapture,active]);
 const liveRefresh=useCallback(async()=>{if(view==='monitor')await load();else monitorDirty.current=true;},[load,view]);
 const connection=useRealtime(key,active,liveRefresh);
 useEffect(()=>{if(view==='monitor'&&monitorDirty.current){monitorDirty.current=false;void load();}},[view,load]);
 useEffect(()=>{if(navOpen)document.querySelector<HTMLInputElement>('#endpoint-sidebar input')?.focus();},[navOpen]);
 const matches=useMemo(()=>endpoints.filter(item=>item.name.toLocaleLowerCase().includes(endpointSearch.toLocaleLowerCase())),[endpoints,endpointSearch]);
 const visibleEndpoints=matches.slice(0,endpointLimit);
 const openCapture=useCallback((id:string,endpointId:string)=>{metadataDirty.current=true;setActive(endpointId);setPage(1);setFilters({...emptyFilters});setAnalyticsCapture({id,endpointId});},[]);
 const changed=useCallback(async()=>{selection.current++;setDetail(null);await load(true);},[load]);
 const endpoint=endpoints.find(e=>e.id===active);const url=endpoint?`${window.location.origin}/h/${endpoint.publicToken}`:'';
 async function create(e:React.FormEvent){e.preventDefault();generation.current++;try{const item=await api<Endpoint>('/endpoints',{method:'POST',body:JSON.stringify({name})});generation.current++;setName('');setEndpointSearch('');setNavOpen(false);setEndpoints(previous=>[item,...previous]);setActive(item.id);setPage(1);setDetail(null);}catch(e){setError((e as Error).message);}}
 async function inspect(id:string){const version=++selection.current;navigate('monitor');try{const item=await api<Capture>('/requests/'+id);if(version===selection.current){setDetail(item);}}catch(e){if(version===selection.current)setError((e as Error).message);}}
 const copy=useCallback(async(value:string)=>{try{await navigator.clipboard.writeText(value);setNotice('클립보드에 복사했습니다.');}catch{setError('복사할 수 없습니다. URL을 직접 선택해 복사해 주세요.');}},[]);
 useEffect(()=>{if(!active&&['tools','replay'].includes(view))navigate('monitor');},[active,view]);
 const inspectStable=useCallback(async(id:string)=>{await inspect(id);},[api]);
 if(!key)return <div className="login"><label className="theme-control">화면 테마<select aria-label="화면 테마" value={theme} onChange={e=>setTheme(e.target.value as typeof theme)}><option value="system">시스템</option><option value="dark">Dark</option><option value="light">Light</option></select></label><div className="brand"><Radio/> HookScope<span>LOCAL CONSOLE</span></div><h1>Webhook을 들여다보는<br/>가장 명확한 방법.</h1><p>요청을 수신하고, 원본 데이터를 확인하세요.</p><form onSubmit={e=>{e.preventDefault();setKey(draft);setDraft('');}}><label htmlFor="key">개발용 관리 키</label><input id="key" type="password" value={draft} onChange={e=>setDraft(e.target.value)} required minLength={32} placeholder=".env의 ADMIN_KEY"/><button>관리 콘솔 열기 →</button></form><small><Shield size={14}/> 관리자 또는 사용자 키를 사용합니다. 키는 메모리에만 보관됩니다.</small></div>;
 return <div className="shell">
 <a className="skip-link" href="#main-content">본문으로 바로가기</a>
 <aside id="endpoint-sidebar" className={navOpen?'sidebar-open':''} aria-label="Endpoint 선택" onKeyDown={event=>{if(event.key==='Escape'){setNavOpen(false);document.getElementById('endpoint-toggle')?.focus();}}}>
  <div className="brand"><Radio/> HookScope</div><div className="workspace">개발 워크스페이스 <span>LOCAL</span></div>
  <div className="section-label">ENDPOINTS <span>{endpoints.length}</span></div>
  <input aria-label="Endpoint 찾기" placeholder="Endpoint 찾기" value={endpointSearch} onChange={e=>{setEndpointSearch(e.target.value);setEndpointLimit(40);}}/>
  <div className="endpoint-list">{visibleEndpoints.map(item=><button className={'endpoint '+(active===item.id?'active':'')} aria-pressed={active===item.id} key={item.id} onClick={()=>{setActive(item.id);setPage(1);setDetail(null);setNavOpen(false);if(navOpen)document.getElementById('endpoint-toggle')?.focus();}}><span className={'dot '+(!item.enabled?'muted':'')}/>{item.name}</button>)}{!matches.length&&<p className="sidebar-empty">일치하는 Endpoint가 없습니다.</p>}{matches.length>endpointLimit&&<button className="endpoint-more" onClick={()=>setEndpointLimit(endpointLimit+40)}>Endpoint 더 보기 ({matches.length-endpointLimit}개)</button>}</div>
  <form onSubmit={create} className="create"><input aria-label="엔드포인트 이름" placeholder="새 엔드포인트 이름" value={name} onChange={e=>setName(e.target.value)} required maxLength={80}/><button title="엔드포인트 생성" aria-label="엔드포인트 생성"><Plus size={17}/></button></form><div className="aside-bottom"><Shield size={15}/> 관리 키와 수신 URL은 별개입니다.</div>
 </aside>
 <main id="main-content" tabIndex={-1}><header><button className="endpoint-toggle" id="endpoint-toggle" aria-controls="endpoint-sidebar" aria-expanded={navOpen} onClick={()=>setNavOpen(!navOpen)}><Menu size={16}/>Endpoint 선택</button><span className="breadcrumb">워크스페이스 <b>/</b> {views.find(([id])=>id===view)?.[1]}</span><span className={'phase connection-'+connection} role="status"><span className="dot"/>{connectionLabels[connection]}</span><label className="theme-control"><span>테마</span><select aria-label="화면 테마" value={theme} onChange={e=>setTheme(e.target.value as typeof theme)}><option value="system">시스템</option><option value="dark">Dark</option><option value="light">Light</option></select></label><button title="로그아웃" aria-label="로그아웃" onClick={()=>{setAnalyticsCapture(null);setNotice('');setKey('');setFilters({...emptyFilters});setPage(1);setItems([]);setDetail(null);setEndpoints([]);setActive('');setView('monitor');setVisited({monitor:true});setEndpointSearch('');}}><LogOut size={16}/></button></header>
 <section className="content"><div className="heading"><div><div className="eyebrow">WEBHOOK WORKSPACE</div><h1>{views.find(([id])=>id===view)?.[1]}<span>.</span></h1><p>{endpoint?.name??'Endpoint를 만들거나 선택해 시작하세요.'}</p></div><button className="secondary" onClick={()=>void load(true)} disabled={busy}><RefreshCw size={15}/>{busy?'조회 중…':'새로고침'}</button></div>
 {error&&<div role="alert" className="error">{error}</div>}{notice&&<div role="status" className="notice">{notice}<button aria-label="알림 닫기" onClick={()=>setNotice('')}>닫기</button></div>}<div className="url-card"><div className="url-icon"><ArrowDownLeft size={22}/></div><div><div className="section-label">WEBHOOK 수신 URL</div><code>{url||'왼쪽에서 엔드포인트를 생성하세요.'}</code></div><button className="secondary" disabled={!url} onClick={()=>void copy(url)}><Copy size={14}/> URL 복사</button></div><div className="metrics"><div><span>엔드포인트</span><strong>{endpoints.length}<small>개</small></strong></div><div><span>조건에 맞는 요청</span><strong>{total}<small>건</small></strong></div><div><span>본문 크기 제한</span><strong>256<small>KB / 요청</small></strong></div><div><span>저장소</span><strong className="storage">PostgreSQL<small>영속 저장</small></strong></div></div>
 <div role="tablist" aria-label="워크스페이스 화면" className="workspace-tabs" onKeyDown={tabKey}>{views.map(([id,label])=><button role="tab" id={'tab-'+id} key={id} aria-selected={view===id} aria-controls={'panel-'+id} tabIndex={view===id?0:-1} disabled={!active&&['tools','replay'].includes(id)} onClick={()=>navigate(id)}>{label}</button>)}</div>
 <section role="tabpanel" id="panel-monitor" aria-labelledby="tab-monitor" hidden={view!=='monitor'}>{detail&&<button className="selected-replay" onClick={()=>navigate('replay')}>선택 요청 Replay →</button>}<RequestFilters apply={next=>{generation.current++;setFilters(next);setPage(1);}}/><div className="monitor"><section className="request-panel" aria-label="수신 요청 목록" aria-busy={busy}><div className="panel-title"><h2>수신 요청 <span>{total}</span></h2><small>{filters.sort==='oldest'?'오래된순':'최신순'}</small></div><div className="table-head"><span>METHOD / 수신 시각</span><span>예정 STATUS</span></div><div className="request-scroll">{items.length===0?<div className="empty"><Inbox size={32}/><h3>{Object.entries(filters).some(([k,v])=>k!=='sort'&&v)?'검색 조건에 맞는 요청이 없습니다':'아직 수신한 요청이 없습니다'}</h3><p>발급된 URL로 HTTP 요청을 보내세요.<br/>수신된 요청이 자동으로 표시됩니다.</p></div>:items.map(r=><button aria-pressed={detail?.id===r.id} className={'request '+(detail?.id===r.id?'chosen':'')} onClick={()=>void inspect(r.id)} key={r.id}><div><span className={'method '+r.method}>{r.method}</span><time>{new Date(r.receivedAt).toLocaleString('ko-KR')}</time><p>{(r.source==='TEST'||r.source==='REPLAY')&&<span className="source-test">{r.source}</span>} {r.contentType||'Content-Type 없음'} · {r.bodySize} B</p></div><span className="status">{r.responseStatus}</span></button>)}</div><div className="pagination"><button disabled={page===1} onClick={()=>setPage(page-1)}>이전</button><span>{page} / {Math.max(1,Math.ceil(total/30))} 페이지 · {total}건</span><button disabled={page*30>=total} onClick={()=>setPage(page+1)}>다음</button></div></section><Inspector key={detail?.id??"empty"} detail={detail} copy={copy}/></div></section>
 <section role="tabpanel" id="panel-analytics" aria-labelledby="tab-analytics" hidden={view!=='analytics'}><Suspense fallback={<div className="panel-loading" role="status">통계 화면 준비 중…</div>}>{visited.analytics&&<AnalyticsPanel key={'analytics-'+active} endpointId={active} api={api} openCapture={openCapture} enabled={view==='analytics'}/>}</Suspense></section>
 <section role="tabpanel" id="panel-tools" aria-labelledby="tab-tools" hidden={view!=='tools'}><Suspense fallback={<div className="panel-loading" role="status">Endpoint 도구 준비 중…</div>}>{visited.tools&&active&&<EndpointTools key={'tools-'+active} endpointId={active} url={url} api={api} inspect={inspectStable}/>}</Suspense></section>
 <section role="tabpanel" id="panel-replay" aria-labelledby="tab-replay" hidden={view!=='replay'}><Suspense fallback={<div className="panel-loading" role="status">Replay 화면 준비 중…</div>}>{visited.replay&&active&&<ReplayCenter key={'replays-'+active} endpointId={active} selected={detail} api={api} inspect={inspectStable} enabled={view==='replay'}/>}</Suspense></section>
 <section role="tabpanel" id="panel-security" aria-labelledby="tab-security" hidden={view!=='security'}><Suspense fallback={<div className="panel-loading" role="status">운영 화면 준비 중…</div>}>{visited.security&&<SecurityCenter key={'security-'+active} endpoint={endpoint} api={api} changed={changed}/>}</Suspense></section>
 <footer>HookScope · 실제 HTTP · PostgreSQL<span>관리 키는 이 화면의 메모리에만 보관됩니다.</span></footer></section></main></div>;
}
initializeTheme();
createRoot(document.getElementById('root')!).render(<React.StrictMode><App/></React.StrictMode>);
