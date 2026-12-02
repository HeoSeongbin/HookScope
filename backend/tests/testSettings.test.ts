import {describe,it,expect} from 'vitest';
import {resolveTestSettings} from '../../frontend/testSupport.js';
const key='k'.repeat(40);
describe('portable E2E configuration',()=>{
 it('runs without a local environment file when the runner supplies a key',()=>expect(resolveTestSettings({ADMIN_KEY:key,E2E_BASE_URL:'http://127.0.0.1:18088/'})).toEqual({adminKey:key,baseURL:'http://127.0.0.1:18088'}));
 it('gives runner credentials precedence over the optional local fallback',()=>expect(resolveTestSettings({ADMIN_KEY:key},{ADMIN_KEY:'local'.repeat(10)}).adminKey).toBe(key));
 it('supports a local key fallback with the existing default origin',()=>expect(resolveTestSettings({},{ADMIN_KEY:key})).toEqual({adminKey:key,baseURL:'http://localhost:8088'}));
 it.each([undefined,'','short'])('fails early for missing or short credentials without echoing them',value=>{expect(()=>resolveTestSettings({ADMIN_KEY:value})).toThrow('E2E requires ADMIN_KEY');});
 it.each(['file:///private','not-a-url','http://name:secret@localhost','https://localhost/path','https://localhost/?key=secret','https://localhost/#secret'])('rejects a non-origin or credential-bearing base URL',value=>{try{resolveTestSettings({ADMIN_KEY:key,E2E_BASE_URL:value});throw new Error('Expected rejection');}catch(error){expect((error as Error).message).toBe('E2E_BASE_URL must be an HTTP origin');}});
});
