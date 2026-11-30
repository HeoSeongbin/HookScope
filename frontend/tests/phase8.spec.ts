import {test,expect} from './consoleTest';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
const key=readFileSync(new URL('../../.env',import.meta.url),'utf8').match(/^ADMIN_KEY=(.+)$/m)![1].trim();

test('workspace themes, keyboard navigation, bounded catalog and visible-only refresh',async({page,request})=>{
 const calls:string[]=[];page.on('request',r=>{if(r.url().includes('/api/v1/'))calls.push(new URL(r.url()).pathname);});
 await page.emulateMedia({colorScheme:'dark'});await page.goto('/');await expect(page.locator('html')).toHaveAttribute('data-theme','dark');
 await page.getByLabel('화면 테마').selectOption('light');await page.reload();await expect(page.locator('html')).toHaveAttribute('data-theme','light');
 await page.getByLabel('개발용 관리 키').fill(key);await page.getByRole('button',{name:'관리 콘솔 열기'}).click();
 const name='Phase 8 화면 '+Date.now();await page.getByLabel('엔드포인트 이름').fill(name);await page.getByTitle('엔드포인트 생성').click();await expect(page.getByRole('button',{name,exact:true})).toBeVisible();
 expect(await page.locator('.endpoint-list .endpoint').count()).toBeLessThanOrEqual(40);
 await page.getByLabel('Endpoint 찾기').fill(name);await expect(page.locator('.endpoint-list .endpoint')).toHaveCount(1);await page.getByLabel('Endpoint 찾기').fill('');
 const url=await page.locator('.url-card code').innerText();const catalogs=()=>calls.filter(p=>p==='/api/v1/endpoints').length;
 await expect(page.getByRole('status').filter({hasText:'실시간 연결됨'})).toBeVisible();const before=catalogs();
 expect((await request.post(url,{data:{event:'phase8.console',message:'테마 및 원본 확인'}})).status()).toBe(200);await expect(page.locator('.request')).toHaveCount(1);expect(catalogs()).toBe(before);
 expect(calls.some(p=>p.includes('/statistics')||p.includes('/replays')||p.includes('/dashboard/summary'))).toBe(false);
 await page.locator('.request').click();await expect(page.locator('.inspector pre')).toContainText('phase8.console');
 for(const theme of ['light','dark']){
  await page.getByLabel('화면 테마').selectOption(theme);
  const ratio=await page.evaluate(()=>{const c=getComputedStyle(document.body),rgb=(v:string)=>v.match(/[\d.]+/g)!.slice(0,3).map(Number),lum=(v:number[])=>v.map(n=>{n/=255;return n<=.04045?n/12.92:((n+.055)/1.055)**2.4;}).reduce((a,n,i)=>a+n*[.2126,.7152,.0722][i],0);const a=lum(rgb(c.color)),b=lum(rgb(c.backgroundColor));return(Math.max(a,b)+.05)/(Math.min(a,b)+.05);});expect(ratio).toBeGreaterThanOrEqual(4.5);
  await page.screenshot({path:fileURLToPath(new URL(`../../docs/screenshots/phase8-${theme}-desktop.png`,import.meta.url)),fullPage:true});
 }
 const monitor=page.getByRole('tab',{name:'요청 모니터',exact:true});await monitor.focus();await page.keyboard.press('ArrowRight');await expect(page.getByRole('tab',{name:'통계 분석',exact:true})).toBeFocused();await expect(page.getByTestId('analytics-count')).toHaveText('1');
 await page.keyboard.press('End');await expect(page.getByRole('tab',{name:'보안·운영',exact:true})).toBeFocused();await page.keyboard.press('Home');await expect(monitor).toBeFocused();
 await page.getByRole('tab',{name:'Replay',exact:true}).click();await expect(page.getByLabel('Replay 상태 필터')).toBeVisible();await monitor.click();await page.waitForTimeout(300);const replays=calls.filter(p=>p.endsWith('/replays')).length;await page.waitForTimeout(2300);expect(calls.filter(p=>p.endsWith('/replays')).length).toBe(replays);
 await page.route('**/api/v1/endpoints/*/requests?*',route=>route.fulfill({status:503,contentType:'text/html',body:'PRIVATE_PROXY_BODY'}));await page.getByRole('button',{name:'새로고침',exact:true}).click();await expect(page.getByRole('alert')).toBeVisible();await expect(page.getByRole('alert')).not.toContainText('PRIVATE_PROXY_BODY');await page.unroute('**/api/v1/endpoints/*/requests?*');await page.getByRole('button',{name:'새로고침',exact:true}).click();await expect(page.locator('.request')).toHaveCount(1);
 await page.setViewportSize({width:390,height:844});await page.getByRole('button',{name:'Endpoint 선택',exact:true}).click();await expect(page.getByLabel('Endpoint 찾기')).toBeFocused();await page.keyboard.press('Escape');await expect(page.getByRole('button',{name:'Endpoint 선택',exact:true})).toBeFocused();await page.getByRole('button',{name:'Endpoint 선택',exact:true}).click();await page.getByRole('button',{name,exact:true}).click();await expect(page.getByRole('button',{name:'Endpoint 선택',exact:true})).toBeFocused();expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);await page.screenshot({path:fileURLToPath(new URL('../../docs/screenshots/phase8-mobile.png',import.meta.url)),fullPage:true});
 const stored=await page.evaluate(()=>({local:{...localStorage},session:{...sessionStorage}}));expect(JSON.stringify(stored)).not.toContain(key);expect(Object.keys(stored.local)).toEqual(['hookscope.theme']);await page.getByRole('button',{name:'로그아웃',exact:true}).click();await expect(page.getByLabel('개발용 관리 키')).toBeVisible();await expect(page.getByLabel('화면 테마')).toHaveValue('dark');
});
