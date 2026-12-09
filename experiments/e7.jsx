const { sleep, html, out, dumpLogs } = require('./harness.js');
const React = require('react');
const { use, Suspense, useState, useTransition, startTransition } = React;
const { createRoot } = require('react-dom/client');
const { ErrorBoundary } = require('react-error-boundary');
const { getCached, invalidate, clearCache, cacheSize } = require('./lib/promiseCache.cjs');
const delay=(ms,v)=>new Promise(r=>setTimeout(()=>r(v),ms));
function mount(el){ document.body.innerHTML='<div id="root"></div>'; const seen=[]; const mo=new window.MutationObserver(()=>{ const h=html(); if(seen[seen.length-1]!==h) seen.push(h); }); mo.observe(document.getElementById('root'),{childList:true,subtree:true,characterData:true,attributes:true}); const r=createRoot(document.getElementById('root')); r.render(el); return {r,seen}; }
(async()=>{
  // bounds
  const ps=[]; for(let i=0;i<120;i++) ps.push(getCached('u'+i,()=>delay(50,i)));
  out('C1 120 pending -> size', cacheSize()); await Promise.all(ps); getCached('new',()=>delay(10,1)); out('C2 after all settle + 1 -> size', cacheSize());
  out('C3 same key same promise:', getCached('new',()=>delay(1,1))===getCached('new',()=>delay(1,1)));
  clearCache();
  // rejection stays cached (error shows, no loop)
  let n=0; const load=()=>{ n++; return n===1? new Promise((_,j)=>setTimeout(()=>j(new Error('503')),80)) : delay(80,{name:'Ada'}); };
  function Profile({p}){ return <h1>{use(p).name}</h1>; }
  let retry, refresh, pendingSeen=[];
  function App(){ const [p,setP]=useState(()=>getCached('user:1',load)); const [isPending,start]=useTransition();
    pendingSeen.push(isPending);
    retry=()=>start(()=>{ invalidate('user:1'); setP(getCached('user:1',load)); });
    return <div data-pending={String(isPending)}><ErrorBoundary resetKeys={[p]} fallbackRender={()=> <p>failed</p>}><Suspense fallback={<i>fb</i>}><Profile p={p}/></Suspense></ErrorBoundary></div>; }
  let {r,seen}=mount(<App/>); await sleep(700); out('C4 first load (rejects):', seen.join(' -> '), 'requests', n);
  seen.length=0; retry(); await sleep(700); out('C5 retry:', seen.join(' -> '), 'requests', n);
  seen.length=0; retry(); await sleep(50); out('C6 refresh 50ms in:', html()); await sleep(700); out('   settled:', html(), 'requests', n); dumpLogs('cache'); r.unmount();
})();
