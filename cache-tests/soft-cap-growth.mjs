import { getCached, cacheSize } from './promiseCache.mjs';
for(let i=0;i<100;i++){ const p=getCached('bad'+i,()=>Promise.reject(new Error('503'))); p.catch(()=>{}); }
await new Promise(r=>setTimeout(r,30));
for(let i=0;i<20;i++) await getCached('ok'+i,()=>Promise.resolve(i));
console.log('100 rejected + 20 fulfilled -> cache size', cacheSize());
process.exit(0);
