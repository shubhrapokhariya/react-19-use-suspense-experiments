const { sleep, html, out, dumpLogs } = require('./harness.js');
const React = require('react');
const { use, Suspense, useState, startTransition } = React;
const { createRoot } = require('react-dom/client');
const { ErrorBoundary } = require('react-error-boundary');
function mount(el){ document.body.innerHTML='<div id="root"></div>'; const seen=[]; const mo=new window.MutationObserver(()=>{ const h=html(); if(seen[seen.length-1]!==h) seen.push(h); }); mo.observe(document.getElementById('root'),{childList:true,subtree:true,characterData:true,attributes:true}); const r=createRoot(document.getElementById('root')); r.render(el); return {r,seen}; }
const delay=(ms,v)=>new Promise(r=>setTimeout(()=>r(v),ms));
function withStatus(p){ p.status='pending'; p.then(v=>{p.status='fulfilled';p.value=v;},e=>{p.status='rejected';p.reason=e;}); return p; }
(async()=>{
  // timing of reveal
  const p=delay(100,'A'); function X(){ return <b>{use(p)}</b>; }
  let t0=Date.now(); let {r,seen}=mount(<Suspense fallback={<i>fb</i>}><X/></Suspense>);
  while(!html().includes('<b>')) await sleep(5); out('## reveal time for 100ms promise:', Date.now()-t0,'ms', seen.join(' -> ')); r.unmount();
  // preload: already-resolved plain promise
  const p2=delay(50,'B'); await sleep(120); function Y(){ return <b>{use(p2)}</b>; }
  ({r,seen}=mount(<Suspense fallback={<i>fb</i>}><Y/></Suspense>)); await sleep(500); out('## already-resolved plain promise states:', seen.join(' -> ')); r.unmount();
  // preload: already-resolved with status fields
  const p3=withStatus(delay(50,'C')); await sleep(120); function Z(){ return <b>{use(p3)}</b>; }
  ({r,seen}=mount(<Suspense fallback={<i>fb</i>}><Z/></Suspense>)); await sleep(500); out('## already-resolved with status states:', seen.join(' -> ')); r.unmount();
  // Transition-driven navigation with preload vs without
  const cache=new Map(); const get=(id)=>{ if(!cache.has(id)) cache.set(id, withStatus(delay(400,'user-'+id))); return cache.get(id); };
  let nav; function Prof({id}){ return <h1>{use(get(id))}</h1>; }
  function App(){ const [id,setId]=useState(1); nav=(n)=>startTransition(()=>setId(n)); return <Suspense key={id} fallback={<i>fb</i>}><Prof id={id}/></Suspense>; }
  ({r,seen}=mount(<App/>)); await sleep(1000);
  seen.length=0; let t=Date.now(); nav(2); while(!html().includes('user-2')) await sleep(5); out('## nav WITHOUT hover preload: ', Date.now()-t,'ms', seen.join(' -> '));
  get(3); await sleep(450); seen.length=0; t=Date.now(); nav(3); while(!html().includes('user-3')) await sleep(1); out('## nav WITH hover preload (450ms hover): ', Date.now()-t,'ms', seen.join(' -> '));
  r.unmount();
  // E10 retry with longer waits
  let n=0; const C=new Map(); const getU=(id)=>{ if(!C.has(id)){ n++; const k=n; C.set(id, new Promise((res,rej)=>setTimeout(()=> k===1?rej(new Error('503 Service Unavailable')):res('User '+id),100))); } return C.get(id); };
  let retry; function P({pr}){ return <h1>{use(pr)}</h1>; }
  function R(){ const [pr,setPr]=useState(()=>getU(7)); retry=()=>startTransition(()=>{ C.delete(7); setPr(getU(7)); });
    return <ErrorBoundary resetKeys={[pr]} fallbackRender={()=> <p>failed</p>}><Suspense fallback={<i>fb</i>}><P pr={pr}/></Suspense></ErrorBoundary>; }
  ({r,seen}=mount(<R/>)); await sleep(800); out('## E10 retry: before click', seen.join(' -> ')); seen.length=0; retry(); await sleep(800); out('   after click', seen.join(' -> '), 'requests:', n); dumpLogs('e5'); r.unmount();
  // E14 bypass with longer wait
  const pz=delay(100,'v'); function Bad(){ if(pz.status==='fulfilled') return <p>{pz.value}</p>; return <p>{use(pz)}</p>; }
  ({r,seen}=mount(<Suspense fallback={<i>fb</i>}><Bad/></Suspense>)); await sleep(800); out('## E14 bypass:', seen.join(' -> ')); dumpLogs('E14'); r.unmount();
})();
