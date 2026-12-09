const { sleep, html, out, dumpLogs } = require('./harness.js');
const React = require('react');
const { use, Suspense, useState, startTransition } = React;
const { createRoot } = require('react-dom/client');
const { ErrorBoundary } = require('react-error-boundary');
const C = require('./lib/userCache.cjs');
function mount(el){ document.body.innerHTML='<div id="root"></div>'; const r=createRoot(document.getElementById('root')); r.render(el); return r; }
let calls=0; let failFirst=true;
const fetchUser=(id)=>{ calls++; const shouldFail = failFirst && id===7; if(shouldFail) failFirst=false;
  return new Promise((res,rej)=>setTimeout(()=> shouldFail? rej(new Error('503')) : res({id,name:'User '+id}),100)); };
(async()=>{
  // E10 retry: fail then retry
  let clickRetry;
  function Profile({p}){ const u=use(p); return <h1>{u.name}</h1>; }
  function App(){ const [p,setP]=useState(()=>C.getUser(7,fetchUser));
    clickRetry=()=>{ startTransition(()=>{ C.invalidateUser(7); setP(C.getUser(7,fetchUser)); }); };
    return <ErrorBoundary resetKeys={[p]} fallbackRender={()=> <p>failed <button>retry</button></p>}><Suspense fallback={<p>loading</p>}><Profile p={p}/></Suspense></ErrorBoundary>; }
  let r=mount(<App/>); await sleep(300); out('## E10 first attempt:', html());
  clickRetry(); await sleep(30); out('   30ms after retry:', html()); await sleep(300); out('   after retry settles:', html(), 'fetch calls:', calls); dumpLogs('E10'); r.unmount();
  // E10b retry WITHOUT new promise (just reset boundary)
  C.clearUserCache(); calls=0; failFirst=true; let reset;
  function App2(){ const [k,setK]=useState(0); const p=C.getUser(7,fetchUser); reset=()=>setK(x=>x+1);
    return <ErrorBoundary resetKeys={[k]} fallbackRender={()=> <p>failed</p>}><Suspense fallback={<p>loading</p>}><Profile p={p}/></Suspense></ErrorBoundary>; }
  r=mount(<App2/>); await sleep(300); out('## E10b first:', html()); reset(); await sleep(300); out('   after reset w/o invalidate:', html(), 'calls', calls); dumpLogs('E10b'); r.unmount();
  // E11 cache bounds
  C.clearUserCache(); calls=0;
  const ps=[]; for(let i=0;i<120;i++) ps.push(C.getUser('k'+i,fetchUser));
  out('## E11 120 pending inserts -> size', C._size(), '(pending are never evicted)');
  await Promise.all(ps); C.getUser('x1',fetchUser); out('   after settle + 1 insert -> size', C._size());
  out('   same key returns same promise:', C.getUser('x1',fetchUser)===C.getUser('x1',fetchUser));
  // Hover preload timing lives in e5, which uses a cache that sets promise.status.
  // E14 conditional-use bypass
  const pz=new Promise(r=>setTimeout(()=>r('v'),100));
  function Bad(){ if(pz.status==='fulfilled') return <p>{pz.value}</p>; const v=use(pz); return <p>{v}</p>; }
  r=mount(<Suspense fallback={<p>loading</p>}><Bad/></Suspense>); await sleep(300); out('## E14 bypass use via status:', html()); dumpLogs('E14'); r.unmount();
})();
