import {test,expect} from './consoleTest';
import {getTestSettings} from '../testSupport';
import {readFile} from 'node:fs/promises';
const {adminKey}=getTestSettings();

test('binary download and real Worker Replay preserve bytes through the browser journey',async({page,request})=>{
 const headers={Authorization:`Bearer ${adminKey}`};
 const created=await request.post('/api/v1/endpoints',{headers,data:{name:'Phase 9 bytes '+Date.now()}});expect(created.status()).toBe(201);const endpoint=await created.json();
 try{
  const bytes=Buffer.from([0,255,128,13,10,123,0,195,169]);
  const received=await request.post('/h/'+endpoint.publicToken+'?tag=one&tag=two',{headers:{'Content-Type':'application/octet-stream'},data:bytes});expect(received.status()).toBe(200);const original=(await received.json()).requestId;
  await page.goto('/');await page.getByLabel('개발용 관리 키').fill(adminKey);await page.getByRole('button',{name:'관리 콘솔 열기'}).click();await page.getByLabel('Endpoint 찾기').fill(endpoint.name);await page.getByRole('button',{name:endpoint.name,exact:true}).click();await expect(page.locator('.request')).toHaveCount(1);await page.locator('.request').click();
  await page.getByRole('button',{name:'Raw',exact:true}).click();const downloadEvent=page.waitForEvent('download');await page.getByRole('button',{name:'원본 다운로드',exact:true}).click();const download=await downloadEvent;expect(download.suggestedFilename()).toBe(`hookscope-${original}.bin`);expect(await readFile((await download.path())!)).toEqual(bytes);
  await page.getByRole('tab',{name:'Replay',exact:true}).click();await page.getByRole('button',{name:'Internal Replay 실행',exact:true}).click();await expect(page.locator('.replay-detail h3')).toHaveText('작업 상태: 성공',{timeout:15000});await expect(page.locator('.replay-attempt')).toHaveCount(1);await page.getByRole('button',{name:'이 시도의 수신 기록 확인',exact:true}).click();await page.getByRole('button',{name:'Raw',exact:true}).click();await expect(page.locator('.inspector pre')).toHaveText(bytes.toString('base64'));
  const list=await request.get(`/api/v1/endpoints/${endpoint.id}/requests`,{headers}).then(r=>r.json());expect(list.total).toBe(2);const replay=list.items.find((item:{source:string})=>item.source==='REPLAY');expect(replay).toBeTruthy();const detail=await request.get(`/api/v1/requests/${replay.id}`,{headers}).then(r=>r.json());expect(Buffer.from(detail.rawBody,'base64')).toEqual(bytes);expect(detail.query.tag).toEqual(['one','two']);expect(detail.parsedBody).toBeNull();
 }finally{
  // Only this scenario's endpoint and terminal history graph are removed.
  const removed=await request.delete(`/api/v1/endpoints/${endpoint.id}`,{headers});expect(removed.status()).toBe(200);
 }
});
