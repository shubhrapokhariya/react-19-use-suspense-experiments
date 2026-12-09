import { getCached, invalidate, clearCache } from './promiseCache.mjs';
const rej=getCached('r',()=>Promise.reject(new Error('503'))); rej.catch(()=>{}); await new Promise(r=>setTimeout(r,20));
for(let i=0;i<60;i++) await getCached('k'+i,()=>Promise.resolve(i));
console.log('rejected kept after 60 inserts:', getCached('r',()=>Promise.resolve('NEW'))===rej);
invalidate('r'); console.log('after invalidate, new promise:', getCached('r',()=>Promise.resolve('NEW'))!==rej);
const ps=[]; for(let i=0;i<120;i++) ps.push(getCached('p'+i,()=>new Promise(r=>setTimeout(r,30)))); console.log('120 pending all kept:', ps.every((p,i)=>getCached('p'+i,()=>0)===p));
process.exit(0);
