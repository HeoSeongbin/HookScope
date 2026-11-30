import type {Principal} from './securityPolicy.js';
export type Subscriber={token:unknown;connected:()=>boolean;deliver:()=>void;disconnect:()=>void};
// Caches exist for this event only. Never reuse a credential decision for a later event.
export async function authorizedFanout(subscribers:Subscriber[],authenticate:(token:unknown)=>Promise<Principal|undefined>,canRead:(principal:Principal)=>Promise<boolean>){
 const identities=new Map<unknown,Promise<Principal|undefined>>(),permissions=new Map<string,Promise<boolean>>();
 await Promise.all(subscribers.map(async subscriber=>{
  if(!subscriber.connected())return;
  try{
   let identity=identities.get(subscriber.token);if(!identity){identity=authenticate(subscriber.token);identities.set(subscriber.token,identity);}
   const principal=await identity;if(!principal){subscriber.disconnect();return;}
   let allowed=permissions.get(principal.id);if(!allowed){allowed=canRead(principal);permissions.set(principal.id,allowed);}
   if(await allowed){if(subscriber.connected())subscriber.deliver();}else subscriber.disconnect();
  }catch{subscriber.disconnect();}
 }));
}
