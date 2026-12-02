import process from 'node:process';
import {spawnSync} from 'node:child_process';
import {randomBytes} from 'node:crypto';
import {fileURLToPath,URL} from 'node:url';
import console from 'node:console';

const project=`hookscope-check-${randomBytes(6).toString('hex')}`;
const port=process.env.HOOKSCOPE_TEST_PORT??'18088';
if(!/^\d+$/.test(port)||Number(port)<1024||Number(port)>65535)throw new Error('Invalid HOOKSCOPE_TEST_PORT');
const env={...process.env,ADMIN_KEY:randomBytes(32).toString('hex'),POSTGRES_PASSWORD:randomBytes(24).toString('hex'),POSTGRES_PORT:'15432',API_PORT:'13000',REDIS_PORT:'16379',FRONTEND_PORT:port,FRONTEND_ORIGIN:`http://localhost:${port}`,E2E_BASE_URL:`http://localhost:${port}`};
const cwd=fileURLToPath(new URL('../',import.meta.url));
const compose=['compose','--env-file','.env.example','-p',project];
function run(command,args){
 const result=spawnSync(command,args,{cwd,env,stdio:'inherit'});
 if(result.error)throw new Error(`Unable to start ${command}: ${result.error.code}`);
 if(result.status!==0)throw new Error(`${command} exited with ${result.status??'a signal'}`);
}
try{
 console.log(`Checking fresh Compose project ${project} (frontend ${port})`);
 run('docker',[...compose,'up','-d','--build','--wait','--wait-timeout','180']);
 // Re-running the ledger must be safe on the newly initialized database.
 run('docker',[...compose,'exec','-T','backend','npm','run','migrate']);
 for(const suite of ['smoke','smoke:filters','smoke:response','smoke:replay','smoke:analytics','smoke:security','smoke:console'])run('docker',[...compose,'exec','-T','backend','npm','run',suite]);
 // Run the local Playwright CLI through Node on Windows and Linux alike.
 run(process.execPath,['node_modules/@playwright/test/cli.js','test','--config','frontend/playwright.config.ts']);
 console.log('PASS: fresh Compose migrations, seven database smoke suites and browser E2E');
}catch(error){console.error(error.message);process.exitCode=1;}
finally{
 // The name is generated here, never accepted from user input. Only this run's
 // disposable containers and volumes are removed; ordinary HookScope is untouched.
 try{run('docker',[...compose,'down','--volumes','--remove-orphans']);}catch(error){console.error(error.message);process.exitCode=1;}
}
