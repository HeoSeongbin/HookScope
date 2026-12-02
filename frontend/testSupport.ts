import {existsSync,readFileSync,mkdirSync} from 'node:fs';
import {parseEnv} from 'node:util';
import {fileURLToPath} from 'node:url';

type Environment=Record<string,string|undefined>;
export function resolveTestSettings(environment:Environment,local:Environment={}){
 const adminKey=environment.ADMIN_KEY??local.ADMIN_KEY;
 if(!adminKey||adminKey.length<32)throw new Error('E2E requires ADMIN_KEY with at least 32 characters');
 const baseURL=environment.E2E_BASE_URL??'http://localhost:8088';
 let url:URL;try{url=new URL(baseURL);}catch{throw new Error('E2E_BASE_URL must be an HTTP origin');}
 if(!['http:','https:'].includes(url.protocol)||url.username||url.password||url.pathname!=='/'||url.search||url.hash)throw new Error('E2E_BASE_URL must be an HTTP origin');
 return {adminKey,baseURL:url.origin};
}
export function getTestSettings(){
 const file=new URL('../.env',import.meta.url);
 const local=!process.env.ADMIN_KEY&&existsSync(file)?parseEnv(readFileSync(file,'utf8')):{};
 return resolveTestSettings(process.env,local);
}
// Test evidence must never overwrite versioned documentation screenshots.
export function screenshotPath(name:string){
 if(!/^[a-z0-9-]+\.png$/.test(name))throw new Error('Invalid screenshot name');
 const directory=new URL('./test-results/screenshots/',import.meta.url);mkdirSync(directory,{recursive:true});
 return fileURLToPath(new URL(name,directory));
}
